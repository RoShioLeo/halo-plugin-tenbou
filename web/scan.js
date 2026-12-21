'use strict';
// Compare normalized ink density and red / green coverage on a 12 × 16 grid.
function feature(img,x,y,w,h){
  const c=document.createElement('canvas');c.width=48;c.height=64;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,48,64);ctx.drawImage(img,x,y,w,h,0,0,48,64);
  const pixels=ctx.getImageData(0,0,48,64).data;
  const levels=[],out=new Float32Array(12*16*3);
  for(let i=0;i<pixels.length;i+=4)levels.push((pixels[i]+pixels[i+1]+pixels[i+2])/3);
  const white=Math.max(110,levels.sort((a,b)=>a-b)[2650]);
  let total=0;
  for(let j=3;j<61;j++)for(let i=3;i<45;i++){
    const z=(j*48+i)*4,idx=(Math.floor(j/4)*12+Math.floor(i/4))*3;
    const r=pixels[z],g=pixels[z+1],b=pixels[z+2];
    const dark=Math.max(0,(white-(r+g+b)/3)/white-.12);
    total+=dark;
    out[idx]+=dark;
    out[idx+1]+=Math.max(0,(r-Math.max(g,b))/200);
    out[idx+2]+=Math.max(0,(g-r)/200);
  }
  const len=Math.sqrt(out.reduce((a,x)=>a+x*x,0))||1;
  return {data:out.map(x=>x/len),total}
}
let refs,photo,box,detected,editing=-1,detail=null;
async function references(){
  if(!refs)refs=await Promise.all(tiles.map(async t=>{
    const img=new Image();img.src=src(t);await img.decode();
    return [t,feature(img,0,0,img.naturalWidth,img.naturalHeight).data]
  }));
  return refs
}
async function recognize(){
  const templates=await references(),n=+$('#pieces').value;
  let img=photo,x=box.x*photo.width,y=box.y*photo.height,w=box.w*photo.width/n,h=box.h*photo.height;
  if(detail&&!detail.calls){
    const selection=photoSelection(photo,box),row=detail.row;
    const aspect=row.width/((row.bottom-row.top+row.bottomEnd-row.topEnd)/2);
    if(aspect/n>.47&&aspect/n<1.14){
      img=straightRow(selection,row,0);x=y=0;w=img.width/n;h=img.height
    }
  }
  return Array.from({length:n},(_,i)=>{
    const f=feature(img,x+i*w,y,w,h);
    if(f.total<35)return 'z5';
    let best=-1,tile='z5';
    for(const [t,v] of templates){
      const confidence=v.reduce((sum,a,j)=>sum+a*f.data[j],0);
      if(confidence>best){best=confidence;tile=t}
    }
    return tile
  })
}
function camera(){
  photo=null;detected=null;editing=-1;
  checkReader();
  popup('拍照识别',`<div class="uploads">
    <label>${icon('camera')}直接拍照<input id="camera" type="file" accept="image/*" capture="environment"></label>
    <label>${icon('photo')}从相册选<input id="album" type="file" accept="image/*"></label></div>
    <p class="sub scan-intro">可框选手牌和副露，记得留出和牌。</p>
    <div id="review"></div>`);
  for(const input of modal.querySelectorAll('input[type=file]'))input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    input.value='';
    cancelScan();const serial=scanSerial;
    try{
      const img=await createImageBitmap(file);
      if(serial===scanSerial&&modal.open)loadPhoto(img);else img.close()
    }catch{say('图片无法读取，请重新选择')}
  }
}
function loadPhoto(pic){
  photo?.close?.();
  if(!modal.querySelector('footer'))modal.appendChild(document.createElement('footer'));
  photo=pic;box={x:0,y:0,w:1,h:1};detected=null;editing=-1;
  $('#review').innerHTML=`<div class="crop"><canvas id="photo"></canvas><div id="frame"></div></div>
  <div class="row scanline"><label><input type="checkbox" id="enhance" checked>自动增强</label>${btn('allPhoto','整张','text')}<select id="pieces" aria-label="本地识别牌数">${Array.from({length:14},(_,i)=>'<option value="'+(14-i)+'">本地 '+(14-i)+' 张</option>').join('')}</select></div>
  <div id="detailView" hidden></div><p id="scanStatus" class="sub" role="status"></p><div id="candidates"></div>`;
  const c=$('#photo'),scale=Math.min(1,1400/pic.width,750/pic.height);
  c.width=Math.round(pic.width*scale);c.height=Math.round(pic.height*scale);c.getContext('2d').drawImage(pic,0,0,c.width,c.height);
  const position=e=>{const r=c.getBoundingClientRect(),norm=x=>Math.min(1,Math.max(0,x));return [norm((e.clientX-r.left)/r.width),norm((e.clientY-r.top)/r.height)]};
  let start;
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);start=position(e)};
  c.onpointermove=e=>{
    if(!start)return;const [x,y]=position(e),[l,t]=start;
    if(Math.abs(x-l)<.02||Math.abs(y-t)<.012)return;
    box={x:Math.min(x,l),y:Math.min(y,t),w:Math.abs(x-l),h:Math.abs(y-t)};framePhoto(true)
  };
  c.onpointerup=c.onpointercancel=()=>{start=null;refreshDetail()};
  $('#pieces').onchange=()=>framePhoto();$('#enhance').onchange=()=>framePhoto();framePhoto()
}
function refreshDetail(){
  const area=$('#detailView');
  detail=null;area.replaceChildren();area.hidden=true;area.classList.remove('zoom');
  if(!$('#enhance').checked)return;
  try{detail=photoDetails(photoSelection(photo,box))}catch{return}
  if(!detail)return;
  area.hidden=false;
  const {rack,calls}=detail;
  for(const canvas of [rack,calls].filter(Boolean)){
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label',canvas===rack?'放大手牌':'放大侧边');
    button.setAttribute('aria-pressed','false');
    button.onclick=()=>{
      const zoom=button.getAttribute('aria-pressed')!=='true';
      area.classList.toggle('zoom',zoom);
      for(const b of area.children)b.setAttribute('aria-pressed',String(zoom&&b===button))
    };
    button.append(canvas);area.append(button)
  }
}
function framePhoto(dragging=false){
  modal.classList.remove('reviewing','correcting');
  const f=$('#frame');
  Object.assign(f.style,{left:100*box.x+'%',top:100*box.y+'%',width:100*box.w+'%',height:100*box.h+'%',backgroundSize:(100/+$('#pieces').value)+'% 100%'});
  cancelScan();detected=null;$('#candidates').innerHTML='';scanButtons()
  detail=null;$('#detailView').hidden=true;
  if(!dragging)refreshDetail()
}
