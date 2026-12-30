/* ---------- 부트스트랩 / 네트워크 ---------- */
const MODE=window.BM_MODE||'play',QS=new URLSearchParams(location.search),RID=QS.get('id');let URLCODE=QS.get('code');
let ws=null,myId=null,players={},playing=false,TUT=MODE==='tutorial',EP=0,pendingEp=0,ROOM=null,firstPause=true;
const send=d=>{if(TUT)return tutSend(d);if(ws&&ws.readyState===1)ws.send(JSON.stringify(d))};
const back=(m,ms)=>{if(m)toast(m);setTimeout(()=>location.href='/room',ms||0)};
async function boot(){if(TUT)return startTutorial();
 if(!saved)return location.replace('/room?next='+encodeURIComponent(location.pathname+location.search));
 if(!RID)return back();
 const r=await api('/api/room?id='+encodeURIComponent(RID)).catch(()=>({error:'서버에 연결할 수 없습니다.'}));if(r.error)return back(r.error,2200);ROOM=r;connect({})}
async function connect(o){const r=ROOM,tk=tks()[r.id];
 if(tk)o.tk=tk;
 else if(r.invite){let c=URLCODE;URLCODE=null;if(!c){const a=await ask({title:'✉ '+r.name,msg:o.msg||'초대장이 있어야 접속 가능합니다. 초대 코드가 있다면 입력하세요.',input:'text',ph:'초대 코드',ok:'입장'});if(!a||!a.value.trim())return back();c=a.value.trim().toUpperCase()}o.code=c}
 else if(r.locked){const a=await ask({title:'🔒 '+r.name,msg:o.msg||'비밀번호를 입력하세요.',input:'password',ph:'비밀번호',save:'비밀번호 저장 (이 기기에서 바로 입장)',ok:'입장'});if(!a)return back();o.pw=a.value;o.save=a.save}
 enterRoom(r,o)}
function enterRoom(r,o){if(ws)return;toast('입장 중...');let done=false,w;
 try{w=new WebSocket((SRV||location.origin).replace(/^http/,'ws')+'/ws')}catch{return back('연결에 실패했습니다.',1500)}ws=w;
 const to=setTimeout(()=>{if(!done){done=true;ws=null;try{w.close()}catch{}back('서버에 연결할 수 없습니다.',2000)}},8000);
 w.onopen=()=>w.send(JSON.stringify({t:'join',room:r.id,pw:o.pw,tk:o.tk,code:o.code,save:o.save,cid:CID,nick:me.nick,color:me.color,hand:me.hand}));
 w.onmessage=ev=>{let d;try{d=JSON.parse(ev.data)}catch{return}
  if(!done){done=true;clearTimeout(to);
   if(d.t==='welcome'){if(d.tk)setTk(r.id,d.tk);pushHist(r.id,r.name);onWelcome(d,r)}
   else if(d.t==='err'){ws=null;w.close();
    if(d.c==='pw'){setTk(r.id,null);connect({msg:'비밀번호가 틀렸습니다. 다시 입력하세요.'})}
    else if(d.c==='inv'){setTk(r.id,null);connect({msg:d.m+' 다른 초대 코드가 있다면 입력하세요.'})}
    else back(d.m||'입장할 수 없습니다.',2200)}return}
  handle(d)};
 w.onclose=()=>{clearTimeout(to);if(playing&&!TUT&&ws===w){toast('서버와 연결이 끊어졌습니다.');leave()}}}
function onWelcome(d,r){TUT=false;players={};myId=d.id;players[myId]={nick:me.nick,color:me.color,hand:me.hand,score:0};d.players.forEach(addPlayer);EP=d.ep;rideAt=Date.now()+(d.cd||0);buildDyn(EP,d.map||'garage');if(d.vote)voteOpen(d.vote);(d.vpos||[]).forEach(([i,x,z,r])=>setVeh(i,x,z,r));(d.drv||[]).forEach(([i,pid])=>{const q=VEH[i];if(q)q.d=pid;const pl=players[pid];if(pl)pl.inCar=i});$('#rn').textContent='ROOM: '+r.name;startGame()}
/* ---------- 3D 월드 ---------- */
const cv=$('#c'),R=new THREE.WebGLRenderer({canvas:cv,antialias:cfg.aa!==false}),scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(75,1,.1,120),P=Math.PI;
scene.background=new THREE.Color(0x101417);scene.fog=new THREE.Fog(0x101417,6,50);scene.add(cam);
const hemi=new THREE.HemisphereLight(0xb8c4c8,0x222a2e,.6),LIGHTS=[];scene.add(hemi);
let PX=cfg.px||2,rw=0,rh=0,flickM,flickL,TG=scene,moodC=0xfff4cf;
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rd=rng(7),cols=[],SPG=[[-22,-15],[22,-15],[-22,15],[22,15],[-8,0],[8,0]],ROWS=[-36,-22,-8,8,22,36],PIL=[-30,-15,0,15,30];let SP=SPG,curMap='garage';
function tex(w,h,fn,rep,sm){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);
 if(sm){t.generateMipmaps=false;t.minFilter=t.magFilter=THREE.LinearFilter}else{t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapLinearFilter;t.anisotropy=8}
 if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t}
const conc=(x,w,h,b,v)=>{for(let i=0;i<w;i+=2)for(let j=0;j<h;j+=2){const n=b+((rd()-.5)*v|0);x.fillStyle='rgb('+n+','+(n+2)+','+(n+3)+')';x.fillRect(i,j,2,2)}};
const LM=o=>new THREE.MeshLambertMaterial(Object.assign({flatShading:true},o)),BG=(w,h,d)=>new THREE.BoxGeometry(w,h,d),mesh=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);TG.add(o);return o};
/* 바닥 */
const GS=new THREE.Group();scene.add(GS);TG=GS;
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
TG=scene;const westC=cols.slice(0,2),pilC=cols.slice(2);cols.length=0;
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
const EL={dp:1,state:'idle',t:0,armed:true},colsE=westC.concat(cols),colsG=pilC;cols.length=0;
/* ---------- 에피소드별로 바뀌는 구조물 ---------- */
const cm={},CC=[0xe8322b,0x1b2a30,0xd9dde0,0x3a4bd8,0x8a8f93,0x2f6f4f,0xf5c518,0x555b60],glass=new THREE.MeshPhongMaterial({color:0x22323c,flatShading:true,shininess:110,specular:0xaaaaaa}),blk=LM({color:0x0c0e10}),tail=new THREE.MeshBasicMaterial({color:0xff2a20}),
 bodyG=BG(1.9,.65,4.3),cabG=BG(1.6,.55,2.2),roofG=BG(1.7,.1,2.1),chG=BG(1.96,.45,3.2),tlG=BG(.4,.15,.05),shG=new THREE.PlaneGeometry(3,5.6);
const VEH=[];
function vcol(v){const s=Math.abs(Math.sin(v.yaw)),c=Math.abs(Math.cos(v.yaw));v.col.x=v.x;v.col.z=v.z;v.col.hw=.95*c+2.15*s;v.col.hd=.95*s+2.15*c}
function car(x,z,c,ry){const m=cm[c]||(cm[c]=new THREE.MeshPhongMaterial({color:c,flatShading:true,shininess:70,specular:0x777777})),g=new THREE.Group(),add=(ge,ma,px,py,pz)=>{const o=new THREE.Mesh(ge,ma);o.position.set(px,py,pz);g.add(o);return o};
 const sh=new THREE.Mesh(shG,shM);sh.rotation.x=-P/2;sh.position.y=.02;g.add(sh);
 add(chG,blk,0,.25,0);add(bodyG,m,0,.6,0);add(cabG,glass,0,1.2,-.1);add(roofG,m,0,1.52,-.1);const t1=add(tlG,tail,-.6,.75,2.16),t2=add(tlG,tail,.6,.75,2.16);
 g.position.set(x,0,z);g.rotation.y=ry;TG.add(g);const v={id:VEH.length,g,x,z,yaw:ry,sp:0,st:0,tx:x,tz:z,tyaw:ry,d:null,tl:[t1,t2],rig:null,hp:100,fl:0,wa:0,gear:'N',rpm:0,col:{x,z,hw:.95,hd:2.15,h:1.5}};v.col.v=v;vcol(v);cols.push(v.col);VEH.push(v);return v}
function setVeh(i,x,z,r){const v=VEH[i];if(!v)return;v.x=v.tx=x;v.z=v.tz=z;v.yaw=v.tyaw=r;v.g.position.set(x,0,z);v.g.rotation.y=r;vcol(v)}
function ensureRig(v){if(v.rig)return;const r=v.rig={w:[],f:[]},wm=LM({color:0x0c0e10}),wg=new THREE.CylinderGeometry(.34,.34,.24,10);
 [[-.98,-1.35,1],[.98,-1.35,1],[-.98,1.35,0],[.98,1.35,0]].forEach(([x,zz,fr])=>{const pv=new THREE.Group();pv.position.set(x,.34,zz);const w=new THREE.Mesh(wg,wm);w.rotation.z=P/2;pv.add(w);v.g.add(pv);r.w.push(w);if(fr)r.f.push(pv)});
 r.lamp=new THREE.MeshBasicMaterial({color:0x8a8f93});[-.65,.65].forEach(x=>{const l=new THREE.Mesh(BG(.4,.18,.06),r.lamp);l.position.set(x,.72,-2.17);v.g.add(l)});
 r.tail=new THREE.MeshBasicMaterial({color:0x4a0f0c});v.tl.forEach(t=>t.material=r.tail)}
