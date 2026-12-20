import"./three.module-CSaGtfEI.js";import{strToU8 as N}from"./browser-9lD4cyjW.js";import{N as F,b as le,f as ce}from"./curves-BJzPNtYS.js";import{g as pe,l as de,d as he,c as te}from"./root-pigment-DF_JNehc.js";import{p as fe}from"./guide-width-Bc3gnm4b.js";import{y as ue,z as ye,t as me,A as ge,B as we,C as xe,D as $,E as ve,F as be,G as Ae,H as ke,w as Le,s as O,u as Pe,I as Se,J as Ee,K as Ie}from"./dynamics-DHuJXR07.js";import{d as Te,Q as ze,C as Y,V as Z}from"./three.core-D8pcPryA.js";import"./surface-BO3EIQXu.js";import"./scalp-BBaQI70z.js";import"./preload-helper-0qfSDNUq.js";import"./rig-light-DYgdhEzZ.js";import"./close-light-DvTDZqa_.js";import"./softbox-CbaRitL2.js";import"./scalp-field-DC3GtI1o.js";import"./mesh-DYbngqGe.js";const{abs:De,ceil:re,fround:H,max:J,min:W,round:G}=Math,_=4096,Q=_*_/2,j=.45;function oe({keys:t,fps:r,loop:o,clipName:i}){return Number.isInteger(t)&&t>=1&&t<=Q&&Number.isFinite(r)&&r>0&&r<=1e3&&typeof o=="boolean"&&typeof i=="string"&&i.length>0}function ae(t,r){if(!Array.isArray(t)||!Array.isArray(r)||t.length!==3||r.length!==3)return!1;for(let o=0;o<3;o++){const i=t[o],h=r[o];if(!Number.isFinite(i)||!Number.isFinite(h)||!(H(h)>0)||!Number.isFinite(H(H(i)+H(H(h)*65535))))return!1}return!0}function X(t){const r=t.centers.length/3,o=new Float32Array(3*r),i=new Float32Array(r),h=new Uint16Array(r);let s;return(a,u)=>{for(let l=0,e=0,p=0;l<r;l++,e+=3,p+=4)if(o[e]=t.centers[e]+a[p],o[e+1]=t.centers[e+1]+a[p+1],o[e+2]=t.centers[e+2]+a[p+2],i[l]=a[p+3],!Number.isFinite(o[e]+o[e+1]+o[e+2]+i[l]))throw Error("Invalid portrait motion");ye(t,o),s=me(t,o,s,i);const{normals:f,tangents:c}=s;let n=0;for(let l=0,e=0;l<r;l++,e+=3){const p=t.kinds[l/F|0];if(l%F===0)n=0;else if(p!=="curl"&&p!=="braid"){let v=0;for(let b=e;b<e+3;b++)v+=(c[b]-c[b-3])*(f[b]+f[b-3])-(t.tangents[b]-t.tangents[b-3])*(t.normals[b]+t.normals[b-3]);n=J(-j,W(j,.96*n+.5*v))}h[l]=128+G(n*127/j)<<8|(u?.[l]??0)}return{centers:o,n:f,t:c,b:s.binormals,width:h}}}function Ue(t,{motion:r,fan:o,fps:i=30,loop:h=!1,clipName:s="Baked swing"}={}){const a=t?.centers?.length/3,u=a/F,f=r?.length;if(!Number.isInteger(u)||u<1||u>_||!Array.isArray(t.kinds)||t.kinds.length!==u)throw Error("Invalid portrait lock count");for(const d of t.kinds)if(typeof d!="string"||!d)throw Error("Invalid portrait lock kind");for(const d of["centers","tangents","normals","binormals","twist","axes"]){const w=t[d];if(!(d==="axes"&&w===void 0&&!t.kinds.includes("curl"))&&(!(w instanceof Float32Array)||w.length!==a*(d==="twist"?1:3)||!w.every(Number.isFinite)))throw Error("Invalid portrait frame "+d)}if(!Array.isArray(r)||!oe({keys:f,fps:i,loop:h,clipName:s})||o!==void 0&&(!Array.isArray(o)||o.length!==f))throw Error("Invalid portrait clip");for(let d=0;d<f;d++)if(!(r[d]instanceof Float32Array)||r[d].length!==a*4||o&&(!(o[d]instanceof Uint8Array)||o[d].length!==a))throw Error("Mismatched portrait motion");const c=X(t),n=X(t)(r[0],o?.[0]),l=[1/0,1/0,1/0],e=[-1/0,-1/0,-1/0],p=new Uint32Array(a);let v=0;for(let d=0;d<f;d++){const{centers:w,n:T,t:y,b:x,width:D}=d?c(r[d],o?.[d]):n;for(let k=0,L=0;k<a;k++,L+=3){let C=D[k]!==n.width[k];for(let S=0;S<3;S++){const P=L+S,M=w[P];l[S]=W(l[S],M),e[S]=J(e[S],M),!p[k]&&(n.centers[P]!==M||n.t[P]!==y[P]||n.n[P]!==T[P]||n.b[P]!==x[P])&&(C=!0)}if(C&&!p[k]&&(p[k]=1,a+ ++v*(f-1)>Q))throw Error("Portrait animation exceeds 4096². Shorten the clip or lower its frame rate.")}}const b=e.map((d,w)=>H(J(1e-6,d-l[w])/65535));if(!ae(l,b))throw Error("Invalid portrait pose bounds");const m=a-v,A=m+v*f,E=re(2*A/_),I=W(2*A,_),g=new Uint16Array(I*E*4);let R=0,K=m;for(let d=0;d<a;d++)p[d]=p[d]?2*K+++1:2*R++;const q=new Te,z=new ze;for(let d=0;d<(v?f:1);d++){const{centers:w,n:T,t:y,b:x,width:D}=d?c(r[d],o?.[d]):n;for(let k=0,L=0;k<a;k++,L+=3){const C=p[k];if(d&&!(C&1))continue;const S=8*((C>>>1)+d*v);for(let P=0;P<3;P++)g[S+P]=W(65535,G((w[L+P]-l[P])/b[P]));g[S+3]=D[k],q.set(T[L],x[L],y[L],0,T[L+1],x[L+1],y[L+1],0,T[L+2],x[L+2],y[L+2],0,0,0,0,1),z.setFromRotationMatrix(q).normalize(),g[S+4]=G((z.x+1)*32767.5),g[S+5]=G((z.y+1)*32767.5),g[S+6]=G((z.z+1)*32767.5),g[S+7]=G((z.w+1)*32767.5)}}return{data:g,index:p,width:I,height:E,origin:l,step:b,locks:u,stations:F,keys:f,fps:i,loop:h,clipName:s,fixed:m,stride:v,samples:A}}function qe(t){const{data:r,index:o,width:i,height:h,origin:s,step:a,locks:u,stations:f,keys:c,fixed:n,stride:l,samples:e}=t??{},p=u*F;if(!t||!oe(t)||!ae(s,a)||f!==F||!Number.isInteger(u)||u<1||u>_||!Number.isInteger(n)||n<0||n>p||l!==p-n||e!==n+l*c||e>Q||h!==re(2*e/_)||i!==W(2*e,_)||!(o instanceof Uint32Array)||o.length!==p||!(r instanceof Uint16Array)||r.length!==i*h*4)throw Error("Invalid portrait pose layout");let v=0,b=n;for(let m=0;m<p;m++){const A=o[m],E=A&1?2*b+++1:2*v++;if(A!==E)throw Error("Invalid portrait pose index")}if(v!==n||b!==p)throw Error("Invalid portrait fixed station count");for(let m=0;m<8*e;m+=8){const A=r[m+4]-32767.5,E=r[m+5]-32767.5,I=r[m+6]-32767.5,g=r[m+7]-32767.5;if(r[m+3]<256||De((A*A+E*E+I*I+g*g)/32767.5**2-1)>1e-4)throw Error("Invalid portrait pose sample")}return!0}const Fe=`
uniform highp usampler2D poseIndex,poseData;
uniform highp vec3 poseOrigin,poseStep;
uniform highp float poseKey;
uniform highp int poseKeys,poseStride;
uniform bool poseLoop;
int poseEntry(int lock,int station){return int(texelFetch(poseIndex,ivec2(station,lock),0).r);}
uvec4 poseLoad(int x,int y){return texelFetch(poseData,ivec2(x,y),0);}
mat3 poseFrame(vec3 n,vec3 b,vec3 t){return mat3(n,b,t);}
`,Re=`
Texture2D<uint> poseIndex;
Texture2D<uint4> poseData;
float3 poseOrigin,poseStep;
float poseKey;
int poseKeys,poseStride;
bool poseLoop;
int poseEntry(int lock,int station){return int(poseIndex.Load(int3(station,lock,0)));}
uint4 poseLoad(int x,int y){return poseData.Load(int3(x,y,0));}
float3x3 poseFrame(float3 n,float3 b,float3 t){return transpose(float3x3(n,b,t));}
`,ie=`
void poseRead(int at,out vec3 p,out vec4 q,out vec2 shear){
  int x=2*(at&2047),y=at>>11;
  uvec4 a=poseLoad(x,y);
  p=poseOrigin+vec3(a.xyz)*poseStep;
  q=normalize(vec4(poseLoad(x+1,y))*(2.0/65535.0)-1.0);
  shear=vec2(float(a.w&255u)*(${ue}/255.0),(float(a.w>>8u)-128.0)*(${j}/127.0));
}
void samplePose(int lock,int station,out vec3 p,out mat3 frame,out vec3 widthAxis){
  int entry=poseEntry(lock,station);
  int base=entry>>1,stepKey=(entry&1)*poseStride;
  float count=float(poseKeys);
  float at=poseLoop?poseKey-count*floor(poseKey/count):clamp(poseKey,0.0,count-1.0);
  int key=min(int(at),poseKeys-1);
  float f=at-float(key);
  vec4 q;
  vec2 shear;
  poseRead(base+stepKey*key,p,q,shear);
  if(stepKey!=0&&f>0.0){
    vec3 p1;
    vec4 q1;
    vec2 s1;
    int nextKey=key+1==poseKeys?0:key+1;
    poseRead(base+stepKey*nextKey,p1,q1,s1);
    p=mix(p,p1,f);
    q=normalize(mix(q,dot(q,q1)<0.0?-q1:q1,f));
    shear=mix(shear,s1,f);
  }
  vec3 n=vec3(1.0-2.0*(q.y*q.y+q.z*q.z),2.0*(q.x*q.y+q.z*q.w),2.0*(q.x*q.z-q.y*q.w));
  vec3 b=vec3(2.0*(q.x*q.y-q.z*q.w),1.0-2.0*(q.x*q.x+q.z*q.z),2.0*(q.y*q.z+q.x*q.w));
  vec3 t=cross(n,b);
  frame=poseFrame(n,b,t);
  widthAxis=n*(1.0+shear.x)+t*shear.y;
}
`,se=`
// Default: include in a vertex shader and call samplePose directly.
// UHP_WRITE_PALETTE: compile as a compute shader with entry point main.
// Dispatch (1, ceil(locks/4), 1) to a 72 x locks RGBA32F texture.
// Barrier from compute writes to vertex reads before drawing.
// UHP_READ_PALETTE: include in a vertex shader and call samplePose as usual.
#ifdef UHP_READ_PALETTE
`,_e=`
uniform highp sampler2D hairPalette;
void samplePose(int lock,int station,out vec3 p,out mat3 frame,out vec3 widthAxis){
  ivec2 pos=ivec2(3*station,lock);
  vec4 w=texelFetch(hairPalette,pos,0);
  vec4 b=texelFetch(hairPalette,pos+ivec2(1,0),0);
  vec4 t=texelFetch(hairPalette,pos+ivec2(2,0),0);
  p=vec3(w.w,b.w,t.w);
  widthAxis=w.xyz;
  frame=mat3(cross(b.xyz,t.xyz),b.xyz,t.xyz);
}
#else
`,Ke=`
#ifdef UHP_WRITE_PALETTE
layout(local_size_x=24,local_size_y=4) in;
layout(rgba32f,binding=0) writeonly uniform highp image2D hairPalette;
void main(){
  ivec2 pos=ivec2(gl_GlobalInvocationID.xy);
  if(pos.y>=textureSize(poseIndex,0).y)return;
  vec3 p,w;
  mat3 frame;
  samplePose(pos.y,pos.x,p,frame,w);
  pos.x*=3;
  imageStore(hairPalette,pos,vec4(w,p.x));
  imageStore(hairPalette,pos+ivec2(1,0),vec4(frame[1],p.y));
  imageStore(hairPalette,pos+ivec2(2,0),vec4(frame[2],p.z));
}
#endif
#endif
`,He=`
Texture2D<float4> hairPalette;
void samplePose(int lock,int station,out float3 p,out float3x3 frame,out float3 widthAxis){
  int3 pos=int3(3*station,lock,0);
  float4 w=hairPalette.Load(pos);
  float4 b=hairPalette.Load(pos+int3(1,0,0));
  float4 t=hairPalette.Load(pos+int3(2,0,0));
  p=float3(w.w,b.w,t.w);
  widthAxis=w.xyz;
  frame=transpose(float3x3(cross(b.xyz,t.xyz),b.xyz,t.xyz));
}
#else
`,Ge=`
#ifdef UHP_WRITE_PALETTE
RWTexture2D<float4> hairPalette;
[numthreads(24,4,1)]
void main(uint3 id:SV_DispatchThreadID){
  uint width,height;
  poseIndex.GetDimensions(width,height);
  if(id.y>=height)return;
  float3 p,w;
  float3x3 frame;
  samplePose(int(id.y),int(id.x),p,frame,w);
  uint2 pos=uint2(id.x*3,id.y);
  hairPalette[pos]=float4(w,p.x);
  hairPalette[pos+uint2(1,0)]=float4(mul(frame,float3(0,1,0)),p.y);
  hairPalette[pos+uint2(2,0)]=float4(mul(frame,float3(0,0,1)),p.z);
}
#endif
#endif
`,ne=Fe+ie,Ce=se+_e+ne+Ke,Ne=se+He+Re+ie.replaceAll("uvec4","uint4").replaceAll("vec","float").replaceAll("mat3","float3x3").replaceAll("mix(","lerp(")+Ge,ee=$.replace("uniform highp sampler2D supportA,supportB;",`uniform highp sampler2DArray supportAtlas;
uniform highp ivec4 supportTiles;`).replace("sampler2D sheet","ivec2 tile").replace("texelFetch(sheet,uv,0)","texelFetch(supportAtlas,ivec3(uv.x,uv.y+tile.x,tile.y),0)").replace("supportDepth(supportA,","supportDepth(supportTiles.xy,").replace("supportDepth(supportB,","supportDepth(supportTiles.zw,");function V(t){if(!t.includes($)||/\b(supportA|supportB|sheet)\b/.test(ee))throw Error("Incompatible contact shader for the game player.");return ne+t.replace($,ee)}const We={cardVertex:V(Ae),cardFragment:xe,detailVertex:V(be),detailFragment:we,shadowVertex:V(ve),shadowFragment:ge},je=827344981,{max:B,min:Be,abs:Me,round:U}=Math,Oe=t=>U(Be(1,B(0,t))*255),Ve=new Map([[Uint8Array,"u8"],[Uint16Array,"u16"],[Int16Array,"i16"],[Uint32Array,"u32"],[Float32Array,"f32"]]);function $e(t,r){let o=0;const i={};for(const[f,c]of Object.entries(r)){const n=Ve.get(c.constructor);if(!n||!c.length)throw Error("Invalid portrait array "+f);i[f]={type:n,offset:o,count:c.length},o=o+c.byteLength+3&-4}const h=N(JSON.stringify({...t,layout:i})),s=8+h.length+3&-4;if(s+o>64*1024*1024)throw Error("Baked motion is too large. Choose a shorter clip or High detail · GLB.");const a=new Uint8Array(s+o),u=new DataView(a.buffer);u.setUint32(0,je,!0),u.setUint32(4,h.length,!0),a.set(h,8);for(const[f,c]of Object.entries(r))a.set(new Uint8Array(c.buffer,c.byteOffset,c.byteLength),s+i[f].offset);return a}function Je(){const t=new Uint8Array(768),r=new Int16Array(3),o=new Float32Array(3);for(let i=0;i<8;i++)for(let h=0;h<4;h++)for(let s=0;h+s<4;s++)for(let a=0;a<2;a++){if(a&&h+s>=3)continue;const u=a?.66:.33,f=h+u,c=s+u,n=4-f-c;Se(i&1?-f:f,i&2?-c:c,i&4?-n:n,r,o),t.set(r,(((i*4+h)*4+s)*2+a)*3)}return t}function Qe(t,r,o,i){const h=Math.ceil(o.length/32);let s=0;for(let a=0;a<t.length;a+=3){const u=t[a]*h,f=t[a+1]*h,c=t[a+2]*h;let n=0;for(let l=0;l<h;l++)for(let e=r[u+l]|r[f+l]|r[c+l];e;e&=e-1){const p=o[32*l+31-Math.clz32(e&-e)];n+=p===7||p===3&&i?2:1}s=B(n,s)}return s}function Ye(t){const{cards:r}=t.cards,o=t.rig.frames.centers,i=Ie(),h=new Uint16Array(r.length*i.length/3),s=new Float32Array(r.length);for(let a=0;a<i.length;a+=3){const u=a/3*r.length,f=h.subarray(u,u+r.length);for(let c=0;c<r.length;c++){const n=3*F*r[c].lock;let l=0;for(let e=3;e<F;e+=5){const p=n+3*e;l+=i[a]*o[p]+i[a+1]*o[p+1]+i[a+2]*o[p+2]}s[c]=l,f[c]=c}f.sort((c,n)=>s[c]-s[n]||c-n)}return h}function Ze(t,r,o){const{lockIds:i,stations:h,positions:s,cards:a,uv:u,indices:f}=t.cards,{normals:c,binormals:n,tangents:l}=t.rig.frames,e=Ee(t),{path:p,strip:v,rail:b}=e.attributes,m=new Int16Array(3*i.length),A=new Int16Array(m.length),E=o?new Float32Array(i.length):new Uint8Array(i.length),I=new Uint32Array(a.length+1),g=new Z,R=new Z;for(const[K,{first:q,count:z,columns:d,indexStart:w,indexCount:T}]of a.entries()){I[K]=w,I[K+1]=w+T;for(let y=q;y<q+z;y++){const x=y-q<d?y:y-d,D=y+d>=q+z?y:y+d,k=3*(i[y]*F+h[y]);g.fromArray(s,3*D).sub(R.fromArray(s,3*x)).normalize(),m[3*y]=U(32767*g.dot(R.fromArray(c,k))),m[3*y+1]=U(32767*g.dot(R.fromArray(n,k))),m[3*y+2]=U(32767*g.dot(R.fromArray(l,k))),g.fromArray(b.array,3*y).normalize(),A[3*y]=U(32767*g.x),A[3*y+1]=U(32767*g.y),A[3*y+2]=U(32767*g.z);const L=i[y];E[y]=o?te(r[L],o[L]):Oe(r[L])}}return e.dispose(),{cardLock:i,position:s,uv:u,path:p.array,strip:v.array,direction:m,width:A,dye:E,indices:f,ranges:I,orders:Ye(t)}}function Xe(t,r,o,i,h){const{path:s,tipLengths:a,layout:u}=t.bindings,f=new Uint16Array(s.length),c=[0,0,0],n=new Float32Array(Math.ceil(r.ids.length/256)*256*4);for(let e=0;e<s.length;e+=4)for(let p=0;p<3;p++)c[p]=B(c[p],Me(s[e+p]));for(let e=0;e<3;e++)c[e]=B(1e-8,c[e]/32767);for(let e=0;e<s.length;e+=4){for(let v=0;v<3;v++)f[e+v]=32768+U(s[e+v]/c[v]);const p=s[e+3];f[e+3]=U((p&2047)*255/2046)|U((p>>11)*255/2046)<<8}for(let e=0;e<r.ids.length;e++)n[4*e]=fe(t.fiberLocks[e],h?.[r.ids[e]]),n[4*e+1]=Pe(e+9847)+(r.ids[e]>=r.wispStart?2:0),n[4*e+2]=te(o[r.ids[e]],i?.[r.ids[e]]),n[4*e+3]=a[e];const l=u.round.map((e,p)=>e?7:u.risks[p]?3:0);return{detail:f,scale:c,info:n,flags:l}}function et(t,r,o,i){const{rig:h,cards:s,bindings:a,exposure:u,optics:f,fiberLocks:c}=t,n=r.ids.length,l=o.groom;if(!ke(a,n)||!Le(u,n)||c.length!==n)throw Error("Rebuild locks to prepare the console export.");const e=Ue(h.frames,i);qe(e);const{data:p,index:v,...b}=e,{support:m,scalp:A}=i,E=le(l),I=t.clusters.groups.map(x=>x.reduce((D,k)=>D+E[r.ids[k]],0)/x.length),g=pe(l),R=de(t,r,g),{detail:K,scale:q,info:z,flags:d}=Xe(t,r,E,g,l.guideWidths),w={poseData:p,poseIndex:v,...Ze(t,I,R),visibility:f.visibility,sheen:f.sheen,detail:K,info:z,flags:d,cells:Je(),masks:u.masks};if(m){if(!Array.isArray(m)||m.length!==b.keys||m.some(x=>!(x instanceof Uint8Array)||x.length!==O))throw Error("The support clip does not match this hair animation.");w.support=new Uint8Array(m.length*O);for(let x=0;x<m.length;x++)w.support.set(m[x],x*O)}if(A){if(!(A instanceof Uint8Array)||A.length!==15360)throw Error("Invalid scalp for console export.");w.scalp=A}const T=[s.atlas,...s.atlas.mips];for(const[x,D]of T.entries())w["coverage"+x]=D.coverage,w["flow"+x]=D.flow;const y={version:1,pose:b,scale:q,fibers:n,cards:s.cards.length,vertices:s.lockIds.length,triangles:s.indices.length/3,size:T[0].size,levels:T.length,support:!!m,scalp:!!A,drawCapacity:Qe(w.cells,w.masks,d,!!m),tint:new Y(o.hairColor).toArray(),accent:new Y(l.accent??ce).toArray(),coverage:(l.coverage??100)/100,finish:[21e-7*l.width,.01*l.gloss,.01*l.roots,.01*l.tips]};return Object.assign(y,he(l)),g&&(y.packedDye=!0),l.guideWidths?.some(x=>x!==100)&&(y.packedWidths=!0),(g||y.rootSpan?.[0])&&(w.arcLengths=h.frames.arcLengths),{bytes:$e(y,w),meta:y}}function gt(t,r,o,i){if(!i.player)throw Error("The playback module is unavailable.");const{meta:h,bytes:s}=et(t,r,o,i),{pose:a}=h,u={file:"portrait.bin",format:"UHP1",bytes:s.length,player:"portrait-player.js",locks:a.locks,stations:a.stations,keys:a.keys,fixedStations:a.fixed,movingStations:a.stride,hasSpread:!!i.fan,garmentSupport:h.support,cards:h.cards,views:66},f=i.player+`
export const loadPortrait=createPortraitLoader(`+JSON.stringify(We)+`)
`,c={"portrait.bin":s,"portrait-player.js":N(f),"portrait.glsl":N(Ce),"portrait.hlsl":N(Ne),"Portrait.txt":N(tt)};return{info:u,files:c}}const tt=`Humanoit    Portrait hair    UHP1

Choose ONE close-up representation. Load portrait.glb for a portable
skinned asset. For the detailed baked result use portrait.bin with the
included Three.js ES module or adapt the pose helpers to your renderer.
Keep Near, Mid and Crowd for distance. Load each level only when needed.

Three.js WebGL2
--------------
Use an ES module bundler or import map resolving "three". Give the player
a Uint8Array and the parsed manifest. Attach the instance to a head socket
centred at the scalp. Positions are in metres, Y up, forward +Z.

import {loadPortrait} from './portrait-player.js'
const clips = await loadPortrait(bytes, manifest)
const hair = clips.create()
headSocket.add(hair.root)
hair.setTime(animationTimeSeconds)
hair.setLight(worldDirectionToLight, 1.0)

Call setTime before each frame with the character clip time in seconds.
A loop wraps to the first key. A one-shot holds the last key. Direction
and intensity remain adjustable. The hair is head relative. Apply the head
transform once. Call hair.dispose() when removing the actor. Call
clips.dispose() when all actors sharing the maps have been removed.

Native integration
------------------
Header bytes 0..3 are ASCII UHP1. Read the little-endian uint32 at byte 4
for the UTF-8 JSON header length. Round 8 + length up to four bytes for
the data start. Each layout record has element type, byte offset relative
to data start and element count. The ES module is the reference reader.
Use poseIndex as R32_UINT (24 by locks) and poseData as RGBA16_UINT
(width by height). Use unfiltered texel loads and the supplied HLSL or GLSL
samplePose function. poseKey = elapsedSeconds * fps. Set poseKeys to keys,
poseStride to stride, poseLoop to loop, poseOrigin and poseStep from pose.
The index low bit marks a moving station. The remaining bits address the
fixed group or first sample. Each moving key advances by stride.
The returned center is in portrait space. For a head socket subtract
(0, 1.61, 0.01) metres. For a local offset d use center + widthAxis*d.x
+ frame[1]*d.y + frame[2]*d.z in GLSL. In HLSL take columns explicitly or
use mul(frame, float3(0,d.y,d.z)). Use the orthonormal frame for light.

You can also decode once per unique animation time before all the passes.
Compile the same file with UHP_WRITE_PALETTE as compute, entry point main.
Use GLSL ES 310 or a compatible compute profile. Dispatch (1, ceil(locks/4),
1) into a 72 x locks RGBA32F texture. Insert a compute-to-vertex resource
barrier. Include the file with UHP_READ_PALETTE in each vertex shader and
bind that texture as hairPalette. Call samplePose just as before. This
output is specific to one clip time. Reuse it across passes and actors
at that time. Skip the dispatch when paused, culled or showing a GLB.

When rootSpan is present, apply the painted accent along the whole fiber.
Its two values give the regrowth and feather lengths in metres. With
positive regrowth, the arcLengths array gives the distance from the root
at each rest station. Mix rootDye into the painted color in optical density
as shown in the included vertex shader. These data are shared across keys.

With packedDye, each card dye value and each fiber info.z is a float.
Set code = -value - 1. The low twelve bits divided by 4095 give the accent
weight. The upper twelve bits times 0.12 / 4095 give the regrowth length
in metres for that card or fiber, replacing rootSpan.x before variation.

With packedWidths, the integer part of each fiber's info.x remains the
lock index. Multiply its fractional part by 256 to recover the local
width percentage. Zero uses the original width. Scale the fine strand
radius before projecting to pixels and leave card coverage unchanged.

Each body and garment contact is specific to the exported clip and outfit.
The reference shader uses precomputed moving support bounds when present.
A new action requires a new bake or your own simulation. The shaders are
integration helpers. This export contains no proprietary console SDK code,
compiled console build, engine plugin, character mesh or body animation.
`;export{et as bakePortraitData,gt as portraitArchive};
