module.exports=(function core(){
 const size=(w,h)=>{if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)throw Error("用紙寸法を確認してください");return [w,h]};
 const weight=(w,h,g,n)=>{size(w,h);if(!(g>0&&n>0&&Number.isInteger(n)))throw Error("坪量・枚数を確認してください");return w*h*g*n/1e6};
 const lines=(w,h,m,s,grid)=>{size(w,h);if(!(m>=0&&m*2<Math.min(w,h)&&s>=1&&s<=30))throw Error("余白と間隔を確認してください");const out=[];for(let i=0;i<=Math.floor((h-2*m)/s+1e-9);i++){const y=m+i*s;out.push([m,y,w-m,y])}if(grid)for(let i=0;i<=Math.floor((w-2*m)/s+1e-9);i++){const x=m+i*s;out.push([x,m,x,h-m])}return out};
 return {weight,lines};
})();
