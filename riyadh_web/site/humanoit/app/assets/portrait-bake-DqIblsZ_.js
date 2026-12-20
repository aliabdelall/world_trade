import{s as K,d as Z,e as pe,o as Se,B as Ae,N as E,M as ze,f as O,D as Le,m as Pe,h as De,Q as qe,i as Ee,j as Ie,r as Te,k as R,n as Me,q as Fe,t as $e,C as re,u as Ce,v as Oe,w as de,V as ne}from"./package-worker-CjlYZNBh.js";import{b as se,a as X,c as Ve,v as _e,f as je,d as Ue,e as Ge}from"./view-bins-DXPBBJK5.js";const Re=(t,e=100)=>e===100?t:t+e/256,{max:Be,sqrt:J,sin:Ne,cos:We}=Math;function He(t,e,a,o=0,u=[],s=0){const r=3*e,{centers:g,normals:p,binormals:n,tangents:h}=t,l=a[o]-g[r],i=a[o+1]-g[r+1],d=a[o+2]-g[r+2];return u[s]=l*p[r]+i*p[r+1]+d*p[r+2],u[s+1]=l*n[r]+i*n[r+1]+d*n[r+2],u[s+2]=l*h[r]+i*h[r+1]+d*h[r+2],u}function Ke(t){const e=()=>new Float32Array(t.length);return{centers:t,tangents:e(),normals:e(),binormals:e()}}function Je(t,e,a){const{centers:o,tangents:u,normals:s,binormals:r}=t;for(let g=0;g<o.length;g+=K){let p=0,n=0,h=0,l=0,i=0,d=0,f=0,x=0,c=0;for(let m=g;m<g+K;m+=3){let P=0,D=0,v=0,M=m+3;for(;M<g+K;M+=3){P=o[M]-o[m],D=o[M+1]-o[m+1],v=o[M+2]-o[m+2];const z=J(P*P+D*D+v*v);if(z){P/=z,D/=z,v/=z;break}}let A=p+P,b=n+D,S=h+v;const y=J(A*A+b*b+S*S);if(y>1e-5?(A/=y,b/=y,S/=y):P||D||v?(A=P,b=D,S=v):(A=0,b=-1,S=0),M===m+3&&(p=P,n=D,h=v),m===g)if(e)l=e.tangents[m],i=e.tangents[m+1],d=e.tangents[m+2],f=e.normals[m],x=e.normals[m+1],c=e.normals[m+2];else{const z=o[m],j=Be(0,o[m+1]-1.61),oe=o[m+2]-.01;f=j*S-oe*b,x=oe*A-z*S,c=z*b-j*A,f*f+x*x+c*c<1e-12&&(Math.abs(S)<.9?(f=-b,x=A,c=0):(f=S,x=0,c=-A))}const w=1+l*A+i*b+d*S;if(w>1e-6){const z=-(f*A+x*b+c*S)/w;f+=z*(l+A),x+=z*(i+b),c+=z*(d+S)}const F=f*A+x*b+c*S;f-=F*A,x-=F*b,c-=F*S;const k=1/J(f*f+x*x+c*c);f*=k,x*=k,c*=k,l=A,i=b,d=S,u[m]=A,u[m+1]=b,u[m+2]=S;const L=b*c-S*x,$=S*f-A*c,I=A*x-b*f,q=(e?.twist[m/3]??0)+(a?.[m/3]??0);if(!Number.isFinite(o[m]+o[m+1]+o[m+2]+k+q))throw Error("Invalid lock station");const C=We(q),T=Ne(q);s[m]=C*f+T*L,s[m+1]=C*x+T*$,s[m+2]=C*c+T*I,r[m]=C*L-T*f,r[m+1]=C*$-T*x,r[m+2]=C*I-T*c}}return t}function Qe(t,e,a,o){if(e.length!==t.centers.length||o&&o.length!==e.length/3)throw Error("Mismatched moving lock stations");if(a&&(a.tangents===t.tangents||a.normals===t.normals||a.binormals===t.binormals))throw Error("Cannot overwrite rest frames");return(!a||a.tangents?.length!==e.length)&&(a=Ke(e)),a.centers=e,Je(a,t,o)}const[Ye,Ze]=pe,Q=Ye*Ze*4,Xe=64,et=32768,tt=.8,it=3,at=6,ot=.026,rt=.3,nt=.012,st=.55,lt=5e-4,W=`
uniform bool checkSupport;
uniform highp sampler2D supportA,supportB;
uniform float supportMix;
vec2 supportDepth(sampler2D sheet,ivec2 uv,float z){
  vec4 q=texelFetch(sheet,uv,0)*255.;
  return (q.rb*256.+q.ga-${et}.)/${Xe}.-z;
}
vec2 supportBounds(ivec2 uv,float z){
  vec2 a=supportDepth(supportA,uv,z);
  if(supportMix<=0.)return a;
  vec2 b=supportDepth(supportB,uv,z);
  if(supportMix>=1.)return b;
  if(a.x>a.y||b.x>b.y){
    a=clamp(a,-1.,1.);
    b=clamp(b,-1.,1.);
  }
  return mix(a,b,supportMix);
}
vec4 supportSample(vec3 p){
  ivec2 uv=ivec2(p.xy);
  vec2 a=supportBounds(uv,p.z);
  vec2 b=supportBounds(uv+ivec2(1,0),p.z);
  vec2 c=supportBounds(uv+ivec2(0,1),p.z);
  vec2 e=supportBounds(uv+ivec2(1),p.z);
  vec4 lo=vec4(a.x,b.x,c.x,e.x);
  vec4 hi=-vec4(a.y,b.y,c.y,e.y);
  vec4 r=max(lo,hi);
  vec4 side=step(lo,hi)*2.-1.;
  vec4 d=clamp(r,-1.,1.);
  if(all(lessThan(r,vec4(0.))))d=r;
  else side*=1.-step(vec4(1.),abs(r));
  vec2 f=fract(p.xy);
  vec4 w=vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y);
  return vec4(mix(d.y-d.x,d.w-d.z,f.y),mix(d.z-d.x,d.w-d.y,f.x),dot(side,w),dot(d,w));
}
vec3 drapeSupport(vec3 p,float margin,float limit){
  if(p.y>1.53)return p;
  for(int pass=0;pass<${it};pass++){
    vec3 q=(p-vec3(${Se.join(",")}))/${Z};
    if(any(lessThan(q,vec3(1.)))||any(greaterThanEqual(q,vec3(${pe.map(t=>t-2+".").join(",")}))))break;
    vec4 s=supportSample(q);
    if(s.w>=margin)break;
    float stepSize=min(limit,(margin-s.w)/max(.75,length(s.xyz)));
    p+=unitOr(s.xyz,vec3(0,1,0))*(stepSize*${Z});
  }
  return p;
}
vec3 drapeMoving(vec3 p){
  return drapeSupport(p,${tt},${at}.);
}
`;function he({length:t=ot,margin:e=rt,limit:a=nt,slope:o=st}={}){return`
vec3 drapeSpan(vec3 a,vec3 b,out float weight){
  weight=0.;
  float lengthExcess=length(b-a)-${t};
  if(lengthExcess<=0.)return b;
  vec3 m=.5*(a+b);
  vec3 shift=drapeSupport(m,${e},2.)-m;
  float d=length(shift);
  if(d<1.e-7)return b;
  float offset=min(d,min(${a},${o}*lengthExcess));
  weight=smoothstep(0.,${lt},offset);
  return mix(b,m,weight)+shift*(offset/d);
}
`}const ct=he();function pt({cards:t,rig:{frames:e}}){const{positions:a,indices:o,uv:u,lockIds:s,stations:r}=t,g=s.length,p=new Ae,n=new Float32Array(g*4),h=n.slice(),l=n.slice(),i=new Float32Array(g*3),d=new Float32Array(g*3);for(let f=0;f<g;f++)He(e,s[f]*E+r[f],a,f*3,n,4*f),n[4*f+3]=r[f];for(const{first:f,count:x,columns:c,tile:m}of t.cards){let P=0;for(let v=f;v<f+x;v+=c){const M=4*v,A=4*(v+c-1);for(let b=v;b<v+c;b++){const S=v===f?b:b-c,y=v+c>=f+x?b:b+c;for(let w=0;w<4;w++)h[4*b+w]=n[4*S+w],l[4*b+w]=n[4*y+w],w<3&&(i[3*b+w]=n[A+w]-n[M+w])}P+=Math.hypot(i[3*v],i[3*v+1],i[3*v+2])}const D=Math.min(120,Math.max(3,P*c/x/32e-5));for(let v=f;v<f+x;v++)d[3*v]=(v-f)%c/(c-1),d[3*v+1]=D,d[3*v+2]=ze.clamp((u[2*v+1]*m.size-m.y)/m.h,0,1)}return p.setAttribute("position",new O(a,3)),p.setAttribute("uv",new O(u,2)),p.setAttribute("lockId",new O(s,1)),p.setAttribute("path",new O(n,4)),p.setAttribute("prevPath",new O(h,4)),p.setAttribute("nextPath",new O(l,4)),p.setAttribute("rail",new O(i,3)),p.setAttribute("strip",new O(d,3)),p.setAttribute("dyeWeight",new O(new Float32Array(g),1)),p.setIndex(new O(o.slice(),1).setUsage(Le)),p}const{abs:dt,ceil:fe,fround:U,max:ee,min:B,round:G}=Math,_=4096,te=_*_/2,N=.45;function me({keys:t,fps:e,loop:a,clipName:o}){return Number.isInteger(t)&&t>=1&&t<=te&&Number.isFinite(e)&&e>0&&e<=1e3&&typeof a=="boolean"&&typeof o=="string"&&o.length>0}function ue(t,e){if(!Array.isArray(t)||!Array.isArray(e)||t.length!==3||e.length!==3)return!1;for(let a=0;a<3;a++){const o=t[a],u=e[a];if(!Number.isFinite(o)||!Number.isFinite(u)||!(U(u)>0)||!Number.isFinite(U(U(o)+U(U(u)*65535))))return!1}return!0}function le(t){const e=t.centers.length/3,a=new Float32Array(3*e),o=new Float32Array(e),u=new Uint16Array(e);let s;return(r,g)=>{for(let l=0,i=0,d=0;l<e;l++,i+=3,d+=4)if(a[i]=t.centers[i]+r[d],a[i+1]=t.centers[i+1]+r[d+1],a[i+2]=t.centers[i+2]+r[d+2],o[l]=r[d+3],!Number.isFinite(a[i]+a[i+1]+a[i+2]+o[l]))throw Error("Invalid portrait motion");Ee(t,a),s=Qe(t,a,s,o);const{normals:p,tangents:n}=s;let h=0;for(let l=0,i=0;l<e;l++,i+=3){const d=t.kinds[l/E|0];if(l%E===0)h=0;else if(d!=="curl"&&d!=="braid"){let f=0;for(let x=i;x<i+3;x++)f+=(n[x]-n[x-3])*(p[x]+p[x-3])-(t.tangents[x]-t.tangents[x-3])*(t.normals[x]+t.normals[x-3]);h=ee(-N,B(N,.96*h+.5*f))}u[l]=128+G(h*127/N)<<8|(g?.[l]??0)}return{centers:a,n:p,t:n,b:s.binormals,width:u}}}function ht(t,{motion:e,fan:a,fps:o=30,loop:u=!1,clipName:s="Baked swing"}={}){const r=t?.centers?.length/3,g=r/E,p=e?.length;if(!Number.isInteger(g)||g<1||g>_||!Array.isArray(t.kinds)||t.kinds.length!==g)throw Error("Invalid portrait lock count");for(const y of t.kinds)if(typeof y!="string"||!y)throw Error("Invalid portrait lock kind");for(const y of["centers","tangents","normals","binormals","twist","axes"]){const w=t[y];if(!(y==="axes"&&w===void 0&&!t.kinds.includes("curl"))&&(!(w instanceof Float32Array)||w.length!==r*(y==="twist"?1:3)||!w.every(Number.isFinite)))throw Error("Invalid portrait frame "+y)}if(!Array.isArray(e)||!me({keys:p,fps:o,loop:u,clipName:s})||a!==void 0&&(!Array.isArray(a)||a.length!==p))throw Error("Invalid portrait clip");for(let y=0;y<p;y++)if(!(e[y]instanceof Float32Array)||e[y].length!==r*4||a&&(!(a[y]instanceof Uint8Array)||a[y].length!==r))throw Error("Mismatched portrait motion");const n=le(t),h=le(t)(e[0],a?.[0]),l=[1/0,1/0,1/0],i=[-1/0,-1/0,-1/0],d=new Uint32Array(r);let f=0;for(let y=0;y<p;y++){const{centers:w,n:F,t:k,b:L,width:$}=y?n(e[y],a?.[y]):h;for(let I=0,q=0;I<r;I++,q+=3){let C=$[I]!==h.width[I];for(let T=0;T<3;T++){const z=q+T,j=w[z];l[T]=B(l[T],j),i[T]=ee(i[T],j),!d[I]&&(h.centers[z]!==j||h.t[z]!==k[z]||h.n[z]!==F[z]||h.b[z]!==L[z])&&(C=!0)}if(C&&!d[I]&&(d[I]=1,r+ ++f*(p-1)>te))throw Error("Portrait animation exceeds 4096². Shorten the clip or lower its frame rate.")}}const x=i.map((y,w)=>U(ee(1e-6,y-l[w])/65535));if(!ue(l,x))throw Error("Invalid portrait pose bounds");const c=r-f,m=c+f*p,P=fe(2*m/_),D=B(2*m,_),v=new Uint16Array(D*P*4);let M=0,A=c;for(let y=0;y<r;y++)d[y]=d[y]?2*A+++1:2*M++;const b=new De,S=new qe;for(let y=0;y<(f?p:1);y++){const{centers:w,n:F,t:k,b:L,width:$}=y?n(e[y],a?.[y]):h;for(let I=0,q=0;I<r;I++,q+=3){const C=d[I];if(y&&!(C&1))continue;const T=8*((C>>>1)+y*f);for(let z=0;z<3;z++)v[T+z]=B(65535,G((w[q+z]-l[z])/x[z]));v[T+3]=$[I],b.set(F[q],L[q],k[q],0,F[q+1],L[q+1],k[q+1],0,F[q+2],L[q+2],k[q+2],0,0,0,0,1),S.setFromRotationMatrix(b).normalize(),v[T+4]=G((S.x+1)*32767.5),v[T+5]=G((S.y+1)*32767.5),v[T+6]=G((S.z+1)*32767.5),v[T+7]=G((S.w+1)*32767.5)}}return{data:v,index:d,width:D,height:P,origin:l,step:x,locks:g,stations:E,keys:p,fps:o,loop:u,clipName:s,fixed:c,stride:f,samples:m}}function ft(t){const{data:e,index:a,width:o,height:u,origin:s,step:r,locks:g,stations:p,keys:n,fixed:h,stride:l,samples:i}=t??{},d=g*E;if(!t||!me(t)||!ue(s,r)||p!==E||!Number.isInteger(g)||g<1||g>_||!Number.isInteger(h)||h<0||h>d||l!==d-h||i!==h+l*n||i>te||u!==fe(2*i/_)||o!==B(2*i,_)||!(a instanceof Uint32Array)||a.length!==d||!(e instanceof Uint16Array)||e.length!==o*u*4)throw Error("Invalid portrait pose layout");let f=0,x=h;for(let c=0;c<d;c++){const m=a[c],P=m&1?2*x+++1:2*f++;if(m!==P)throw Error("Invalid portrait pose index")}if(f!==h||x!==d)throw Error("Invalid portrait fixed station count");for(let c=0;c<8*i;c+=8){const m=e[c+4]-32767.5,P=e[c+5]-32767.5,D=e[c+6]-32767.5,v=e[c+7]-32767.5;if(e[c+3]<256||dt((m*m+P*P+D*D+v*v)/32767.5**2-1)>1e-4)throw Error("Invalid portrait pose sample")}return!0}const mt=`
uniform highp usampler2D poseIndex,poseData;
uniform highp vec3 poseOrigin,poseStep;
uniform highp float poseKey;
uniform highp int poseKeys,poseStride;
uniform bool poseLoop;
int poseEntry(int lock,int station){return int(texelFetch(poseIndex,ivec2(station,lock),0).r);}
uvec4 poseLoad(int x,int y){return texelFetch(poseData,ivec2(x,y),0);}
mat3 poseFrame(vec3 n,vec3 b,vec3 t){return mat3(n,b,t);}
`,ut=`
Texture2D<uint> poseIndex;
Texture2D<uint4> poseData;
float3 poseOrigin,poseStep;
float poseKey;
int poseKeys,poseStride;
bool poseLoop;
int poseEntry(int lock,int station){return int(poseIndex.Load(int3(station,lock,0)));}
uint4 poseLoad(int x,int y){return poseData.Load(int3(x,y,0));}
float3x3 poseFrame(float3 n,float3 b,float3 t){return transpose(float3x3(n,b,t));}
`,ve=`
void poseRead(int at,out vec3 p,out vec4 q,out vec2 shear){
  int x=2*(at&2047),y=at>>11;
  uvec4 a=poseLoad(x,y);
  p=poseOrigin+vec3(a.xyz)*poseStep;
  q=normalize(vec4(poseLoad(x+1,y))*(2.0/65535.0)-1.0);
  shear=vec2(float(a.w&255u)*(${Pe}/255.0),(float(a.w>>8u)-128.0)*(${N}/127.0));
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
`,ge=`
// Default: include in a vertex shader and call samplePose directly.
// UHP_WRITE_PALETTE: compile as a compute shader with entry point main.
// Dispatch (1, ceil(locks/4), 1) to a 72 x locks RGBA32F texture.
// Barrier from compute writes to vertex reads before drawing.
// UHP_READ_PALETTE: include in a vertex shader and call samplePose as usual.
#ifdef UHP_READ_PALETTE
`,vt=`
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
`,gt=`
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
`,yt=`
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
`,xt=`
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
`,ye=mt+ve,bt=ge+vt+ye+gt,wt=ge+yt+ut+ve.replaceAll("uvec4","uint4").replaceAll("vec","float").replaceAll("mat3","float3x3").replaceAll("mix(","lerp(")+xt,kt=`
#ifndef GAME_POSE
uniform vec4 hairCover;
#endif
vec3 fitToScalp(vec3 p,vec3 r,float len,float radius){
  float shift=max(0.,radius/len-1.);
  #ifndef GAME_POSE
  if(hairCover.w>0.&&radius>.02){
    vec3 limit=skinOrigin+r*((radius+hairCover.w)/len);
    // Measure the fall down the nape at the actual strand height. Using
    // the projected height would pull the free ends up into the cuff.
    float h=dot(vec2(p.y,limit.z),hairCover.xy)-hairCover.z;
    // The rolled opening dips at the back. Follow it until the yarn
    // has turned inward so long locks clear the underside as they fall.
    h+=.021*smoothstep(.024,.090,-r.z);
    float cover=smoothstep(-.045,-.004,h)*smoothstep(-.135,-.10,r.y);
    // The thick turned rib has room to keep the fringe full over
    // the forehead as it emerges from under the opening.
    float fringe=.013*smoothstep(.061,.105,r.z)*(1.-smoothstep(.004,.040,h));
    shift+=min(0.,(radius+hairCover.w+fringe)/len-1.)*cover;
    // A long lock can bridge the concave nape between scalp samples.
    // Guide it through the back opening horizontally, keeping its length.
    if(r.z<-.025){
      vec3 q=p+r*shift;
      float edge=dot(vec2(q.y,-.070),hairCover.xy)-hairCover.z;
      vec2 radial=q.xz-skinOrigin.xz;
      float tuck=smoothstep(-.068,-.019,edge)*smoothstep(.025,.061,-r.z);
      q.xz+=radial*min(0.,(.0685+hairCover.w)/length(radial)-1.)*tuck;
      return q;
    }
  }
  #endif
  return p+r*shift;
}
`,xe=`
float hairDirectionalVisibility(vec4 vis, vec3 lightVS, vec3 frameN, vec3 frameB){
  vec2 axis=vec2(dot(lightVS,frameN),dot(lightVS,frameB));
  vec2 side=mix(vis.yw,vis.xz,step(vec2(0.),axis));
  // A light along the lock sees no preferred side.
  vec2 w=axis*axis;
  return clamp(dot(w,side)+(1.-w.x-w.y)*dot(vis,vec4(.25)),0.,1.);
}

// A broad direction shared by nearby fibers, transported in the deformed
// frame. Keep more of the individual tangent where curls cross or diverge.
vec3 hairSheenTangent(vec4 silk,mat3 frame,vec3 tangent){
  vec2 slope=(255.*silk.rg-128.)/255.;
  vec3 axis=frame*vec3(slope,sqrt(max(0.,1.-dot(slope,slope))));
  float blend=.40+.33*smoothstep(.4,.94,silk.b);
  return normalize(mix(tangent,axis,blend*smoothstep(.0,.65,dot(tangent,axis))));
}
float hairSheenVisibility(vec4 silk,float reach){
  return mix(reach,silk.a,.24);
}

float hairStrandTaper(float t){
  // Match the extinction used by the exposure bake. Analytic pixel
  // coverage already makes a thin cylinder increasingly transparent.
  return 1.-.95*smoothstep(.69,1.,t);
}
float hairStrandOpacity(float t,float seed){
  // Feather just the last two to three stations. Vary the onset per
  // strand so a whole lock does not terminate in a single visible band.
  return 1.-smoothstep(.887+.041*seed,1.,t);
}

// Atlas fibers already taper geometrically. Feather the final texels only
// after scaling their optical depth to keep the core weight independent.
float hairCoverage(float rawCoverage,float t,float depth,float density){
  if(density<=0.)return 0.;
  float alpha=density==1.?rawCoverage:1.-pow(max(0.,1.-rawCoverage),density);
  return alpha*(1.-smoothstep(.912+.019*depth,1.,t));
}

// Linear-light approximation of reflection, transmission and internal
// reflection. The narrow and broad lobes share the moving direction field.
// Their projected width grows with local angular variance at crossings.
vec3 hairLighting(vec3 tint,vec3 tangentVS,vec3 normalVS,vec3 viewVS,vec3 lightVS,
                  float gloss,float rootDark,float tipLight,float t,float seed,
                  float coherence,float depth,float visibility){
  float l=clamp(dot(tangentVS,lightVS),-1.,1.);
  float v=clamp(dot(tangentVS,viewVS),-1.,1.);
  float cosL=sqrt(max(.0,1.-l*l));
  float cosV=sqrt(max(.0,1.-v*v));
  float azimuth=clamp((dot(viewVS,lightVS)-v*l)/max(.14,cosL*cosV),-1.,1.);
  float front=.5+.5*azimuth;
  float facing=clamp(.52+.56*dot(normalVS,lightVS),.07,1.);
  float nv=dot(normalVS,viewVS);
  float outer=smoothstep(-.29,.62,nv);
  float root=1.-min(.88,1.33*rootDark)*(1.-smoothstep(.0,.22,t));
  float lengthGain=(1.+2.5*tipLight*t)*mix(1.,mix(.23,.35,outer),smoothstep(.32,.73,t));
  vec3 dye=max(tint,vec3(0.));
  vec3 color=dye*root*lengthGain*(1.+.07*(seed-.5));
  float pale=smoothstep(.02,.55,dot(dye,vec3(.2126,.7152,.0722)));
  float light=mix(.55,1.,visibility)*mix(.90,1.,depth);
  // Diffuse return in the interior is dyed twice. Light hair passes
  // more of this secondary light, while dark dyes retain deep shadows.
  float local=.16+.25*visibility+.11*outer;
  float incident=cosL*light*1.18*facing;
  vec3 bounce=color*sqrt(dye)*(.065+.18*(1.-visibility))*(.68+.32*cosL);
  vec3 body=color*(local+incident)+bounce;
  float h=.5*(v+l);
  float width=.245-.095*gloss+.16*(1.-coherence);
  float r=(h-.042)/width;
  float trt=(h+.109)/(width+.095);
  float tt=h/(width+.072);
  // Keep the primary glint neutral. Internal reflection picks up the
  // pigment and trails the glint as a broader, softer band.
  float sheen=gloss*light*cosL*(.64+.36*coherence)*(.23+.77*facing);
  vec3 reflection=.231*exp2(-r*r)*vec3(1.,.988,.966);
  vec3 internal=.285*exp2(-trt*trt)*sqrt(color);
  float forward=(1.-front)*(1.-front);
  float escape=mix(.11,.54,visibility)*(1.-.68*abs(nv));
  vec3 transmission=color*(.26+.72*exp2(-tt*tt))*forward*escape*cosL*(.68+.45*pale);
  body*=1.-.29*forward;
  // Extended studio source. Its broad, lower-energy band stays legible on
  // black hair and shares the same tangent on cards and individual fibers.
  float sky=dot(tangentVS,normalize(viewVS+vec3(.32,.58,.30)));
  vec3 softbox=vec3(.216,.231,.248)*exp2(-20.*sky*sky);
  return .86*(body+transmission+(reflection+internal)*(.22+.78*front)*sheen+
      softbox*gloss*light*(.22+.78*outer)*(.4+.6*front));
}
`,St={length:.02,margin:.8,limit:.014,slope:.55},At=.065,zt=.017,Lt=he(St)+`
vec3 guardTip(vec3 p,vec3 prev,float restLength){
  float d=length(p-prev);
  float excess=d-max(${At},4.*restLength);
  if(excess<=0.)return p;
  vec3 goal=drapeMoving(mix(prev,p,restLength/d));
  return mix(p,goal,smoothstep(0.,${zt},excess));
}
`,ie=`
uniform sampler2D framesMap,skinRadius;
uniform highp sampler3D bodyField;
uniform bool checkBody,checkScalp;
uniform vec3 skinOrigin,fieldOrigin,fieldSize;
${kt}

vec3 unitOr(vec3 v,vec3 fallbackAxis){
  float d=dot(v,v);
  return d>1.e-14?v*inversesqrt(d):fallbackAxis;
}

${W}
#ifdef GAME_POSE
// The baked clip has its own support for each posed key. Referencing
// the static editor field here would also require an unbound 3D sampler.
vec3 drape(vec3 p){return checkSupport?drapeMoving(p):p;}
#else
float gap(vec3 q){return (textureLod(bodyField,q,0.).r*255.-128.)*.0005;}
vec3 drape(vec3 p){
  if(checkSupport)return drapeMoving(p);
  if(!checkBody||p.y>1.53)return p;
  vec3 h=1./fieldSize;
  for(int pass=0;pass<3;pass++){
    vec3 q=((p-fieldOrigin)/${Z}+.5)*h;
    if(any(lessThan(q,h))||any(greaterThan(q,1.-h)))break;
    float d=gap(q);
    if(d>=.0059)break;
    vec3 g=vec3(gap(q+vec3(h.x,0,0))-gap(q-vec3(h.x,0,0)),
                gap(q+vec3(0,h.y,0))-gap(q-vec3(0,h.y,0)),
                gap(q+vec3(0,0,h.z))-gap(q-vec3(0,0,h.z)));
    float r=length(g);
    p+=r<1.e-6?vec3(0,.012,0):g/r*min(.025,(.006-d)*min(1.4,.012/r));
  }
  return p;
}
#endif
${Ie}
vec3 clearSurface(vec3 p,float station){
  if(station<.5)return p;
  p=drape(p);
  vec3 r=p-skinOrigin;
  float len=length(r);
  if(!checkScalp||len>.2||len<1.e-6||r.y<-.135)return p;
  float clearance=mix(.00055,.0028,smoothstep(0.,4.,station));
  return projectScalp(p,r,len,clearance);
}
vec3 deformed(vec4 point, int lock, out mat3 basis){
  #ifdef GAME_POSE
  vec3 center,widthAxis;
  samplePose(lock,int(point.w),center,basis,widthAxis);
  vec3 p=center+widthAxis*point.x+basis[1]*point.y+basis[2]*point.z;
  #else
  ivec2 texel=ivec2(int(point.w)*3,lock);
  vec4 n=texelFetch(framesMap,texel,0);
  vec4 b=texelFetch(framesMap,texel+ivec2(1,0),0);
  vec4 t=texelFetch(framesMap,texel+ivec2(2,0),0);
  basis=mat3(cross(b.xyz,t.xyz),b.xyz,t.xyz);
  vec3 p=vec3(n.w,b.w,t.w)+n.xyz*point.x+b.xyz*point.y+t.xyz*point.z;
  #endif
  return clearSurface(p,point.w);
}
`,ae=`
${xe}
uniform vec3 tint,accent,sun;
uniform vec4 finish;
uniform float power,density;
uniform bool showLocks;
vec3 palette(float id){
  return .52+.45*cos(id*2.39996+vec3(0.,2.1,4.2));
}
`,be=`
${Te}
uniform sampler2D arcMap;
uniform vec2 rootSpan;
uniform vec3 rootDye;
vec3 pigment(float t,float weight,int id,int j,float bend,float seed){
  // Negative span preserves the original accent ramp. With guide paint,
  // unpack both the length and accent from the existing weight channel.
  if(rootSpan.x<0.)return mix(tint,accent,weight*smoothstep(.14,.44,t));
  vec2 span=rootSpan;
  if(weight<0.){
    float code=-weight-1.;
    span.x=floor(code/4096.)*(.12/4095.);
    weight=mod(code,4096.)/4095.;
  }
  if(span.x==0.)return mix(tint,accent,weight);
  float arc=texelFetch(arcMap,ivec2(j,id),0).r;
  if(bend>0.)arc=mix(arc,texelFetch(arcMap,ivec2(max(0,j-1),id),0).r,.5*bend);
  float grow=hairGrowth(span,arc,float(id),seed);
  return hairPigment(tint,accent,weight,rootDye,grow);
}
`,we=`
attribute float lockId;
attribute vec4 path;
attribute vec3 strip;
varying vec2 ribbon;
varying vec2 texcoord;
`,ke=`
varying vec3 illumination;
varying vec4 materialData;
varying float backing,residual;
`,Pt=`
${ie}
${we}
${ke}
${ae}
${be}
uniform sampler2D visibilityMap,sheenMap;
#ifdef SECTIONS
uniform sampler2D represented;
#endif
#ifdef GAME_POSE
attribute vec3 bakedTangent;
#else
attribute vec4 prevPath,nextPath;
#endif
attribute vec3 rail;
attribute float dyeWeight;
void main(){
  int id=int(lockId);
  mat3 basis,tmp;
  vec3 p=deformed(path,id,basis);
  #ifndef GAME_POSE
  vec3 p0=deformed(prevPath,id,tmp);
  vec3 p1=deformed(nextPath,id,tmp);
  #endif
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  vec3 v=isOrthographic?vec3(0,0,1):normalize(-mv.xyz);
  vec3 l=mat3(viewMatrix)*sun;
  mat3 frame=mat3(modelViewMatrix)*basis;
  vec3 width=unitOr(frame*rail,frame[0]);
  vec3 radial=unitOr(mat3(modelViewMatrix)*vec3(p.x,max(.0,p.y-1.61),p.z-.01),frame[1]);
  #ifdef GAME_POSE
  vec3 dir=unitOr(frame*bakedTangent,frame[2]);
  #else
  vec3 dir=unitOr(mat3(modelViewMatrix)*(p1-p0),frame[2]);
  #endif
  vec3 tangent=unitOr(mix(frame[2],dir,.56),frame[2]);
  vec4 vis=texelFetch(visibilityMap,ivec2(int(path.w),id),0);
  float reach=hairDirectionalVisibility(vis,l,frame[0],frame[1]);
  vec4 silk=texelFetch(sheenMap,ivec2(int(path.w),id),0);
  tangent=hairSheenTangent(silk,frame,tangent);
  reach=hairSheenVisibility(silk,reach);
  // Evaluate the broad lobes once at each deformed rail station. The
  // atlas can still tilt a highlight within a lock. The signed slope of
  // the longitudinal lobe is proportional to -h * dh/d(width).
  #ifdef SECTIONS
    // A station on a block boundary sees the average of its two spans.
    // Remove that share from the card to avoid doubling the fringe.
    int q=int(path.w);
    float incoming=texelFetch(represented,ivec2(max(q-1,0)/${X},id),0).r;
    float outgoing=texelFetch(represented,ivec2(min(q,${E-2})/${X},id),0).r;
    float missing=1.-.5*(incoming+outgoing);
    // Even a fully exposed section only supplies the real fine hairs.
    // Preserve the virtual children carried by the atlas on thin locks.
    float shaft=smoothstep(.19,.43,strip.z);
    residual=mix(missing*missing,.48+.52*missing,shaft);
  #else
    residual=1.;
  #endif
  float seed=fract(.61803399*lockId);
  illumination=hairLighting(pigment(strip.z,dyeWeight,id,int(path.w),0.,.5),tangent,radial,v,l,
    finish.y,finish.z,finish.w,strip.z,seed,silk.b,.5,reach);
  vec3 h=.5*(l+v);
  float slope=-dot(h,tangent)*dot(h,width-tangent*dot(tangent,width));
  materialData=vec4(lockId,dot(radial,v),clamp(4.*slope,-1.,1.)*finish.y,seed);
  // The rear part and nape have very few overlapping layers. Preserve
  // their optical mass when replacing the full groom by selected fibers.
  // Bind in rest space so a swing cannot change a lock's coverage.
  backing=smoothstep(.004,.073,-position.z)*(1.-smoothstep(.055,.125,abs(position.x)));
  texcoord=uv;ribbon=strip.xy;
}
`,Dt=`
${ae}
${ke}
uniform sampler2D coverageMap,flowMap;
uniform float opticalScale;
varying vec2 texcoord;
varying vec2 ribbon;
float strandRandom(float x){
  float v=fract(x*.1031);
  v*=v+33.33;
  return fract(v*(v+v));
}
float grain(float u){
  float i=floor(u);
  return mix(strandRandom(i),strandRandom(i+1.),smoothstep(.06,.94,fract(u)))-.5;
}
void main(){
  vec4 data=texture2D(coverageMap,texcoord);
  vec4 flow=texture2D(flowMap,texcoord);
  // Break up the low-frequency coverage with fine flow-aligned grain.
  // Attenuate above Nyquist instead of letting it crawl during motion.
  float u=ribbon.x*ribbon.y+materialData.w*99.;
  float footprint=fwidth(u);
  float stripe=grain(u)*(1.-smoothstep(.55,1.3,footprint))+
      .85*grain(.38*u)*(1.-smoothstep(1.35,3.,footprint))+
      .46*grain(.13*u)*(1.-smoothstep(3.,7.,footprint));
  float edge=min(ribbon.x,1.-ribbon.x);
  float weight=smoothstep(0.,.19-.10*backing,edge)*smoothstep(0.,.018,data.g);
  // Suppress the reverse curtain where two layers coincide in projection.
  // Leave loose tips visible through gaps in the foreground.
  float facing=materialData.y;
  weight*=mix(.32+.68*smoothstep(-.52,.08,facing),1.,smoothstep(.58,.91,data.g));
  float opacity=hairCoverage(min(data.r,254./255.),data.g,flow.a,density*opticalScale*residual)*weight;
  // Resolve solid interiors with depth even on single-sample targets.
  // Smoothly approach opacity one at the transition into the core.
  const float opaqueAt=.92;
  #ifdef SOLID
    if(opacity<opaqueAt)discard;
    opacity=1.;
  #else
    if(opacity>=opaqueAt)discard;
    // Additional blended layers stay out of the opaque depth pass.
    float fill=backing*(1.-smoothstep(.68,.99,data.g));
    #ifdef SECTIONS
      float shaft=smoothstep(.19,.39,data.g)*(1.-smoothstep(.68,.89,data.g));
      opacity=1.-pow(1.-opacity,1.+.45*fill+.90*shaft);
    #else
      opacity=1.-pow(1.-opacity,1.+3.4*fill);
    #endif
    if(opacity<.003)discard;
    // Fine grain must never promote isolated texels to depth writers.
    opacity+=opacity*(1.-opacity)*stripe*.71;
    opacity=mix(opacity,1.,smoothstep(.84,opaqueAt,opacity));
  #endif
  float tilt=materialData.z*(flow.r-.5)*flow.b;
  vec3 c=illumination*(1.+.035*(data.b-.5)+.18*(data.a-.5)+.065*(flow.a-.5)+.32*tilt);
  gl_FragColor=vec4(showLocks?palette(materialData.x):c*power*max(.28,1.+.64*stripe),opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,qt=`
