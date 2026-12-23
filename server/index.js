'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{WebSocketServer}=require('ws');
const PORT=+process.env.PORT||8080,DATA=process.env.DATA_DIR||path.join(__dirname,'data'),PUB=path.join(__dirname,'..','public'),DAY=864e5,MAXR=300;
const rooms=new Map(),rid=n=>crypto.randomBytes(n).toString('hex'),hash=(p,s)=>crypto.createHash('sha256').update(s+p).digest('hex');
fs.mkdirSync(DATA,{recursive:true});const FILE=path.join(DATA,'rooms.json');
try{for(const r of JSON.parse(fs.readFileSync(FILE,'utf8')))rooms.set(r.id,{...r,tokens:new Set(r.tokens||[]),players:new Map()})}catch{}
let dirty=false;const markDirty=()=>{dirty=true};
setInterval(()=>{if(!dirty)return;dirty=false;try{fs.writeFileSync(FILE,JSON.stringify([...rooms.values()].map(r=>({id:r.id,name:r.name,salt:r.salt,pw:r.pw,created:r.created,last:r.last,ep:r.ep,tokens:[...r.tokens]}))))}catch(e){console.error(e.message)}},3000);
const MIME={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml','.webp':'image/webp'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'content-type'};
const json=(res,o,s=200)=>{res.writeHead(s,{'content-type':'application/json','cache-control':'no-store',...cors});res.end(JSON.stringify(o))};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://x');
 if(req.method==='OPTIONS'){res.writeHead(204,cors);return res.end()}
 if(u.pathname==='/api/rooms'){
  if(req.method==='GET')return json(res,[...rooms.values()].map(r=>({id:r.id,name:r.name,locked:!!r.pw,players:r.players.size,max:8})));
  if(req.method==='POST'){let b='';req.on('data',c=>{b+=c;if(b.length>2000)req.destroy()});req.on('end',()=>{let d;try{d=JSON.parse(b)}catch{return json(res,{error:'Bad request'},400)}
   if(!/^[A-Za-z0-9 ]{1,20}$/.test(d.name||''))return json(res,{error:'방 이름은 영어/숫자 1~20자만 가능합니다.'},400);
   if(rooms.size>=MAXR)return json(res,{error:'방이 너무 많습니다.'},503);
   const salt=rid(8),pw=d.password?hash(String(d.password).slice(0,64),salt):'',id=rid(4),tk=rid(16);
   rooms.set(id,{id,name:d.name,salt,pw,created:Date.now(),last:Date.now(),ep:0,tokens:new Set([tk]),players:new Map()});markDirty();json(res,{id,tk})});return}
  return json(res,{error:'Method'},405)}
 if(u.pathname==='/healthz'){res.writeHead(200);return res.end('ok')}
 let f=path.normalize(decodeURIComponent(u.pathname));if(f.endsWith('/')||f==='.')f='/index.html';const fp=path.join(PUB,f);
 if(!fp.startsWith(PUB)){res.writeHead(403);return res.end()}
 fs.readFile(fp,(e,buf)=>{if(e){res.writeHead(404);return res.end('Not found')}res.writeHead(200,{'content-type':MIME[path.extname(fp)]||'application/octet-stream','cache-control':f==='/sw.js'?'no-cache':'public,max-age=0,must-revalidate'});res.end(buf)})});
const wss=new WebSocketServer({server,path:'/ws',maxPayload:4096});
const bcast=(room,o,except)=>{const s=JSON.stringify(o);for(const p of room.players.values())if(p!==except&&p.ws.readyState===1)p.ws.send(s)};
const pub=p=>({id:p.id,nick:p.nick,color:p.color,hand:p.hand,score:p.score});
/* 전투 판정: 부채꼴 + 넉넉한 거리/각도 허용 (주먹 2.6m, 발차기 3m, 각도 약 63도, 1m 안은 무조건 명중) */
function strike(room,a,kind,h){const k=kind==='k',range=k?3:2.6,dmg=k?24:(h===a.hand?18:14),kb=k?14:9,fx=-Math.sin(a.r),fz=-Math.cos(a.r),now=Date.now();let best=null,bs=1e9;
 for(const q of room.players.values()){if(q===a||q.dead||now<q.inv)continue;const dx=q.x-a.x,dz=q.z-a.z,d=Math.hypot(dx,dz);if(d>range+.35||Math.abs(q.y-a.y)>1.8)continue;const c=d<1?1:(fx*dx+fz*dz)/d;if(c<.45)continue;const sc=d*(2-c);if(sc<bs){bs=sc;best=q}}
 if(!best)return;const q=best;q.hp-=dmg;a.lc=q.lc=now;bcast(room,{t:'hit',id:q.id,by:a.id,hp:Math.max(0,Math.round(q.hp)),kx:+(fx*kb).toFixed(2),kz:+(fz*kb).toFixed(2),k:k?1:0});
 if(q.hp<=0){q.dead=true;q.hp=0;a.score++;q.resp=now+2500;bcast(room,{t:'ko',id:q.id,by:a.id,sc:a.score})}}
