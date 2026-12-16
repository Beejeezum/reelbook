// Reelbook guide animation. WebGL 2 or 1. The host owns canvas size and timing.
// Release with destroy(). Recreate after WebGL context restoration.
(function(){
'use strict';
const N=32,TAU=2*Math.PI;
const vertex=`
precision highp float;
attribute vec3 aPos,aNormal,aRGB;
uniform vec4 spine[33];
uniform vec4 camera;
uniform vec4 fit;
varying mediump vec3 vNormal,vRGB,vSpace;
vec3 rotateScene(vec3 p){
  vec2 xz=vec2(camera.x*p.x+camera.y*p.z,camera.x*p.z-camera.y*p.x);
  return vec3(xz.x,camera.z*p.y-camera.w*xz.y,camera.w*p.y+camera.z*xz.y);
}
void main(){
  float u=clamp(aPos.x+.5,0.,1.)*32.;
  int i=int(min(floor(u),31.));
  vec4 s=mix(spine[i],spine[i+1],u-float(i));
  vec2 axis=normalize(s.zw);
  vec3 pos=vec3(s.x-aPos.z*axis.y,aPos.y,s.y+aPos.z*axis.x);
  vec3 n=vec3(axis.x*aNormal.x-axis.y*aNormal.z,aNormal.y,axis.y*aNormal.x+axis.x*aNormal.z);
  vSpace=pos;
  vNormal=rotateScene(n);
  vRGB=aRGB;
  vec3 q=rotateScene(pos);
  gl_Position=vec4((q.xy-fit.xy)*fit.zw,-q.z,1.);
}`;
const fragment=`
precision mediump float;
varying mediump vec3 vNormal,vRGB,vSpace;
uniform float clock;
void main(){
  vec3 n=normalize(vNormal+vec3(0.,0.,0.0001));
  vec3 sun=normalize(vec3(-.34,.75,.59));
  vec3 view=vec3(0.,0.,1.);
  float diffuse=max(0.,dot(n,sun));
  float light=pow(max(0.,dot(n,normalize(view+sun))),28.);
  float edge=pow(1.-clamp(n.z,0.,1.),3.);
  // Intersect two broad traveling wave fields, anchored to the water rather than screen.
  vec2 p=vSpace.xz*vec2(20.,25.)+vSpace.y*vec2(7.,17.);
  float t=clock;
  float ripple=sin(p.x+.66*sin(p.y+t)+t)+.65*sin(p.y-.58*sin(p.x-t)+t*.5);
  float band=1.-smoothstep(.03,.46,abs(ripple));
  vec3 color=vRGB*(vec3(.77,.81,.82)+vec3(.34,.32,.26)*diffuse);
  color+=vec3(.94,.81,.46)*light*.21+vec3(.28,.61,.65)*edge*.18;
  color+=vec3(.73,.97,.92)*(.11*band*diffuse);
  gl_FragColor=vec4(clamp(color,0.,1.),1.);
}`;
function segmentBounds(mesh){
  const bins=Array.from({length:N},()=>[Infinity,-Infinity,0]);
  const p=mesh.xyz;
  for(let i=0;i<p.length;i+=3){
    const bin=bins[Math.max(0,Math.min(N-1,Math.floor((p[i]+.5)*N)))];
    bin[0]=Math.min(bin[0],p[i+1]);bin[1]=Math.max(bin[1],p[i+1]);
    bin[2]=Math.max(bin[2],Math.abs(p[i+2]));
  }
  return bins;
}
// Integrate a chain of constant-length segments. A traveling curvature wave grows
// toward the caudal peduncle. The head yaws gently in counterphase.
function motion(out,bins,time,yaw,pitch,strength,width,height){
  const phase=time*TAU*.77;
  const amp=Math.min(1.65,Math.max(0,strength));
  let x=0,z=0,prev=0;
  for(let i=0;i<=N;i++){
    const u=i/N;
    const angle=amp*((.039+.56*u*u*u)*Math.sin(5.55*u-phase)-.061*Math.sin(phase+.32)*(1-u));
    if(i){
      x+=Math.cos(.5*(angle+prev))/N;
      z+=Math.sin(.5*(angle+prev))/N;
    }
    out[4*i]=x;out[4*i+1]=z;
    out[4*i+2]=Math.cos(angle);out[4*i+3]=Math.sin(angle);
    prev=angle;
  }
  const cx=out[2*N],cz=out[2*N+1];
  for(let i=0;i<=N;i++){out[4*i]-=cx;out[4*i+1]-=cz}
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch);
  let l=Infinity,r=-Infinity,lo=Infinity,hi=-Infinity,baseHeight=0;
  for(let i=0;i<N;i++){
    const [y0,y1,radius]=bins[i];
    if(y0>y1)continue;
    baseHeight=Math.max(baseHeight,y1-y0);
    for(let j=i;j<=i+1;j++){
      const xx=out[4*j],zz=out[4*j+1];
      const X=c*xx+s*zz,Y=b*(s*xx-c*zz);
      // Radius bounds include all interpolated lateral normals between the stations.
      l=Math.min(l,X-radius);r=Math.max(r,X+radius);
      lo=Math.min(lo,Y+Math.min(a*y0,a*y1)-Math.abs(b)*radius);
      hi=Math.max(hi,Y+Math.max(a*y0,a*y1)+Math.abs(b)*radius);
    }
  }
  const scale=Math.min(.84*width/Math.max(1,r-l),.78*height/Math.max(baseHeight,hi-lo,.01));
  return [c,s,a,b,(l+r)/2,(lo+hi)/2,2*scale/width,2*scale/height];
}
function swimmingFish(canvas,mesh){
  const attrs={alpha:true,antialias:true,premultipliedAlpha:true,depth:true,preserveDrawingBuffer:false};
  const gl=canvas.getContext('webgl2',attrs)||canvas.getContext('webgl',attrs);
  if(!gl)throw Error('WebGL is unavailable.');
  const buffers=[],shaders=[];
  let program,disposed=false;
  function destroy(){
    if(disposed)return;
    disposed=true;
    buffers.forEach(v=>gl.deleteBuffer(v));shaders.forEach(v=>gl.deleteShader(v));
    gl.useProgram(null);if(program)gl.deleteProgram(program);
  }
  try{
    program=gl.createProgram();
    function compile(kind,source){
      const shader=gl.createShader(kind);shaders.push(shader);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    compile(gl.VERTEX_SHADER,vertex);compile(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniform=k=>gl.getUniformLocation(program,k);
    const spine=uniform('spine[0]'),camera=uniform('camera'),fit=uniform('fit'),clock=uniform('clock');
    function bind(target,data){
      const buf=gl.createBuffer();buffers.push(buf);gl.bindBuffer(target,buf);gl.bufferData(target,data,gl.STATIC_DRAW);
    }
    for(const [key,arr] of [['aPos',mesh.xyz],['aNormal',mesh.normal],['aRGB',mesh.rgb]]){
      const loc=gl.getAttribLocation(program,key),normalized=arr.BYTES_PER_ELEMENT===1;
      bind(gl.ARRAY_BUFFER,arr);gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,3,normalized?gl.UNSIGNED_BYTE:gl.FLOAT,normalized,0,0);
    }
    let indices=mesh.indices;
    if(indices.BYTES_PER_ELEMENT===4&&!gl.createVertexArray&&!gl.getExtension('OES_element_index_uint')){
      if(mesh.xyz.length/3>65535)throw Error('This browser cannot draw the full mesh.');
      indices=new Uint16Array(indices);
    }
    bind(gl.ELEMENT_ARRAY_BUFFER,indices);
    const indexType=indices.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
    gl.clearColor(0,0,0,0);
    const chain=new Float32Array((N+1)*4),bounds=segmentBounds(mesh);
    function draw(seconds=0,yaw=0,pitch=0,strength=1){
      if(disposed||gl.isContextLost())return;
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      if(!w||!h)return;
      const [c,s,a,b,x,y,kx,ky]=motion(chain,bounds,seconds,yaw,pitch,strength,w,h);
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform4fv(spine,chain);gl.uniform4f(camera,c,s,a,b);gl.uniform4f(fit,x,y,kx,ky);
      gl.uniform1f(clock,strength>0?(seconds*.72)%(TAU*2):0);
      gl.drawElements(gl.TRIANGLES,indices.length,indexType,0);
    }
    return {draw,destroy};
  }catch(e){destroy();throw e}
}
window.swimmingFish=swimmingFish;
})();
