'use strict';
const seats=['东','南','西','北'];
const typeName={m:'万',p:'筒',s:'索',z:'字'};
const palette=Object.keys(typeName).map(s=>[...(s==='z'?'1234567':'1234567890')].map(n=>s+n));
const tiles=palette.flat();
const label=t=>t[0]==='z'?' 东南西北白发中'[t[1]]:(t[1]==='0'?'赤五':' 一二三四五六七八九'[t[1]])+typeName[t[0]];
const normal=t=>t.replace('0','5');
const sorted=list=>list.slice().sort((a,b)=>tiles.indexOf(normal(a))-tiles.indexOf(normal(b)));
function parseTiles(code){
  const raw=code.toLowerCase().replace(/\s/g,'');
  if(!/^(\d+[mpsz])+$/.test(raw))throw Error('请按数字加花色输入，如 123m456p789s11z');
  const a=Array.from(raw.matchAll(/(\d+)([mpsz])/g)).flatMap(([,ns,s])=>[...ns].map(n=>s+n));
  if(a.length>14||a.some(t=>!tiles.includes(t))) throw Error('最多 14 张，字牌用 1–7 表示');
  return a;
}
function encode(a){
  return a.reduce((r,t,i)=>r+t[1]+(a[i+1]?.[0]===t[0]?'':t[0]),'');
}
function badTile(all){
  for(const t of all){
    if(all.filter(x=>normal(x)===normal(t)).length>4)return label(normal(t))+'最多四张';
    if(t[1]==='0'&&all.filter(x=>x===t).length>1)return label(t)+'最多一张';
  }
}
function meld(type,list,called=0){
  const a=sorted(list),n=+normal(a[0])[1];
  if(type==='chi'){
    if(a.length!==3||a[0][0]==='z'||!a.every((t,i)=>normal(t)===a[0][0]+(n+i)))throw Error('吃牌须为同花色的顺子');
  }else if(a.length!==(type==='pon'?3:4)||a.some(t=>normal(t)!==normal(a[0])))throw Error('碰、杠须为相同的牌');
  const code=a[0][0]+a.map((t,i)=>t[1]+(type==='chi'&&i===called?'-':'')).join('')+(['pon','kan'].includes(type)?'-':'');
  return {type,list:a,code};
}
function chiChoices(t){
  if(t[0]==='z')return [];
  const suit=t[0],n=+normal(t)[1],result=[];
  for(let start=Math.max(1,n-2);start<=Math.min(7,n);start++){
    const list=[0,1,2].map(i=>start+i===n?t:suit+(start+i));
    result.push(meld('chi',list,n-start));
    if(n!==5&&list.includes(suit+'5')){
      result.push(meld('chi',list.map(x=>x===suit+'5'?suit+'0':x),n-start));
    }
  }
  return result;
}
function basic(han,fu){
  return han>=13?8000:han>=11?6000:han>=8?4000:han>=6?3000:han>=5?2000:Math.min(2000,fu*2**(han+2));
}
function quickScore(h,f,p,yakuman=0){
  if(h<5&&((f===20&&(!p.self||h<2))||(f===25&&h<(p.self?3:2))))return {error:'这组符番不成立，请调整符数或和牌方式'};
  const size=p.size??4,extra=p.counter*(size-1)*100;
  const base=yakuman?8000*yakuman:basic(h,f),round=n=>Math.ceil(n/100)*100,fenpei=Array(size).fill(0);
  if(p.self)fenpei.forEach((v,i)=>{if(i!==p.seat)fenpei[i]=-round(base*(i===0||p.seat===0?2:1))-p.counter*100});
  if(p.self)fenpei[p.seat]=-fenpei.reduce((x,y)=>x+y,0)+p.sticks*1000;
  else{
    const payment=round(base*(p.seat===0?6:4))+extra;
    if(p.from!=null)fenpei[p.from]=-payment;
    fenpei[p.seat]=payment+p.sticks*1000
  }
  return {fanshu:h,fu:f,damanguan:yakuman,fenpei,defen:fenpei[p.seat]-p.sticks*1000-extra};
}
const sanmaTile=t=>!/^m[02-8]$/.test(t);
function sanmaError(h){
  if(h.sets.some(s=>s.type==='chi'))return '三麻不能吃牌';
  const all=[...h.a,...h.sets.flatMap(s=>s.list),...h.dora,...h.ura];
  if(!all.every(sanmaTile))return '三麻万子只用一万和九万';
  if(all.filter(t=>t==='z4').length+(h.kita||0)>4)return '北风最多四张';
}
function score(hand,p){
  const {a,sets,dora,ura}=hand;
  const three=p.size===3;
  const ruleError=three&&sanmaError(hand);
  if(ruleError)return {error:ruleError};
  const count=a.length+sets.length*3;
  const invalid=badTile([...a,...sets.flatMap(m=>m.list),...dora,...(p.riichi?ura:[])]);
  if(invalid)return {error:invalid};
  if(count!==14)return {error:'还需 '+(14-count)+' 张牌',partial:true};
  const win=a.at(-1);
  const player=MJ.Hand.fromString(a.slice(0,-1).join('')+sets.map(m=>','+m.code).join(''));
  if(player._fulou.length!==sets.length)return {error:'请检查副露'};
  if(p.self)player.zimo(win);
  // Convert a 1m indicator to the four-player engine's indicator for 9m.
  const indicators=list=>three?list.map(t=>t==='m1'?'m8':t):list;
  const param=MJ.hule_param({menfeng:p.seat,zhuangfeng:p.wind,lizhi:p.riichi,yifa:p.riichi&&p.ippatsu,
    baopai:indicators(dora),fubaopai:p.riichi?indicators(ura):[],changbang:p.counter,lizhibang:p.sticks,
    haidi:p.last?(p.self?1:2):0,qianggang:!p.self&&p.kong,lingshang:p.self&&p.kong});
  // The engine requires a discard direction even for an unassigned ron preview.
  const direction=p.from==null?'+':' +=-'[(p.from-p.seat+4)%4];
  const r=MJ.hule(player,p.self?null:win+direction,param);
  if(!r)return {error:'还没和牌，检查牌型和最后一张牌'};
  if(!r.defen)return {error:'无役，宝牌不能单独和牌',complete:true};
  if(three){
    const north=r.damanguan?0:hand.kita||0;
    const bonus=north*[...dora,...(p.riichi?ura:[])].filter(t=>t==='z3').length;
    if(north)r.hupai.push({name:'拔北',fanshu:north});
    if(bonus)r.hupai.push({name:'拔北加宝',fanshu:bonus});
    const points=quickScore((r.fanshu??13)+north+bonus,r.fu,p,r.damanguan);
    return {...r,...points}
  }
  if(!p.self&&p.from==null)r.fenpei=r.fenpei.map((v,i)=>i===p.seat?v:0);
  return r;
}
const names={'ダブル立直':'两立直','一発':'一发','門前清自摸和':'门前清自摸和','ドラ':'宝牌','赤ドラ':'赤宝牌','裏ドラ':'里宝牌','嶺上開花':'岭上开花','槍槓':'抢杠','対々和':'对对和','七対子':'七对子','河底撈魚':'河底捞鱼','純正九蓮宝燈':'纯正九莲宝灯','九蓮宝燈':'九莲宝灯','一気通貫':'一气通贯','緑一色':'绿一色','四暗刻単騎':'四暗刻单骑','国士無双十三面':'国士无双十三面','国士無双':'国士无双','一盃口':'一杯口','二盃口':'二杯口','混全帯幺九':'混全带幺九','純全帯幺九':'纯全带幺九'};
const yakuName=s=>names[s]||s.replace('場風','场风').replace('自風','自风').replace('東','东').replace('發','发').replace('翻牌','役牌').replace('槓','杠').replace('順','顺').replace('頭','头');
// Show shape completions even if the user still needs to set a win condition.
function waitingTiles(h,params){
  if(h.a.length+3*h.sets.length!==13)return [];
  return tiles.filter(t=>{
    const result=score({...h,a:[...h.a,t]},params);
    return !result.error||result.complete
  })
}
function fuParts(r,p){
  if(r.fu===25)return [['七对子',25]];
  if(!r.fu)return [];
  const parts=[['底符',20]],gs=r.groups;
  const closed=!gs.some(g=>/[+=-](?!!)/.test(g));
  if(!p.self&&closed)parts.push(['门前荣和',10]);
  if(p.self&&r.fu!==20)parts.push(['自摸',2]);
  for(const [i,g] of gs.entries()){
    const ns=g.replace(/\D/g,''),n=+ns[0],special=g[0]==='z'||[1,9].includes(n);
    if(i===0){
      if(g[0]==='z'){
        if(n===p.wind+1)parts.push(['场风雀头',2]);
        if(n===p.seat+1)parts.push(['自风雀头',2]);
        if(n>=5)parts.push(['三元牌雀头',2]);
      }
      if(g.includes('!'))parts.push(['单骑',2]);
    }else if(ns[0]===ns[1]){
      const open=/[+=-]/.test(g),quad=ns.length===4;
      parts.push([(special?'幺九':'中张')+(open?'明':'暗')+(quad?'杠':'刻'),2*(special?2:1)*(open?1:2)*(quad?4:1)]);
    }else if(g.includes('!')){
      const pos=g.split('!')[0].replace(/\D/g,'').length;
      if(pos===2)parts.push(['嵌张',2]);
      if((n===1&&pos===3)||(n===7&&pos===1))parts.push(['边张',2]);
    }
  }
  const total=parts.reduce((a,b)=>a+b[1],0);
  if(total<r.fu)parts.push([total===20?'副露平和形':'向上取整',r.fu-total]);
  return parts;
}
