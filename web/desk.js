'use strict';
// The ledger holds committed scores. A desk draft belongs to a player ID, never
// a rotating wind. The stand-alone calculator has a separate, non-postable key.
const desk=$('#desk');
const drafts=new Map();
let flow='table',winner=null,method='direct',choice=null;
const usingTiles=()=>!!ronSession||method==='tiles';
const hasDeposit=()=>flow!=='solo'&&table.pool.includes(idAt(p.seat));
const seatHtml=id=>'<b class="wind'+(seatOf(id)===0?' east':'')+'">'+seats[seatOf(id)]+'</b><span>'+esc(table.names[id])+'</span>';
const draftKey=()=>flow==='solo'?'solo':winner;

function keepDraft(){
  if(flow!=='score'&&flow!=='solo')return;
  drafts.set(draftKey(),structuredClone({hand,p,mode,historyStack,chiPicks,demo,han,fu,method,choice,roles:qState,paid:hasDeposit()}));
}
function enterScore(id){
  winner=id;flow=id===null?'solo':'score';
  const saved=drafts.get(draftKey());
  if(saved){
    drafts.delete(draftKey());
    ({hand,p,mode,historyStack,chiPicks,demo,han,fu,method,choice}=saved);
    Object.assign(qState,saved.roles);
  }else{
    hand=fresh([]);historyStack=[];chiPicks=[];demo=false;mode='hand';
    method='direct';choice=null;han=0;fu=0;
    clearYaku();Object.assign(qState,{open:false,more:false,limits:false,byRole:false,fu:30});
    p=id===null?{...defaults(),wind:0,counter:0,sticks:0}:{...defaults(),seat:seatOf(id)};
  }
  if(flow==='score'&&hasDeposit()&&!saved?.paid){
    if(!isOpen()&&!p.riichi)p.riichi=1;
    if(!qState.open&&!canRiichi()&&![...qState.chosen].some(y=>y in limits))qState.chosen.add('立直');
  }
}
function setMethod(next){
  method=next;qState.byRole=next==='roles';chiPicks=[];mode='hand';trimRoles()
}
function setPayer(value){
  choice=value==='self'?'self':Number(value);
  setQuickWin(choice==='self');
}
function changeWinner(){
  const rows=table.names.map((_,i)=>btn('switchWinner:'+i,seatHtml(i),'soft','aria-pressed="'+(i===winner)+'"')).join('');
  popup('和牌玩家','<div class="player-choices">'+rows+'</div>')
}
function closeDesk(){
  if(desk.contains($('#toast')))document.body.append($('#toast'));
  if(desk.open)desk.close();
  desk.replaceChildren();flow='table';winner=null;special=null;ronSession=null
}
function resetDesk(){
  drafts.clear();closeDesk()
}
function backToTable(){
  if(ronSession){closeRonHand();return}
  keepDraft();closeDesk()
}
function startSpecial(type){
  flow=type;special=newSpecial();
  if(type==='multi')special.type='multi';
}
desk.addEventListener('cancel',e=>{e.preventDefault();backToTable();render()});

