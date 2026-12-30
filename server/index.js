'use strict';
const clean=require('../public/profanity.js'),RIDE_CD=180000,VOTE_MS=15000,MAPS=['garage','lot','practice','track'];
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{WebSocketServer}=require('ws');
const PORT=+process.env.PORT||8080,DATA=process.env.DATA_DIR||path.join(__dirname,'data'),PUB=path.join(__dirname,'..','public'),DAY=864e5,MAXR=300,STARTED=Date.now();
const rooms=new Map(),rid=n=>crypto.randomBytes(n).toString('hex'),hash=(p,s)=>crypto.createHash('sha256').update(s+p).digest('hex'),scr=(p,s)=>crypto.scryptSync(String(p),s,32).toString('hex');
const eq=(a,b)=>a.length===b.length&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
fs.mkdirSync(DATA,{recursive:true});const FILE=path.join(DATA,'rooms.json'),AFILE=path.join(DATA,'admin.json'),LOGF=path.join(DATA,'server.log');
try{if(fs.statSync(LOGF).size>5e6)fs.truncateSync(LOGF)}catch{}
try{for(const r of JSON.parse(fs.readFileSync(FILE,'utf8')))rooms.set(r.id,{...r,invites:r.invites||[],tokens:new Set(r.tokens||[]),players:new Map()})}catch{}
const ENV_PW=process.env.ADMIN_PASSWORD,ENV_USER=process.env.ADMIN_USER||'admin';
let admin;
if(ENV_PW){const sl=rid(8);admin={user:ENV_USER,salt:sl,hash:scr(ENV_PW,sl),must:false,env:true};if(ENV_PW==='admin'||ENV_PW.length<8)console.warn('[경고] ADMIN_PASSWORD가 너무 약합니다. 8자 이상의 강한 비밀번호를 사용하세요.')}
else try{admin=JSON.parse(fs.readFileSync(AFILE,'utf8'))}catch{const sl=rid(8);admin={user:'admin',salt:sl,hash:scr('admin',sl),must:true};try{fs.writeFileSync(AFILE,JSON.stringify(admin))}catch{}}
const saveAdmin=()=>{if(admin.env)return;try{fs.writeFileSync(AFILE,JSON.stringify(admin))}catch{}};
let dirty=false;const markDirty=()=>{dirty=true};
const ser=r=>({id:r.id,name:r.name,salt:r.salt,pw:r.pw,invite:!!r.invite,owner:r.owner,created:r.created,last:r.last,ep:r.ep,map:r.map||'garage',tokens:[...r.tokens],invites:r.invites});
setInterval(()=>{if(!dirty)return;dirty=false;try{fs.writeFileSync(FILE,JSON.stringify([...rooms.values()].map(ser)))}catch(e){console.error(e.message)}},3000);
/* ---------- 로그 / 통계 ---------- */
const LOGS=[],C={joins:0,chat:0,punch:0,kick:0,hit:0,ko:0,rides:0,fails:0};let seq=0,peak=0;
function log(room,p,type,detail){const e={i:++seq,ts:Date.now(),room:room?room.id:'-',rn:room?room.name:'-',pid:p?p.id:'-',nick:p?p.nick:'-',type,detail:detail||''};LOGS.push(e);if(LOGS.length>3000)LOGS.shift();fs.appendFile(LOGF,JSON.stringify(e)+'\n',()=>{})}
const online=()=>{let n=0;for(const r of rooms.values())n+=r.players.size;return n};
/* ---------- HTTP ---------- */
const MIME={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml','.webp':'image/webp'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'content-type,x-admin-token'};
const json=(res,o,s=200)=>{res.writeHead(s,{'content-type':'application/json','cache-control':'no-store',...cors});res.end(JSON.stringify(o))};
const body=(req,res,cb)=>{let b='';req.on('data',c=>{b+=c;if(b.length>4000)req.destroy()});req.on('end',()=>{let d;try{d=JSON.parse(b||'{}')}catch{return json(res,{error:'Bad request'},400)}cb(d||{})})};
const PAGES={'/':'index.html','/room':'room.html','/play':'play.html','/tutorial':'tutorial.html','/dashboard':'dashboard.html','/mobile':'mobile.html','/admin':'admin.html'};
const pubRoom=r=>({id:r.id,name:r.name,locked:!!r.pw,invite:!!r.invite,players:r.players.size,max:8,created:r.created});
const sessions=new Map(),fails=new Map();
function adm(req,res,allowMust){const t=req.headers['x-admin-token'],e=sessions.get(t);if(!e||e<Date.now()){json(res,{error:'unauthorized'},401);return false}if(admin.must&&!allowMust){json(res,{error:'비밀번호를 먼저 변경해야 합니다.',must:true},403);return false}sessions.set(t,Date.now()+7200e3);return true}
const CODEA='ABCDEFGHJKMNPQRSTUVWXYZ23456789',newCode=()=>[...crypto.randomBytes(8)].map(b=>CODEA[b%CODEA.length]).join('');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://x'),p=u.pathname,POST=req.method==='POST';
 if(req.method==='OPTIONS'){res.writeHead(204,cors);return res.end()}
 /* 방 */
 if(p==='/api/rooms'&&req.method==='GET')return json(res,[...rooms.values()].map(pubRoom));
 if(p==='/api/room'&&req.method==='GET'){const r=rooms.get(u.searchParams.get('id'));return r?json(res,pubRoom(r)):json(res,{error:'방을 찾을 수 없습니다.'},404)}
 if(p==='/api/status')return json(res,{rooms:rooms.size,players:online()});
 if(p==='/api/rooms'&&POST)return body(req,res,d=>{
  if(!/^[A-Za-z0-9 ]{1,20}$/.test(d.name||''))return json(res,{error:'방 이름은 영어/숫자 1~20자만 가능합니다.'},400);
  if(rooms.size>=MAXR)return json(res,{error:'방이 너무 많습니다.'},503);
  const invite=!!d.invite,salt=rid(8),pw=(!invite&&d.password)?hash(String(d.password).slice(0,64),salt):'',id=rid(4),tk=rid(16),ok=rid(16);
  const r={id,name:d.name,salt,pw,invite,owner:ok,created:Date.now(),last:Date.now(),ep:0,map:'garage',tokens:new Set([tk,ok]),invites:[],players:new Map()};rooms.set(id,r);markDirty();log(r,null,'room_create',(invite?'초대 전용':pw?'비밀번호':'공개'));json(res,{id,tk,ok})});
 /* 초대장 */
 if(p==='/api/invites'&&POST)return body(req,res,d=>{const r=rooms.get(d.room);if(!r||!r.invite||d.ok!==r.owner)return json(res,{error:'권한이 없습니다.'},403);
  const uses=Math.max(1,Math.min(8,d.uses|0||1)),min=Math.max(1,Math.min(10080,d.minutes|0||60)),now=Date.now(),inv={code:newCode(),uses,used:0,exp:now+min*60000,created:now,revoked:false};
  r.invites.push(inv);if(r.invites.length>30)r.invites.shift();markDirty();log(r,null,'invite_create','코드 ****'+inv.code.slice(-4)+' · '+uses+'명 · '+min+'분');json(res,inv)});
 if(p==='/api/invites'&&req.method==='GET'){const r=rooms.get(u.searchParams.get('room'));if(!r||u.searchParams.get('ok')!==r.owner)return json(res,{error:'권한이 없습니다.'},403);return json(res,r.invites)}
 if(p==='/api/invites/revoke'&&POST)return body(req,res,d=>{const r=rooms.get(d.room);if(!r||d.ok!==r.owner)return json(res,{error:'권한이 없습니다.'},403);const i=r.invites.find(x=>x.code===d.code);if(i){i.revoked=true;markDirty();log(r,null,'invite_revoke','****'+i.code.slice(-4))}json(res,{ok:1})});
 /* 관리자 */
 if(p==='/api/admin/login'&&POST){const ip=req.socket.remoteAddress,f=fails.get(ip)||{n:0,t:0};if(f.n>=5&&Date.now()-f.t<600e3)return json(res,{error:'로그인 시도가 너무 많습니다. 10분 후 다시 시도하세요.'},429);
  return body(req,res,d=>{if(String(d.user)===admin.user&&eq(scr(d.password||'',admin.salt),admin.hash)){fails.delete(ip);const t=rid(24);sessions.set(t,Date.now()+7200e3);log(null,null,'admin_login','');return json(res,{token:t,must:admin.must})}
   f.n++;f.t=Date.now();fails.set(ip,f);log(null,null,'admin_login_fail',ip);json(res,{error:'아이디 또는 비밀번호가 틀렸습니다.'},401)})}
 if(p==='/api/admin/password'&&POST)return body(req,res,d=>{if(!adm(req,res,true))return;if(admin.env)return json(res,{error:'관리자 비밀번호는 서버 환경변수(ADMIN_PASSWORD)로 관리됩니다. 호스팅 대시보드에서 변경하세요.'},400);
  if(!eq(scr(d.old||'',admin.salt),admin.hash))return json(res,{error:'현재 비밀번호가 틀렸습니다.'},400);
  const n=String(d.pw||'');if(n.length<8||n==='admin')return json(res,{error:'새 비밀번호는 8자 이상이며 admin일 수 없습니다.'},400);
  admin.salt=rid(8);admin.hash=scr(n,admin.salt);admin.must=false;saveAdmin();const cur=req.headers['x-admin-token'];for(const k of sessions.keys())if(k!==cur)sessions.delete(k);log(null,null,'admin_password','변경됨');json(res,{ok:1})});
 if(p==='/api/admin/stats'&&req.method==='GET'){if(!adm(req,res))return;
  return json(res,{uptime:process.uptime(),started:STARTED,env:!!admin.env,mem:process.memoryUsage().rss,node:process.version,rooms:rooms.size,online:online(),peak,sockets:wss.clients.size,totals:C,
   list:[...rooms.values()].map(r=>({id:r.id,name:r.name,locked:!!r.pw,invite:!!r.invite,ep:r.ep,map:r.map||'garage',created:r.created,last:r.last,invites:r.invites.filter(i=>!i.revoked&&i.exp>Date.now()&&i.used<i.uses).length,players:[...r.players.values()].map(q=>({id:q.id,nick:q.nick,hp:Math.round(q.hp),score:q.score}))}))})}
 if(p==='/api/admin/logs'&&req.method==='GET'){if(!adm(req,res))return;const a=+u.searchParams.get('after')||0;return json(res,{last:seq,logs:LOGS.filter(e=>e.i>a).slice(-500)})}
 if(p==='/api/admin/room/delete'&&POST)return body(req,res,d=>{if(!adm(req,res))return;const r=rooms.get(d.id);if(!r)return json(res,{error:'없는 방'},404);for(const q of r.players.values())q.ws.close();rooms.delete(r.id);markDirty();log(r,null,'admin_room_delete','');json(res,{ok:1})});
 if(p==='/api/admin/kick'&&POST)return body(req,res,d=>{if(!adm(req,res))return;const r=rooms.get(d.room),q=r&&r.players.get(d.id);if(!q)return json(res,{error:'없는 플레이어'},404);log(r,q,'admin_kick','');q.ws.close();json(res,{ok:1})});
 if(p==='/healthz'){res.writeHead(200);return res.end('ok')}
 /* 페이지 / 정적 파일 */
 if(p==='/join'){res.writeHead(302,{location:'/play'+u.search});return res.end()}
 const ua=req.headers['user-agent']||'';
 if(PAGES[p]&&p!=='/mobile'&&p!=='/admin'&&/Android|iPhone|iPad|iPod|Mobile|Opera Mini/i.test(ua)){res.writeHead(302,{location:'/mobile'});return res.end()}
 let f=PAGES[p]?'/'+PAGES[p]:path.normalize(decodeURIComponent(p));const fp=path.join(PUB,f);
 if(!fp.startsWith(PUB)){res.writeHead(403);return res.end()}
 fs.readFile(fp,(e,buf)=>{if(e){res.writeHead(404);return res.end('Not found')}res.writeHead(200,{'content-type':MIME[path.extname(fp)]||'application/octet-stream','cache-control':(f==='/sw.js'||f==='/admin.html')?'no-cache':'public,max-age=0,must-revalidate'});res.end(buf)})});
