const $=s=>document.querySelector(s),show=id=>document.querySelectorAll('.scr').forEach(e=>e.classList.toggle('on',e.id===id));
const PAL=["#e8322b","#ff8a1f","#f5c518","#2fbf71","#1fa8e0","#3a4bd8","#8a3fd1","#e84a9a","#222222","#f2f2f2"];
const A1=["Swift","Silent","Lucky","Grim","Bold","Sharp","Iron","Crimson","Frosty","Rapid"],A2=["Broker","Intern","Banker","Closer","Auditor","Director","Shark","Manager","Tycoon","Clerk"];
const rnd=a=>a[Math.random()*a.length|0],randNick=()=>rnd(A1)+rnd(A2)+(10+Math.random()*90|0);
let toastT;const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(toastT);toastT=setTimeout(()=>t.style.display='none',3500)};
const SRV=(window.BM_SERVER||'').replace(/\/$/,''),api=(m,b)=>fetch(SRV+'/api/rooms',{method:m,headers:{'content-type':'application/json'},body:b&&JSON.stringify(b)}).then(r=>r.json());
const ck={set(k,v){document.cookie=k+'='+encodeURIComponent(JSON.stringify(v))+';max-age=31536000;path=/;SameSite=Lax'},get(k){const m=document.cookie.match('(?:^|; )'+k+'=([^;]*)');try{return m?JSON.parse(decodeURIComponent(m[1])):null}catch{return null}}};
const lsGet=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const store={get(k,d){return lsGet(k)||ck.get(k)||d},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}ck.set(k,v)}};
const cfg=Object.assign({px:2,fov:75,view:50,aa:true,fx:true,lights:true,fps:0,showfps:true,sens:1,shk:true},store.get('bm_cfg',{})),stats=store.get('bm_stats',{ko:0,d:0,plays:0});
let me=store.get('bm',null),saved=!!me;me=Object.assign({nick:randNick(),color:PAL[0],hand:1},me||{});
const tks=()=>lsGet('bm_tk')||{},setTk=(id,t)=>{const m=tks();if(t)m[id]=t;else delete m[id];try{localStorage.setItem('bm_tk',JSON.stringify(m))}catch{}};
let ws=null,myId=null,players={},playing=false,TUT=false,EP=0,pendingEp=0;
const send=d=>{if(TUT)return tutSend(d);if(ws&&ws.readyState===1)ws.send(JSON.stringify(d))};
/* ---------- 프로필 ---------- */
function drawSet(){$('#nick').value=me.nick;$('#cc').value=me.color;$('#pt').setAttribute('fill',me.color);$('#ph').setAttribute('fill',me.color);
 document.querySelectorAll('[name=hand]').forEach(r=>r.checked=+r.value===me.hand);$('#pal').innerHTML='';
 PAL.forEach(c=>{const b=document.createElement('button');b.className='sw'+(c===me.color?' on':'');b.style.background=c;b.setAttribute('aria-label',c);b.onclick=()=>{me.color=c;drawSet()};$('#pal').append(b)})}
$('#cc').oninput=e=>{me.color=e.target.value;drawSet()};$('#rand').onclick=()=>{me.nick=randNick();$('#nick').value=me.nick};
document.querySelectorAll('[name=hand]').forEach(r=>r.onchange=()=>{me.hand=+r.value});
$('#save').onclick=()=>{const n=$('#nick').value.trim();if(n.length<2)return toast('닉네임은 2자 이상이어야 합니다.');me.nick=n;store.set('bm',me);saved=true;logo();toLobby()};
$('#edit').onclick=()=>{drawSet();show('setup')};
function toLobby(){$('#who').textContent='닉네임: '+me.nick+'  ·  통산 KO '+stats.ko+' / 플레이 '+stats.plays+'회';if(!$('#rname').value)$('#rname').value=cfg.room||'';show('lobby');const c=lsGet('bm_rooms');if(c)drawRooms(c,true);refresh()}
/* ---------- 로비 / 방 ---------- */
$('#lock').onchange=e=>$('#rpw').disabled=!e.target.checked;
function drawRooms(l,cached){const box=$('#list');box.textContent='';if(!l.length){box.textContent=cached?'':'열린 방이 없습니다. 직접 방을 만들어 보세요.';return}
 l.forEach(r=>{const d=document.createElement('div'),sp=document.createElement('span'),b=document.createElement('button');d.className='room';sp.textContent=(r.locked?'🔒 ':'')+r.name+'   '+r.players+'/'+r.max;b.textContent='입장';b.onclick=()=>join(r);d.append(sp,b);box.append(d)})}
async function refresh(){let l;try{l=await api('GET')}catch{if(!$('#list').children.length)$('#list').textContent='서버에 연결할 수 없습니다.';return}try{localStorage.setItem('bm_rooms',JSON.stringify(l))}catch{}drawRooms(l)}
$('#ref').onclick=refresh;setInterval(()=>{if($('#lobby').classList.contains('on'))refresh()},3000);
const dlg=$('#pwd');
function askPw(name){return new Promise(ok=>{$('#pwn').textContent='🔒 '+name;$('#pwi').value='';dlg.returnValue='';dlg.onclose=()=>ok(dlg.returnValue==='ok'?{pw:$('#pwi').value,save:$('#pws').checked}:null);dlg.showModal();$('#pwi').focus()})}
$('#pwc').onclick=()=>dlg.close('cancel');
$('#host').onclick=async()=>{const name=$('#rname').value.trim(),lock=$('#lock').checked,pw=$('#rpw').value;
 if(!/^[A-Za-z0-9 ]{1,20}$/.test(name))return toast('방 이름은 영어/숫자 1~20자만 가능합니다.');if(lock&&!pw)return toast('비밀번호를 입력하세요.');
 const r=await api('POST',{name,password:lock?pw:''}).catch(()=>({error:'서버에 연결할 수 없습니다.'}));if(r.error)return toast(r.error);
 cfg.room=name;store.set('bm_cfg',cfg);setTk(r.id,r.tk);enterRoom({id:r.id,name},{tk:r.tk})};
async function join(r){const tk=tks()[r.id];if(tk)return enterRoom(r,{tk});if(r.locked){const a=await askPw(r.name);if(!a)return;return enterRoom(r,{pw:a.pw,save:a.save})}enterRoom(r,{})}
function enterRoom(r,o){toast('입장 중...');let done=false,w;
 try{w=new WebSocket((SRV||location.origin).replace(/^http/,'ws')+'/ws')}catch{return toast('연결에 실패했습니다.')}ws=w;
 const to=setTimeout(()=>{if(!done){done=true;toast('서버에 연결할 수 없습니다.');try{w.close()}catch{}}},8000);
 w.onopen=()=>w.send(JSON.stringify({t:'join',room:r.id,pw:o.pw,tk:o.tk,save:o.save,nick:me.nick,color:me.color,hand:me.hand}));
 w.onmessage=ev=>{let d;try{d=JSON.parse(ev.data)}catch{return}
  if(!done){done=true;clearTimeout(to);
   if(d.t==='welcome'){if(d.tk)setTk(r.id,d.tk);onWelcome(d,r)}
   else if(d.t==='err'){ws=null;w.close();if(d.c==='pw'){setTk(r.id,null);askPw(r.name).then(a=>a&&enterRoom(r,{pw:a.pw,save:a.save}))}else toast(d.m||'입장할 수 없습니다.')}return}
  handle(d)};
 w.onclose=()=>{clearTimeout(to);if(playing&&!TUT&&ws===w){toast('서버와 연결이 끊어졌습니다.');leave()}}}
