const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const home=read('assets/home.js');
const index=JSON.parse(home.split('const SEARCH_INDEX=')[1].split(';\nconst normalize=')[0]);
for(const name of ['home','app'])test(name+' search',()=>{
 const s=read('assets/'+name+'.js');
 const chunk=s.slice(s.indexOf('const normalize='),s.indexOf(name==='home'?'function link(':'function render(){',s.indexOf('function hits(')));
 const hits=vm.runInNewContext(chunk+';hits',{SEARCH_INDEX:index,search:index});
 for(const q of ['Ａ４は何センチ？','a4 何cm','297×210','21×29.7','29.7cm × 21cm','２１０ｍｍ×２９７ｍｍ'])assert.equal(hits(q)[0]?.url,'/paper/a4/',q);
 assert.equal(hits('A4 封筒').length>0,true);
 assert.equal(hits('該当なし123').length,0);
 assert.ok(hits('名刺 QR').some(x=>x.url==='/tools/qr-business-card/'));
});
test('site navigation and release bundle',()=>{
 const urls=new Set(Array.from(read('sitemap.xml').matchAll(/<loc>https:\/\/pittari-size.vercel.app([^<]+)</g),m=>m[1]));
 for(const u of ['/','/paper/a4/','/paper/b2/','/paper/a8/','/paper/b0/','/paper/a5/','/guides/convenience-print/','/guides/id-photo-sizes/','/guides/paper-size-comparisons/']){
 const html=read(u.slice(1)+'index.html');
 for(const [,href] of html.matchAll(/href="(\/[^"?#]*\/)(?:[?#][^"]*)?"/g))assert.ok(urls.has(href),href);
 }
 const tmp=fs.mkdtempSync(require('node:os').tmpdir()+'/pittari-');
 try{
 fs.mkdirSync(tmp+'/assets');fs.mkdirSync(tmp+'/paper/a4',{recursive:true});
 for(const n of ['app','home','assist','metrics'])fs.writeFileSync(tmp+'/assets/'+n+'.js',read('assets/'+n+'.js'));
 fs.writeFileSync(tmp+'/paper/a4/index.html',read('paper/a4/index.html'));
 require('./prepare.cjs')(tmp,['/paper/a4/'],{GA4_MEASUREMENT_ID:'G-TEST000001',ADSENSE_CLIENT_ID:'ca-pub-1234567890123456',RAKUTEN_A4_URL:'https://example.com/'});
 const result=fs.readFileSync(tmp+'/paper/a4/index.html','utf8');assert.match(result,/G-TEST000001/);assert.match(result,/google-adsense-account/);assert.doesNotMatch(result,/sponsored/);
 for(const n of ['home','app'])new vm.Script(fs.readFileSync(tmp+'/assets/'+n+'.js','utf8'))
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
test('both search indexes match sitemap',()=>{
 const s=read('assets/app.js');
 assert.deepEqual(JSON.parse(s.slice(s.indexOf(',search=')+8,s.indexOf(';const g=id=>'))),index);
 assert.equal(index.length,(read('sitemap.xml').match(/<loc>/g)||[]).length)
});
