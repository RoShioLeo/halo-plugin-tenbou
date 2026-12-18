'use strict';
const formats={east:'东风战',half:'半庄战'};
const drawNames={draw:'荒牌流局',abort:'途中流局',nagashi:'流局满贯'};
const initialTable=(format='half',start=25000,size=4)=>({
  names:['玩家 A','玩家 B','玩家 C','玩家 D'].slice(0,size),scores:Array(size).fill(start),
  format,start,round:0,counter:0,pool:[],carry:0,finished:false,log:[]
});
const stickCount=t=>(t.carry??0)+t.pool.length;
const lastRound=t=>t.scores.length*(t.format==='east'?1:2)-1;
const standings=t=>t.scores.map((_,i)=>i).sort((a,b)=>t.scores[b]-t.scores[a]||a-b);

// All match-level arrays use player IDs, independent of the rotating winds.
function drawPayments(t,type,ready,winners){
  const size=t.scores.length,change=Array(size).fill(0),dealer=t.round%size;
  if(type==='abort')return change;
  if(type==='nagashi'){
    for(const winner of winners){
      for(let id=0;id<size;id++){
        if(id===winner)continue;
        const cost=id===dealer||winner===dealer?4000:2000;
        change[id]-=cost;change[winner]+=cost
      }
    }
    return change
  }
  const n=ready.length,total=(size-1)*1000;
  return !n||n===size?change:change.map((_,id)=>ready.includes(id)?total/n:-total/(size-n))
}
function ronPayments(t,payer,hands,counter){
  const size=t.scores.length,change=Array(size).fill(0);
  const ids=[payer,...hands.map(h=>h.id)];
  if(hands.length<1||new Set(ids).size!==ids.length||ids.some(id=>!Number.isInteger(id)||id<0||id>=size))
    throw Error('请检查和牌者和放铳方');
  const order=id=>(id-payer+size)%size;
  const first=hands.reduce((a,b)=>order(a.id)<order(b.id)?a:b).id;
  for(const {id,base} of hands){
    const payment=base+(id===first?counter*100*(size-1):0);
    change[payer]-=payment;change[id]+=payment
  }
  change[first]+=stickCount(t)*1000;
  return change
}
function nextRound(t,{type,change,repeat,counter=t.counter}){
  const drawn=Object.hasOwn(drawNames,type);
  const scores=t.scores.map((s,i)=>s+change[i]);
  const leader=standings({scores})[0],last=lastRound(t);
  const size=scores.length,target=scores[leader]>=(size===3?40000:30000);
  let finished=scores.some(s=>s<0);
  if(type!=='abort'&&t.round>=last){
    if(t.round===last)finished||=target&&(!repeat||leader===t.round%size);
    else finished||=(target&&!(type==='multi'&&repeat&&leader!==t.round%size))||t.round>=last+size
  }
  const sticks=drawn?stickCount(t):0;
  if(finished)scores[leader]+=sticks*1000;
  return {scores,finished,pool:[],carry:finished?0:sticks,
    round:t.round+(finished||repeat?0:1),
    counter:finished?counter:(drawn||repeat?counter+1:0)}
}
