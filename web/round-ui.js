'use strict';
let special=null,ronSession=null;
function roundHeading(){
  const phase=table.round>lastRound(table)?'延长战':formats[table.format];
  return `<div class="match-title"><h2>${roundName()}<small>${phase}</small></h2><span class="sub">${table.counter} 本场 · 供托 ${stickCount(table)} 根</span></div>`
}
function rankings(){
  return `<div class="row head"><h2>最终排名<small>${formats[table.format]} · ${roundName()}</small></h2>${btn('newTable','新对局','primary')}</div>
    <ol class="ranking">${standings(table).map((id,index)=>{
      const score=table.scores[id],delta=score-table.start;
      return `<li><b>${index+1}</b><span>${esc(table.names[id])}</span><strong>${num(score)}</strong><span class="${delta<0?'minus':'plus'}">${diff(delta)}</span></li>`
    }).join('')}</ol>`
}
function newSpecial(){
  return {type:table.pool.length===4?'abort':'draw',ready:new Set(table.pool),winners:new Set(),payer:null,hands:[]}
}
function specialResult(){
  const {type,ready,winners,payer,hands}=special;
  const dealer=idAt(0),multi=type==='multi';
  if(multi&&(payer===null||hands.length<2)||type==='nagashi'&&!winners.size)return null;
  const change=multi?ronPayments(table,payer,hands,table.counter):drawPayments(table,type,[...ready],[...winners]);
  const repeat=multi?hands.some(h=>h.id===dealer):type==='abort'||ready.has(dealer);
  const next=nextRound(table,{type,change,repeat});
  const title=multi?(hands.length===2?'一炮双响':'一炮三响'):drawNames[type];
  const detail=multi?table.names[payer]+' 放铳':type==='abort'?'连庄':type==='nagashi'?winners.size+' 家达成':
    ready.size===0?'全员未听':ready.size===players()?'全员听牌':ready.size+' 家听牌';
  return {title,detail,next}
}
function specialPage(){
  if(table.finished)return rankings();
  special??=newSpecial();
  const {type,ready,winners,payer,hands}=special;
  const person=id=>`<b class="wind${seatOf(id)===0?' east':''}">${seats[seatOf(id)]}</b><span>${esc(table.names[id])}</span>`;
  const pick=(action,id,on,locked=false)=>btn(action+':'+id,person(id)+icon('check'),'pick-player',
    `aria-pressed="${on}" ${locked?'disabled':''}`);
  const choices=(action,selected,locked=[])=>`<div class="player-choices">${table.names.map((_,id)=>pick(action,id,selected.has(id),locked.includes(id))).join('')}</div>`;
  let form='';
  if(type==='draw')form='<h3>听牌玩家</h3>'+choices('ready',ready,table.pool);
  if(type==='abort')form='<p class="sub draw-note">连庄，本场加一，供托保留。</p>';
  if(type==='nagashi'){
    const dealer=idAt(0);
    form='<h3>达成玩家</h3>'+choices('nagashi',winners)+
      `<label class="dealer-ready"><input type="checkbox" id="dealerReady" ${ready.has(dealer)?'checked':''} ${table.pool.includes(dealer)?'disabled':''}>庄家听牌</label>`
  }
  if(type==='multi'){
    form='<h3>放铳方</h3>'+choices('payer',new Set([payer]));
    if(payer!==null)form+='<h3>荣和玩家</h3>'+table.names.map((name,id)=>{
      if(id===payer)return '';
      const h=hands.find(x=>x.id===id);
      return `<div class="ron-row">
        <div class="ron-name">${person(id)}${h?'<small>'+esc(h.label)+'</small>':''}</div>
        ${h?icoBtn('ronDrop:'+id,'close','移除'+esc(name)):''}
        ${btn('ronHand:'+id,icon('hand')+'手牌','soft'+(h?.tiles?' mint':''),'aria-label="'+esc(name)+' 手牌"')}
        ${btn('ronEdit:'+id,icon('calc')+'符番','soft'+(h&&!h.tiles?' mint':''),'aria-label="'+esc(name)+' 符番"')}
      </div>`
    }).join('')
  }
  const result=specialResult(),next=result?.next;
  const preview=next?table.names.map((name,id)=>{
    const change=next.scores[id]-table.scores[id];
    return `<div class="transfer"><span class="transfer-name">${person(id)}</span><b class="${change>0?'plus':change<0?'minus':'sub'}">${diff(change)}</b><strong>${num(next.scores[id])}</strong></div>`
  }).join(''):'';
  const follow=next?.finished?'对局结束':next?'下局 '+roundName(next.round)+' · '+next.counter+' 本场':'';
  const empty=type==='nagashi'?'选择达成玩家':payer===null?'选择放铳方':'至少录入两家荣和';
  return `<div class="layout special"><section class="entry">
    <div class="row head match-head">${roundHeading()}${btn('resetSpecial',icon('undo')+'重置','text')}</div>
    ${type==='multi'?'':segmented('special',Object.entries(drawNames),type)}
    ${form}</section><section class="result">
    <div class="row head"><h2>${family()}收支</h2><small>${follow}</small></div>
    ${next?`<div class="transfer transfer-head"><span>玩家</span><span>增减</span><span>结算后</span></div>${preview}`:`<div class="empty sub">${empty}</div>`}
    ${btn('settleSpecial',icon('book')+'确认记分','primary wide',next?'':'disabled')}
    </section></div>`
}
function settleSpecial(){
  const result=specialResult();
  if(!result||table.finished)return;
  const {title,detail,next}=result;
  logAction(title,detail,{type:special.type});
  finishHand(next)
}
function toggleSpecial(key,id){
  const set=key==='ready'?special.ready:special.winners;
  if(key==='ready'&&table.pool.includes(id))return;
  if(set.has(id))set.delete(id);else set.add(id)
}
// Keep the ordinary calculator intact while using its tile editor for one winner.
function openRonHand(id){
  const saved=special.hands.find(h=>h.id===id);
  const other=special.hands.find(h=>h.id!==id&&h.tiles);
  ronSession={id,win:other?.tiles.a.at(-1),previous:{hand,p,historyStack,chiPicks,mode,demo}};
  hand=saved?.tiles?structuredClone(saved.tiles):fresh([]);
  p={...defaults(),...saved?.flags,seat:seatOf(id),from:seatOf(special.payer),counter:0,sticks:0};
  if(!saved?.tiles&&table.pool.includes(id))p.riichi=1;
  mode='hand';historyStack=[];chiPicks=[];demo=false
}
function closeRonHand(){
  ({hand,p,historyStack,chiPicks,mode,demo}=ronSession.previous);
  ronSession=null
}
function ronHandScore(){
  const win=ronSession.win;
  if(win&&count()===14&&hand.a.at(-1)!==win)return {error:'和牌应为'+label(win)+'，请重新选和牌'};
  return score(hand,p)
}
function saveRonHand(){
  const result=ronHandScore();
  if(result.error)throw Error(result.error);
  const {riichi,ippatsu,kong,last}=p;
  saveWinner({id:ronSession.id,base:result.defen,label:scoreLabel(result),
    tiles:structuredClone(hand),flags:{riichi,ippatsu,kong,last}});
  closeRonHand()
}
function saveWinner(item){
  special.hands=special.hands.filter(h=>h.id!==item.id).concat(item)
}
function ronHandHeader(){
  const name=esc(table.names[ronSession.id]);
  const win=ronSession.win;
  return `<div class="ron-header">${btn('backToMulti',icon('next')+'一炮多响','text')}
    <strong>${name} 荣和</strong>${win?'<span>和牌 '+tileFace(win)+'</span>':''}</div>`
}
// Each winner enters only their own ron value. Sticks and counters are applied once at settlement.
function ronEdit(id){
  const h=special.hands.find(item=>item.id===id);
  const grid=(kind,values,current)=>`<div class="numbers">${values.map(n=>btn(kind+':'+n,n===13?'13+':n,'',`aria-pressed="${current===n}"`)).join('')}</div>`;
  popup(esc(table.names[id])+' 荣和',`<div id="ronInput" data-player="${id}">
    <h3>番数</h3>${grid('ronHan',Array.from({length:13},(_,i)=>i+1),h?.han)}
    <div id="ronFu"><div class="row"><h3>符数</h3>${btn('fuGuide',icon('info')+'怎么算符','text')}</div>${grid('ronFu',[25,30,40,50,60,70,80,90,100,110],h?.fu??30)}</div>
    <div class="row"><span class="sub">基本得点</span><b id="ronValue"></b></div>
    </div>`,btn('close','取消','soft')+btn('saveRon','保存','primary','id="saveRon"'));
  ronValue()
}
function ronValue(){
  const value=key=>Number($('#ronInput [data-act^="'+key+':"][aria-pressed=true]')?.dataset.act.split(':')[1]);
  const id=+$('#ronInput').dataset.player,h=value('ronHan'),f=value('ronFu');
  $('#ronFu').hidden=h>=5;
  const r=h&&quickScore(h,f,{seat:seatOf(id),size:players(),counter:0,sticks:0,self:false});
  $('#saveRon').disabled=!r||!!r.error;
  $('#ronValue').textContent=!r?'—':r.error?'请调整符番':num(r.defen)+' 点';
  if(!r||r.error)return;
  return {id,han:h,fu:f,base:r.defen,label:h>=5?limitName(r):h+' 番 '+f+' 符'}
}
function selectOption(target){
  for(const button of target.parentElement.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button===target))
}
