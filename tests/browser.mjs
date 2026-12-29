// Node 24+, Chromium-based Edge. Never use the user's browser profile or saved table.
import {spawn} from 'node:child_process';
import {existsSync,readFileSync,mkdtempDisposableSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {once} from 'node:events';
import assert from 'node:assert/strict';

export async function browser(test){
  const exe=process.env.TENBOU_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  assert.ok(existsSync(exe),'Set TENBOU_BROWSER to Edge or Chromium');
  const dir=mkdtempDisposableSync(join(tmpdir(),'tenbou-match-'));
  const edge=spawn(exe,['--headless=new','--no-first-run','--no-default-browser-check',
    '--disable-gpu','--disable-extensions','--disable-background-networking','--remote-debugging-port=0',
    '--user-data-dir='+dir.path,'about:blank'],{windowsHide:true,stdio:'ignore'});
  let ws,cmd;
  try{
    const file=join(dir.path,'DevToolsActivePort');
    for(let i=0;i<150&&!existsSync(file);i++)await wait(100);
    const port=parseInt(readFileSync(file,'utf8'),10);
    const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    ws=new WebSocket(tabs.find(x=>x.type==='page').webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
    const errors=[],pending=new Map();
    let seq=0;
    ws.onmessage=e=>{
      const msg=JSON.parse(e.data);
      if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description);
      if(msg.id){pending.get(msg.id)?.(msg);pending.delete(msg.id)}
    };
    cmd=async(method,params={})=>{
      const id=++seq;
      const m=await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error(method+' timed out')),10000);
        pending.set(id,x=>{clearTimeout(timer);resolve(x)});
        ws.send(JSON.stringify({id,method,params}))
      });
      if(m.error)throw Error(m.error.message);
      return m.result
    };
    const run=async expression=>{
      const v=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
      if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||expression);
      return v.result.value
    };
    const resize=(width,height=900)=>cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
    const open=async()=>{
      await cmd('Page.navigate',{url:new URL('../Tenbou.html',import.meta.url).href});
      for(let i=0;i<100;i++){
        await wait(40);
        if(await run("!!document.querySelector('#panel .players, #panel .ranking')"))return
      }
      throw Error('Prototype failed to load: '+errors.join())
    };
    const click=async(...actions)=>{
      for(const a of actions){
        const sel=a.startsWith('@')?a.slice(1):'[data-act="'+a+'"]';
        const point=await run(`(()=>{
          const el=document.querySelector(${JSON.stringify(sel)});
          if(!el||el.matches(':disabled'))return null;
          el.scrollIntoView({block:'center',behavior:'instant'});
          const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
          if(!el.contains(document.elementFromPoint(x,y)))return null;
          return {x,y}
        })()`);
        assert.ok(point,'Missing, disabled or covered: '+a);
        for(const type of ['mousePressed','mouseReleased'])await cmd('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
      }
    };
    const fill=(selector,value)=>run(`document.querySelector(${JSON.stringify(selector)}).value=${JSON.stringify(value)}`);
    await cmd('Runtime.enable');await resize(1200);await open();
    const uploadHand=()=>run(`(async()=>{
      const canvas=document.createElement('canvas'),codes=parseTiles(sampleCode());
      canvas.width=codes.length*90;canvas.height=120;
      const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
      await Promise.all(codes.map(async(t,i)=>{
        const im=new Image();im.src=src(t);await im.decode();ctx.drawImage(im,90*i,0,90,120)
      }));
      const file=new File([await new Promise(resolve=>canvas.toBlob(resolve))],'hand.png',{type:'image/png'});
      const drop=new DataTransfer();drop.items.add(file);
      const album=document.querySelector('#album');album.files=drop.files;album.dispatchEvent(new Event('change'));
    })()`);
    await test({run,click,resize,fill,open,cmd,uploadHand});
    assert.deepEqual(errors,[])
  }finally{
    if(ws?.readyState===1){ws.send(JSON.stringify({id:999999,method:'Browser.close'}));ws.close()}
    if(edge.exitCode===null)await Promise.race([once(edge,'exit'),wait(2500)]);
    if(edge.exitCode===null)edge.kill();
    for(let i=0;i<10;i++){
      try{dir.remove();break}catch{await wait(100)}
    }
  }
}