function vVis(v,dt){ensureRig(v);const r=v.rig;v.wa+=v.sp*dt/.34;r.w.forEach(w=>w.rotation.x=v.wa);r.f.forEach(p=>p.rotation.y=v.st*.5);r.lamp.color.setHex(v.fl&1?0xfff2c0:0x8a8f93);r.tail.color.setHex(v.fl&2?0xff2a20:v.fl&1?0x8a1a14:0x4a0f0c)}
const dyn=new THREE.Group();scene.add(dyn);let NS=0;
const stepbox=(x,z,w,d,h,c)=>{mesh(BG(w,h,d),LM({color:c}),x,h/2,z);cols.push({x,z,hw:w/2,hd:d/2,h})};
const platform=(sg,z)=>{[[18.5,.45],[19.5,.9],[20.5,1.35]].forEach(([x,h])=>stepbox(sg*x,z,1,3,h,0x9aa3a8));stepbox(sg*24,z,6,4,1.8,0x8d969b)};
const MOOD=[[0xfff0cc,0xfff4cf,0x101417],[0xd8ecff,0xe6f4ff,0x0e1418],[0xff6a50,0xff8a70,0x1a0e0e],[0xdfffd0,0xe9ffe0,0x0e1710]];
function buildGarage(ep){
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
}
/* ---------- 맵 정의 ---------- */
const MAPDEF={
 garage:{name:'지하 주차장',desc:'기둥과 주차된 차량으로 빽빽한 지하 2층. 좁은 통로에서의 근접전.',outdoor:false,sun:0,sp:SPG},
 lot:{name:'지상 주차장',desc:'탁 트인 야외 주차장. 나무 화단과 가로등, 넓은 중앙 광장.',outdoor:true,sun:.95,sp:[[-32,8],[32,-8],[-12,-8],[12,8],[0,12],[0,-12]]},
 practice:{name:'운전 연습장',desc:'슬랄롬 · 평행주차 · 후진주차 코스와 연습용 차량이 준비된 연습장.',outdoor:true,sun:.9,sp:[[-26,-6],[-26,6],[-20,-12],[-20,12],[-8,0],[0,-10]]},
 track:{name:'카레이싱 트랙',desc:'순환 서킷. 스타트 그리드에 레이스 카가 대기 중. 가운데 피트 구역에서 시작.',outdoor:true,sun:1.05,sp:[[-10,0],[10,0],[-14,6],[14,6],[0,-3],[0,3]]}};
const MAP_IDS=['garage','lot','practice','track'];
const sun=new THREE.DirectionalLight(0xffffff,0);sun.position.set(30,60,20);scene.add(sun);
const SKY={lot:[0x9fd2f5,0xcfe8ff,0xfff0d0],practice:[0xf0cfa0,0xffe2c0,0xffd9a0],track:[0x8ec6ff,0xdbeaff,0xffffff]};
function applyMood(ep,map){map=map||curMap;
 if(map!=='garage'){const k=SKY[map];scene.background.setHex(k[0]);scene.fog.color.setHex(k[0]);hemi.color.setHex(k[1]);sun.color.setHex(k[2]);moodC=0xfff4cf;return}
 const m=MOOD[ep%4];moodC=m[1];LIGHTS.slice(0,9).forEach(l=>l.color.setHex(m[0]));fxOn.color.setHex(m[1]);poolM.color.setHex(m[0]);scene.background.setHex(m[2]);scene.fog.color.setHex(m[2]);hemi.color.setHex(m[1])}
function applyMap(){const D=MAPDEF[curMap];LIGHTS.forEach((l,i)=>l.visible=!!cfg.lights&&(i>=9||curMap==='garage'));sun.intensity=D.outdoor?D.sun:0;scene.fog.near=D.outdoor?30:6;scene.fog.far=cfg.view+(D.outdoor?40:0);hemi.intensity=D.outdoor?.9:(cfg.lights?.6:1.15)}
/* ---------- 야외 맵 공통 부품 ---------- */
const MT={},mt=(k,fn)=>MT[k]||(MT[k]=tex(1024,1024,fn)),outG=new THREE.PlaneGeometry(500,500),outM=LM({color:0x4d7c3a});
function ground(tx){mesh(new THREE.PlaneGeometry(84,84),new THREE.MeshPhongMaterial({map:tx,shininess:12,specular:0x1a1a1a}),0,0,0).rotation.x=-P/2;mesh(outG,outM,0,-.04,0).rotation.x=-P/2}
function hut(){[-1,1].forEach(s=>{mesh(BG(2,5,4.25),LM({map:wallT2}),-41,2.5,s*3.875);mesh(BG(1,1.4,33),LM({color:0xb9c1c5}),-40.5,.7,s*22.5)})}
function border(col,h){[[0,-40.5,84,1],[0,40.5,84,1],[40.5,0,1,84]].forEach(([x,z,w,d])=>mesh(BG(w,h,d),LM({color:col}),x,h/2,z))}
function skyline(seed){const r=rng(seed);for(let i=0;i<30;i++){const a=i/30*2*P,rad=70+r()*14,w=6+r()*10,h=10+r()*30;mesh(BG(w,h,w),LM({color:0x8a9aa8}),Math.cos(a)*rad,h/2,Math.sin(a)*rad)}}
function tree(x,z,s,col){mesh(new THREE.CylinderGeometry(.18*s,.25*s,2*s,6),LM({color:0x5b3b22}),x,s,z);mesh(new THREE.IcosahedronGeometry(1.4*s,0),LM({color:0x2f7a35}),x,2.6*s,z);mesh(new THREE.IcosahedronGeometry(s,0),LM({color:0x3a8a3f}),x+.5*s,3.4*s,z-.3*s);if(col)cols.push({x,z,hw:.3*s,hd:.3*s,h:5})}
function pole(x,z){mesh(new THREE.CylinderGeometry(.1,.14,6,6),LM({color:0x59636a}),x,3,z);mesh(BG(1.2,.15,.4),new THREE.MeshBasicMaterial({color:0xfff2c0}),x,6.05,z);cols.push({x,z,hw:.25,hd:.25,h:6})}
function cone(x,z,c){mesh(new THREE.ConeGeometry(.28,.65,6),LM({color:c||0xff6a1f}),x,.32,z);cols.push({x,z,hw:.28,hd:.28,h:.6})}
const barrel=(x,z,c)=>{mesh(new THREE.CylinderGeometry(.4,.4,1,8),LM({color:c||0xe8322b}),x,.5,z);cols.push({x,z,hw:.4,hd:.4,h:1})};
const S42=v=>(v+42)*K;
/* ---------- 지상 주차장 ---------- */
function mapLot(ep){const r=rng(ep*131+5),skipP=[.35,.25,.45,.3][ep%4];
 ground(mt('lot',(x,w,h)=>{conc(x,w,h,72,12);x.strokeStyle=x.fillStyle='#e6e6dc';x.lineWidth=4;
  [-34,-20,20,34].forEach(z0=>{for(let k=0;k<=25;k++){const px=S42(-37.5+3*k);x.beginPath();x.moveTo(px,S42(z0-2.6));x.lineTo(px,S42(z0+2.6));x.stroke()}});
  x.strokeStyle='#d8b11a';x.setLineDash([22,18]);[-27,27].forEach(z=>{x.beginPath();x.moveTo(0,S42(z));x.lineTo(w,S42(z));x.stroke()});x.setLineDash([]);
  x.fillStyle='#e6e6dc';for(let i=0;i<8;i++)x.fillRect(S42(-14+i*3.6),S42(-12),1.6*K,6*K)}));
 border(0xb9c1c5,1.2);hut();skyline(7);
 [-34,-20,20,34].forEach(z0=>{for(let i=0;i<25;i++){const x=-36+3*i,c=CC[((r()*CC.length|0)+ep)%CC.length],ry=r()<.5?0:P,skip=r()<skipP;if(skip)continue;car(x,z0,c,z0===-34?0:z0===34?P:ry)}});
 [[-24,0],[0,0],[24,0]].forEach(([x,z])=>{stepbox(x,z,6,3,.5,0x8d969b);tree(x,z,1.1,true)});
 [-28,-9,9,28].forEach(x=>[-27,27].forEach(z=>pole(x,z)));
 for(let i=0;i<12;i++){tree(-36+i*6.5,-43.5,1.2);tree(-36+i*6.5,43.5,1.2)}
 mesh(BG(44,9,10),LM({color:0xdcd5c8}),0,4.5,-52);sign('MART','#fff','#1f4fa8',16,3,0,8,-46.95,0)}
