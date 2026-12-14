// GameHub server — بدون نیاز به نصب پکیج. اجرا:  node server.js
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,DBF=path.join(process.env.DATA_DIR||__dirname,'db.json'),PUB=path.join(__dirname,'public');
let db={users:{},friends:{},reqs:[],msgs:{},seq:0};
try{db=Object.assign(db,JSON.parse(fs.readFileSync(DBF,'utf8')))}catch(e){}
let st=0;const save=()=>{clearTimeout(st);st=setTimeout(()=>fs.writeFile(DBF,JSON.stringify(db),()=>{}),300)};
const pub=u=>({id:u.id,name:u.name,ch:u.ch});
const key=(a,b)=>[a,b].sort().join('|');
const isF=(a,b)=>(db.friends[a]||[]).includes(b);
const CHS=['ayl','savi','blue','goth','nyx'];
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.vrm':'application/octet-stream','.vrma':'application/octet-stream','.json':'application/json'};
function send(res,c,o){res.writeHead(c,{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type,x-token'});res.end(JSON.stringify(o))}
const body=req=>new Promise(r=>{let d='';req.on('data',c=>{d+=c;if(d.length>1e5)req.destroy()});req.on('end',()=>{try{r(JSON.parse(d||'{}'))}catch(e){r({})}})});
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://x'),p=url.pathname;
 if(req.method==='OPTIONS')return send(res,204,{});
 if(!p.startsWith('/api/')){ // فایل‌های استاتیک
  const IDX=path.join(__dirname,'index.html');let f=(p==='/'||p==='/index.html')?(fs.existsSync(IDX)?IDX:path.join(PUB,'index.html')):path.join(PUB,decodeURIComponent(p));if(!(f.startsWith(PUB)||f===IDX))return send(res,403,{});
  return fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);return res.end('not found')}res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});res.end(d)})}
 const r=p.slice(5).split('/'),b=req.method==='POST'?await body(req):{},tok=req.headers['x-token']||'';
 const me=Object.values(db.users).find(u=>u.token===tok&&tok);
 const need=()=>{if(!me){send(res,401,{error:'unauthorized'});return false}return true};
 try{
 if(r[0]==='check'){const id=(url.searchParams.get('id')||'').toLowerCase();return send(res,200,{free:/^[a-z][a-z0-9_]{3,19}$/.test(id)&&!db.users[id]})}
 if(r[0]==='register'){const id=String(b.id||'').toLowerCase(),name=String(b.name||'').trim().slice(0,20);
  if(!/^[a-z][a-z0-9_]{3,19}$/.test(id))return send(res,400,{error:'آیدی نامعتبره'});if(name.length<2)return send(res,400,{error:'اسم کوتاهه'});
  if(db.users[id])return send(res,409,{error:'این آیدی قبلاً گرفته شده'});
  const u=db.users[id]={id,name,ch:CHS.includes(b.ch)?b.ch:'ayl',token:crypto.randomBytes(16).toString('hex'),t:Date.now()};save();return send(res,200,{token:u.token,user:pub(u)})}
 if(r[0]==='profile'){if(!need())return;if(CHS.includes(b.ch))me.ch=b.ch;save();return send(res,200,{ok:1})}
 if(r[0]==='search'){if(!need())return;const q=(url.searchParams.get('q')||'').toLowerCase().replace(/^@/,'');
  return send(res,200,{users:q?Object.values(db.users).filter(u=>u.id!==me.id&&u.id.includes(q)).slice(0,20).map(pub):[]})}
 if(r[0]==='user'){if(!need())return;const u=db.users[(r[1]||'').toLowerCase()];return u?send(res,200,pub(u)):send(res,404,{error:'پیدا نشد'})}
 if(r[0]==='state'){if(!need())return;const g=id=>db.users[id]&&pub(db.users[id]);
  return send(res,200,{friends:(db.friends[me.id]||[]).map(g).filter(Boolean),in:db.reqs.filter(x=>x.to===me.id).map(x=>g(x.from)).filter(Boolean),out:db.reqs.filter(x=>x.from===me.id).map(x=>g(x.to)).filter(Boolean)})}
 if(r[0]==='friend'){if(!need())return;const link=(a,c)=>{(db.friends[a]=db.friends[a]||[]).includes(c)||db.friends[a].push(c)};
  if(r[1]==='request'){const to=String(b.to||'').toLowerCase();if(!db.users[to]||to===me.id)return send(res,400,{error:'کاربر نامعتبره'});if(isF(me.id,to))return send(res,400,{error:'دوست هستید'});
   if(db.reqs.some(x=>x.from===to&&x.to===me.id)){db.reqs=db.reqs.filter(x=>!(x.from===to&&x.to===me.id));link(me.id,to);link(to,me.id)}
   else if(!db.reqs.some(x=>x.from===me.id&&x.to===to))db.reqs.push({from:me.id,to});save();return send(res,200,{ok:1})}
  if(r[1]==='accept'||r[1]==='reject'){const f=String(b.from||'').toLowerCase();const had=db.reqs.some(x=>x.from===f&&x.to===me.id);db.reqs=db.reqs.filter(x=>!(x.from===f&&x.to===me.id));
   if(had&&r[1]==='accept'){link(me.id,f);link(f,me.id)}save();return send(res,200,{ok:1})}}
 if(r[0]==='chat'){if(!need())return;const o=(r[1]||'').toLowerCase();if(!db.users[o]||!isF(me.id,o))return send(res,403,{error:'فقط با دوستات می‌تونی چت کنی'});const k=key(me.id,o),L=db.msgs[k]=db.msgs[k]||[];
  if(req.method==='POST'){const text=String(b.text||'').trim().slice(0,1000);if(!text)return send(res,400,{error:'پیام خالیه'});L.push({i:++db.seq,from:me.id,text,t:Date.now()});if(L.length>2000)L.shift();save();return send(res,200,{ok:1})}
  const after=+url.searchParams.get('after')||0;return send(res,200,{messages:L.filter(m=>m.i>after).slice(-200)})}
 send(res,404,{error:'not found'})}catch(e){console.error(e);send(res,500,{error:'server error'})}
}).listen(PORT,()=>console.log('GameHub server on http://localhost:'+PORT));
