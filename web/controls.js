'use strict';
const indicatorMode=()=>mode==='dora'||mode==='ura';
function guide(){
  popup('使用说明',`<h3>对局记分</h3><p>在「新对局」选择三人或四人。点和牌玩家，输入手牌或切换到「快速算分」。荣和时选好放铳方，确认后回到牌桌。</p>
  <h3>输入手牌</h3><p>点下方的牌加入手牌，点上面的牌移除。最后一张是和牌，可用「选和牌」更换。吃牌时依次点三张，顺序不限。点上方已有手牌可直接用于吃牌。每杠一次，手牌总数增加一张。</p>
  <h3>拍照识别</h3><p>本地识别需框选一排手牌并设置张数。AI 识别会把选区发送到配置的模型，可同时读取副露。点牌修改或指定和牌，确认后替换当前手牌。</p>
  <h3>和牌条件</h3><p>宝牌请选指示牌，红五单独选。立直后可录入里宝牌。三麻不吃牌，万子只用一万和九万，拔出的北风另计。暂不支持指定包牌责任方。</p>
  <h3>特殊结算</h3><p>荒牌时勾选听牌玩家。流局满贯可多选，另选庄家是否听牌。一炮多响先点放铳方，再为每家录入手牌或符番。</p>
  <h3>对局记录</h3><p>记录保存在当前浏览器。东风战打东场，半庄战打东、南场。首位未达标时延长一场，四人 30,000 点，三人 40,000 点。</p>`)
}
document.addEventListener('change',e=>{
  if(e.target.id==='dealerReady'){toggleSpecial('ready',idAt(0));render()}
});
modal.addEventListener('close',()=>{if(indicatorMode()){mode='hand';render()}if(photo){photo.close?.();photo=null}});
document.addEventListener('click',async e=>{
  const target=e.target.closest('[data-act]');if(!target)return;
  const [action,v,key]=target.dataset.act.split(':');
  try{
    switch(action){
      case 'tab':if(ronSession)closeRonHand();chiPicks=[];page=+v;if(page===1){trimRoles();setQuickWin(p.self)}break;
      case 'help':return guide();
      case 'credits':return popup('资料与许可',`<h3>点棒 · Tenbou</h3><p>日麻算分与记分工具，非雀魂官方产品。</p>
        <p>计分使用 <a href="https://github.com/kobalab/majiang-core" target="_blank" rel="noopener">@kobalab/majiang-core 1.4.1</a> · MIT</p>
        <p>牌面使用 <a href="https://github.com/FluffyStuff/riichi-mahjong-tiles" target="_blank" rel="noopener">FluffyStuff</a> · CC0</p>
        ${globalThis.LICENSE_TEXT?'<pre id="license"></pre>':'<a href="vendor/MAJIANG-LICENSE.txt" target="_blank" rel="noopener">计分许可</a> · <a href="vendor/TILES-LICENSE.txt" target="_blank" rel="noopener">牌面许可</a> · <a href="https://github.com/RoShioLeo/halo-plugin-tenbou" target="_blank" rel="noopener">源码</a>'}`);
      case 'close':return closeModal();
      case 'add':add(v);break;
      case 'rackPick':chooseChi(hand.a[+v],+v);break;
      case 'unpick':chiPicks.splice(+v,1);break;
      case 'resetChi':chiPicks=[];break;
      case 'mode':chiPicks=[];mode=v;break;
      case 'clear':loadHand([]);return;
      case 'example':loadHand(parseTiles(sampleCode()),true);return;
      case 'kita':{
        const next={...hand,kita:(hand.kita||0)+(v==='up'?1:-1)};
        validateHand(next);backup();hand=next;break
      }
      case 'undo':{
        if(chiPicks.length){chiPicks.pop();break}
        const old=historyStack.pop();if(!old)return;
        ({hand,p,demo}=old);mode='hand';break;
      }
      case 'remove':backup();hand.a.splice(+v,1);mode='hand';break;
      case 'unmeld':backup();hand.sets.splice(+v,1);p.kong=false;break;
      case 'code':return codes();
      case 'fill':$('#code').value=sampleCode();return;
      case 'useCode':loadHand(parseTiles($('#code').value));return closeModal();
      case 'pickWin':return pickWin();
      case 'winner':backup();hand.a.push(...hand.a.splice(+v,1));closeModal();break;
      case 'doras':chiPicks=[];return doras();
      case 'indicator':return chooseIndicator(v);
      case 'drop':backup();hand[v].splice(+key,1);doras();chooseIndicator(v);return;
      case 'indicatorTile':{const active=mode;add(v);doras();chooseIndicator(active);return}
      case 'win':setQuickWin(v==='tsumo');break;
      case 'riichi':case 'double':{
        const level=action==='double'?2:1;
        p.riichi=p.riichi===level?0:level;
        if(!p.riichi){p.ippatsu=false;hand.ura=[]}
        break
      }
      case 'ippatsu':p.ippatsu=!p.ippatsu;if(p.ippatsu)p.kong=false;break;
      case 'last':p.last=!p.last;if(p.last)p.kong=false;break;
      case 'kong':p.kong=!p.kong;if(p.kong){p.last=false;p.ippatsu=false}break;
      case 'settings':return settings();
      case 'saveSettings':saveSettings();trimRoles();break;
      case 'fuGuide':return fuGuide();
      case 'inputMode':qState.byRole=!!+v;break;
      case 'openness':qState.open=!!+v;trimRoles();break;
      case 'role':toggleRole(v);break;
      case 'inc':case 'dec':qState.bonus[+v]+=action==='inc'?1:-1;break;
      case 'resetRoles':clearYaku();setQuickWin(false);break;
      case 'fu':if(qState.byRole)qState.fu=+v;else fu=+v;break;
      case 'han':han=+v;break;
      case 'record':return record();
      case 'confirm':confirmScore();break;
      case 'newTable':return playerSetup(true);
      case 'format':return selectOption(target);
      case 'size':
        if(target.getAttribute('aria-pressed')==='true')return;
        selectOption(target);$('#player3').parentElement.hidden=+v===3;
        $('#startPoints').value=+v===3?35000:25000;return;
      case 'resetSpecial':special=newSpecial();break;
      case 'special':special.type=v;break;
      case 'ready':case 'nagashi':toggleSpecial(action,+v);break;
      case 'payer':special.payer=+v;special.hands=special.hands.filter(h=>h.id!==+v);break;
      case 'ronEdit':return ronEdit(+v);
      case 'ronHand':openRonHand(+v);break;
      case 'saveRonHand':saveRonHand();break;
      case 'ronDrop':special.hands=special.hands.filter(h=>h.id!==+v);break;
      case 'ronHan':case 'ronFu':selectOption(target);ronValue();return;
      case 'saveRon':{
        const h=ronValue();if(!h)return;
        saveWinner(h);closeModal();break
      }
      case 'settleSpecial':settleSpecial();break;
      case 'players':return playerSetup(false);
      case 'saveNames':saveNames(+v);break;
      case 'declare':declare(+v);break;
      case 'revert':revert();break;
      case 'claim':claim(+v);break;
      case 'camera':return camera();
      case 'scanDemo':return await demoImage();
      case 'mockDemo':return await demoImage(true);
      case 'allPhoto':box={x:0,y:0,w:1,h:1};return framePhoto();
      case 'aiScan':case 'detect':return await startReader(action);
      case 'again':case 'cancelScan':return framePhoto();
      case 'correct':case 'correctTile':case 'keepTile':case 'addTile':case 'dropTile':
      case 'asWin':case 'dropSet':case 'split':return reviewAction(action,v);
      case 'useScan':{
        const next=reviewedHand();
        backup();hand=next;mode='hand';
        p={...p,riichi:!isOpen()&&table.pool.includes(idAt(p.seat))?1:0,ippatsu:false,kong:false,last:false};
        closeModal();break;
      }
    }
    render()
    if(['claim','confirm','settleSpecial','ronHand','saveRonHand'].includes(action))$('#tabs').scrollIntoView({block:'nearest'})
  }catch(err){say(err.message||'请检查牌面')}
});
render();
