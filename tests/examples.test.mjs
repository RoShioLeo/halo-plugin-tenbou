import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=['vendor/majiang.js','score.js','quick.js','examples.js']
  .map(f=>readFileSync(new URL('../web/'+f,import.meta.url),'utf8')).join('\n;\n');
const {examplesByRole,fuExample,yakuList,limits,parseTiles,score,meld,MJ,yakuName}=runInNewContext(
  source+'\n;({examplesByRole,fuExample,yakuList,limits,parseTiles,score,meld,MJ,yakuName})',
  {document:{addEventListener(){}}}
);

function evaluate([name,code,,marks,flags={}]) {
  const groups=code.split(' ').map(parseTiles);
  const sets=[],a=[];
  groups.forEach((group,index)=>{
    if(flags.kan?.includes(index))sets.push(meld('kan',group));
    else a.push(...group);
  });
  assert.ok(marks.every(i=>i>=0&&i<groups.length),name);
  const params={seat:1,wind:0,size:4,counter:0,sticks:0,self:false,riichi:0,...flags};
  const r=score({a,sets,dora:[],ura:[]},params);
  assert.ok(!r.error,name+' '+r.error);
  if(!flags.tianhu)return r;
  // Opening draws require the engine's timing flag, independent of tile shape.
  const hand=MJ.Hand.fromString(a.slice(0,-1).join(''));
  hand.zimo(a.at(-1));
  return MJ.hule(hand,null,MJ.hule_param({menfeng:params.seat,zhuangfeng:0,tianhu:flags.tianhu}));
}

test('速查表覆盖所有可选役种，示例实际成立，役满倍数正确',()=>{
  const expected=Object.keys({...yakuList,...limits}).sort();
  assert.deepEqual(Array.from(examplesByRole,x=>x[0]).sort(),expected);
  for(const row of examplesByRole){
    const name=row[0],result=evaluate(row);
    const label=({白:'役牌 白',发:'役牌 发',中:'役牌 中',国士十三面:'国士无双十三面',纯正九莲:'纯正九莲宝灯'})[name]||name;
    const role=result.hupai.find(y=>yakuName(y.name).startsWith(label));
    const fan=limits[name]?'*'.repeat(limits[name][0]):yakuList[name][0];
    assert.equal(role?.fanshu,fan,name);
  }
});
test('算符示例包含暗刻与嵌张，36 符进位至 40 符',()=>{
  assert.equal(evaluate(fuExample).fu,40);
});
