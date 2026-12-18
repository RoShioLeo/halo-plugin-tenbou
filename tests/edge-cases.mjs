import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {browser} from './browser.mjs';

await browser(async ({run,click,resize,fill,open})=>{
  const expect=async(expr,value)=>assert.deepEqual(await run(expr),value,expr);
  const waitFor=async selector=>{
    for(let i=0;i<100;i++){
      if(await run(`!!document.querySelector(${JSON.stringify(selector)})`))return;
      await wait(50)
    }
    assert.fail('Not visible: '+selector)
  };
  const newGame=async points=>{
    await click('newTable','format:east');await fill('#startPoints',points);await click('saveNames:1')
  };
  await resize(390);
  await click('newTable');await fill('#player1','玩家 A');await click('saveNames:1');
  await expect('modal.open',true);await click('close');
  await newGame(25000);
  await click('declare:0','declare:1','declare:2','declare:3','tab:3');
  await expect('special.type','abort');await click('settleSpecial');await open();
  await expect('[table.counter,table.carry,table.pool.length,table.scores]',[1,4,0,[24000,24000,24000,24000]]);
  await click('declare:1','claim:1','tab:1','han:1','fu:30','record','@#changes [data-seat="0"]','confirm');
  await expect('[table.scores,stickCount(table)]',[[22700,29300,24000,24000],0]);
  console.log('PASS names, four riichi, reload, repeat riichi, 5 sticks');
  await newGame(1000);
  await click('claim:1','tab:1','han:1','fu:30','record','@#changes [data-seat="0"]','confirm');
  await expect('[table.scores[0],table.finished]',[0,false]);
  await click('declare:0');await expect('table.pool.length',0);
  await click('claim:1','tab:1','han:1','fu:30','record','@#changes [data-seat="3"]','confirm');
  await expect('[table.scores[0],table.finished]',[-1000,true]);
  await click('revert');await expect('[table.scores[0],table.finished]',[0,false]);
  console.log('PASS zero, insufficient funds, negative end, rollback');
  await newGame(25000);
  for(let i=0;i<7;i++)await click('tab:3','settleSpecial');
  await expect('[table.round,table.finished]',[7,false]);
  await click('declare:0','tab:3','settleSpecial');
  await expect('[table.finished,table.scores,stickCount(table)]',[true,[28000,24000,24000,24000],0]);
  await click('revert');await expect('[table.round,table.pool,table.finished]',[7,[0],false]);
  console.log('PASS extension limit, final pool, undo');
  await newGame(25000);
  await click('claim:1','code');
  for(const invalid of ['11111m','00p','123456789m123456p']){
    await fill('#code',invalid);await click('useCode');
    await expect('[modal.open,count()]',[true,0]);
  }
  await click('close','mode:chi','add:m6','add:m4');
  await expect("document.querySelector('[data-act=\u0022add:m3\u0022]').disabled",true);
  await click('add:m0');await expect('hand.sets[0].code','m406-');
  await click('mode:hand',...['m2','m3','m4','p2','p2','s3','s4','s5','s4','s5','s6'].map(t=>'add:'+t));
  await expect("$('.result-line strong').textContent",'2,000点');
  await click('record','close');await expect('table.log.length',0);
  await click('clear','mode:kan','add:p1','mode:closed','add:z5','mode:pon','add:s1');
  await expect('[count(),extraTiles(),isOpen()]',[9,2,true]);await click('undo','undo','undo');
  await expect('count()',0);
  console.log('PASS chi, red five, kan, pon, cancellation, undo');
  await click('camera','scanDemo');await waitFor('[data-act=detect]');await click('detect');await waitFor('[data-act=useScan]');
  await click('useScan');await expect('hand.a.join()===parseTiles(example).join()',true);
  await wait(80);await click('camera','mockDemo');await waitFor('[data-act=useScan]');
  await expect("document.querySelector('[data-act=useScan]').disabled",true);
  await click('correct:-1/4','keepTile','useScan');await expect('hand.a.join()===parseTiles(example).join()',true);
  console.log('PASS generated tile image and simulated AI confirmation');
  await click('tab:1','inputMode:1','inc:0');
  await expect("selectedScore(p).error",'只有宝牌不能和牌');
  await click('role:平和','win:tsumo');await expect('[selectedScore(p).fu,selectedScore(p).fanshu]',[20,3]);
  await click('openness:1','role:清一色');await expect('[selectedScore(p).fanshu,qState.chosen.has("平和")]',[6,false]);
  await click('openness:0','resetRoles','role:一发','inc:2','role:立直');
  await expect('[qState.chosen.size,qState.bonus[2]]',[0,0]);
  console.log('PASS yaku, open reductions and dora restrictions');
  await click('tab:2','newTable','size:3');
  for(const width of [320,390,768,1200]){
    await resize(width);
    await expect(`(()=>{
      const [east,south,west,north]=[0,1,2,3].map(i=>$('#player'+i).getBoundingClientRect());
      return east.left===west.left && east.width===west.width && west.width===south.width &&
        west.top>east.top && !north.width && south.right<=modal.getBoundingClientRect().right
    })()`,true)
  }
  await resize(390);
  await click('format:east','saveNames:1');
  await expect('table.scores',[35000,35000,35000]);
  await click('claim:1','example','kita:up','win:tsumo');
  await expect("document.querySelectorAll('[data-act=\"mode:chi\"],[data-act=\"add:m5\"]').length",0);
  await click('record','confirm');await open();
  await expect('table.scores',[29000,44000,32000]);
  await click('tab:3','ready:0','settleSpecial');
  await expect('table.scores',[31000,43000,31000]);
  await click('tab:3','special:multi','payer:2');
  for(const i of [0,1])await click('ronEdit:'+i,'ronHan:1','saveRon');
  await click('settleSpecial');
  await expect('[table.finished,table.scores]',[true,[32200,44000,28800]]);
  await click('revert','newTable','size:4','saveNames:1');
  await expect('table.scores',[25000,25000,25000,25000]);
  console.log('PASS sanma, kita, tsumo loss, reload, noten, double ron, switch back to four');
});
