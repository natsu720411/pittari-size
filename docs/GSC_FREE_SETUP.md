# ぴったりサイズ：無料Google Search Console実測データ連携

対象：https://pittari-size.vercel.app/  
GitHub：https://github.com/natsu720411/pittari-size

キミキーと同じく、Google Search Console公式APIとGitHub Actionsを使用します。Windsor.ai・GSC Wizard・有料の外部SEOサービスは使用しません。

## 何が自動取得されるか

毎週月曜08:40ごろ（日本時間）に .github/workflows/gsc-weekly.yml が動作します。Google公式APIから、確定データを優先して最新3日間を除いた28日間とその前28日間を取得します。

- サイト全体：クリック数、表示回数、CTR、平均掲載順位
- クエリ別・ページ別・クエリ×ページ別：上位の実測値と前期比較、改善候補
- GitHub Actions Summary：サイト全体の実測比較
- GitHub Actions Artifact「pittari-gsc-weekly」：詳細レポート（gsc-weekly.md）と集計JSON

検索語の取得行数にはGoogle側の上限や匿名化があります。全クエリ行の合計をサイト全体の指標として扱わないでください。

## 最初の1回だけ必要な設定（秘密鍵をチャットに送らないでください）

キミキーのGitHub Actionsでは Google Search Console公式API用のサービスアカウントが認証できています。可能なら**同じサービスアカウントと既存のJSON鍵を再利用**してください。GitHubのSecretは暗号化されており、ほかのリポジトリからコピー・表示できません。

1. 手元で保管している既存のサービスアカウントJSONファイルを開き、client_email のメールアドレス（末尾が iam.gserviceaccount.com）を確認してください。JSON秘密鍵の中身はチャットに貼らないでください。
2. [Google Search Console](https://search.google.com/search-console) を開き、必ず https://pittari-size.vercel.app/ を選択します。設定 → ユーザーと権限 → ユーザーを追加 → 上記メールアドレスを **制限付きユーザー** として追加してください。プロパティ自体が未登録なら先に追加・所有権確認してください。
3. [GitHub Actions Secrets](https://github.com/natsu720411/pittari-size/settings/secrets/actions) を開き、New repository secret で名前を GOOGLE_SERVICE_ACCOUNT_JSON として登録し、値には **JSON鍵ファイルの全文**を設定します。Secretにはメールアドレスだけを入力しないでください。
4. [週次GSC実測データワークフロー](https://github.com/natsu720411/pittari-size/actions/workflows/gsc-weekly.yml) を開き、「Run workflow」を押して実行してください。「Fetch actual Search Console data」が成功し、「pittari-gsc-weekly」のArtifactが表示されれば接続完了です。

サービスアカウントのJSON鍵を保存していない場合、GitHub上の既存Secretは取り出せません。Google Cloud Consoleの該当サービスアカウントから新しい鍵を作成するか、より安全なWorkload Identity連携を別途構成してください。新しい鍵を作成する場合は安全な保管場所を用意してください。Google Cloud上でAPIが未有効ならSearch Console APIを有効化しますが、課金の設定が要求されたら確認するまで進めないでください。

## よくあるエラー

- 「認証設定待ち」：GitHub Secretが未設定です。
- HTTP 403：Search Consoleのプロパティへの権限またはSearch Console APIの有効化を確認してください。
- HTTP 404：GSC_SITE_URLが登録済みのURLプレフィックスと完全一致するか確認してください。
- Googleサービスアカウント認証に失敗：JSON鍵が破損・失効している可能性があります。

このワークフローは **読み取り専用** であり、GSC設定やサイトのファイルを変更しません。認証鍵はレポート・ログ・ソースに出力しません。

**公開情報への注意**：このGitHubリポジトリは公開されています。Actionsの実測レポートやArtifactは第三者に読まれる場合があります。詳細なキーワードやアクセス数を公開したくない場合は、Artifactへの保存先・公開設定を見直してから有効化してください。

## 公式文書

- https://developers.google.com/webmaster-tools/v1/searchanalytics/query
- https://developers.google.com/webmaster-tools/v1/prereqs
- https://support.google.com/webmasters/answer/7687615?hl=ja
