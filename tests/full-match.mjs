import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {browser} from './browser.mjs';

// Fixed opening seats A B C D. Expected balances are independent of the scoring engine.
await browser(async ({run,click,fill,resize,open,cmd})=>{
  for(const width of [1200,1024,768,390]){
    await resize(width,width===1024?768:width===768?1024:860);
    await click('newTable','format:half');
    for(let i=0;i<4;i++)await fill('#player'+i,'ABCD'[i]);
    await click('saveNames:1');
    const state=()=>run("JSON.parse(localStorage.getItem('tenbou.1'))");
    const claim=i=>click('@.players>div:nth-child('+(i+1)+') .claim');
    const pay=id=>click('source:'+id,'confirm');
    const code=async str=>{await click('code');await fill('#code',str);await click('useCode')};
    const special=kind=>kind==='multi'?click('multi'):click('draw','special:'+kind);
    const settle=()=>click('settleSpecial');
    const multi=async(id,n)=>click('ronEdit:'+id,'ronHan:'+n,'saveRon');
    const pinfu='123456m789p2278s6s';
    let index=0;
    const check=async (label,round,counter,sticks,scores,finished=false)=>{
      const t=await state();
      const tag=`${width}px #${++index} ${label}`;
      assert.deepEqual([t.round,t.counter,t.carry+t.pool.length,t.scores,t.finished],[round,counter,sticks,scores,finished],tag);
      assert.equal(t.scores.reduce((sum,n)=>sum+n,0)+1000*(t.carry+t.pool.length),100000,tag);
      assert.ok(await run("document.documentElement.scrollWidth<=document.documentElement.clientWidth"),tag+' overflow');
      assert.equal(await run("document.querySelectorAll('.record').length"),t.log.length,tag+' entries');
      const last=t.log.at(-1);
      if(last){
        const delta=scores.map((n,i)=>n-last.before.scores[i]).filter(Boolean);
        const displayed=await run("[...document.querySelectorAll('.record-entry:first-child li b')].map(x=>Number(x.textContent.replaceAll(',','')))");
        assert.deepEqual(displayed,delta,tag+' changes');
      }
      if(!finished){
        assert.deepEqual(await run("[...document.querySelectorAll('.players .wind+span')].map(x=>x.textContent)"),[...'ABCD'],tag);
        assert.equal(await run("$('.players .east').nextElementSibling.textContent"),'ABCD'[round%4],tag);
        assert.deepEqual(await run("[...document.querySelectorAll('.players strong')].map(x=>Number(x.textContent.replaceAll(',','')))"),scores,tag);
      }
      if(width===1200)console.log(tag,scores.join(' '),'pool',sticks);
    };
    await click('declare:0');await claim(0);await click("method:tiles");await code(pinfu);
    await click('source:self','confirm');
    await check('东一 A立直平和自摸',0,1,0,[28900,23700,23700,23700]);
    await claim(1);await click('han:2','fu:40');
    assert.equal(await run("document.querySelector('[data-act=confirm]').disabled"),true);
    await pay(0);
    await check('东一 1本 A放铳B',1,0,0,[26000,26600,23700,23700]);
    await click('declare:3');await special('draw');await click('ready:1');await settle();
    await check('东二 B、D听牌',1,1,1,[24500,28100,22200,24200]);
    await open();
    await special('abort');await settle();
    await check('东二 1本 途中流局',1,2,1,[24500,28100,22200,24200]);
    await special('multi');await click('payer:1');await multi(0,2);
    await click('ronHand:2');await code(pinfu);await click('saveRonHand');await settle();
    await check('东二 2本 B放铳C、A',2,0,0,[26500,24500,24800,24200]);
    await special('draw');await click('ready:3');await settle();
    await check('东三 D独听',3,1,0,[25500,23500,23800,27200]);
    await claim(0);await click('method:roles','role:平和','source:self','confirm');
    await check('东四 1本 A平和自摸',4,0,0,[27300,23000,23300,26400]);
    await special('nagashi');await click('nagashi:2');await settle();
    await check('南一 C流局满贯',5,1,0,[23300,21000,31300,24400]);
    await special('multi');await click('payer:2');await multi(1,1);await multi(3,2);await settle();
    await check('南二 1本 C放铳B、D',5,2,0,[23300,22500,27500,26700]);
    await claim(0);await click('method:roles','role:七对子');await pay(3);
    await check('南二 2本 D放铳A七对子',6,0,0,[25500,22500,27500,24500]);
    await special('draw');await click('ready:0','ready:2','ready:3');await settle();
    await check('南三 B未听',6,1,0,[26500,19500,28500,25500]);
    await claim(1);await click('method:roles','role:七对子','source:self','confirm');
    await check('南三 1本 B七对子自摸',7,0,0,[25600,23000,26800,24600]);
    await special('draw');await click('ready:0','ready:1','ready:2','ready:3');await settle();
    await check('南四 全员听牌',7,1,0,[25600,23000,26800,24600]);
    await special('multi');await click('payer:3');
    for(const i of [2,1,0])await multi(i,1);
    await settle();
    await check('南四 1本 D放铳A、B、C',8,0,0,[26900,24000,27800,21300]);
    await click('declare:2');await claim(2);await click('method:tiles','example');await pay(1);
    await check('西一 C立直荣和B',8,0,0,[26900,16300,35500,21300],true);
    await open();
    assert.deepEqual(await run("[...document.querySelectorAll('.ranking li span:first-of-type')].map(x=>x.textContent)"),[...'CADB']);
    assert.equal(await run("document.querySelectorAll('.record').length"),18);
    if(process.env.TENBOU_SHOTS){
      const height=await run('document.documentElement.scrollHeight');
      await resize(width,height+10);
      const snap=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
      writeFileSync(join(process.env.TENBOU_SHOTS,'half-'+width+'.png'),Buffer.from(snap.data,'base64'))
    }
    await click('revert');
    await check('撤销终局',8,0,1,[26900,24000,26800,21300]);
    for(let i=0;i<17;i++)await click('revert');
    await check('撤销全部',0,0,0,[25000,25000,25000,25000]);
    console.log(width+'px PASS')
  }
});