/* ---------- 운전 연습장 ---------- */
function mapPractice(ep){const r=rng(ep*97+3);
 ground(mt('practice',(x,w,h)=>{conc(x,w,h,76,12);const L=(a,b,c,d)=>{x.beginPath();x.moveTo(S42(a),S42(b));x.lineTo(S42(c),S42(d));x.stroke()};
  x.strokeStyle='#e6e6dc';x.lineWidth=6;L(-30,-18,-30,18);x.lineWidth=3;x.setLineDash([20,16]);L(-24,-30,34,-30);L(-24,-22,34,-22);x.setLineDash([]);
  x.strokeRect(S42(17.9),S42(8),10*K,4*K);for(let i=0;i<=7;i++)L(-12+i*3.6,27.4,-12+i*3.6,32.6);
  x.strokeStyle='#d8b11a';x.setLineDash([14,12]);x.beginPath();x.arc(S42(-10),S42(12),9*K,0,7);x.stroke();x.setLineDash([]);
  x.fillStyle='#e6e6dc';for(let i=0;i<6;i++)x.fillRect(S42(-3),S42(-14+i*2.2),6*K,1.1*K)}));
 border(0xcfd6d9,1.3);hut();skyline(11);
 for(let i=0;i<10;i++)cone(-20+i*6+(r()-.5)*.8,-26+(i%2?1.8:-1.8),0xff6a1f);
 for(let i=0;i<14;i++){const a=i/14*2*P;cone(-10+Math.cos(a)*9,12+Math.sin(a)*9,0xf5c518)}
 car(16,10,CC[ep%CC.length],-P/2);car(30,10,CC[(ep+3)%CC.length],-P/2);mesh(BG(12,.25,.5),LM({color:0xb9c1c5}),23,14,0);
 for(let i=0;i<=7;i++)stepbox(-12+i*3.6,30,.12,5.2,.9,0xe6e6dc);stepbox(1.8,35.4,28,.8,.9,0x8d969b);[1,4].forEach(i=>car(-12+3.6*i+1.8,30,CC[(i+ep)%CC.length],P));
 for(let i=0;i<6;i++)car(-34,-12+i*5,CC[(i+ep)%CC.length],-P/2);
 [-18,18].forEach(z=>{mesh(new THREE.CylinderGeometry(.2,.2,6.4,6),LM({color:0x59636a}),-30,3.2,z);cols.push({x:-30,z,hw:.3,hd:.3,h:6.4})});
 mesh(BG(.4,.6,36),LM({color:0x2d3438}),-30,6.2,0);sign('START','#fff','#e8322b',8,1.6,-30.3,5.2,0,-P/2,1);
 [[34,-34],[35.2,-33],[33,-32.5],[34.4,-31.6]].forEach(([x,z])=>barrel(x,z));
 mesh(new THREE.CylinderGeometry(.1,.1,4,6),LM({color:0x59636a}),-26,2,-17);cols.push({x:-26,z:-17,hw:.2,hd:.2,h:4});
 [[0xff2a20,3.6],[0xf5c518,3.2],[0x2fd16b,2.8]].forEach(([c,y])=>mesh(new THREE.SphereGeometry(.14,8,6),new THREE.MeshBasicMaterial({color:c}),-25.7,y,-17))}
/* ---------- 카레이싱 트랙 ---------- */
function mapTrack(ep){const r=rng(ep*53+1);
 ground(mt('track',(x,w,h)=>{for(let i=0;i<w;i+=3)for(let j=0;j<h;j+=3){const n=rd()*14|0;x.fillStyle='rgb('+(54+n)+','+(120+n)+','+(52+(n>>1))+')';x.fillRect(i,j,3,3)}
  x.save();x.beginPath();x.rect(S42(-39.2),S42(-39.2),78.4*K,18.7*K);x.rect(S42(-39.2),S42(20.5),78.4*K,18.7*K);x.rect(S42(-39.2),S42(-20.5),18.7*K,41*K);x.rect(S42(20.5),S42(-20.5),18.7*K,41*K);x.clip();conc(x,w,h,62,10);x.restore();
  for(let t=-20.5;t<20.5;t+=2){x.fillStyle=((t+20.5)/2|0)%2?'#fff':'#e8322b';x.fillRect(S42(t),S42(-21.3),2*K,.8*K);x.fillRect(S42(t),S42(20.5),2*K,.8*K);x.fillRect(S42(-21.3),S42(t),.8*K,2*K);x.fillRect(S42(20.5),S42(t),.8*K,2*K)}
  x.strokeStyle='#fff';x.lineWidth=4;x.setLineDash([20,20]);x.strokeRect(S42(-29.85),S42(-29.85),59.7*K,59.7*K);x.setLineDash([]);
  for(let i=0;i<21;i++)for(let j=0;j<3;j++){x.fillStyle=(i+j)%2?'#fff':'#111';x.fillRect(S42(-1.35+j*.9),S42(-39.2+i*.9),.9*K,.9*K)}
  x.strokeStyle='#fff';x.lineWidth=3;[-34,-27,-20,-13].forEach(a=>x.strokeRect(S42(a-2.4),S42(-26.2),4.8*K,2.4*K));[-30.5,-23.5,-16.5,-9.5].forEach(a=>x.strokeRect(S42(a-2.4),S42(-34.2),4.8*K,2.4*K))}));
 skyline(5);hut();
 for(let i=0;i<14;i++){const t=-36.4+5.6*i,k=i%2?0xe8322b:0x20262a,tw=(x,z,w,d)=>mesh(BG(w,1,d),LM({color:k}),x,.5,z);tw(t,-39.8,5.4,1);tw(t,39.8,5.4,1);tw(39.8,t,1,5.4);if(Math.abs(t)>7)tw(-39.8,t,1,5.4)}
 const seg=(x,z,w,d,i)=>stepbox(x,z,w,d,.9,i%2?0xffffff:0xe8322b);
 for(let i=0;i<7;i++){const c=-18+6*i;seg(c,-20.5,6,1,i);if(i!==3)seg(c,20.5,6,1,i);seg(-20.5,c,1,6,i);seg(20.5,c,1,6,i)}
 stepbox(-12,26.5,4,1.6,1,0x20262a);stepbox(12,33.5,4,1.6,1,0x20262a);if(ep>=2){stepbox(0,-34,1.6,4,1,0x20262a)}
 stepbox(0,-12,14,4,4.5,0xcfd6d9);sign('PIT','#fff','#e8322b',6,1.6,0,3.6,-9.95,0);
 [[10,.9,0x2a5fd1],[11.5,1.8,0xe8322b],[13,2.7,0x2a5fd1]].forEach(([z,h,c])=>stepbox(0,z,16,1.5,h,c));
 const RC=[0xe8322b,0xf5c518,0x1fa8e0,0xffffff,0x2fbf71,0xff8a1f,0x8a3fd1,0x222222];
 [-34,-27,-20,-13].forEach((x,i)=>car(x,-25,RC[(i+ep)%8],-P/2));[-30.5,-23.5,-16.5,-9.5].forEach((x,i)=>car(x,-33,RC[(i+4+ep)%8],-P/2));
 for(let i=0;i<6;i++){const a=r()*2*P,rr=26+r()*3;barrel(Math.max(-37,Math.min(37,Math.cos(a)*rr)),Math.max(-37,Math.min(37,Math.sin(a)*rr)),0xf5c518)}}
function buildOutdoor(map,ep){({lot:mapLot,practice:mapPractice,track:mapTrack})[map](ep)}
function buildDyn(ep,map){map=map||curMap;curMap=map;const D=MAPDEF[map];while(dyn.children.length)dyn.remove(dyn.children[0]);cols.length=0;colsE.forEach(c=>cols.push(c));VEH.length=0;SP=D.sp;
 GS.visible=map==='garage';if(map==='garage')colsG.forEach(c=>cols.push(c));TG=dyn;if(map==='garage')buildGarage(ep);else buildOutdoor(map,ep);TG=scene;applyMood(ep,map);applyMap()}
buildDyn(0,'garage');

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
const STA_MAX=120,pos=new THREE.Vector3(),kv=new THREE.Vector3(),keys={},cdH=[0,0];
let yaw=0,pitch=0,vy=0,hp=100,dead=false,locked=false,lastSend=0,last=0,sta=STA_MAX,exh=false,stT=0,kt=-1,cdK=0,runN=0,runS=0,shake=0,roll=0,wt=0,mvS=0,lx=0,ly=0,pulse=0,grounded=true,rideAt=0,fc=0,ft=0,chatOpen=false,lastChat=0;
const hitFlash=()=>{const h=$('#hit');h.style.opacity=1;setTimeout(()=>h.style.opacity=0,130)},staFlash=()=>{const s=$('#stw');s.classList.add('fl');setTimeout(()=>s.classList.remove('fl'),220)};
function spawn(){if(TUT){pos.set(-9,0,0);yaw=-P/2}else{const s=rnd(SP);pos.set(s[0],0,s[1]);yaw=Math.atan2(s[0],s[1])}vy=0;pitch=0;kv.set(0,0,0)}
function respawn(){spawn();hp=100;sta=STA_MAX;exh=false;dead=false;$('#ko').style.display='none'}
function unstuck(){if(cols.some(b=>pos.y<b.h-.5&&Math.abs(pos.x-b.x)<b.hw+.4&&Math.abs(pos.z-b.z)<b.hd+.4)){const s=rnd(SP);pos.set(s[0],0,s[1]);vy=0}}
function addPlayer(p){if(p.id===myId||players[p.id])return;const m=avatar(p.color,p.nick);scene.add(m);m.position.set(0,0,-60);players[p.id]={nick:p.nick,color:p.color,hand:p.hand,score:p.score||0,mesh:m,tp:new THREE.Vector3(0,0,-60),tr:0,pr:[-1,-1],kk:-1,ht:0,sp:0,vy:0,ph:0,dead:false,fall:0};sb()}
function sb(){const l=Object.entries(players).sort((a,b)=>b[1].score-a[1].score),box=$('#sb');box.textContent='';const h=document.createElement('div');h.textContent='PLAYERS ('+l.length+')';h.style.cssText='font-weight:800;border-bottom:2px solid var(--ink);margin-bottom:4px';box.append(h);
 l.forEach(([id,p])=>{const d=document.createElement('div'),a=document.createElement('span'),b=document.createElement('span');d.style.cssText='display:flex;justify-content:space-between;gap:24px';a.textContent=(id===myId?'▶ ':'')+p.nick;b.textContent=p.score+' KO';d.append(a,b);box.append(d)})}
