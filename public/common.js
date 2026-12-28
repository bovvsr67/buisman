/* 모바일이면 /mobile 로 */
(()=>{const ua=navigator.userAgent;if(/Android|iPhone|iPad|iPod|Mobile|Opera Mini/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1))location.replace('/mobile')})();
const $=s=>document.querySelector(s);
const PAL=["#e8322b","#ff8a1f","#f5c518","#2fbf71","#1fa8e0","#3a4bd8","#8a3fd1","#e84a9a","#222222","#f2f2f2"];
const A1=["Swift","Silent","Lucky","Grim","Bold","Sharp","Iron","Crimson","Frosty","Rapid"],A2=["Broker","Intern","Banker","Closer","Auditor","Director","Shark","Manager","Tycoon","Clerk"];
const rnd=a=>a[Math.random()*a.length|0],randNick=()=>rnd(A1)+rnd(A2)+(10+Math.random()*90|0);
let toastT;const toast=m=>{let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';document.body.append(t)}t.textContent=m;t.style.display='block';clearTimeout(toastT);toastT=setTimeout(()=>t.style.display='none',3500)};
const SRV=(window.BM_SERVER||'').replace(/\/$/,''),api=(p,m,b)=>fetch(SRV+p,{method:m||'GET',headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined}).then(r=>r.json());
const ck={set(k,v){document.cookie=k+'='+encodeURIComponent(JSON.stringify(v))+';max-age=31536000;path=/;SameSite=Lax'},get(k){const m=document.cookie.match('(?:^|; )'+k+'=([^;]*)');try{return m?JSON.parse(decodeURIComponent(m[1])):null}catch{return null}}};
const lsGet=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const store={get(k,d){return lsGet(k)||ck.get(k)||d},set(k,v){lsSet(k,v);ck.set(k,v)}};
const cfg=Object.assign({px:2,fov:75,view:50,aa:true,fx:true,lights:true,fps:0,showfps:true,sens:1,shk:true},store.get('bm_cfg',{})),stats=store.get('bm_stats',{ko:0,d:0,plays:0});
let me=store.get('bm',null),saved=!!me;me=Object.assign({nick:randNick(),color:PAL[0],hand:1},me||{});
const tks=()=>lsGet('bm_tk')||{},setTk=(id,t)=>{const m=tks();if(t)m[id]=t;else delete m[id];lsSet('bm_tk',m)};
const owns=()=>lsGet('bm_own')||{},setOwn=(id,t)=>{const m=owns();m[id]=t;lsSet('bm_own',m)};
const pushHist=(id,name)=>{const h=(lsGet('bm_hist')||[]).filter(x=>x.id!==id);h.unshift({id,name,ts:Date.now()});lsSet('bm_hist',h.slice(0,10))};
const CID=(()=>{try{let c=sessionStorage.getItem('bm_cid');if(!c){c=Math.random().toString(36).slice(2)+Date.now().toString(36);sessionStorage.setItem('bm_cid',c)}return c}catch{return''}})();
const joinLink=id=>location.origin+'/join?id='+id;
function copyText(t){return(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('링크를 복사했습니다.')).catch(()=>prompt('링크를 복사하세요',t))}
/* 공용 대화상자 (alert/prompt 대신) */
function ask(o){return new Promise(ok=>{const old=document.getElementById('dlg');if(old)old.remove();const d=document.createElement('dialog');d.id='dlg';const f=document.createElement('form');f.method='dialog';d.append(f);
 const h=document.createElement('h2');h.style.margin='0';h.textContent=o.title||'';const m=document.createElement('div');m.className='dm';m.textContent=o.msg||'';f.append(h,m);
 let inp,cb;if(o.input){inp=document.createElement('input');inp.type=o.input;inp.placeholder=o.ph||'';inp.autocomplete='off';f.append(inp)}
 if(o.save){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=true;l.append(c,' '+o.save);f.append(l);cb=c}
 const r=document.createElement('div');r.className='row';const b1=document.createElement('button');b1.className='p';b1.value='ok';b1.textContent=o.ok||'확인';r.append(b1);
 if(o.cancel!==false){const b2=document.createElement('button');b2.type='button';b2.textContent='취소';b2.onclick=()=>d.close('cancel');r.append(b2)}f.append(r);
 d.onclose=()=>{const rv=d.returnValue,v={value:inp?inp.value:'',save:cb?cb.checked:false};d.remove();ok(rv==='ok'?v:null)};document.body.append(d);d.showModal();inp&&inp.focus()})}
/* 초대장 만들기 (방장 전용) */
function inviteDlg(id,name){const ok=owns()[id];if(!ok)return toast('방장만 초대장을 만들 수 있습니다.');
 const old=document.getElementById('dlg');if(old)old.remove();const d=document.createElement('dialog');d.id='dlg';const f=document.createElement('form');f.method='dialog';d.append(f);
 f.innerHTML='<h2 style="margin:0"></h2><div class="dm">초대 코드가 사용될 수 있는 인원과 유효기간을 정하세요. 인원이 다 차면 유효기간이 남아도 코드는 무력화됩니다.</div><label>인원 <select id="iu"></select></label><label>유효기간 <select id="im"><option value="10">10분</option><option value="60" selected>1시간</option><option value="360">6시간</option><option value="1440">24시간</option><option value="10080">7일</option></select></label><div class="row"><button type="button" class="p" id="ig">초대장 생성</button><button value="x">닫기</button></div><div id="ir" class="dm"></div>';
 f.querySelector('h2').textContent='✉ '+name;const su=f.querySelector('#iu');for(let i=1;i<=8;i++)su.add(new Option(i+'명',i));su.value=3;
 const list=async()=>{const r=await api('/api/invites?room='+id+'&ok='+ok).catch(()=>[]);const box=f.querySelector('#ir');box.textContent='';if(!Array.isArray(r))return;
  r.filter(i=>!i.revoked).reverse().slice(0,6).forEach(i=>{const row=document.createElement('div');row.className='row';const st=Date.now()>i.exp?'만료':i.used>=i.uses?'소진':'유효';row.append(document.createTextNode(i.code+' · '+i.used+'/'+i.uses+'명 · ~'+new Date(i.exp).toLocaleString()+' · '+st));
   const c=document.createElement('button');c.type='button';c.className='s';c.textContent='링크 복사';c.onclick=()=>copyText(joinLink(id)+'&code='+i.code);const x=document.createElement('button');x.type='button';x.className='s';x.textContent='취소';x.onclick=async()=>{await api('/api/invites/revoke','POST',{room:id,ok,code:i.code});list()};row.append(c,x);box.append(row)})};
 f.querySelector('#ig').onclick=async()=>{const r=await api('/api/invites','POST',{room:id,ok,uses:+su.value,minutes:+f.querySelector('#im').value}).catch(()=>({error:'서버 오류'}));if(r.error)return toast(r.error);copyText(joinLink(id)+'&code='+r.code);list()};
 d.onclose=()=>d.remove();document.body.append(d);d.showModal();list()}
/* 픽셀 주먹 로고 */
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
 const im=x.getImageData(0,0,48,64),d=im.data,W=48,H=64,bc=[1,3,5].map(i=>parseInt(col.slice(i,i+2),16)),P=[bc.map(v=>v*.3|0),bc.map(v=>v*.62|0),bc,bc.map(v=>v+(255-v)*.35|0)],
 S=[[14,16,20],[42,47,58],[70,80,98],[236,241,243]],
 op=(i,j)=>i>=0&&j>=0&&i<W&&j<H&&d[(j*W+i)*4+3]>=110,out=new Uint8ClampedArray(d.length);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){if(!op(i,j))continue;const k=(j*W+i)*4,r=d[k],gg=d[k+1],suit=r-d[k+2]>70;let q;
  if(!op(i-1,j)||!op(i+1,j)||!op(i,j-1)||!op(i,j+1))q=suit?S[0]:P[0];
  else if(suit)q=gg<85?S[1]:gg<180?S[2]:S[3];else q=r<75?P[0]:r<125?P[1]:r<185?P[2]:P[3];
  out[k]=q[0];out[k+1]=q[1];out[k+2]=q[2];out[k+3]=255}
 im.data.set(out);x.putImageData(im,0,0);return c}

if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js'));
