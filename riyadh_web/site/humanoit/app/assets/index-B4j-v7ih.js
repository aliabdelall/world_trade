const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/face-B1KJBDWH.js","assets/preload-helper-0qfSDNUq.js","assets/package-reader-WeHQLC0i.js","assets/browser-FvNWNXHc.js","assets/library-cache-sN5OTfO2.js","assets/content-catalog-s3xzUK4L.js","assets/pack-reader-CdtAuj15.js","assets/compatibility-cDtVnc4Z.js","assets/package-catalog-ClqJhgML.js","assets/browser-9lD4cyjW.js","assets/three.module-CSaGtfEI.js","assets/three.core-D8pcPryA.js","assets/format-PRJjgvek.js","assets/geometry-C6tmYzNJ.js","assets/state-BJDJrt2a.js","assets/face-eyes-DdjQBaM_.js","assets/smoothing-BPv_RSeB.js","assets/mesh-DYbngqGe.js","assets/archive-CLgxagKI.js","assets/direct-DsXIJ5uk.js","assets/student-BB_CxYd6.js","assets/projection-ButvI2bj.js"])))=>i.map(i=>d[i]);
import{n as qe}from"./mesh-DYbngqGe.js";import{f as Ht}from"./face-player-B5GfaWKF.js";import{H as Je}from"./archive-CLgxagKI.js";import{a as Xt}from"./eye-motion-BcxkgQev.js";import{_ as $t}from"./preload-helper-0qfSDNUq.js";import{s as T,r as $,T as ve,a as V,b as ee,l as F,S as pt,d as Yt,m as Lt,h as Zt,e as gt,P as yt,i as vt,f as Kt}from"./surface-BO3EIQXu.js";import{K as nt,H as kt,L as fe,M as Ct,N as Jt,F as Qt,G as eo,O as Tt,l as to,i as oo}from"./shin-BX5ZhUhu.js";import{V as H,d as Qe,B as je,a as G,h as be,M as Te,a0 as We,C as O,Y as it,_ as lt,Z as ct,$ as ro,D as He,l as Oe,f as te,b as ao,U as ft,g as Ft,G as Se,q as so,x as no,c as io,am as lo}from"./three.core-D8pcPryA.js";import{u as co,v as Ie,c as ht,g as fo,s as uo}from"./eye-settings-CwUCWotG.js";import{d as se,i as Rt,j as zt,p as ho,k as mo}from"./complexion-BE0Tw80o.js";import{d as po,e as go,f as yo,b as vo}from"./accents-DGnp6fnF.js";import{S as bo}from"./three.module-CSaGtfEI.js";import{h as xo}from"./hair-BnGgVERf.js";import{t as wo,b as Mo}from"./tongue-fit-C6dubzaX.js";import{p as So}from"./dental-frame-B6Dl8nGW.js";import{d as Ao,a as Eo,l as Lo}from"./head-properties-yVlqKD1L.js";const ue=1024,Be=ue*.165/6.04;function Ae(t,e,n){const l=new Float32Array(t*t),s=new Uint16Array(t),f=new Float64Array(t);for(const[a,o]of n){const r=new Float32Array(a*a);for(let c=0;c<a*a;c++)r[c]=(e()-.5)*2*o;const i=new Float32Array(a+1);for(let c=0;c<t;c++){const u=c*a/t;s[c]=Math.floor(u),f[c]=T(0,1,u-s[c])}for(let c=0,u=0;c<t;c++){const h=s[c],m=f[c];for(let d=0;d<a;d++)i[d]=r[h*a+d]*(1-m)+r[(h+1)%a*a+d]*m;i[a]=i[0];for(let d=0;d<t;d++,u++){const p=s[d],g=f[d];l[u]+=i[p]*(1-g)+i[p+1]*g}}}return l}function ko(t){const e=ue,n=new Float32Array(e*e);function l(f,a,o,r,i,c){let u=.32+t()*.95,h=o,m=0;const d=t()*ve;for(let p=0;p<i;p+=.045){const g=f*f+a*a;if(g<23||g>324)break;const w=T(0,.55,1-p/i),y=f*Be+e/2,x=a*Be+e/2,v=1+Be*r*(.24+.58*w),b=w*Math.min(1,r*25)*(c===2?T(0,2.5,p):1),M=Math.ceil(v*1.65);for(let S=Math.floor(x)-M;S<=x+M;S++)for(let A=Math.floor(y)-M;A<=y+M;A++){const E=A+S*e,k=((A-y)**2+(S-x)**2)/(v*v);n[E]=Math.max(n[E],b/(1+k*(1+.6*k)))}m=.72*m+(t()-.5)*.28,h+=m+.063*(o-h)+.048*Math.sin(9*p+d),f+=.045*Math.cos(h),a+=.045*Math.sin(h),c&&p>u&&i-p>1&&(l(f,a,h+(t()<.5?1:-1)*(.4+t()*.9),r*.67,(i-p)*(.4+t()*.55),c-1),u=p+.46+t()*1.45)}}const s=52;for(let f=0;f<s;f++){const a=ve*(f+t())/s,o=10.1+4*t();l(o*Math.cos(a),o*Math.sin(a),a+Math.PI+(t()-.5)*.75,.013+.042*t(),5.4+4.5*t(),2)}return n}const Ee=()=>new Promise(t=>setTimeout(t,0));async function Co(){const t=ue,e=t*t,n=$(627491),l=ko(n);await Ee();const s=Ae(256,n,[[12,.53],[25,.29],[61,.15],[133,.09]]),f=Ae(256,n,[[53,.56],[96,.32],[159,.22]]),a=Ae(256,n,[[44,.26],[115,.19],[220,.12]]),o=new Uint8ClampedArray(e*3),r=new Uint8ClampedArray(e*3),i=new Float32Array(257),c=new Float32Array(257);for(let u=0,h=0;u<t;u++){u%256===0&&await Ee();const m=(u>>2)*256,d=m+256&65535,p=(u&3)*.25;for(let y=0;y<256;y++)i[y]=s[m+y]*(1-p)+s[d+y]*p,c[y]=f[m+y]*(1-p)+f[d+y]*p;i[256]=i[0],c[256]=c[0];const g=(u&255)<<8,w=(u-t/2)**2;for(let y=0;y<t;y++,h++){const x=h*3,v=y>>2,b=(y&3)*.25,M=i[v]*(1-b)+i[v+1]*b,S=c[v]*(1-b)+c[v+1]*b+a[g+(y&255)],A=Math.sqrt((y-t/2)**2+w)/Be,E=A+M*1.25,k=.36*T(5.7,13,E)+.64*T(10.4,14.7,E),L=1-T(0,.32,Math.abs(S)),C=M*6+S*4,z=T(4.8,7.2,A)*l[h]*Math.max(0,.88+.66*M+.55*S),U=L*8+z*33+M*12;o[x]=190+C+k*6+z*2,o[x+1]=190+C-k*45-U,o[x+2]=186+C-k*50-U;const q=L*20+z*42+M*15;r[x]=243+C-k*9-z*8,r[x+1]=239-k*14-q,r[x+2]=238-k*14-q}}return{base:new Uint8Array(o.buffer),veins:new Uint8Array(r.buffer)}}async function To(){const e=$(19849);await Ee();const n=Ae(1024,e,[[6,1],[11,.66],[26,.45],[52,.24]]);await Ee();const l=Ae(256,e,[[27,.075],[73,.016],[126,.005]]);for(let f=0,a=0;f<1024;f++)for(let o=0;o<1024;o++,a++)n[a]+=l[f%256*256+o%256];const s=new Uint8Array(4*1024*1024);for(let f=0,a=0;f<1024;f++){f%256===0&&await Ee();const o=(f+1024-1)%1024*1024,r=(f+1)%1024*1024;for(let i=0;i<1024;i++,a+=4){const c=(n[f*1024+(i+1024-1)%1024]-n[f*1024+(i+1)%1024])*5.4,u=(n[o+i]-n[r+i])*5.4,h=127.5/Math.sqrt(1+c*c+u*u);s[a]=Math.round(127.5+c*h),s[a+1]=Math.round(127.5+u*h),s[a+2]=Math.round(127.5+h),s[a+3]=255}}return{data:s,width:1024,height:1024}}let pe,et,Ne,tt;async function Ur(t){const e=t.creatorMaterials?.items,n=nt("EyeShell",e?.EyeShell?.source),l=nt("LacrimalFluid",e?.LacrimalFluid?.source);if(!n&&!l)return;const s=[];pe||(et??=$t(()=>import("./face-B1KJBDWH.js"),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21])).then(f=>f.eyeAccessoryFit()).then(f=>{pe=f}).finally(()=>{et=null}),s.push(et)),l&&!Ne&&(tt??=To().then(f=>{Ne=f}).finally(()=>{tt=null}),s.push(tt)),await Promise.all(s)}const Fo=`
varying vec2 surfaceUV;
varying vec4 surfaceClip;
varying float blurUnit;
void main(){
  vec4 local=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*local;
  surfaceClip=gl_Position;
  surfaceUV=uv;
  float scale=isOrthographic?1.:max(.0001,-local.z);
  blurUnit=abs(projectionMatrix[1][1])*.01/scale;
}`,Ro=`
uniform sampler2D transmissionSamplerMap;
varying vec2 surfaceUV;
varying vec4 surfaceClip;
varying float blurUnit;
uniform vec4 shellRadius[4],shellHardness[4];
uniform vec3 shadowTint,blurColor;
uniform float shellBlur,shellShadow,shellStrength;
uniform vec2 shellOffsets[16];
// UMaterialExpressionSphereMask, four scalar distances per group.
float inverseMasks(vec4 distanceToEdges,vec4 radius,vec4 hardness){
  vec4 normalized=distanceToEdges*(1./max(vec4(.00001),radius));
  vec4 inner=vec4(1.)-clamp((1.-normalized)*(1./max(vec4(.00001),1.-hardness)),0.,1.);
  return (inner.x*inner.z)*(inner.y*inner.w);
}
void main(){
  vec2 uv=surfaceClip.xy/surfaceClip.w*.5+.5;
  vec4 edges=abs(vec4(surfaceUV,1.-surfaceUV));
  float blurInner=inverseMasks(edges,shellRadius[0],shellHardness[0]);
  float blurBorder=inverseMasks(edges,shellRadius[1],shellHardness[1]);
  float shadowInner=inverseMasks(edges,shellRadius[2],shellHardness[2]);
  float shadowBorder=inverseMasks(edges,shellRadius[3],shellHardness[3]);
  float blur=1.-clamp(1.-blurBorder+blurInner,0.,1.);
  float shadow=clamp((1.-shadowInner)*shadowBorder,0.,1.);
  shadow*=shadow;
  // The blur diverges at the lid contour. Implicit mip selection there
  // crosses uncovered fragments, leaving a dotted line at grazing angles.
  vec3 center=textureLod(transmissionSamplerMap,uv,0.).rgb;
  vec3 result=center;
  if(blur>0.){
    vec3 sum=vec3(0.);
    for(int i=0;i<16;i++)sum+=textureLod(transmissionSamplerMap,uv+shellOffsets[i]*(shellBlur*blurUnit),0.).rgb;
    result=mix(center,blurColor*sum*(1./16.),blur);
  }
  result*=mix(vec3(1.),shadowTint,shadow)*(1.-shellShadow*shadow);
  gl_FragColor=vec4(mix(center,result,shellStrength),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;function zo(){const t=new We({name:"Eye occlusion",transmission:1,depthWrite:!1}),e={shellRadius:{value:new Float32Array(16)},shellHardness:{value:new Float32Array(16)},shadowTint:{value:new O},blurColor:{value:new O},shellOffsets:{value:Float32Array.from(fe.offsets.flat())},shellBlur:{value:0},shellShadow:{value:0},shellStrength:{value:1}};t.onBeforeCompile=l=>{Object.assign(l.uniforms,e),l.vertexShader=Fo,l.fragmentShader=Ro},t.customProgramCacheKey=()=>"ultrahuman-eye-shell-1";function n(l){const s=Ct("EyeShell",l.source,l.graph),{radius:f,hardness:a}=Jt(s);e.shellRadius.value.set(f),e.shellHardness.value.set(a),e.blurColor.value.fromArray(s["Blur color"]),e.shadowTint.value.fromArray(s.ShadowTint),l.color&&e.shadowTint.value.set(l.color),e.shellBlur.value=fe.blurScale*s["Blur Size"],e.shellShadow.value=s.ShadowMultiply,e.shellStrength.value=l.strength}return{mat:t,update:n}}function Uo(){const{data:t,width:e,height:n}=Ne,l=new it(t,e,n);l.generateMipmaps=!0,l.magFilter=lt,l.minFilter=ct,l.flipY=!1,l.wrapS=l.wrapT=ro,l.repeat.setScalar(fe.normalScale),l.anisotropy=4,l.needsUpdate=!0;const s=new We({name:"Lacrimal fluid",transparent:!0,depthWrite:!1,normalMap:l,metalness:fe.tear.Metallic,roughness:.06,side:He});s.forceSinglePass=!0,s.normalScale.set(fe.normalStrength,-.55);const f={tearOffset:{value:0},tearFades:{value:new Oe}};s.onBeforeCompile=o=>{Object.assign(o.uniforms,f),o.vertexShader=`varying float eyeRimU;uniform float tearOffset;