function feed(t){const d=document.createElement('div');d.textContent=t;$('#feed').append(d);setTimeout(()=>d.remove(),4000)}
function handle(d){const p=players[d.id];switch(d.t){
 case 'join':addPlayer(d.p);addChat('','▶ '+d.p.nick+' 님이 입장했습니다.',1);break;
 case 'bye':if(p){addChat('','◀ '+p.nick+' 님이 퇴장했습니다.',1);scene.remove(p.mesh);delete players[d.id];sb()}break;
 case 's':d.p.forEach(([id,x,y,z,r,h])=>{if(id===myId){if(!dead)hp=h;return}const q=players[id];if(!q)return;q.tp.set(x,y,z);q.tr=r;if(!q.seen){q.mesh.position.copy(q.tp);q.seen=1}});if(d.v)d.v.forEach(([id,x,z,r,sp,st,fl])=>{const q=VEH[id];if(!q||q===drv)return;q.tx=x;q.tz=z;q.tyaw=r;q.sp=sp;q.st=st;q.fl=fl});break;
 case 'pa':if(p)p.pr[d.h?1:0]=0;break;
 case 'ka':if(p)p.kk=0;break;
 case 'hit':if(d.id===myId){hp=d.hp;shake=1;hitFlash();kv.x+=d.kx;kv.z+=d.kz}else if(p)p.ht=.35;break;
 case 'ko':{const v=players[d.id],k=players[d.by];if(k){k.score=d.sc;if(d.by===myId){stats.ko++;store.set('bm_stats',stats)}}
  if(d.id===myId){dead=true;hp=0;stats.d++;store.set('bm_stats',stats);$('#ko').style.display='flex'}else if(v)v.dead=true;feed((k?k.nick:'?')+' ▸ '+(v?v.nick:'?'));sb();break}
 case 'resp':if(d.id===myId)respawn();else if(p)p.dead=false;break;
 case 'vote':voteOpen(d);break;
 case 'ven':{const v=VEH[d.v];if(v)v.d=d.id;if(d.id===myId){if(v&&pendV===d.v)enterCar(v)}else if(p)p.inCar=d.v;break}
 case 'venx':if(pendV===d.v){pendV=null;toast('이미 다른 플레이어가 사용 중인 차입니다.')}break;
 case 'vex':{const v=VEH[d.v];if(v){v.d=null;v.x=v.tx=d.x;v.z=v.tz=d.z;v.yaw=v.tyaw=d.r;v.sp=0;v.fl=0;v.g.position.set(v.x,0,v.z);v.g.rotation.y=v.yaw;vcol(v);if(v.rig)vVis(v,0)}
  if(d.id===myId){if(drv&&drv.id===d.v)forceExit()}else if(p){p.inCar=null;if(d.ex){p.tp.set(d.ex[0],0,d.ex[1]);p.mesh.position.copy(p.tp)}}break}
 case 'hn':{const q=p&&VEH[p.inCar],d2=q?Math.hypot(q.x-pos.x,q.z-pos.z):20;beep2(Math.max(.1,1-d2/50));break}
 case 'pong':rtt=rtt?rtt*.6+(Date.now()-d.ts)*.4:Date.now()-d.ts;lastPong=Date.now();pingDraw();break;
 case 'c':if(p)addChat(p.nick,cleanText(String(d.m).slice(0,120)));break;
 case 'ep':if(d.deny!=null){rideAt=Date.now()+d.deny;if(EL.state==='close'||EL.state==='vote'||EL.state==='dark'){EL.state='open';EL.t=.5;$('#fade').style.opacity=0;voteClose();toast('엘리베이터가 아직 작동하지 않습니다.')}break}
  if(d.cd)rideAt=Date.now()+d.cd;
  if(d.rider){pendingEp=d.ep;pendingMap=d.map;voteClose();if(EL.state==='close'||EL.state==='vote'){EL.state='dark';EL.t=0;EL.dp=0;$('#fade').style.opacity=1}}
  else{voteClose();if(EL.state!=='idle'){pendingEp=Math.max(pendingEp,d.ep);pendingMap=d.map}else blink(d.ep,d.map)}break}}
/* 새 에피소드: 가장 최신 에피소드를 모두가 따라감 */
function blink(ep,map){if(drv)forceExit();EP=ep;$('#fade').style.opacity=1;setTimeout(()=>{buildDyn(ep,map||curMap);spawn();$('#epn').textContent='EPISODE '+ep;$('#epi small').textContent=MAPDEF[curMap].name;$('#epi').classList.add('on');$('#fade').style.opacity=0;setTimeout(()=>$('#epi').classList.remove('on'),2200)},700)}
let AC;function ding(f,d){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.setValueAtTime(.07,AC.currentTime);g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+d)}catch{}}
function stepElev(dt){const inside=pos.x<-42.8&&Math.abs(pos.z)<1.5;
 if(EL.state==='idle'){if(!inside)EL.armed=true;if(inside&&EL.armed&&playing&&!dead){if(!TUT&&Date.now()<rideAt){if(Date.now()>(EL.msgAt||0)){EL.msgAt=Date.now()+4000;const sc=Math.ceil((rideAt-Date.now())/1000);toast('엘리베이터가 아직 작동하지 않습니다. '+Math.floor(sc/60)+':'+String(sc%60).padStart(2,'0')+' 후에 이용할 수 있어요.')}}else{if(!TUT)rideAt=Date.now()+180000;EL.state='close';pendingEp=0;pendingMap=null;send({t:'ride',ep:EP});ding(880,.6)}}}
 else if(EL.state==='close'){EL.dp=Math.max(0,EL.dp-dt/.9);if(EL.dp===0){EL.state='vote';EL.t=0;voteDraw()}}
 else if(EL.state==='vote'){EL.t+=dt;if(EL.t>30){EL.state='open';EL.t=.5;voteClose()}}
 else if(EL.state==='dark'){EL.t+=dt;if(EL.t>2.4)episodeStart()}
 else if(EL.state==='open'){EL.t+=dt;if(EL.t>.9)EL.dp=Math.min(1,EL.dp+dt/.9);if(EL.t>3.6)$('#epi').classList.remove('on');if(EL.t>4.2){EL.state='idle';EL.armed=false}}
 dL.position.z=-(.875+1.75*EL.dp);dR.position.z=.875+1.75*EL.dp;doorCol.h=EL.dp<.6?5:0}
function episodeStart(){EP=Math.max(pendingEp,EP+1);const mp=pendingMap||curMap;pendingMap=null;buildDyn(EP,mp);$('#epi small').textContent=MAPDEF[mp].name;EL.state='open';EL.t=0;hp=100;sta=STA_MAX;exh=false;pos.set(-44.2,0,0);yaw=-P/2;pitch=0;vy=0;kv.set(0,0,0);$('#epn').textContent='EPISODE '+EP;$('#epi').classList.add('on');$('#fade').style.opacity=0;ding(1175,.9);tutEv('elev')}
/* ---------- 공격: 펀치(좌/우클릭) · 킥(R) ---------- */
function useSta(n){if(sta<n){staFlash();return false}sta-=n;stT=.9;if(sta<=0){sta=0;exh=true}return true}
function swing(h){const u=fp[h].userData;if(cdH[h]>0||drv||dead||!locked||chatOpen||EL.state!=='idle'||(u.t>=0&&u.t<.7)||!useSta(6))return;u.t=0;u.v=Math.random()-.5;cdH[h]=.24;send({t:'p',h,r:yaw});tutEv(h?'pr':'pl')}
function kick(){if(cdK>0||drv||dead||!locked||chatOpen||EL.state!=='idle'||kt>=0||!useSta(20))return;kt=0;cdK=.8;send({t:'k',r:yaw});tutEv('kick')}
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
 if(V&&playing&&/^Digit[1-4]$/.test(e.code)){castVote(+e.code[5]-1);return}
 if(playing&&!e.repeat&&locked){if(e.code==='KeyF'){e.preventDefault();drv?exitCar():tryEnter();return}if(drv){if(e.code==='KeyH'){honk();return}if(e.code==='KeyL'){lampOn=!lampOn;return}if(e.code==='KeyC'){camMode^=1;return}}}
 if(e.code==='KeyR'&&playing&&!e.repeat){kick();return}keys[e.code]=1});
addEventListener('keyup',e=>{keys[e.code]=0;if(e.code==='Tab')$('#sb').classList.remove('on')});addEventListener('blur',()=>$('#sb').classList.remove('on'));
addEventListener('mousemove',e=>{if(!locked)return;lx=Math.max(-120,Math.min(120,lx+e.movementX));ly=Math.max(-120,Math.min(120,ly+e.movementY));if(drv)lookYaw=Math.max(-1.8,Math.min(1.8,lookYaw-e.movementX*.0022*cfg.sens));else yaw-=e.movementX*.0022*cfg.sens;pitch=Math.max(-1.4,Math.min(1.4,pitch-e.movementY*.0022*cfg.sens));tutEv('look',Math.abs(e.movementX)+Math.abs(e.movementY))});
addEventListener('mousedown',e=>{if(e.button===0)swing(0);else if(e.button===2)swing(1)});addEventListener('contextmenu',e=>{if(playing)e.preventDefault()});
/* ---------- 시작 / 종료 ---------- */
function startGame(){hp=100;sta=STA_MAX;exh=false;dead=false;setHands(me.color);stats.plays++;store.set('bm_stats',stats);$('#hp').style.width='100%';spawn();sb();
 firstPause=true;playing=true;showPause();applyCfg();clog.textContent='';
 EL.state='idle';EL.dp=1;EL.armed=true;last=performance.now();$('#tut').style.display=TUT?'block':'none';if(TUT)tutStart();requestAnimationFrame(loop)}
