"""Read-only weekly Search Console report using Google's official API.

Only reads Search Analytics. Credentials are provided by GitHub Actions Secrets;
never store them in this repository, an artifact or an exception string.
"""
import json
import os
import re
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

SITE = "https://pittari-size.vercel.app/"
COLUMNS = ("clicks", "impressions", "ctr", "position")
API = "https://www.googleapis.com/webmasters/v3/sites/"
JST = ZoneInfo("Asia/Tokyo")


def periods(today=None):
    today = today or datetime.now(JST).date()
    end = today - timedelta(days=3)  # Exclude days whose GSC values may still change.
    begin = end - timedelta(days=27)
    previous_end = begin - timedelta(days=1)
    previous_begin = previous_end - timedelta(days=27)
    return (begin, end), (previous_begin, previous_end)


def metric(x):
    try:
        value = float(x)
        return value if value == value and abs(value) != float("inf") else 0.0
    except (TypeError, ValueError):
        return 0.0


def total(response):
    row = (response.get("rows") or [{}])[0]
    return {key: metric(row.get(key, 0)) for key in COLUMNS}


def indexed(response):
    return {
        tuple(map(str, row.get("keys") or [])): {key: metric(row.get(key, 0)) for key in COLUMNS}
        for row in response.get("rows") or []
        if row.get("keys")
    }


def sanitize(value):
    text = re.sub(r"[\u0000-\u001f\u007f]", " ", str(value or ""))
    return re.sub(r"([\\|<>\[\]*_!])", r"\\\1", text[:160]).replace("\n", " ")


def tab(headers, rows):
    return "\n".join(
        ["| " + " | ".join(headers) + " |",
         "| " + " | ".join(["---"] * len(headers)) + " |"] +
        ["| " + " | ".join(str(cell) for cell in row) + " |" for row in rows]
    ) + "\n"


def candidates(current, previous, minimum_impressions=10):
    found = []
    for keys, now in current.items():
        impressions = now["impressions"]
        position = now["position"]
        old = previous.get(keys, {"impressions": 0})["impressions"]
        if impressions < minimum_impressions or not 4 <= position <= 30:
            continue
        low_ctr = now["ctr"] < (0.025 if position <= 10 else 0.012)
        rising = impressions >= max(15, old * 1.5) and impressions - old >= 8
        if low_ctr or rising:
            found.append((keys, now, "低CTR" if low_ctr else "表示回数増加"))
    return sorted(found, key=lambda v: (-v[1]["impressions"], v[1]["position"]))[:15]


def summary(cur, prev):
    if cur["impressions"] or prev["impressions"]:
        return tab(["指標", "直近28日", "前28日"], [
            ["クリック数", int(cur["clicks"]), int(prev["clicks"])],
            ["表示回数", int(cur["impressions"]), int(prev["impressions"])],
            ["CTR", f'{cur["ctr"]*100:.2f}%', f'{prev["ctr"]*100:.2f}%'],
            ["平均掲載順位", f'{cur["position"]:.2f}', f'{prev["position"]:.2f}']])
    return "対象期間のウェブ検索データはありません。ゼロ件またはまだ表示が発生していない状態です。\n"


def top_rows(current, previous):
    if not current:
        return "この期間に該当データはありません。\n"
    rows = []
    for key, now in sorted(current.items(), key=lambda item: -item[1]["impressions"])[:15]:
        before = previous.get(key, {"impressions": 0})
        rows.append([" × ".join(map(sanitize, key)), int(now["clicks"]),
                     int(now["impressions"]), int(before["impressions"]),
                     f'{now["ctr"]*100:.2f}%', f'{now["position"]:.1f}'])
    return tab(["対象", "クリック", "表示", "前期表示", "CTR", "平均順位"], rows)


def opportunity_rows(current, previous):
    opportunities = candidates(current, previous)
    if not opportunities:
        return "低CTR・表示増加かつ一定の表示回数という条件に該当する候補はありません。\n"
    return tab(["改善候補", "表示", "CTR", "平均順位", "理由"], [
        [" × ".join(map(sanitize, key)), int(now["impressions"]),
         f'{now["ctr"]*100:.2f}%', f'{now["position"]:.1f}', why]
        for key, now, why in opportunities])