`+o.vertexShader.replace("#include <project_vertex>",`
      eyeRimU=uv.x;
      #include <project_vertex>
      mvPosition.xyz-=normalize(mvPosition.xyz)*min(tearOffset,max(0.,-mvPosition.z-.001));
      gl_Position=projectionMatrix*mvPosition;
    `),o.fragmentShader=`varying float eyeRimU;uniform vec2 tearFades;
`+o.fragmentShader.replace("#include <opaque_fragment>",`
      float f=fract((1.-(eyeRimU+${fe.shift}))*${fe.frequency});
      diffuseColor.a*=smoothstep(tearFades.x,max(tearFades.y,tearFades.x+.00001),f);
      #include <opaque_fragment>`)},s.customProgramCacheKey=()=>"ultrahuman-tear-film-1";function a(o){const r=Ct("LacrimalFluid",o.source,o.graph);f.tearOffset.value=te.clamp(r.DepthOffset*.01,-.01,.01),f.tearFades.value.set(r.FadeStart,r.FadeEnd),s.opacity=te.clamp(r.Opacity*o.strength,0,1),s.color.set(o.color||"#ffffff")}return{mat:s,update:a}}function bt(t,e,n,l){const{uv:s,triangles:f,ids:a}=n,o=new je;o.setAttribute("position",new G(new Float32Array(3*a.length),3).setUsage(be)),o.setAttribute("uv",new G(s,2)),o.setIndex(new G(f,1));const r=new Te(o,l.mat);r.name=e,r.visible=!1,r.userData.eyePreview=!0,t.add(r);const i=new H;return{show(c){r.visible=!!c&&c.strength>0,r.visible&&l.update(c)},set(c,u){const h=o.attributes.position;for(let m=0;m<a.length;m++)i.fromArray(c,3*a[m]).applyMatrix4(u).toArray(h.array,m*3);h.needsUpdate=!0,o.computeBoundingSphere(),l.mat.normalMap&&o.computeVertexNormals()},dispose(){r.removeFromParent(),o.dispose(),l.mat.normalMap?.dispose(),l.mat.dispose()}}}function xt(t,e){const n=kt(t,e);if(nt(e,n?.source))return n}function _o(t){const e=new H,n=new Qe,l=new Qe;let s,f,a,o,r,i;function c(h){const m=new Float32Array(h.length);for(let d=0;d<h.length;d+=3)e.fromArray(h,d).applyMatrix4(l).toArray(m,d);return m}function u(h,m){if(!pe)return;const d=h&&m.mode==="studio",p=d&&xt(m,"EyeShell"),g=d&&xt(m,"LacrimalFluid");if(p&&!s&&(s=bt(t,"Eye shell",pe.shell,zo())),g&&!f&&Ne&&(f=bt(t,"Tear film",pe.tear,Uo())),s?.show(p),f?.show(g),!p&&!g)return;const{anchor:w,eyeLeft:y,eyeRight:x,layout:v}=h;(a!==w||o!==y||r!==x)&&(n.set(...v.dnaToAnchor,0,0,0,1).premultiply(new Qe().makeScale(.01,.01,.01)),l.copy(n).invert(),i=pe.fit(c(w),c(y),c(x)),a=w,o=y,r=x),p&&s?.set(i.shell,n),g&&f?.set(i.tear,n)}return{update:u,dispose(){s?.dispose(),f?.dispose()}}}const ce=512,Po=[[803,73,.53,.98,.62,.54,1],[491,98,.44,.76,.39,.81,1.1],[207,95,.56,.85,.84,.38,.89],[749,133,.51,.54,.91,.32,1.14],[983,48,.54,.91,.58,.98,1.05],[567,111,.48,.94,.31,.21,1.2],[193,87,.52,.88,.75,.71,.95],[351,27,.43,.26,.12,.17,.87],[637,158,.47,.72,.88,.62,.92]];function Ut(t){const e=Po[t-1];if(!e)throw Error("Invalid iris pattern.");const[n,l,s,f,a,o,r]=e,i=$(n),c=Float32Array.from({length:32768},()=>2*i()-1);function u(h,m,d){const p=(h+2)*m,g=Math.floor(p),w=Math.floor(d),y=p-g,x=d-w,v=y*y*(3-2*y),b=x*x*(3-2*x),M=w*641,S=g%m,A=S+1===m?0:S+1;return F(F(c[M+S&32767],c[M+A&32767],v),F(c[M+641+S&32767],c[M+641+A&32767],v),b)}return(h,m,d,p)=>{const g=u(h,18,4*m),w=h+o*(.009*g+.003*u(h,43,7*m)+.0011*u(h,135,11*m)),y=s+.067*u(w,17,9)+.044*u(w,57,8)+.022*u(w,122,9),x=m-y-.016*u(w,210,4*m),v=u(w,l,5*m+11),b=m+.089*v,M=u(w,233,8*m+20)+.55*u(w,376,m*11+33),S=u(h,479,m*75+18),A=u(w,45,m*7+21)+.28*v+.1*M,E=T(.06,.78,A)*ee((x-.052)/.173),k=ee((x+.016*v+.007*M)/.022),L=ee((b-.64)/.42),C=T(.78,1,m),z=58*m+1.7*u(h,13,29)+.5*v,U=T(.54,.73,m)*ee((Math.cos(z)-1)/.26)*a,q=u(w,23,m*2+18),B=T(-.058,.105,x+.043*M+.026*v),ae=u(w+.008*m,143,15*m+17),xe=u(w-.022*m,197,12*m+6),Y=ee((x+.046*v+.018*ae)/.022),j=v*.103+(M*.17+S*.105+ae*.113+xe*.105)*(.41+.59*L)*f+(.25*k+.18*Y-.28*E)*f-.098*U+.075*L-.14;d[p]=V(.461+r*(.74*j+.054*q)-.076*C+.055*B),d[p+1]=V(.69+j*1.08-.32*C+.062*B-.15*ee((m-.25)/.065)),d[p+2]=V(T(.2,1.03,m)+.065*q+.085*j),d[p+3]=V(.5+j*1.42-.1*C)}}const de=t=>Math.round(255*V(t));function _t(t,e,n,l){for(let s=0,f=n*l*4;s<l;s++,f+=4){const a=(2*s+1)/l-1,o=(2*n+1)/l-1,r=Math.sqrt(a*a+o*o);r<.18||r>1.01||t(Math.atan2(o,a)/ve,r,e,f)}}async function wt(t){const e=ce,n=Ut(t),l=e*e,s=new Float32Array(4*l);let f=performance.now();for(let o=0;o<e;o++)_t(n,s,o,e),performance.now()-f>=8&&(await(globalThis.scheduler?.yield?.()??new Promise(r=>setTimeout(r,0))),f=performance.now());const a=new Uint8Array(7*l);for(let o=0,r=4*l;o<4*l;o+=4,r+=3){a[o]=de(s[o]),a[o+1]=de(s[o+1]),a[o+2]=de(s[o+2]),a[o+3]=255;const i=s[o+3],c=(o%(4*e)===0?i:s[o-1])-((o+4)%(4*e)===0?i:s[o+7]),u=(s[o+3-e*4]??i)-(s[o+3+e*4]??i),h=.64/Math.sqrt(1+c*c+u*u);a[r]=de(.5+c*h),a[r+1]=de(.5+u*h),a[r+2]=de(i)}return a}const ot=new Map;function _r(t){if(ot.has(t))return ot.get(t);const e=96,n=document.createElement("canvas");n.height=n.width=e;const l=n.getContext("2d"),s=l.createImageData(e,e),f=new Float32Array(e*e*4),a=Ut(t);for(let r=0;r<e;r++)_t(a,f,r,e);for(let r=0,i=0;r<e;r++)for(let c=0;c<e;c++,i+=4){const u=Math.hypot(2*c+1-e,2*r+1-e)/e,h=(f[i]*300+f[i+1]*78-43)*T(.23,.26,u)*(1-T(.96,1,u));s.data[i]=s.data[i+1]=s.data[i+2]=h,s.data[i+3]=255}l.putImageData(s,0,0);const o=n.toDataURL();return ot.set(t,o),o}const _e=[[-4,0,12],[-9,1,14],[-6,2,5],[5,2,-14],[14,0,-24],[20,-3,-25],[10,-2,-14]],he=512,ge=256,Do=[4,1,-18];let Pe,De;function Pt(){if(Pe)return Pe;const t=new Uint8ClampedArray(he*ge*4);for(let e=0;e<he;e++){const n=e/(he-1),l=n*(_e.length-1),s=Math.min(Math.floor(l),_e.length-2),f=l-s,a=_e[s].map((r,i)=>r+(_e[s+1][i]-r)*f),o=Math.max(0,1-((n-.58)/.25)**2)**2;for(let r=0;r<ge;r++){const i=r/(ge-1),c=33+77*i+4*n*i,u=.5+.55*Math.sin(Math.PI*i)+.25*n*i,h=4*(e+he*r),m=o*i*i;for(let d=0;d<3;d++)t[h+d]=c+u*a[d]+m*Do[d];t[h+3]=255}}return Pe=new Uint8Array(t.buffer),Pe}function Pr(){if(De)return De;const t=document.createElement("canvas");t.width=he,t.height=ge;const e=new ImageData(new Uint8ClampedArray(Pt().buffer),he,ge);return t.getContext("2d").putImageData(e,0,0),De=t.toDataURL(),De}const Ve=new Map,Q=768;let ye;function rt(t,e){let n=Ve.get(t);return n||(n={},Ve.set(t,n),n.load=e(t).then(l=>n.value=l).catch(l=>{throw Ve.delete(t),l})),n.load}const Le=t=>Ve.get(t)?.value,Ce=t=>co(t.Iris.IrisPattern);function Dr(t){return!!(Le("sclera")&&Le(Ce(t.EyeLeft))&&Le(Ce(t.EyeRight)))}async function Io(t){!t||typeof window>"u"||(await Promise.all([rt("sclera",Co),rt(Ce(t.EyeLeft),wt),rt(Ce(t.EyeRight),wt)]),(!ye||ye.lost())&&(ye=Dt()))}const Ir=t=>ht(t)?Io(t.creatorEyes):null,Bo=`#version 300 es
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(2.*p-1.,0.,1.);
}`,Vo=`#version 300 es
precision highp float;
uniform sampler2D picker,mask,normalMap,base,veins;
uniform vec4 uvColors,ring,iris,pupil,sclera;
uniform vec3 shade,globalTint,ringTint,limbusTint,scleraTint,transmissionTint;
uniform vec2 centre;
layout(location=0) out vec4 pigment;
layout(location=1) out vec4 normals;
mat2 rotate(float turn){
 float a=turn*6.283185307179586;
 return mat2(cos(a),sin(a),-sin(a),cos(a));
}
float circle(float d,float size,float feather,float mid){
 return 1.-smoothstep(size-mid*feather,size+(1.-mid)*feather,d);
}
vec3 paint(vec2 uv,float detail){
 vec2 variation=vec2(${Ie["Iris Color Hue Variation"]},-${Ie["Iris Color Value Variation"]});
 vec3 a=texture(picker,uv+variation).rgb;
 vec3 b=texture(picker,uv).rgb;
 vec3 c=texture(picker,uv-variation).rgb;
 return mix(mix(a,b,min(detail*2.,1.)),c,max(0.,detail*2.-1.));
}
// MF_customIris. Red modulates both color axes, green carries shadow,
// blue drives radial coverage. The structural branch reverses the pair.
vec3 pigmentFibre(vec3 masks){
 vec3 a=paint(uvColors.xy,masks.r),b=paint(uvColors.zw,masks.r);
 vec2 lo=vec2(iris.x-max(iris.y,0.000001)),hi=vec2(iris.x+max(iris.y,0.000001));
 vec2 amount=smoothstep(lo,hi,1.-masks.br);
 vec3 color=mix(mix(b,a,amount.x),mix(a,b,amount.y),iris.z);
 color*=mix(vec3(1.),mix(shade,vec3(1.),masks.g),iris.w);
 float g=dot(color,vec3(.3,.59,.11));
 return max(vec3(0.),mix(vec3(g),color,ring.z))*globalTint;
}
vec3 encode(vec3 c){
 c=max(vec3(0.),c);
 return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
}
void main(){
 vec2 q=(gl_FragCoord.xy/${Q}.-.5)*26.18-centre;
 q.y=-q.y;
 float lengthMM=length(q);
 vec2 axis=q/max(lengthMM,.00001);
 // Convert millimetres in the fitted Three eye to the authored UV extent.
 float dist=lengthMM*(.165/6.04),size=pupil.z;
 float s=dist/size;
 // MF_pupilScale with zero shift. The ring stays at radius .5.
 float r=.5*(1.-clamp((1.-s)*pupil.x,0.,1.));
 mat2 spin=rotate(ring.w);
 vec2 p=.5+spin*axis*r;
 vec4 masks=texture(mask,p);
 vec3 layer=texture(normalMap,p).rgb;
 vec3 color=pigmentFibre(masks.rgb);
 float edge=circle(r,size+(1.-ring.x),ring.y,.5);
 color*=mix(ringTint,vec3(1.),edge);
 float hole=max(circle(r,.125,.02,.5),pupil.y*circle(r,.125,${Ie["Pupil Feather Softness"]},.2));
 color*=1.-hole;
 vec2 shellUV=.5+rotate(sclera.x)*q*(.165/6.04);
 vec3 shell=texture(base,shellUV).rgb*scleraTint;
 shell*=mix(vec3(1.),transmissionTint,circle(dist,size,sclera.y,0.));
 float irritation=1.-circle(dist,sclera.w,.15,.5);
 vec3 vascular=texture(veins,shellUV).rgb;
 shell*=mix(vec3(1.),vascular*vec3(1.,.7,.7),sclera.z*irritation);
 float limbus=circle(dist,size,pupil.w,.5);
 float boundary=limbus*(1.-circle(dist,size-.055,.055,.5));
 shell*=mix(vec3(1.),limbusTint,boundary);
 vec3 rgb=mix(shell,color,limbus);
 float relief=(layer.b-.5)*limbus*(1.-hole);
 pigment=vec4(encode(rgb),.5+relief);
 vec2 norm=transpose(spin)*(layer.rg*2.-1.);
 normals=vec4(.5+vec2(norm.x,-norm.y)*.5*limbus*(1.-hole),.5,1.);
}`;function Dt(){const t=typeof OffscreenCanvas=="function"?new OffscreenCanvas(Q,Q):document.createElement("canvas");t.width=t.height=Q;const e=t.getContext("webgl2",{alpha:!1,depth:!1,antialias:!1,preserveDrawingBuffer:!1});if(!e)throw Error("The Creator eye material requires WebGL 2.");function n(d,p){const g=e.createShader(d);if(e.shaderSource(g,p),e.compileShader(g),!e.getShaderParameter(g,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(g));return g}const l=e.createProgram();for(const[d,p]of[[e.VERTEX_SHADER,Bo],[e.FRAGMENT_SHADER,Vo]]){const g=n(d,p);e.attachShader(l,g),e.deleteShader(g)}if(e.linkProgram(l),!e.getProgramParameter(l,e.LINK_STATUS))throw Error(e.getProgramInfoLog(l));e.useProgram(l),e.disable(e.DITHER);const s=new Map,f=d=>(s.has(d)||s.set(d,e.getUniformLocation(l,d)),s.get(d)),a=e.createFramebuffer();e.bindFramebuffer(e.FRAMEBUFFER,a);const o=[e.COLOR_ATTACHMENT0,e.COLOR_ATTACHMENT1];for(const d of o){const p=e.createTexture();e.bindTexture(e.TEXTURE_2D,p),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,Q,Q),e.framebufferTexture2D(e.FRAMEBUFFER,d,e.TEXTURE_2D,p,0)}if(e.drawBuffers(o),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw Error("Eye material framebuffer unavailable.");const r=new Map;function i(d,p,g,w,y,x=1024,v=1024,b=e.CLAMP_TO_EDGE){e.activeTexture(e.TEXTURE0+d);const M=!r.has(p);M&&r.set(p,e.createTexture());const S=r.get(p);if(e.bindTexture(e.TEXTURE_2D,S),M){e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,b),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,b);const A=w===e.RGBA8||w===e.SRGB8_ALPHA8;e.texImage2D(e.TEXTURE_2D,0,w,x,v,0,A?e.RGBA:e.RGB,e.UNSIGNED_BYTE,y)}e.uniform1i(f(g),d)}i(0,"picker","picker",e.SRGB8_ALPHA8,Pt(),he,ge);const c=Le("sclera");i(1,"sclera","base",e.SRGB8,c.base,ue,ue,e.REPEAT),i(2,"veins","veins",e.SRGB8,c.veins,ue,ue,e.REPEAT);const u=(d,p)=>e.uniform3f(f(d),p[0],p[1],p[2]),h=(d,p,g,w,y)=>e.uniform4f(f(d),p,g,w,y);u("shade",Ie["Iris Shadow Details Color"]);function m(d,p,g,w){const{Iris:y,Sclera:x,Pupil:v,Cornea:b}=d,M=Ce(d),S=Le(M);if(!S)return!1;const A=4*ce*ce;i(3,M,"mask",e.RGBA8,S.subarray(0,A),ce,ce),i(4,M+"N","normalMap",e.RGB8,S.subarray(A),ce,ce),e.uniform2fv(f("centre"),p),h("uvColors",y.PrimaryColorU,y.PrimaryColorV,y.SecondaryColorU,y.SecondaryColorV),h("ring",y.LimbalRingSize,y.LimbalRingSoftness,y.GlobalSaturation,y.IrisRotation),h("iris",y.ColorBlend,y.ColorBlendSoftness,+(y.BlendMethod==="Structural"),y.ShadowDetails),h("pupil",v.Dilation,v.Feather,b.Size,b.LimbusSoftness),h("sclera",x.Rotation,x.TransmissionSpread,x.VascularityIntensity,x.VascularityCoverage),u("globalTint",y.GlobalTint),u("ringTint",y.LimbalRingColor),u("limbusTint",b.LimbusColor),u("scleraTint",x.bUseCustomTint?x.Tint:[1,1,1]),u("transmissionTint",x.TransmissionColor),e.drawArrays(e.TRIANGLES,0,3);for(const[E,k]of[g,w].entries())e.readBuffer(o[E]),e.readPixels(0,0,Q,Q,e.RGBA,e.UNSIGNED_BYTE,k);return!0}return{bake:m,lost:()=>e.isContextLost()}}function Go(t,e,n,l){return ye?.lost()&&(ye=Dt()),!!ye?.bake(t,e,n,l)}function Br(t,e,n,l,s){const{position:f,normal:a,pigment:o}=e.attributes,r=f.array,i=a.array,c=i.slice(),u=Xt(t.head.rawControls,l.head.raw),h=Ht(t,l,s);function m(g,w){n.moveEyes(g,f.array,w),o.array.set(n.tint.subarray(0,3*Je)),o.needsUpdate=!0,f.needsUpdate=!0,a.needsUpdate=!0}function d(g){const{head:w,positions:y}=h(u(g));return f.array=y,a.array=c,qe(y,e.index.array,c),c.set(i.subarray(3*Je),3*Je),m(w,g.pupil),w.raw}function p(){f.array=r,a.array=i,m(l.head,0)}return{update:d,restore:p}}function Mt({anchor:t,triangles:e},n,l=!1){const s=n?180:104,f=n?90:36,a=Array.from({length:s*f},()=>[]),o=Math.min(t.length,24049*3),r=new Float32Array(o);function i(u,h,m,d){const p=u[h],g=u[h+1]-1.61,w=u[h+2]-.01;n?(m[d]=s*(.5+Math.atan2(p,w)/(2*Math.PI)),m[d+1]=f*(.5+Math.atan2(g,Math.hypot(p,w))/Math.PI),m[d+2]=-Math.hypot(p,g,w)):(m[d]=s*.5+p*750,m[d+1]=8+g*750,m[d+2]=w)}for(let u=0;u<o;u+=3)i(t,u,r,u);for(let u=0;u<e.length;u+=3){const h=3*e[u],m=3*e[u+1],d=3*e[u+2];if(h>=o||m>=o||d>=o||t[h+1]<1.486||!n&&(t[h+1]<1.595||t[h+1]>1.667||t[h+2]<.041))continue;const p=r[h],g=r[h+1];let w=r[m]-p,y=r[d]-p;n&&(w-=s*Math.round(w/s),y-=s*Math.round(y/s));const x=r[m+1]-g,v=r[d+1]-g,b=w*v-x*y;if(Math.abs(b)<1e-10)continue;const M=Math.floor(p+Math.min(0,w,y)),S=Math.floor(p+Math.max(0,w,y)),A=Math.max(0,Math.floor(g+Math.min(0,x,v))),E=Math.min(f-1,Math.floor(g+Math.max(0,x,v))),k={x:h,y:m,z:d,u:p,v:g,xx:v/b,xy:-y/b,yx:-x/b,yy:w/b};for(let L=A;L<=E;L++)for(let C=M;C<=S;C++)a[L*s+(C+s)%s].push(k)}const c=[0,0,0];return function(h){const m=new Uint16Array(h.length),d=new Float32Array(h.length);for(let p=0;p<h.length;p+=3){i(h,p,c,0);const g=(Math.floor(c[0])+s)%s,w=Math.max(0,Math.min(f-1,Math.floor(c[1])));let y=-1/0;for(const x of a[w*s+g]){let v=c[0]-x.u;n&&(v-=s*Math.round(v/s));const b=c[1]-x.v,M=x.xx*v+x.xy*b,S=x.yx*v+x.yy*b,A=1-M-S,E=Math.min(0,M,S,A),k=A*r[x.x+2]+M*r[x.y+2]+S*r[x.z+2]+E;if(k<=y)continue;y=k,m[p]=x.x/3,m[p+1]=x.y/3,m[p+2]=x.z/3;const L=1/(Math.max(0,A)+Math.max(0,M)+Math.max(0,S));d[p]=Math.max(0,A)*L,d[p+1]=Math.max(0,M)*L,d[p+2]=Math.max(0,S)*L}y===-1/0&&n&&(m[p]=16642,d[p]=1)}return function(g,w){if(!w&&!l){g.set(h);return}const y=w?.anchor??t,x=l?0:w.scale;for(let v=0;v<h.length;v+=3){const b=m[v]*3,M=m[v+1]*3,S=m[v+2]*3,A=d[v],E=d[v+1],k=d[v+2];for(let L=0;L<3;L++){const C=b+L,z=M+L,U=S+L;g[v+L]=x*h[v+L]+A*(y[C]-x*t[C])+E*(y[z]-x*t[z])+k*(y[U]-x*t[U])}}}}}function Oo(t,e){const n=new WeakMap,l=e.getObjectByName("Individual brow hairs"),s=e.getObjectByName("Hair");let f,a;function o(r,i,c,u){const h=r.geometry,m=h.attributes.position;let d=n.get(r);if(!(!d&&!i&&!u?.strength)){if(!d||d.frame!==c)u?(r.visible=u.density>0,d={warp:po(h,u,a??=Mt(t,!1,!0)),frame:c}):d={warp:(f??=Mt(t,!0))(m.array.slice()),frame:c},n.set(r,d);else if(d.head===i)return;d.warp(m.array,i),d.head=i,m.needsUpdate=!0,u?(qe(m.array,h.index.array,h.attributes.normal.array),h.attributes.normal.needsUpdate=!0):h.computeVertexNormals(),h.computeBoundingSphere()}}return function(i,c,u=i){o(l,i,c.key,c),s.traverse(h=>{h.isMesh&&o(h,u)})}}const re=26.18,Xe=t=>[-.37*t,-1.18],N=Q,ke=N/re,at=new Map;function No(t){const e=$(t),n=Float32Array.from({length:65536},()=>e()*2-1);return(l,s,f)=>{const a=l*s,o=Math.floor(a),r=Math.floor(f),i=T(0,1,a-o),c=T(0,1,f-r),u=(o%s+s)%s*317,h=((o+1)%s+s)%s*317,m=r*1571,d=m+1571;return F(F(n[m+u&65535],n[m+h&65535],i),F(n[d+u&65535],n[d+h&65535],i),c)}}const oe=1024,Ge=160;function It(t){const e=No(t),n=new Float32Array(oe*Ge*9);for(let l=0;l<oe;l++){const s=l/oe,f=.285+.089*e(s,22,5)+.064*e(s,52,1)+.03*e(s,127,4),a=e(s,16,15)*.16+e(s,40,3)*.08;for(let o=0;o<Ge;o++){const r=o/(Ge-1),i=s+.004*e(s,17,r*3)+.0018*e(s,53,r*6)+7e-4*e(s,116,r*9),c=r-f,h=T(.09,.76,e(i,66,r*7)+.18*e(i,183,r*19))*(.25+.75*ee(c/.21)),m=ee((c+.028*e(i,90,1))/.057),d=e(i,89,r*4)+.5*e(i,163,r*6),p=e(i,318,r*6)+.56*e(i,478,r*11)+.36*e(i,380,r*25),g=e(i,56,r*5)+.56*e(i,112,r*10)+.31*e(i,224,r*20)+.18*e(i,448,r*40),w=e(s,641,r*88),y=T(.4,.72,r)*Math.pow(.5+.5*Math.cos(54*r+1.8*e(s,12,4)+e(s,60,r*3)),5),x=(o*oe+l)*9;n[x]=.97+a+.24*m,n[x+1]=V(.42-.88*c+.26*e(i,31,r*3)+.14*d),n[x+2]=.44+.28*m,n[x+3]=d,n[x+4]=p,n[x+5]=w,n[x+6]=h,n[x+7]=y,n[x+8]=g}}return n}function qo(t,e,n){const l=$(t),s=new Uint8Array(N*N*4);function f(o,r,i,c,u){const h=(o+e)*ke+N*.5-.5,m=(r+n)*ke+N*.5-.5,d=i*ke+(u?1.22:.47),p=Math.ceil(d*1.85),g=Math.max(0,Math.floor(h)-p),w=Math.min(N-1,Math.ceil(h)+p),y=Math.max(0,Math.floor(m)-p),x=Math.min(N-1,Math.ceil(m)+p);for(let v=y;v<=x;v++)for(let b=g;b<=w;b++){const M=(v*N+b)*4+Number(u),S=((b-h)**2+(v-m)**2)/(d*d);s[M]=Math.max(s[M],Math.round(c*Math.exp(-S)))}}function a(o,r,i,c,u,h,m){const p=l()*ve,g=m?.12:.38,w=m?65:174;let y=0,x=.48+l(),v=i;for(let b=0;b<u;b+=.032){const M=Math.sqrt(o*o+r*r);if(M<6.21||M>14.5)break;const S=1-b/u,A=(.46+.54*S)*T(0,.24,S),E=c*A,k=w*A*Math.min(1,c/.025);if(f(o,r,E,k,m),!m&&M<6.75&&S>.1){const L=l()<.5?-1:1;for(let C=0;C<33;C++)v+=L*.085,o+=Math.cos(v)*.021,r+=Math.sin(v)*.021,f(o,r,E*.78,k*(1-C/33),!1);break}y=.86*y+(l()-.5)*g*.16,v+=y+.075*(i-v)+g*.043*Math.sin(7*b+p),o+=.032*Math.cos(v),r+=.032*Math.sin(v),h&&b>x&&S>.19&&(a(o,r,v+(l()<.5?-1:1)*(.29+.72*l()),c*.62,(u-b)*(.46+.6*l()),h-1,m),x=b+.75+1.75*l())}}for(const o of[!0,!1]){const r=o?21:48;for(let i=0;i<r;i++){const c=ve*(i+l())/r,u=11.75+l()*1.75,h=o?.059+.031*l():.019+.024*l();a(u*Math.cos(c),u*Math.sin(c),c+Math.PI+(l()-.5)*.61,h,4+l()*5,o?1:2,o)}}return s}function jo(t){if(at.has(t))return at.get(t);const e=t<0?7891:80997,[n,l]=Xe(t),s=[],f=[],a=It(e),o=qo(e,n,l),r=$(e);for(let c=0,u=0;c<N;c++)for(let h=0;h<N;h++,u+=4){const m=(h+.5)/ke-re/2,d=(c+.5)/ke-re/2,p=Math.sqrt((m-n)**2+(d-l)**2),g=T(6.4,13,p),w=o[u],y=o[u+1],x=r()*5;o[u]=205-31*g+x,o[u+1]=200-49*g+x,o[u+2]=199-44*g+x,(w||y)&&f.push(u,w,y,Math.round(p*100)),o[u+3]=128,p<8.3&&s.push(u,p,Math.floor((Math.atan2(d-l,m-n)/ve+1)%1*oe))}const i={base:o,atlas:a,seed:e,vessels:new Uint32Array(f),samples:new Float32Array(s)};return at.set(t,i),i}const le=t=>Math.round(Math.min(255,Math.max(0,t)));function Wo(t){const{base:e,atlas:n,seed:l,vessels:s,samples:f}=jo(t);let a=n,o=0;const r=e.slice(),i=new it(r,N,N);i.name="Iris stroma and sclera",i.colorSpace=ao,i.generateMipmaps=!0,i.magFilter=lt,i.minFilter=ct,i.anisotropy=4;let c,u,h;function m(d){if(ht(d)){const I=d.creatorEyes[t===1?"EyeLeft":"EyeRight"],D=JSON.stringify(I);if(D===c)return u;if(h||(h=new it(new Uint8Array(N*N*4),N,N),h.name="Iris normal and fibre orientation",h.generateMipmaps=!0,h.magFilter=lt,h.minFilter=ct),Go(I,Xe(t),r,h.image.data))return i.needsUpdate=!0,h.needsUpdate=!0,c=D,u=6.04*I.Cornea.Size/.165}const{eyeColor:p=se.eyeColor,eyeIris:g=se.eyeIris,eyePupil:w=se.eyePupil,eyeRing:y=se.eyeRing,eyeVeins:x=se.eyeVeins,eyeVesselReach:v=se.eyeVesselReach,eyeFibres:b=50,eyeFractal:M=50,eyeCrypts:S=50,eyeFurrows:A=50,eyeRelief:E=50,eyeRotation:k=0,eyeSeed:L=0,eyeInnerColor:C="#c5843e",eyeInnerMix:z=0}=d,U=[p,g,w,y,x,v,b,M,S,A,E,k,L,C,z].join("|");if(U===c)return u;c=U,o!==L&&(o=L,a=L?It(l+L*7919):n);const q=Math.round(oe*k/360),B=new O(C).getHex(),ae=new O(p).getHex(),xe=ae>>16,Y=ae>>8&255,ne=ae&255;u=6.04*(.774+.452*V(g*.01));const j=.245+.43*V(w*.01),we=V(y*.01),$e=V(x*.01);r.set(e);const ie=10.5-5.35*V(v*.01);for(let I=0;I<s.length;I+=4){const D=s[I],X=s[I+3]*.01,Z=$e*T(ie-1,ie+1.65,X),K=s[I+1]*Z,P=s[I+2]*Z;r[D]=le(e[D]-.12*K-.43*P),r[D+1]=le(e[D+1]-.9*K-.94*P),r[D+2]=le(e[D+2]-.66*K-.52*P)}for(let I=0;I<f.length;I+=3){const D=f[I],X=f[I+1]/u;if(X>1.09)continue;const Z=V((X-j)/(1-j)),K=Z*(Ge-1),P=((f[I+2]+q)%oe+Math.floor(K)*oe)*9,R=Z<1?P+oe*9:P,_=K-Math.floor(K),J=F(a[P+1],a[R+1],_),Fe=F(a[P+3],a[R+3],_)*b*.02,Ye=F(a[P+8],a[R+8],_)*Math.max(0,M*.02-1),Me=F(a[P+4],a[R+4],_)*M*.02+Ye,me=F(a[P+5],a[R+5],_)*M*.02,dt=F(a[P+6],a[R+6],_)*S*.02,qt=F(a[P+7],a[R+7],_)*A*.02,jt=Math.max(.23,F(a[P],a[R],_)+.19*Fe+.155*Me+.07*me-.46*dt-.17*qt),Wt=V(F(a[P+2],a[R+2],_)+.32*Me+.21*Fe-.5*dt),Ze=z*.01*T(.65,.06,Z-.32*J),Re=T(j-.012,j+.022,X),ze=1-T(.966,1.072,X),Ue=T(.94-.24*we,.987,X)*(.29+.55*we),Ke=jt*(1-.38*ee(Z/.086))*(1-Ue);r[D]=le(F(r[D],F(12,Ke*(F(xe,B>>16,Ze)*.89+9+J*26)+Ue*21,Re),ze)),r[D+1]=le(F(r[D+1],F(9,Ke*(F(Y,B>>8&255,Ze)*.88+11+J*9)+Ue*24,Re),ze)),r[D+2]=le(F(r[D+2],F(13,Ke*(F(ne,B&255,Ze)*.85+17-J*ne*.28)+Ue*28,Re),ze)),r[D+3]=le(128+245*E*.02*(Wt-.5)*Re*ze)}return i.needsUpdate=!0,u}return{map:i,update:m,get normal(){return h}}}const Bt=[[[938,13803,961,13766,962,14673,959,13762,958,15104,917,13691,916,13801,982,14730,843,13585,842,13581,841],[938,882,13635,881,13640,883,15095,865,13614,864,14737,862,13608,858,13607,828,13564,829,14726,824,13555]],[[4009,...Rt],[4009,...zt]]],Ho=[[938,924,19215,13702,18762,902,13673,901,13670,900,14739,871,18735,13623,18733,13562,830,14741,13557,18712],[4009,3995,22228,7722,21775,3973,7692,3972,7689,3971,8760,3942,21748,7642,21746,7586,3901,8762,7577,21725]];function ut(t,e,n,l){let s=1;for(;s<e.length-1&&Math.abs(t[3*e[s]])<n;)s++;const f=3*e[s-1],a=3*e[s],o=Math.abs(t[f]),r=V((n-o)/Math.max(1e-5,Math.abs(t[a])-o));return l&&l.set(F(t[f],t[a],r),F(t[f+1],t[a+1],r),F(t[f+2],t[a+2],r)),1e3*F(t[f+1],t[a+1],r)-1600}function Xo(t,e,n){const l=Bt[n.x<0?0:1][e?0:1];ut(t,l,Math.abs(n.x),n),n.y+=e?8e-5:-9e-5,n.z-=e?26e-6:95e-6}function $o(t){const e=[];for(const r of[0,1])for(const i of[-1,1]){let c=0;for(let u=3;u<t.length;u+=3)i*t[u+r]>i*t[c+r]&&(c=u);e.push(c)}const n=new H,l=n.clone(),s=n.clone(),f=n.clone();function a(r,i){return l.fromArray(r,e[1]).sub(n.fromArray(r,e[0])).normalize(),s.fromArray(r,e[3]).sub(n.fromArray(r,e[2])),f.crossVectors(l,s).normalize(),s.crossVectors(f,l),i.set(l.x,s.x,f.x,l.y,s.y,f.y,l.z,s.z,f.z)}const o=a(t,new Ft).transpose();return(r,i)=>a(r,i).multiply(o)}function Yo(t,e,n){const l=Wo(e),s=new ft({map:l.map,roughness:.23});s.name="Cornea and iris";const f=Bt[e<0?0:1][0],a=Ho[e<0?0:1],o=e<0?"eyeRight":"eyeLeft",r=e===1?"EyeLeft":"EyeRight",i={...Qt("EyeShell","LacrimalFluid",r),eyeAxis:{value:new Ft},eyeOffset:{value:n.clone()},eyeCentre:{value:new Oe(...Xe(e))},eyeLids:{value:new Float32Array(66)},eyeSpan:{value:new Oe},creatorEye:{value:0},irisNormalField:{value:l.map},eyeRadius:{value:6},eyeWet:{value:1},eyeDepth:{value:1},eyePulse:{value:0}};i.tintGlobe=i["tint"+r],i.finishGlobe=i["finish"+r],s.onBeforeCompile=m=>{Object.assign(m.uniforms,i),m.vertexShader=Zo+m.vertexShader.replace("#include <begin_vertex>",Ko),m.fragmentShader=Jo+m.fragmentShader.replace("#include <map_fragment>",Qo).replace("#include <normal_fragment_maps>",er).replace("#include <opaque_fragment>",tr)},s.customProgramCacheKey=()=>"forma-eye-2",s.addEventListener("dispose",()=>l.normal?.dispose());let c,u;function h(m,d,p=0){m=fo(m,e===1?"left":"right");for(const v of[r,"EyeShell","LacrimalFluid"])eo(i,v,m);i.eyePulse.value=p,i.eyeRadius.value=l.update(m),i.creatorEye.value=+(ht(m)&&!!l.normal),i.irisNormalField.value=l.normal||l.map,i.eyeWet.value=V((m.eyeWetness??se.eyeWetness)*.01),i.eyeDepth.value=V((m.eyeIrisDepth??se.eyeIrisDepth)*.01);const g=d?.anchor??t.anchor;if(g===c)return;c=g,d?(u??=$o(d.layout[o+"Base"]),u(d[o],i.eyeAxis.value),i.eyeOffset.value.set(0,0,0)):(i.eyeAxis.value.identity(),i.eyeOffset.value.copy(n));const w=Math.abs(g[f[0]*3]),y=Math.abs(g[a.at(-1)*3]);i.eyeSpan.value.set(w*1e3,Math.max(1,(y-w)*1e3));const x=i.eyeLids.value;for(let v=0;v<=32;v++){const b=F(w,y,v/32);x[2*v]=ut(g,f,b)-.31,x[2*v+1]=ut(g,a,b)-.07}}return{material:s,update:h}}const Vt=`
varying vec2 vLidPoint;
varying mat3 vEyeFrame;
`,Zo=Vt+`
uniform mat3 eyeAxis;
uniform vec3 eyeOffset;
`,Ko=`
#include <begin_vertex>
vLidPoint=(position.xy+eyeOffset.xy-vec2(0.,1.6))*1000.;
vEyeFrame=mat3(normalize(normalMatrix*eyeAxis[0]),normalize(normalMatrix*eyeAxis[1]),normalize(normalMatrix*eyeAxis[2]));
`,Jo=Vt+`
uniform vec4 tintGlobe,finishGlobe,tintEyeShell,tintLacrimalFluid;
uniform vec2 eyeCentre,eyeSpan,eyeLids[33];
uniform float eyeRadius,eyeWet,eyeDepth,eyePulse,creatorEye;
uniform sampler2D irisNormalField;
float gaussian(float x){return exp(-x*x);}
`,Qo=`
vec2 q=(vMapUv-.5)*${re}-eyeCentre;
float r=length(q)/eyeRadius;
float corneal=1.-smoothstep(.78,1.12,r);
vec3 V=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
vec3 localView=V*vEyeFrame;
vec2 dome=q/(eyeRadius*1.39);
vec3 cap=normalize(vec3(dome,sqrt(max(.01,1.-dot(dome,dome)))));
// One effective refracting interface. Subtract the frontal ray so that the
// editor's size controls describe apparent radii in the reference view.
float irisIOR=mix(1.336,1.41,creatorEye);
vec3 ray=refract(-localView,cap,1./irisIOR);
vec3 axial=refract(vec3(0.,0.,-1.),cap,1./irisIOR);
float chamber=(1.05+3.1*eyeDepth)*max(0.,1.-r*r);
vec2 travel=(ray.xy/max(.32,-ray.z)-axial.xy/max(.32,-axial.z))*chamber;
// Keep the outer iris and the vessels fixed. The pulse changes the
// pupil opening without repainting or reuploading the fibre atlas.
vec2 inner=q+travel;
vec2 pulse=inner*eyePulse*(1.-smoothstep(.33,.94,length(inner)/eyeRadius));
vec2 through=vMapUv+(travel-pulse)/${re};
vec4 stroma=texture2D(map,through);
vec2 layer=travel*.105/${re};
vec4 fibre=texture2D(map,through-layer);
vec3 tissue=mix(stroma.rgb,fibre.rgb,.33*fibre.a);
float structure=stroma.a-.5;
tissue*=1.+mix(.39,.08,creatorEye)*structure;
diffuseColor.rgb*=mix(tissue,vec3(dot(tissue,vec3(.28,.59,.13))),.14*corneal);
if(tintGlobe.a>0.&&tintGlobe.x>=0.){
  vec3 color=tintGlobe.rgb*mix(vec3(1.),diffuseColor.rgb,finishGlobe.w);
  diffuseColor.rgb=mix(diffuseColor.rgb,color,tintGlobe.a);
}
float across=clamp((abs(vLidPoint.x)-eyeSpan.x)/eyeSpan.y,.0,.99999);
float slot=across*32.;
int indexLid=int(slot);
vec2 lid=mix(eyeLids[indexLid],eyeLids[indexLid+1],fract(slot));
float above=lid.x-vLidPoint.y;
float below=vLidPoint.y-lid.y;
float openEye=smoothstep(.12,2.8,lid.x-lid.y);
float corners=smoothstep(.02,.31,across)*(1.-smoothstep(.76,1.,across));
float contact=(.16+.84*smoothstep(-.6,4.8,above))*(.33+.67*smoothstep(-.13,1.87,below));
contact*=mix(.47,1.,corners);
diffuseColor.rgb*=contact*mix(vec3(1.23,.77,.74),vec3(1.),corners);
if(tintEyeShell.a>0.&&tintEyeShell.x>=0.)
  diffuseColor.rgb=mix(diffuseColor.rgb,tintEyeShell.rgb,(1.-contact)*tintEyeShell.a);
