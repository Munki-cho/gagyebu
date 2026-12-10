import {initializeApp} from 'firebase/app';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut} from 'firebase/auth';
import {initializeFirestore,persistentLocalCache,collection,doc,setDoc,deleteDoc,onSnapshot,writeBatch} from 'firebase/firestore';
import {firebaseConfig} from './firebase-config.js';

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const won=n=>{n=Math.round(n||0);const s=n<0?'-':'';n=Math.abs(n);if(n>=1e8){const e=Math.floor(n/1e8),m=Math.round((n%1e8)/1e4);return s+e+'억'+(m?' '+m.toLocaleString()+'만':'')}if(n>=1e4)return s+(Math.round(n/1e3)/10).toLocaleString()+'만';return s+n.toLocaleString()+'원'};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const CATS={out:['식비','데이트','교통·기름','통신','주거·관리비','보험','용돈','경조사','결혼','쇼핑','의료','이자','기타'],in:['월급','상여','부수입','기타'],save:['중도금 저축'],debt:['마통 상환']};
const CC={'식비':'var(--o)','데이트':'var(--r)','결혼':'var(--r)','경조사':'var(--p)','이자':'var(--p)','보험':'var(--b)','용돈':'var(--sl)','주거·관리비':'var(--b)'};
const TL={out:'지출',in:'수입',save:'저축',debt:'마통상환'};
let S={tx:[],fixed:[],wed:[],ev:[],cfg:{nameA:'뮹',nameB:'떤',goal:125000000,goalBase:0,debtBase:22000000,debtDate:'2026-12-01',wedBudget:0,incA:3800000,incB:2800000}};
let db=null,view='home',filt='all',selD='',showAuto=true,prevView='home';
let ym=today().slice(0,7);
const who=w=>w==='a'?S.cfg.nameA:w==='b'?S.cfg.nameB:'공동';
const WC={a:'var(--b)',b:'var(--pk)',ab:'var(--g)'};