/* ---------- WebSocket ---------- */
const wss=new WebSocketServer({server,path:'/ws',maxPayload:4096});
const bcast=(room,o,except)=>{const s=JSON.stringify(o);for(const p of room.players.values())if(p!==except&&p.ws.readyState===1)p.ws.send(s)};
const pub=p=>({id:p.id,nick:p.nick,color:p.color,hand:p.hand,score:p.score});
function strike(room,a,kind,h){if(a.veh!=null)return;const k=kind==='k',range=k?3:2.6,dmg=k?24:(h===a.hand?18:14),kb=k?14:9,fx=-Math.sin(a.r),fz=-Math.cos(a.r),now=Date.now();let best=null,bs=1e9;
 for(const q of room.players.values()){if(q===a||q.dead||now<q.inv||q.veh!=null)continue;const dx=q.x-a.x,dz=q.z-a.z,d=Math.hypot(dx,dz);if(d>range+.35||Math.abs(q.y-a.y)>1.8)continue;const c=d<1?1:(fx*dx+fz*dz)/d;if(c<.45)continue;const sc=d*(2-c);if(sc<bs){bs=sc;best=q}}
 if(k)C.kick++;else C.punch++;
 if(!best){log(room,a,k?'kick':'punch',(k?'':(h?'오른손':'왼손')+' ')+'빗나감');return}
 hurt(room,a,best,dmg,+(fx*kb).toFixed(2),+(fz*kb).toFixed(2),k,k?'kick':'punch')}