function leave(){const t=TUT,w=ws;ws=null;try{w&&w.close()}catch{}playing=false;document.exitPointerLock&&document.exitPointerLock();location.href=t?'/':'/room'}
/* ---------- 메인 루프 ---------- */
function loop(now){if(!playing)return;requestAnimationFrame(loop);if(cfg.fps&&now-last<1000/cfg.fps-3)return;const dt=Math.min((now-last)/1000,.05);last=now;fc++;if(now-ft>500){if(cfg.showfps)$('#fpsv').textContent=Math.round(fc*1000/(now-ft))+' FPS';fc=0;ft=now}
 const W=Math.ceil(innerWidth/PX),H=Math.ceil(innerHeight/PX);if(W!==rw||H!==rh){rw=W;rh=H;R.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();fpCam.aspect=W/H;fpCam.updateProjectionMatrix()}
 let mv=0;runN=0;if(!drv){
 if(locked&&!dead&&!chatOpen&&EL.state==='idle'){const f=(keys.KeyW?1:0)-(keys.KeyS?1:0),r=(keys.KeyD?1:0)-(keys.KeyA?1:0),l=Math.hypot(f,r)||1;
  runN=(keys.ControlLeft||keys.ControlRight||keys.ShiftLeft||keys.ShiftRight)&&f>0&&!exh&&sta>0?1:0;const SPD=6.5*(1+.6*runN);
  pos.x+=((-Math.sin(yaw))*f+Math.cos(yaw)*r)/l*SPD*dt;pos.z+=((-Math.cos(yaw))*f-Math.sin(yaw)*r)/l*SPD*dt;
  if(keys.Space&&grounded&&useSta(7)){vy=9;tutEv('jump')}if(f||r){mv=grounded?1:0;tutEv('move',dt)}if(runN)tutEv('run',dt)}
 if(runN){sta-=10*dt;stT=.7;if(sta<=0){sta=0;exh=true}}else{stT-=dt;if(stT<=0){sta=Math.min(STA_MAX,sta+(exh?16:26)*dt);if(exh&&sta>=30)exh=false}}
 if(sta<STA_MAX*.4)tutEv('sta');if(TUT)tutTick(now);
 stepElev(dt);pos.x+=kv.x*dt;pos.z+=kv.z*dt;kv.multiplyScalar(Math.pow(.02,dt));
 cols.forEach(b=>{if(pos.y>=b.h-.5)return;const dx=pos.x-b.x,dz=pos.z-b.z,px=b.hw+.4-Math.abs(dx),pz=b.hd+.4-Math.abs(dz);if(px>0&&pz>0){if(px<pz)pos.x+=Math.sign(dx)*px;else pos.z+=Math.sign(dz)*pz}});
 let gy=0;cols.forEach(b=>{if(pos.y>=b.h-.5&&Math.abs(pos.x-b.x)<b.hw+.3&&Math.abs(pos.z-b.z)<b.hd+.3&&b.h>gy)gy=b.h});
 vy-=22*dt;pos.y+=vy*dt;if(pos.y<=gy){pos.y=gy;vy=0}grounded=pos.y<=gy+.02;if(grounded&&pos.y>1.3)tutEv('climb',dt);
 pos.x=Math.max(Math.abs(pos.z)<1.7?-45.7:-40,Math.min(40,pos.x));pos.z=Math.max(-40,Math.min(40,pos.z));}else driveStep(dt);
 cdH[0]-=dt;cdH[1]-=dt;cdK-=dt;stepHands(dt,mv);shake*=Math.pow(.001,dt);const sh=shake*(Math.random()-.5)*(cfg.shk?1:0);fpScene.visible=!dead;fp.forEach(o=>o.visible=!drv);cockpit.visible=!!drv&&camMode===0;wheelIn.rotation.z=-(drv?drv.st:0)*2.4;if(drv)drv.g.visible=camMode!==0;
 if(drv){const v=drv,s=Math.sin(v.yaw),c=Math.cos(v.yaw);if(camMode===0){cam.position.set(v.x-.4*c+.2*s+sh*.3,1.2,v.z+.4*s+.2*c);cam.rotation.set(pitch+sh*.1,v.yaw+lookYaw,sh*.2,'YXZ')}else{cam.position.set(v.x+s*6.5+sh*.3,2.8,v.z+c*6.5);cam.rotation.set(-.2+pitch*.4+sh*.1,v.yaw+lookYaw,sh*.2,'YXZ')}cam.fov=cfg.fov+Math.abs(v.sp)*.45;
  if(lampOn){hl.intensity=1.3;hl.position.set(v.x-Math.sin(v.yaw)*2,1,v.z-Math.cos(v.yaw)*2);hl.target.position.set(v.x-Math.sin(v.yaw)*20,0,v.z-Math.cos(v.yaw)*20)}else hl.intensity=0}
 else{cam.position.set(pos.x+sh*.3,pos.y+1.7+Math.abs(Math.sin(wt))*.03*mvS,pos.z);cam.rotation.set(pitch+sh*.1,yaw,roll+sh*.2,'YXZ');cam.fov=cfg.fov+pulse*4+runS*7}cam.updateProjectionMatrix();
 Object.entries(players).forEach(([id,p])=>{if(id===myId||!p.mesh)return;if(p.inCar){p.mesh.visible=false;return}p.mesh.visible=true;const m=p.mesh,ox=m.position.x,oy=m.position.y,oz=m.position.z,dd=Math.max(dt,.001);m.position.lerp(p.tp,Math.min(1,dt*15));
  p.sp+=(Math.min(Math.hypot(m.position.x-ox,m.position.z-oz)/dd,14)-p.sp)*Math.min(1,dt*8);p.vy+=(Math.max(-15,Math.min(15,(m.position.y-oy)/dd))-p.vy)*Math.min(1,dt*10);m.rotation.y=p.tr+P;animAv(p,dt)});
 for(const v of VEH){if(v===drv)continue;if(v.d){const k=Math.min(1,dt*12);v.x+=(v.tx-v.x)*k;v.z+=(v.tz-v.z)*k;let dy=v.tyaw-v.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));v.yaw+=dy*k;v.g.position.set(v.x,0,v.z);v.g.rotation.y=v.yaw;vcol(v);vVis(v,dt)}}
 if(!drv&&!dead&&!chatOpen){const t=nearVeh()?'F  탑승':'';if(t!==promptT){promptT=t;$('#prompt').textContent=t}}else if(promptT&&!drv){promptT='';$('#prompt').textContent=''}
 if(drv&&now-lastDash>33){lastDash=now;dashDraw()}
 if(now-lastSend>66){lastSend=now;if(drv)send({t:'vs',x:+drv.x.toFixed(2),z:+drv.z.toFixed(2),r:+drv.yaw.toFixed(3),sp:+drv.sp.toFixed(2),st:+drv.st.toFixed(2),fl:drv.fl});else send({t:'s',p:[+pos.x.toFixed(2),+pos.y.toFixed(2),+pos.z.toFixed(2)],r:+yaw.toFixed(3)})}
 $('#hp').style.width=Math.max(0,hp)+'%';$('#st').style.width=(sta/STA_MAX*100)+'%';$('#stw').classList.toggle('ex',exh);
 if(Math.random()<.06){const on=Math.random()<.5;flickM.color.setHex(on?moodC:0x1a1a1a);flickL.intensity=on?.55:.05}
 R.autoClear=false;R.clear();R.render(scene,cam);R.clearDepth();R.render(fpScene,fpCam)}
/* ---------- 운전 ---------- */
let drv=null,camMode=0,lookYaw=0,lampOn=false,pendV=null,honkT=0,promptT='',lastDash=0,eng=null;
const cockpit=new THREE.Group(),wheelIn=new THREE.Group();cockpit.visible=false;fpScene.add(cockpit);
{const dk=new THREE.MeshPhongMaterial({color:0x14181b,flatShading:true,shininess:30}),bx=(w,h,d,x,y,z,rx,rz)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),dk);m.position.set(x,y,z);m.rotation.set(rx||0,0,rz||0);cockpit.add(m);return m};
 bx(2.4,.34,.55,0,-.62,-.72,.18);bx(2.6,.12,.7,0,.62,-.5);[-1,1].forEach(s=>bx(.07,.9,.08,s*.95,.2,-.62,-.25,s*.18));
 const wh=new THREE.Group();wh.position.set(0,-.3,-.62);wh.rotation.x=-.95;cockpit.add(wh);wh.add(wheelIn);
 wheelIn.add(new THREE.Mesh(new THREE.TorusGeometry(.17,.024,8,20),dk));wheelIn.add(new THREE.Mesh(new THREE.BoxGeometry(.32,.02,.02),dk));
 [-.16,.16].forEach(x=>{const h=new THREE.Mesh(new THREE.SphereGeometry(.036,7,5),SKIN);h.position.set(x,0,.01);wheelIn.add(h)})}
const hl=new THREE.SpotLight(0xfff2d0,0,32,.55,.5,1);scene.add(hl,hl.target);
function beep2(vol){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();[349,440].forEach(f=>{const o=AC.createOscillator(),g=AC.createGain();o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.05*vol,AC.currentTime);g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+.4);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+.4)})}catch{}}
function honk(){if(!drv||Date.now()<honkT)return;honkT=Date.now()+450;beep2(1);send({t:'horn'})}
function engStart(){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.type='sawtooth';o.frequency.value=50;g.gain.value=.02;o.connect(g);g.connect(AC.destination);o.start();eng={o,g}}catch{}}
function engStop(){if(eng){try{eng.o.stop()}catch{}eng=null}}
const nearVeh=()=>{if(pos.y>.5)return null;let b=null,bd=3.4;for(const v of VEH){if(v.d)continue;const d=Math.hypot(pos.x-v.x,pos.z-v.z);if(d<bd){bd=d;b=v}}return b};
function tryEnter(){if(drv||dead||EL.state!=='idle'||chatOpen)return;const v=nearVeh();if(!v)return;if(TUT)return enterCar(v);pendV=v.id;send({t:'enter',v:v.id})}
function enterCar(v){drv=v;v.d=myId;v.sp=0;v.st=0;pendV=null;ensureRig(v);camMode=0;lookYaw=0;pitch=0;$('#dash').style.display='block';$('#prompt').textContent='';promptT='';engStart();tutEv('enter')}
const blockedAt=(x,z)=>Math.abs(x)>39.5||Math.abs(z)>39.5||cols.some(b=>b.h>0&&Math.abs(x-b.x)<b.hw+.4&&Math.abs(z-b.z)<b.hd+.4);
function leaveCar(){const v=drv;if(!v)return;v.d=null;v.sp=0;v.fl=0;v.g.visible=true;vVis(v,0);drv=null;hl.intensity=0;engStop();$('#dash').style.display='none'}
function exitCar(){const v=drv;if(!v||Math.abs(v.sp)>6)return;const sx=Math.cos(v.yaw),sz=-Math.sin(v.yaw);let ok=null;
 for(const k of [-2.4,2.4,-3.5,3.5]){const x=v.x+sx*k,z=v.z+sz*k;if(!blockedAt(x,z)){ok=[x,z];break}}if(!ok)return toast('내릴 공간이 없습니다.');
 pos.set(ok[0],0,ok[1]);yaw=v.yaw;pitch=0;vy=0;kv.set(0,0,0);leaveCar();send({t:'exit',x:ok[0],z:ok[1]});tutEv('exit')}