wss.on('connection',ws=>{let me=null,room=null;ws.isAlive=true;ws.on('pong',()=>ws.isAlive=true);const kill=setTimeout(()=>{if(!me)ws.close()},6000),tx=o=>ws.send(JSON.stringify(o));
 ws.on('message',raw=>{let d;try{d=JSON.parse(raw)}catch{return}if(!d||typeof d!=='object')return;const now=Date.now();
  if(!me){if(d.t!=='join')return;const r=rooms.get(d.room);if(!r)return tx({t:'err',c:'nf',m:'방을 찾을 수 없습니다.'});
   const tokOk=d.tk&&r.tokens.has(d.tk),ok=!r.pw||tokOk||(d.pw!=null&&hash(String(d.pw).slice(0,64),r.salt)===r.pw);
   if(!ok)return tx({t:'err',c:'pw',m:'비밀번호가 틀렸습니다.'});if(r.players.size>=8)return tx({t:'err',c:'full',m:'방이 가득 찼습니다.'});
   let tk;if(r.pw&&d.save&&!tokOk){tk=rid(16);r.tokens.add(tk);if(r.tokens.size>50)r.tokens.delete(r.tokens.values().next().value);markDirty()}
   me={id:rid(4),ws,nick:String(d.nick||'player').slice(0,14),color:/^#[0-9a-f]{6}$/i.test(d.color)?d.color:'#e8322b',hand:d.hand?1:0,x:0,y:0,z:0,r:0,hp:100,dead:false,inv:0,lc:0,lp:[0,0],lk:0,lchat:0,score:0,resp:0};
   room=r;clearTimeout(kill);tx({t:'welcome',id:me.id,ep:r.ep,tk,players:[...r.players.values()].map(pub)});bcast(r,{t:'join',p:pub(me)});r.players.set(me.id,me);r.last=now;markDirty();return}
  room.last=now;
  switch(d.t){
   case 's':{if(!Array.isArray(d.p))return;const[x,y,z]=d.p.map(Number),r=+d.r;if(![x,y,z,r].every(Number.isFinite)||Math.abs(x)>80||Math.abs(z)>80||y<-5||y>20)return;me.x=x;me.y=y;me.z=z;me.r=r;break}
   case 'p':{const h=d.h?1:0;if(me.dead||now<me.lp[h]+200)return;me.lp[h]=now;me.lc=now;if(Number.isFinite(+d.r))me.r=+d.r;bcast(room,{t:'pa',id:me.id,h},me);strike(room,me,'p',h);break}
   case 'k':{if(me.dead||now<me.lk+700)return;me.lk=now;me.lc=now;if(Number.isFinite(+d.r))me.r=+d.r;bcast(room,{t:'ka',id:me.id},me);strike(room,me,'k',0);break}
   case 'c':{if(typeof d.m!=='string'||now<me.lchat+400)return;me.lchat=now;bcast(room,{t:'c',id:me.id,m:d.m.slice(0,120)},me);break}
   case 'ride':{if(me.dead)return;if((+d.ep||0)>=room.ep){room.ep++;markDirty()}me.inv=now+6500;tx({t:'ep',ep:room.ep,rider:1});bcast(room,{t:'ep',ep:room.ep,by:me.id},me);break}
  }});
 ws.on('close',()=>{clearTimeout(kill);if(me&&room){room.players.delete(me.id);bcast(room,{t:'bye',id:me.id});room.last=Date.now();markDirty()}})});
setInterval(()=>{for(const r of rooms.values()){if(!r.players.size)continue;const rows=[];for(const p of r.players.values())rows.push([p.id,+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2),+p.r.toFixed(3),Math.round(p.hp)]);bcast(r,{t:'s',p:rows})}},66);
setInterval(()=>{const now=Date.now();for(const r of rooms.values())for(const p of r.players.values()){if(p.dead){if(now>=p.resp){p.dead=false;p.hp=100;p.inv=now+1500;bcast(r,{t:'resp',id:p.id})}}else if(p.hp<100&&now-p.lc>4000)p.hp=Math.min(100,p.hp+.7)}},100);
setInterval(()=>{const now=Date.now();for(const [id,r] of rooms)if(!r.players.size&&now-r.last>DAY)rooms.delete(id);markDirty()},600000);
setInterval(()=>wss.clients.forEach(w=>{if(!w.isAlive)return w.terminate();w.isAlive=false;w.ping()}),25000);
server.listen(PORT,()=>console.log('BUSINESSMAN server on :'+PORT));