function onWelcome(d,r){TUT=false;players={};myId=d.id;players[myId]={nick:me.nick,color:me.color,hand:me.hand,score:0};d.players.forEach(addPlayer);EP=d.ep;buildDyn(EP);$('#rn').textContent='ROOM: '+r.name;startGame()}
/* ---------- 3D 월드 ---------- */
const cv=$('#c'),R=new THREE.WebGLRenderer({canvas:cv,antialias:cfg.aa!==false}),scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(75,1,.1,120),P=Math.PI;
scene.background=new THREE.Color(0x101417);scene.fog=new THREE.Fog(0x101417,6,50);scene.add(cam);
const hemi=new THREE.HemisphereLight(0xb8c4c8,0x222a2e,.6),LIGHTS=[];scene.add(hemi);
let PX=cfg.px||2,rw=0,rh=0,flickM,flickL,TG=scene,moodC=0xfff4cf;
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rd=rng(7),cols=[],SP=[[-22,-15],[22,-15],[-22,15],[22,15],[-8,0],[8,0]],ROWS=[-36,-22,-8,8,22,36],PIL=[-30,-15,0,15,30];
function tex(w,h,fn,rep,sm){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);
 if(sm){t.generateMipmaps=false;t.minFilter=t.magFilter=THREE.LinearFilter}else{t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapLinearFilter;t.anisotropy=8}
 if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t}
const conc=(x,w,h,b,v)=>{for(let i=0;i<w;i+=2)for(let j=0;j<h;j+=2){const n=b+((rd()-.5)*v|0);x.fillStyle='rgb('+n+','+(n+2)+','+(n+3)+')';x.fillRect(i,j,2,2)}};
const LM=o=>new THREE.MeshLambertMaterial(Object.assign({flatShading:true},o)),BG=(w,h,d)=>new THREE.BoxGeometry(w,h,d),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);TG.add(o);return o};
/* 바닥 */
const K=1024/84,floorT=tex(1024,1024,(x,w,h)=>{conc(x,w,h,84,14);
 for(let i=0;i<34;i++){x.fillStyle='rgba(8,10,12,.3)';x.beginPath();x.ellipse(rd()*w,rd()*h,6+rd()*26,4+rd()*14,0,0,7);x.fill()}
 x.strokeStyle=x.fillStyle='#d9d9d0';x.lineWidth=5;x.font='11px monospace';x.textAlign='center';
 ROWS.forEach((z0,r)=>{for(let k=0;k<=25;k++){const px=(-37.5+3*k+42)*K;x.beginPath();x.moveTo(px,(z0-2.6+42)*K);x.lineTo(px,(z0+2.6+42)*K);x.stroke();if(k<25)x.fillText(String(r*25+k+1).padStart(3,'0'),(-36+3*k+42)*K,(z0+(z0<0?2.2:-1.6)+42)*K)}});
 x.strokeStyle='#d8b11a';x.lineWidth=4;x.setLineDash([26,22]);[-15,0,15].forEach(z=>{x.beginPath();x.moveTo(0,(z+42)*K);x.lineTo(w,(z+42)*K);x.stroke()});x.setLineDash([]);
 x.fillStyle='#d8b11a';[-24,24].forEach(a=>{const px=(a+42)*K,py=42*K;x.beginPath();x.moveTo(px+22,py);x.lineTo(px-14,py-16);x.lineTo(px-14,py+16);x.fill()})});
const gr=mesh(new THREE.PlaneGeometry(84,84),new THREE.MeshPhongMaterial({map:floorT,shininess:40,specular:0x2a2f33}),0,0,0);gr.rotation.x=-P/2;
/* 벽 · 천장 · 보 · 배관 (서쪽 벽은 엘리베이터 때문에 두 조각) */
const wallT=tex(128,64,(x,w,h)=>{conc(x,w,h,108,12);x.fillStyle='#2d3438';x.fillRect(0,h-16,w,16);x.fillStyle='#d8b11a';x.fillRect(0,h-18,w,3)},[10,1]),wallT2=wallT.clone();wallT2.repeat.set(4.8,1);wallT2.needsUpdate=true;
[[0,-41,84,2],[0,41,84,2],[41,0,2,84]].forEach(([x,z,w,d])=>mesh(BG(w,5,d),LM({map:wallT}),x,2.5,z));
[-21.875,21.875].forEach(z=>{mesh(BG(2,5,40.25),LM({map:wallT2}),-41,2.5,z);cols.push({x:-41,z,hw:1,hd:20.125,h:5})});
const ceilT=tex(128,128,(x,w,h)=>conc(x,w,h,58,10),[14,14]),ce=mesh(new THREE.PlaneGeometry(84,84),new THREE.MeshLambertMaterial({map:ceilT}),0,5,0);ce.rotation.x=P/2;
PIL.forEach(z=>mesh(BG(82,.6,1),LM({color:0x3a4146}),0,4.7,z));
[[-22,0x7a8288],[8,0xe8322b],[-8,0x7a8288]].forEach(([z,c])=>{const p=mesh(new THREE.CylinderGeometry(.14,.14,82,6),LM({color:c}),0,4.3,z);p.rotation.z=P/2});
/* 조명 */
const LG=[];[-24,0,24].forEach(x=>[-22,0,22].forEach(z=>LG.push([x,z])));
const fxOn=new THREE.MeshBasicMaterial({color:0xfff4cf}),poolM=new THREE.MeshBasicMaterial({color:0xfff0cc,transparent:true,opacity:.07,blending:THREE.AdditiveBlending,depthWrite:false});flickM=new THREE.MeshBasicMaterial({color:0xfff4cf});
[-24,-8,8,24].forEach(x=>ROWS.forEach(z=>mesh(BG(3,.12,.5),(x===8&&z===8)?flickM:fxOn,x,4.9,z)));
LG.forEach(([x,z])=>{const l=new THREE.PointLight(0xfff0cc,.55,34,2);l.position.set(x,4.3,z);scene.add(l);LIGHTS.push(l);if(x===24&&z===0)flickL=l});
const poolG=new THREE.CircleGeometry(3.4,16);[-24,-8,8,24].forEach(x=>ROWS.forEach(z=>{mesh(poolG,poolM,x,.03,z).rotation.x=-P/2}));
/* 부드러운 그림자: 차량/기둥 바닥 AO + 기둥이 조명 반대쪽으로 드리우는 그림자 */
const blobT=tex(64,64,x=>{const g=x.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(0,0,0,.6)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64)},null,true),
 wedgeT=tex(16,64,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.55)');x.fillStyle=g;x.fillRect(0,0,w,h)},null,true),
 shM=new THREE.MeshBasicMaterial({map:blobT,transparent:true,depthWrite:false}),shW=new THREE.MeshBasicMaterial({map:wedgeT,transparent:true,depthWrite:false,opacity:.7}),
 wgG=new THREE.PlaneGeometry(1.4,9);{const ps=wgG.attributes.position;for(let i=0;i<ps.count;i++)if(ps.getY(i)>0)ps.setX(i,ps.getX(i)*2.4)}
PIL.forEach((x,i)=>PIL.forEach((z,j)=>{const l=String.fromCharCode(65+i)+(j+1);
 const t=tex(64,128,(c,w,h)=>{conc(c,w,h,120,14);c.fillStyle='#222';c.fillRect(0,h-34,w,34);c.fillStyle='#e0b61a';for(let k=-34;k<w;k+=16){c.beginPath();c.moveTo(k,h);c.lineTo(k+8,h);c.lineTo(k+42,h-34);c.lineTo(k+34,h-34);c.fill()}
  c.fillStyle='#e8322b';c.fillRect(0,26,w,4);c.fillStyle='#fff';c.font='bold 18px monospace';c.textAlign='center';c.fillText(l,w/2,60)});
 mesh(BG(1.3,5,1.3),new THREE.MeshLambertMaterial({map:t}),x,2.5,z);cols.push({x,z,hw:.65,hd:.65,h:5});
 if((i+j)%2===0)mesh(BG(.3,.5,.2),LM({color:0xe8322b}),x,1.5,z+.75);
 mesh(new THREE.PlaneGeometry(2.8,2.8),shM,x,.021,z).rotation.x=-P/2;
 LG.map(g=>[Math.hypot(x-g[0],z-g[1]),g]).filter(a=>a[0]>1.5).sort((a,b)=>a[0]-b[0]).slice(0,2).forEach(([d,g])=>{const dx=(x-g[0])/d,dz=(z-g[1])/d,w=mesh(wgG,shW,x+dx*5.15,.025,z+dz*5.15);w.rotation.order='YXZ';w.rotation.set(-P/2,Math.atan2(-dx,-dz),0)})}));
/* 표지판 */
function sign(t,fg,bg,w,h,x,y,z,ry,glow){const k=tex(128,Math.round(128*h/w),(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=fg;c.font='bold '+(H*.5|0)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(t,W/2,H/2+2)});
 mesh(new THREE.PlaneGeometry(w,h),glow?new THREE.MeshBasicMaterial({map:k}):new THREE.MeshLambertMaterial({map:k}),x,y,z).rotation.y=ry}
