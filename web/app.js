'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const num=n=>n.toLocaleString('en-US'),diff=n=>n>0?'+'+num(n):num(n);
const glyph={
 flow:'M3 12h18m-6-6 6 6-6 6',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7.5v.25',
 camera:'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 code:'M3 5h18v14H3z M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
 undo:'M9 5 3 11l6 6M3 11h11q6 0 6 7',
 trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
 hand:'M3 6h12v15H3zM7 10h4M9 10v7M8 3h11v14',
 calc:'M5 3h14v18H5zM8 7h8M9 11h.1M15 11h.1M9 14h.1M15 14h.1M9 17h.1M15 17h.1',
 table:'M4 4h16v16H4zM4 12h16M12 4v16',
 down:'M6 9l6 6 6-6', next:'M9 6l6 6-6 6',close:'M6 6l12 12M6 18 18 6',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',check:'M4 12l5 5L20 6',
 book:'M5 5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1-2-2zM5 19a2 2 0 0 1 2-2h12M9 9h6m-3-3v6',
 photo:'M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M15 8h.1',
 sample:'M3 9V5h4M21 9V5h-4M3 15v4h4M21 15v4h-4M7 12h10',
 edit:'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',
 tune:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0'
};
function icon(k){return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${glyph[k]}"/></svg>`}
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