`,er=`
// Diffuse light reaches a recessed, slightly concave iris. The surface
// reflection uses the convex optical normal instead of this normal.
vec3 wetN=normalize(mix(normal,vEyeFrame*cap,corneal));
vec2 tangent=creatorEye>.5?(texture2D(irisNormalField,through).xy*2.-1.):vec2(0.);
vec3 irisN=normalize(vEyeFrame*vec3(-q*.049+tangent,1.));
normal=normalize(mix(normal,irisN,corneal));
`,tr=`
vec3 R=reflect(-V,wetN);
float fresnel=.022+.978*pow(1.-saturate(dot(wetN,V)),5.);
vec3 up=viewMatrix[1].xyz;
vec3 shine=vec3(0.);
vec3 film=vec3(0.);
vec3 focused=vec3(0.);
vec2 irisPoint=(q+travel)/eyeRadius;
float lower=below-.25-.035*sin(41.*across);
float aa=max(.04,.55*fwidth(below));
float meniscus=gaussian(lower/(.065+aa))*.11/(.065+aa)
  +.14*gaussian((lower-.12)/(.24+aa));
float visibility=smoothstep(-.27,.66,above)*smoothstep(-.19,.67,below)*openEye;
float glintAA=clamp(.45*length(fwidth(R)),.008,.23);
#if NUM_DIR_LIGHTS > 0
  for(int i=0;i<NUM_DIR_LIGHTS;i++){
    vec3 L=directionalLights[i].direction;
    vec3 power=directionalLights[i].color;
    vec3 right=normalize(cross(up,L)+vec3(.00001));
    vec2 panel=vec2(dot(R,right),dot(R,cross(L,right)));
    float facing=smoothstep(.5,.95,dot(R,L));
    // A broad diffuser and its narrower side strip, in the light's
    // own frame. Both follow rotation, exposure and the active mood.
    panel.y+=.061;
    vec2 edge=abs(panel)-vec2(.092,.053);
    float distanceToLight=length(max(edge,0.))-.051;
    float box=1.-smoothstep(-glintAA,glintAA+.011,distanceToLight);
    box*=.68+.32*smoothstep(-.08,.08,panel.y);
    box*=1.-.45*gaussian((panel.x-.066)/(.007+.28*glintAA));
    float strip=gaussian((panel.x+.201)/(.016+glintAA))*gaussian(panel.y/.088);
    float skirt=exp(-11.*dot(panel,panel));
    shine+=power*facing*(box*25.+strip*9.+skirt*1.92);
    // Concentrate incident light in a soft crescent opposite the lamp.
    vec3 source=L*vEyeFrame;
    float arc=smoothstep(.08,.48,-dot(irisPoint,source.xy));
    focused+=power*arc*max(0.,source.z)*gaussian((length(irisPoint)-.68)/.21);
    float align=dot(L,up);
    float sparkle=gaussian((dot(R-L,right))/.28);
    film+=power*max(0.,align)*(.044+.33*sparkle);
  }
