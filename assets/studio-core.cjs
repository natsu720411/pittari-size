module.exports=(function geometry(){
 const fit=(w,h,W,H)=>{if(![w,h,W,H].every(x=>Number.isFinite(x)&&x>0))throw Error("寸法を確認してください");const s=Math.min(W/w,H/h);return {w:w*s,h:h*s,x:(W-w*s)/2,y:(H-h*s)/2}};
 const pages=(s,n)=>{if(!Number.isInteger(n)||n<1||n>30)throw Error("PDFは30ページまでです");if(!s.trim())return Array.from({length:n},(_,i)=>i);const out=[];for(const t of s.split(",")){const m=t.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);if(!m)throw Error("ページ番号の形式を確認してください");const a=+m[1],b=+(m[2]||m[1]);if(a<1||b<a||b>n)throw Error("ページ範囲が無効です");for(let i=a;i<=b;i++){out.push(i-1);if(out.length>30)throw Error("最大30ページです")}}return out};
 const tiles=(w,h,m,o)=>{const W=210-2*m,H=297-2*m,sx=W-o,sy=H-o;if(!(w>0&&h>0&&sx>0&&sy>0))throw Error("寸法を確認してください");const nx=Math.max(1,Math.ceil((w-o)/sx)),ny=Math.max(1,Math.ceil((h-o)/sy));if(nx*ny>30)throw Error("30ページ以内にしてください");return {W,H,sx,sy,nx,ny}};
 return {fit,pages,tiles};
})();