function hurt(room,a,q,dmg,kx,kz,k,what){const now=Date.now();q.hp-=dmg;a.lc=q.lc=now;C.hit++;log(room,a,what,'→ '+q.nick+' -'+dmg);
 bcast(room,{t:'hit',id:q.id,by:a.id,hp:Math.max(0,Math.round(q.hp)),kx,kz,k:k?1:0});
 if(q.hp<=0){q.dead=true;q.hp=0;a.score++;q.resp=now+2500;C.ko++;log(room,a,'ko',q.nick+' 처치');bcast(room,{t:'ko',id:q.id,by:a.id,sc:a.score})}}
function relVeh(room,p,ex){const v=p.veh;if(v==null)return;p.veh=null;p.vst=null;delete room.veh[v];const q=room.vpos[v]||[p.x,p.z,p.r];
 const has=ex&&Number.isFinite(+ex.x)&&Number.isFinite(+ex.z);if(has){p.x=+ex.x;p.z=+ex.z;p.y=0}bcast(room,{t:'vex',id:p.id,v,x:q[0],z:q[1],r:q[2],ex:has?[p.x,p.z]:null});log(room,p,'drive','하차 #'+v)}
const voteMsg=room=>{const vt=room.vote,counts=[0,0,0,0];Object.values(vt.votes).forEach(m=>counts[m]++);return{t:'vote',end:Math.max(0,vt.end-Date.now()),counts}};
function earlyVote(room){const vt=room.vote;if(!vt)return;if(!room.players.size){clearTimeout(vt.t);room.vote=null;return}
 const age=Date.now()-vt.start;if([...room.players.keys()].every(id=>vt.votes[id]!=null)){if(age>=2500)resolveVote(room);else setTimeout(()=>earlyVote(room),2500-age+20)}}