def build_report(now_period, before_period, overall, data):
    now, before = overall
    lines = [
        "# ぴったりサイズ｜Google公式Search Console・週次実測",
        f'対象期間：{now_period[0]} ～ {now_period[1]}（最新3日間を除いた28日）',
        f'比較期間：{before_period[0]} ～ {before_period[1]}（その前の28日）',
        "検索タイプ：ウェブ検索。掲載順位は平均値。APIの匿名化・取得行数制限により、クエリ行を合計してもサイト全体の総数とは一致しない場合があります。",
        "## サイト全体の実測比較", summary(now, before)
    ]
    for label, (current, older) in data.items():
        lines.extend([f"## {label}｜表示回数上位", top_rows(current, older),
                      f"### {label}｜改善候補", opportunity_rows(current, older)])
    lines.extend([
        "## 次回SEO改善時の判断基準",
        "表示10回以上・平均順位4〜30位で低CTRまたは表示増加のページ／クエリを候補とします。"
        "十分な根拠がないときや過去14日以内にSEO修正をしたページは、変更せず経過を見てください。",
        "このデータはGoogle公式APIから読み取った値です。順位・クリック増加の保証ではありません。",
        "注意：このリポジトリは公開されています。GitHub Actionsの成果物は第三者が閲覧できる場合があります。"
        "検索クエリの全文を別サービスへ送信せず、Googleのサービスアカウント秘密鍵はレポートに保存しません。"
    ])
    return "\n\n".join(lines) + "\n"


def google_query(token, site, window, dimensions):
    url = API + quote(site, safe="") + "/searchAnalytics/query"
    payload = {"startDate": window[0].isoformat(), "endDate": window[1].isoformat(),
               "dimensions": dimensions, "type": "web", "dataState": "final", "rowLimit": 2500}
    request = Request(url, data=json.dumps(payload).encode("utf-8"), method="POST",
                      headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=45) as response:
            return json.load(response)
    except HTTPError as exc:
        if exc.code == 403:
            raise RuntimeError("Search Console HTTP 403：対象プロパティへのサービスアカウント閲覧権限またはAPIの有効化を確認してください。") from None
        if exc.code == 404:
            raise RuntimeError("Search Console HTTP 404：登録済みプロパティURLを確認してください。") from None
        raise RuntimeError(f"Search Console HTTP {exc.code}：Google APIからデータを取得できません。") from None
    except URLError:
        raise RuntimeError("Search Console APIへのネットワーク接続に失敗しました。") from None


def authenticate():
    raw = os.environ.get("GOOGLE_SERVICE_ACCOUNT_JSON", "").strip()
    if not raw:
        raise RuntimeError("GitHub Actions Secret「GOOGLE_SERVICE_ACCOUNT_JSON」がありません。")
    try:
        from google.oauth2 import service_account
        from google.auth.transport.requests import Request as GoogleRequest
        info = json.loads(raw)
        if info.get("type") != "service_account":
            raise ValueError("unexpected key type")
        credentials = service_account.Credentials.from_service_account_info(
            info, scopes=["https://www.googleapis.com/auth/webmasters.readonly"])
        credentials.refresh(GoogleRequest())
        return str(credentials.token)
    except Exception:
        raise RuntimeError("Googleサービスアカウント認証に失敗しました。SecretのJSON形式と鍵の有効性を確認してください。") from None


def main():
    now_period, before_period = periods()
    destination = Path(os.environ.get("REPORT_DIR", "reports"))
    summary_file = os.environ.get("GITHUB_STEP_SUMMARY")
    try:
        token = authenticate()
        site = os.environ.get("GSC_SITE_URL", SITE).strip()
        if site != SITE:
            raise RuntimeError("GSC_SITE_URLが対象サイトと一致しません。")
        overall = (total(google_query(token, site, now_period, [])),
                   total(google_query(token, site, before_period, [])))
        groups = {}
        for label, dimensions in (("クエリ", ["query"]), ("ページ", ["page"]), ("クエリ×ページ", ["query", "page"])):
            groups[label] = (indexed(google_query(token, site, now_period, dimensions)),
                             indexed(google_query(token, site, before_period, dimensions)))
        markdown = build_report(now_period, before_period, overall, groups)
        destination.mkdir(parents=True, exist_ok=True)
        (destination / "gsc-weekly.md").write_text(markdown, encoding="utf-8")
        safe = {
            "site": SITE,
            "period": [str(x) for x in now_period],
            "previous_period": [str(x) for x in before_period],
            "current": overall[0],
            "previous": overall[1],
            "row_counts": {key: [len(values[0]), len(values[1])] for key, values in groups.items()},
            "status": "ok"
        }
        (destination / "gsc-weekly.json").write_text(json.dumps(safe, ensure_ascii=False, indent=2), encoding="utf-8")
        if summary_file:
            with open(summary_file, "a", encoding="utf-8") as f:
                f.write("## Search Console API：実測取得成功\n\n")
                f.write(f"期間：{now_period[0]} ～ {now_period[1]}、比較：{before_period[0]} ～ {before_period[1]}\n\n")
                f.write(summary(*overall) + "\n")
                f.write("検索語・ページ別の表はActions Artifact「pittari-gsc-weekly」を参照してください。\n")
        print("Search Consoleの公式API実測の取得と週次レポートの作成に成功しました。")
        return 0
    except RuntimeError as exc:
        message = "## Search Console：取得未完了\n\n" + str(exc) + "\n\n実測データは未取得です。ゼロ件やSEO効果なしとはみなしません。\n"
        if summary_file:
            with open(summary_file, "a", encoding="utf-8") as f:
                f.write(message)
        print(str(exc), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
