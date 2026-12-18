'use strict';
// Each entry lists closed and open han. Zero means unavailable after calling.
const yakuList={
  立直:[1,0],一发:[1,0],门前清自摸和:[1,0],断幺九:[1,1],平和:[1,0],一杯口:[1,0],
  白:[1,1],发:[1,1],中:[1,1],自风:[1,1],场风:[1,1],七对子:[2,0],
  三色同顺:[2,1],一气通贯:[2,1],对对和:[2,2],三暗刻:[2,2],混一色:[3,2],清一色:[6,5],
  两立直:[2,0],海底摸月:[1,1],河底捞鱼:[1,1],岭上开花:[1,1],抢杠:[1,1],
  三色同刻:[2,2],三杠子:[2,2],混老头:[2,2],小三元:[2,2],混全带幺九:[2,1],纯全带幺九:[3,2],二杯口:[3,0]
};
const limits={
  国士无双:[1,0],国士十三面:[2,0],四暗刻:[1,0],四暗刻单骑:[2,0],大三元:[1,1],
  小四喜:[1,1],大四喜:[2,2],字一色:[1,1],绿一色:[1,1],清老头:[1,1],四杠子:[1,1],
  九莲宝灯:[1,0],纯正九莲:[2,0],天和:[1,0],地和:[1,0]
};
const conflicts=[
 ['立直','两立直'],['混一色','清一色'],['一杯口','二杯口'],['小四喜','大四喜'],['四暗刻','四暗刻单骑'],
 ['天和','地和'],['国士无双','国士十三面'],['九莲宝灯','纯正九莲'],
 ['海底摸月','河底捞鱼','岭上开花','抢杠'],['一发','岭上开花'],['一发','抢杠'],
 ['混全带幺九','纯全带幺九','混老头','断幺九'],
 ...['白','发','中','自风','场风','小三元','混老头','混全带幺九'].map(x=>[x,'断幺九']),
 ...['白','发','中','自风','场风','小三元','混全带幺九'].map(x=>[x,'清一色']),
 ...['白','发','中','自风','场风','对对和','小三元','三暗刻','三杠子','三色同刻','混老头','岭上开花'].map(x=>[x,'平和']),
 ...['白','发','中','自风','场风','平和','一杯口','二杯口','三色同顺','一气通贯','对对和','三暗刻','三色同刻','三杠子','小三元','混全带幺九','纯全带幺九','岭上开花'].map(x=>[x,'七对子'])
];
const bySelf=['海底摸月','岭上开花','天和','地和','四暗刻'],byRon=['河底捞鱼','抢杠'];
const qState={byRole:false,open:false,fu:40,chosen:new Set(),bonus:[0,0,0,0],more:false,limits:false};
const automatic='门前清自摸和';
function canRiichi(){return qState.chosen.has('立直')||qState.chosen.has('两立直')}
function clearYaku(){
  qState.chosen.clear();qState.bonus=[0,0,0,0]
}
function setQuickWin(self){
  if(p.self!==self)p.kong=false;
  p.self=self;
  for(const name of self?byRon:bySelf)qState.chosen.delete(name);
}
function trimRoles(){
  if(qState.open)for(const y of qState.chosen){
    if(!(yakuList[y]||limits[y])[1])qState.chosen.delete(y)
  }
  if(!canRiichi()){qState.bonus[2]=0;qState.chosen.delete('一发')}
  if(p.seat===0)qState.chosen.delete('地和');else qState.chosen.delete('天和')
}
function toggleRole(name){
  const {chosen,open}=qState;
  if(name===automatic){
    if([...chosen].some(y=>y in limits)){clearYaku();setQuickWin(true)}
    else setQuickWin(!p.self);
    return
  }
  if(chosen.has(name)){chosen.delete(name);trimRoles();return}
  if(!(yakuList[name]||limits[name])[+open])return;
  if(name in limits){
    if(![...chosen].some(y=>y in limits))clearYaku()
  }else for(const y of chosen)if(y in limits)chosen.delete(y);
  for(const group of conflicts)if(group.includes(name))for(const y of group)chosen.delete(y);
  if(bySelf.includes(name))setQuickWin(true);
  if(byRon.includes(name))setQuickWin(false);
  if(name==='一发'&&!canRiichi())chosen.add('立直');
  chosen.add(name);trimRoles()
}
function tally(){
  const {open,chosen,bonus}=qState;
  const yakuman=[...chosen].reduce((sum,y)=>sum+(limits[y]?.[+open]||0),0);
  const base=[...chosen].reduce((sum,y)=>sum+(yakuList[y]?.[+open]||0),p.self&&!open?1:0);
  const fixed=chosen.has('七对子')?25:chosen.has('平和')?(p.self?20:30):null;
  return {base,yakuman,han:base+bonus[0]+bonus[1]+(canRiichi()?bonus[2]:0)+(three()?bonus[3]:0),fixed}
}
function selectedScore(params){
  if(!qState.byRole)return quickScore(han,fu,params);
  const total=tally();
  if(total.yakuman)return quickScore(13,0,params,total.yakuman);
  if(!total.base)return {error:total.han?'只有宝牌不能和牌':'请选择役种'};
  return quickScore(total.han,total.fixed??qState.fu,params)
}
function roleGrid(names,table,total){
  return '<div class="role-grid">'+names.map(name=>{
    const value=table[name][+qState.open];
    const chosen=name===automatic?p.self&&!qState.open&&!total.yakuman:qState.chosen.has(name);
    const disabled=!value||name==='天和'&&p.seat!==0||name==='地和'&&p.seat===0;
    const text=({门前清自摸和:'门前自摸',自风:'自风 · '+seats[p.seat],场风:'场风 · '+seats[p.wind]})[name]||name;
    const mark=!value?'仅门清':disabled?(name==='天和'?'仅庄家':'仅闲家'):table===limits?(value===2?'双倍':'役满'):value+' 番';
    return btn('role:'+name,'<span>'+text+'</span><small>'+mark+'</small>','role','aria-pressed="'+chosen+'" '+(disabled?'disabled':''))
  }).join('')+'</div>'
}
function roleInputs(total){
  const {open,bonus}=qState;
  const names=Object.keys(yakuList).filter(y=>!three()||y!=='三色同顺');
  const picked=ys=>ys.filter(y=>qState.chosen.has(y)).length;
  const fold=(k,title,items,table)=>`<details data-fold="${k}" ${qState[k]?'open':''}><summary>${title}<span>${picked(items)?'已选 '+picked(items):''}${icon('down')}</span></summary>${roleGrid(items,table,total)}</details>`;
  const max=[20,three()?2:3,20,4];
  const counters=['宝牌','赤宝牌','里宝牌','拔北'].slice(0,three()?4:3).map((title,i)=>`<div><span>${title}</span><div class="stepper">${icoBtn('dec:'+i,'minus','减少'+title,bonus[i]===0)}<b>${bonus[i]}</b>${icoBtn('inc:'+i,'plus','增加'+title,bonus[i]>=max[i]||(i===2&&!canRiichi()))}</div></div>`).join('');
  return `<div class="row role-top">${segmented('openness',[[0,'门清'],[1,'副露']],+open)}
    <div class="actions"><b>${total.yakuman?(total.yakuman===1?'役满':total.yakuman+' 倍役满'):'合计 '+total.han+' 番'}</b>${btn('resetRoles','清空','text')}</div></div>
    ${roleGrid(names.slice(0,18),yakuList,total)}
    ${fold('more','其他役种',names.slice(18),yakuList)}
    ${fold('limits','役满',Object.keys(limits),limits)}
    ${total.yakuman?'':'<div class="bonuses">'+counters+'</div>'}`
}
function quickInputs(){
  const byRole=qState.byRole,total=tally();
  const grid=(key,list,val)=>`<div class="numbers">${list.map(n=>btn(key+':'+n,n===13?'13+':n,'','aria-pressed="'+(n===val)+'"')).join('')}</div>`;
  const full=byRole?total.yakuman||total.han>=5:han>=5;
  const fixed=byRole&&total.fixed;
  const fuContent=full?'<p class="sub">满贯及以上无需输入符数</p>':fixed?
    '<p class="auto-fu">'+(fixed===25?'七对子':p.self?'平和自摸':'平和荣和')+' · '+fixed+' 符</p>':
    grid('fu',byRole?[30,40,50,60,70,80,90,100,110]:[20,25,30,40,50,60,70,80,90,100,110],byRole?qState.fu:fu);
  return `<div class="row head"><h2>番数</h2>${segmented('inputMode',[[0,'直接选番'],[1,'选役种']],+byRole)}</div>
    ${byRole?roleInputs(total):grid('han',Array.from({length:13},(_,i)=>i+1),han)}
    <div class="row fu-head"><h2>符数</h2>${btn('fuGuide',icon('info')+'怎么算符','text')}</div>${fuContent}`
}
function fuGuide(){
  const row=(name,text)=>'<div class="line"><span>'+name+'</span><b>'+text+'</b></div>';
  const rows=[['明刻',2,4],['暗刻',4,8],['明杠',8,16],['暗杠',16,32]];
  popup('怎么算符',`<div class="fu-guide">
    <p class="formula">从 20 符起算，加完后向上取整到十位。</p>
    <h3>先看特殊牌型</h3>
    ${row('七对子','固定 25 符')+row('平和自摸','20 符')+row('平和荣和','30 符')+row('副露荣和，只有底符','30 符')}
    <h3>和牌方式和听牌</h3>
    ${row('门清荣和','+10 符')+row('自摸（平和除外）','+2 符')+row('边张、嵌张或单骑','+2 符')+row('两面或双碰','+0 符')}
    <h3>雀头</h3>
    ${row('白、发、中、场风或自风','+2 符')+row('场风和自风相同的风牌','+4 符')}
    <h3>刻子和杠子</h3>
    <table><thead><tr><th>面子</th><th>二至八</th><th>一、九和字牌</th></tr></thead><tbody>${rows.map(([name,a,b])=>`<tr><td>${name}</td><td>+${a}</td><td>+${b}</td></tr>`).join('')}</tbody></table>
    <p class="sub">顺子不加符。荣和凑成的刻子按明刻算，暗杠仍算门清。</p>
    <h3>举个例子</h3>
    <p>立直后荣和，有一组五万暗刻，手里的四筒和六筒等五筒，其余为顺子和普通雀头。</p>
    <p class="formula">底符 20 ＋ 荣和 10 ＋ 暗刻 4 ＋ 嵌张 2<br>共 36 符，按 <b>40 符</b> 结算。</p>
  </div>`,btn('close','知道了','primary'))
}
document.addEventListener('toggle',e=>{
  if(e.target.dataset?.fold)qState[e.target.dataset.fold]=e.target.open
},true);