function payers(){
  const items=table.names.map((name,id)=>id===winner?'':btn('source:'+id,seatHtml(id)+'<small>放铳</small>','',
    'aria-pressed="'+(choice===id)+'" aria-label="'+esc(name)+' 放铳"')).join('');
  return '<div class="desk-payers" role="group" aria-label="自摸或放铳方" style="--n:'+players()+'">'+
    btn('source:self','自摸','','aria-pressed="'+(choice==='self')+'"')+items+'</div>'
}
function evaluateDesk(){
  if(flow==='score'&&choice===null)return {error:'选择自摸或放铳方'};
  if(method==='direct'&&(!han||han<5&&!fu))return {error:!han&&!fu?'待选符番':!han?'请选择番数':'请选择符数'};
  const params=flow==='solo'?p:{...p,seat:seatOf(winner),wind:roundWind(),counter:table.counter,
    sticks:stickCount(table),self:choice==='self',from:typeof choice==='number'?seatOf(choice):null};
  return usingTiles()?score(hand,params):selectedScore(params)
}
function confirmScore(){
  if(flow!=='score'||table.finished)return;
  const r=evaluateDesk();
  if(r.error)throw Error(r.error);
  const player=table.names[winner],self=choice==='self',payer=self?null:table.names[choice];
  const seat=seatOf(winner),gain=r.fenpei[seat];
  const next=nextRound(table,{type:self?'tsumo':'ron',change:playerSeats().map(i=>r.fenpei[i]),repeat:seat===0,counter:table.counter});
  logAction(player+(self?' 自摸':' 荣和 · '+payer+' 放铳'),diff(gain),
    {type:self?'tsumo':'ron',player,payer,amount:gain-stickCount(table)*1000,counter:table.counter});
  finishHand(next)
}
function payments(r){
  const lines=table.names.map((_,id)=>{
    const n=r.error?0:r.fenpei[seatOf(id)];
    return '<div class="transfer"><div class="transfer-name">'+seatHtml(id)+'</div><b class="'+
      (n>0?'plus':n<0?'minus':'sub')+'">'+(r.error?'—':diff(n))+'</b><strong>'+
      (r.error?'—':num(table.scores[id]+n))+'</strong></div>'
  }).join('');
  return '<div class="transfer transfer-head"><span>玩家</span><span>收支</span><span>结算后</span></div>'+lines
}
function deskPage(title,content,cls){
  return '<header><div id="desk-title">'+title+'</div><div class="actions">'+btn('reference','速查表','guide ref-open')+
    icoBtn('backToTable','close',ronSession?'返回一炮多响':'返回牌桌')+'</div></header><div class="desk-body '+cls+'">'+content+'</div>'
}
function scoreBody(){
  const solo=flow==='solo';
  if(!solo){
    // Undoing a tile must not undo a later change to the payer or the current pool.
    p.self=choice==='self';p.sticks=stickCount(table);p.counter=table.counter;
  }
  const title=(solo?'<h2>单独算分</h2>':btn('changeWinner',seatHtml(winner)+' 和牌 '+icon('down'),'desk-who'))+
    '<small>'+(solo?seats[p.wind]+'场 · '+seats[p.seat]+'家':roundName()+' · '+p.counter+' 本场 · '+p.sticks+' 供托')+'</small>';
  const setup=solo?'<div class="row desk-solo">'+segmented('win',[['ron','荣和'],['tsumo','自摸']],p.self?'tsumo':'ron')+
    btn('settings',icon('tune')+'条件','soft')+'</div>':payers();
  const methods=segmented('method',[['direct','符番'],['roles','役种'],['tiles','手牌']],method);
  const entry='<section class="entry"><div class="row desk-method">'+methods+'</div>'+(usingTiles()?tileEntry():quickInputs())+'</section>';
  const r=evaluateDesk();
  const result='<section class="result"><div aria-live="polite" class="total">'+resultTop(r)+'</div>'+
    (usingTiles()?conditions():'')+(solo?'':payments(r)+btn('confirm','确认记分','primary wide',r.error?'disabled':''))+
    (usingTiles()||solo?breakdown(r):'')+'</section>';
  return deskPage(title,setup+'<div class="layout desk-score">'+entry+result+'</div>','method-'+method)
}
function specialBody(){
  const title=flow==='multi'?'<h2>一炮多响</h2>':'<h2>流局</h2>';
  if(!ronSession)return deskPage(title,specialPage(),'desk-special');
  const r=ronHandScore();
  return deskPage(title,ronHandHeader()+'<div class="layout desk-score"><section class="entry">'+tileEntry()+
    '</section><section class="result"><div class="total">'+resultTop(r)+'</div>'+conditions()+
    btn('saveRonHand',icon('check')+'保存并返回','primary wide',r.error?'disabled':'')+breakdown(r)+'</section></div>','method-tiles')
}
function render(resetScroll=false){
  if(flow==='table'){
    $('.desk-tools').innerHTML=btn('solo',icon('calc')+'单独算分','text')+'<i></i>'+
      btn('players',icon('edit')+'玩家','soft')+(table.finished?'':btn('newTable','新对局','soft'));
    $('#panel').innerHTML=ledger();return
  }
  const offsets=['.desk-body','.entry','.result'].map(sel=>[sel,resetScroll?0:desk.querySelector(sel)?.scrollTop||0]);
  if(desk.contains($('#toast')))document.body.append($('#toast'));
  desk.innerHTML=flow==='draw'||flow==='multi'?specialBody():scoreBody();
  if(!desk.open)desk.showModal();
  for(const [sel,top] of offsets){const el=desk.querySelector(sel);if(el)el.scrollTop=top}
}
