"use strict";
(()=>{const extraCore=(function core(){
 const size=(w,h)=>{if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)throw Error("用紙寸法を確認してください");return [w,h]};
 const weight=(w,h,g,n)=>{size(w,h);if(!(g>0&&n>0&&Number.isInteger(n)))throw Error("坪量・枚数を確認してください");return w*h*g*n/1e6};
 const lines=(w,h,m,s,grid)=>{size(w,h);if(!(m>=0&&m*2<Math.min(w,h)&&s>=1&&s<=30))throw Error("余白と間隔を確認してください");const out=[];for(let i=0;i<=Math.floor((h-2*m)/s+1e-9);i++){const y=m+i*s;out.push([m,y,w-m,y])}if(grid)for(let i=0;i<=Math.floor((w-2*m)/s+1e-9);i++){const x=m+i*s;out.push([x,m,x,h-m])}return out};
 return {weight,lines};
})();(function browser(){
 const f=document.querySelector("[data-extra]");if(!f)return;
 const $=id=>document.getElementById(id),kind=f.dataset.extra,status=$("extra-status"),value=id=>$(id).value;
 const n=id=>{const el=$(id);if(!el.value||!el.checkValidity())throw Error("入力値を確認してください");const x=Number(el.value);if(!Number.isFinite(x))throw Error("数値を入力してください");return x};
 const dims=()=>{let a=value("paper").split(",").map(Number);return $("orient")?.value==="landscape"?a.reverse():a};
 function save(blob,name){if(!blob)throw Error("ファイルを作成できませんでした");const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);status.textContent="保存処理を開始しました。ダウンロードをご確認ください。"}
 let image=null,serial=0;
 if(kind==="image"){
 $("image").addEventListener("change",async()=>{const token=++serial;image=null;$("original-size").textContent="";const file=$("image").files[0];if(!file)return;try{if(file.size>20*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error("20MB以下のJPEG・PNG・WebPを選んでください");const u=URL.createObjectURL(file);let im=new Image();try{im.src=u;await im.decode()}finally{URL.revokeObjectURL(u)}if(token!==serial)return;if(im.naturalWidth*im.naturalHeight>60000000)throw Error("元画像が大きすぎます");image=im;const s=Math.min(1,6000/im.naturalWidth,6000/im.naturalHeight,Math.sqrt(24000000/(im.naturalWidth*im.naturalHeight)));$("width").value=Math.max(1,Math.floor(im.naturalWidth*s));$("height").value=Math.max(1,Math.floor(im.naturalHeight*s));$("original-size").textContent=im.naturalWidth+"×"+im.naturalHeight+" px / "+Math.round(file.size/1024)+" KB";status.textContent=""}catch(e){if(token===serial)status.textContent=e.message}});
 for(const [a,b,ratio] of [["width","height",()=>image.naturalHeight/image.naturalWidth],["height","width",()=>image.naturalWidth/image.naturalHeight]])$(a).addEventListener("input",()=>{if(image&&$("keep").checked&&$(a).valueAsNumber>0)$(b).value=Math.max(1,Math.round($(a).valueAsNumber*ratio()))});
 }
 f.addEventListener("submit",async e=>{e.preventDefault();const button=f.querySelector("button");button.disabled=true;try{
 if(kind==="image"){if(!image)throw Error("画像の読み込みを確認してください");const w=n("width"),h=n("height");if(w*h>24000000)throw Error("2400万画素以下に設定してください");const c=document.createElement("canvas");c.width=w;c.height=h;const ctx=c.getContext("2d"),type=value("format");if(type==="image/jpeg"){ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h)}ctx.drawImage(image,0,0,w,h);const blob=await new Promise(r=>c.toBlob(r,type,n("quality")/100));if(blob?.type!==type)throw Error("このブラウザは指定の形式に対応していません");save(blob,"resized."+({"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[type]));status.textContent+=" 出力："+Math.round(blob.size/1024)+" KB";return}
 const [w,h]=dims();
 if(kind==="weight"){const g=extraCore.weight(w,h,n("gsm"),n("count"));status.textContent=g.toLocaleString("ja-JP",{maximumFractionDigits:3})+" g（"+(g/1000).toLocaleString("ja-JP",{maximumFractionDigits:6})+" kg）";return}
 const doc=new window.PittariVectorPDF.PDF();
 if(kind==="address"){const y=n("offset"),cw=w-20,ch=45;if(y+ch>h)throw Error("位置が封筒からはみ出します");const c=document.createElement("canvas"),scale=600/25.4;c.width=Math.round(cw*scale);c.height=Math.round(ch*scale);const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle="#111";ctx.textBaseline="top";const rows=[value("zip").trim(),...value("address").trim().split(/\r?\n/),value("recipient").trim()].filter(Boolean);if(rows.length>6||!value("recipient").trim()||!value("address").trim())throw Error("住所と氏名を入力し、全体を6行以内にしてください");const step=ch*scale/rows.length;rows.forEach((s,i)=>{ctx.font=Math.floor(Math.min(step*.65,scale*(i===rows.length-1?5.5:4)))+"px sans-serif";ctx.fillText(s,1,i*step,c.width-2)});doc.addPage(w,h).jpeg(c,10,y,cw,ch);save(doc.blob(),"envelope-address.pdf");return}
 const lines=extraCore.lines(w,h,n("margin"),n("spacing"),kind==="grid"),count=n("count");for(let i=0;i<count;i++){const p=doc.addPage(w,h);for(const l of lines)p.line(...l,value("color"),.15)}save(doc.blob(),kind+"-paper.pdf");
 }catch(err){status.textContent=err.message||"作成に失敗しました"}finally{button.disabled=false}});
})();})();
