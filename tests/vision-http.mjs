import {browser} from './browser.mjs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';

const html=readFileSync(new URL('../Tenbou.html',import.meta.url));
let ready=false,request,fail=false;
const server=createServer(async(req,res)=>{
  const json=(body,status=200)=>{
    res.writeHead(status,{'Content-Type':'application/json'});
    res.end(JSON.stringify(body));
  };
  if(req.url==='/tools/tenbou/'){
    res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});res.end(html);
  }else if(req.url==='/tools/tenbou/api/status')json({ready,csrf:true,loginRequired:!ready});
  else if(req.url==='/tools/tenbou/api/csrf')json({token:'mock-token',headerName:'X-XSRF-TOKEN'});
  else if(req.url==='/tools/tenbou/api/recognize'){
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    request={headers:req.headers,body:Buffer.concat(chunks)};
    if(fail)return json({error:'本小时识别次数已用完'},429);
    json({hand:['m1','m2','m3','p4','p5','p6','s7','s8','s9','z1','z1'],
      melds:[{type:'pon',tiles:['z5','z5','z5'],needsReview:true}],win:10,uncertain:[2]});
  }else json({},404);
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
try{
  await browser(async({run,cmd,click,resize,uploadHand})=>{
    const until=async expr=>{
      for(let n=0;n<120;n++){await wait(40);if(await run(expr))return}
      throw Error('Timed out: '+expr)
    };
    await resize(390,844);
    await cmd('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/tools/tenbou/`});
    await until("location.protocol==='http:' && !!document.querySelector('.players') && loginRequired");
    await click('claim:1','method:tiles','camera');await uploadHand();
    await until("!!document.querySelector('[data-act=detect]')");
    assert.ok(!await run("document.querySelector('[data-act=aiScan]')!==null"));
    assert.equal(request,undefined);
    await click('close');await wait(80);
    ready=true;fail=true;
    await click('camera');await uploadHand();
    await until("!!document.querySelector('[data-act=aiScan]')");
    await click('aiScan');
    await until("document.querySelector('#scanStatus').textContent.includes('次数已用完')");
    assert.equal(request.headers['x-xsrf-token'],'mock-token');
    assert.equal(request.headers['x-players'],'4');
    assert.equal(request.headers['content-type'],'image/jpeg');
    assert.equal(request.headers.authorization,undefined);
    assert.equal(request.body.readUInt16BE(0),0xffd8);
    const crop=await run(`(async()=>{
      const c=photoCanvas(800,400),ctx=c.getContext('2d');
      ctx.fillStyle='#295c34';ctx.fillRect(0,0,800,400);
      ctx.fillStyle='red';ctx.fillRect(0,0,800,100);
      ctx.transform(1,-.15,.1,1,60,290);
      for(let i=0;i<10;i++){
        ctx.fillStyle='#fafafa';ctx.fillRect(i*47,0,47,64);
        ctx.fillStyle='#252526';ctx.fillRect(i*47+15,20,14,25);
      }
      ctx.fillStyle='white';ctx.fillRect(520,0,140,64);
      loadPhoto(await createImageBitmap(c));
      box={x:0,y:.4,w:1,h:.6};framePhoto();
      const seq=Array.from(document.querySelectorAll('#detailView canvas'));
      const bitmap=await createImageBitmap(await cropJpeg());
      const sample=photoCanvas(180,100).getContext('2d');
      sample.drawImage(bitmap,0,0,180,100);
      const pixels=sample.getImageData(0,0,180,100).data;
      const leaks=pixels.some((r,i)=>i%4===0&&r>175&&pixels[i+1]<80);
      const row=detail?.row;
      bitmap.close();
      return [seq.length,row?.top>row?.topEnd+50,leaks]
    })()`);
    assert.deepEqual(crop,[2,true,false]);
    await click('@#detailView button:nth-child(2)');
    assert.ok(await run("$('#detailView').classList.contains('zoom')"));
    await click('@#enhance');
    assert.ok(await run("!detail && $('#detailView').hidden"));
    await uploadHand();
    await until("!!document.querySelector('#enhance:checked')");
    fail=false;
    await click('aiScan');await until("!!document.querySelector('[data-act=useScan]')");
    assert.ok(await run("document.querySelector('[data-act=useScan]').disabled"));
    await click('correct:-1/2','keepTile');
    assert.ok(await run("document.querySelector('[data-act=useScan]').disabled"));
    assert.ok(await run("!document.querySelector('.scan-waits')"));
    await click('verifySet:0','useScan');
    assert.deepEqual(await run('[count(),hand.sets[0].type,hand.a.at(-1)]'),[14,'pon','z1']);
    await wait(80);await click('camera');await uploadHand();
    await until("!!document.querySelector('[data-act=aiScan]')");
    const incomplete={hand:['s1','s2','s3','p8','p6','p7','m9','m9','s0','s7'],
      melds:[{type:'pon',tiles:['z6','z6','z6']}],win:null,uncertain:[]};
    await run(`setReview(${JSON.stringify(incomplete)},'aiScan')`);
    assert.deepEqual(await run("[...document.querySelectorAll('.scan-waits .tile')].map(t=>t.dataset.act)"),['addWin:s6']);
    await click('chooseWin','cancelWin');
    assert.deepEqual(await run('[detected.length,review.win]'),[10,null]);
    await click('addWin:s6','useScan');
    assert.deepEqual(await run('[count(),hand.sets[0].type,hand.a.at(-1)]'),[14,'pon','s6']);
    console.log('PASS login gating, JPEG, CSRF, retry, tile review and meld import');
  });
}finally{server.close()}
