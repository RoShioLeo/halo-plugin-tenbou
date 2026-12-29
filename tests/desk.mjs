import assert from 'node:assert/strict';
import {browser} from './browser.mjs';

await browser(async({run,click,resize,fill,open})=>{
  // Simulate an in-progress match written by the previous build.
  await run(`localStorage.setItem('tenbou.1',JSON.stringify({
    names:['A','B','C','D'],scores:[25000,25000,25000,24000],format:'half',start:25000,
    round:0,counter:0,carry:0,pool:[3],finished:false,log:[]}))`);
  await open();
  const saved=()=>run("localStorage.getItem('tenbou.1')");
  const original=await saved();
  const ref=n=>click('@#lookup [data-lookup=tab][data-n="'+n+'"]');
  const closeRef=()=>click('@#lookup [data-lookup=close]');
  await click('solo','win:tsumo','han:3','fu:40');
  assert.equal(await run("!!document.querySelector('#desk [data-act=confirm]')"),false);
  await click('backToTable','claim:1','source:2','han:2','fu:30','fuGuide');
  assert.equal(await run("$('#lookup [aria-pressed=true]').innerText"),'算符');
  await ref(1);
  assert.equal(await run("$('#lookup .ref-examples').children.length-1"),46);
  await fill('#ref-search','四杠子');
  await run("$('#ref-search').dispatchEvent(new Event('input',{bubbles:true}))");
  assert.equal(await run("document.querySelectorAll('#lookup article:not([hidden]) .tile').length"),18);
  await closeRef();
  await click('backToTable','claim:2','changeWinner','switchWinner:1');
  assert.equal(await run("$('#desk .result-line strong').innerText.replace(/\\s/g,'')"),'3,000点');
  assert.equal(await saved(),original);
  await click('method:tiles','example','@#desk .details summary','fuGuide');
  assert.equal(await run("$('#lookup [aria-pressed=true]').innerText"),'算符');
  await closeRef();
  assert.equal(await run('count()'),14);
  await click('method:direct','confirm');
  assert.deepEqual(await run('table.scores'),[25000,28000,23000,24000]);
  await click('claim:1');
  assert.equal(await run('count()'),0);
  assert.equal(await run("document.querySelector('#desk [data-act=confirm]').disabled"),true);
  // East 2: seat 1 now belongs to C, so select A by fixed player ID.
  await click('source:0','han:5');
  assert.match(await run("$('#desk .result-line strong').innerText"),/8,000/);
  await click('method:roles','@details[data-fold=more] summary','role:海底摸月');
  assert.equal(await run("choice"),'self');
  await click('role:河底捞鱼');
  assert.equal(await run("choice"),null);
  await click('backToTable','multi','payer:2','resetSpecial');
  assert.equal(await run('special.type'),'multi');
  await click('backToTable','claim:1','method:tiles');
  for(const [w,h] of [[960,600],[1024,768],[768,1024],[820,1180]]){
    await resize(w,h);
    const fits=await run(`['.palette .tile-row:last-child .tile','.result .primary'].every(sel=>{
      const e=document.querySelector('#desk '+sel);
      const r=e.getBoundingClientRect(),a=e.parentElement.closest('section').getBoundingClientRect();
      return r.top>=a.top&&r.bottom<=a.bottom+1&&r.bottom<=innerHeight
    })`);
    assert.ok(fits,'Clipped controls: '+w+' × '+h)
  }
  console.log('PASS legacy match, drafts, solo, lookup, multiple ron reset and tablet layout')
});
