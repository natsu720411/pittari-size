;(()=>{
"use strict";
const key="pittariCounts",id=document.querySelector('meta[name="pittari-ga4"]')?.content;
let enabled=false;
function start(){
 if(!id||enabled)return;
 enabled=true;
 window.dataLayer=window.dataLayer||[];
 window.gtag=function(){dataLayer.push(arguments)};
 const s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id="+id;
 gtag("js",new Date());gtag("config",id,{page_location:location.origin+location.pathname,allow_google_signals:false});document.head.append(s)
}
function count(name,category){
 try{
 const data=JSON.parse(localStorage.getItem(key)||"{}"),k=name+"_"+category;
 data[k]=(Number(data[k])||0)+1;localStorage.setItem(key,JSON.stringify(data))
 }catch{}
 if(enabled)gtag("event",name,{category,tool_path:location.pathname})
}
if(id){
 try{if(localStorage.getItem("pittariAnalytics")==="yes")start()}catch{}
 const b=document.createElement("button");b.type="button";b.textContent=enabled?"アクセス解析を停止":"アクセス解析に同意";
 b.onclick=()=>{try{localStorage.setItem("pittariAnalytics",enabled?"no":"yes");location.reload()}catch{b.textContent="ブラウザの保存設定を確認してください"}};
 document.querySelector("footer")?.append(b)
}
let timer;
document.addEventListener("input",e=>{
 if(!["siteSearch","globalSearchInput"].includes(e.target.id))return;
 clearTimeout(timer);const input=e.target;
 timer=setTimeout(()=>{
 const box=document.getElementById(input.getAttribute("aria-controls"));
 if(!input.value.trim()||!box?.querySelector(".global-search-empty"))return;
 const q=input.value.normalize("NFKC").toLowerCase();
 count("search_empty",/\d\s*[×x*]\s*\d/.test(q)?"dimensions":/pdf/.test(q)?"pdf":/写真|画像/.test(q)?"photo":/封筒/.test(q)?"envelope":/用紙|[ab]\d/.test(q)?"paper":"other")
 },1100)
});
const created=new WeakSet();
function track(a){
 if(!created.has(a)&&/\.pdf$/i.test(a.download)){count("pdf_created","pdf");created.add(a)}
}
const downloads=document.getElementById("downloads");
if(downloads)new MutationObserver(()=>downloads.querySelectorAll("a[download]").forEach(track)).observe(downloads,{childList:true});
document.addEventListener("click",e=>{
 const a=e.target.closest?.("a[download]");
 if(a){track(a);count("save_click",/\.pdf$/i.test(a.download)?"pdf":"image")}
},true);
if(location.pathname==="/privacy/"){
 const box=document.createElement("section");box.className="measure-panel";
 const title=document.createElement("h2");title.textContent="このブラウザの利用集計";
 const output=document.createElement("p"),reset=document.createElement("button");
 const show=()=>{try{output.textContent=Object.entries(JSON.parse(localStorage.getItem(key)||"{}")).map(([k,v])=>k+" "+v+"件").join(" ／ ")||"集計はありません"}catch{output.textContent="保存できません"}};
 reset.textContent="集計を消去";reset.onclick=()=>{try{localStorage.removeItem(key)}catch{}show()};show();box.append(title,output,reset);document.querySelector("main").append(box)
}
})();