const IC={home:'<path d="M3 11l9-7 9 7v9H3z"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',ring:'<circle cx="12" cy="14" r="6"/><path d="M9 4l3 4 3-4"/>',fix:'<path d="M4 4h16v16H4zM4 9h16M9 4v16"/>',plus:'<path d="M12 5v14M5 12h14"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',set:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
const NAV=[['home','홈'],['cal','일정'],['list','내역'],['wed','결혼'],['fixed','고정비'],['set','설정']];
const MNAV=[['home','홈'],['cal','일정'],null,['list','내역'],['wed','결혼']];
const navHTML=(m)=>m?MNAV.map(n=>n?tb(n):`<button class="add" data-add aria-label="${view==='cal'?'일정':'기록'} 추가"><span>${svg('plus')}</span></button>`).join(''):`<button class="add" data-add>${svg('plus')}${view==='cal'?'일정':'기록'}</button>`+NAV.map(n=>tb(n)).join('');
const tb=([k,l])=>`<button data-v="${k}" class="${view===k?'on':''}">${svg(k==='wed'?'ring':k==='fixed'?'fix':k)}${l}</button>`;

const monthTx=()=>S.tx.filter(t=>t.d&&t.d.startsWith(ym));
const sum=(a,f)=>a.reduce((s,t)=>s+(f?f(t):t.amt||0),0);
const goalSaved=()=>(S.cfg.goalBase||0)+sum(S.tx.filter(t=>t.t==='save'));
const debtNow=()=>Math.max(0,(S.cfg.debtBase||0)-sum(S.tx.filter(t=>t.t==='debt'&&t.d>=(S.cfg.debtDate||''))));
const monthsTo=d=>{const a=new Date(today()),b=new Date(d);return Math.max(1,(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth())};
const dday=d=>Math.ceil((new Date(d)-new Date(today()))/864e5);

const HOUSE='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>';
let logoSrc=null;
function drawLogo(){const p=S.cfg.photo,ok=typeof p==='string'&&p.startsWith('data:image/');if((ok?p:'')===logoSrc)return;logoSrc=ok?p:'';const i=$('#logoI');if(ok){const im=new Image();im.alt='';im.src=p;i.replaceChildren(im)}else i.innerHTML=HOUSE}
function pickPhoto(file){if(!file)return;const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{const N=192,c=document.createElement('canvas');c.width=c.height=N;const k=Math.min(im.width,im.height),x=(im.width-k)/2,y=(im.height-k)/2;c.getContext('2d').drawImage(im,x,y,k,k,0,0,N,N);S.cfg={...S.cfg,photo:c.toDataURL('image/jpeg',0.85)};save('cfg/main',S.cfg);render();toast('사진을 바꿨어요')};im.onerror=()=>toast('이 사진은 열 수 없어요');im.src=fr.result};fr.readAsDataURL(file)}
document.addEventListener('change',e=>{if(e.target.id==='photoIn')pickPhoto(e.target.files[0])});
window.__photoReset=()=>{const c={...S.cfg};delete c.photo;S.cfg=c;save('cfg/main',c);render();toast('기본 아이콘으로 돌렸어요')};
function render(){
  drawLogo();
  $('#mLbl').textContent=ym.replace('-','년 ')+'월';
  $('#rail').innerHTML=navHTML(false);$('#tabs').innerHTML=navHTML(true);
  $('.mon').style.visibility=(view==='home'||view==='list'||view==='cal')?'visible':'hidden';
  $('#view').innerHTML=({home:vHome,cal:vCal,list:vList,wed:vWed,fixed:vFixed,set:vSet}[view])();
  requestAnimationFrame(()=>document.querySelectorAll('.bar>i[data-w]').forEach(i=>i.style.width=i.dataset.w));
}

function vHome(){
  const m=monthTx(),inc=sum(m.filter(t=>t.t==='in')),out=sum(m.filter(t=>t.t==='out')),sv=sum(m.filter(t=>t.t==='save'||t.t==='debt'));
  const g=S.cfg.goal||1,gs=goalSaved(),pct=Math.min(100,gs/g*100),need=Math.max(0,g-gs),mo=monthsTo('2028-04-25');
  const dn=debtNow(),db0=S.cfg.debtBase||1;
  const wt=sum(S.wed,w=>w.total||0),wp=sum(S.wed,w=>w.paid||0),wb=S.cfg.wedBudget||wt;
  const byC={};m.filter(t=>t.t==='out').forEach(t=>byC[t.cat]=(byC[t.cat]||0)+t.amt);
  const cs=Object.entries(byC).sort((a,b)=>b[1]-a[1]),mx=cs[0]?.[1]||1;
  return `<div class="pn"><div class="ph"><b>🏠 중도금 5·6차 목표</b><span class="r num">5차 D-${dday('2028-01-25')} · 6차 D-${dday('2028-04-25')}</span></div><div class="pb" style="display:grid;gap:12px">
   <div style="display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px 18px"><div class="big num">${won(gs)}</div><div class="num" style="color:var(--mut)">/ ${won(g)} · ${pct.toFixed(1)}%</div></div>
   <div class="bar"><i data-w="${pct}%" style="width:0"></i><span class="ms" style="left:50%" title="5차"></span></div>
   <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--mut)"><span>0</span><span>5차 6,250만 (2028.1.25)</span><span>6차 1억 2,500만 (2028.4.25)</span></div>
   <div class="note num">남은 금액 <b style="color:var(--ink)">${won(need)}</b> → 6차까지 ${mo}개월, 매달 <b style="color:var(--g)">${won(need/mo)}</b>씩 모아야 해요</div></div></div>
  ${upcomingPanel(5)}
  <div class="kpi">
   <div class="pn"><div class="ph">${ym.slice(5)}월 저축·상환</div><div class="pb"><strong class="num save">${won(sv)}</strong><div>수입 대비 ${inc?Math.round(sv/inc*100):0}%</div></div></div>
   <div class="pn"><div class="ph">수입</div><div class="pb"><strong class="num in">${won(inc)}</strong><div>${esc(S.cfg.nameA)}·${esc(S.cfg.nameB)} 합계</div></div></div>
   <div class="pn clk" data-v="fixed"><div class="ph">지출 <span class="r note">고정비 ›</span></div><div class="pb"><strong class="num">${won(out)}</strong><div>고정비 기준 ${won(sum(S.fixed.filter(f=>f.on!==false)))}</div></div></div>
  </div>
  <div class="g2">
   <div class="pn"><div class="ph"><b>카테고리별 지출</b><span class="r note">${ym.slice(5)}월</span></div><div class="pb">${cs.length?cs.map(([c,v])=>`<div class="crow"><span>${esc(c)}</span><div class="bar"><i data-w="${v/mx*100}%" style="width:0;background:${CC[c]||'var(--sl)'}"></i></div><span class="num amt">${won(v)}</span></div>`).join(''):'<div class="empty">이번 달 지출 기록이 없어요</div>'}</div></div>
   <div style="display:grid;gap:14px;align-content:start">
    <div class="pn clk" data-v="set"><div class="ph"><b>💳 마이너스통장</b><span class="r note">2028.5 전 0원 + 해지</span></div><div class="pb"><strong class="num debt" style="font-size:24px">−${won(dn)}</strong><div class="bar" style="margin-top:8px"><i data-w="${Math.max(0,100-dn/db0*100)}%" style="width:0;background:var(--p)"></i></div><div class="note" style="margin-top:6px">기준 ${won(db0)}에서 ${won(db0-dn)} 상환</div></div></div>
    <div class="pn clk" data-v="wed"><div class="ph"><b>💒 결혼 준비</b><span class="r note">${S.wed.length}개 항목</span></div><div class="pb"><strong class="num" style="font-size:24px">${won(wp)}</strong> <span class="note">지불 / ${wb?won(wb):'예산 미정'}</span><div class="bar" style="margin-top:8px"><i data-w="${wb?Math.min(100,wp/wb*100):0}%" style="width:0;background:var(--r)"></i></div><div class="note" style="margin-top:6px">남은 결제 ${won(Math.max(0,wt-wp))}</div></div></div>
   </div>
  </div>`;
}

function vList(){
  const m=monthTx().filter(t=>filt==='all'||t.t===filt||t.who===filt).sort((a,b)=>(b.d+b.ts).localeCompare(a.d+a.ts));
  const all=monthTx(),cnt=f=>all.filter(t=>t.t===f||t.who===f).length;
  const F=[['all','전체','var(--sl)',all.length],['out','지출','var(--o)',cnt('out')],['in','수입','var(--b)',cnt('in')],['save','저축','var(--g)',cnt('save')],['debt','마통','var(--p)',cnt('debt')],['a',S.cfg.nameA,'var(--b)',cnt('a')],['b',S.cfg.nameB,'var(--r)',cnt('b')]];
  let lastD='',html='';
  m.forEach(t=>{if(t.d!==lastD){lastD=t.d;const dt=new Date(t.d);html+=`<div class="dh">${dt.getMonth()+1}월 ${dt.getDate()}일 (${'일월화수목금토'[dt.getDay()]})</div>`}
   html+=`<div class="row clk" data-edit="${esc(t.id)}"><span class="tag" style="--c:${WC[t.who]||'var(--sl)'}">${esc(who(t.who))}</span><div class="m"><b>${esc(t.memo||t.cat)}</b><div>${esc(TL[t.t])} · ${esc(t.cat)}</div></div><span class="amt num ${t.t}">${t.t==='out'?'−':'+'}${won(t.amt)}</span></div>`});
  return `<div class="pn"><div class="ph"><b>${ym.slice(5)}월 내역</b><span class="r"><button class="btn gl" data-add>${svg('plus').replace('<svg','<svg width="16" height="16"')}기록</button></span></div>
   <div class="pb" style="border-bottom:1px solid var(--ln)"><div class="chips">${F.map(([k,l,c,n])=>`<button class="chip ${filt===k?'on':''}" style="--c:${c}" data-f="${k}">${esc(l)} <small>${n}</small></button>`).join('')}</div></div>
   ${html||'<div class="empty">기록이 없어요. + 버튼으로 첫 기록을 남겨보세요.</div>'}</div>`;
}

function vWed(){
  const wt=sum(S.wed,w=>w.total||0),wp=sum(S.wed,w=>w.paid||0),wb=S.cfg.wedBudget||0;
  const SC={'완료':'var(--g)','계약금':'var(--b)','예정':'var(--o)'};
  const list=[...S.wed].sort((a,b)=>(a.order||0)-(b.order||0));
  return `<div class="kpi"><div class="pn"><div class="ph">예산</div><div class="pb"><strong class="num">${wb?won(wb):'미정'}</strong><div>설정에서 변경</div></div></div><div class="pn"><div class="ph">지불 완료</div><div class="pb"><strong class="num" style="color:var(--r)">${won(wp)}</strong><div>계약 총액 ${won(wt)}</div></div></div><div class="pn"><div class="ph">남은 결제</div><div class="pb"><strong class="num">${won(Math.max(0,wt-wp))}</strong><div>${wb?'예산 여유 '+won(wb-wt):'예산을 정해보세요'}</div></div></div></div>
  <div class="pn"><div class="ph"><b>💒 결혼 준비 항목</b><span class="r"><button class="btn gl" data-wnew>+ 항목</button></span></div>
  ${list.length?list.map(w=>{const p=w.total?Math.min(100,(w.paid||0)/w.total*100):0;return `<div class="row clk" data-wed="${esc(w.id)}"><span class="tag" style="--c:${SC[w.status]||'var(--sl)'}">${esc(w.status||'예정')}</span><div class="m"><b>${esc(w.name)}</b><div>${w.due?'다음 결제 '+esc(w.due)+' · ':''}${esc(w.memo||'')}</div><div class="bar" style="height:6px;margin-top:5px"><i data-w="${p}%" style="width:0;background:var(--r)"></i></div></div><div class="amt num">${won(w.paid||0)}<div class="note">/ ${w.total?won(w.total):'금액 미정'}</div></div></div>`}).join(''):'<div class="empty">항목이 없어요</div>'}
  </div><p class="note">항목을 누르면 총액과 일정을 고치거나 "지불 기록"을 남길 수 있어요. 지불 기록은 내역에도 '결혼' 지출로 함께 저장돼요.</p>`;
}

function vFixed(){
  const L=[...S.fixed].sort((a,b)=>(a.order||0)-(b.order||0)),on=L.filter(f=>f.on!==false),tot=sum(on);
  const done=S.tx.filter(t=>t.fixedId&&t.d.startsWith(ym)).length;
  const incT=(S.cfg.incA||0)+(S.cfg.incB||0);
  return `<div class="kpi"><div class="pn"><div class="ph">월 고정비</div><div class="pb"><strong class="num">${won(tot)}</strong><div>${on.length}개 항목</div></div></div><div class="pn"><div class="ph">예상 수입</div><div class="pb"><strong class="num in">${won(incT)}</strong><div>설정 기준</div></div></div><div class="pn"><div class="ph">예상 저축 여력</div><div class="pb"><strong class="num save">${won(incT-tot)}</strong><div>수입 − 고정비</div></div></div></div>
  <div class="pn"><div class="ph"><b>🔁 고정비</b><span class="r"><button class="btn" data-fnew>+ 항목</button><button class="btn g" data-frec ${done?'disabled style="opacity:.5"':''}>${done?ym.slice(5)+'월 기록됨':ym.slice(5)+'월 고정비 기록'}</button></span></div>
  ${L.length?L.map(f=>`<div class="row clk" data-fix="${esc(f.id)}" style="${f.on===false?'opacity:.45':''}"><span class="tag" style="--c:${WC[f.who]||'var(--sl)'}">${esc(who(f.who))}</span><div class="m"><b>${esc(f.name)}</b><div>${esc(f.cat||'')}${f.on===false?' · 일시중지':''}</div></div><span class="amt num">${won(f.amt)}</span></div>`).join(''):'<div class="empty">고정비를 추가해보세요</div>'}</div>
  <p class="note">"고정비 기록"을 누르면 켜져 있는 항목이 이번 달 내역에 한 번에 들어가요. 금액이 달라진 달은 내역에서 고치면 돼요.</p>`;
}

function vSet(){
  const c=S.cfg,f=(k,l,t='text',v=c[k]??'')=>`<label class="fld"><span>${l}</span><input data-c="${k}" type="${t}" ${t==='number'?'inputmode="numeric"':''} value="${esc(v)}"></label>`;
  const ph=typeof c.photo==='string'&&c.photo.startsWith('data:image/');
  return `<div class="pn"><div class="ph"><b>🖼️ 앱 아이콘 사진</b><span class="r note">두 사람 화면에 같이 바뀌어요</span></div><div class="pb" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
   <div style="width:64px;height:64px;border-radius:14px;overflow:hidden;background:var(--sl);display:grid;place-items:center;flex:none">${ph?`<img src="${esc(c.photo)}" alt="" style="width:100%;height:100%;object-fit:cover">`:HOUSE.replace(/20/g,'32')}</div>
   <label class="btn g" style="cursor:pointer">사진 선택<input type="file" id="photoIn" accept="image/*" style="display:none"></label>
   ${ph?'<button class="btn" type="button" onclick="__photoReset()">기본 아이콘으로</button>':''}
   <span class="note" style="flex-basis:100%">사진 가운데를 정사각형으로 잘라서 작게 저장해요.</span></div></div>
  <div class="pn"><div class="ph"><b>설정</b><span class="r note">두 사람 모두 같은 값을 봐요</span></div><form class="pb" id="cfgF" style="display:grid;gap:12px">
   <div class="two">${f('nameA','이름 1')}${f('nameB','이름 2')}</div>
   <div class="two">${f('incA',esc(c.nameA)+' 월 수입(원)','number')}${f('incB',esc(c.nameB)+' 월 수입(원)','number')}</div>
   <div class="two">${f('goal','중도금 목표(원)','number')}${f('goalBase','이미 모아둔 금액(원)','number')}</div>
   <div class="two">${f('debtBase','마통 잔액 기준(원)','number')}${f('debtDate','기준일','date')}</div>
   ${f('wedBudget','결혼 예산(원, 0이면 계약 총액)','number')}
   <div class="acts"><button class="btn g" type="submit">저장</button></div>
   <p class="note" style="margin:0">마통 잔액이 실제와 다르면 지금 잔액과 오늘 날짜로 기준을 다시 맞추세요. 그 뒤의 '마통상환' 기록만 빠져요.</p></form></div>
  ${!S.fixed.length&&!S.wed.length?`<div class="pn"><div class="ph"><b>처음 시작</b></div><div class="pb" style="display:grid;gap:8px"><span class="note">고정비 10개와 결혼 항목 7개(예식장, 스튜디오, 드메 등)를 기본으로 넣어요. 처음 한 번만 누르세요.</span><button class="btn gl" type="button" onclick="__seed()">기본 항목 넣기</button></div></div>`:''}
  <div class="pn"><div class="ph"><b>계정</b></div><div class="pb"><button class="btn" type="button" onclick="__logout()">로그아웃</button></div></div>`;
}

/* ---------- dialogs ---------- */
const dlg=$('#dlg'),dF=$('#dF');
const close=()=>dlg.classList.remove('open');
$('#dX').onclick=close;dlg.onclick=e=>{if(e.target===dlg)close()};
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
const numOf=v=>Number(String(v).replace(/[^\d]/g,''))||0;

function openTx(t){
  const n=!t;t=t||{t:'out',d:today(),who:'a',cat:'식비',amt:0,memo:''};
  let ty=t.t,cat=t.cat,w=t.who;
  const draw=()=>{dF.innerHTML=`
   <div class="seg">${Object.keys(TL).map(k=>`<button type="button" data-ty="${k}" class="${ty===k?'on':''}">${TL[k]}</button>`).join('')}</div>
   <label class="fld"><span>금액 (원)</span><input class="amtIn num" id="fA" inputmode="numeric" value="${t.amt?Number(t.amt).toLocaleString():''}" placeholder="0" required></label>
   <div class="quick">${[1e4,5e4,1e5,1e6].map(v=>`<button type="button" data-q="${v}">+${won(v)}</button>`).join('')}<button type="button" data-q="0">지우기</button></div>
   <div class="fld"><span>카테고리</span><div class="chips">${CATS[ty].map(c=>`<button type="button" class="chip ${cat===c?'on':''}" style="--c:${CC[c]||'var(--sl)'}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
   <div class="fld"><span>누가</span><div class="chips">${['a','b','ab'].map(k=>`<button type="button" class="chip ${w===k?'on':''}" style="--c:${WC[k]}" data-w="${k}">${esc(who(k))}</button>`).join('')}</div></div>
   <div class="two"><label class="fld"><span>날짜</span><input type="date" id="fD" value="${esc(t.d)}" required></label><label class="fld"><span>메모</span><input id="fM" value="${esc(t.memo)}" placeholder="예: 마트 장보기"></label></div>
   <div class="acts">${n?'':'<button type="button" class="btn" data-del style="color:var(--r);margin-right:auto">삭제</button>'}<button type="button" class="btn" data-x>취소</button><button class="btn g" type="submit">저장</button></div>`;};
  draw();$('#dT').textContent=n?'새 기록':'기록 수정';dlg.classList.add('open');
  dF.onclick=e=>{const b=e.target.closest('button');if(!b)return;const keep=()=>{t.amt=numOf($('#fA').value);t.d=$('#fD').value;t.memo=$('#fM').value};
   if(b.dataset.ty){keep();ty=b.dataset.ty;cat=CATS[ty][0];draw()}
   else if(b.dataset.cat){keep();cat=b.dataset.cat;draw()}
   else if(b.dataset.w){keep();w=b.dataset.w;draw()}
   else if(b.dataset.q!=null){const a=$('#fA');a.value=b.dataset.q==='0'?'':(numOf(a.value)+Number(b.dataset.q)).toLocaleString()}
   else if('x' in b.dataset)close();
   else if('del' in b.dataset){del('tx',t.id);close()}};
  dF.oninput=e=>{if(e.target.id==='fA'){const v=numOf(e.target.value);e.target.value=v?v.toLocaleString():''}};
  dF.onsubmit=e=>{e.preventDefault();const amt=numOf($('#fA').value);if(!amt)return $('#fA').focus();
   const o={...t,id:t.id||uid(),t:ty,cat,who:w,amt,d:$('#fD').value||today(),memo:$('#fM').value.trim(),ts:t.ts||Date.now()};put('tx',o);close()};
}

function openFix(f){
  const n=!f;f=f||{name:'',amt:0,who:'ab',cat:'기타',on:true,order:S.fixed.length};
  dF.innerHTML=`<label class="fld"><span>항목 이름</span><input id="xN" value="${esc(f.name)}" required></label>
   <label class="fld"><span>월 금액 (원)</span><input class="amtIn num" id="xA" inputmode="numeric" value="${f.amt?Number(f.amt).toLocaleString():''}" required></label>
   <div class="two"><label class="fld"><span>카테고리</span><select id="xC">${CATS.out.map(c=>`<option ${c===f.cat?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
   <label class="fld"><span>누가</span><select id="xW">${['a','b','ab'].map(k=>`<option value="${k}" ${k===f.who?'selected':''}>${esc(who(k))}</option>`).join('')}</select></label></div>
   <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="xO" ${f.on!==false?'checked':''} style="width:20px;height:20px"> 이번 달부터 반영 (끄면 일시중지)</label>
   <div class="acts">${n?'':'<button type="button" class="btn" data-del style="color:var(--r);margin-right:auto">삭제</button>'}<button type="button" class="btn" data-x>취소</button><button class="btn g">저장</button></div>`;
  $('#dT').textContent=n?'고정비 추가':'고정비 수정';dlg.classList.add('open');
  dF.oninput=e=>{if(e.target.id==='xA'){const v=numOf(e.target.value);e.target.value=v?v.toLocaleString():''}};
  dF.onclick=e=>{const b=e.target.closest('button');if(!b)return;if('x' in b.dataset)close();if('del' in b.dataset){del('fixed',f.id);close()}};
  dF.onsubmit=e=>{e.preventDefault();put('fixed',{...f,id:f.id||uid(),name:$('#xN').value.trim(),amt:numOf($('#xA').value),cat:$('#xC').value,who:$('#xW').value,on:$('#xO').checked});close()};
}

function openWed(w){
  const n=!w;w=w||{name:'',total:0,paid:0,due:'',status:'예정',memo:'',order:S.wed.length};
  const m=v=>v?Number(v).toLocaleString():'';
  dF.innerHTML=`<label class="fld"><span>항목</span><input id="wN" value="${esc(w.name)}" required></label>
   <div class="two"><label class="fld"><span>계약 총액 (원)</span><input class="num" id="wT" inputmode="numeric" value="${m(w.total)}"></label><label class="fld"><span>지불한 금액 (원)</span><input class="num" id="wP" inputmode="numeric" value="${m(w.paid)}"></label></div>
   <div class="two"><label class="fld"><span>상태</span><select id="wS">${['예정','계약금','완료'].map(s=>`<option ${s===w.status?'selected':''}>${s}</option>`).join('')}</select></label><label class="fld"><span>다음 결제일</span><input type="date" id="wD" value="${esc(w.due)}"></label></div>
   <label class="fld"><span>메모</span><input id="wM" value="${esc(w.memo)}" placeholder="예: 잔금은 예식 당일"></label>
   ${n?'':`<div class="pn" style="padding:10px;display:grid;gap:8px;background:var(--hd)"><b style="font-size:14px">💸 지불 기록 추가</b><div class="two"><input class="num" id="wPay" inputmode="numeric" placeholder="이번에 낸 금액" style="height:44px;border:1px solid var(--ln);border-radius:8px;padding:0 12px;font-size:16px"><select id="wWho" style="height:44px;border:1px solid var(--ln);border-radius:8px;padding:0 8px">${['a','b','ab'].map(k=>`<option value="${k}">${esc(who(k))}</option>`).join('')}</select></div><span class="note">저장하면 지불한 금액에 더해지고, 내역에도 '결혼' 지출로 들어가요.</span></div>`}
   <div class="acts">${n?'':'<button type="button" class="btn" data-del style="color:var(--r);margin-right:auto">삭제</button>'}<button type="button" class="btn" data-x>취소</button><button class="btn g">저장</button></div>`;
  $('#dT').textContent=n?'결혼 항목 추가':w.name;dlg.classList.add('open');
  dF.oninput=e=>{if(['wT','wP','wPay'].includes(e.target.id)){const v=numOf(e.target.value);e.target.value=v?v.toLocaleString():''}};
  dF.onclick=e=>{const b=e.target.closest('button');if(!b)return;if('x' in b.dataset)close();if('del' in b.dataset){del('wed',w.id);close()}};
  dF.onsubmit=e=>{e.preventDefault();const pay=n?0:numOf($('#wPay').value);const o={...w,id:w.id||uid(),name:$('#wN').value.trim(),total:numOf($('#wT').value),paid:numOf($('#wP').value)+pay,status:$('#wS').value,due:$('#wD').value,memo:$('#wM').value.trim()};
   put('wed',o);if(pay)put('tx',{id:uid(),t:'out',cat:'결혼',who:$('#wWho').value,amt:pay,d:today(),memo:o.name+' 결제',wedId:o.id,ts:Date.now()});close()};
}


/* ---------- 일정 ---------- */
const EC={'결혼':'var(--r)','돈':'var(--g)','데이트':'var(--o)','가족':'var(--p)','기타':'var(--sl)'};
const AUTO=[['2027-01-04','청약통장 당첨 해지 + 담보대출 상계','돈','NH농협 창구, 당첨 해지로 처리'],['2027-01-10','인지세 7.5만 구매 마감','돈','전자수입인지, 계약서와 보관'],['2027-01-25','중도금 1차 (대출 자동)','돈','실행됐는지만 확인'],['2027-03-31','증여세 신고 마감','돈','홈택스, 혼인 증여공제'],['2027-04-25','중도금 2차 (대출 자동)','돈',''],['2027-07-25','중도금 3차 (대출 자동)','돈',''],['2027-10-25','중도금 4차 (대출 자동)','돈',''],['2028-01-25','⭐ 중도금 5차 6,250만 직접 납부','돈','분양대금 계좌로 직접 입금'],['2028-04-25','⭐ 중도금 6차 6,250만 직접 납부','돈','분양대금 계좌로 직접 입금'],['2028-05-31','마통 0원 + 해지 목표','돈','주담대 한도 때문에 입주 전 해지'],['2028-06-01','입주 예정 (지정기간 확인)','돈','잔금, 등기, 3개월 안에 전입'],['2028-07-30','전세 만기','돈','버팀목 상환, 보증금 돌려받기'],['2028-12-31','혼인신고 마감 (증여공제 2년)','결혼','증여일로부터 2년 이내']];
const allEv=()=>{const a=S.ev.map(e=>({...e,src:'me'}));if(showAuto){AUTO.forEach(([d,title,cat,memo],i)=>a.push({id:'auto'+i,d,title,cat,memo,src:'auto'}));S.wed.filter(w=>w.due).forEach(w=>a.push({id:'wd'+w.id,d:w.due,title:w.name+' 결제',cat:'결혼',memo:w.total?'남은 '+won((w.total||0)-(w.paid||0)):'',src:'wed',wid:w.id}))}return a.sort((x,y)=>(x.d+(x.time||'')).localeCompare(y.d+(y.time||'')))};
const evC=e=>e.who?WC[e.who]:'var(--mut)';
const evRow=e=>{const dd=dday(e.d);return `<div class="row clk" ${e.src==='me'?`data-ev="${esc(e.id)}"`:e.src==='wed'?`data-wed="${esc(e.wid)}"`:''}><span class="tag" style="--c:${evC(e)}">${e.who?esc(who(e.who)):'자동'}</span><div class="m"><b style="${e.done?'text-decoration:line-through;opacity:.6':''}">${esc(e.title)}</b><div>${esc(e.d.slice(5).replace('-','/'))}${e.time?' '+esc(e.time):''}${' · '+esc(e.cat||'기타')}${e.memo?' · '+esc(e.memo):''}</div></div><span class="num note" style="font-weight:700;color:${dd<=7&&dd>=0?'var(--r)':'var(--mut)'}">${dd===0?'오늘':dd>0?'D-'+dd:'지남'}</span></div>`};
function upcomingPanel(n){const up=allEv().filter(e=>e.d>=today()&&!e.done).slice(0,n);return `<div class="pn"><div class="ph"><b>📅 다가오는 일정</b><span class="r"><button class="btn" data-v="cal" style="height:30px">달력 ›</button></span></div>${up.length?up.map(evRow).join(''):'<div class="empty">다가오는 일정이 없어요</div>'}</div>`}
function vCal(){
  const[y,m]=ym.split('-').map(Number),first=new Date(y,m-1,1).getDay(),days=new Date(y,m,0).getDate(),evs=allEv(),by={};
  evs.forEach(e=>{if(e.d.startsWith(ym))(by[e.d]=by[e.d]||[]).push(e)});
  let cells='';for(let i=0;i<first;i++)cells+='<div class="cd x"></div>';
  for(let d=1;d<=days;d++){const k=ym+'-'+pad(d),L=by[k]||[],dw=(first+d-1)%7;
    cells+=`<button class="cd ${k===today()?'td':''} ${k===selD?'sel':''} ${dw===0?'sun':dw===6?'sat':''}" data-day="${k}"><span>${d}</span><i>${L.slice(0,3).map(e=>`<em style="background:${evC(e)}"></em>`).join('')}</i>${L[0]?`<small style="color:${evC(L[0])}">${esc(L[0].title)}</small>`:''}</button>`}
  const list=selD?evs.filter(e=>e.d===selD):evs.filter(e=>e.d.startsWith(ym));
  const lbl=selD?(()=>{const t=new Date(selD);return (t.getMonth()+1)+'월 '+t.getDate()+'일 ('+'일월화수목금토'[t.getDay()]+')'})():ym.slice(5)+'월 전체';
  return `<div class="pn"><div class="ph"><b>📅 ${ym.replace('-','년 ')}월</b><span class="r"><button class="chip ${showAuto?'on':''}" style="--c:var(--g)" data-auto>자동 일정</button><button class="btn gl" data-enew style="height:30px">+ 일정</button></span></div>
   <div class="cal"><div class="cw">${'일월화수목금토'.split('').map((w,i)=>`<b class="${i===0?'sun':i===6?'sat':''}">${w}</b>`).join('')}</div><div class="cg">${cells}</div><div class="lg">${[['a',S.cfg.nameA],['b',S.cfg.nameB],['ab','공동']].map(([k,n])=>`<span><em style="background:${WC[k]}"></em>${esc(n)}</span>`).join('')}<span><em style="background:var(--mut)"></em>자동</span></div></div></div>
  <div class="pn"><div class="ph"><b>${lbl}</b><span class="r">${selD?'<button class="btn" data-day="" style="height:30px">월 전체</button>':''}</span></div>${list.length?list.map(evRow).join(''):'<div class="empty">일정이 없어요. + 버튼으로 추가하세요.</div>'}</div>
  <p class="note">'자동' 일정은 중도금·인지세·증여세 신고 등 계약 관련 날짜와 결혼 항목의 결제일이에요. 위의 "자동 일정" 칩으로 숨길 수 있어요.</p>`;
}
function openEv(e){
  const n=!e;e=e||{title:'',d:selD||today(),time:'',who:'ab',cat:'데이트',memo:'',done:false};
  let cat=e.cat,w=e.who;
  const draw=()=>{dF.innerHTML=`<label class="fld"><span>일정</span><input id="eT" value="${esc(e.title)}" placeholder="예: 웨딩홀 투어, 양가 식사" required></label>
   <div class="two"><label class="fld"><span>날짜</span><input type="date" id="eD" value="${esc(e.d)}" required></label><label class="fld"><span>시간 (선택)</span><input type="time" id="eH" value="${esc(e.time)}"></label></div>
   <div class="fld"><span>종류</span><div class="chips">${Object.keys(EC).map(c=>`<button type="button" class="chip ${cat===c?'on':''}" style="--c:${EC[c]}" data-cat="${c}">${c}</button>`).join('')}</div></div>
   <div class="fld"><span>누구</span><div class="chips">${['a','b','ab'].map(k=>`<button type="button" class="chip ${w===k?'on':''}" style="--c:${WC[k]}" data-w="${k}">${esc(who(k))}</button>`).join('')}</div></div>
   <label class="fld"><span>메모</span><input id="eM" value="${esc(e.memo)}" placeholder="장소, 준비물 등"></label>
   ${n?'':`<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="eX" ${e.done?'checked':''} style="width:20px;height:20px"> 완료</label>`}
   <div class="acts">${n?'':'<button type="button" class="btn" data-del style="color:var(--r);margin-right:auto">삭제</button>'}<button type="button" class="btn" data-x>취소</button><button class="btn g">저장</button></div>`};
  draw();$('#dT').textContent=n?'새 일정':'일정 수정';dlg.classList.add('open');
  const keep=()=>{e.title=$('#eT').value;e.d=$('#eD').value;e.time=$('#eH').value;e.memo=$('#eM').value};
  dF.oninput=null;
  dF.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.cat){keep();cat=b.dataset.cat;draw()}else if(b.dataset.w){keep();w=b.dataset.w;draw()}else if('x' in b.dataset)close();else if('del' in b.dataset){del('ev',e.id);close()}};
  dF.onsubmit=ev=>{ev.preventDefault();put('ev',{...e,id:e.id||uid(),title:$('#eT').value.trim(),d:$('#eD').value||today(),time:$('#eH').value,memo:$('#eM').value.trim(),cat,who:w,done:n?false:$('#eX').checked,ts:e.ts||Date.now()});close()};
}

const toast=m=>{let t=document.getElementById('toast');if(!t){t=document.createElement('div');t.id='toast';t.style.cssText='position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom));transform:translateX(-50%);background:var(--sl);color:#fff;padding:10px 18px;border-radius:20px;font-size:14px;z-index:70;transition:opacity .3s';document.body.appendChild(t)}t.textContent=m;t.style.opacity='1';clearTimeout(t._h);t._h=setTimeout(()=>t.style.opacity='0',1800)};
/* ---------- events ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-v],[data-add],[data-f],[data-edit],[data-fix],[data-fnew],[data-frec],[data-wed],[data-wnew],[data-day],[data-ev],[data-enew],[data-auto]');if(!b||dlg.contains(b))return;
  const d=b.dataset;
  if(d.v){if(d.v==='set'&&view!=='set')prevView=view;view=d.v;render();scrollTo(0,0)}
  else if('add' in d)view==='cal'?openEv():openTx();
  else if(d.day!=null){selD=d.day===selD?'':d.day;render()}
  else if(d.ev)openEv(S.ev.find(x=>x.id===d.ev));
  else if('enew' in d)openEv();
  else if('auto' in d){showAuto=!showAuto;render()}
  else if(d.f){filt=d.f;render()}
  else if(d.edit)openTx(S.tx.find(t=>t.id===d.edit));
  else if(d.fix)openFix(S.fixed.find(f=>f.id===d.fix));
  else if('fnew' in d)openFix();
  else if(d.wed)openWed(S.wed.find(w=>w.id===d.wed));
  else if('wnew' in d)openWed();
  else if('frec' in d&&!b.disabled){const day=ym===today().slice(0,7)?today():ym+'-01';S.fixed.filter(f=>f.on!==false).forEach(f=>put('tx',{id:uid(),t:'out',cat:f.cat||'기타',who:f.who,amt:f.amt,d:day,memo:f.name+' (고정)',fixedId:f.id,ts:Date.now()}))}
});
document.addEventListener('submit',e=>{if(e.target.id!=='cfgF')return;e.preventDefault();const c={...S.cfg};e.target.querySelectorAll('[data-c]').forEach(i=>c[i.dataset.c]=i.type==='number'?Number(i.value)||0:i.value.trim());S.cfg=c;save('cfg/main',c);view=prevView&&prevView!=='set'?prevView:'home';render();scrollTo(0,0);toast('설정을 저장했어요')});
const shift=k=>{selD='';let[y,m]=ym.split('-').map(Number);m+=k;if(m<1){m=12;y--}if(m>12){m=1;y++}ym=y+'-'+pad(m);render()};
$('#mPrev').onclick=()=>shift(-1);$('#mNext').onclick=()=>shift(1);

/* ---------- storage (Firebase) ---------- */
const setSt=(c,t)=>{$('#st').className='st '+c;$('#stt').textContent=t};
const fbApp=initializeApp(firebaseConfig);
const auth=getAuth(fbApp);
const fs=initializeFirestore(fbApp,{localCache:persistentLocalCache()});
db=fs;
const fail=m=>e=>{console.error(e);setSt('off',m)};
function put(col,o){const i=S[col].findIndex(x=>x.id===o.id);i<0?S[col].push(o):S[col][i]=o;render();const{id,...rest}=o;setDoc(doc(fs,col,id),rest).catch(fail('저장 실패 – 권한/인터넷 확인'))}
function del(col,id){S[col]=S[col].filter(x=>x.id!==id);render();deleteDoc(doc(fs,col,id)).catch(fail('삭제 실패'))}
function save(path,o){const[c,d]=path.split('/');setDoc(doc(fs,c,d),o).catch(fail('저장 실패'))}

let unsubs=[],loaded={};
function listen(){
  unsubs.forEach(u=>u());unsubs=[];
  ['tx','fixed','wed','ev'].forEach(col=>unsubs.push(onSnapshot(collection(fs,col),{includeMetadataChanges:true},s=>{
    S[col]=s.docs.map(d=>({...d.data(),id:d.id}));if(!s.metadata.fromCache)loaded[col]=true;
    setSt(s.metadata.fromCache?'':'on',s.metadata.fromCache?'오프라인 · 연결되면 자동 동기화':'동기화됨');render()},fail('불러오기 실패 – 권한 확인'))));
  unsubs.push(onSnapshot(doc(fs,'cfg','main'),s=>{if(s.exists()){S.cfg={...S.cfg,...s.data()};render()}},()=>{}));
}
window.__seed=async()=>{
  if(!(loaded.fixed&&loaded.wed)||S.fixed.length||S.wed.length)return;
  const b=writeBatch(fs);
  const F=[['뮹 용돈',300000,'용돈','a'],['떤 용돈',300000,'용돈','b'],['연금저축',200000,'기타','a'],['축의·부의',400000,'경조사','ab'],['보험',300000,'보험','ab'],['전세대출 이자',300000,'이자','a'],['기름·통신·모임',300000,'교통·기름','ab'],['관리비',50000,'주거·관리비','a'],['식비',200000,'식비','ab'],['마통 이자',100000,'이자','a']];
  F.forEach(([name,amt,cat,who],i)=>b.set(doc(fs,'fixed','f'+(i+1)),{name,amt,cat,who,on:true,order:i+1}));
  const W=[['예식장','계약금'],['스튜디오','계약금'],['드레스·메이크업','계약금'],['한복','예정'],['청첩장','예정'],['신혼여행','예정'],['예물','예정']];
  W.forEach(([name,status],i)=>b.set(doc(fs,'wed','w'+(i+1)),{name,status,total:0,paid:0,due:'',memo:status==='계약금'?'계약금 지불':'',order:i+1}));
  b.set(doc(fs,'cfg','main'),S.cfg);
  await b.commit().catch(fail('기본값 저장 실패'));
};
window.__logout=()=>signOut(auth);

const lg=$('#login'),lErr=$('#lErr');
const authMsg=e=>({'auth/invalid-credential':'이메일 또는 비밀번호가 맞지 않아요','auth/email-already-in-use':'이미 가입된 이메일이에요. 로그인하세요','auth/weak-password':'비밀번호는 6자 이상','auth/invalid-email':'이메일 형식을 확인하세요','auth/network-request-failed':'인터넷 연결을 확인하세요'}[e.code]||('오류: '+e.code));
$('#lF').onsubmit=e=>{e.preventDefault();lErr.textContent='';signInWithEmailAndPassword(auth,$('#lE').value.trim(),$('#lP').value).catch(e=>lErr.textContent=authMsg(e))};
$('#lJoin').onclick=()=>{lErr.textContent='';if(!$('#lF').reportValidity())return;createUserWithEmailAndPassword(auth,$('#lE').value.trim(),$('#lP').value).catch(e=>lErr.textContent=authMsg(e))};
onAuthStateChanged(auth,u=>{
  if(u){lg.classList.remove('open');setSt('','연결 중…');listen()}
  else{unsubs.forEach(f=>f());unsubs=[];S.tx=[];S.fixed=[];S.wed=[];S.ev=[];lg.classList.add('open');render()}
});
render();
if('serviceWorker' in navigator&&location.protocol==='https:'&&!location.hostname.includes('localhost'))navigator.serviceWorker.register('sw.js').catch(()=>{});
