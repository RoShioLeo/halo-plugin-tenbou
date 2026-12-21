'use strict';
// All coordinates, including the context view, are relative to the user's selection.
function photoCanvas(w,h){
  const c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));
  return c
}
function photoSelection(pic,area){
  const w=area.w*pic.width,h=area.h*pic.height,k=Math.min(1,2048/Math.max(w,h));
  const c=photoCanvas(w*k,h*k),ctx=c.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(pic,area.x*pic.width,area.y*pic.height,w,h,0,0,c.width,c.height);
  return c
}
// Find light, low-chroma regions. Work on a bounded grid even on a phone.
function tileRegions(source){
  const scale=Math.min(1,760/Math.max(source.width,source.height));
  const c=photoCanvas(source.width*scale,source.height*scale),w=c.width,h=c.height;
  const ctx=c.getContext('2d');ctx.drawImage(source,0,0,w,h);
  const data=ctx.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++){
    const r=data[i*4],g=data[i*4+1],b=data[i*4+2],v=Math.max(r,g,b);
    if(v>=128&&v-Math.min(r,g,b)<v*.205)mask[i]=1
  }
  const parts=[],queue=new Int32Array(w*h);
  for(let i=0;i<mask.length;i++){
    if(!mask[i])continue;
    let l=w,r=0,t=h,b=0,end=1;
    queue[0]=i;mask[i]=0;
    const visit=j=>{if(mask[j]){mask[j]=0;queue[end++]=j}};
    for(let j=0;j<end;j++){
      const n=queue[j],x=n%w,y=Math.floor(n/w);
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
      for(let d=1;d<=2;d++){
        if(x>=d)visit(n-d);
        if(x+d<w)visit(n+d);
        visit(n-w*d);visit(n+w*d)
      }
    }
    if(end<60||b-t<9||r-l<7)continue;
    const top=new Int16Array(r-l+1).fill(h),bottom=new Int16Array(r-l+1);
    for(let j=0;j<end;j++){
      const n=queue[j],x=n%w-l,y=Math.floor(n/w);
      top[x]=Math.min(top[x],y);bottom[x]=Math.max(bottom[x],y)
    }
    parts.push({l,r,t,b,top,bottom,size:end})
  }
  return {parts,w,h}
}
const photoMedian=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
// Median slopes ignore rounded corners, printed symbols and overlapping tiles.
function tileEdge(values){
  const step=Math.ceil(values.length/48),slopes=[];
  for(let i=0;i<values.length;i+=step)
    for(let j=i+step;j<values.length;j+=step)
      if(j-i>values.length*.3)slopes.push((values[j]-values[i])/(j-i));
  const slope=photoMedian(slopes);
  return {slope,y:photoMedian(Array.from(values,(v,i)=>v-i*slope))}
}
function endShift(part,a,z,fromRight){
  const edge=[],n=part.r-part.l;
  // Sample the side between the rounded corners to measure horizontal shear.
  for(let j=2;j<=10;j++){
    for(let d=0;d<n/5;d++){
      const i=fromRight?n-d:d;
      const y=((a.y+a.slope*i)*(12-j)+(z.y+z.slope*i)*j)/12;
      if(part.top[i]<=y&&y<=part.bottom[i]){edge.push(i);break}
    }
  }
  return edge.length===9?tileEdge(edge).slope*12:0
}
function locateTiles(source){
  const {parts,w,h}=tileRegions(source);
  let best=null;
  for(const part of parts){
    const {l,r,b,top,bottom}=part,len=r-l;
    if(len<w*.24||b<h*.44||len<55)continue;
    const a=tileEdge(top),z=tileEdge(bottom);
    const left=z.y-a.y,right=left+(z.slope-a.slope)*len,height=(left+right)/2;
    if(height<12||len/height<3.2||len/height>18||Math.min(left,right)<height*.70||
      Math.abs(a.slope)>.85||part.size<height*len*.34)continue;
    let aligned=0,ink=0;
    for(let i=0;i<=len;i++){
      if(Math.abs(top[i]-a.y-i*a.slope)<height*.17&&Math.abs(bottom[i]-z.y-i*z.slope)<height*.17)aligned++;
      ink+=bottom[i]-top[i]+1
    }
    if(aligned<len*.6||part.size>ink*.975)continue;
    const score=(b/h)**2*Math.sqrt(len/w)*Math.min(1,len/height/6)*aligned/len;
    if(!best||score>best.score)best={part,score,a,z,height}
  }
  if(!best)return null;
  const {part,a,z,height}=best;
  let {l,r}=part;
  // Glare or a border around one tile can split a continuous row.
  const near=parts.filter(o=>o!==part&&Math.abs((o.b-o.t)-height)<.28*height&&
    Math.abs(o.t-a.y-(o.l-part.l)*a.slope)<height*.26);
  for(let prev=-1;prev!==r-l;){
    prev=r-l;
    for(const o of near)if(Math.max(l-o.r,o.l-r)<height*.17){
      l=Math.min(l,o.l);r=Math.max(r,o.r)
    }
  }
  const side=parts.filter(o=>{
    if(o===part||o.size<height*height*.11||o.b-o.t>height*2.5||o.r-o.l>height*6)return false;
    const x=(o.l+o.r)/2,dy=(o.b+o.t)/2-(a.y+z.y+(x-part.l)*(a.slope+z.slope))/2;
    if(Math.abs(dy)>height&&(o.l===0||o.r===w-1))return false;
    return (o.r<=l+height*.2||o.l>=r-height*.2)&&Math.abs(dy)<height*1.85&&
      Math.max(l-o.r,o.l-r)<height*5
  });
  const sx=source.width/w,sy=source.height/h;
  const row={x:l*sx,width:(r-l+1)*sx,top:(a.y+a.slope*(l-part.l))*sy,bottom:(z.y+1+z.slope*(l-part.l))*sy,
    topEnd:(a.y+a.slope*(r-part.l))*sy,bottomEnd:(z.y+1+z.slope*(r-part.l))*sy};
  const dx=endShift(part,a,z,false),ex=endShift(part,a,z,true);
  row.leftShift=Math.abs(dx)<height*.65?dx*sx:0;
  row.rightShift=Math.abs(ex)<height*.65?ex*sx:0;
  if(Math.min(row.bottom-row.top,row.bottomEnd-row.topEnd)<height*sy*.6)return null;
  const bounds=(list,pad)=>{
    const x=Math.max(0,Math.min(...list.map(o=>o.l))-pad),y=Math.max(0,Math.min(...list.map(o=>o.t))-pad);
    return {x:x*sx,y:y*sy,w:(Math.min(w,Math.max(...list.map(o=>o.r))+pad)-x)*sx,
      h:(Math.min(h,Math.max(...list.map(o=>o.b))+pad)-y)*sy}
  };
  return {row,side:side.length?bounds(side,height):null}
}

