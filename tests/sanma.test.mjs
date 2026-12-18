import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=['vendor/majiang.js','score.js','match.js'].map(file=>readFileSync(new URL('../web/'+file,import.meta.url),'utf8'));
const {initialTable,drawPayments,ronPayments,nextRound,score,quickScore,parseTiles}=runInNewContext(
  src.join('\n;\n')+'\n;({initialTable,drawPayments,ronPayments,nextRound,score,quickScore,parseTiles})'
);
const p={size:3,seat:1,from:0,self:false,riichi:0,wind:0,counter:0,sticks:0};
const hand=(code,extra={})=>({a:parseTiles(code),sets:[],dora:[],ura:[],...extra});
test('三麻满贯自摸损和本场',()=>{
  assert.deepEqual([...quickScore(5,30,{...p,self:true}).fenpei],[-4000,6000,-2000]);
  assert.deepEqual([...quickScore(5,30,{...p,self:true,seat:0,counter:1}).fenpei],[8200,-4100,-4100]);
  assert.deepEqual([...quickScore(5,30,{...p,counter:1,sticks:1}).fenpei],[-8200,9200,0]);
});
test('三麻禁吃、万子限制及北风上限',()=>{
  assert.ok(score(hand('123456m789p2278s6s'),p).error);
  assert.ok(score(hand('123456p2278s6s',{sets:[{type:'chi',list:['s1','s2','s3']}]}),p).error);
  assert.ok(score(hand('123456p789s44z78s6s',{kita:3}),p).error)
});
test('三麻拔北和西风指示牌，拔北不可单独起和',()=>{
  const pin=hand('123456p789s2278s6s',{kita:1,dora:['z3']});
  assert.equal(score(pin,p).fanshu,3);
  assert.deepEqual([...score(pin,{...p,self:true}).fenpei],[-2600,3900,-1300]);
  assert.match(score(hand('123456p789s1157s6s',{kita:2}),p).error,/无役/);
});
test('一万和九万互为宝牌',()=>{
  for(const [m,ind] of [['99','m1'],['11','m9']]){
    const h=hand(m+'m123456p789s78s6s',{dora:[ind]});
    assert.equal(score(h,p).fanshu,3);
  }
});
test('三麻听牌罚符、流局满贯与双响',()=>{
  const t=initialTable('east',35000,3);
  assert.deepEqual([...drawPayments(t,'draw',[2],[])],[-1000,-1000,2000]);
  assert.deepEqual([...drawPayments(t,'draw',[1,2],[])],[-2000,1000,1000]);
  assert.deepEqual([...drawPayments(t,'nagashi',[],[1])],[-4000,6000,-2000]);
  assert.deepEqual([...ronPayments(t,2,[{id:1,base:1000},{id:0,base:1500}],1)],[1700,1000,-2700])
});
test('三麻末局与延长门槛',()=>{
  for(const [format,last] of [['east',2],['half',5]]){
    const t=initialTable(format,35000,3);
    const pass={type:'draw',repeat:false,change:[0,0,0]};
    t.round=last;assert.equal(nextRound(t,pass).round,last+1);
    t.round=last+3;assert.ok(nextRound(t,pass).finished);
    t.round=last;t.scores=[40000,30000,35000];assert.ok(nextRound(t,pass).finished)
  }
});
