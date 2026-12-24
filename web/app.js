'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const num=n=>n.toLocaleString('en-US'),diff=n=>n>0?'+'+num(n):num(n);
// Local Lucide 1.96.0 paths. See vendor/lucide-LICENSE.txt.
const glyph={
  flow:'<path d="M5 12h14" /><path d="m12 5 7 7-7 7" />',
  info:'<circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />',
  camera:'<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" /><circle cx="12" cy="13" r="3" />',
  code:'<path d="M10 8h.01" /><path d="M12 12h.01" /><path d="M14 8h.01" /><path d="M16 12h.01" /><path d="M18 8h.01" /><path d="M6 8h.01" /><path d="M7 16h10" /><path d="M8 12h.01" /><rect width="20" height="16" x="2" y="4" rx="2" />',
  undo:'<path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11" />',
  trash:'<path d="M10 11v6" /><path d="M14 11v6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />',
  hand:'<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" /><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" /><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />',
  calc:'<rect width="16" height="20" x="4" y="2" rx="2" /><line x1="8" x2="16" y1="6" y2="6" /><line x1="16" x2="16" y1="14" y2="18" /><path d="M16 10h.01" /><path d="M12 10h.01" /><path d="M8 10h.01" /><path d="M12 14h.01" /><path d="M8 14h.01" /><path d="M12 18h.01" /><path d="M8 18h.01" />',
  table:'<path d="M12 3v18" /><path d="M3 12h18" /><rect x="3" y="3" width="18" height="18" rx="2" />',
  down:'<path d="m6 9 6 6 6-6" />',
  next:'<path d="m9 18 6-6-6-6" />',
  close:'<path d="M18 6 6 18" /><path d="m6 6 12 12" />',
  plus:'<path d="M5 12h14" /><path d="M12 5v14" />',
  minus:'<path d="M5 12h14" />',
  check:'<path d="M20 6 9 17l-5-5" />',
  book:'<path d="M12 7v6" /><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" /><path d="M9 10h6" />',
  photo:'<rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />',
  sample:'<path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M7 12h10" />',
  edit:'<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /><path d="m15 5 4 4" />',
  tune:'<path d="M10 5H3" /><path d="M12 19H3" /><path d="M14 3v4" /><path d="M16 17v4" /><path d="M21 12h-9" /><path d="M21 19h-5" /><path d="M21 5h-7" /><path d="M8 10v4" /><path d="M8 12H3" />'
};
function icon(k){
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false">${glyph[k]}</svg>`;
}
function btn(act,txt,cls='',extra=''){return `<button data-act="${act}" class="${cls}" ${extra}>${txt}</button>`}
function icoBtn(act,k,txt,disabled=false){return btn(act,icon(k),'icon',`title="${txt}" aria-label="${txt}" ${disabled?'disabled':''}`)}
const src=t=>globalThis.FACES?.[t]||'tiles/'+t+'.svg';
const face=t=>`<img src="${src(t)}" alt="${label(t)}" draggable="false">`;
function tile(t,act,custom='',title=label(t),disabled=false){
  return btn(act,face(t),'tile '+custom,`title="${title}" aria-label="${title}" ${disabled?'disabled':''}`);
}
const modal=$('#modal');
function popup(title,body,foot=''){
  if(modal.contains($('#toast')))document.body.appendChild($('#toast'));
  modal.innerHTML=`<header><h2>${title}</h2>${icoBtn('close','close','关闭')}</header><div class="dialog-body">${body}</div>${foot?'<footer>'+foot+'</footer>':''}`;
  if($('#license'))$('#license').textContent=globalThis.LICENSE_TEXT||'MIT · 详见 vendor/MAJIANG-LICENSE.txt';
  if(!modal.open)modal.showModal();
}
function closeModal(){modal.close()}
let timer;
function say(s){
  const el=$('#toast');el.textContent=s;el.hidden=false;
  if(modal.open)modal.appendChild(el);else document.body.appendChild(el);
  clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,2400)
}
modal.addEventListener('close',()=>{const el=$('#toast');if(el){el.hidden=true;document.body.appendChild(el)}});
modal.addEventListener('click',e=>{if(e.target===modal)closeModal()});
function segmented(action,options,value){
  return `<div class="seg">${options.map(([v,l])=>btn(action+':'+v,l,'','aria-pressed="'+(value===v)+'"')).join('')}</div>`
}
const options=(arr,active)=>arr.map((item,i)=>`<option value="${i}" ${i===active?'selected':''}>${esc(item)}</option>`).join('');
const sel=(key,arr,active)=>`<select id="${key}">${options(arr,active)}</select>`;
let table=initialTable();
try{const saved=JSON.parse(localStorage.getItem('tenbou.1'));if([3,4].includes(saved?.scores?.length)&&saved.names.length===saved.scores.length)Object.assign(table,saved)}catch{}
const persist=()=>{try{localStorage.setItem('tenbou.1',JSON.stringify(table))}catch{say('浏览器无法保存，记分仅在当前页面有效')}};
const players=()=>table.names.length;
const three=()=>players()===3;
const family=()=>three()?'三家':'四家';
const roundWind=(round=table.round)=>Math.floor(round/players())%4;
const roundName=(round=table.round)=>seats[roundWind(round)]+'一二三四'[round%players()]+'局';
const idAt=seat=>(seat+table.round)%players();
// Players keep their starting positions. The scoring engine indexes seats by current wind.
const seatOf=id=>(id+players()-table.round%players())%players();
const playerSeats=()=>table.names.map((_,id)=>seatOf(id));
const seatName=i=>seats[i]+' · '+table.names[idAt(i)];
const example='234406m345p2278s6s';
const sampleCode=()=>three()?'234406p345s2278s6s':example;
const fresh=a=>({a,sets:[],dora:[],ura:[]});
const defaults=()=>({seat:1,wind:roundWind(),size:players(),self:false,riichi:0,ippatsu:false,kong:false,last:false,counter:table.counter,sticks:stickCount(table)});
const tabs=[
  {id:2,get title(){return family()+'记分'},icon:'table'},
  {id:0,title:'手牌算分',icon:'hand'},
  {id:1,title:'快速算分',icon:'calc'},
  {id:3,title:'特殊结算',icon:'tune'}
];
let hand=fresh([]),p=defaults(),mode='hand',page=2,han=3,fu=40,historyStack=[],demo=false;
const count=()=>hand.a.length+hand.sets.length*3;
const extraTiles=()=>hand.sets.filter(m=>m.list.length===4).length;
const isOpen=()=>hand.sets.some(m=>m.type!=='closed');
function backup(){chiPicks=[];historyStack.push(structuredClone({hand,p,demo}));if(historyStack.length>60)historyStack.shift();demo=false}
function loadHand(a,sample=false){
  validateHand(fresh(a));backup();hand=fresh(a);
  p={...p,riichi:sample||table.pool.includes(idAt(p.seat))?1:0,ippatsu:false,kong:false,last:false};
  demo=sample;mode='hand';render()
}
function validateHand(h){
  const ruleError=three()&&sanmaError(h);
  if(ruleError)throw Error(ruleError);
  const err=badTile([...h.a,...h.sets.flatMap(x=>x.list),...h.dora,...(h.sets.some(s=>s.type!=='closed')?[]:h.ura)]);
  if(err)throw Error(err);
}
function applyHand(h){
  validateHand(h);
  backup();hand=h;
  if(isOpen()){p.riichi=0;p.ippatsu=false;hand.ura=[]}
  if(count()===14&&mode!=='dora'&&mode!=='ura')mode='hand';
}
const tileFace=(t,cls='')=>'<span class="tile '+cls+'">'+face(t)+'</span>';
let chiPicks=[];
function chiPlan(picks){
  if(hand.sets.length>=4||new Set(picks.map(x=>normal(x.t))).size!==picks.length)return;
  for(const set of chiChoices(picks[0].t)){
    if(!picks.every(x=>set.list.includes(x.t)))continue;
    // Reuse explicitly selected rack tiles. For a full rack, group existing tiles.
    const reuse=new Set(picks.filter(x=>x.index>=0).map(x=>x.index));
    const a=hand.a.filter((_,i)=>!reuse.has(i));
    for(const t of set.list){
      if(a.length+hand.sets.length*3<=11)break;
      if(picks.some(x=>x.index>=0&&x.t===t))continue;
      const i=a.indexOf(t);
      if(i>=0)a.splice(i,1);
    }
    if(a.length+hand.sets.length*3>11)continue;
    const next={...hand,a,sets:[...hand.sets,set],ura:[]};
    try{validateHand(next)}catch{continue}
    return next;
  }
}
function chooseChi(t,index=-1){
  const i=chiPicks.findIndex(x=>x.t===t);
  if(i>=0){chiPicks.splice(i,1);return}
  const picks=[...chiPicks,{t,index}],next=chiPlan(picks);
  if(!next)throw Error('请选择同花色的连续三张牌');
  if(picks.length<3){chiPicks=picks;return}
  applyHand(next);
  if(hand.sets.length===4)mode='hand';
}
function chiProgress(){
  return '<div class="chi-progress" aria-live="polite"><span>吃牌</span>'+
    [0,1,2].map(i=>chiPicks[i]?tile(chiPicks[i].t,'unpick:'+i,'','取消'+label(chiPicks[i].t)):'<i></i>').join('')+
    (chiPicks.length?btn('resetChi','重选','text'):'')+'</div>'
}
function chiTile(t,index=-1){
  const selected=chiPicks.some(x=>x.t===t&&(index<0||x.index===index));
  const disabled=!selected&&!chiPlan([...chiPicks,{t,index}]);
  return tile(t,index<0?'add:'+t:'rackPick:'+index,selected?'chosen':'',(selected?'取消':'选择')+label(t),disabled)
}
function add(t){
  if(mode==='chi')return chooseChi(t);
  const h=structuredClone(hand);
  if(['dora','ura'].includes(mode)){
    if(h[mode].length>=5)throw Error('最多五张指示牌');
    h[mode].push(t);
  }else if(mode==='hand'){
    if(count()>=14)throw Error('点手牌移除一张，再选新牌');
    h.a.push(t);
  }else{
    if(count()>11||h.sets.length>=4)throw Error('副露需要三个空位');
    h.sets.push(meld(mode,[t,...Array(mode==='pon'?2:3).fill(normal(t))]))
  }
  applyHand(h)
}
function paletteView(action='add'){
  return palette.map((row,i)=>`<div class="tile-row"><span>${'万筒索字'[i]}</span>${row.filter(t=>!three()||sanmaTile(t)).map(t=>action==='add'&&mode==='chi'?chiTile(t):tile(t,action+':'+t)).join('')}</div>`).join('')
}
function kitaInput(){
  const n=hand.kita||0;
  return `<div class="kita">拔北<div class="stepper">${icoBtn('kita:down','minus','减少拔北',!n)}<b>${n}</b>${icoBtn('kita:up','plus','增加拔北',!!sanmaError({...hand,kita:n+1}))}</div></div>`
}
function rack(){
  const winner=count()===14,plain=hand.a.slice(0,winner?-1:undefined).map((t,i)=>({t,i})).sort((a,b)=>tiles.indexOf(normal(a.t))-tiles.indexOf(normal(b.t)));
  const block=plain.map(({t,i})=>mode==='chi'?chiTile(t,i):tile(t,'remove:'+i,'','移除'+label(t))).join('');
  const sets=hand.sets.map((m,i)=>btn('unmeld:'+i,m.list.map(t=>tileFace(t)).join(''),'meld',`style="--n:${m.list.length}" data-note="${meldLabels[m.type]}" title="移除整组"`)).join('');
  return `<div class="rack" style="--slots:${14+hand.sets.filter(x=>x.list.length===4).length}">${block}${sets}${Array.from({length:Math.max(0,13-count())},()=>'<i></i>').join('')}<span class="gap"></span>${winner?tile(hand.a.at(-1),'remove:'+(hand.a.length-1),'win','和牌 · 点击移除'):'<i class="empty-win">和</i>'}</div>`
}
function conditions(){
  const toggle=(key,title,active,disabled=false)=>btn(key,title,'toggle',`aria-pressed="${!!active}" ${disabled?'disabled':''}`);
  return `${ronSession?'':`<div class="setup">${segmented('win',[['ron','荣和'],['tsumo','自摸']],p.self?'tsumo':'ron')}
    ${btn('settings',icon('tune')+'条件','soft')}</div>`}
    ${page===0?`<div class="hand-options" role="group" aria-label="和牌役种">
      ${toggle('riichi','立直',p.riichi===1,isOpen())}
      ${toggle('double','两立直',p.riichi===2,isOpen())}
      ${toggle('ippatsu','一发',p.ippatsu,!p.riichi)}
      ${toggle('last',p.self?'海底摸月':'河底捞鱼',p.last)}
      ${toggle('kong',p.self?'岭上开花':'抢杠',p.kong,p.self&&!extraTiles())}
    </div>`:''}`
}
function calculator(){
  const r=ronSession?ronHandScore():page===1?selectedScore(p):score(hand,p);
  const scoreTitle=ronSession?`<h2>基本得点</h2><span class="sub">${seats[p.wind]}场 · ${seats[p.seat]}家</span>`:
    `<h2>${esc(table.names[idAt(p.seat)])} 和牌</h2>${btn('settings',seats[p.wind]+'场 · '+seats[p.seat]+'家'+(p.counter?' · '+p.counter+' 本场':'')+(p.sticks?' · '+p.sticks+' 供托':'')+icon('down'),'text')}`;
  return `${ronSession?ronHandHeader():''}<div class="layout${page===1?' quick':''}"><section class="entry">
  ${page===0?`<div class="row head"><h2>手牌 <small>${count()+extraTiles()} / ${14+extraTiles()}</small></h2><div class="actions">${btn('code',icon('code')+'牌码','soft')+btn('camera',icon('camera')+'拍照识别','soft mint')}</div></div>
  ${rack()}
  <div class="row under"><div class="actions">${mode==='chi'?chiProgress():btn('example',demo?'示例牌型':'载入示例','text') + (hand.a.length?btn('pickWin','选和牌','text'):'')}</div><div class="actions">${icoBtn('undo','undo','撤销',!historyStack.length&&!chiPicks.length)+icoBtn('clear','trash','清空手牌')}</div></div>
  <div class="row tools">${segmented('mode',[['hand','手牌'],['chi','吃'],['pon','碰'],['kan','明杠'],['closed','暗杠']].filter(([key])=>!three()||key!=='chi'),mode)}
  ${three()?kitaInput():''}
  ${btn('doras','宝牌指示牌'+(hand.dora.length+hand.ura.length?' · '+(hand.dora.length+hand.ura.length):'')+icon('next'),'text')}</div>
  <div class="palette">${paletteView()}</div>`:quickInputs()}
  </section>
  <section class="result"><div class="row head score-head">${scoreTitle}</div>
  <div aria-live="polite" class="total">${resultTop(r)}</div>
  ${conditions()}
  ${breakdown(r)}
  ${ronSession?btn('saveRonHand',icon('check')+'保存并返回','primary wide',r.error?'disabled':''):
    table.finished?btn('tab:2','查看排名','soft wide'):btn('record',icon('book')+'记入对局','primary wide',r.error?'disabled':'')}
  </section></div>`
}
function limitName(r){
  if(r.damanguan)return r.damanguan>1?r.damanguan+' 倍役满':'役满';
  return ({2000:'满贯',3000:'跳满',4000:'倍满',6000:'三倍满',8000:'累计役满'})[basic(r.fanshu,r.fu)]||''
}
function scoreLabel(r){
  if(r.damanguan)return limitName(r);
  return r.fanshu+' 番'+(r.fu&&!(page===1&&r.fanshu>=5)?' '+r.fu+' 符':'')
}
function resultTop(r){
  if(r.error)return `<div class="empty">${icon('hand')}<span>${r.error}</span></div>`;
  const pay=p.self?(p.seat?'庄家 '+num(-r.fenpei[0])+(three()?'，闲家 ':'，闲家各 ')+num(-r.fenpei[p.seat===1?2:1]):'每家支付 '+num(-r.fenpei[1])):'';
  const note=[pay,p.sticks?'供托 '+num(p.sticks*1000):''].filter(Boolean).join(' · ');
  const limit=r.damanguan?'':limitName(r);
  return `<div class="result-line"><strong>${num(r.fenpei[p.seat])}<small>点</small></strong><b>${scoreLabel(r)}</b></div>${note||limit?`<div class="row payment"><span>${note}</span><b>${limit}</b></div>`:''}`
}
function breakdown(r){
  if(r.error)return '';
  const line=(text,num)=>`<div class="line"><span>${text}</span><span>${num}</span></div>`;
  if(page===1)return p.self?'<h3>'+family()+'收支</h3>'+playerSeats().map(i=>line(seats[i]+'家',diff(r.fenpei[i]))).join(''):'';
  const parts=fuParts(r,p);
  return `<div class="details"><h3>役种</h3>${r.hupai.map(y=>line(yakuName(y.name),typeof y.fanshu==='number'?y.fanshu+' 番':y.fanshu==='**'?'双倍役满':'役满')).join('')}
  ${parts.length?`<details><summary>符数明细 <span>${r.fu} 符 ${icon('down')}</span></summary>${parts.map(([n,v])=>line(n,v+' 符')).join('')}${btn('fuGuide',icon('info')+'怎么算符','text')}</details>`:''}</div>`
}
function render(){
  $('#tabs').innerHTML=tabs.map(t=>btn('tab:'+t.id,icon(t.icon)+t.title,'','aria-pressed="'+(t.id===(ronSession?3:page))+'"')).join('');
  $('#panel').innerHTML=page===2?ledger():page===3?specialPage():calculator()
}
function settings(){
  const field=(name,data)=>'<label>'+name+data+'</label>';
  const winds=seats.slice(0,players()).map(n=>n+'家');
  popup('和牌条件',`<div class="fields">
  ${field('场风',sel('wind',seats,p.wind))}${field('自风',sel('seat',winds,p.seat))}
  ${field('本场数','<input type="number" min="0" max="99" id="counter" value="'+p.counter+'">')}
  ${field('供托棒','<input type="number" min="0" max="99" id="sticks" value="'+p.sticks+'">')}
  </div>`,btn('saveSettings','完成','primary'));
}
function saveSettings(){
  for(const id of ['#counter','#sticks'])if(!$(id).value||!$(id).checkValidity())throw Error('本场与供托请填 0–99 的整数');
  p.wind=+$('#wind').value;p.seat=+$('#seat').value;p.counter=+$('#counter').value;p.sticks=+$('#sticks').value;
  closeModal();
}
function codes(){
  popup('牌码输入',`<label>手牌 · 最后一张为和牌<input id="code" autocomplete="off" placeholder="${sampleCode()}" value="${hand.sets.length?'':encode(hand.a)}"></label>
    <p class="sub">m 万　p 筒　s 索　z 字　0 赤五<br>字牌按东南西北白发中，依次为 1–7。</p>`,btn('fill','填入示例','soft')+btn('useCode','使用牌码','primary'))
}
function doras(){
  const selector=p.riichi?segmented('indicator',[['dora','宝牌'],['ura','里宝牌']],'dora'):'<strong>宝牌指示牌</strong>';
  popup('宝牌指示牌',`<div class="row indicator-row">${selector}<div class="flags" id="indicatorRack" aria-live="polite"></div></div>
    <div class="palette small" id="indicators"><p class="sub"></p>${paletteView('indicatorTile')}</div>`,btn('close','完成','primary'));
  chooseIndicator('dora')
}
function chooseIndicator(k){
  mode=k;
  for(const b of modal.querySelectorAll('.indicator-row .seg button'))b.setAttribute('aria-pressed',b.dataset.act==='indicator:'+k);
  $('#indicatorRack').innerHTML=hand[k].map((t,i)=>tile(t,'drop:'+k+':'+i,'','移除'+label(t))).join('');
  $('#indicators .sub').textContent='选择'+(k==='ura'?'里':'')+'宝牌指示牌'
}
function pickWin(){
  popup('选择和牌','<div class="flags big">'+hand.a.map((t,i)=>tile(t,'winner:'+i,count()===14&&i===hand.a.length-1?'win':'')).join('')+'</div>')
}