sign('EXIT','#fff','#0a7a3b',2.4,.8,30,3.7,-39.9,0,1);sign('EXIT','#fff','#0a7a3b',2.4,.8,-30,3.7,39.9,P,1);
sign('B2','#e0b61a','#2d3438',7,3.5,-12,2.4,-39.9,0);sign('B2','#e0b61a','#2d3438',7,3.5,12,2.4,39.9,P);
sign('P PARKING','#fff','#1f4fa8',4,1.2,0,3.4,-39.9,0);sign('MAX 10 km/h','#111','#e0b61a',3,1.1,0,3.4,39.9,P);
sign('지하 2층 출구 ▶','#fff','#0a7a3b',4,1,39.9,3.4,-20,-P/2,1);sign('ELEVATOR 엘리베이터','#cfd8dc','#4a5258',4,.7,-39.9,4.2,0,P/2);sign('B2 ▲','#ff5a4d','#101418',1.3,.5,-39.9,3.45,0,P/2,1);
/* 엘리베이터: 문틈은 서쪽 벽(x -42~-40) 안, 승강기실은 벽 바깥(x -46.5~-42) — 서로 겹치지 않게 배치 */
const steelT=tex(64,64,(x,w,h)=>{conc(x,w,h,128,10);x.fillStyle='rgba(20,28,32,.55)';x.fillRect(31,0,2,h);x.fillRect(0,31,w,2)},[2,2]),STEEL=new THREE.MeshLambertMaterial({map:steelT}),
 chkT=tex(32,32,x=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle=(i+j)%2?'#2b3236':'#3c454a';x.fillRect(i*8,j*8,8,8)}},[3,3]);
mesh(BG(6,.04,4),new THREE.MeshLambertMaterial({map:chkT}),-43,.02,0);
mesh(BG(4.5,.1,4.6),STEEL,-44.25,2.85,0);mesh(BG(2,.04,2),new THREE.MeshBasicMaterial({color:0xfff3d6}),-44.2,2.78,0);
mesh(BG(.5,2.9,4.6),STEEL,-46.25,1.45,0);[-2.25,2.25].forEach(z=>{mesh(BG(4.5,2.9,.5),STEEL,-44.25,1.45,z);cols.push({x:-44.25,z,hw:2.25,hd:.25,h:5})});cols.push({x:-46.25,z:0,hw:.25,hd:2.3,h:5});
mesh(new THREE.PlaneGeometry(2.6,1.3),new THREE.MeshBasicMaterial({color:0x9fb0b8}),-45.97,1.7,0).rotation.y=P/2;mesh(BG(.06,.06,3.4),LM({color:0xc9d2d6}),-45.8,1,0);
mesh(BG(2,2.2,3.5),LM({color:0x3a4146}),-41,3.9,0);mesh(BG(.06,.22,.12),new THREE.MeshBasicMaterial({color:0xff5a4d}),-39.95,1.3,2.5);
const eL=new THREE.PointLight(0xfff0d8,.8,6,2);eL.position.set(-44.2,2.5,0);scene.add(eL);LIGHTS.push(eL);
const dm=LM({color:0x9aa6ac}),dL=mesh(BG(.4,2.8,1.75),dm,-40.5,1.4,-.875),dR=mesh(BG(.4,2.8,1.75),dm,-40.5,1.4,.875),doorCol={x:-40.5,z:0,hw:.2,hd:1.75,h:0};cols.push(doorCol);
const EL={dp:1,state:'idle',t:0,armed:true};
/* ---------- 에피소드별로 바뀌는 구조물 ---------- */
const cm={},CC=[0xe8322b,0x1b2a30,0xd9dde0,0x3a4bd8,0x8a8f93,0x2f6f4f,0xf5c518,0x555b60],glass=new THREE.MeshPhongMaterial({color:0x22323c,flatShading:true,shininess:110,specular:0xaaaaaa}),blk=LM({color:0x0c0e10}),tail=new THREE.MeshBasicMaterial({color:0xff2a20}),
 bodyG=BG(1.9,.65,4.3),cabG=BG(1.6,.55,2.2),roofG=BG(1.7,.1,2.1),chG=BG(1.96,.45,3.2),tlG=BG(.4,.15,.05),shG=new THREE.PlaneGeometry(3,5.6);
function car(x,z,c,ry){const m=cm[c]||(cm[c]=new THREE.MeshPhongMaterial({color:c,flatShading:true,shininess:70,specular:0x777777})),g=new THREE.Group(),add=(ge,ma,px,py,pz)=>{const o=new THREE.Mesh(ge,ma);o.position.set(px,py,pz);g.add(o)};
 const sh=new THREE.Mesh(shG,shM);sh.rotation.x=-P/2;sh.position.y=.02;g.add(sh);
 add(chG,blk,0,.25,0);add(bodyG,m,0,.6,0);add(cabG,glass,0,1.2,-.1);add(roofG,m,0,1.52,-.1);add(tlG,tail,-.6,.75,2.16);add(tlG,tail,.6,.75,2.16);
 g.position.set(x,0,z);g.rotation.y=ry;TG.add(g);const sw=Math.abs(Math.sin(ry))>.5;cols.push({x,z,hw:sw?2.15:.95,hd:sw?.95:2.15,h:1.5})}
const dyn=new THREE.Group();scene.add(dyn);let NS=0;
const stepbox=(x,z,w,d,h,c)=>{mesh(BG(w,h,d),LM({color:c}),x,h/2,z);cols.push({x,z,hw:w/2,hd:d/2,h})};
const platform=(sg,z)=>{[[18.5,.45],[19.5,.9],[20.5,1.35]].forEach(([x,h])=>stepbox(sg*x,z,1,3,h,0x9aa3a8));stepbox(sg*24,z,6,4,1.8,0x8d969b)};
const MOOD=[[0xfff0cc,0xfff4cf,0x101417],[0xd8ecff,0xe6f4ff,0x0e1418],[0xff6a50,0xff8a70,0x1a0e0e],[0xdfffd0,0xe9ffe0,0x0e1710]];
function applyMood(ep){const m=MOOD[ep%4];moodC=m[1];LIGHTS.slice(0,9).forEach(l=>l.color.setHex(m[0]));fxOn.color.setHex(m[1]);poolM.color.setHex(m[0]);scene.background.setHex(m[2]);scene.fog.color.setHex(m[2]);hemi.color.setHex(m[1])}
function buildDyn(ep){while(dyn.children.length)dyn.remove(dyn.children[0]);cols.length=NS;TG=dyn;
 const r=rng(ep*7919+11),k=ep%4,skipP=[.4,.3,.5,.35][k],base=ep<=1,
  near=(x,z,d)=>SP.some(s=>Math.hypot(s[0]-x,s[1]-z)<d)||PIL.some(a=>PIL.some(b=>Math.abs(a-x)<2.5&&Math.abs(b-z)<2.5))||(Math.abs(z)>26&&Math.abs(x)>17&&Math.abs(x)<28.5);
 ROWS.forEach(z0=>{for(let i=0;i<25;i++){const x=-36+3*i,c=CC[((r()*CC.length|0)+ep)%CC.length],ry=r()<.5?0:P,skip=r()<skipP;if(skip)continue;car(x,z0,c,z0===-36?0:z0===36?P:ry)}});
 if(ep>=2){const bx=[-22,-12,12,22][r()*4|0];[-1.5,1.5].forEach((z,i)=>car(bx,z,CC[(ep+i*3)%CC.length],P/2))}
 (base?[[1,-29],[-1,29]]:[[1,-29],[-1,29],[1,29],[-1,-29]].sort(()=>r()-.5).slice(0,2)).forEach(([sg,z])=>platform(sg,z));
 if(base){[[-10,-15,3,.7],[6,-16,3,.7],[-6,15,3,.7],[12,14,3,.7],[28,0,.7,3],[-28,0,.7,3]].forEach(([x,z,w,d])=>stepbox(x,z,w,d,.8,0xb9c1c5));
  [[-27,-15],[19,-15],[-19,15],[27,15],[5,4],[-11,-4]].forEach(([x,z])=>{mesh(new THREE.CylinderGeometry(.4,.4,1,8),LM({color:0xe8322b}),x,.5,z);cols.push({x,z,hw:.4,hd:.4,h:1})})}
 else{for(let i=0,n=5+(r()*4|0);i<n*3&&n>0;i++){const x=(r()-.5)*68,z=[-15,0,15][r()*3|0]+(r()-.5)*3,sw=r()<.5;if(near(x,z,4))continue;stepbox(x,z,sw?3:.7,sw?.7:3,.8,0xb9c1c5)}
  for(let i=0,c=0;i<40&&c<7;i++){const x=(r()-.5)*66,z=[-29,-15,0,15,29][r()*5|0]+(r()-.5)*3;if(near(x,z,3.5))continue;c++;mesh(new THREE.CylinderGeometry(.4,.4,1,8),LM({color:k===2?0xf5c518:0xe8322b}),x,.5,z);cols.push({x,z,hw:.4,hd:.4,h:1})}}
 for(let i=0;i<9;i++){const x=(r()-.5)*66,z=[-29,-15,0,15,29][r()*5|0]+(r()-.5)*4;mesh(new THREE.ConeGeometry(.25,.6,6),LM({color:0xff6a1f}),x,.3,z)}
 TG=scene;applyMood(ep)}
