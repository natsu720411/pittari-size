const fs=require("node:fs"),path=require("node:path");
module.exports=function prepare(dist,urls,env){
 const asset=name=>path.join(dist,"assets",name+".js");
 for(const name of ["home","app"]){
 for(const part of ["assist","metrics"])fs.appendFileSync(asset(name),"\n"+fs.readFileSync(asset(part),"utf8"))
 }
 const ga=env.GA4_MEASUREMENT_ID,ads=env.ADSENSE_CLIENT_ID;
 const tags=(/^G-[A-Z0-9]{6,16}$/.test(ga)?'<meta name="pittari-ga4" content="'+ga+'">':"")+
 (/^ca-pub-\d{16}$/.test(ads)?'<meta name="google-adsense-account" content="'+ads+'">':"");
 for(const u of urls){
 const f=path.join(dist,u,"index.html");
 if(!fs.existsSync(f))continue;
 let s=fs.readFileSync(f,"utf8").replace("</head>",tags+"</head>");
 const stock={"/paper/a4/":["A4コピー用紙",env.RAKUTEN_A4_URL],"/tools/id-photo/":["L判写真用紙",env.RAKUTEN_L_URL],"/tools/label-print/":["A4ラベル用紙",env.RAKUTEN_LABEL_URL]}[u];
 if(stock&&/^https:\/\/(?:hb|a)\.afl\.rakuten\.co\.jp\/[^<>"'\s]+$/.test(stock[1])){
 s=s.replace("</main>",()=>'<aside class="measure-panel">広告・楽天アフィリエイト <a rel="sponsored nofollow noopener" href="'+stock[1].replaceAll("&","&amp;")+'">'+stock[0]+'を楽天市場で確認</a> 用紙の寸法とプリンターの対応を確認してください。</aside></main>')
 }
 fs.writeFileSync(f,s)
 }
};
