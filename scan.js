// Reelbook • two orthogonal outlines and colored elliptical sections.
// No external dependencies, image transfers or metric calibration.
(function(){
'use strict';
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
const error=msg=>({error:msg});
const TAU=2*Math.PI;

// Infer the background from the four corners. Interpolate to absorb lighting gradients.
function silhouette(image,cutoff,manual){
  const {width:w,height:h,data:p}=image,area=w*h;
  if(Math.min(w,h)<65)return error('Use a larger, clearer photo.');
  const corner=(x,y)=>{
    const c=[[],[],[]], d=Math.max(4,Math.floor(Math.min(w,h)*.07));
    for(let i=0;i<d;i+=2) for(let j=0;j<d;j+=2){
      const n=4*((y?h-1-i:i)*w+(x?w-1-j:j));
      for(let k=0;k<3;k++)c[k].push(p[n+k]);
    }
    return c.map(median);
  };
  const [a,b,c,d]=manual?[manual,manual,manual,manual]:[corner(0,0),corner(1,0),corner(0,1),corner(1,1)];
  const foreground=new Uint8Array(area), seen=new Uint8Array(area), queue=new Int32Array(area);
  let rim=0;
  for(let y=0;y<h;y++){
    const t=y/(h-1);
    const r=a[0]*(1-t)+c[0]*t,g=a[1]*(1-t)+c[1]*t,bl=a[2]*(1-t)+c[2]*t;
    const dr=(b[0]*(1-t)+d[0]*t-r)/(w-1), dg=(b[1]*(1-t)+d[1]*t-g)/(w-1), db=(b[2]*(1-t)+d[2]*t-bl)/(w-1);
    for(let x=0;x<w;x++){
      const j=y*w+x,i=j*4;
      const dif=Math.max(Math.abs(p[i]-r-x*dr),Math.abs(p[i+1]-g-x*dg),Math.abs(p[i+2]-bl-x*db));
      if(dif>=cutoff && p[i+3]>96){
        foreground[j]=1;
        if(!x||!y||x===w-1||y===h-1)rim++;
      }
    }
  }
  let best=0,second=0,blob;
  for(let n=0;n<area;n++)if(foreground[n]&&!seen[n]){
    let first=0,last=1; queue[0]=n;seen[n]=1;
    while(first<last){
      const i=queue[first++],x=i%w,y=(i/w)|0;
      for(let dy=-1;dy<=1;dy++)if(y+dy>=0&&y+dy<h){
        const j=i+dy*w;
        for(let dx=-1;dx<=1;dx++){
          if(x+dx>=0&&x+dx<w&&foreground[j+dx]&&!seen[j+dx]){
            queue[last++]=j+dx;seen[j+dx]=1;
          }
        }
      }
    }
    if(last>best){second=best;best=last;blob=queue.slice(0,last)}
    else if(last>second)second=last;
  }
  if(best<area*.009)return error('No clear outline. Lower the cutoff or try a closer photo.');
  const top=new Int32Array(w).fill(h),bottom=new Int32Array(w).fill(-1);
  let left=w,right=-1,lo=h,hi=-1;
  for(const i of blob){
    const x=i%w,y=(i/w)|0;
    top[x]=Math.min(top[x],y);bottom[x]=Math.max(bottom[x],y);
    left=Math.min(left,x);right=Math.max(right,x);lo=Math.min(lo,y);hi=Math.max(hi,y);
  }
  if(!left||!lo||right>=w-1||hi>=h-1)return error('Outline touches an edge. Raise the cutoff or leave a margin all around.');
  if(hi-lo>=(right-left)*.91)return error('Rotate the fish sideways or use a cleaner background.');
  if(right-left<Math.max(72,w*.26)||hi-lo<8)return error('Outline too small. Fill more of the frame.');
  let filled=0;
  for(let i=left;i<=right;i++)filled+=bottom[i]-top[i]+1;
  if(best/filled<.45)return error('Outline is too fragmented. Lower the cutoff or change the background.');
  const warning=second>best*.23||rim>.12*(w+h)||best/filled<.78;
  const mask=new Uint8Array(area);
  for(const i of blob)mask[i]=1;
  return {image,left,right,top,bottom,warning,mask};
}
function slice(view,u){
  const {image,left,right,top,bottom}=view;
  const x=Math.round(left+(right-left)*u),r=Math.max(1,Math.round((right-left)/350));
  const lo=Math.max(x-r,left),hi=Math.min(x+r,right)+1;
  const a=median(Array.from(top.subarray(lo,hi))),b=median(Array.from(bottom.subarray(lo,hi)));
  return {x,mid:(a+b)/2,radius:Math.max(.65,(b-a+1)/2),width:right-left,image,mask:view.mask};
}
function sample(section,t){
  const {x,mid,radius,image}=section;
  const y=clamp(Math.round(mid+t*Math.max(radius-1.5,0)),0,image.height-1);
  const index=y*image.width+x;
  if(section.mask[index])return 4*index;
  // Do not paint background holes (such as a forked tail) onto the solid mesh.
  for(let step=1;step<image.height;step++){
    if(section.mask[index-step*image.width])return 4*(index-step*image.width);
    if(section.mask[index+step*image.width])return 4*(index+step*image.width);
  }
  return 4*index;
}
function reconstruct(side,top){
  const n=224,m=72,count=(n+1)*m+2;
  const xyz=new Float32Array(count*3),rgb=new Uint8Array(count*3),idx=[];
  const midY=slice(side,.5).mid,midZ=slice(top,.5).mid;
  for(let i=0;i<=n;i++){
    const u=i/n,s=slice(side,u),t=slice(top,u);
    for(let j=0;j<m;j++){
      const rad=TAU*j/m,theta=rad-.16*Math.sin(2*rad),y=Math.sin(theta),z=Math.cos(theta),k=(i*m+j)*3;
      xyz[k]=u-.5;
      xyz[k+1]=(midY-s.mid+y*s.radius)/s.width;
      xyz[k+2]=(t.mid-midZ+z*t.radius)/t.width;
      const sy=sample(s,-y),tz=sample(t,z);
      // The unobserved flank repeats the visible one. Use dorsal color only above.
      const blend=clamp((y-.68)/.29,0,1);
      for(let a=0;a<3;a++)rgb[k+a]=Math.round((1-blend)*s.image.data[sy+a]+blend*t.image.data[tz+a]);
      const v=i*m+j,next=i*m+(j+1)%m;
      if(i<n)idx.push(v,v+m,next,next,v+m,next+m);
      else idx.push(count-1,next,v);
      if(!i)idx.push(count-2,v,next);
    }
  }
  for(const i of [0,n]){
    const a=(count-2+(i?1:0))*3,b=i*m*3;
    for(let k=0;k<3;k++){
      xyz[a+k]=(xyz[b+k]+xyz[b+3*(m/2)+k])/2;
      rgb[a+k]=rgb[b+k];
    }
  }
  const normal=new Float32Array(xyz.length);
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];
    const x=xyz[b]-xyz[a],y=xyz[b+1]-xyz[a+1],z=xyz[b+2]-xyz[a+2];
    const X=xyz[c]-xyz[a],Y=xyz[c+1]-xyz[a+1],Z=xyz[c+2]-xyz[a+2];
    for(const j of [a,b,c]){
      normal[j]+=y*Z-z*Y;normal[j+1]+=z*X-x*Z;normal[j+2]+=x*Y-y*X;
    }
  }
  for(let i=0;i<normal.length;i+=3){
    const len=Math.hypot(normal[i],normal[i+1],normal[i+2])||1;
    normal[i]/=len;normal[i+1]/=len;normal[i+2]/=len;
  }
  return {xyz,rgb,normal,indices:new Uint16Array(idx)};
}
function exportGLB(mesh){
  const {xyz,normal,rgb,indices}=mesh;
  const colors=new Float32Array(rgb.length);
  rgb.forEach((v,i)=>{const x=v/255;colors[i]=x<=.04045?x/12.92:((x+.055)/1.055)**2.4});
  const arrays=[xyz,normal,colors,indices];
  let length=0;
  const views=arrays.map((a,i)=>{
    const view={buffer:0,byteOffset:length,byteLength:a.byteLength,target:i===3?34963:34962};
    length+=a.byteLength;
    return view;
  });
  const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity);
  xyz.forEach((v,i)=>{min[i%3]=Math.min(min[i%3],v);max[i%3]=Math.max(max[i%3],v)});
  const model={asset:{version:'2.0',generator:'Reelbook experimental two-view model'},
    scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:'Fish outline study • normalized length, no physical scale'}],
    meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},indices:3,material:0}]}],
    materials:[{doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.87}}],
    buffers:[{byteLength:length}],bufferViews:views,accessors:arrays.map((a,i)=>({
      bufferView:i,count:i===3?a.length:a.length/3,componentType:i===3?5123:5126,type:i===3?'SCALAR':'VEC3',...(i===0?{min,max}:{})
    }))};
  const json=new TextEncoder().encode(JSON.stringify(model)),size=(json.byteLength+3)&~3;
  const header=new Uint32Array([0x46546c67,2,28+size+length,size,0x4e4f534a]);
  return new Blob([header,json,new Uint8Array(size-json.length).fill(32),new Uint32Array([length,0x004e4942]),...arrays],{type:'model/gltf-binary'});
}
// A depth buffer and interpolated vertex colors work even where WebGL is unavailable.
function render(mesh,canvas,yaw,pitch,transparent=false){
  const {xyz,rgb,normal,indices}=mesh;
  const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
  const frame=ctx.createImageData(W,H),dst=frame.data,depth=new Float32Array(W*H).fill(-Infinity);
  const pos=new Float32Array(xyz.length),colors=new Float32Array(xyz.length);
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch);
  let l=Infinity,r=-Infinity,t=Infinity,d=-Infinity;
  for(let i=0;i<pos.length;i+=3){
    const x=xyz[i],y=xyz[i+1],z=xyz[i+2],q=z*c-x*s;
    pos[i]=x*c+z*s;pos[i+1]=q*b-y*a;pos[i+2]=y*b+q*a;
    l=Math.min(l,pos[i]);r=Math.max(r,pos[i]);t=Math.min(t,pos[i+1]);d=Math.max(d,pos[i+1]);
    const nx=normal[i],ny=normal[i+1],nz=normal[i+2],nq=nz*c-nx*s;
    const light=.78+.32*Math.max(0,-.23*(nx*c+nz*s)+.53*(ny*a-nq*b)+.81*(ny*b+nq*a));
    for(let j=0;j<3;j++)colors[i+j]=light*rgb[i+j];
  }
  const size=.87*Math.min(W/Math.max(.75,r-l),H/(d-t));
  for(let i=0;i<pos.length;i+=3){
    pos[i]=(pos[i]-(l+r)/2)*size+W/2;pos[i+1]=(pos[i+1]-(t+d)/2)*size+H/2;
  }
  for(let j=0;j<indices.length;j+=3){
    const A=3*indices[j],B=3*indices[j+1],C=3*indices[j+2];
    const ax=pos[A],ay=pos[A+1],bx=pos[B],by=pos[B+1],cx=pos[C],cy=pos[C+1];
    const area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(area>=-1e-6)continue;
    const x0=Math.ceil(Math.min(ax,bx,cx)),x1=Math.floor(Math.max(ax,bx,cx));
    const y0=Math.ceil(Math.min(ay,by,cy)),y1=Math.floor(Math.max(ay,by,cy));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const f=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/area;
      const g=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/area,h=1-f-g;
      if(f<-.00001||g<-.00001||h<-.00001)continue;
      const z=f*pos[A+2]+g*pos[B+2]+h*pos[C+2],offset=y*W+x;
      if(z<=depth[offset])continue;
      depth[offset]=z;
      for(let k=0;k<3;k++)dst[offset*4+k]=colors[A+k]*f+colors[B+k]*g+colors[C+k]*h;
      dst[offset*4+3]=255;
    }
  }
  // Flatten to a neutral backdrop for consistent JPEG previews.
  if(!transparent)for(let i=0;i<dst.length;i+=4)if(!dst[i+3]){
    dst[i]=232;dst[i+1]=241;dst[i+2]=235;dst[i+3]=255;
  }
  ctx.putImageData(frame,0,0);
}
// A synthetic test pair built from known profiles, processed through the same pipeline.
function exampleView(dorsal){
  const width=780,height=340,data=new Uint8ClampedArray(width*height*4);
  data.fill(255);
  const outline=(u,points)=>{
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i];
      if(u<=c)return b+(u-a)/(c-a)*(d-b);
    }
    return points[points.length-1][1];
  };
  for(let x=40;x<=740;x++){
    const u=(x-40)/700;
    const back=outline(u,[[0,.005],[.04,.049],[.14,.107],[.26,.138],[.34,.143],[.46,.139],[.58,.123],[.72,.082],[.8,.05],[.85,.049],[.96,.107],[1,.117]]);
    const belly=outline(u,[[0,.01],[.05,.072],[.17,.12],[.34,.131],[.46,.117],[.64,.085],[.81,.041],[.86,.042],[.97,.11],[1,.118]]);
    const span=outline(u,[[0,.004],[.08,.055],[.2,.077],[.38,.083],[.59,.068],[.76,.035],[.86,.016],[1,.009]]);
    const fin=outline(u,[[0,0],[.24,0],[.33,.065],[.49,.036],[.56,.067],[.67,.072],[.73,.003],[.76,0]]);
    const pelvic=outline(u,[[0,0],[.24,0],[.35,.065],[.37,.004],[.41,0],[.53,0],[.67,.068],[.705,0]]);
    for(let y=0;y<height;y++){
      const v=(y-170)/700;
      if(dorsal?Math.abs(v)>span:v<-(back+fin)||v>belly+pelvic)continue;
      const k=4*(y*width+x),f=dorsal?.06:clamp((v+back)/(back+belly),0,1);
      let color=[28+219*f,87+113*f,78-20*f];
      if(f>.72)color=[235,178,53+(f-.72)*440];
      if(v>belly||v< -back||u>.85){
        color=[217,100,27];
        if(Math.sin(260*u+50*v)>.45)color=[244,152,39];
      }else{
        const band=Math.min(...[.31,.475,.638].map(z=>Math.abs(u-z+.065*v)));
        if(band<.037*(1-f*f)&&f<.8)color=[21,60,53];
        if(u>.21&&Math.sin(u*260)*Math.cos(v*215)>.53)color=color.map(x=>x+27);
      }
      if(!dorsal){
        const eye=Math.hypot(u-.115,v+.031),dot=Math.hypot(u-.832,v+.006);
        if(eye<.028||dot<.035)color=[255,221,91];
        if(eye<.017||dot<.023)color=[8,31,30];
        if(Math.hypot(u-.11,v+.038)<.007)color=[255,255,255];
        if(Math.abs(u-.182+2.9*v*v)<.006&&v>-.051&&v<.098)color=[33,79,61];
        if(u<.087&&Math.abs(v-.23*u)<.005)color=[22,44,38];
      }
      if(dorsal&&Math.abs(v)<.009&&fin>.01)color=[226,139,44];
      data.set(color,k);
    }
  }
  return silhouette({width,height,data},40);
}
function bindRotation(result,view){
  const poses=[[0,0],[0,Math.PI/2],[.46,.43]];
  let mesh,pose=poses[2].slice(),drag=null,request=0;
  function paint(){if(mesh)render(mesh,view,...pose)}
  function update(){
    cancelAnimationFrame(request);
    request=requestAnimationFrame(paint);
  }
  view.onpointerdown=e=>{
    if(drag||!e.isPrimary)return;
    cancelAnimationFrame(request);
    view.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId,base:pose.slice()};
  };
  view.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    pose=[drag.base[0]+(e.clientX-drag.x)*5/view.clientWidth,drag.base[1]+(e.clientY-drag.y)*5/view.clientWidth];update();
  };
  view.onlostpointercapture=view.onpointerup=view.onpointercancel=()=>{drag=null};
  view.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    pose[+(e.key==='ArrowDown'||e.key==='ArrowUp')]+=(e.key==='ArrowRight'||e.key==='ArrowDown') ? .15 : -.15;
    update();
  };
  result.querySelectorAll('[data-pose]').forEach(btn=>btn.onclick=()=>{pose=poses[+btn.dataset.pose].slice();update()});
  function set(value,animate=false){
    cancelAnimationFrame(request);
    mesh=value;
    pose=poses[2].slice();
    if(!value)return;
    if(!animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){paint();return}
    const start=performance.now();
    function intro(now){
      if(!view.isConnected)return;
      const r=clamp((now-start)/1250,0,1),s=(1-Math.cos(r*Math.PI))/2;
      pose=[.46*s,.43*s+Math.sin(Math.PI*s)*.67];
      paint();if(r<1)request=requestAnimationFrame(intro);
    }
    intro(start);
  }
  return {paint,set};
}
// Read only this app's simple self-contained GLB format. Never fetch external URI data.
async function readModel(blob){
  if(!(blob instanceof Blob)||blob.size>2e6)throw Error();
  const buf=await blob.arrayBuffer();
  const [magic,version,total,len,type]=new Uint32Array(buf,0,5);
  if(magic!==0x46546c67||version!==2||total!==buf.byteLength||len>20000||type!==0x4e4f534a)throw Error();
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len)));
  if(json.asset.generator!=='Reelbook experimental two-view model')throw Error();
  const [xyz,normal,colors,indices]=json.bufferViews.slice(0,4).map((v,i)=>{
    const C=i===3?Uint16Array:Float32Array;
    return new C(buf,28+len+v.byteOffset,v.byteLength/C.BYTES_PER_ELEMENT);
  });
  if(xyz.length!==normal.length||xyz.length!==colors.length||xyz.length%3||indices.length%3||xyz.length>1e5||indices.length>1e5)throw Error();
  if(xyz.some(x=>!Number.isFinite(x)||Math.abs(x)>4)||indices.some(i=>i*3>=xyz.length))throw Error();
  const rgb=Uint8Array.from(colors,x=>Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)));
  return {xyz,normal,rgb,indices};
}
// Concept illustration mode preserves the silhouette (including an open forked tail).
// Both flanks share the painting. The depth profile is synthetic throughout.
function guideMesh(image,ratio=.13,hero=false){
  const W=image.width+8,H=image.height+8;
  const data=new Uint8ClampedArray(W*H*4).fill(255);
  for(let y=0;y<image.height;y++)data.set(image.data.subarray(4*y*image.width,4*(y+1)*image.width),4*((y+4)*W+4));
  const shape=silhouette({data,width:W,height:H},35,[255,255,255]);
  if(shape.error)throw Error(shape.error);
  const {left,right,mask}=shape,len=right-left;
  // Flood the exterior to preserve white areas within the painting.
  const queue=[0];mask[0]=2;
  for(let i=0;i<queue.length;i++){
    const v=queue[i];
    for(const j of [v-W,v+W,v-1,v+1])if(mask[j]===0){mask[j]=2;queue.push(j)}
  }
  const dist=new Float32Array(mask.length);
  let deepest=0;
  for(let p=0;p<dist.length;p++)if(mask[p]!==2)
    dist[p]=1+Math.min(dist[p-1],dist[p-W],dist[p-W-1]+.414,dist[p-W+1]+.414);
  for(let p=dist.length-1;p>=0;p--)if(dist[p]){
    dist[p]=Math.min(dist[p],1+dist[p+1],1+dist[p+W],1.414+dist[p+W+1],1.414+dist[p+W-1]);
    deepest=Math.max(dist[p],deepest);
  }
  // Retain the source-pixel fin tips; a two-pixel grid made the contour jagged.
  const step=1,cols=W;
  const grid=new Int32Array(cols*Math.ceil(H/step)).fill(-1);
  const xyz=[],normal=[],rgb=[],uv=[],indices=[];
  for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){
    const p=y*W+x;
    if(!dist[p])continue;
    const u=(x-left)/len;
    const w=clamp(dist[p]/deepest,0,1);
    const profile=Math.min(1,.18+u*6,Math.max(.08,(.915-u)*2));
    const axial=(.5-y/H)*H/len
    const core=hero?Math.sqrt(Math.max(0,1-Math.pow((axial+.001)/(.088-.04*Math.max(0,(u-.45)*2)),2))):1
    const fin=hero?Math.max(.022,Math.min(1,(.866-u)*12))*Math.max(.012,core):Math.min(1,w*7+.08)
    const z=ratio/2*Math.sqrt(w*(2-w))*Math.sqrt(profile)*fin;
    const offset=xyz.length/3;
    grid[(y/step)*cols+x/step]=offset;
    const power=clamp(.5*(1-w),0,.46);
    const nx=(dist[p-1]-dist[p+1])*power,ny=(dist[p+W]-dist[p-W])*power;
    const magnitude=Math.hypot(nx,ny,1);
    for(const sign of [1,-1]){
      xyz.push(u-.5,(H*.5-y)/len,z*sign);
      normal.push(nx/magnitude,ny/magnitude,sign/magnitude);
      for(let k=0;k<3;k++)rgb.push(data[4*p+k]);
      uv.push((x+.5)/W,(y+.5)/H);
    }
  }
  const edges=new Set(),stride=xyz.length/3;
  function mark(a,b){if(!edges.delete(b*stride+a))edges.add(a*stride+b)}
  const face=(a,b,c)=>{
    if(a<0||b<0||c<0)return;
    indices.push(a,b,c,c+1,b+1,a+1);
    mark(a,b);mark(b,c);mark(c,a);
  };
  for(let i=cols;i<grid.length;i++){
    const a=grid[i-cols-1],b=grid[i-cols],c=grid[i-1],d=grid[i];
    if(a>=0&&d>=0){face(a,c,d);face(a,d,b)}
    else{face(a,c,b);face(c,d,b)}
  }
  // Close both flanks at the same rounded rim, rather than bridging a flat
  // strip with opposing flank normals (the bright zipper visible from above).
  const rim=new Map();
  for(const edge of edges){
    const a=Math.floor(edge/stride),b=edge%stride;
    if(!rim.has(a))rim.set(a,new Set());if(!rim.has(b))rim.set(b,new Set());
    rim.get(a).add(b);rim.get(b).add(a);
  }
  for(let pass=0;pass<2;pass++){
    const next=[];
    for(const [a,neighbors] of rim){
      if(neighbors.size!==2)continue;
      const [b,c]=neighbors;
      next.push([a,.5*xyz[3*a]+.25*(xyz[3*b]+xyz[3*c]),.5*xyz[3*a+1]+.25*(xyz[3*b+1]+xyz[3*c+1])]);
    }
    for(const [a,x,y] of next)for(const v of [a,a+1]){xyz[3*v]=x;xyz[3*v+1]=y;xyz[3*v+2]=0}
  }
  normal.fill(0);
  for(let i=0;i<indices.length;i+=3){
    const ids=indices.slice(i,i+3),[a,b,c]=ids.map(v=>3*v);
    const x=xyz[b]-xyz[a],y=xyz[b+1]-xyz[a+1],z=xyz[b+2]-xyz[a+2];
    const X=xyz[c]-xyz[a],Y=xyz[c+1]-xyz[a+1],Z=xyz[c+2]-xyz[a+2];
    const n=[y*Z-z*Y,z*X-x*Z,x*Y-y*X];
    for(const v of ids)for(let k=0;k<3;k++)normal[3*v+k]+=n[k];
  }
  // Smooth the geometric normals over neighboring samples. The chamfer
  // distance grid otherwise leaves a row-by-row lighting pattern at the rim.
  let smooth=Float32Array.from(normal);
  for(let pass=0;pass<2;pass++){
    const next=new Float32Array(smooth.length);
    for(let i=0;i<grid.length;i++){
      const a=grid[i];if(a<0)continue;
      for(let side=0;side<2;side++){
        const at=3*(a+side);let count=2;
        for(let k=0;k<3;k++)next[at+k]=2*smooth[at+k];
        for(const j of [i-1,i+1,i-cols,i+cols]){
          const b=grid[j];if(b===undefined||b<0)continue;count++;
          for(let k=0;k<3;k++)next[at+k]+=smooth[3*(b+side)+k];
        }
        for(let k=0;k<3;k++)next[at+k]/=count;
      }
    }
    for(const a of rim.keys())for(let k=0;k<3;k++)next[3*a+k]=next[3*(a+1)+k]=(next[3*a+k]+next[3*(a+1)+k])*.5;
    smooth=next;
  }
  for(let i=0;i<normal.length;i++)normal[i]=smooth[i];
  for(let i=0;i<normal.length;i+=3){const m=Math.hypot(...normal.slice(i,i+3))||1;for(let k=0;k<3;k++)normal[i+k]/=m}
  return {xyz:new Float32Array(xyz),rgb:new Uint8Array(rgb),normal:new Float32Array(normal),indices:new Uint32Array(indices),uv:new Float32Array(uv),texture:{width:W,height:H,data}};
}
function guideModel(container,canvas,depthRatio){
  if(typeof container==='string')container=document.querySelector(container);
  if(!container)return false;
  try{
    const raw=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
    const ratio=Number.isFinite(depthRatio)?clamp(depthRatio,.035,.35):[.12,.155,.16,.135,.11,.145,.08,.105,.15,.155,.14,.16][canvas.dataset?.fish];
    const mesh=guideMesh(raw,ratio);
    viewerMarkup(container,'Concept model • Drag to rotate. Mirrored artwork and invented thickness. Use real photos for identification.');
    bindRotation(container,container.querySelector('canvas')).set(mesh,true);
    return true;
  }catch{container.textContent='Illustration unavailable. Wait for the artwork to load and try again.';return false}
}