NS=cols.length;buildDyn(0);
/* ---------- 아바타 (관절) ---------- */
function avatar(color,nick){const g=new THREE.Group(),rig=new THREE.Group(),M=c=>new THREE.MeshLambertMaterial({color:c,flatShading:true}),suit=M(0x2a2f3a),pant=M(0x23272f),sk=M(color),shoe=M(0x0c0e10),white=M(0xffffff),A={};
 g.add(rig);const grp=(par,x,y,z)=>{const o=new THREE.Group();o.position.set(x,y,z);par.add(o);return o},bx=(par,w,h,d,mat,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);par.add(m);return m};
 const hip=grp(rig,0,.92,0),tor=grp(hip,0,0,0);A.hip=hip;A.tor=tor;bx(hip,.62,.2,.34,pant,0,.05,0);
 [['R',-1],['L',1]].forEach(([k,sx])=>{const th=grp(hip,sx*.17,0,0),kn=grp(th,0,-.46,0);bx(th,.25,.46,.28,pant,0,-.23,0);bx(kn,.23,.38,.26,pant,0,-.19,0);bx(kn,.25,.12,.4,shoe,0,-.4,.06);A['th'+k]=th;A['kn'+k]=kn;
  const sh=grp(tor,sx*.46,.62,0),el=grp(sh,0,-.31,0);bx(sh,.17,.32,.17,suit,0,-.15,0);bx(el,.15,.3,.15,suit,0,-.14,0);bx(el,.19,.19,.19,sk,0,-.34,0);A['sh'+k]=sh;A['el'+k]=el});
 bx(tor,.72,.7,.4,suit,0,.37,0);bx(tor,.3,.5,.02,white,0,.42,.205);bx(tor,.1,.5,.02,sk,0,.4,.215);
 const hd=grp(tor,0,.74,0);A.hd=hd;const h=new THREE.Mesh(new THREE.IcosahedronGeometry(.23,0),sk);h.position.y=.16;hd.add(h);bx(hd,.4,.11,.4,M(0x1a1410),0,.3,-.02);
 const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.font='700 30px sans-serif';x.textAlign='center';x.fillStyle='#1b2a30';x.fillText(nick,128,42);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,fog:false}));s.scale.set(2,.5,1);s.position.y=2.45;g.add(s);g.A=A;g.rig=rig;g.tag=s;return g}
const kf=(q,a)=>{for(let i=0;i<a.length-1;i++)if(q<=a[i+1][0]){const f=(q-a[i][0])/(a[i+1][0]-a[i][0]),e=f*f*(3-2*f);return a[i][1]+(a[i+1][1]-a[i][1])*e}return a[a.length-1][1]};
const kk2=(q,K,j)=>kf(q,K.map(r=>[r[0],r[j]]));
const K_SH=[[0,-.1],[.16,-.4],[.38,-1.6],[.5,-1.55],[1,-.1]],K_EL=[[0,-.3],[.16,-2.2],[.38,-.05],[.5,-.1],[1,-.3]],K_TW=[[0,0],[.16,-.3],[.38,.4],[.5,.35],[1,0]],K_W=[[0,0],[.1,1],[.7,1],[1,0]],K_KT=[[0,0],[.25,.5],[.45,-1.6],[.65,-1.5],[1,0]],K_KK=[[0,0],[.25,1.4],[.45,.05],[.65,.2],[1,0]];
function animAv(p,dt){const g=p.mesh,A=g.A,sp=Math.min(p.sp,12),amp=Math.min(1,sp/4),run=Math.max(0,Math.min(1,(sp-5)/4)),air=Math.abs(p.vy)>1.5,t=performance.now()/1000;
 p.ph+=dt*(3+sp*1.1);const s=Math.sin(p.ph),L=s*.75*amp,env=p.ht>0?Math.sin(Math.PI*(1-p.ht/.35)):0;if(p.ht>0)p.ht-=dt;
 if(air){A.thL.rotation.x=-.6;A.thR.rotation.x=.25;A.knL.rotation.x=.9;A.knR.rotation.x=.5}
 else{A.thL.rotation.x=L;A.thR.rotation.x=-L;A.knL.rotation.x=Math.max(0,Math.sin(p.ph+1.3))*1.1*amp;A.knR.rotation.x=Math.max(0,-Math.sin(p.ph+1.3))*1.1*amp}
 let kl=0;if(p.kk>=0){p.kk+=dt/.5;if(p.kk>=1)p.kk=-1;else{const w=kf(p.kk,K_W);A.thR.rotation.x=A.thR.rotation.x*(1-w)+kf(p.kk,K_KT)*w;A.knR.rotation.x=A.knR.rotation.x*(1-w)+kf(p.kk,K_KK)*w;kl=.22*w}}
 let tw=0;
 [['L',0,-L*.9],['R',1,L*.9]].forEach(([k,i,b0])=>{const base=air?-.9:b0+Math.sin(t*1.5+i)*.03,eb=-.25-run*1.1-amp*.2;let sh=base,el=eb,q=p.pr[i];
  if(q>=0){q+=dt/.3;p.pr[i]=q>=1?-1:q;if(q<1){const w=kf(q,K_W);sh=base+(kf(q,K_SH)-base)*w;el=eb+(kf(q,K_EL)-eb)*w;tw+=(i?1:-1)*kf(q,K_TW)}}
  A['sh'+k].rotation.x=sh+.8*env;A['el'+k].rotation.x=el});
 A.tor.rotation.set(amp*.06+run*.28-.55*env-kl,tw,0);A.hd.rotation.x=-.35*env;A.tor.scale.y=1+Math.sin(t*2)*.01;A.hip.position.y=.92+Math.abs(s)*.05*amp;
 p.fall=p.dead?Math.min(1,p.fall+dt*3):Math.max(0,p.fall-dt*2.5);const f=p.fall*p.fall*(3-2*p.fall);g.rig.rotation.x=-1.5*f;g.rig.position.y=.12*f;g.tag.visible=!p.dead}