const forceExit=()=>{if(drv){leaveCar()}};
function driveStep(dt){const v=drv,ok=locked&&!dead&&!chatOpen,W=ok&&keys.KeyW,S=ok&&keys.KeyS,A=ok&&keys.KeyA,D=ok&&keys.KeyD,HB=ok&&keys.Space,bro=v.hp<=0;let brk=0;
 if(W&&!bro){if(v.sp<-.5)brk=1;else v.sp+=9*(1-Math.max(0,v.sp)/28)*dt}
 if(S){if(v.sp>.5)brk=1;else if(!bro)v.sp-=5*(1-Math.max(0,-v.sp)/8)*dt}
 if(brk)v.sp-=Math.sign(v.sp)*17*dt;
 if(HB){brk=1;const d=Math.sign(v.sp)*24*dt;v.sp=Math.abs(v.sp)<Math.abs(d)?0:v.sp-d}
 if(!W&&!S)v.sp*=Math.pow(.5,dt);v.sp=Math.max(-8,Math.min(28,v.sp));
 v.fl=(lampOn?1:0)|(brk?2:0);
 const tg=(A?1:0)-(D?1:0);v.st+=(tg-v.st)*Math.min(1,dt*(tg?6:9));
 v.yaw+=v.sp/2.7*Math.tan(v.st*.62/(1+Math.abs(v.sp)/9))*dt*((HB&&Math.abs(v.sp)>6)?1.7:1);
 const fx=-Math.sin(v.yaw),fz=-Math.cos(v.yaw);let nx=v.x+fx*v.sp*dt,nz=v.z+fz*v.sp*dt,hit=0;
 for(let it=0;it<2;it++)for(const o of [1.3,0,-1.3]){const cx=nx+fx*o,cz=nz+fz*o;for(const b of cols){if(b.h<.8||b.v===v)continue;
  const qx=Math.max(b.x-b.hw,Math.min(cx,b.x+b.hw)),qz=Math.max(b.z-b.hd,Math.min(cz,b.z+b.hd)),dx=cx-qx,dz=cz-qz,d=Math.hypot(dx,dz);
  if(d>0&&d<1){const pu=1-d;nx+=dx/d*pu;nz+=dz/d*pu;hit=Math.max(hit,Math.abs(v.sp))}
  else if(d===0){const ax=b.hw-Math.abs(cx-b.x),az=b.hd-Math.abs(cz-b.z);if(ax<az)nx+=Math.sign(cx-b.x||1)*(ax+1);else nz+=Math.sign(cz-b.z||1)*(az+1);hit=Math.max(hit,Math.abs(v.sp))}}}
 nx=Math.max(-38.6,Math.min(38.6,nx));nz=Math.max(-38.6,Math.min(38.6,nz));
 if(hit>0){if(hit>4){shake=Math.min(1,hit/14);v.hp=Math.max(0,v.hp-Math.round(hit*1.1));if(hit>7)ding(110,.25)}v.sp*=hit>4?.3:.8}
 v.x=nx;v.z=nz;v.g.position.set(nx,0,nz);v.g.rotation.y=v.yaw;vcol(v);vVis(v,dt);pos.set(nx,0,nz);yaw=v.yaw;vy=0;grounded=true;lookYaw*=Math.pow(.35,dt);
 const kmh=Math.abs(v.sp)*3.6,gr=kmh<22?1:kmh<45?2:kmh<68?3:kmh<88?4:5,gs=[0,0,22,45,68,88][gr],ge=[0,22,45,68,88,105][gr];
 v.gear=bro?'X':v.sp<-.3?'R':(Math.abs(v.sp)<.3&&!W&&!S)?'N':'D'+gr;v.rpm=bro?0:Math.min(7800,1000+(kmh-gs)/(ge-gs)*4000+(W?600:0));
 if(eng){eng.o.frequency.value=40+v.rpm*.022;eng.g.gain.value=W?.03:.015}
 if(Math.abs(v.sp)>8)tutEv('drive',dt)}
/* 계기판 */
function gauge(x,cx,cy,r,val,max,step,unit,red,fmt){const a0=.75*P,a1=2.25*P,ang=q=>a0+(a1-a0)*Math.min(1,q/max);
 x.fillStyle='#000c';x.beginPath();x.arc(cx,cy,r+8,0,7);x.fill();x.lineWidth=3;x.strokeStyle='#fff5';x.beginPath();x.arc(cx,cy,r,a0,a1);x.stroke();
 if(red){x.strokeStyle='#ff3b30';x.beginPath();x.arc(cx,cy,r,ang(red),a1);x.stroke()}
 x.fillStyle='#fff';x.font='8px "Press Start 2P",monospace';x.textAlign='center';x.textBaseline='middle';
 for(let q=0;q<=max;q+=step){const a=ang(q),c=Math.cos(a),s=Math.sin(a);x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.moveTo(cx+c*(r-9),cy+s*(r-9));x.lineTo(cx+c*r,cy+s*r);x.stroke();x.fillText(fmt?fmt(q):q,cx+c*(r-22),cy+s*(r-22))}
 const a=ang(val);x.strokeStyle='#ff3b30';x.lineWidth=3;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+Math.cos(a)*(r-12),cy+Math.sin(a)*(r-12));x.stroke();x.fillStyle='#ddd';x.beginPath();x.arc(cx,cy,6,0,7);x.fill();x.fillStyle='#9fb6bd';x.fillText(unit,cx,cy+r*.58)}
function dashDraw(){const v=drv,c=$('#dc'),x=c.getContext('2d');x.clearRect(0,0,560,200);const kmh=Math.abs(v.sp)*3.6;
 gauge(x,105,100,82,kmh,120,20,'km/h',null);gauge(x,455,100,82,v.rpm/1000,8,1,'x1000rpm',6.5);
 x.textAlign='center';x.textBaseline='middle';x.fillStyle='#000c';x.fillRect(205,22,150,150);x.fillStyle='#fff';x.font='28px "Press Start 2P",monospace';x.fillText(String(Math.round(kmh)).padStart(3,' '),280,62);
 x.font='9px "Press Start 2P",monospace';x.fillStyle='#9fb6bd';x.fillText('km/h',280,92);x.font='22px "Press Start 2P",monospace';x.fillStyle=v.gear==='X'?'#ff3b30':'#7fe3cf';x.fillText(v.gear,280,122);
 x.font='8px "Press Start 2P",monospace';[['LIGHT',v.fl&1,'#f5c518'],['BRAKE',v.fl&2,'#ff3b30'],['ENGINE',v.hp<30,'#ff8a1f']].forEach(([t,on,col],i)=>{x.fillStyle=on?col:'#444';x.fillText(t,235+i*45+(i?10:0),146)});
 x.fillStyle='#333';x.fillRect(215,158,130,9);x.fillStyle=v.hp<30?'#ff3b30':'#2fd16b';x.fillRect(215,158,130*v.hp/100,9);x.fillStyle='#fff';x.fillText('CAR HP',280,181)}
/* ---------- 맵 투표 ---------- */
let V=null,vTimer=0,pendingMap=null;
function startVoteTimer(){clearInterval(vTimer);vTimer=setInterval(voteTick,250)}
function voteOpen(d){const mine=V?V.mine:-1;V={end:Date.now()+d.end,counts:d.counts,mine};startVoteTimer();voteDraw()}
function voteClose(){V=null;clearInterval(vTimer);vTimer=0;$('#vote').hidden=true}
function voteTick(){if(!V)return;const left=Math.max(0,Math.ceil((V.end-Date.now())/1000));$('#vh').textContent=(EL.state==='close'||EL.state==='vote'?'🛗 다음 맵 투표':'🗳 맵 투표')+' · '+left+'초'}
function voteDraw(){if(!V)return;const rider=EL.state==='close'||EL.state==='vote',box=$('#vote');box.hidden=false;box.className=rider?'rider':'side';voteTick();
 const tot=V.counts.reduce((a,b)=>a+b,0)||1,c=$('#vc');c.textContent='';
 MAP_IDS.forEach((id,i)=>{const D=MAPDEF[id],d=document.createElement('div'),b=document.createElement('b');d.className='vcard'+(V.mine===i?' mine':'');b.textContent='['+(i+1)+'] '+D.name+(rider?'':'  '+V.counts[i]+'표');d.append(b);
  if(rider){const s=document.createElement('small'),n=document.createElement('div'),bar=document.createElement('div'),f=document.createElement('i');s.textContent=D.desc;n.textContent=V.counts[i]+'표'+(V.mine===i?' · 내 선택':'');bar.className='vbar';f.style.width=(V.counts[i]/tot*100)+'%';bar.append(f);d.append(s,n,bar)}
  d.onclick=()=>castVote(i);c.append(d)})}