function viewerMarkup(container,label){
    container.innerHTML=`<canvas width="820" height="476" tabindex="0" aria-label="3D study. Drag or use arrow keys to rotate." style="width:100%;display:block;cursor:grab;touch-action:none;border-radius:12px;background:#e8f1eb"></canvas>
    <div style="display:flex;justify-content:center;gap:5px">
    <button style="min-height:48px" type="button" data-pose="0">Side</button>
    <button style="min-height:48px" type="button" data-pose="1">Top</button>
    <button style="min-height:48px" type="button" data-pose="2">Angle</button>
    </div><small>${label}</small>`;
}
async function scanViewer(container,glb){
  if(typeof container==='string')container=document.querySelector(container);
  if(!container)return;
  container.textContent='Opening 3D model…';
  try{
    const mesh=await readModel(glb);
    viewerMarkup(container,'Drag to rotate. Approximate shape, normalized scale.');
    bindRotation(container,container.querySelector('canvas')).set(mesh);
    return true;
  }catch{container.textContent='Unable to open this 3D file.';return false}
}
function scanStudio(initialPhotoDataUrl,onSave){
  const root=document.querySelector('#studio');
  if(!root)return;
  root.innerHTML=`<style>
  #studio .rsIntro{margin:12px 0 16px}
  #studio .rsGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
  #studio .rsCard{padding:18px;border-radius:16px;border:1px solid #d4dfd8;background:white;color:#153633;min-width:0}
  #studio .rsCard h3{font-size:20px;margin-bottom:6px}
  #studio .rsCard p{margin:6px 0 12px;font-size:14px}
  #studio .rsBtn{display:flex;align-items:center;justify-content:center;gap:6px;font-size:15px;line-height:1.2;font-weight:650;min-height:48px;padding:10px 14px;background:#fff;color:#144d46;border:1px solid #b9d1c6;border-radius:12px;touch-action:manipulation}
  #studio .rsBtn:hover{background:#eff6f3}
  #studio .rsPrimary{background:#114f48;color:white;border-color:#114f48}
  #studio .rsPrimary:hover{background:#1c675d}
  #studio .rsButtons{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
  #studio .rsButtons button{flex:1}
  #studio [hidden]{display:none!important}
  #studio .rsStatus{font-size:14px;margin:10px 0;line-height:1.45}
  #studio .rsBad{color:#85380d;font-weight:600}
  #studio .rsPic{display:block;width:100%;max-height:275px;object-fit:contain;background:#eaf2ec;border-radius:10px;cursor:default}
  #studio .rsCut{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:14px}
  #studio .rsCut input{accent-color:#155148;min-height:44px;min-width:96px;flex:1;padding:0}
  #studio .rsBuild{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:15px;margin:18px 0}
  #studio .rsBuild button{min-width:200px}
  #studio .rsView{display:block;width:100%;max-width:780px;border-radius:12px;touch-action:none;cursor:grab;margin:0 auto}
  #studio .rsView:active{cursor:grabbing}
  #studio .rsView:focus-visible{outline:3px solid #0e7c71}
  #studio .rsResult{scroll-margin-top:16px}
  #studio details summary{padding:10px 0;font-size:15px}
  #studio .rsNote{font-size:14px;line-height:1.45;color:#536966}
  @media(max-width:680px){#studio .rsGrid{grid-template-columns:1fr} #studio .rsCard{padding:14px} #studio .rsBuild button{width:100%}}
  </style>
  <div class="rsIntro"><strong>For a model or an already legally retained fish only.</strong> Never delay a release. Use a flat, plain background that contrasts with the whole fish. Remove hands, props and shadows. Keep the nose left, body straight and every edge in frame.</div>
  <div class="rsButtons" style="margin:0 0 15px"><button class="rsBtn rsExample" type="button">Try a 3D example · no photos needed</button></div>
  <div class="rsGrid">${['Side','Top'].map((label,i)=>`
    <div class="rsCard" data-rs="${i}">
      <h3>${i+1}. ${label} view</h3>
      <p>${i?'Look straight down the back, 90° from the side view. Keep the nose left.':'Show one full flank with the dorsal fin up. Keep the lens parallel to the body.'}</p>
      <canvas class="rsPic" hidden aria-label="${label} photo with outline"></canvas>
      <div class="rsStatus" role="status"></div>
      <div class="rsButtons"><button type="button" class="rsBtn rsPrimary rsPick">Add ${label.toLowerCase()} photo</button>
      <input type="file" accept="image/*" hidden>
      <button type="button" class="rsBtn rsRotate" hidden>Rotate 90°</button>
      <button type="button" class="rsBtn rsFlip" hidden>Flip</button></div>
      <details hidden><summary>Adjust outline</summary>
      <p>Tap the background in the photo to sample it. Raise the cutoff for shadows or lower it to recover missing fins.</p>
      <label class="rsCut">Cutoff <output>40</output><input aria-label="${label} view cutoff" type="range" min="8" max="175" value="40"></label>
      <button type="button" class="rsBtn rsAuto">Reset outline</button></details>
    </div>`).join('')}</div>
  <div class="rsBuild"><span class="rsNote" role="status">Add both views to begin.</span><button type="button" class="rsBtn rsPrimary" disabled>Build 3D model</button></div>
  <div class="rsCard rsResult" hidden>
    <h3 tabindex="-1">Your 3D study</h3>
    <p>Drag to rotate or use arrow keys. Choose your favorite angle.</p>
    <canvas class="rsView" width="820" height="476" tabindex="0" aria-label="Rotatable 3D model. Use the arrow keys or drag."></canvas>
    <div class="rsButtons"><button class="rsBtn" data-pose="0" type="button">Side</button><button class="rsBtn" data-pose="1" type="button">Top</button><button class="rsBtn" data-pose="2" type="button">Angle</button></div>
    <p class="rsNote">Two outlines form rounded slices. The colors come from your photos. The far side is mirrored, and fins, gaps and thickness are approximate. The file uses a normalized length of one unit. Never use this for legal length, weight or identification.</p>
    <div class="rsButtons"><button class="rsBtn rsPrimary rsSwim" type="button">Watch it swim</button><button class="rsBtn rsPrimary rsSave" type="button">Add to log</button><button class="rsBtn rsDownload" type="button">Download GLB</button></div>
    <div role="status" class="rsStatus"></div>
    <button class="rsBtn rsBack" type="button">Back to photos</button>
  </div>
  <div class="rsNote">Experimental reconstruction • Photos are processed in this browser. A saved model contains photo-derived colors and a preview.</div>`;
  const get=s=>root.querySelector(s);
  const build=get('.rsBuild button'),status=get('.rsBuild span'),result=get('.rsResult'),view=get('.rsView');
  const save=get('.rsSave'),saveStatus=get('.rsResult .rsStatus');
  const inputs=[null,null],viewer=bindRotation(result,view);
  let mesh=null,glb=null,demo=false;
  function refresh(){
    if(!demo){result.hidden=true;mesh=null;glb=null;viewer.set(null)}
    build.disabled=true;
    if(!inputs.every(Boolean)){status.textContent='Fit both outlines to continue.';return}
    const [s,t]=inputs;
    if(s.image.width===t.image.width&&s.image.height===t.image.height&&s.image.data.every((v,i)=>v===t.image.data[i])){
      status.textContent='These photos match. Add a different view.';return;
    }
    const height=v=>slice(v,.5).radius/(v.right-v.left);
    status.textContent=height(t)>height(s)*1.15?'Top looks wider than side. Check both views.':'Check that both outlines follow the fish.';
    build.disabled=false;
  }
  function prepare(i){
    const card=get('[data-rs="'+i+'"]'),q=s=>card.querySelector(s);
    const field=q('[type=file]'),cut=q('input[type=range]'),pic=q('canvas'),info=q('.rsStatus');
    const pick=q('.rsPick'),rotate=q('.rsRotate'),flip=q('.rsFlip'),adjust=q('details');
    let source=null,angle=0,mirror=false,manual=null,pixels=null,loadID=0,pending=0;
    const ctx=pic.getContext('2d',{willReadFrequently:true});
    function trace(){
      if(!pixels)return;
      q('output').textContent=cut.value;
      ctx.putImageData(pixels,0,0);
      const v=silhouette(pixels,+cut.value,manual);
      inputs[i]=v.error?null:v;
      if(!v.error){
        ctx.beginPath();
        for(let x=v.left;x<=v.right;x++)ctx.lineTo(x,v.top[x]);
        for(let x=v.right;x>=v.left;x--)ctx.lineTo(x,v.bottom[x]);
        ctx.closePath();ctx.strokeStyle='#082526';ctx.lineWidth=Math.max(2,pic.width/145);ctx.stroke();
        ctx.strokeStyle='#ffbe53';ctx.lineWidth=Math.max(1,pic.width/280);ctx.stroke();
      }
      info.textContent=v.error||(v.warning?'Check for shadows or missing parts. Adjust if needed.':'Does the gold line fit the fish?');
      info.classList.toggle('rsBad',!!(v.warning||v.error));
      refresh();
    }
    function align(){
      if(!source)return;
      const vertical=angle%2!==0;
      pic.width=vertical?source.height:source.width;
      pic.height=vertical?source.width:source.height;
      ctx.save();ctx.translate(pic.width/2,pic.height/2);ctx.scale(mirror?-1:1,1);ctx.rotate(angle*Math.PI/2);
      ctx.drawImage(source,-source.width/2,-source.height/2);ctx.restore();
      pixels=ctx.getImageData(0,0,pic.width,pic.height);
      pic.hidden=rotate.hidden=flip.hidden=adjust.hidden=false;
      trace();
    }
    async function load(url){
      const id=++loadID;
      source=pixels=manual=inputs[i]=null;
      pic.hidden=rotate.hidden=flip.hidden=adjust.hidden=true;
      refresh();
      info.textContent='Reading photo…';
      try{
        const image=new Image();
        image.src=url;
        await image.decode();
        if(id!==loadID||!card.isConnected)return;
        const scale=Math.min(1,840/Math.max(image.naturalWidth,image.naturalHeight));
        source=document.createElement('canvas');
        source.width=Math.round(image.naturalWidth*scale);source.height=Math.round(image.naturalHeight*scale);
        source.getContext('2d').drawImage(image,0,0,source.width,source.height);
        angle=source.height>source.width?1:0;mirror=false;cut.value=40;
        pick.textContent=i?'Replace top':'Replace side';
        align();
      }catch{
        if(id===loadID){info.textContent='Cannot read that format. Try a JPEG or PNG.';info.classList.add('rsBad')}
      }
    }
    pick.onclick=()=>field.click();
    field.onchange=async()=>{
      const file=field.files[0];if(!file)return;
      const url=URL.createObjectURL(file);field.value='';
      try{await load(url)}finally{URL.revokeObjectURL(url)}
    };
    rotate.onclick=()=>{angle=(angle+(mirror?3:1))%4;align()};
    flip.onclick=()=>{mirror=!mirror;align()};
    cut.oninput=()=>{cancelAnimationFrame(pending);pending=requestAnimationFrame(trace)};
    q('.rsAuto').onclick=()=>{manual=null;cut.value=40;trace()};
    adjust.ontoggle=()=>{pic.style.cursor=adjust.open?'crosshair':'default'};
    pic.onclick=e=>{
      if(!pixels||!adjust.open)return;
      const box=pic.getBoundingClientRect(),ratio=Math.min(box.width/pic.width,box.height/pic.height);
      const x=Math.floor(pic.width/2+(e.clientX-box.x-box.width/2)/ratio);
      const y=Math.floor(pic.height/2+(e.clientY-box.y-box.height/2)/ratio);
      if(x<0||x>=pic.width||y<0||y>=pic.height)return;
      const k=4*(y*pic.width+x);
      manual=Array.from(pixels.data.slice(k,k+3));adjust.open=true;trace();
    };
    return load;
  }
  const loadSide=prepare(0);prepare(1);
  if(typeof initialPhotoDataUrl==='string'&&/^(data:image\/|blob:)/i.test(initialPhotoDataUrl))loadSide(initialPhotoDataUrl);
  function display(example){
    demo=example;
    try{
      mesh=example?reconstruct(exampleView(false),exampleView(true)):reconstruct(...inputs);
      glb=exportGLB(mesh);
      viewer.set(mesh,example);
      result.hidden=false;saveStatus.textContent='';save.disabled=false;
      save.hidden=example||typeof onSave!=='function';
      const heading=result.querySelector('h3');
      heading.textContent=example?'Stylized demo · synthetic fish':'Your 3D study';
      heading.focus({preventScroll:true});
      result.scrollIntoView({block:'start',behavior:'auto'});
    }catch{status.textContent='Unable to build. Try smaller, clearer photos.'}
  }
  build.onclick=()=>{if(!build.disabled)display(false)};
  get('.rsExample').onclick=()=>display(true);
  get('.rsBack').onclick=()=>{
    if(demo){demo=false;refresh()}
    get('.rsPick').focus({preventScroll:true});
    get('.rsGrid').scrollIntoView({block:'start'});
  };
  save.onclick=async()=>{
    if(!mesh||save.disabled)return;
    save.disabled=true;saveStatus.textContent='Saving…';const previous=mesh;
    try{
      viewer.paint();
      const preview=view.toDataURL('image/jpeg',.85);
      const ok=await onSave({preview,glb,method:'Two-view elliptical sections',views:2,scale:'normalized',createdAt:new Date().toISOString()});
      if(ok===false)throw Error();
      if(previous===mesh){saveStatus.textContent='Complete the log entry to save this model.';save.disabled=false}
    }catch{
      if(previous===mesh){saveStatus.textContent='Could not save. Try downloading the GLB.';save.disabled=false}
    }
  };
  get('.rsSwim').onclick=()=>{if(glb)replayCatch(glb,demo?'Practice fish':'Your catch')}
  get('.rsDownload').onclick=()=>{
    if(!glb)return;
    const a=document.createElement('a');a.href=URL.createObjectURL(glb);a.download=(demo?'Reelbook-synthetic-demo-':'Reelbook-')+new Date().toISOString().slice(0,10)+'.glb';
    root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  };
}
window.openStudy=readModel;window.buildStudy=guideMesh;window.paintStudy=render;window.traceOutline=silhouette;
window.scanStudio=scanStudio;
window.scanViewer=scanViewer;
window.guideModel=guideModel;
})();