/* ---------- 1인칭 3D 주먹 · 다리 ---------- */
const fpScene=new THREE.Scene(),fpCam=new THREE.PerspectiveCamera(75,1,.05,10);
fpScene.add(new THREE.HemisphereLight(0xe4edf0,0x2a3236,.95));const fl=new THREE.DirectionalLight(0xfff0d8,.85);fl.position.set(-.6,1,.7);fpScene.add(fl);
const SUIT=new THREE.MeshPhongMaterial({color:0x2a2f3a,flatShading:true,shininess:25,specular:0x333a44}),CUFF=new THREE.MeshPhongMaterial({color:0xeef3f5,flatShading:true,shininess:20}),SKIN=new THREE.MeshPhongMaterial({color:0xe8322b,flatShading:true,shininess:45,specular:0x553322});
function buildHand(){const m=new THREE.Group(),A=(g,mat,x,y,z,rx)=>{const o=new THREE.Mesh(g,mat);o.position.set(x,y,z);o.rotation.x=rx||0;m.add(o)},Bx=(w,h,d)=>new THREE.BoxGeometry(w,h,d),Sp=r=>new THREE.SphereGeometry(r,7,5);
 A(Bx(.15,.075,.15),SKIN,0,.012,-.01);
 for(let i=0;i<4;i++){const x=-.0525+i*.035;A(Sp(.027),SKIN,x,.035,-.085);A(Bx(.033,.034,.07),SKIN,x,.022,-.12);A(Bx(.033,.065,.034),SKIN,x,-.012,-.15);A(Bx(.03,.03,.06),SKIN,x,-.045,-.12)}
 A(Bx(.12,.036,.036),SKIN,-.005,-.04,-.172);A(Sp(.024),SKIN,-.065,-.04,-.172);
 A(new THREE.CylinderGeometry(.052,.058,.1,8),SKIN,0,.005,.1,P/2);A(new THREE.CylinderGeometry(.062,.07,.07,8),CUFF,0,.005,.2,P/2);A(new THREE.CylinderGeometry(.08,.105,.7,8),SUIT,0,.005,.58,P/2);return m}
const fp=[0,1].map(i=>{const o=new THREE.Group(),n=new THREE.Group();n.rotation.order='YXZ';n.add(buildHand());n.scale.setScalar(1.6);o.add(n);o.scale.x=i?1:-1;fpScene.add(o);o.userData={n,i,t:-1,v:0};return o});
const legM=new THREE.Group(),legIn=new THREE.Group();{const pm=new THREE.MeshPhongMaterial({color:0x23272f,flatShading:true,shininess:20}),sm=new THREE.MeshPhongMaterial({color:0x0c0e10,flatShading:true,shininess:60});
 const a=new THREE.Mesh(new THREE.BoxGeometry(.16,.16,.8),pm);a.position.z=.2;const b=new THREE.Mesh(new THREE.BoxGeometry(.18,.12,.32),sm);b.position.set(0,-.02,-.3);legIn.add(a,b)}
legM.add(legIn);legM.position.set(.3,-.95,-.4);legM.visible=false;fpScene.add(legM);
const KK=[[0,0,-.95,-.45,.7],[.22,0,-.85,-.25,1],[.44,.02,-.3,-1.1,.08],[.62,.02,-.33,-1.05,.12],[1,0,-.95,-.45,.7]];
function setHands(c){SKIN.color.set(c)}
const KF=[[0,0,0,0,0,0,0,1],[.16,.1,-.07,.2,-.3,.25,.15,.95],[.38,-.5,.15,-.62,.02,-.14,.6,1.3],[.5,-.47,.14,-.58,0,-.12,.55,1.25],[1,0,0,0,0,0,0,1]],PD=.3;
/* ---------- 게임 상태 ---------- */
const pos=new THREE.Vector3(),kv=new THREE.Vector3(),keys={},cdH=[0,0];
let yaw=0,pitch=0,vy=0,hp=100,dead=false,locked=false,lastSend=0,last=0,sta=100,exh=false,stT=0,kt=-1,cdK=0,runN=0,runS=0,shake=0,roll=0,wt=0,mvS=0,lx=0,ly=0,pulse=0,grounded=true,fc=0,ft=0,chatOpen=false,lastChat=0;
const hitFlash=()=>{const h=$('#hit');h.style.opacity=1;setTimeout(()=>h.style.opacity=0,130)},staFlash=()=>{const s=$('#stw');s.classList.add('fl');setTimeout(()=>s.classList.remove('fl'),220)};
function spawn(){if(TUT){pos.set(-9,0,0);yaw=-P/2}else{const s=rnd(SP);pos.set(s[0],0,s[1]);yaw=Math.atan2(s[0],s[1])}vy=0;pitch=0;kv.set(0,0,0)}
function respawn(){spawn();hp=100;sta=100;exh=false;dead=false;$('#ko').style.display='none'}
function unstuck(){if(cols.some(b=>pos.y<b.h-.5&&Math.abs(pos.x-b.x)<b.hw+.4&&Math.abs(pos.z-b.z)<b.hd+.4)){const s=rnd(SP);pos.set(s[0],0,s[1]);vy=0}}
function addPlayer(p){if(p.id===myId||players[p.id])return;const m=avatar(p.color,p.nick);scene.add(m);m.position.set(0,0,-60);players[p.id]={nick:p.nick,color:p.color,hand:p.hand,score:p.score||0,mesh:m,tp:new THREE.Vector3(0,0,-60),tr:0,pr:[-1,-1],kk:-1,ht:0,sp:0,vy:0,ph:0,dead:false,fall:0};sb()}
function sb(){const l=Object.entries(players).sort((a,b)=>b[1].score-a[1].score),box=$('#sb');box.textContent='';const h=document.createElement('div');h.textContent='PLAYERS ('+l.length+')';h.style.cssText='font-weight:800;border-bottom:2px solid var(--ink);margin-bottom:4px';box.append(h);
 l.forEach(([id,p])=>{const d=document.createElement('div'),a=document.createElement('span'),b=document.createElement('span');d.style.cssText='display:flex;justify-content:space-between;gap:24px';a.textContent=(id===myId?'▶ ':'')+p.nick;b.textContent=p.score+' KO';d.append(a,b);box.append(d)})}
function feed(t){const d=document.createElement('div');d.textContent=t;$('#feed').append(d);setTimeout(()=>d.remove(),4000)}
function handle(d){const p=players[d.id];switch(d.t){
 case 'join':addPlayer(d.p);addChat('','▶ '+d.p.nick+' 님이 입장했습니다.',1);break;
 case 'bye':if(p){addChat('','◀ '+p.nick+' 님이 퇴장했습니다.',1);scene.remove(p.mesh);delete players[d.id];sb()}break;
 case 's':d.p.forEach(([id,x,y,z,r,h])=>{if(id===myId){if(!dead)hp=h;return}const q=players[id];if(!q)return;q.tp.set(x,y,z);q.tr=r;if(!q.seen){q.mesh.position.copy(q.tp);q.seen=1}});break;
 case 'pa':if(p)p.pr[d.h?1:0]=0;break;
 case 'ka':if(p)p.kk=0;break;
 case 'hit':if(d.id===myId){hp=d.hp;shake=1;hitFlash();kv.x+=d.kx;kv.z+=d.kz}else if(p)p.ht=.35;break;
 case 'ko':{const v=players[d.id],k=players[d.by];if(k){k.score=d.sc;if(d.by===myId){stats.ko++;store.set('bm_stats',stats)}}
  if(d.id===myId){dead=true;hp=0;stats.d++;store.set('bm_stats',stats);$('#ko').style.display='flex'}else if(v)v.dead=true;feed((k?k.nick:'?')+' ▸ '+(v?v.nick:'?'));sb();break}
 case 'resp':if(d.id===myId)respawn();else if(p)p.dead=false;break;
 case 'c':if(p)addChat(p.nick,String(d.m).slice(0,120));break;
 case 'ep':if(d.rider)pendingEp=d.ep;else if(EL.state!=='idle')pendingEp=Math.max(pendingEp,d.ep);else if(d.ep!==EP)blink(d.ep);break}}
/* 새 에피소드: 가장 최신 에피소드를 모두가 따라감 */
function blink(ep){EP=ep;$('#fade').style.opacity=1;setTimeout(()=>{buildDyn(ep);unstuck();$('#epn').textContent='EPISODE '+ep;$('#epi').classList.add('on');$('#fade').style.opacity=0;setTimeout(()=>$('#epi').classList.remove('on'),2200)},700)}
let AC;function ding(f,d){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.setValueAtTime(.07,AC.currentTime);g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+d)}catch{}}
function stepElev(dt){const inside=pos.x<-42.8&&Math.abs(pos.z)<1.5;
 if(EL.state==='idle'){if(!inside)EL.armed=true;if(inside&&EL.armed&&playing&&!dead){EL.state='close';pendingEp=0;send({t:'ride',ep:EP});ding(880,.6)}}
 else if(EL.state==='close'){EL.dp=Math.max(0,EL.dp-dt/.9);if(EL.dp<.35)$('#fade').style.opacity=1;if(EL.dp===0){EL.state='dark';EL.t=0}}
 else if(EL.state==='dark'){EL.t+=dt;if(EL.t>2.4)episodeStart()}
 else if(EL.state==='open'){EL.t+=dt;if(EL.t>.9)EL.dp=Math.min(1,EL.dp+dt/.9);if(EL.t>3.6)$('#epi').classList.remove('on');if(EL.t>4.2){EL.state='idle';EL.armed=false}}
 dL.position.z=-(.875+1.75*EL.dp);dR.position.z=.875+1.75*EL.dp;doorCol.h=EL.dp<.6?5:0}
