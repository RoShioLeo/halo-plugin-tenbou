'use strict';
const meldLabels={chi:'吃',pon:'碰',kan:'明杠',closed:'暗杠'};
let review,aiReady=false,activeJob,scanSerial=0,haloCsrf=false,loginRequired=false;
function cancelScan(){
  scanSerial++;activeJob?.abort();activeJob=null;review=null;editing=-1
}
async function checkReader(){
  if(!/^https?:$/.test(location.protocol))return;
  try{
    const r=await fetch('api/status',{cache:'no-store'});
    const status=r.ok?await r.json():{};
    aiReady=status.ready===true;haloCsrf=status.csrf===true;loginRequired=status.loginRequired===true;
  }catch{aiReady=false;loginRequired=false}
  if(photo&&$('#scanStatus')&&!review&&!activeJob&&modal.open)scanButtons()
}
function scanButtons(){
  modal.querySelector('footer').innerHTML=btn('detect','本地识别',aiReady?'soft':'primary')+
    (aiReady?btn('aiScan','AI 识别','primary'):'');
  $('#scanStatus').textContent=aiReady?'AI 只上传选区，本地识别不上传。':
    loginRequired?'登录博客后可用 AI 识别。':'本地识别不上传图片。'
}
async function readFromModel(image,signal){
  const headers={'Content-Type':'image/jpeg','X-Tenbou':'photo','X-Players':String(players())};
  if(haloCsrf){
    const res=await fetch('api/csrf',{cache:'no-store',signal});
    if(!res.ok)throw Error('登录已过期，请重新登录');
    const csrf=await res.json();
    if(csrf.token)headers[csrf.headerName]=csrf.token
  }
  const response=await fetch('api/recognize',{method:'POST',headers,body:image,signal,redirect:'error'});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(data.error||([401,403].includes(response.status)?'请重新登录或检查识别权限':'识别失败，请重试'));
  return data
}
function cropJpeg(){
  const source=photoSelection(photo,box);
  if(Math.min(source.width,source.height)<24)throw Error('选区太小，请重新框选');
  const c=detail?detailSheet(source,detail):source;
  return new Promise((resolve,reject)=>c.toBlob(b=>b&&b.size<=5242880?resolve(b):reject(Error('请缩小选区')),'image/jpeg',.94))
}
async function startReader(kind){
  if(kind==='aiScan'&&!aiReady)return;
  cancelScan();
  const serial=scanSerial,controller=activeJob=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),75000);
  const body=$('#candidates');
  body.innerHTML='';
  modal.querySelector('footer').innerHTML=btn('cancelScan','取消识别','soft');
  $('#scanStatus').textContent=kind==='aiScan'?'AI 正在读取手牌和副露…':'正在比对牌面…';
  try{
    let data;
    if(kind==='aiScan'){
      const image=await cropJpeg();
      if(serial!==scanSerial)return;
      data=await readFromModel(image,controller.signal);
    }else data={hand:await recognize(),melds:[],win:null,uncertain:[]};
    if(serial!==scanSerial||!modal.open)return;
    setReview(data,kind)
  }catch(error){
    if(serial!==scanSerial||!modal.open)return;
    scanButtons();
    $('#scanStatus').textContent=controller.signal.aborted?'识别超时，请重试':error.message||'识别失败'
  }finally{clearTimeout(timeout);if(serial===scanSerial)activeJob=null}
}
function setReview(data,kind){
  if(!Array.isArray(data.hand)||data.hand.length>18||!data.hand.length||!Array.isArray(data.melds)||data.melds.length>4)throw Error('没有读到手牌');
  const safe=t=>tiles.includes(t)?t:null;
  // When a distant row is tiny the two views share too little detail to trust a match.
  const row=detail?.row;
  const distant=row&&Math.min(row.bottom-row.top,row.bottomEnd-row.topEnd)<48;
  const groups=data.melds.map(m=>{
    if(!Object.hasOwn(meldLabels,m.type)||!Array.isArray(m.tiles)||![3,4].includes(m.tiles.length))throw Error('请检查副露');
    return {type:m.type,list:m.tiles.map(safe),pending:m.needsReview===true||!!distant}
  });
  review={kind,groups,uncertain:new Set(data.uncertain||[]),win:Number.isInteger(data.win)&&data.win>=0&&data.win<data.hand.length?data.win:null};
  detected=data.hand.map(safe);editing=-1;showScan()
}
function reviewedHand(){
  const all=detected.concat(review.groups.flatMap(g=>g.list));
  if(!all.length||all.some(t=>!tiles.includes(t)))throw Error('请补齐问号牌');
  const bad=badTile(all);if(bad)throw Error(bad);
  if(detected.length+review.groups.length*3>14)throw Error('超过 14 张，请检查重复牌或副露');
  if(review.uncertain.size)throw Error('请核对标记的牌');
  if(review.groups.some(g=>g.pending))throw Error('请确认标记的副露');
  const a=detected.slice();
  if(review.win!=null&&a.length+review.groups.length*3===14)a.push(...a.splice(review.win,1));
  const h={a,sets:review.groups.map(m=>meld(m.type,m.list)),dora:[],ura:[]};
  validateHand(h);return h
}
function reviewTarget(){
  const [group,index]=String(editing).split('/').map(Number);
  return {group,index,list:group<0?detected:review.groups[group].list}
}
function scanTiles(a,g){
  return a.map((t,i)=>{
    const id=g+'/'+i,flag=g<0&&review.uncertain.has(i);
    const cls='scan-item'+(editing===id?' picked':'')+(flag?' unsure':'')+(g<0&&review.win===i?' winning':'');
    return btn('correct:'+id,(t?face(t):'?')+(flag?'<b>?</b>':''),'tile '+cls,'aria-label="校对第 '+(i+1)+' 张 '+(t?label(t):'未知牌')+'"')
  }).join('')
}
function showScan(){
  modal.classList.add('reviewing');
  modal.classList.toggle('correcting',editing!==-1);
  const {groups,kind}=review;
  const n=detected.length+groups.length*3;
  const groupRows=groups.map((group,i)=>`<div class="group-row${group.pending?' pending':''}"><div class="scan-set">${scanTiles(group.list,i)}</div>
    <select data-group="${i}" aria-label="副露类型">${Object.entries(meldLabels).filter(([k])=>['chi','pon'].includes(k)===(group.list.length===3)).map(([k,v])=>'<option value="'+k+'" '+(k===group.type?'selected':'')+'>'+v+'</option>').join('')}</select>
    <div class="set-actions">${group.pending?btn('verifySet:'+i,'确认','text verify-set'):''}
    ${btn('split:'+i,'拆开','text')+icoBtn('dropSet:'+i,'trash','移除这组')}</div></div>`).join('');
  let issue='',checked;
  try{checked=reviewedHand()}catch(e){issue=e.message}
  const winHint=n===14?(review.win!=null?'第 '+(review.win+1)+' 张为和牌':'默认最后一张和牌'):'可导入后继续补牌';
  $('#scanStatus').textContent=(kind==='aiScan'?'AI 识别':'本地识别')+' · '+n+' / 14';
  let edit='';
  if(editing==='win'){
    edit='<div class="row"><span class="sub">选择和牌</span>'+btn('cancelWin','取消','text')+'</div><div class="palette small">'+paletteView('addWin')+'</div>'
  }else if(editing!==-1){
    const {index,group,list}=reviewTarget();
    const actions=group===-1?btn('dropTile','删除','text')+(list[index]?btn('asWin','设为和牌','text'):''):'';
    edit='<div class="row"><span class="sub">点下方换牌</span><div class="actions">'+actions+btn('keepTile','确认','soft')+'</div></div><div class="palette small">'+paletteView('correctTile')+'</div>'
  }
  const needsWin=n===13&&checked&&review.win==null;
  if(needsWin&&editing===-1){
    const choices=waitingTiles(checked,p);
    edit='<div class="scan-waits">'+btn('chooseWin',icon('plus')+'补和牌','soft mint')+
      choices.map(t=>tile(t,'addWin:'+t,'','补入'+label(t))).join('')+'</div>'
  }
  const add=n<14&&!needsWin&&!(n===13&&groups.some(g=>g.pending))?btn('addTile',icon('plus'),'tile add-tile','aria-label="补一张牌"'):'';
  $('#candidates').innerHTML='<div class="scan-rack">'+scanTiles(detected,-1)+add+'</div>'+groupRows+
    (edit||'<p class="'+(issue?'issue':'sub')+'">'+(issue?esc(issue):'点牌可修改，'+winHint+'。')+'</p>');
  modal.querySelector('footer').innerHTML=btn('again','重新识别','soft')+btn('useScan','导入手牌','primary',issue?'disabled':'');
  if(editing!==-1)$('#candidates .palette').scrollIntoView({block:'nearest'})
}
function reviewAction(action,value){
  if(action==='chooseWin')editing='win';
  if(action==='cancelWin')editing=-1;
  if(action==='addWin'){
    if(detected.length+review.groups.length*3!==13)return;
    const h=reviewedHand();
    validateHand({...h,a:[...h.a,value]});
    review.win=detected.length;detected.push(value);editing=-1
  }
  if(action==='correct')editing=editing===value?-1:value;
  if(action==='verifySet'){review.groups[+value].pending=false;editing=-1}
  if(action==='addTile'){editing='-1/'+detected.length;detected.push(null)}
  if(action==='split'||action==='dropSet'){
    const [set]=review.groups.splice(+value,1);
    if(action==='split')detected.push(...set.list);
    editing=-1
  }
  if(['keepTile','asWin','correctTile','dropTile'].includes(action)){
    const {index,group,list}=reviewTarget();
    if(action==='correctTile')list[index]=value;
    if(group<0){
      review.uncertain.delete(index);
      if(action==='asWin')review.win=index;
      if(action==='dropTile'){
        list.splice(index,1);
        review.uncertain=new Set([...review.uncertain].map(i=>i>index?i-1:i));
        if(review.win===index)review.win=null;else if(review.win>index)review.win--
      }
    }
    editing=-1
  }
  showScan()
}
modal.addEventListener('change',e=>{
  const i=e.target.dataset.group;
  if(i!=null){review.groups[+i].type=e.target.value;showScan()}
});
modal.addEventListener('close',cancelScan);
modal.addEventListener('close',()=>modal.classList.remove('reviewing','correcting'));
checkReader();
