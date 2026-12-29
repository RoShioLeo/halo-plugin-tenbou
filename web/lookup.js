'use strict';
const openLookup=(()=>{
const box=$('#lookup');
let tab=0,dealer=0,self=0,size=4,filter=0;
const opt=(type,list,active)=>'<div class="seg">'+list.map((v,i)=>'<button type="button" data-lookup="'+type+'" data-n="'+i+'" aria-pressed="'+(i===active)+'">'+v+'</button>').join('')+'</div>';
function listing(head,rows){
 return '<table><thead><tr>'+head.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(arr=>'<tr>'+arr.map((x,i)=>i?'<td>'+x+'</td>':'<th scope="row">'+x+'</th>').join('')+'</tr>').join('')+'</tbody></table>'
}
function value(h,f){
 if(self&&h===1&&f===110)return '—';
 const winner=dealer?0:1;
 const result=quickScore(h,f,{seat:winner,self:!!self,size,from:self?null:2,counter:0,sticks:0});
 if(result.error)return '—';
 const x=result.fenpei;
 const str=self?(dealer?num(-x[1]):num(-x[2])+'<span class="ref-split"> / </span>'+num(-x[0])):num(x[winner]);
 return h<5&&basic(h,f)===2000?'<span class="ref-max">'+str+'</span>':str
}
function pointTable(){
 const options=opt('winner',['闲家','庄家'],dealer)+opt('way',['荣和','自摸'],self)+opt('size',['四麻','三麻'],size===4?0:1);
 const left=listing(['符数','1 番','2 番','3 番','4 番'],[20,25,30,40,50,60,70,80,90,100,110].map(f=>[f+' 符',...[1,2,3,4].map(h=>value(h,f))]));
 const title=self?(dealer?'每家支付':'闲家 / 庄家支付'):'放铳方支付';
 const right=listing(['番数','档位',self&&!dealer?'闲 / 庄':'点数'],[5,6,8,11,13].map((h,i)=>[['5','6–7','8–10','11–12','13+'][i],['满贯','跳满','倍满','三倍满','役满'][i],value(h,30)]));
 const note=self?(dealer?(size-1)+' 家各付表内点数':(size===3?'闲家':'两名闲家各')+'付前项，庄家付后项'):'放铳方支付';
 return '<div class="ref-options">'+options+'</div><div class="ref-grid"><section><h3>'+title+'</h3>'+left+'</section><section><h3>满贯以上</h3>'+right+'<div class="ref-facts"><div>'+(size===3?(self?'三麻自摸损':'三麻'):'四麻')+'<b>'+note+'</b></div><div>每本场<b>'+(self?'各家 +100':'放铳方 +'+(size-1)*100)+'</b></div><div>供托<b>每根 +1,000</b></div></div></section></div>'
}
function handRow(item){
 const groups=item[1].split(' '),last=item[4]?.tianhu===1||item[4]?.river?-1:groups.length-1;
 return '<div class="ref-hand">'+groups.map((g,i)=>'<span class="ref-set '+(i===last?'ref-win':item[3].includes(i)?'ref-mark':'')+'">'+parseTiles(g).map(t=>'<span class="tile" title="'+label(t)+'">'+face(t)+'</span>').join('')+'</span>').join('')+'</div>'
}
const nameMap={'国士十三面':'国士无双十三面听','纯正九莲':'纯正九莲宝灯','白':'役牌 · 白','发':'役牌 · 发','中':'役牌 · 中','自风':'役牌 · 自风','场风':'役牌 · 场风'};
const aliases={'国士无双':'十三幺','国士十三面':'十三幺十三面','七对子':'七对','两立直':'双立直','混全带幺九':'混全带','一气通贯':'一条龙','断幺九':'断么九','白':'白板','发':'发财','中':'红中','抢杠':'枪杠','四暗刻单骑':'四暗刻单骑听'};

const normalize=word=>word.toLowerCase().replace(/[\s·]/g,'').replaceAll('么','幺').replaceAll('飜','番');
function examples(){
 const tag=n=>n===26?'双倍役满':n===13?'役满':n===0?'特殊结算':n+' 番';
 const list=[...examplesByRole,river].map(([name,...example])=>{
   const [closed,open]=yakuList[name]||limits[name]?.map(n=>n*13)||[0,0];
   return [closed,open,name,...example];
 }).filter(([n])=>[true,n===1,n===2,n>2&&n<13,n===13,n===26][filter]);
 return '<div class="ref-options ref-filters">'+opt('filter',['全部','1 番','2 番','3–6 番','役满','双倍役满'],filter)+'<input type="search" id="ref-search" placeholder="搜索役种" aria-label="搜索役种" autocomplete="off"></div><div class="ref-examples">'+list.map(item=>{
  const [full,open,name,,hint,,flags]=item;
  const extra=!full?'':!open?'门清':open!==full?'副露 '+tag(open):'';
  const title=nameMap[name]||name;
  const method=flags?.river?'牌河':flags?.tianhu===1?'配牌':flags?.self?'自摸':'荣和';
  return '<article data-name="'+normalize(name+' '+title+' '+(aliases[name]||''))+'"><div class="ref-y"><b>'+title+'</b><span>'+tag(full)+'</span>'+(extra?'<small>'+extra+'</small>':'')+'</div><div>'+handRow(item.slice(2))+'<div class="ref-caption"><span>'+method+'</span>'+hint+'</div></div></article>'
 }).join('')+'<p class="sub" id="ref-empty" hidden>没有匹配的役种</p></div>'
}
box.addEventListener('input',event=>{
 if(event.target.id!=='ref-search')return;
 const query=normalize(event.target.value);
 const cards=box.querySelectorAll('article[data-name]');
 for(const card of cards)card.hidden=!card.dataset.name.includes(query);
 box.querySelector('#ref-empty').hidden=[...cards].some(x=>!x.hidden);
 box.querySelector('.ref-body').scrollTop=0
});
function fuTab(){
 return '<div class="ref-grid ref-fu"><section><h3>面子加符</h3>'+listing(['面子','中张牌','幺九牌、字牌'],[['明刻',2,4],['暗刻',4,8],['明杠',8,16],['暗杠',16,32]])+'</section><section><h3>固定符数</h3>'+listing(['牌型','符数'],[['七对子',25],['平和自摸',20],['平和荣和',30],['副露荣和无其他加符',30]])+'</section></div><div class="ref-facts"><div>底符 20<b>门清荣和 +10　自摸 +2</b></div><div>刻子<b>荣和补成算明刻，暗杠不破门清</b></div><div>雀头<b>三元牌、自风或场风 +2　连风 +4</b></div><div>听牌<b>边张、嵌张、单骑 +2　两面、双碰 +0</b></div></div><section class="ref-sample"><h3>立直荣和</h3>'+handRow(fuExample)+'<div class="ref-caption">底符 20 ＋ 门清荣和 10 ＋ 暗刻五万 4 ＋ 嵌张 2 ＝ 36，向上取整至 <b>40 符</b></div></section>'
}
function paint(){
 box.innerHTML='<header><h2>速查表</h2><nav>'+['点数','役种','算符'].map((v,i)=>'<button data-lookup="tab" data-n="'+i+'" aria-pressed="'+(tab===i)+'">'+v+'</button>').join('')+'</nav><button type="button" class="icon" aria-label="关闭速查表" data-lookup="close">'+icon('close')+'</button></header><div class="ref-body">'+[pointTable,examples,fuTab][tab]()+'</div>';
}
function open(index=0){
 tab=index;filter=0;size=players();const inScore=flow==='score'||flow==='solo'||ronSession;
 dealer=+(!!inScore&&p.seat===0);self=+(!!inScore&&p.self);
 paint();box.showModal()
}

box.addEventListener('click',event=>{
 const b=event.target.closest('[data-lookup]');
 if(!b){if(event.target===box)box.close();return}
 const n=+b.dataset.n;
 switch(b.dataset.lookup){
 case 'winner':dealer=n;break;
 case 'way':self=n;break;
 case 'size':size=n?3:4;break;
 case 'filter':filter=n;break;
 case 'tab':tab=n;break;
 default:box.close();return
 }
 paint()
});
return open;
})();