function episodeStart(){EP=Math.max(pendingEp,EP+1);buildDyn(EP);EL.state='open';EL.t=0;hp=100;sta=100;exh=false;pos.set(-44.2,0,0);yaw=-P/2;pitch=0;vy=0;kv.set(0,0,0);$('#epn').textContent='EPISODE '+EP;$('#epi').classList.add('on');$('#fade').style.opacity=0;ding(1175,.9);tutEv('elev')}
/* ---------- 공격: 펀치(좌/우클릭) · 킥(R) ---------- */
function useSta(n){if(sta<n){staFlash();return false}sta-=n;stT=.9;if(sta<=0){sta=0;exh=true}return true}
function swing(h){const u=fp[h].userData;if(cdH[h]>0||dead||!locked||chatOpen||EL.state!=='idle'||(u.t>=0&&u.t<.7)||!useSta(7))return;u.t=0;u.v=Math.random()-.5;cdH[h]=.24;send({t:'p',h,r:yaw});tutEv(h?'pr':'pl')}
function kick(){if(cdK>0||dead||!locked||chatOpen||EL.state!=='idle'||kt>=0||!useSta(22))return;kt=0;cdK=.8;send({t:'k',r:yaw});tutEv('kick')}
function stepHands(dt,mv){pulse=0;roll=0;runS+=(runN-runS)*Math.min(1,dt*6);mvS+=(mv-mvS)*Math.min(1,dt*8);wt+=dt*mvS*(10+7*runS);lx*=Math.pow(.0005,dt);ly*=Math.pow(.0005,dt);const tt=performance.now()/1000,hx=Math.min(.52,.475*cam.aspect-.34);
 fp.forEach(o=>{const u=o.userData,i=u.i,sg=i?1:-1;let Q=[0,0,0,0,0,0,1];
  if(u.t>=0){u.t+=dt/PD;if(u.t>=1)u.t=-1;else{const t=u.t;let k=0;while(k<3&&t>KF[k+1][0])k++;const a=KF[k],b=KF[k+1];let f=(t-a[0])/(b[0]-a[0]);f=k===1?1-Math.pow(1-f,3):f*f*(3-2*f);
   Q=Q.map((_,j)=>a[j+1]+(b[j+1]-a[j+1])*f);const bell=k===1?f:k===2?1-f*.3:k===3?.7*(1-f):0;pulse=Math.max(pulse,bell);roll-=sg*bell*.03;Q[1]+=u.v*.05;Q[5]+=u.v*.25}}
  const ph=wt+(i?P:0),br=Math.sin(tt*1.7+i)*.004,bx=Math.cos(ph)*.014*mvS,by=Math.abs(Math.sin(ph))*.02*mvS+br,dom=i===me.hand?1.07:1;
  o.position.set(sg*(hx+Q[0]+bx)-lx*.0007,-.36+Q[1]+by+ly*.0007-Math.max(-.06,Math.min(.06,vy*.004)),-.62+Q[2]);
  u.n.rotation.set(.3+.12*runS+Q[3]+br*2.5,.25+Q[4],.1+Q[5]);u.n.scale.setScalar(1.6*Q[6]*dom)});
 if(kt>=0){kt+=dt/.5;if(kt>=1)kt=-1}legM.visible=kt>=0;
 if(kt>=0){legM.position.set(.3+kk2(kt,KK,1),kk2(kt,KK,2),kk2(kt,KK,3));legIn.rotation.x=kk2(kt,KK,4);const w=kf(kt,K_W);pulse=Math.max(pulse,w*.9);roll-=.02*w}}
/* ---------- 입력 ---------- */
addEventListener('keydown',e=>{if(chatOpen){if(e.code==='Escape'){e.preventDefault();closeChat(true)}return}
 if(e.code==='Tab'&&playing){e.preventDefault();$('#sb').classList.add('on');tutEv('tab');return}
 if(playing&&e.ctrlKey&&!['KeyW','KeyT','KeyN'].includes(e.code))e.preventDefault();
 if(e.code==='KeyT'&&playing&&locked&&!e.ctrlKey){e.preventDefault();openChat();return}
 if(e.code==='KeyR'&&playing&&!e.repeat){kick();return}keys[e.code]=1});
addEventListener('keyup',e=>{keys[e.code]=0;if(e.code==='Tab')$('#sb').classList.remove('on')});addEventListener('blur',()=>$('#sb').classList.remove('on'));
addEventListener('mousemove',e=>{if(!locked)return;lx=Math.max(-120,Math.min(120,lx+e.movementX));ly=Math.max(-120,Math.min(120,ly+e.movementY));yaw-=e.movementX*.0022*cfg.sens;pitch=Math.max(-1.4,Math.min(1.4,pitch-e.movementY*.0022*cfg.sens));tutEv('look',Math.abs(e.movementX)+Math.abs(e.movementY))});
addEventListener('mousedown',e=>{if(e.button===0)swing(0);else if(e.button===2)swing(1)});addEventListener('contextmenu',e=>{if(playing)e.preventDefault()});
/* ---------- 시작 / 종료 ---------- */
function startGame(){hp=100;sta=100;exh=false;dead=false;setHands(me.color);stats.plays++;store.set('bm_stats',stats);$('#hp').style.width='100%';spawn();sb();
 document.querySelectorAll('.scr').forEach(e=>e.classList.remove('on'));cv.style.display='block';$('#hud').style.display='block';playing=true;showPause();applyCfg();clog.textContent='';
 EL.state='idle';EL.dp=1;EL.armed=true;last=performance.now();$('#tut').style.display=TUT?'block':'none';if(TUT)tutStart();requestAnimationFrame(loop)}
function leave(){const w=ws;ws=null;try{w&&w.close()}catch{}playing=false;Object.values(players).forEach(p=>p.mesh&&scene.remove(p.mesh));players={};document.exitPointerLock&&document.exitPointerLock();
 cv.style.display='none';$('#hud').style.display='none';$('#ov').style.display='none';$('#ko').style.display='none';clog.textContent='';chatOpen=false;cin.hidden=true;$('#chat').classList.remove('open');
 EL.state='idle';EL.dp=1;$('#fade').style.opacity=0;$('#epi').classList.remove('on');$('#tut').style.display='none';const t=TUT;TUT=false;if(t)show('title');else toLobby()}
