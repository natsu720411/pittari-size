;(()=>{
"use strict";
const $=id=>document.getElementById(id),path=location.pathname;
const el=(tag,text)=>{const x=document.createElement(tag);x.textContent=text;return x};
const button=(text,action)=>{const b=el("button",text);b.type="button";b.onclick=action;return b};
function panel(anchor){
 const box=el("div","");box.className="measure-panel";anchor.after(box);return box
}
const number=document.querySelector(".big-number");
const dims=number?.textContent.match(/^(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)\s*mm/);
if(dims){
 const box=panel(number),out=el("output",""),units=el("select","");
 units.setAttribute("aria-label","寸法の単位");
 for(const [key,title] of [["mm","mm"],["cm","cm"],["in","インチ"]])units.add(new Option(title,key));
 function refresh(){
 const k=units.value;out.textContent=dims.slice(1).map(x=>+(x/({mm:1,cm:10,in:25.4}[k])).toFixed(2)).join(" × ")+" "+k;
 try{localStorage.setItem("sizeUnit",k)}catch{}
 }
 try{const k=localStorage.getItem("sizeUnit");if(["in","mm","cm"].includes(k))units.value=k}catch{}
 units.onchange=refresh;refresh();
 const copy=button("寸法をコピー",async()=>{try{await navigator.clipboard.writeText(out.textContent);copy.textContent="コピーしました"}catch{const r=document.createRange();r.selectNodeContents(out);getSelection().removeAllRanges();getSelection().addRange(r);copy.textContent="選択部分をコピー"}setTimeout(()=>copy.textContent="寸法をコピー",2000)});
 box.append(units,out,copy);
}
if($("compareResult")){
 const box=panel($("compareResult"));
 function draw(){
 const sizes=["compA","compB"].map(id=>$(id).selectedOptions[0].textContent);
 const data=sizes.map(s=>s.match(/(\d+)\s*×\s*(\d+)/));
 if(data.some(x=>!x))return;
 const k=120/Math.max(...data.map(x=>+x[2]));
 box.replaceChildren();
 data.forEach((d,i)=>{const a=el("div",sizes[i].split(/[（ (]/)[0]);a.className="scale-sheet";a.title=sizes[i];a.style.width=d[1]*k+"px";a.style.height=d[2]*k+"px";box.append(a)});
 box.append(el("span","同じ縮尺で比較（実寸ではありません）"))
 }
 draw();$("compareForm").addEventListener("change",draw)
}
if($("scaleForm")){
 const b=panel($("scaleForm").querySelector("button")||$("scaleW").parentElement);b.append("倍率を試す ");
 for(const [title,w,h,t] of [["A4 → A5",210,297,148],["A4 → A3",210,297,297],["A3 → A4",297,420,210]]){
 b.append(button(title,()=>{["scaleW","scaleH","scaleTarget"].forEach((id,i)=>$(id).value=[w,h,t][i]);$("scaleW").dispatchEvent(new Event("input"))}))
 }
}
if($("imposeForm")){
 const b=document.querySelector(".preset-controls")||panel($("imposeForm"));
 for(const [title,key] of [["A4にA8カード","custom"]]){
 b.classList.add("measure-panel");b.append(button(title,()=>{for(const [id,v] of [["imposeSheet","a4"],["imposeItem",key]]){
 $(id).value=v;$(id).dispatchEvent(new Event("change",{bubbles:true}))}
 if(key==="custom"){$("imposeItemW").value=52;$("imposeItemH").value=74}
 $("imposeForm").requestSubmit()}))
 }
}
if(path==="/tools/actual-size/"){
 const b=panel(document.querySelector("main .intro")||document.querySelector("h1"));
 const r=el("input",""),line=el("div",""),out=el("output","");
 r.type="range";r.min=80;r.max=400;r.step=.5;r.value=189;r.setAttribute("aria-label","50mmの表示幅");
 line.className="screen-rule";
 function draw(){line.style.width=r.value+"px";line.replaceChildren();for(let i=0;i<=50;i++){
 const mark=el("span",i%10?"":String(i));mark.style.left=i*2+"%";mark.style.setProperty("--tick",(i%10?i%5?6:10:15)+"px");line.append(mark)}
 out.value="50 mm（画面上 "+r.value+" px）"}
 r.oninput=draw;draw();
 b.append(el("h2","スマホの定規"),el("p","手元の定規で0から50の間が5cmになるよう調整してください。画面の拡大や向きの変更後は再調整が必要です。"),line,r,button("−",()=>{r.stepDown();draw()}),button("＋",()=>{r.stepUp();draw()}),out)
}
const nav=document.querySelector(".mobile-tab-nav");
if(nav){
 const update=()=>{nav.hidden=!!document.activeElement?.matches("input,textarea,select,[contenteditable=true]")};
 document.addEventListener("focusin",update);document.addEventListener("focusout",()=>setTimeout(update,0))
}
})();