function resolveVote(room){const vt=room.vote;if(!vt)return;clearTimeout(vt.t);room.vote=null;const counts=[0,0,0,0];Object.values(vt.votes).forEach(m=>counts[m]++);
 const mx=Math.max(...counts),tied=[];counts.forEach((n,i)=>{if(n===mx)tied.push(i)});const win=tied[Math.random()*tied.length|0],now=Date.now();
 room.map=MAPS[win];room.ep++;room.lastRide=now;markDirty();C.rides++;for(const q of room.players.values())if(q.veh!=null)relVeh(room,q,null);room.vpos={};
 log(room,null,'map_vote','결과 '+room.map+' ('+counts.join('/')+(tied.length>1?', 동률 추첨':'')+') → EPISODE '+room.ep);
 for(const q of room.players.values())if(q.ws.readyState===1)q.ws.send(JSON.stringify({t:'ep',ep:room.ep,map:room.map,counts,rider:vt.riders.has(q.id)?1:0,cd:RIDE_CD}))}
wss.on('connection',ws=>{let me=null,room=null;ws.isAlive=true;ws.on('pong',()=>ws.isAlive=true);const kill=setTimeout(()=>{if(!me)ws.close()},6000),tx=o=>ws.send(JSON.stringify(o));
 const fail=(r,c,m,why)=>{C.fails++;log(r,null,'join_fail',why);tx({t:'err',c,m})};
 ws.on('message',raw=>{let d;try{d=JSON.parse(raw)}catch{return}if(!d||typeof d!=='object')return;const now=Date.now();
  if(!me){if(d.t!=='join')return;const r=rooms.get(d.room);if(!r)return tx({t:'err',c:'nf',m:'방을 찾을 수 없습니다.'});
   r.veh=r.veh||{};r.vpos=r.vpos||{};const nick=String(d.nick||'player').slice(0,14),member=d.tk&&r.tokens.has(d.tk);let inv=null,via='공개';
   if(r.invite){if(!member){inv=r.invites.find(i=>i.code===String(d.code||'').toUpperCase());
     if(!d.code)return fail(r,'inv','초대장이 있어야 접속 가능합니다.',nick+' 초대장 없이 접속 시도');
     if(!inv)return fail(r,'inv','초대 코드가 올바르지 않습니다.',nick+' 잘못된 코드');
     if(inv.revoked)return fail(r,'inv','취소된 초대장입니다.',nick+' 취소된 코드('+inv.code.slice(-4)+')');
     if(now>inv.exp)return fail(r,'inv','초대장 유효기간이 지났습니다.',nick+' 만료된 코드('+inv.code.slice(-4)+')');
     if(inv.used>=inv.uses)return fail(r,'inv','초대 인원이 모두 찼습니다. 이 초대장은 더 이상 사용할 수 없습니다.',nick+' 소진된 코드('+inv.code.slice(-4)+')');via='초대코드 ****'+inv.code.slice(-4)}else via='멤버 토큰'}
   else if(r.pw){if(member)via='저장된 토큰';else if(d.pw!=null&&hash(String(d.pw).slice(0,64),r.salt)===r.pw)via='비밀번호';else return fail(r,'pw','비밀번호가 틀렸습니다.',nick+' 비밀번호 오류')}
   if(d.cid)for(const o of [...r.players.values()])if(o.cid===String(d.cid).slice(0,40)){relVeh(r,o,null);r.players.delete(o.id);bcast(r,{t:'bye',id:o.id});log(r,o,'leave','중복 접속 정리(같은 브라우저 탭)');try{o.ws.close()}catch{}}
   if(r.players.size>=8)return fail(r,'full','방이 가득 찼습니다.',nick+' 방 가득 참');
   let tk;if(inv){inv.used++;tk=rid(16);r.tokens.add(tk);if(r.tokens.size>80)r.tokens.delete(r.tokens.values().next().value);log(r,null,'invite_use','****'+inv.code.slice(-4)+' ('+inv.used+'/'+inv.uses+')')}
   else if(r.pw&&d.save&&!member){tk=rid(16);r.tokens.add(tk)}
   me={id:rid(4),cid:String(d.cid||'').slice(0,40),ws,nick,color:/^#[0-9a-f]{6}$/i.test(d.color)?d.color:'#e8322b',hand:d.hand?1:0,x:0,y:0,z:0,r:0,hp:100,dead:false,inv:0,lc:0,lp:[0,0],lk:0,lchat:0,score:0,resp:0,veh:null,vst:null};
   room=r;clearTimeout(kill);tx({t:'welcome',id:me.id,ep:r.ep,map:r.map||'garage',vote:r.vote?voteMsg(r):null,vpos:Object.entries(r.vpos).map(([i,p])=>[+i,...p]),drv:Object.entries(r.veh).map(([i,pid])=>[+i,pid]),cd:Math.max(0,(r.lastRide||0)+RIDE_CD-now),tk,players:[...r.players.values()].map(pub)});bcast(r,{t:'join',p:pub(me)});r.players.set(me.id,me);r.last=now;markDirty();C.joins++;peak=Math.max(peak,online());log(r,me,'join',via);return}
  if(d.t==='ping')return tx({t:'pong',ts:d.ts});
  room.last=now;
  switch(d.t){
   case 's':{if(!Array.isArray(d.p))return;const[x,y,z]=d.p.map(Number),r=+d.r;if(![x,y,z,r].every(Number.isFinite)||Math.abs(x)>80||Math.abs(z)>80||y<-5||y>20)return;me.x=x;me.y=y;me.z=z;me.r=r;break}
   case 'p':{const h=d.h?1:0;if(me.dead||now<me.lp[h]+200)return;me.lp[h]=now;me.lc=now;if(Number.isFinite(+d.r))me.r=+d.r;bcast(room,{t:'pa',id:me.id,h},me);strike(room,me,'p',h);break}
   case 'k':{if(me.dead||now<me.lk+700)return;me.lk=now;me.lc=now;if(Number.isFinite(+d.r))me.r=+d.r;bcast(room,{t:'ka',id:me.id},me);strike(room,me,'k',0);break}
   case 'enter':{const v=Number.isInteger(d.v)&&d.v>=0&&d.v<400?d.v:-1;if(v<0||me.dead||me.veh!=null||room.veh[v]!=null)return tx({t:'venx',v:d.v});me.veh=v;room.veh[v]=me.id;bcast(room,{t:'ven',id:me.id,v});log(room,me,'drive','탑승 #'+v);break}
   case 'exit':{relVeh(room,me,d);break}
   case 'horn':{if(me.veh==null||now<(me.hn||0)+500)return;me.hn=now;bcast(room,{t:'hn',id:me.id},me);break}
   case 'vs':{if(me.veh==null)return;const x=+d.x,z=+d.z,r=+d.r,sp=+d.sp,st=+d.st;if(![x,z,r,sp,st].every(Number.isFinite)||Math.abs(x)>80||Math.abs(z)>80)return;
    me.x=x;me.z=z;me.y=0;me.r=r;me.vst=[+sp.toFixed(2),+st.toFixed(2),d.fl|0];room.vpos[me.veh]=[+x.toFixed(2),+z.toFixed(2),+r.toFixed(3)];
    if(Math.abs(sp)>5){const sg=Math.sign(sp),fx=-Math.sin(r)*sg,fz=-Math.cos(r)*sg,cx=x+fx*1.3,cz=z+fz*1.3;
     for(const q of room.players.values()){if(q===me||q.dead||q.veh!=null||now<q.inv||now<(q.ramT||0)+900)continue;if(Math.hypot(q.x-cx,q.z-cz)<1.9&&Math.abs(q.y)<2){q.ramT=now;hurt(room,me,q,Math.min(45,Math.round(Math.abs(sp)*1.8)),+(fx*12).toFixed(2),+(fz*12).toFixed(2),1,'ram')}}}
    break}
   case 'c':{if(typeof d.m!=='string'||now<me.lchat+400)return;me.lchat=now;C.chat++;const raw=d.m.slice(0,120),m=clean(raw);log(room,me,'chat',m+(m!==raw?' (욕설 필터됨)':''));bcast(room,{t:'c',id:me.id,m},me);break}
   case 'ride':{if(me.dead||me.veh!=null)return;
    if(!room.vote){const left=(room.lastRide||0)+RIDE_CD-now;if(left>0){log(room,me,'elevator','쿨다운 '+Math.ceil(left/1000)+'초 남음');return tx({t:'ep',deny:left})}
     const vt=room.vote={start:now,end:now+VOTE_MS,votes:{},riders:new Set()};vt.t=setTimeout(()=>resolveVote(room),VOTE_MS);log(room,me,'map_vote','투표 시작')}
    room.vote.riders.add(me.id);me.inv=now+VOTE_MS+9000;log(room,me,'elevator','탑승');bcast(room,voteMsg(room));break}
   case 'vote':{const vt=room.vote,m=Number.isInteger(d.m)?d.m:-1;if(!vt||m<0||m>3)return;vt.votes[me.id]=m;log(room,me,'map_vote',MAPS[m]+' 선택');bcast(room,voteMsg(room));earlyVote(room);break}
  }});
 ws.on('close',()=>{clearTimeout(kill);if(me&&room&&room.players.get(me.id)===me){relVeh(room,me,null);room.players.delete(me.id);bcast(room,{t:'bye',id:me.id});earlyVote(room);room.last=Date.now();markDirty();log(room,me,'leave','')}})});
setInterval(()=>{for(const r of rooms.values()){if(!r.players.size)continue;const rows=[];for(const p of r.players.values())rows.push([p.id,+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2),+p.r.toFixed(3),Math.round(p.hp)]);const vr=[];for(const p of r.players.values())if(p.veh!=null&&p.vst)vr.push([p.veh,+p.x.toFixed(2),+p.z.toFixed(2),+p.r.toFixed(3),...p.vst]);bcast(r,vr.length?{t:'s',p:rows,v:vr}:{t:'s',p:rows})}},66);
setInterval(()=>{const now=Date.now();for(const r of rooms.values())for(const p of r.players.values()){if(p.dead){if(now>=p.resp){p.dead=false;p.hp=100;p.inv=now+1500;bcast(r,{t:'resp',id:p.id})}}else if(p.hp<100&&now-p.lc>4000)p.hp=Math.min(100,p.hp+.7)}},100);
setInterval(()=>{const now=Date.now();for(const [id,r] of rooms){if(!r.players.size&&now-r.last>DAY){rooms.delete(id);log(r,null,'room_expire','24시간 비활성')}r.invites=r.invites.filter(i=>!i.revoked&&i.exp>now-DAY)}for(const[k,v]of sessions)if(v<now)sessions.delete(k);markDirty()},600000);
setInterval(()=>wss.clients.forEach(w=>{if(!w.isAlive)return w.terminate();w.isAlive=false;w.ping()}),25000);
server.listen(PORT,()=>console.log('BUSINESSMAN server on :'+PORT));