function castVote(i){if(!V)return;V.mine=i;send({t:'vote',m:i});voteDraw()}
/* ---------- 설정 / 메뉴 ---------- */
const save=()=>{store.set('bm_cfg',cfg);applyCfg()};
function applyCfg(){PX=cfg.px;rw=0;cam.far=cfg.view+60;cam.updateProjectionMatrix();shM.visible=shW.visible=poolM.visible=!!cfg.fx;$('#hud').classList.toggle('novg',!cfg.fx);
 applyMap();$('#fpsv').style.display=cfg.showfps?'':'none'}
const TABS=['일반','그래픽','성능','고급'],IMP=[['없음','#9be7a8'],['낮음','#9be7a8'],['중간','#f5c518'],['높음','#ff9f43']],ACT={};
const OPTS=[
 {tab:0,k:'sens',t:'마우스 감도',r:[.2,3,.1],d:'마우스 시점 이동 속도입니다.',i:0},
 {tab:0,k:'shk',t:'화면 흔들림',c:1,d:'피격·펀치·킥 때 화면이 흔들립니다. 멀미가 나면 끄세요.',i:0},
 {tab:0,k:'showfps',t:'FPS 표시',c:1,d:'우측 상단에 FPS를 표시합니다. (핑은 항상 표시됩니다)',i:0},
 {tab:1,k:'fov',t:'시야각 (FOV)',r:[60,110,1],d:'시야각입니다. 넓을수록 주변이 더 보이지만 화면 가장자리가 왜곡됩니다.',i:1},
 {tab:1,k:'fx',t:'그림자 · 빛 웅덩이 · 비네팅',c:1,d:'차량/기둥 그림자, 바닥의 빛 웅덩이, 화면 가장자리 어둡게 하기를 켭니다.',i:2},
 {tab:2,k:'px',t:'렌더 해상도',r:[1,6,1],d:'1은 원본 해상도이고, 숫자가 클수록 픽셀이 커지는 대신 가벼워집니다.',i:3},
 {tab:2,k:'view',t:'시야 거리 (m)',r:[20,90,1],d:'멀리 있는 물체를 그리는 거리입니다. 줄이면 안개가 가까워지고 가벼워집니다.',i:3},
 {tab:2,k:'fps',t:'FPS 제한',s:[[0,'무제한'],[30,'30'],[60,'60'],[120,'120']],d:'프레임 상한입니다. 낮추면 발열과 전력 소모가 줄어듭니다.',i:2},
 {tab:2,k:'lights',t:'동적 조명',c:1,d:'천장 조명을 실제 광원으로 계산합니다. 끄면 훨씬 가벼워집니다.',i:3},
 {tab:2,k:'aa',t:'안티앨리어싱 (재접속 후 적용)',c:1,d:'가장자리를 부드럽게 합니다. 다음 접속부터 적용됩니다.',i:2},
 {tab:3,act:'full',t:'전체화면 + 키 잠금',d:'전체화면으로 전환하고 Ctrl+W 같은 브라우저 단축키를 막습니다. (크롬/엣지)'},
 {tab:3,act:'cache',t:'캐시 삭제',d:'저장된 게임 파일 캐시를 지웁니다. 새로고침하면 다시 내려받습니다.'},
 {tab:3,act:'reset',t:'프로필·설정 초기화',d:'닉네임, 색상, 설정, 전적, 저장된 방 토큰을 모두 지웁니다.'}];
const KEYS=OPTS.filter(o=>o.k).map(o=>o.k),pick=()=>{const d={};KEYS.forEach(k=>d[k]=cfg[k]);return d},pending=()=>KEYS.some(k=>draft[k]!==cfg[k]);
let draft=pick(),tabI=0;
function sDesc(o){const b=$('#sdesc');b.textContent='';const p=document.createElement('div');p.textContent=o.d;b.append(p);if(o.k){const q=document.createElement('div');q.style.marginTop='10px';q.append('성능 영향: ');const s=document.createElement('b');s.textContent=IMP[o.i][0];s.style.color=IMP[o.i][1];q.append(s);b.append(q)}}
function sBtns(){const p=pending();$('#sapply').disabled=!p;$('#sundo').disabled=!p}
function sRender(){const tb=$('#stabs');tb.textContent='';TABS.forEach((n,i)=>{const b=document.createElement('button');b.className='stab'+(i===tabI?' on':'');b.textContent=n;b.onclick=()=>{tabI=i;sRender()};tb.append(b)});
 const l=$('#slist');l.textContent='';OPTS.filter(o=>o.tab===tabI).forEach(o=>{const row=document.createElement('div');row.className='srow';const lb=document.createElement('span');lb.textContent=o.t;row.append(lb);
  if(o.act){const b=document.createElement('button');b.className='s';b.textContent='실행';b.onclick=()=>ACT[o.act]();row.append(b)}
  else if(o.c){const c=document.createElement('input');c.type='checkbox';c.checked=!!draft[o.k];c.onchange=()=>{draft[o.k]=c.checked;sBtns()};row.append(c)}
  else if(o.s){const s=document.createElement('select');o.s.forEach(([v,n])=>s.add(new Option(n,v)));s.value=draft[o.k];s.onchange=()=>{draft[o.k]=+s.value;sBtns()};row.append(s)}
  else{const w=document.createElement('span');w.className='srng';const r=document.createElement('input');r.type='range';r.min=o.r[0];r.max=o.r[1];r.step=o.r[2];r.value=draft[o.k];const v=document.createElement('output');v.textContent=r.value;r.oninput=()=>{draft[o.k]=+r.value;v.textContent=r.value;sBtns()};w.append(r,v);row.append(w)}
  row.onmouseenter=row.onfocusin=()=>sDesc(o);l.append(row)});sDesc(OPTS.find(o=>o.tab===tabI));sBtns()}
const closeSet=()=>{$('#pset').hidden=true;$('#pmain').hidden=false;$('#ov').classList.remove('set')};
$('#sapply').onclick=()=>{const aa=cfg.aa;Object.assign(cfg,draft);save();if(aa!==cfg.aa)toast('안티앨리어싱은 다음 접속부터 적용됩니다.');sBtns()};
$('#sundo').onclick=()=>{draft=pick();sRender()};$('#sdone').onclick=()=>{if(pending())$('#sapply').onclick();closeSet()};
/* ---------- 핑 ---------- */
let rtt=0,lastPong=0;
function pingDraw(){const pd=$('#pd'),pm=$('#pm');if(TUT){$('#png').hidden=true;return}const bad=lastPong&&Date.now()-lastPong>7000;
 pd.style.color=bad||rtt>=160?'#ff4d4d':rtt>=80?'#f5c518':'#2fd16b';pm.textContent=bad?'연결 불안정':rtt?Math.round(rtt)+' ms':'-- ms'}
setInterval(()=>{if(TUT||!playing)return;if(ws&&ws.readyState===1)ws.send(JSON.stringify({t:'ping',ts:Date.now()}));pingDraw()},2000);
const lockIt=()=>cv.requestPointerLock();
$('#ov').onclick=e=>{if(e.target.id==='ov')lockIt()};$('#resume').onclick=lockIt;$('#leave').onclick=leave;
$('#bshare').onclick=()=>ROOM&&copyText(joinLink(ROOM.id));$('#binv').onclick=()=>ROOM&&inviteDlg(ROOM.id,ROOM.name);
$('#bset').onclick=()=>{draft=pick();tabI=0;sRender();$('#pmain').hidden=true;$('#pset').hidden=false;$('#ov').classList.add('set')};
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===cv;if(!playing)return;if(locked){firstPause=false;$('#ov').style.display='none'}else if(!chatOpen)showPause()});
document.addEventListener('pointerlockerror',()=>{if(playing&&!chatOpen)showPause()});
function showPause(){$('#pmain').hidden=false;$('#pset').hidden=true;$('#ov').classList.remove('set');$('#ptitle').textContent=firstPause?'READY':'PAUSED';$('#resume').textContent=firstPause?'▶ 시작하기':'▶ 계속하기';$('#leave').textContent=TUT?'튜토리얼 종료':'방 나가기';$('#bshare').hidden=TUT;$('#binv').hidden=TUT||!(ROOM&&ROOM.invite&&owns()[ROOM.id]);$('#info').textContent=$('#rn').textContent+' · '+Object.keys(players).length+'명 · EPISODE '+EP;$('#ov').style.display='flex';tutEv('esc')}
ACT.cache=async()=>{try{(await caches.keys()).forEach(k=>caches.delete(k));(await navigator.serviceWorker.getRegistrations()).forEach(x=>x.unregister())}catch{}try{localStorage.removeItem('bm_rooms')}catch{}toast('캐시를 삭제했습니다. 새로고침하면 다시 받아옵니다.')};
ACT.reset=async()=>{if(!await ask({title:'초기화',msg:'프로필·설정·통계를 모두 초기화할까요?',ok:'초기화'}))return;['bm','bm_cfg','bm_stats','bm_rooms','bm_tk','bm_own','bm_hist'].forEach(k=>{try{localStorage.removeItem(k)}catch{}document.cookie=k+'=;max-age=0;path=/'});location.reload()};
ACT.full=()=>{const el=document.documentElement;(el.requestFullscreen?el.requestFullscreen():Promise.reject()).then(()=>navigator.keyboard?navigator.keyboard.lock(['KeyW','KeyA','KeyS','KeyD','KeyT','ControlLeft','ControlRight']).then(()=>toast('전체화면 + 키 잠금 적용 (Ctrl+W 방지)')):toast('전체화면 적용 (키 잠금은 크롬/엣지 지원)')).catch(()=>toast('이 브라우저에서는 지원되지 않습니다.'))};
addEventListener('beforeunload',e=>{if(playing&&!TUT){e.preventDefault();e.returnValue=''}});
/* ---------- 채팅 (T) ---------- */
const clog=$('#clog'),cin=$('#cin');
function addChat(n,m,sys){const d=document.createElement('div');if(sys){d.textContent=m;d.style.color='#ffd34d'}else{const b=document.createElement('b');b.textContent='<'+n+'> ';d.append(b,document.createTextNode(m))}
 clog.append(d);while(clog.children.length>50)clog.firstChild.remove();setTimeout(()=>d.classList.add('old'),9000);clog.scrollTop=1e9}
