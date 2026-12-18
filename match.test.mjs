import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const code=readFileSync(new URL('web/match.js',import.meta.url),'utf8');
const {initialTable,stickCount,drawPayments,ronPayments,nextRound,standings}=runInNewContext(
  code+'\n;({initialTable,stickCount,drawPayments,ronPayments,nextRound,standings})'
);
const base=overrides=>Object.assign(initialTable(),overrides);
const zero=[0,0,0,0];
const end=(t,repeat=false,type='draw')=>nextRound(t,{type,repeat,change:zero});

test('荒牌流局按听牌人数分配 3000 点',()=>{
  const results=[zero,[3000,-1000,-1000,-1000],[1500,1500,-1500,-1500],[1000,1000,1000,-3000],zero];
  results.forEach((expected,count)=>assert.deepEqual([...drawPayments(base(),'draw',[0,1,2,3].slice(0,count),[])],expected));
});
test('流局保留供托，清空本局立直；途中流局连庄',()=>{
  const t=base({carry:2,pool:[1],round:3,counter:1});
  const draw=end(t),abort=end(t,true,'abort');
  assert.deepEqual([draw.round,draw.counter,stickCount(draw),draw.pool.length],[4,2,3,0]);
  assert.deepEqual([abort.round,abort.counter,stickCount(abort)],[3,2,3]);
});
test('流局满贯可多人，庄家听牌单独判断',()=>{
  const t=base({round:2});
  assert.deepEqual([...drawPayments(t,'nagashi',[],[2])],[-4000,-4000,12000,-4000]);
  assert.deepEqual([...drawPayments(t,'nagashi',[0,2],[0,2])],[4000,-6000,8000,-6000]);
  assert.equal(end(t,false,'nagashi').round,3);
  assert.equal(end(t,true,'nagashi').round,2);
});
test('双响、三响只给放铳方下游最近的和牌者本场和供托',()=>{
  const t=base({counter:2,carry:1,pool:[2]});
  const hands=[{id:1,base:2600},{id:3,base:1000}];
  assert.deepEqual([...ronPayments(t,2,hands,2)],[0,2600,-4200,3600]);
  assert.deepEqual([...ronPayments(t,2,[...hands,{id:0,base:1500}],2)],[1500,2600,-5700,3600]);
  assert.throws(()=>ronPayments(t,1,hands,2));
});
test('东风战与半庄战各延长一场，未领供托不计入门槛',()=>{
  for(const [format,last] of [['east',3],['half',7]]){
    const t=base({format,round:last,carry:1,scores:[29000,24000,23000,23000]});
    assert.equal(end(t).round,last+1);
    assert.equal(end(t).finished,false);
    t.round=last+4;
    const result=end(t);
    assert.equal(result.finished,true);
    assert.equal(result.scores[0],30000);
    assert.equal(stickCount(result),0);
  }
});
test('末局庄家领先达到三万终局，未领先可连庄',()=>{
  const t=base({round:7,scores:[30000,25000,25000,20000]});
  assert.equal(end(t,true).finished,false);
  assert.equal(end(t).finished,true);
  t.scores.reverse();
  assert.equal(end(t,true).finished,true);
  assert.equal(end(t,true,'abort').finished,false);
});
test('延长战达到门槛，负分结束，零点继续，平分按起始座次',()=>{
  const t=base({round:8,scores:[30000,25000,25000,20000]});
  assert.equal(end(t).finished,true);
  t.round=1;t.scores=[0,30000,30000,40000];
  assert.equal(end(t).finished,false);
  assert.deepEqual([...standings(t)],[3,1,2,0]);
  t.scores[0]=-100;
  assert.equal(end(t).finished,true);
});