/* ---------- 메인 루프 ---------- */
function loop(now){if(!playing)return;requestAnimationFrame(loop);if(cfg.fps&&now-last<1000/cfg.fps-3)return;const dt=Math.min((now-last)/1000,.05);last=now;fc++;if(now-ft>500){if(cfg.showfps)$('#fps').textContent=Math.round(fc*1000/(now-ft))+' FPS';fc=0;ft=now}
 const W=Math.ceil(innerWidth/PX),H=Math.ceil(innerHeight/PX);if(W!==rw||H!==rh){rw=W;rh=H;R.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();fpCam.aspect=W/H;fpCam.updateProjectionMatrix()}
 let mv=0;runN=0;
 if(locked&&!dead&&!chatOpen&&EL.state==='idle'){const f=(keys.KeyW?1:0)-(keys.KeyS?1:0),r=(keys.KeyD?1:0)-(keys.KeyA?1:0),l=Math.hypot(f,r)||1;
  runN=(keys.ControlLeft||keys.ControlRight||keys.ShiftLeft||keys.ShiftRight)&&f>0&&!exh&&sta>0?1:0;const SPD=6.5*(1+.6*runN);
  pos.x+=((-Math.sin(yaw))*f+Math.cos(yaw)*r)/l*SPD*dt;pos.z+=((-Math.cos(yaw))*f-Math.sin(yaw)*r)/l*SPD*dt;
  if(keys.Space&&grounded&&useSta(8)){vy=9;tutEv('jump')}if(f||r){mv=grounded?1:0;tutEv('move',dt)}if(runN)tutEv('run',dt)}
 if(runN){sta-=14*dt;stT=.7;if(sta<=0){sta=0;exh=true}}else{stT-=dt;if(stT<=0){sta=Math.min(100,sta+(exh?15:24)*dt);if(exh&&sta>=25)exh=false}}
 if(sta<40)tutEv('sta');
 stepElev(dt);pos.x+=kv.x*dt;pos.z+=kv.z*dt;kv.multiplyScalar(Math.pow(.02,dt));
 cols.forEach(b=>{if(pos.y>=b.h-.5)return;const dx=pos.x-b.x,dz=pos.z-b.z,px=b.hw+.4-Math.abs(dx),pz=b.hd+.4-Math.abs(dz);if(px>0&&pz>0){if(px<pz)pos.x+=Math.sign(dx)*px;else pos.z+=Math.sign(dz)*pz}});
 let gy=0;cols.forEach(b=>{if(pos.y>=b.h-.5&&Math.abs(pos.x-b.x)<b.hw+.3&&Math.abs(pos.z-b.z)<b.hd+.3&&b.h>gy)gy=b.h});
 vy-=22*dt;pos.y+=vy*dt;if(pos.y<=gy){pos.y=gy;vy=0}grounded=pos.y<=gy+.02;if(grounded&&pos.y>1.3)tutEv('climb',dt);
 pos.x=Math.max(Math.abs(pos.z)<1.7?-45.7:-40,Math.min(40,pos.x));pos.z=Math.max(-40,Math.min(40,pos.z));
 cdH[0]-=dt;cdH[1]-=dt;cdK-=dt;stepHands(dt,mv);shake*=Math.pow(.001,dt);const sh=shake*(Math.random()-.5)*(cfg.shk?1:0);fpScene.visible=!dead;
 cam.position.set(pos.x+sh*.3,pos.y+1.7+Math.abs(Math.sin(wt))*.03*mvS,pos.z);cam.rotation.set(pitch+sh*.1,yaw,roll+sh*.2,'YXZ');cam.fov=cfg.fov+pulse*4+runS*7;cam.updateProjectionMatrix();
 Object.entries(players).forEach(([id,p])=>{if(id===myId||!p.mesh)return;const m=p.mesh,ox=m.position.x,oy=m.position.y,oz=m.position.z,dd=Math.max(dt,.001);m.position.lerp(p.tp,Math.min(1,dt*15));
  p.sp+=(Math.min(Math.hypot(m.position.x-ox,m.position.z-oz)/dd,14)-p.sp)*Math.min(1,dt*8);p.vy+=(Math.max(-15,Math.min(15,(m.position.y-oy)/dd))-p.vy)*Math.min(1,dt*10);m.rotation.y=p.tr+P;animAv(p,dt)});
 if(now-lastSend>66){lastSend=now;send({t:'s',p:[+pos.x.toFixed(2),+pos.y.toFixed(2),+pos.z.toFixed(2)],r:+yaw.toFixed(3)})}
 $('#hp').style.width=Math.max(0,hp)+'%';$('#st').style.width=sta+'%';$('#stw').classList.toggle('ex',exh);
 if(Math.random()<.06){const on=Math.random()<.5;flickM.color.setHex(on?moodC:0x1a1a1a);flickL.intensity=on?.55:.05}
 R.autoClear=false;R.clear();R.render(scene,cam);R.clearDepth();R.render(fpScene,fpCam)}
/* ---------- 설정 / 메뉴 ---------- */
const save=()=>{store.set('bm_cfg',cfg);applyCfg()};
function applyCfg(){PX=cfg.px;rw=0;scene.fog.far=cfg.view;cam.far=cfg.view+12;cam.updateProjectionMatrix();shM.visible=shW.visible=poolM.visible=!!cfg.fx;$('#hud').classList.toggle('novg',!cfg.fx);
 LIGHTS.forEach(l=>l.visible=!!cfg.lights);hemi.intensity=cfg.lights?.6:1.15;$('#fps').style.display=cfg.showfps?'block':'none'}
document.querySelectorAll('#pset [data-k]').forEach(el=>{const k=el.dataset.k,o=el.nextElementSibling&&el.nextElementSibling.tagName==='OUTPUT'?el.nextElementSibling:null;
 if(el.type==='checkbox'){el.checked=!!cfg[k];el.onchange=()=>{cfg[k]=el.checked;save();if(k==='aa')toast('다음 접속부터 적용됩니다.')}}
 else{el.value=cfg[k];if(o)o.textContent=el.value;el.oninput=el.onchange=()=>{cfg[k]=+el.value;if(o)o.textContent=el.value;save()}}});
const lockIt=()=>cv.requestPointerLock();
$('#ov').onclick=e=>{if(e.target.id==='ov')lockIt()};$('#resume').onclick=lockIt;$('#leave').onclick=leave;
$('#bset').onclick=()=>{$('#pmain').hidden=true;$('#pset').hidden=false};$('#sback').onclick=()=>{$('#pset').hidden=true;$('#pmain').hidden=false};
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===cv;if(!playing)return;if(locked)$('#ov').style.display='none';else if(!chatOpen)showPause()});
document.addEventListener('pointerlockerror',()=>{if(playing&&!chatOpen)showPause()});
function showPause(){$('#pmain').hidden=false;$('#pset').hidden=true;$('#leave').textContent=TUT?'튜토리얼 종료':'방 나가기';$('#info').textContent=$('#rn').textContent+' · '+Object.keys(players).length+'명 · EPISODE '+EP;$('#ov').style.display='flex';tutEv('esc')}
$('#bcache').onclick=async()=>{try{(await caches.keys()).forEach(k=>caches.delete(k));(await navigator.serviceWorker.getRegistrations()).forEach(x=>x.unregister())}catch{}try{localStorage.removeItem('bm_rooms')}catch{}toast('캐시를 삭제했습니다. 새로고침하면 다시 받아옵니다.')};
$('#breset').onclick=()=>{if(!confirm('프로필·설정·통계를 모두 초기화할까요?'))return;['bm','bm_cfg','bm_stats','bm_rooms','bm_tk'].forEach(k=>{try{localStorage.removeItem(k)}catch{}document.cookie=k+'=;max-age=0;path=/'});location.reload()};
$('#bfull').onclick=()=>{const el=document.documentElement;(el.requestFullscreen?el.requestFullscreen():Promise.reject()).then(()=>navigator.keyboard?navigator.keyboard.lock(['KeyW','KeyA','KeyS','KeyD','KeyT','ControlLeft','ControlRight']).then(()=>toast('전체화면 + 키 잠금 적용 (Ctrl+W 방지)')):toast('전체화면 적용 (키 잠금은 크롬/엣지 지원)')).catch(()=>toast('이 브라우저에서는 지원되지 않습니다.'))};
addEventListener('beforeunload',e=>{if(playing&&!TUT){e.preventDefault();e.returnValue=''}});
/* ---------- 채팅 (T) ---------- */
const clog=$('#clog'),cin=$('#cin');
function addChat(n,m,sys){const d=document.createElement('div');if(sys){d.textContent=m;d.style.color='#ffd34d'}else{const b=document.createElement('b');b.textContent='<'+n+'> ';d.append(b,document.createTextNode(m))}
 clog.append(d);while(clog.children.length>50)clog.firstChild.remove();setTimeout(()=>d.classList.add('old'),9000);clog.scrollTop=1e9}