${ie}
${ae}
${be}
#ifdef SECTIONS
${Lt}
#else
${ct}
#endif
uniform sampler2D visibilityMap,sheenMap;
#ifdef GAME_POSE
uniform highp usampler2D detailPath;
uniform vec3 pathScale;
vec4 fineSample(ivec2 coord){
  uvec4 v=texelFetch(detailPath,coord,0);
  vec2 slope=vec2(float(v.w&255u),float(v.w>>8u));
  vec2 code=floor(slope*(2046./255.)+.5);
  return vec4((vec3(v.xyz)-32768.)*pathScale,code.x+2048.*code.y);
}
#else
uniform sampler2D detailPath;
vec4 fineSample(ivec2 coord){return texelFetch(detailPath,coord,0);}
#endif
uniform float viewportHeight,detailCount;
#ifdef SECTIONS
uniform sampler2D drawList,fiberInfo;
uniform float influence[8];
uniform float curveDetail;
uniform int detailStride;
vec3 decodeTangent(float bits){
  vec2 v=vec2(mod(bits,2048.),floor(bits/2048.))/1023.-1.;
  vec3 t=vec3(v,1.-abs(v.x)-abs(v.y));
  t.xy-=clamp(-t.z,0.,1.)*sign(t.xy);
  return normalize(t);
}
#else
attribute vec2 detail;
attribute float dyeWeight,spanEnd;
#endif
varying vec4 strandColor;
varying vec2 edgeRadius;
void main(){
  #ifdef SECTIONS
    int code=int(texelFetch(drawList,ivec2(gl_InstanceID%512,gl_InstanceID/512),0).r);
    int lane=code>>20;
    int section=(code&1048575)/8;
    int fiber=section/${se};
    int start=(section%${se})*${X};
    int row=gl_VertexID/2;
    // Lane 0 uses the current zoom stride. Lanes 1 and 2 preserve a
    // sharp bend at distance. Lanes 3..6 can bend each span over cloth.
    // Lanes 7..8 interpolate the most curved visible sections up close.
    bool midpoint=false;
    if(lane>=3){
      start+=(lane>=7?lane-7:lane-3)*(2/detailStride);
      midpoint=row%2==1&&start+row/2<${E-1};
      row=(row+1)/2;
    }else if(lane>0)start+=(lane-1)*2;
    else row*=detailStride;
    int j=min(${E-1},start+row);
    vec4 info=texelFetch(fiberInfo,ivec2(fiber%256,fiber/256),0);
    vec2 detail=vec2(info.x,fract(info.y));
    float dyeWeight=info.z;
    int id=int(info.x);
    float radiusScale=info.y>=2.?.15:1.;
    ivec2 base=ivec2((fiber%8)*${E},fiber/8);
  #else
    float radiusScale=1.;
    int id=int(detail.x),row=gl_VertexID/2;
    int split=checkSupport && spanEnd>0.?int(spanEnd):${E};
    int j=min(${E-1},row>split?row-1:row);
    // Four centerlines per row, keeping this within WebGL2 texture limits.
    ivec2 base=ivec2((gl_InstanceID%4)*${E},gl_InstanceID/4);
  #endif
  mat3 basis,tmp;
  float bend=0.;
  #ifdef SECTIONS
    vec4 knot=fineSample(base+ivec2(j,0));
    vec3 p=deformed(vec4(knot.xyz,float(j)),id,basis);
    mat3 frame=mat3(modelViewMatrix)*basis;
    vec3 dir=normalize(frame*decodeTangent(knot.w));
    if(midpoint||(checkSupport&&j==${E-1})){
      vec4 q=fineSample(base+ivec2(j-1,0));
      vec3 p0=deformed(vec4(q.xyz,float(j-1)),id,tmp);
      if(checkSupport&&j==${E-1})p=guardTip(p,p0,info.w);
      if(midpoint){
        if(lane>=7){
          // Cubic Hermite at one half using the two baked tangents.
          // Neither endpoint moves. Clamp the bulge across hard folds.
          vec3 a=tmp*decodeTangent(q.w),b=basis*decodeTangent(knot.w);
          vec3 delta=p-p0;
          float len=length(delta);
          vec3 offset=(a-b)*min(.003,.125*len);
          p=clearSurface(.5*(p0+p)+curveDetail*offset,float(j)-.5);
          vec3 mid=1.5*delta-.25*len*(a+b);
          dir=unitOr(mat3(modelViewMatrix)*mid,dir);
          bend=1.;
        }else{
          vec3 chord=unitOr(mat3(modelViewMatrix)*(p-p0),dir);
          p=drapeSpan(p0,p,bend);
          dir=unitOr(mix(dir,chord,bend),dir);
        }
      }
    }
  #else
    vec3 p=deformed(texelFetch(detailPath,base+ivec2(j,0),0),id,basis);
    vec3 p0=deformed(texelFetch(detailPath,base+ivec2(max(0,j-1),0),0),id,tmp);
    vec3 p1=deformed(texelFetch(detailPath,base+ivec2(min(${E-1},j+1),0),0),id,tmp);
    if(row==split && split<${E}){
      vec3 endpoint=p;
      p=drapeSpan(p0,endpoint,bend);
      p1=mix(p1,endpoint,bend);
    }
    mat3 frame=mat3(modelViewMatrix)*basis;
    vec3 dir=unitOr(mat3(modelViewMatrix)*(p1-p0),frame[2]);
  #endif
  vec4 mv=modelViewMatrix*vec4(p,1.);
  vec3 v=isOrthographic?vec3(0,0,1):normalize(-mv.xyz);
  vec3 l=mat3(viewMatrix)*sun;
  vec3 side=unitOr(cross(dir,v),frame[0]);
  float t=(float(j)-.5*bend)/${E-1}.;
  float px=.5*viewportHeight*projectionMatrix[1][1]/(isOrthographic?1.:max(.001,-mv.z));
  // Only the integer part identifies the lock for motion, dye and light.
  float localWidth=fract(detail.x)*2.56;
  if(localWidth>0.)radiusScale*=localWidth;
  float radius=finish.x*radiusScale*px*hairStrandTaper(t);
  float edge=(gl_VertexID%2==0?-1.:1.)*(radius+.72);
  edgeRadius=vec2(edge,radius);
  mv.xyz+=side*(edge/px);
  gl_Position=projectionMatrix*mv;
  vec4 vis=texelFetch(visibilityMap,ivec2(j,id),0);
  float reach=hairDirectionalVisibility(vis,l,frame[0],frame[1]);
  vec3 normalVS=unitOr(mat3(modelViewMatrix)*vec3(p.x,max(.0,p.y-1.61),p.z-.01),frame[1]);
  vec3 tangent=unitOr(mix(frame[2],dir,.58),dir);
  vec4 silk=texelFetch(sheenMap,ivec2(j,id),0);
  tangent=hairSheenTangent(silk,frame,tangent);
  reach=hairSheenVisibility(silk,reach);
  float seed=mix(fract(float(id)*.61803399),detail.y,.4);
  vec3 c=hairLighting(pigment(t,dyeWeight,id,j,bend,detail.y),tangent,normalVS,v,l,
    finish.y,finish.z,finish.w,t,seed,silk.b,.76,reach);
  float facing=dot(normalVS,v);
  #ifdef SECTIONS
    float fade=influence[code%8];
    float opacity=mix(.28,1.,smoothstep(-.42,.28,facing));
    opacity*=mix(smoothstep(-.08,.2,facing),1.,smoothstep(.15,.42,t));
    opacity=mix(opacity,1.,smoothstep(.53,.84,t));
  #else
    float fade=smoothstep(0.,max(1.,detailCount*.15),detailCount-float(gl_InstanceID));
    float opacity=mix(.18+.82*smoothstep(-.44,.09,facing),1.,smoothstep(.54,.86,t));
  #endif
  float fiberGain=mix(.46,1.77,detail.y);
  strandColor=vec4(showLocks?palette(float(id)):power*c*fiberGain,fade*opacity*hairStrandOpacity(t,seed));
}
`,Et=`
varying vec4 strandColor;
varying vec2 edgeRadius;
void main(){
  float r=edgeRadius.y;
  float coverage=clamp(min(2.*r,r+.72-abs(edgeRadius.x))/1.44,0.,1.);
  gl_FragColor=vec4(strandColor.rgb,coverage*strandColor.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,It=`
${ie}
${we}
void main(){
  mat3 basis;
  vec3 p=deformed(path,int(lockId),basis);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  texcoord=uv;ribbon=strip.xy;
}
`,Tt=`
#include <common>
#include <packing>
${xe}
uniform sampler2D coverageMap;
uniform float density;
varying vec2 texcoord;
varying vec2 ribbon;
void main(){
  vec4 data=texture2D(coverageMap,texcoord);
  float edge=min(ribbon.x,1.-ribbon.x);
  // Threshold in shadow texels, independent of the viewing camera.
  // The existing PCF filter integrates a thin lock into a partial shadow.
  float alpha=hairCoverage(data.r,data.g,.5,density)*smoothstep(0.,.22,edge);
  float mask=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(alpha<.23+.66*mask)discard;
  gl_FragColor=packDepthToRGBA(gl_FragCoord.z);
}
`,ce=W.replace("uniform highp sampler2D supportA,supportB;",`uniform highp sampler2DArray supportAtlas;
uniform highp ivec4 supportTiles;`).replace("sampler2D sheet","ivec2 tile").replace("texelFetch(sheet,uv,0)","texelFetch(supportAtlas,ivec3(uv.x,uv.y+tile.x,tile.y),0)").replace("supportDepth(supportA,","supportDepth(supportTiles.xy,").replace("supportDepth(supportB,","supportDepth(supportTiles.zw,");function Y(t){if(!t.includes(W)||/\b(supportA|supportB|sheet)\b/.test(ce))throw Error("Incompatible contact shader for the game player.");return ye+t.replace(W,ce)}const Mt={cardVertex:Y(Pt),cardFragment:Dt,detailVertex:Y(qt),detailFragment:Et,shadowVertex:Y(It),shadowFragment:Tt},Ft=827344981,{max:H,min:$t,abs:Ct,round:V}=Math,Ot=t=>V($t(1,H(0,t))*255),Vt=new Map([[Uint8Array,"u8"],[Uint16Array,"u16"],[Int16Array,"i16"],[Uint32Array,"u32"],[Float32Array,"f32"]]);function _t(t,e){let a=0;const o={};for(const[p,n]of Object.entries(e)){const h=Vt.get(n.constructor);if(!h||!n.length)throw Error("Invalid portrait array "+p);o[p]={type:h,offset:a,count:n.length},a=a+n.byteLength+3&-4}const u=R(JSON.stringify({...t,layout:o})),s=8+u.length+3&-4;if(s+a>64*1024*1024)throw Error("Baked motion is too large. Choose a shorter clip or High detail · GLB.");const r=new Uint8Array(s+a),g=new DataView(r.buffer);g.setUint32(0,Ft,!0),g.setUint32(4,u.length,!0),r.set(u,8);for(const[p,n]of Object.entries(e))r.set(new Uint8Array(n.buffer,n.byteOffset,n.byteLength),s+o[p].offset);return r}function jt(){const t=new Uint8Array(768),e=new Int16Array(3),a=new Float32Array(3);for(let o=0;o<8;o++)for(let u=0;u<4;u++)for(let s=0;u+s<4;s++)for(let r=0;r<2;r++){if(r&&u+s>=3)continue;const g=r?.66:.33,p=u+g,n=s+g,h=4-p-n;Ue(o&1?-p:p,o&2?-n:n,o&4?-h:h,e,a),t.set(e,(((o*4+u)*4+s)*2+r)*3)}return t}function Ut(t,e,a,o){const u=Math.ceil(a.length/32);let s=0;for(let r=0;r<t.length;r+=3){const g=t[r]*u,p=t[r+1]*u,n=t[r+2]*u;let h=0;for(let l=0;l<u;l++)for(let i=e[g+l]|e[p+l]|e[n+l];i;i&=i-1){const d=a[32*l+31-Math.clz32(i&-i)];h+=d===7||d===3&&o?2:1}s=H(h,s)}return s}function Gt(t){const{cards:e}=t.cards,a=t.rig.frames.centers,o=Ge(),u=new Uint16Array(e.length*o.length/3),s=new Float32Array(e.length);for(let r=0;r<o.length;r+=3){const g=r/3*e.length,p=u.subarray(g,g+e.length);for(let n=0;n<e.length;n++){const h=3*E*e[n].lock;let l=0;for(let i=3;i<E;i+=5){const d=h+3*i;l+=o[r]*a[d]+o[r+1]*a[d+1]+o[r+2]*a[d+2]}s[n]=l,p[n]=n}p.sort((n,h)=>s[n]-s[h]||n-h)}return u}function Rt(t,e,a){const{lockIds:o,stations:u,positions:s,cards:r,uv:g,indices:p}=t.cards,{normals:n,binormals:h,tangents:l}=t.rig.frames,i=pt(t),{path:d,strip:f,rail:x}=i.attributes,c=new Int16Array(3*o.length),m=new Int16Array(c.length),P=a?new Float32Array(o.length):new Uint8Array(o.length),D=new Uint32Array(r.length+1),v=new ne,M=new ne;for(const[A,{first:b,count:S,columns:y,indexStart:w,indexCount:F}]of r.entries()){D[A]=w,D[A+1]=w+F;for(let k=b;k<b+S;k++){const L=k-b<y?k:k-y,$=k+y>=b+S?k:k+y,I=3*(o[k]*E+u[k]);v.fromArray(s,3*$).sub(M.fromArray(s,3*L)).normalize(),c[3*k]=V(32767*v.dot(M.fromArray(n,I))),c[3*k+1]=V(32767*v.dot(M.fromArray(h,I))),c[3*k+2]=V(32767*v.dot(M.fromArray(l,I))),v.fromArray(x.array,3*k).normalize(),m[3*k]=V(32767*v.x),m[3*k+1]=V(32767*v.y),m[3*k+2]=V(32767*v.z);const q=o[k];P[k]=a?de(e[q],a[q]):Ot(e[q])}}return i.dispose(),{cardLock:o,position:s,uv:g,path:d.array,strip:f.array,direction:c,width:m,dye:P,indices:p,ranges:D,orders:Gt(t)}}function Bt(t,e,a,o,u){const{path:s,tipLengths:r,layout:g}=t.bindings,p=new Uint16Array(s.length),n=[0,0,0],h=new Float32Array(Math.ceil(e.ids.length/256)*256*4);for(let i=0;i<s.length;i+=4)for(let d=0;d<3;d++)n[d]=H(n[d],Ct(s[i+d]));for(let i=0;i<3;i++)n[i]=H(1e-8,n[i]/32767);for(let i=0;i<s.length;i+=4){for(let f=0;f<3;f++)p[i+f]=32768+V(s[i+f]/n[f]);const d=s[i+3];p[i+3]=V((d&2047)*255/2046)|V((d>>11)*255/2046)<<8}for(let i=0;i<e.ids.length;i++)h[4*i]=Re(t.fiberLocks[i],u?.[e.ids[i]]),h[4*i+1]=je(i+9847)+(e.ids[i]>=e.wispStart?2:0),h[4*i+2]=de(a[e.ids[i]],o?.[e.ids[i]]),h[4*i+3]=r[i];const l=g.round.map((i,d)=>i?7:g.risks[d]?3:0);return{detail:p,scale:n,info:h,flags:l}}function Nt(t,e,a,o){const{rig:u,cards:s,bindings:r,exposure:g,optics:p,fiberLocks:n}=t,h=e.ids.length,l=a.groom;if(!Ve(r,h)||!_e(g,h)||n.length!==h)throw Error("Rebuild locks to prepare the console export.");const i=ht(u.frames,o);ft(i);const{data:d,index:f,...x}=i,{support:c,scalp:m}=o,P=Me(l),D=t.clusters.groups.map(L=>L.reduce(($,I)=>$+P[e.ids[I]],0)/L.length),v=Fe(l),M=$e(t,e,v),{detail:A,scale:b,info:S,flags:y}=Bt(t,e,P,v,l.guideWidths),w={poseData:d,poseIndex:f,...Rt(t,D,M),visibility:p.visibility,sheen:p.sheen,detail:A,info:S,flags:y,cells:jt(),masks:g.masks};if(c){if(!Array.isArray(c)||c.length!==x.keys||c.some(L=>!(L instanceof Uint8Array)||L.length!==Q))throw Error("The support clip does not match this hair animation.");w.support=new Uint8Array(c.length*Q);for(let L=0;L<c.length;L++)w.support.set(c[L],L*Q)}if(m){if(!(m instanceof Uint8Array)||m.length!==15360)throw Error("Invalid scalp for console export.");w.scalp=m}const F=[s.atlas,...s.atlas.mips];for(const[L,$]of F.entries())w["coverage"+L]=$.coverage,w["flow"+L]=$.flow;const k={version:1,pose:x,scale:b,fibers:h,cards:s.cards.length,vertices:s.lockIds.length,triangles:s.indices.length/3,size:F[0].size,levels:F.length,support:!!c,scalp:!!m,drawCapacity:Ut(w.cells,w.masks,y,!!c),tint:new re(a.hairColor).toArray(),accent:new re(l.accent??Ce).toArray(),coverage:(l.coverage??100)/100,finish:[21e-7*l.width,.01*l.gloss,.01*l.roots,.01*l.tips]};return Object.assign(k,Oe(l)),v&&(k.packedDye=!0),l.guideWidths?.some(L=>L!==100)&&(k.packedWidths=!0),(v||k.rootSpan?.[0])&&(w.arcLengths=u.frames.arcLengths),{bytes:_t(k,w),meta:k}}function Jt(t,e,a,o){if(!o.player)throw Error("The playback module is unavailable.");const{meta:u,bytes:s}=Nt(t,e,a,o),{pose:r}=u,g={file:"portrait.bin",format:"UHP1",bytes:s.length,player:"portrait-player.js",locks:r.locks,stations:r.stations,keys:r.keys,fixedStations:r.fixed,movingStations:r.stride,hasSpread:!!o.fan,garmentSupport:u.support,cards:u.cards,views:66},p=o.player+`
export const loadPortrait=createPortraitLoader(`+JSON.stringify(Mt)+`)
`,n={"portrait.bin":s,"portrait-player.js":R(p),"portrait.glsl":R(bt),"portrait.hlsl":R(wt),"Portrait.txt":R(Wt)};return{info:g,files:n}}const Wt=`Humanoit    Portrait hair    UHP1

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
`;export{Nt as bakePortraitData,Jt as portraitArchive};
