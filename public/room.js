const QS=new URLSearchParams(location.search),NEXT=QS.get('next');let ALL=[];
document.querySelector('#n1').classList.add('on');
function drawSet(){$('#nick').value=me.nick;$('#cc').value=me.color;$('#pt').setAttribute('fill',me.color);$('#ph').setAttribute('fill',me.color);
 document.querySelectorAll('[name=hand]').forEach(r=>r.checked=+r.value===me.hand);$('#pal').innerHTML='';
 PAL.forEach(c=>{const b=document.createElement('button');b.className='sw'+(c===me.color?' on':'');b.style.background=c;b.setAttribute('aria-label',c);b.onclick=()=>{me.color=c;drawSet()};$('#pal').append(b)})}
$('#cc').oninput=e=>{me.color=e.target.value;drawSet()};$('#rand').onclick=()=>{me.nick=randNick();$('#nick').value=me.nick};
document.querySelectorAll('[name=hand]').forEach(r=>r.onchange=()=>{me.hand=+r.value});
$('#save').onclick=()=>{const n=$('#nick').value.trim();if(n.length<2)return toast('닉네임은 2자 이상이어야 합니다.');me.nick=n;store.set('bm',me);saved=true;if(NEXT&&NEXT[0]==='/')return location.href=NEXT;toLobby()};
$('#edit').onclick=()=>{drawSet();$('#lobby').hidden=true;$('#setup').hidden=false};
function toLobby(){$('#setup').hidden=true;$('#lobby').hidden=false;$('#who').textContent='닉네임: '+me.nick+' · 주손: '+(me.hand?'오른손':'왼손');if(!$('#rname').value)$('#rname').value=cfg.room||'';const c=lsGet('bm_rooms');if(c){ALL=c;draw()}refresh()}
$('#lock').onchange=e=>{$('#rpw').disabled=!e.target.checked};$('#inv').onchange=e=>{if(e.target.checked){$('#lock').checked=false;$('#rpw').disabled=true}$('#lock').disabled=e.target.checked};
function draw(){const box=$('#list'),q=$('#q').value.trim().toLowerCase(),s=$('#sort').value;box.textContent='';
 const l=ALL.filter(r=>r.name.toLowerCase().includes(q)).sort((a,b)=>s==='p'?b.players-a.players:s==='a'?a.name.localeCompare(b.name):b.created-a.created);
 if(!l.length){box.textContent=q?'검색 결과가 없습니다.':'열린 방이 없습니다. 직접 방을 만들어 보세요.';return}
 l.forEach(r=>{const d=document.createElement('div'),sp=document.createElement('span'),a=document.createElement('span');d.className='room';sp.textContent=r.name+'  '+r.players+'/'+r.max;
  if(r.locked||r.invite){const b=document.createElement('span');b.className='badge';b.textContent=r.invite?'✉ 초대 전용':'🔒 비밀번호';sp.append(b)}a.className='row';
  const j=document.createElement('button');j.className='s p';j.textContent='입장';j.onclick=()=>go(r);const c=document.createElement('button');c.className='s';c.textContent='링크 복사';c.onclick=()=>copyText(joinLink(r.id));a.append(j,c);
  if(owns()[r.id]&&r.invite){const i=document.createElement('button');i.className='s';i.textContent='초대장';i.onclick=()=>inviteDlg(r.id,r.name);a.append(i)}d.append(sp,a);box.append(d)})}
async function refresh(){let l;try{l=await api('/api/rooms')}catch{if(!ALL.length)$('#list').textContent='서버에 연결할 수 없습니다.';return}ALL=l;lsSet('bm_rooms',l);draw();api('/api/status').then(s=>$('#srv').textContent='방 '+s.rooms+' · 접속 '+s.players).catch(()=>{})}
$('#ref').onclick=refresh;$('#q').oninput=draw;$('#sort').onchange=draw;setInterval(()=>{if(!$('#lobby').hidden)refresh()},3000);
$('#host').onclick=async()=>{const name=$('#rname').value.trim(),lock=$('#lock').checked,inv=$('#inv').checked,pw=$('#rpw').value;
 if(!/^[A-Za-z0-9 ]{1,20}$/.test(name))return toast('방 이름은 영어/숫자 1~20자만 가능합니다.');if(lock&&!pw)return toast('비밀번호를 입력하세요.');
 if(hosting)return;hosting=true;const r=await api('/api/rooms','POST',{name,password:lock?pw:'',invite:inv}).catch(()=>({error:'서버에 연결할 수 없습니다.'}));if(r.error){hosting=false;return toast(r.error)}
 cfg.room=name;store.set('bm_cfg',cfg);setTk(r.id,r.tk);setOwn(r.id,r.ok);location.href='/play?id='+r.id};
let going=false,hosting=false;
async function go(r){if(going)return;going=true;setTimeout(()=>going=false,1500);if(r.invite&&!tks()[r.id]){const a=await ask({title:'✉ '+r.name,msg:'초대장이 있어야 접속 가능합니다. 초대 코드가 있다면 입력하세요.',input:'text',ph:'초대 코드',ok:'입장'});if(!a||!a.value.trim())return;return location.href='/play?id='+r.id+'&code='+encodeURIComponent(a.value.trim().toUpperCase())}location.href='/play?id='+r.id}
if(saved&&!QS.get('edit')&&!NEXT)toLobby();else{drawSet();$('#setup').hidden=false}
