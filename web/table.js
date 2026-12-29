'use strict';
function ledger(){
  return `${table.finished?rankings():`<div class="row head match-head">${roundHeading()}<div class="actions">${btn('multi','一炮多响','soft')+btn('draw','流局','soft')}</div></div>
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
function finishHand(next){
  Object.assign(table,next);resetDesk();persist()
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
    table=initialTable(format,+points.value,size);resetDesk()
  }
  table.names=names;persist();closeModal()
}
function revert(){
  const item=table.log.pop();if(!item)return;
  Object.assign(table,{carry:0,finished:false},item.before);resetDesk();persist()
}