function openChat(){chatOpen=true;Object.keys(keys).forEach(k=>keys[k]=0);document.exitPointerLock();$('#chat').classList.add('open');cin.hidden=false;cin.value='';cin.focus();tutEv('chat')}
function closeChat(relock){chatOpen=false;cin.hidden=true;cin.blur();$('#chat').classList.remove('open');if(relock&&playing)lockIt()}
cin.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();const m=cin.value.trim().slice(0,120);if(m&&Date.now()-lastChat>400){lastChat=Date.now();addChat(me.nick,cleanText(m));send({t:'c',m})}closeChat(true)}else if(e.key==='Escape'){e.preventDefault();closeChat(true)}});
/* ---------- 튜토리얼 (싱글플레이) ---------- */
const STEPS=[
 {k:'look',t:'시야 돌리기',d:'마우스를 움직여 주변을 둘러보세요.',n:500},
 {k:'at',t:'이동',d:'W A S D 키로 빨간 표시가 있는 곳까지 걸어가세요.',at:[-14,3],n:1},
 {k:'at',t:'달리기',d:'Shift 또는 Ctrl을 누른 채 W로 달려서 표시된 곳까지 가세요. 스태미나(노란 바)가 줄어듭니다.',at:[12,-3],n:1},
 {k:'jump',t:'점프',d:'Space 키로 점프해 보세요.',n:1},
 {k:'pl',t:'왼손 펀치',d:'마우스 좌클릭으로 왼손 펀치를 2번 날려 보세요.',n:2},
 {k:'pr',t:'오른손 펀치',d:'마우스 우클릭으로 오른손 펀치를 2번 날려 보세요. 주손으로 고른 쪽이 더 강합니다.',n:2},
 {k:'dh',t:'샌드백 때리기',d:'화살표가 가리키는 샌드백에 다가가 주먹을 3번 명중시키세요. 정확히 조준하지 않아도 가까우면 맞습니다.',mk:[-4.5,2.9,0],n:3},
 {k:'kick',t:'발차기',d:'R 키로 발차기! 펀치보다 강하지만 스태미나를 더 씁니다.',mk:[-4.5,2.9,0],n:1},
 {k:'sta',t:'스태미나',d:'펀치와 킥을 연타해 노란 바를 40% 아래로 줄여 보세요. 잠시 쉬면 다시 찹니다.',mk:[-4.5,2.9,0],n:1},
 {k:'climb',t:'올라타기',d:'화살표가 가리키는 드럼통 위로 점프해서 올라가 보세요. 자동차나 계단 플랫폼도 올라탈 수 있습니다.',mk:[5,2.2,4],n:.6},
 {k:'enter',t:'자동차 탑승',d:'화살표가 가리키는 자동차에 가까이 가서 F 키를 눌러 탑승하세요.',mk:[7.5,2.9,-3.5],n:1},
 {k:'drive',t:'운전',d:'W 가속 · S 브레이크/후진 · A D 조향 · Space 핸드브레이크. 계기판을 보며 시속 30km 이상으로 1초 넘게 달려 보세요. (H 경적 · L 전조등 · C 시점 전환)',n:1},
 {k:'exit',t:'차에서 내리기',d:'속도를 줄이고 F 키로 내리세요.',n:1},
 {k:'chat',t:'채팅',d:'T 키로 채팅창을 열어 보세요. Enter로 전송, Esc로 닫습니다.',n:1},
 {k:'tab',t:'플레이어 목록',d:'Tab 키를 누르고 있으면 플레이어 목록이 보입니다.',n:1},
 {k:'esc',t:'메뉴',d:'Esc 키로 메뉴를 열고 [계속하기]로 돌아오세요. 설정도 여기서 바꿀 수 있습니다.',n:1},
 {k:'elev',t:'엘리베이터',d:'바닥 화살표를 따라 서쪽 끝 엘리베이터로 들어가세요. 맵 선택창이 뜨면 1~4 키나 클릭으로 투표하세요. 가장 많은 표를 받은 맵으로 이동합니다.',mk:[-37,3,0],path:1,n:1}];
let tutI=0,tutN=0,tutTO;
const guide=new THREE.Group();guide.visible=false;scene.add(guide);
const gmat=o=>new THREE.MeshBasicMaterial(Object.assign({color:0xff3b30,depthTest:false,transparent:true,opacity:.9,side:THREE.DoubleSide},o));
const arrow=new THREE.Mesh(new THREE.ConeGeometry(.35,.9,4),gmat()),ring=new THREE.Mesh(new THREE.RingGeometry(.9,1.2,28),gmat({opacity:.75})),
 chevT=tex(64,64,x=>{x.strokeStyle='#ff3b30';x.lineWidth=10;x.lineCap='round';x.beginPath();x.moveTo(8,50);x.lineTo(32,14);x.lineTo(56,50);x.stroke()},null,true),chevs=[];
arrow.rotation.x=P;ring.rotation.x=-P/2;arrow.renderOrder=ring.renderOrder=6;guide.add(arrow,ring);
for(let i=0;i<7;i++){const c=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.6),gmat({map:chevT,color:0xffffff,opacity:1,depthWrite:false}));c.rotation.order='YXZ';c.rotation.set(-P/2,P/2,0);c.position.set(-14-i*4,.07,0);c.renderOrder=6;c.visible=false;guide.add(c);chevs.push(c)}
let gBase=2.4,gRing=false,gPath=false;
function guideSet(s){const a=s&&s.at,m=s&&s.mk;guide.visible=!!(a||m||(s&&s.path));gRing=!!a;ring.visible=!!a;arrow.visible=!!(a||m);
 if(a){arrow.position.set(a[0],2.4,a[1]);ring.position.set(a[0],.08,a[1]);gBase=2.4}else if(m){arrow.position.set(m[0],m[1],m[2]);gBase=m[1]}gPath=!!(s&&s.path);chevs.forEach(c=>c.visible=gPath)}
function tutTick(now){const s=STEPS[tutI];if(s&&s.at&&Math.hypot(pos.x-s.at[0],pos.z-s.at[1])<1.6)tutEv('at');if(!guide.visible)return;const t=now/1000;
 arrow.position.y=gBase+Math.sin(t*4)*.2;arrow.rotation.y=t*2;if(gRing){const k=1+.15*Math.sin(t*4);ring.scale.set(k,k,k)}if(gPath)chevs.forEach((c,i)=>c.material.opacity=.25+.75*Math.max(0,Math.sin(t*5-i*.8)))}
function tutBig(){const t=$('#tut');t.classList.remove('mini','done');clearTimeout(tutTO);tutTO=setTimeout(()=>t.classList.add('mini'),3800)}
function tutDraw(){if(!TUT)return;const t=$('#tut');
 if(tutI>=STEPS.length){t.classList.remove('mini');t.classList.add('done');clearTimeout(tutTO);$('#tt').textContent='튜토리얼 완료!';$('#td').textContent='Esc 메뉴의 [튜토리얼 종료]를 눌러 나가서 방을 만들거나 입장해 보세요.';$('#tp').textContent='';guideSet(null);return}
 const s=STEPS[tutI];$('#tt').textContent=(tutI+1)+'/'+STEPS.length+'  '+s.t;$('#td').textContent=s.d;$('#tp').textContent=s.n>1&&s.n<=3?'진행 '+Math.floor(tutN)+'/'+s.n:'';guideSet(s)}
function tutStart(){tutI=0;tutN=0;tutDraw();tutBig()}
function tutEv(k,n=1){if(!TUT||tutI>=STEPS.length)return;const s=STEPS[tutI];if(s.k!==k)return;tutN+=n;if(tutN>=s.n){tutI++;tutN=0;ding(660,.25);tutDraw();tutBig()}else if(s.n<=3)tutDraw()}
let tutVT=0;
function tutResolve(m){if(!V)return;clearTimeout(tutVT);pendingEp=EP+1;pendingMap=MAP_IDS[m];voteClose();if(EL.state==='close'||EL.state==='vote'){EL.state='dark';EL.t=0;EL.dp=0;$('#fade').style.opacity=1}}
function tutSend(d){if(d.t==='ride'){pendingEp=EP+1;V={end:Date.now()+15000,counts:[0,0,0,0],mine:-1};startVoteTimer();voteDraw();tutVT=setTimeout(()=>tutResolve(Math.random()*4|0),15000);return}
 if(d.t==='vote'){if(V){V.counts=[0,0,0,0];V.counts[d.m]=1;voteDraw();clearTimeout(tutVT);tutVT=setTimeout(()=>tutResolve(d.m),900)}return}const p=players.dummy;if(!p||(d.t!=='p'&&d.t!=='k'))return;
 const k=d.t==='k',fx=-Math.sin(yaw),fz=-Math.cos(yaw),dx=p.tp.x-pos.x,dz=p.tp.z-pos.z,dd=Math.hypot(dx,dz);
 if(dd>(k?3:2.6)+.35||(dd>1&&(fx*dx+fz*dz)/dd<.45))return;p.ht=.35;if(!k)tutEv('dh')}
function startTutorial(){TUT=true;myId='me';players={};players[myId]={nick:me.nick,color:me.color,hand:me.hand,score:0};addPlayer({id:'dummy',nick:'샌드백',color:'#8a8f93',hand:1});
 const d=players.dummy;d.tp.set(-4.5,0,0);d.mesh.position.copy(d.tp);d.tr=P/2;d.seen=1;EP=0;buildDyn(0,'garage');TG=dyn;car(7.5,-3.5,0xe8322b,P/2);TG=scene;$('#rn').textContent='TUTORIAL';startGame()}
boot();