function openChat(){chatOpen=true;Object.keys(keys).forEach(k=>keys[k]=0);document.exitPointerLock();$('#chat').classList.add('open');cin.hidden=false;cin.value='';cin.focus();tutEv('chat')}
function closeChat(relock){chatOpen=false;cin.hidden=true;cin.blur();$('#chat').classList.remove('open');if(relock&&playing)lockIt()}
cin.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();const m=cin.value.trim().slice(0,120);if(m&&Date.now()-lastChat>400){lastChat=Date.now();addChat(me.nick,m);send({t:'c',m})}closeChat(true)}else if(e.key==='Escape'){e.preventDefault();closeChat(true)}});
function handCanvas(col){const c=document.createElement('canvas');c.width=48;c.height=64;const x=c.getContext('2d'),g=(v,a)=>'rgba('+v+','+v+','+v+','+(a==null?1:a)+')',
 poly=(p,f)=>{x.fillStyle=f;x.beginPath();p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fill()},
 el=(a,b,rx,ry,f,rot)=>{x.fillStyle=f;x.beginPath();x.ellipse(a,b,rx,ry,rot||0,0,7);x.fill()},ln=(a,b,c2,d,v,w)=>{x.strokeStyle=g(v);x.lineWidth=w;x.beginPath();x.moveTo(a,b);x.lineTo(c2,d);x.stroke()};
 let lg=x.createLinearGradient(8,0,40,0);lg.addColorStop(0,g(185));lg.addColorStop(1,g(105));poly([[15,32],[31,32],[40,64],[8,64]],lg);
 lg=x.createLinearGradient(10,6,38,40);lg.addColorStop(0,g(215));lg.addColorStop(1,g(120));el(24,22,14,16,lg);
 [[14,9],[20,7],[26,7],[32,9]].forEach(p=>el(p[0],p[1],3.6,5.6,g(200)));
 ln(17,3,17,15,60,1.2);ln(23,2,23,14,60,1.2);ln(29,3,29,15,60,1.2);
 x.strokeStyle=g(70);x.lineWidth=1.2;x.beginPath();x.moveTo(11,17);x.quadraticCurveTo(24,11,37,17);x.stroke();
 el(12,24,4.2,9,g(205),-.35);x.strokeStyle=g(55);x.lineWidth=1.4;x.beginPath();x.ellipse(12,24,4.2,9,-.35,0,7);x.stroke();
 el(22,27,5,3,g(240,.55));
 x.globalCompositeOperation='source-atop';el(41,30,8,22,'rgba(0,0,0,.3)');el(24,44,16,8,'rgba(0,0,0,.18)');x.globalCompositeOperation='source-over';
 ln(16,36,30,36,70,1);
 poly([[8,48],[40,48],[41,53],[7,53]],'rgb(255,255,0)');poly([[7,53],[41,53],[47,64],[1,64]],'rgb(255,60,0)');poly([[7,53],[14,53],[8,64],[1,64]],'rgb(255,110,0)');
 const im=x.getImageData(0,0,48,64),d=im.data,W=48,H=64,b=new THREE.Color(col),T=new THREE.Color(1,1,1),
 P=[b.clone().multiplyScalar(.3),b.clone().multiplyScalar(.62),b.clone(),b.clone().lerp(T,.35)].map(q=>[q.r*255|0,q.g*255|0,q.b*255|0]),S=[[14,16,20],[42,47,58],[70,80,98],[236,241,243]],
 op=(i,j)=>i>=0&&j>=0&&i<W&&j<H&&d[(j*W+i)*4+3]>=110,out=new Uint8ClampedArray(d.length);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){if(!op(i,j))continue;const k=(j*W+i)*4,r=d[k],gg=d[k+1],suit=r-d[k+2]>70;let q;
  if(!op(i-1,j)||!op(i+1,j)||!op(i,j-1)||!op(i,j+1))q=suit?S[0]:P[0];
  else if(suit)q=gg<85?S[1]:gg<180?S[2]:S[3];else q=r<75?P[0]:r<125?P[1]:r<185?P[2]:P[3];
  out[k]=q[0];out[k+1]=q[1];out[k+2]=q[2];out[k+3]=255}
 im.data.set(out);x.putImageData(im,0,0);return c}
/* ---------- 튜토리얼 (싱글플레이) ---------- */
const STEPS=[
 {k:'look',t:'시야 돌리기',d:'마우스를 움직여 주변을 둘러보세요.',n:500},
 {k:'move',t:'이동',d:'W A S D 키로 걸어 다녀 보세요.',n:1.5},
 {k:'run',t:'달리기',d:'Shift 또는 Ctrl을 누른 채 앞으로(W) 달려 보세요. 스태미나(노란 바)가 줄어듭니다.',n:1},
 {k:'jump',t:'점프',d:'Space 키로 점프해 보세요.',n:1},
 {k:'pl',t:'왼손 펀치',d:'마우스 좌클릭으로 왼손 펀치를 2번 날려 보세요.',n:2},
 {k:'pr',t:'오른손 펀치',d:'마우스 우클릭으로 오른손 펀치를 2번 날려 보세요. 주손으로 고른 쪽 주먹이 더 강합니다.',n:2},
 {k:'dh',t:'샌드백 때리기',d:'앞의 샌드백에 다가가 주먹을 3번 명중시키세요. 정확히 조준하지 않아도 가까우면 맞습니다.',n:3},
 {k:'kick',t:'발차기',d:'R 키로 발차기! 펀치보다 강하고 멀리 날리지만 스태미나를 더 씁니다.',n:1},
 {k:'sta',t:'스태미나',d:'펀치와 킥을 연타해 노란 바를 40% 아래로 줄여 보세요. 잠시 쉬면 다시 찹니다.',n:1},
 {k:'climb',t:'올라타기',d:'주차된 자동차나 드럼통 위로 점프해서 올라가 보세요.',n:.6},
 {k:'chat',t:'채팅',d:'T 키로 채팅창을 열어 보세요. Enter로 전송, Esc로 닫습니다.',n:1},
 {k:'tab',t:'플레이어 목록',d:'Tab 키를 누르고 있으면 플레이어 목록이 보입니다.',n:1},
 {k:'esc',t:'메뉴',d:'Esc 키로 메뉴를 열고 [계속하기]로 돌아오세요. 설정도 여기서 바꿀 수 있습니다.',n:1},
 {k:'elev',t:'엘리베이터',d:'서쪽 끝 엘리베이터에 들어가 보세요. 문이 닫히고 새 에피소드가 시작되며 주차장 구조가 조금 바뀝니다.',n:1}];
let tutI=0,tutN=0;
function tutDraw(){if(!TUT)return;if(tutI>=STEPS.length){$('#tt').textContent='튜토리얼 완료!';$('#td').textContent='Esc 메뉴의 [튜토리얼 종료]를 눌러 처음 화면으로 돌아가 방을 만들거나 입장해 보세요.';$('#tp').textContent='';return}
 const s=STEPS[tutI];$('#tt').textContent=(tutI+1)+'. '+s.t;$('#td').textContent=s.d;$('#tp').textContent=tutI+'/'+STEPS.length+' 완료'+(s.n>1&&s.n<=3?' · '+Math.floor(tutN)+'/'+s.n:'')}
function tutStart(){tutI=0;tutN=0;tutDraw()}
function tutEv(k,n=1){if(!TUT||tutI>=STEPS.length)return;const s=STEPS[tutI];if(s.k!==k)return;tutN+=n;if(tutN>=s.n){tutI++;tutN=0;ding(660,.25);tutDraw()}else if(s.n<=3)tutDraw()}
function tutSend(d){if(d.t==='ride'){pendingEp=EP+1;return}const p=players.dummy;if(!p||(d.t!=='p'&&d.t!=='k'))return;
 const k=d.t==='k',fx=-Math.sin(yaw),fz=-Math.cos(yaw),dx=p.tp.x-pos.x,dz=p.tp.z-pos.z,dd=Math.hypot(dx,dz);
 if(dd>(k?3:2.6)+.35||(dd>1&&(fx*dx+fz*dz)/dd<.45))return;p.ht=.35;if(!k)tutEv('dh')}
function startTutorial(){TUT=true;myId='me';players={};players[myId]={nick:me.nick,color:me.color,hand:me.hand,score:0};addPlayer({id:'dummy',nick:'샌드백',color:'#8a8f93',hand:1});
 const d=players.dummy;d.tp.set(-4.5,0,0);d.mesh.position.copy(d.tp);d.tr=P/2;d.seen=1;EP=0;buildDyn(0);$('#rn').textContent='TUTORIAL';startGame()}
/* ---------- 초기화 ---------- */
function logo(){const l=$('#logo').getContext('2d');l.clearRect(0,0,48,64);l.drawImage(handCanvas(me.color),0,0)}
logo();show('title');
$('#play').onclick=()=>{if(saved)toLobby();else{drawSet();show('setup')}};$('#tutbtn').onclick=startTutorial;