// Project the four estimated edges onto a rectangle. The height ratio gives
// the perspective term along the row. Never rotate individual called tiles.
function straightRow(source,row,pad=.15){
  const {x,width,top,bottom,topEnd,bottomEnd,leftShift=0,rightShift=0}=row;
  const left=bottom-top,right=bottomEnd-topEnd,ratio=left/right;
  const height=(left+right)/2,margin=height*pad;
  const k=Math.min(4,1800/(width+margin*2),350/height);
  const c=photoCanvas((width+margin*2)*k,(height+margin*2)*k);
  const ctx=c.getContext('2d'),src=source.getContext('2d').getImageData(0,0,source.width,source.height).data;
  const out=ctx.createImageData(c.width,c.height),dst=out.data;
  for(let i=0;i<c.width;i++){
    const u=((i+.5)/k-margin)/width,t=u*ratio/(1-u+u*ratio);
    const shift=leftShift+(rightShift-leftShift)*t;
    const x0=x+width*t-.5-Math.min(0,leftShift)*(1-t)-Math.max(0,rightShift)*t;
    for(let j=0;j<c.height;j++){
      const v=((j+.5)/k-margin)/height;
      const xx=Math.max(0,Math.min(source.width-1.001,x0+v*shift)),pixel=Math.floor(xx),fx=xx-pixel;
      const tx=(xx+.5-x)/width;
      const yy=Math.max(0,Math.min(source.height-1.001,top+(topEnd-top)*tx+(left+(right-left)*tx)*v-.5));
      const line=Math.floor(yy),fy=yy-line,p=(pixel+line*source.width)*4,q=p+source.width*4,d=(j*c.width+i)*4;
      for(let ch=0;ch<3;ch++){
        const value=(src[p+ch]*(1-fx)+src[p+4+ch]*fx)*(1-fy)+(src[q+ch]*(1-fx)+src[q+4+ch]*fx)*fy;
        dst[d+ch]=(value-128)*1.08+128
      }
      dst[d+3]=255
    }
  }
  ctx.putImageData(out,0,0);return c
}

function photoDetails(source){
  const found=locateTiles(source);
  if(!found)return null;
  const {row,side}=found;
  const rack=straightRow(source,row);
  let calls=null;
  if(side){
    const k=Math.min(5,1160/side.w,480/side.h);
    calls=photoCanvas(side.w*k,side.h*k);
    const ctx=calls.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(source,side.x,side.y,side.w,side.h,0,0,calls.width,calls.height)
  }
  return {rack,calls,row}
}

// A preserves separated winning tiles. B and C are detail views of A, never extra tiles.
function detailSheet(source,{rack,calls}){
  const panels=[source,rack,calls].filter(Boolean);
  const sizes=panels.map((p,i)=>{
    const k=Math.min(1740/p.width,(i===0?960:i===1?360:480)/p.height,i===0?1.4:2);
    return [Math.round(p.width*k),Math.round(p.height*k)]
  });
  const sheet=photoCanvas(1810,sizes.reduce((s,[,h])=>s+h+18,0));
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#202a2b';ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.fillStyle='white';ctx.font='bold 30px sans-serif';
  let y=0;
  panels.forEach((p,i)=>{
    const [w,h]=sizes[i];
    ctx.fillText('ABC'[i],12,y+Math.min(40,h));
    ctx.drawImage(p,52+(1740-w)/2,y+9,w,h);
    y+=h+18
  });
  return sheet
}
