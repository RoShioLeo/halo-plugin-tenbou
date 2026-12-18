'use strict';
function ledger(){
  return `${table.finished?rankings():`<div class="row head match-head">${roundHeading()}<div class="actions">${btn('players',icon('edit')+'玩家','soft')+btn('newTable','新对局','soft')}</div></div>
  <div class="players${three()?' three':''}">${table.names.map((name,id)=>{
    const i=seatOf(id),paid=table.pool.includes(id);
    return `<div><div class="row"><b class="wind${i===0?' east':''}">${seats[i]}</b><span>${esc(name)}</span></div><strong>${num(table.scores[id])}</strong>
    <div class="row">${btn('declare:'+id,paid?'已立直':'立直','text','aria-pressed="'+paid+'"')+btn('claim:'+i,'和牌'+icon('next'),'soft claim','aria-label="'+esc(seatName(i))+' 和牌"')}</div></div>`
  }).join('')}</div>`}
  <div class="row head"><h2>对局记录</h2>${btn('revert',icon('undo')+'撤销上一步','text',table.log.length?'':'disabled')}</div>
  <div class="records">${table.log.map((r,i)=>recordRow(r,table.log[i+1]?.before.scores??table.scores)).reverse().join('')||'<p class="sub">还没有记录</p>'}</div>`
}
// Earlier local saves only stored a display title and the winner's total gain.
function legacyAction(r){
  const ron=/^(.+) 荣和 · (.+) 放铳$/.exec(r.title);
  const tsumo=/^(.+) 自摸$/.exec(r.title);
  const riichi=/^(.+) 立直$/.exec(r.title);
  if(riichi)return {type:'riichi',player:riichi[1],amount:1000};
  const gain=Number(String(r.detail).replaceAll(',',''));
  if(!(ron||tsumo)||!Number.isFinite(gain))return null;
  return {type:ron?'ron':'tsumo',player:(ron||tsumo)[1],payer:ron?.[2],amount:gain-stickCount(r.before)*1000}
}
function recordDeltas(r,after,action){
  // Scores are stored by permanent player ID, even when seat winds rotate.
  return r.before.scores.map((before,id)=>{
    const delta=after[id]-before;
    if(!delta)return '';
    const known=delta>0||action?.type==='riichi'?action?.player:action?.payer;
    const name=r.names?.[id]??known??table.names[id];
    return `<li><span>${esc(name)}</span><b class="${delta>0?'plus':'minus'}">${diff(delta)}</b></li>`
  }).join('')
}
function recordRow(r,after){
  const action=r.action||legacyAction(r);
  const {round}=r.before;
  const counter=action?.counter??r.before.counter;
  const stage=`<span class="record-round">${roundName(round)}${counter?`<small>${num(counter)} 本场</small>`:''}</span>`;
  if(!action)return `<div class="record">${stage}<span>${esc(r.title)}</span><b>${esc(r.detail)}</b></div>`;
  if(action.type==='multi'||drawNames[action.type]){
    const rows=recordDeltas(r,after,action);
    const content=`${stage}<span class="record-flow">${esc(r.title)}</span><span class="record-points special-detail">${esc(r.detail)}</span>`;
    if(!rows)return `<div class="record-entry"><div class="record">${content}</div></div>`;
    return `<details class="record-entry"><summary class="record">${content}${icon('down')}</summary><ul class="record-deltas">${rows}</ul></details>`
  }
  const {type,player,payer,amount}=action;
  const deposit=type==='riichi',pool=deposit?0:stickCount(r.before)*1000;
  const name=s=>`<b title="${esc(s)}">${esc(s)}</b>`;
  const flow=type==='ron'?name(payer)+icon('flow')+name(player):
    name(player)+'<small>'+(deposit?'立直':'自摸')+'</small>';
  const extra=pool?`<small>含供托 ${num(pool)} 点</small>`:'';
  return `<details class="record-entry">
    <summary class="record">${stage}<span class="record-flow">${flow}</span>
      <span class="record-points"><b>${deposit?'−':''}${num(amount+pool)}</b> 点${extra}</span>${icon('down')}
    </summary>
    <ul class="record-deltas">${recordDeltas(r,after,action)}</ul>
  </details>`
}
function logAction(title,detail,action){
  const {scores,pool,round,counter,carry,finished}=table;
  table.log.push({title,detail,action,names:[...table.names],round:roundName()+' '+(action.counter??counter)+' 本场',before:{round,counter,carry,finished,scores:[...scores],pool:[...pool]}})
}
function declare(id){
  if(table.pool.includes(id))throw Error('这家已立直，可用撤销上一步更正');
  if(table.scores[id]<1000)throw Error('点数不足 1,000');
  logAction(table.names[id]+' 立直','−1,000',{type:'riichi',player:table.names[id],amount:1000});
  table.scores[id]-=1000;table.pool.push(id);p.sticks=stickCount(table);special=null;persist()
}
function tableSettings(){
  // The hand starts with the table counter. Keep any manual correction until confirmation.
  return {...p,wind:roundWind(),sticks:stickCount(table)};
}
function resetScoring(seat=1){
  p={...defaults(),seat};
  hand=fresh([]);demo=false;mode='hand';historyStack=[];chiPicks=[];
  clearYaku();qState.open=false;qState.fu=40;han=3;fu=40
}
function claim(seat){
  // Returning to the same player keeps unfinished input. Never reuse another player's tiles.
  if(p.seat!==seat||demo)resetScoring(seat);
  p=tableSettings();
  if(table.pool.includes(idAt(seat))){
    if(!isOpen()&&!p.riichi)p.riichi=1;
    if(!qState.open&&!canRiichi()&&![...qState.chosen].some(y=>y in limits))qState.chosen.add('立直')
  }
  mode='hand';chiPicks=[];page=0
}
function settlement(){
  const params=tableSettings();
  const payer=modal.querySelector('input[name="payer"]:checked');
  if(!p.self&&payer&&playerSeats().includes(+payer.value)&&+payer.value!==p.seat)params.from=+payer.value;
  const r=page===0?score(hand,params):selectedScore(params);
  return {params,r}
}
function settlementRow(w,i){
  const name=esc(table.names[idAt(i)]);
  const radio=p.self?'':`<input type="radio" name="payer" value="${i}" aria-label="${w}家 ${name} 放铳">`;
  const tag=p.self?'div':'label';
  return `<${tag} class="transfer" data-seat="${i}">
    <span class="transfer-name">${radio}<b>${w}</b><span title="${name}">${name}</span></span>
    <span class="delta">—</span><strong>—</strong>
  </${tag}>`
}
function refreshSettlement(){
  const {params,r}=settlement();
  const ready=!r.error&&(p.self||params.from!=null);
  $('#confirmScore').disabled=!ready;
  if(r.error)return;
  $('#winnerGain').textContent=diff(r.fenpei[p.seat]);
  $('#winnerTotal').textContent='结算后 '+num(table.scores[idAt(p.seat)]+r.fenpei[p.seat]);
  modal.querySelectorAll('.transfer[data-seat]').forEach(row=>{
    const i=+row.dataset.seat,delta=r.fenpei[i];
    const cell=row.querySelector('.delta');
    cell.textContent=ready?diff(delta):'—';
    cell.classList.toggle('minus',ready&&delta<0);
    row.querySelector('strong').textContent=ready?num(table.scores[idAt(i)]+delta):'—'
  })
}
function record(){
  const params=tableSettings();
  const r=page===0?score(hand,params):selectedScore(params);
  if(r.error)throw Error('按当前对局无法和牌，请检查场风和役种');
  const changed=p.wind!==params.wind||p.sticks!==params.sticks;
  const name=esc(table.names[idAt(p.seat)]);
  popup('记入对局',`<section class="settlement">
    <div class="round-info">${roundName()} · ${params.counter} 本场${params.counter?'（+'+num(params.counter*(players()-1)*100)+'）':''} · 供托 ${params.sticks} 根</div>
    <div class="winner-summary">
      <div class="winner-name"><b>${seats[p.seat]}</b><strong title="${name}">${name}</strong><span>${p.self?'自摸':'荣和'}</span></div>
      <strong id="winnerGain"></strong>
      <span>${scoreLabel(r)}</span><span id="winnerTotal"></span>
    </div>
    <div id="changes" ${p.self?'':'role="radiogroup" aria-label="选择放铳方"'}>
      <div class="transfer transfer-head"><span>${p.self?'支付方':'选择放铳方'}</span><span>收支</span><span>结算后</span></div>
      ${playerSeats().filter(i=>i!==p.seat).map(i=>settlementRow(seats[i],i)).join('')}
    </div>
    ${changed?'<p class="sub">按当前对局的场风和供托结算。</p>':''}
  </section>`,btn('close','取消','soft')+btn('confirm','确认记分','primary','id="confirmScore" disabled'));
  $('#changes').onchange=refreshSettlement;
  refreshSettlement()
}
function confirmScore(){
  const {params,r}=settlement();
  if(!params.self&&params.from==null)throw Error('请选择放铳方');
  if(r.error)throw Error(r.error);
  const player=table.names[idAt(p.seat)],payer=p.self?null:table.names[idAt(params.from)];
  const gain=r.fenpei[p.seat];
  logAction(player+(p.self?' 自摸':' 荣和 · '+payer+' 放铳'),diff(gain),
    {type:p.self?'tsumo':'ron',player,payer,amount:gain-params.sticks*1000,counter:params.counter});
  finishHand(nextRound(table,{type:p.self?'tsumo':'ron',change:playerSeats().map(i=>r.fenpei[i]),repeat:p.seat===0,counter:params.counter}))
}
function finishHand(next){
  Object.assign(table,next);special=null;persist();if(modal.open)closeModal();resetScoring();page=2
}
function playerSetup(reset){
  const config=reset?`<div class="match-config">
    <div><span>对局人数</span>${segmented('size',[[4,'四人'],[3,'三人']],players())}</div>
    <div><span>对局模式</span>${segmented('format',Object.entries(formats),table.format)}</div>
    <label>起始点数<input id="startPoints" type="number" inputmode="numeric" min="1000" max="99900" step="100" value="${table.start}" required></label>
  </div>`:'';
  popup(reset?'新对局':'玩家名称',`${config}<div class="fields">${seats.map((s,id)=>`<label ${id>=players()?'hidden':''}>${reset?s:seats[seatOf(id)]}家<input id="player${id}" maxlength="12" value="${esc(table.names[id]??'玩家 D')}"></label>`).join('')}</div>${reset&&table.log.length?'<p class="sub">开始后将清空当前对局记录。</p>':''}`,btn('saveNames:'+(reset?1:0),reset?'开始新对局':'保存','primary'))
}
function saveNames(reset){
  const size=$('#player3').parentElement.hidden?3:4;
  const names=seats.slice(0,size).map((w,i)=>$('#player'+i).value.trim()||'玩家 '+'ABCD'[i]);
  if(new Set(names).size!==size)throw Error('请使用不同的玩家名称');
  if(reset){
    const points=$('#startPoints');
    if(!points.reportValidity())return;
    const format=$('.match-config [data-act^="format:"][aria-pressed=true]').dataset.act.split(':')[1];
    table=initialTable(format,+points.value,size);special=null;resetScoring();page=2
  }
  table.names=names;persist();closeModal()
}
function revert(){
  const item=table.log.pop();if(!item)return;
  Object.assign(table,{carry:0,finished:false},item.before);special=null;resetScoring();persist()
}
