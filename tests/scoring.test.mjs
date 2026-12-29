import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const scripts=['vendor/majiang.js','score.js'].map(f=>readFileSync(new URL('../web/'+f,import.meta.url),'utf8'));
const {score,quickScore,parseTiles,meld,fuParts}=runInNewContext(scripts.join('\n;\n')+'\n;({score,quickScore,parseTiles,meld,fuParts})');
const base={seat:1,from:0,wind:0,self:false,riichi:0,counter:0,sticks:0};
const hand=(code,sets=[],dora=[],ura=[])=>({a:parseTiles(code),sets,dora,ura});
const pinfu=hand('123456m789p2278s6s');
const pairs=hand('1122m3344p5566s11z');
const chi=meld('chi',['m6','m4','m0']);
const withSet=type=>hand('123456m22p567s',[meld(type,Array(type==='pon'?3:4).fill('z5'))]);
const cases=[
  ['平和',pinfu,{},1,30,1000],
  ['平和自摸',pinfu,{self:true},2,20,1500],
  ['七对子',pairs,{},2,25,1600],
  ['七对子自摸',pairs,{self:true},3,25,3200],
  ['碰白',withSet('pon'),{},1,30,1000],
  ['明杠白',withSet('kan'),{},1,40,1300],
  ['暗杠白',withSet('closed'),{},1,70,2300],
  ['吃赤五断幺九',hand('234m22p345456s',[chi]),{},2,30,2000],
  ['立直平和断幺赤五',hand('234406m345p2278s6s'),{riichi:1},4,30,7700],
  ['两立直一发',pinfu,{riichi:2,ippatsu:true},4,30,7700],
  ['平和表里宝牌',hand('123456m789p2278s6s',[],['m1'],['p8']),{riichi:1},4,30,7700],
  ['国士无双',hand('19m19p1s11234567z9s'),{},13,0,32000,1],
  ['国士十三面',hand('19m19p19s1234567z1m'),{},13,0,64000,2],
  ['四暗刻单骑',hand('111222333m444p55z'),{},13,0,64000,2]
];
for(const [title,tiles,flags,han,fu,points,yakuman=0] of cases)test(title,()=>{
  const p={...base,...flags},r=score(tiles,p);
  assert.equal(r.defen,points);
  assert.deepEqual([r.fanshu??13,r.fu??0,r.damanguan??0],[han,fu,yakuman]);
  assert.equal(fuParts(r,p).reduce((sum,part)=>sum+part[1],0),fu);
  for(let seat=0;seat<4;seat++)for(const from of [0,1,2,3]){
    if(from===seat)continue;
    for(const counter of [0,1,4])for(const sticks of [0,2]){
      const opts={...p,seat,from,counter,sticks};
      const real=score(tiles,opts),quick=quickScore(han,fu,opts,yakuman);
      assert.deepEqual([...real.fenpei],[...quick.fenpei]);
      assert.equal(real.fenpei.reduce((a,b)=>a+b),sticks*1000);
    }
  }
});
test('无役、超张、重复赤五与不成立的符番',()=>{
  assert.match(score(hand('123m22p345456s',[chi]),base).error,/无役/);
  assert.match(score(hand('11111m'),base).error,/最多四张/);
  assert.match(score(hand('00p'),base).error,/最多一张/);
  assert.throws(()=>parseTiles('123456789m123456p'));
  assert.ok(quickScore(1,20,base).error);
  assert.ok(quickScore(2,25,{...base,self:true}).error);
});
test('满贯至役满，含庄闲与自摸取整',()=>{
  for(const [h,child,dealer] of [[5,8000,12000],[6,12000,18000],[8,16000,24000],[11,24000,36000],[13,32000,48000]]){
    for(const self of [true,false]){
      assert.equal(quickScore(h,0,{...base,self}).defen,child);
      assert.equal(quickScore(h,0,{...base,self,seat:0,from:1}).defen,dealer);
      assert.equal(quickScore(h,30,{...base,self}).defen,child);
      assert.equal(quickScore(h,30,{...base,self,seat:0,from:1}).defen,dealer)
    }
  }
  assert.deepEqual([...quickScore(2,40,{...base,self:true,counter:1,sticks:2}).fenpei],[-1400,5000,-800,-800]);
});