#endif
float sky=smoothstep(-.18,.55,dot(up,R));
vec3 reflected=shine+vec3(.68,.97,1.38)*sky*(.31+.69*corneal);
float gloss=mix(.09,1.55,eyeWet);
if(tintGlobe.a>0.&&finishGlobe.x>=0.)gloss=mix(gloss,1.55*(1.-finishGlobe.x),tintGlobe.a);
if(tintLacrimalFluid.a>0.&&tintLacrimalFluid.x>=0.)
  film=mix(film,tintLacrimalFluid.rgb*(film+.3),tintLacrimalFluid.a);
outgoingLight=totalDiffuse*mix(1.,.78,corneal)+totalEmissiveRadiance;
outgoingLight+=diffuseColor.rgb*focused*corneal*.34;
outgoingLight+=gloss*visibility*mix(.18,1.,corneal)*min(.22,fresnel)*reflected;
outgoingLight+=gloss*openEye*meniscus*film*corners*(.68+.19*sin(127.*across)+.13*cos(69.*across));
#include <opaque_fragment>
`,st=re/2;function or(t,e,n){const[l,s]=Xe(n),f=32*n,a=9.83,o=94.8,r=new so(st*.001,72,46),{position:i,uv:c,normal:u}=r.attributes,h=new H;for(let w=0;w<i.count;w++){const y=i.getX(w)*1e3,x=i.getY(w)*1e3;if(i.getZ(w)>0){const v=i.getZ(w)*1e3,b=Lt(0,1-(vt(y-l)+vt(x-s))/42),M=4*.765*b/42;h.set(y/v+(y-l)*M,x/v+(x-s)*M,1).normalize(),u.setXYZ(w,h.x,h.y,h.z),i.setZ(w,i.getZ(w)+.001*.765*b*b)}c.setXY(w,.5+y/(2*st),.5+x/(2*st))}const m=new H(f*.001,1.6+a*.001,o*.001),{material:d,update:p}=Yo(t,n,m),g=new Te(r,d);return g.name=n<0?"Right eye":"Left eye",g.position.copy(m),e.add(g),p}function St(t,e,n,l){const s=$(n<0?22713:73622),f=new H;for(const a of[!0,!1]){const o=Zt(t.anchor,a?Rt:zt),r=a?108:68;for(let i=0;i<r;i++){const c=(i+s()*.9)/r;o.getPointAt(c,f);const u=T(0,.25,c)*(1-.53*T(.823,1,c)),h=(.27+u*.73)*(.53+.42*s())*(1-l*.237),m=(c-.25)*(a?6.83:3.57)*(1-l*.281)+(s()-.5)*1.33,d=a?(.57+1.45*c)*h:-(.53+1.25*s())*h,p=(a?5.1:2.37)*h,g=(a?.136:.071)*(.49+.56*s())*(.68+.48*u),w=(a?.152:.66)*(.72+.59*s());for(let y=0;y<=6;y++){const x=y/6,v=g*(1-x*x*.99),b=f.x+m*x*.82,M=f.y+(a?0:.09)+d*x+(a?1.17:-.31)*h*x*x-(a?.32:-.042)*gt(x*yt),S=f.z-(a?.19:.094)+p*(.62*x+.38*gt(yt*.5*x));for(const A of[-1,1])e.vertex((b+A*v)*n,M-A*v*(c-.25),S-A*v*.31,.5+A*.5,x,w);y&&e.connect(e.size-4,2,n<0)}}}}function rr(t,e){const n=new Se;n.name="Eyes",e.add(n);const l=new Se;l.name="Brows and lashes",e.add(l);const s=new pt,f=new pt,a=[];for(const p of[-1,1])a.push(or(t,n,p)),St(t,s,p,0),St(t,f,p,1);const o=new ft({color:3087126,roughness:.77,vertexColors:!0,side:He});o.name="Lashes",o.transparent=!0,o.depthWrite=!1,o.opacity=.83,o.onBeforeCompile=p=>{p.vertexShader=`varying vec2 vStrand;
`+p.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
vStrand=uv;`),p.fragmentShader=`varying vec2 vStrand;
`+p.fragmentShader.replace("#include <opaque_fragment>",`
      diffuseColor.a*=1.-.59*smoothstep(.52,1.,vStrand.y);
      diffuseColor.a*=1.-.46*smoothstep(.26,.5,abs(vStrand.x-.5));
      #include <opaque_fragment>`)};const r=go(l),i=s.mesh("Lashes",o);l.add(i);const c=i.geometry.attributes.position;function u(p){for(let g=0;g<s.p.length;g++)c.array[g]=F(s.p[g],f.p[g],p);c.needsUpdate=!0,i.geometry.computeVertexNormals(),i.geometry.computeBoundingSphere()}const h=new ft({color:new O(.48,.477,.485),roughness:.72});h.name="Sculpt";const m=n.children.map(p=>p.material);let d;return{update(p,g,w,y=0){const{mode:x,hairColor:v,browColor:b}=g;for(const A of a)A(g,w,y);l.visible=x==="studio",n.children.forEach((A,E)=>{A.material=x==="studio"?m[E]:h}),d!==p&&(u(p),d=p);const M=.21*v.r+.72*v.g+.07*v.b;r.color.set(b??v);const S=.21*r.color.r+.72*r.color.g+.07*r.color.b;r.color.multiplyScalar(1.82/(1+3.37*S)),o.color.copy(v).multiplyScalar(5.14/(1+21*M));for(const A of[r,o])for(const E of["r","g","b"])A.color[E]=Yt(1,Lt(.008,A.color[E]))},materials:[h,...m]}}function ar(){const t=[],e=Array.from({length:28},()=>new no),n=new H,l=new Float32Array(28);function s(o,r){const{crowns:i,positions:c,tissue:u}=r;if(!o.hasAttribute("crownId")){const m=new Int8Array(o.attributes.position.count).fill(-1);i.forEach(({start:d,end:p},g)=>m.fill(g,d,p)),o.setAttribute("crownId",new G(m,1))}const h=new io;for(const[m,{start:d,end:p}]of i.entries()){h.makeEmpty();for(let w=d;w<p;w++){const y=u[w*4+1];y>.15&&y<.55&&h.expandByPoint(n.fromArray(c,3*w))}const g=t[m]??=new H;h.getCenter(g),h.getSize(n),l[m]=.47*Math.max(n.x,n.z)}}function f(o){const r=Math.cbrt(Math.abs(o[0].determinant())),i=Math.cbrt(Math.abs(o[1].determinant()));for(let c=0;c<t.length;c++){n.copy(t[c]).applyMatrix4(o[c<14?0:1]);const u=l[c]*(c<14?r:i);e[c].set(n.x,n.y,n.z,u)}}function a(o){o.uniforms.crowns={value:e},o.vertexShader=`
      attribute float crownId;
      uniform vec4 crowns[28];
      varying float blocked;
      float solidAngle(int i,vec3 n){
        vec4 ball=crowns[i];
        vec3 d=ball.xyz-position;
        float d2=max(dot(d,d),1e-10);
        float coverage=min(1.,ball.w*ball.w/d2);
        float exposure=clamp(.297+.703*dot(d,n)*inversesqrt(d2),0.,1.);
        return exposure*coverage*coverage;
      }
    `+o.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      blocked=0.;
      if(crownId>=0.){
        int i=int(crownId);
        int start=i<14?0:14;
        int opposite=14-start;
        int index=i-start;
        vec3 n=normal*inversesqrt(max(dot(normal,normal),1e-12));
        if(index>0)blocked+=solidAngle(i-1,n);
        if(index<13)blocked+=solidAngle(i+1,n);
        for(int j=-2;j<=2;j++){
          int k=index+j;
          if(k>=0&&k<14)blocked+=solidAngle(opposite+k,n);
        }
        blocked=1.-exp(-2.8*blocked);
      }
    `)}return{fit:s,pose:f,compile:a}}function sr(t,e,n,l){const s=new O(l?.color??16777215),f=new O().fromArray(n.TeethColor),a=new O().fromArray(n.GumColor),o=new O().fromArray(n.PlaqueColor),r=new O,i=new O,c=n.Whiteness??0,u=n.GumTone??0;a.multiply(new O().lerp(u<0?new O(1.1,.45,.42):new O(1.2,1.82,2),Math.abs(u))),f.multiply(new O().lerp(new O(.693,.594,.434),Math.max(0,-c)));const h=l?.strength??0,m=n.PlaqueAmount??0,d=Math.pow(m,.27);for(const{start:p,gums:g,end:w}of t.arches)for(let y=p;y<w;y++){if(r.fromArray(t.colors,y*3),t.tissue[4*y]===3){e.setXYZ(y,r.r,r.g,r.b);continue}if(y>=g)r.multiply(a);else{const x=r.r;if(c>0&&r.lerp(i.setRGB(x,x,x),c*.877).multiplyScalar(1+c*.47),r.multiplyScalar(.863),r.multiply(f),m>0){const v=t.tissue[y*4+3],b=t.tissue[y*4+1],M=Math.abs(t.tissue[y*4+2]),S=.2*(1-te.smoothstep(v,.15,1.35))+.79*te.smoothstep(b,.076,.856)+.12*te.smoothstep(M,.48,.98),A=d*te.smoothstep(S,.48*(1-m),.85+.11*m);r.r*=1+A*(o.r-1),r.g*=1+A*(o.g-1),r.b*=1+A*(o.b-1)}}l?.color&&r.lerp(s,h),e.setXYZ(y,r.r,r.g,r.b)}e.needsUpdate=!0}function nr({toothUV:t,teeth:e}){const n=[],l=[],s=new Map;for(let f=0;f<e.length;f+=3){const a=e.subarray(f,f+3);if(!a.some(o=>t[o*2+1]>=.6))for(const o of a)s.has(o)||(s.set(o,n.length),n.push(o)),l.push(s.get(o))}return{ids:n,index:l}}function ir(){const t=new We({name:"Enamel and gums",vertexColors:!0,side:He,roughness:.28,ior:1.48}),e=new H,n=new Oe,l=ar(),s={value:0};t.onBeforeCompile=a=>{a.uniforms.lipCentre={value:e},a.uniforms.toothWear=s,a.uniforms.opening={value:n},a.vertexShader=`attribute vec4 tissue; attribute vec3 restPoint; varying vec4 bio; varying vec3 coord; uniform vec3 lipCentre; varying vec3 localMouth;
`+a.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
localMouth=position-lipCentre; bio=tissue; coord=restPoint;`),l.compile(a),a.fragmentShader=`
      varying float blocked;
      varying vec4 bio;
      varying vec3 coord;
      float grain(vec3 p){
        p=fract(p*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yxz+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float cloud(vec3 p){
        vec3 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec3 k=vec3(0.,1.,0.);
        return mix(mix(mix(grain(i),grain(i+k.yxx),f.x),mix(grain(i+k),grain(i+k.yyx),f.x),f.y),
                   mix(mix(grain(i+k.xxy),grain(i+k.yxy),f.x),mix(grain(i+k.xyy),grain(i+1.),f.x),f.y),f.z)-.5;
      }
      uniform mat4 modelViewMatrix;
      uniform vec2 opening;
      uniform float toothWear;
      varying vec3 localMouth;
      float oralLight(vec3 dir){
        vec3 l=normalize((vec4(dir,0.)*modelViewMatrix).xyz);
        float travel=max(0.,-localMouth.z)/max(.0001,l.z);
        vec2 hit=localMouth.xy+travel*l.xy;
        return (1.-smoothstep(.55,1.45,length(hit/opening)))*smoothstep(.03,.4,l.z);
      }
    `+a.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float hard=1.-step(.5,bio.x);
        float tongue=step(1.5,bio.x)*(1.-smoothstep(2.,3.,bio.x));
        float wet=1.-hard;
        float striae=cloud(coord*vec3(4.2,1.16,3.3));
        float mottling=cloud(coord*1.55);
        float pits=cloud(coord*5.9);
        float film=cloud(coord*11.);
        float fleck=cloud(coord*vec3(.73,1.5,.75));
        float marble=cloud(coord*vec3(.58,.41,.57));

        float tissueMask=step(.5,bio.x)*(1.-step(1.5,bio.x));
        float junction=1.-smoothstep(.075,1.07,bio.w);
        float fluid=tissueMask*junction;
        float collar=hard*(1.-smoothstep(.025,1.31,bio.w));
        float edge=smoothstep(.46,.93,abs(bio.z));
        // Scratches disperse the concentrated highlight on a worn edge.
        float abraded=toothWear*hard*(1.-smoothstep(.12,.86,bio.y));
        vec3 body=diffuseColor.rgb;
        if(hard>.5){
          // Dentin is visible through the warmer cervical third. The edge has
          // a cooler transparent band with a thin line of reflected light.
          float lobes=cos(8.7*bio.z+coord.x*.14+.31*fleck);
          float core=smoothstep(-.017,.213,bio.y+.014*lobes+.021*fleck)*(1.-.32*edge);
          float depth=clamp(.43+.55*core-.11*edge+.066*striae+.085*fleck,0.,1.);
          vec3 ivory=body*vec3(1.045,1.003,.969);
          ivory*=1.+vec3(.018,.03,.052)*marble;
          vec3 glaze=body*vec3(.834,.912,.987);
          vec3 layered=mix(glaze,ivory,depth);
          float band=sin(22.*bio.y+2.*bio.z*bio.z+1.4*fleck+coord.x*.32);
          float pigment=1.+.024*striae+.045*mottling+.063*fleck+.092*pits+.067*film+.011*band+.049*marble;
          float halo=exp(-pow(abs(bio.y-.029)*33.,2.));
          diffuseColor.rgb=layered*pigment*(1.+halo*.035);
          // Warm bounce at the neck follows the local gingival margin.
          diffuseColor.rgb*=mix(vec3(1.),vec3(1.016,.921,.78),collar);
          // A thin meniscus softens the junction between enamel and gum.
          float margin=max(0.,bio.w+.08*fleck+.034*pits);
          float bridge=1.-smoothstep(.04,.757,margin);
          diffuseColor.rgb=mix(diffuseColor.rgb,body*vec3(.71,.35,.29),.608*bridge);
        }else{
          diffuseColor.rgb*=vec3(1.)+vec3(.12,.16,.21)*mottling+.23*pits+.33*film+.082*fleck;
          if(bio.x<1.5){
            float root=1.-bio.z;
            float fibres=cloud(coord*vec3(2.7,.76,1.94));
            diffuseColor.rgb*=1.+.119*fibres+.136*fleck+.102*root+.19*marble;
            // Thin wet tissue at a tooth reflects warm light back into the enamel.
            diffuseColor.rgb*=mix(vec3(1.),vec3(1.14,1.28,1.22),fluid);
            diffuseColor.rgb+=vec3(.022,.013,.009)*fluid*fluid;
          }
          float groove=exp(-pow(abs(coord.x+.35*fleck)*.98,2.));
          diffuseColor.rgb*=1.-.20*groove*tongue;
          diffuseColor.rgb*=mix(vec3(1.),vec3(1.103,1.022,.917)*(1.+.098*film+.27*pits+.136*fleck),tongue);
          diffuseColor.rgb+=vec3(.006,.003,.002)*(1.-tongue)*(1.-step(1.5,bio.x))*smoothstep(.4,.84,-bio.y);
        }
        float recess=1.-smoothstep(.003,.034,-localMouth.z);
        float aperture=length(localMouth.xy/(opening*vec2(1.11,1.65)));
        float tongueEdge=smoothstep(6.,21.,abs(coord.x));
        diffuseColor.rgb*=1.-.34*tongueEdge*tongue;
        float depthLight=1.-smoothstep(.012,.044,-localMouth.z);
        float falloff=mix(.79,1.,depthLight)*(1.-.36*smoothstep(.53,1.13,aperture));
        float cheek=smoothstep(14.,28.,abs(coord.x));
        float behind=1.-smoothstep(-7.,11.,coord.z);
        float flankShadow=cheek*(.082+.121*behind);
        falloff*=1.-flankShadow*(hard+.48*tissueMask);
        // Indirect illumination is warmer near the gum.
        diffuseColor.rgb*=vec3(1.)-vec3(.623,.68,.693)*blocked;
        float nearGum=(.32+.68*cheek)*(collar+fluid);
        falloff*=1.-.086*nearGum;
        float incisal=1.-smoothstep(.08,.47,bio.y);
        float cervical=smoothstep(.52,.95,bio.y)*hard;
        falloff*=1.-.107*cervical;
        falloff*=1.-.036*hard*cheek;
        float openSky=smoothstep(.011,.025,opening.y);
        float cusp=incisal*hard*(1.-smoothstep(1.,18.,coord.z));
        falloff*=1.+cusp*openSky*.81;
        float lowerArch=1.-smoothstep(-1.,.5,coord.y);
        falloff*=1.-.16*cheek*(1.-lowerArch)*hard+.072*lowerArch*cheek*hard;
        falloff*=mix(1.,.94+.093*recess,hard);
        // Gently limit the contrast across a curved tooth at small apertures.
        diffuseColor.rgb*=mix(falloff,1.,.38*tongue);
        float sideWall=smoothstep(.008,.032,abs(localMouth.x));
        // Lateral crowns receive soft secondary light from the tissues.
        // The same pigments continue to tint that indirect component.
        float sideLight=smoothstep(9.,22.,abs(coord.x));
        float molar=sideLight*(1.-smoothstep(-5.,8.,coord.z));
        float thin=incisal*hard*(1.-.78*abraded);
        float softEdge=smoothstep(.51,.99,abs(bio.z))*hard;
        diffuseColor.rgb*=1.-(.054+.138*cheek)*softEdge;
        float throat=smoothstep(2.,3.,bio.x);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.33,1.6,1.74),sideWall*throat);
      `).replace("#include <roughnessmap_fragment>",`
        float roughnessFactor=clamp(roughness+.172*abraded+.025*hard*lowerArch+mix(-.033,-.031,wet)+.056*film+.059*pits+.024*striae+.029*fluid,.13,.55);
      `).replace("#include <normal_fragment_maps>",`
        // Physical surface gradient, anchored in the rest pose.
        float height=mix(.0059*striae+.004*mottling+.0022*pits,
          (.022+.008*tongue)*pits+.011*film+.011*mottling,wet);
        float meniscus=1.-smoothstep(.01,.32,bio.w);
        height+=.031*meniscus*(tissueMask+hard);
        vec3 u=dFdx(-vViewPosition)*1000.,v=dFdy(-vViewPosition)*1000.;
        vec3 a=cross(v,normal),b=cross(normal,u);
        float det=dot(u,a);
        vec3 slope=(dFdx(height)*a+dFdy(height)*b)*sign(det)/max(.0001,abs(det));
        normal=normalize(normal-slope);
      `).replace("#include <lights_physical_fragment>",`#include <lights_physical_fragment>
        float shine=(1.-smoothstep(2.,2.5,bio.x))*mix(.817,1.79,wet)*mix(.48,1.,recess);
        float lower=1.-smoothstep(-1.,.2,coord.y);
        shine*=(1.-.65*collar-.52*fluid)*(1.-.60*lower*hard-.75*tongue-.705*lower*tissueMask);
        shine*=1.-.63*blocked;
        shine*=1.-.785*abraded;
        material.specularColor*=shine;
        material.specularF90*=shine;
      `).replace("#include <lights_fragment_begin>",`
        vec3 soft=vec3(0.);
        vec3 filmLight=vec3(0.);
        vec3 up=normalize(mat3(modelViewMatrix)*vec3(0.,1.,0.));
        vec3 archDir=normalize(mat3(modelViewMatrix)*vec3(coord.x,2.,max(4.,coord.z)));
        `+bo.lights_fragment_begin.replaceAll("RE_Direct( directLight,",`
          // Use the illuminated colour after the renderer has applied
          // attenuation and shadowing. This also lets spotlights reach teeth.
          {
            vec3 dir=directLight.direction;
            float gate=oralLight(dir);
            vec3 incoming=directLight.color*gate;
            float wrap=saturate((dot(normal,dir)+.51)/1.51);
            float scatter=.74*wrap+.26*saturate(dot(archDir,dir));
            soft+=incoming*scatter;
            vec3 reflected=reflect(-geometryViewDir,normal);
            vec3 across=normalize(cross(up,dir)+vec3(.0001));
            vec2 delta=vec2(dot(across,reflected),dot(cross(dir,across),reflected));
            vec2 pen=delta/vec2(.11,.196);
            float disk=exp(-dot(pen,pen))*smoothstep(.6,.94,dot(dir,reflected));
            filmLight+=incoming*disk;
            directLight.color=incoming;
          }
          RE_Direct( directLight,`)).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        reflectedLight.indirectDiffuse*=mix(.287,.80,smoothstep(-.046,-.002,localMouth.z));
        float facing=saturate(dot(normal,geometryViewDir));
        float grazing=1.-smoothstep(.05,.86,facing);
        float diffuseWeight=mix(.245,.47,tissueMask)+.34*collar+.31*fluid+.45*thin*grazing;
        reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,soft*BRDF_Lambert(diffuseColor.rgb),diffuseWeight);
        reflectedLight.directSpecular+=filmLight*.049*shine*smoothstep(.04,.53,dot(normal,geometryViewDir));
        reflectedLight.indirectSpecular*=mix(.25,.80,recess)*(1.-.58*collar);
        vec3 scatterTint=mix(vec3(.84,.87,.91),vec3(1.12,1.19,1.13),tissueMask);
        reflectedLight.directDiffuse*=mix(vec3(1.),scatterTint,grazing*(hard*.57+fluid));
        float bounced=.40*(sideLight+.21*molar)*hard*(1.-.44*blocked);
        reflectedLight.indirectDiffuse*=1.+bounced*vec3(1.,1.01,1.06);
        reflectedLight.directDiffuse*=1.+bounced*.45*vec3(.97,1.,1.064);
        reflectedLight.indirectDiffuse*=1.+tongue*openSky*.09;
        reflectedLight.indirectDiffuse*=1.-.020*hard*(1.-sideLight)*(1.-lowerArch);
        // Reduce the black seam a single opaque interface would otherwise produce.
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.058,.052,.045)*(fluid+collar)*recess;
        reflectedLight.indirectDiffuse+=vec3(.008,.0026,.0023)*tongue*(.43+.57*tongueEdge);
        reflectedLight.indirectDiffuse+=vec3(.0031,.00089,.00085)*throat*(.69+.22*fleck+.47*sideWall);`)};function f(a){e.set((a[18405]+a[36222])/2,(a[36313]+a[36214])/2,(a[36314]+a[36215])*.35+(a[18407]+a[36224])*.15),n.set(Math.max(.004,Math.abs(a[18405]-a[36222])*.54),Math.max(.002,Math.abs(a[36313]-a[36214])*.5-.003))}return{mat:t,light:f,shadow:l,wear:s}}function lr(t,e){const{mat:n,light:l,shadow:s,wear:f}=ir(),a=nr(e.layout),o=new Te(new je,n);o.name="Teeth",o.receiveShadow=!0,t.add(o);let r,i,c,u;const h=new H,m={};function d(g,w){s.fit(g,c),f.value=w.dentition?.wear??0,g.userData.dental={arches:c.arches,cavity:a.ids,wear:f.value};const y=g.attributes.restPoint,x=(v,b,M)=>y.setXYZ(v,1e3*b[M],1e3*b[M+1]-1536,1e3*b[M+2]-92);for(let v=0;v<c.positions.length;v+=3)x(v/3,c.positions,v);for(const[v,b]of a.ids.entries())x(v+c.positions.length/3,w.layout.teethBase,b*3);y.needsUpdate=!0}function p(g){const w=o.geometry;if(c=Mo(g.dentition,m),w.index){w.attributes.tissue.array.set(c.tissue),w.attributes.tissue.needsUpdate=!0,d(w,g);return}const y=c.positions.length/3,x=y+a.ids.length,v=new G(new Float32Array(x*3),3).setUsage(be);w.setAttribute("position",v),w.setAttribute("normal",new G(new Float32Array(x*3),3).setUsage(be));const b=new G(new Float32Array(x*3),3);w.setAttribute("color",b);const M=new G(new Float32Array(x*4),4);M.array.set(c.tissue),w.setAttribute("tissue",M),w.setAttribute("restPoint",new G(new Float32Array(x*3),3)),d(w,g);for(const[S,A]of a.ids.entries()){const E=te.smoothstep(g.layout.toothUV[2*A+1],.368,.42);M.setXYZW(y+S,3-E,0,0,0),b.setXYZ(y+S,.044+.226*E,.004+.067*E,.005+.063*E)}w.setIndex([...c.indices,...a.index.map(S=>y+S)])}return{update(g,w={}){if(!g)return;const y=JSON.stringify(g.dentition??{}),x=kt(w,"Teeth"),v=JSON.stringify([w.creatorDental,x]),b=o.geometry;if(y!==r&&(p(g),r=y,u=i=void 0),v!==i){const k=x?.strength??0;n.roughness=te.lerp(.27,x?.roughness??.27,k),n.specularIntensity=te.lerp(.42,x?.specular??.42,k),sr(c,b.attributes.color,w.creatorDental??Ao,x),i=v}if(l(g.anchor),u===g.teeth)return;u=g.teeth;const M=b.attributes.position.array,S=So(g,g.teeth,c);s.pose(S);for(const[k,{start:L,end:C}]of c.arches.entries()){const z=S[k];for(let U=L*3;U<C*3;U+=3)h.fromArray(c.positions,U).applyMatrix4(z).toArray(M,U)}let A=c.positions.length;const E=wo(g,g.teeth,S,c);for(const k of a.ids)E(h,k).toArray(M,A),A+=3;b.attributes.position.needsUpdate=!0,qe(M,b.index.array,b.attributes.normal.array),b.attributes.normal.needsUpdate=!0,b.computeBoundingSphere(),b.boundingBox&&b.computeBoundingBox()},dispose(){o.removeFromParent(),o.geometry.dispose(),n.dispose()}}}const At={ShortSparse:[831,[1.65,3.2,.87,.16,.18,.86],[1.66,2.9,.81,.13,.15,.84]],ShortFine:[1386,[2.35,2.5,.88,.17,.17,.74],[2.18,2.3,.91,.14,.16,.82]],ShortThin:[1941,[3.2,2.1,.65,.2,.18,.78],[3.19,1.8,.79,.2,.18,.72]],LongSlightCurl:[2496,[3.08,2.8,.89,.16,.17,.78],[2.5,2.15,.91,.13,.17,.81]],LongCurl:[3051,[2.7,2.5,.94,.08,.21,.77],[3.35,2.05,.82,.15,.24,.8]],LongThickCurl:[3606,[1.83,3.55,.98,.08,.23,.88],[2.15,2.6,.95,.12,.22,.85]]},W=2048;function cr(t,e,n,l,s,f,a){const[o,r,i,c,u,h]=n,m=s-l,d=Math.max(1,Math.floor(m*o/40+e())),p=(e()-.5)*u;for(let g=0;g<d;g++){const w=(g+.2+.6*e())/d,y=(e()-.5)*.42,x=(e()-.5)*u*2,v=(a-f)*Math.min(1,i+c*(2*e()-1)),b=r*(.78+.44*e()),M=Math.min(1,h*(.84+.3*e())),S=Math.round(f+v);for(let A=Math.round(f);A<S;A++){const E=(A+.5-f)/v,k=w+E*(p+y)+x*4*E*(1-E),L=l+m*(.5+.46*Math.sin((k-.5)*2.62)),C=b*.5*(1-.83*E*E),z=M*(.38+.62*T(0,.09,E))*T(1,.82,E);for(let U=Math.max(Math.round(l),Math.floor(L-C));U<Math.min(s-.5,L+C);U++){const q=z*(Math.min(U+1,L+C)-Math.max(U,L-C)),B=4*(A*W+U);t[B]=t[B+1]=t[B+2]=255,t[B+3]+=q*(255-t[B+3])}}}}function fr(t,{lashAtlas:e,stripTop:n,stripCounts:l,strips:s}){if(!Object.hasOwn(At,t))throw Error("Unknown eyelash coverage.");const{uv:f,vertex:a}=e,o=new Uint16Array(a.length);for(let d=0;d<a.length;d++)o[a[d]]=2*d;const r=new Uint8ClampedArray(W*W*4),[i,c,u]=At[t],h=$(i);let m=0;for(let d=0;d<l.length;d++){const p=o[s[m]],g=o[s[m+1]];m+=2*l[d];const w=o[s[m-2]];cr(r,h,n[d]?c:u,f[p]*W,f[g]*W,(1-f[p+1])*W,(1-f[w+1])*W)}return r}function ur(t,e){const n=Object.assign(document.createElement("canvas"),{width:W,height:W}),l=new ImageData(fr(t,e),W,W);n.getContext("2d").putImageData(l,0,0);const s=new lo(n);return s.anisotropy=8,s.name=t+" coverage",s}const Gt=()=>typeof document<"u"&&typeof ImageData<"u";function Ot(t,e){t&&e.fromArray(to(t))}function hr(t,e,n){const{faces:l,vertex:s,uv:f}=e.layout.lashAtlas,a=new je;a.setAttribute("position",new G(new Float32Array(s.length*3),3).setUsage(be)),a.setAttribute("uv",new G(f,2)),a.setIndex(new G(l,1));const o=new We({side:He,depthWrite:!1,transparent:!0,alphaTest:.015,specularIntensity:.04});o.name="Eyelash coverage";const r=new Te(a,o);r.name="Eyelash cards",r.visible=!1,r.receiveShadow=!0,t.add(r);let i;return{update(c,u){const h=c?.lashStyle,m=u?.creatorLashes||Eo;r.visible=!!c&&!m.bEnableGrooms&&h!=="none"&&Lo.includes(h),r.visible&&(i!==h&&(o.map?.dispose(),o.map=ur(h,e.layout),o.needsUpdate=!0,i=h),o.roughness=m.Roughness,Ot(m,o.color),Tt(o,u??{}),n(a,s,c.lashes))},dispose(){r.removeFromParent(),a.dispose(),o.map?.dispose(),o.dispose()}}}function mt(t){t.attributes.position.needsUpdate=!0;const{position:e}=t.attributes;t.attributes.normal||t.setAttribute("normal",new G(new Float32Array(e.array.length),3).setUsage(be));const n=t.attributes.normal;qe(e.array,t.index.array,n.array),n.needsUpdate=!0,t.computeBoundingSphere(),t.boundingBox&&t.computeBoundingBox()}function Nt(t,e,n,l){const s=new je;return s.setIndex(new G(e,1)),s.setAttribute("position",new G(new Float32Array(t.length),3).setUsage(be)),s.setAttribute("uv",new G(n,2)),l&&s.setAttribute("color",new G(l,3)),s}function Et(t,e,n){const l=t.geometry,s=t.position.clone(),f=n[e+"Base"],a=n[e],o=new Float32Array(f.length*2/3);for(let c=0,u=0;c<f.length;c+=3,u+=2)o[u]=.5+(f[c]-s.x)*1e3/re,o[u+1]=.5+(f[c+1]-s.y)*1e3/re;const r=Nt(f,a,o);function i(){t.geometry=l,t.position.copy(s)}return{update(c){if(!c){i();return}t.geometry=r,t.position.set(0,0,0),r.attributes.position.array.set(c[e]),mt(r)},dispose(){i(),r.dispose()}}}function mr(t,e,n){const l=t.attributes.position.array;for(let s=0,f=0;s<e.length;s++){const a=e[s]*3;l[f++]=n[a],l[f++]=n[a+1],l[f++]=n[a+2]}mt(t)}function dr(t,{lashBase:e,strips:n},l){if(!e)return()=>{};const s=[],f=$(7573),a=[[],[],[],[]];for(const[o,{cursor:r,across:i,top:c}]of t.entries()){const u=e[3*n[r]]*(1-i)+e[3*n[r+1]]*i;a[2*c+ +(u>0)].push({x:u,offset:6*(l+1)*o})}for(const o of a){let r=-1/0,i;for(const c of o.sort((u,h)=>u.x-h.x))c.x>r&&(r=c.x+76e-5+.00112*f(),i={members:[],reach:.7+.48*f(),sway:.0016*(f()-.5)},s.push(i)),i.members.push({...c,follow:.72+.26*f()})}return(o,r)=>{if(r)for(const{members:i,reach:c,sway:u}of s)for(let h=0;h<3;h++){let m=0;for(const{offset:d}of i)m+=.5*(o[d+h]+o[d+h+3])/i.length;for(let d=1;d<=l;d++){const p=d/l,g=d*6+h;let w=0;for(const{offset:x}of i)w+=.5*(o[x+g]+o[x+g+3])/i.length;const y=m+(w-m)*c+(h===0?u*p:0);for(const{offset:x,follow:v}of i){const b=x+g,M=(y-.5*(o[b]+o[b+3]))*r*v*p;o[b]+=M,o[b+3]+=M}}}}}function pr(t,e){const n=t.getObjectByName("Lashes"),{strips:l,stripTop:s,stripCounts:f}=e.layout,a=$(218782),o=[],r=[],i=[],c=[],u=10;let h=0;for(let g=0;g<f.length;g++){const w=s[g],y=f[g],x=w?2+(a()<.32?1:0):1+(a()<.49?1:0);for(let v=0;v<x;v++){const b=(v+.11+a()*.78)/x,M=(a()-.5)*.32,S=(.67+.57*a())*(w?64e-6:32e-6),A=(.63+.59*a())*(w?.16:.61),E=.71+.32*a();o.push({cursor:h,steps:y,across:b,drift:M,radius:S,top:w,length:E,curl:a()});for(let k=0;k<=u;k++){const L=r.length/2,C=k/u;r.push(0,C,1,C);for(let z=0;z<6;z++)c.push(A);k&&i.push(L-2,L-1,L,L-1,L+1,L)}}h+=y*2}const m=Nt(c,new Uint16Array(i),new Float32Array(r),new Float32Array(c)),d=dr(o,e.layout,u),p=new Te(m,n.material);return p.name="Articulated lashes",p.receiveShadow=!0,n.parent.add(p),{update(g,w){const y=w?.creatorLashes;if(n.visible=!g,p.visible=!!g&&g.lashStyle!=="none"&&(g.lashStyle==="default"||y?.bEnableGrooms!==!1||!Gt()),!p.visible)return;y&&Ot(y,p.material.color),p.material.roughness=y?.Roughness??.77,Tt(p.material,w??{});const x=g.lashes,v=m.attributes.position.array,b=new H,M=b.clone(),S=b.clone(),A=b.clone();function E(L,C,z){L.fromArray(x,3*l[C]).lerp(A.fromArray(x,3*l[C+1]),z)}let k=0;for(const{cursor:L,steps:C,across:z,drift:U,radius:q,top:B,length:ae,curl:xe}of o){E(b,L,z),E(M,L+2*(C-1),z+U),E(S,L+2*Math.floor(C/2),z+U*.25),M.lerp(b,1-ae);const Y=b.distanceTo(M);if(S.lerp(A.lerpVectors(b,M,.5),.37),A.copy(b),Xo(g.anchor,B,b),A.subVectors(b,A),M.add(A),S.add(A),B){const P=g.raw[b.x<0?g.layout.blinkRight:g.layout.blinkLeft],R=T(.32,1,P),_=R*.0032*T(.016,.028,Math.abs(b.x))*T(.049,.038,Math.abs(b.x));b.y+=21e-5*R,b.z+=_,S.z+=_,M.z+=_,S.y-=R*Y*.12;const J=Y*(.09+.16*xe-.185*R);S.y+=J*.32,M.y+=J}const ne=(y?.[B?"UpperLength":"LowerLength"]??.5)-.5,j=(y?.Fan??.5)-.5,we=(y?.Curl??.5)-.5;M.lerp(b,-ne*1.32),S.lerp(b,-ne*.94),M.y+=(B?1:-1)*Y*(we*.92+ne*.56),M.x+=Math.sign(b.x)*Y*j*T(.018,.044,Math.abs(b.x)),S.z+=Y*we*.3;const $e=Math.abs(g.anchor[(b.x<0?938:4009)*3]),ie=T(.0017,.005,Math.abs(b.x)-$e);S.z=Math.max(S.z,b.z+45e-5*(1-ie)),S.lerp(b,1-ie),M.lerp(b,1-ie);const I=M.x-b.x,D=M.y-b.y,X=(y?.FibreWidth??.5)-.5,Z=1+X*(X>0?B?2.2:5.4:1.36),K=q*Z*ie/Math.max(1e-4,Math.hypot(I,D));for(let P=0;P<=u;P++){const R=P/u,_=1-R,J=_*_*b.x+2*_*R*S.x+R*R*M.x,Fe=_*_*b.y+2*_*R*S.y+R*R*M.y,Ye=_*_*b.z+2*_*R*S.z+R*R*M.z,Me=K*(1-.96*R*R);for(let me=-1;me<=1;me+=2)v[k++]=J+me*Me*D,v[k++]=Fe-me*Me*I,v[k++]=Ye}}d(v,y?.Clumping),mt(m)},dispose(){p.removeFromParent(),m.dispose()}}}function gr(t){let e,n,l,s,f=!1;return{update(a,o){if(!(!a&&!n)){if(n||(n=[Et(t.getObjectByName("Right eye"),"eyeRight",a.layout),Et(t.getObjectByName("Left eye"),"eyeLeft",a.layout),lr(t,a),pr(t,a)]),n.length===4&&a?.layout.lashAtlas?.vertex&&Gt()&&n.push(hr(t.getObjectByName("Brows and lashes"),a,mr)),e!==a||l!==o?.creatorDental||s!==o?.creatorLashes||o?.creatorLashes||o?.creatorMaterials||f){f=!!o?.creatorMaterials;for(const r of n)r.update(a,o);e=a,l=o?.creatorDental,s=o?.creatorLashes}t.getObjectByName("Teeth").visible=!!a}},dispose(){if(n)for(const a of n)a.dispose()}}}function Vr(t,e){const n=new Se;n.name="Portrait";const l=Kt(t.anchor,n),s=ho(t.anchor),f=yo(t.anchor,s),a=mo(t,f),o=new Se;o.name="Creator face",n.add(o);const r=rr(t,o),i=new Se;i.name="Classic hair",n.add(i);const c=xo(t,i),u=_o(o),h=gr(o),m=Oo(t,n);function d(v){e&&e.set(v?.raw[v.layout.blinkLeft]??0,v?.raw[v.layout.blinkRight]??0)}let p;function g(v,b,M=0){l(b,v.anchor),d(v),r.update(p.frame,p.options,v,M),h.update(v,p.options),u.update(v,p.options),a.update(v,!1)}function w(v,b){const M=b.bodyEditing&&p?p.frame:V(.5+.5*b.frame),S=v.head??v.rest?.head;l(v.positions,S?.anchor),n.visible=b.mode!=="wire",d(S),p={frame:M,options:b,head:S},r.update(M,b,S,v.preview?.pupil??0),c.update(b),h.update(S,b),u.update(S,b);const A=vo(b,M,S?.brows);m(S,A,v.preview?.scalp);const E=f.update(b,s.update(M,b.hair,A.density*(1-A.strength)),A);return a.update(S,E)}function y(){u.dispose(),h.dispose(),c.dispose();const v=new Set(r.materials);n.traverse(b=>{b.geometry?.dispose(),b.material&&v.add(b.material)});for(const b of v)b.map?.dispose(),b.dispose();n.removeFromParent(),n.clear()}function x(v){if(!(!p||!oo(v))){for(const b of uo)p.options[b]=v[b];r.update(p.frame,p.options,p.head)}}return{group:n,face:o,hair:i,creatorHair:c.group,tint:a.tint,update:w,moveEyes:g,previewEyes:x,dispose:y}}export{Ir as a,Mt as b,Io as c,Pr as d,Vr as e,Br as f,Dr as h,_r as i,Ur as p};
