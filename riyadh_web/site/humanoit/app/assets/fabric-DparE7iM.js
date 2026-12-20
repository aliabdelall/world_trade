import{b as Ct,d as At,a as Rt,u as Ot}from"./anime-lighting-B6_sq9U_.js";import{hasPackageFile as Bt,packFetch as dt}from"./pack-reader-CdtAuj15.js";import{F as Gt,G as Ue,H as Ne,I as _t,b as It,r as pt,e as Vt,J as jt,i as qe}from"./shin-BX5ZhUhu.js";import{S as Ut}from"./three.module-CSaGtfEI.js";import{c as We,v as Nt,m as be}from"./definitions-Dcmt0nrJ.js";import{C as Y,V as ht,x as j,l as J,Y as le,al as qt,a8 as Wt,Z as ce,_ as te,d as xe,am as Ht,$ as Fe,a6 as Le,an as $t,H as Kt,ao as ze,a as U,U as Yt,h as Jt}from"./three.core-D8pcPryA.js";import{r as Xt}from"./softbox-CbaRitL2.js";import{a as Zt,f as mt}from"./package-reader-WeHQLC0i.js";import{a as Qt,f as ea,l as ta,b as He,u as $e}from"./dorsal-contours-BEs203Xc.js";import{s as $}from"./mesh-DYbngqGe.js";import{f as aa}from"./foot-complexion-Bpt28J4T.js";import{t as ia}from"./controls-Cplk8j2E.js";import{c as oa}from"./creator-character-data-m8m3mWZe.js";import{a as sa}from"./direct-DsXIJ5uk.js";import{a as na,b as ra,s as Ke}from"./base-layer-qmpuM3WK.js";import{k as la,b as ca}from"./close-light-DvTDZqa_.js";import{e as ua,o as fa}from"./overrides-BzYrP6_a.js";import{m as K,u as da,d as pa,c as ha,l as ma,f as va,b as ga,e as ya}from"./complexion-BE0Tw80o.js";import{hasConversion as vt,localBytes as xa}from"./compatibility-cDtVnc4Z.js";import{d as Ye}from"./library-cache-sN5OTfO2.js";import{c as ka}from"./content-DTGXH-bk.js";import{r as wa}from"./surface-BO3EIQXu.js";const gt=Object.freeze({Eyes:["None","ThinLiner","SoftSmokey","FullThinLiner","CatEye","PandaSmudge","DramaticSmudge","DoubleMod","ClassicBar"],Blush:["None","Angled","Apple","LowSweep","HighCurve"],Lips:["None","Natural","Hollywood","Cupid"]}),yt={Foundation:{bApplyFoundation:!1,PresetIndex:0,Color:[0,0,0,0],Intensity:.5,Roughness:.65,Concealer:.57},Eyes:{Type:"None",Edge:.5,SecondaryStrength:1,PrimaryColor:[.086,.013,.004,1],SecondaryColor:[0,0,0,1],Roughness:.75,Opacity:.85,Metalness:0},Blush:{Type:"None",Color:[.224,.011,.02,1],Intensity:.4,Roughness:.6},Lips:{Type:"None",Color:[.22,.01,.008,1],Roughness:.25,Opacity:.7,Metalness:1}},ne=Object.keys(yt);function je(e,t){return t?e==="Foundation"?t.bApplyFoundation?"Foundation":null:t.Type==="None"?null:t.Type:null}const xt=e=>ne.map(t=>je(t,e?.[t])).filter(Boolean),Je=e=>!!e&&ne.some(t=>je(t,e[t]));function kt(e={}){if(!e||typeof e!="object"||Array.isArray(e))throw Error("Invalid makeup document.");const t={};for(const[a,n]of Object.entries(yt)){const i=e[a]===void 0?{}:e[a],o=(r,c)=>{if(!r)throw Error("Invalid makeup setting · "+a+" "+c)};o(i&&typeof i=="object"&&!Array.isArray(i),"layer");const l=t[a]={};for(const[r,c]of Object.entries(n)){const s=Object.hasOwn(i,r)?i[r]:c;if(Array.isArray(c)){o(Array.isArray(s)&&s.length===4&&s.every(u=>Number.isFinite(u)&&u>=0&&u<=1),r),l[r]=s.slice();continue}o(r==="Type"?gt[a].includes(s):r==="PresetIndex"?Number.isInteger(s)&&s>=-1&&s<35:r==="bApplyFoundation"?typeof s=="boolean":Number.isFinite(s)&&s>=0&&s<=1,r),l[r]=s}}return t}function wt(e,t,a=.1,n=.1){if(t===-1)return[...e.slice(0,3),1];const i=Math.max(...e.slice(0,3)),o=Math.min(...e.slice(0,3)),l=i-o,r=1+n*(2-t%7),c=l+i*a*(1-Math.floor(t/7));return[...e.slice(0,3).map((u,m)=>{const v=l?(i-u)/l:m===0?0:1;return Math.max(0,Math.min(1,(i-c*v)*r))}),1]}const ba=e=>new Y(e.skin).toArray();function oo(e){const t=oa[String(e).replace(/^ue:/,"")];return t?kt(t.MakeupSettings):null}function Sa(e){const t=e.creatorMakeup??kt(),a=t.Foundation;return a.PresetIndex===-1||a.Color[3]!==0&&(!e.makeupBase||e.makeupBase===e.skin)?t:{...t,Foundation:{...a,Color:wt(ba(e),a.PresetIndex)}}}[...Object.values(gt).flat().filter(e=>e!=="None")];const fe=new Map,Se=new Map,Ma=sa;function Fa(e){if(!Se.has(e)){if(!fe.has(e)){const t=Ma(e).then(a=>{Se.set(e,a)});fe.set(e,t.finally(()=>fe.delete(e)))}return fe.get(e)}}const so=e=>Promise.all(xt(e).map(Fa)),La=e=>xt(e).every(t=>Se.has(t));function za(e){const{data:t,size:a,channels:n}=Se.get(e),i=new le(t,a,a,n===2?qt:Wt);return i.name="Makeup · "+e,i.generateMipmaps=!0,i.minFilter=ce,i.magFilter=te,i.anisotropy=4,i.needsUpdate=!0,i}function Da(){const e={makeupOn:{value:!1},paintShape:{value:new J},paintFlags:{value:new j},paintOpacity:{value:new j},paintFinish:{value:new j},paintExtra:{value:new ht}},t={};for(const i of["Base","Conceal","Cheek","Primary","Secondary","Lip"])e["paint"+i]={value:new Y};for(const i of ne)e["paint"+i+"Mask"]={value:null};function a(){for(const i of ne){const o=e["paint"+i+"Mask"];o.value?.dispose(),o.value=null,t[i]=null}}function n(i){const o=i.creatorMakeup,l=i.shade==="studio"&&Je(o);if(e.makeupOn.value=l,!l){(!o||!Je(o))&&a();return}if(!La(o))throw Error("Prepare makeup textures before showing this appearance.");const{Foundation:r,Blush:c,Eyes:s,Lips:u}=Sa(i);for(const[v,f]of ne.entries()){const p=je(f,o[f]);if(e.paintFlags.value.setComponent(v,p?1:0),p===t[f])continue;const h=e["paint"+f+"Mask"];h.value?.dispose(),h.value=p?za(p):null,t[f]=p}const m=(v,f)=>e["paint"+v].value.fromArray(f);m("Base",r.Color),m("Conceal",wt(r.Color,0,0,.17)),m("Cheek",c.Color),m("Primary",s.PrimaryColor),m("Secondary",s.SecondaryColor),m("Lip",u.Color),e.paintShape.value.set(s.Edge??.5,s.SecondaryStrength??1),e.paintOpacity.value.set(r.Intensity,s.Opacity,c.Intensity,u.Opacity),e.paintFinish.value.set(r.Roughness,s.Roughness,c.Roughness,u.Roughness),e.paintExtra.value.set(r.Concealer,s.Metalness,u.Metalness)}return{uniforms:e,dispose:a,update:n,get enabled(){return e.makeupOn.value}}}const Ta=`
uniform bool makeupOn;
uniform vec2 paintShape;
uniform sampler2D paintFoundationMask,paintEyesMask,paintBlushMask,paintLipsMask;
uniform vec4 paintFlags,paintOpacity,paintFinish;
uniform vec3 paintExtra,paintBase,paintConceal,paintCheek,paintPrimary,paintSecondary,paintLip;
struct MakeupSample {float metal;float coverage;float specular;float fuzz;};
MakeupSample applyMakeup(inout vec3 base,inout float rough,float cavity){
  MakeupSample s=MakeupSample(0.,0.,.5,1.);
  if(!makeupOn)return s;
  vec2 st=vec2(vNativeUV.x*2.,1.-vNativeUV.y);
  vec4 m=paintFlags*paintOpacity*(1.-step(.5,vNativeUV.x));
  vec2 foundation=texture2D(paintFoundationMask,st).rg*vec2(m.x,paintExtra.x*paintFlags.x*(1.-step(.5,vNativeUV.x)));
  float cheek=texture2D(paintBlushMask,st).r*m.z;
  vec2 eyes=texture2D(paintEyesMask,st).rg;
  eyes=pow(eyes,vec2(exp2((paintShape.x-.5)*2.6)))*m.y;
  eyes.y*=paintShape.y;
  float lip=texture2D(paintLipsMask,st).r*m.w;
  s.coverage=clamp(dot(foundation+eyes,vec2(1.))+cheek+lip,0.,1.);
  if(s.coverage<=0.)return s;
  base=mix(base,paintBase,foundation.x);
  base=mix(base,paintConceal,foundation.y);
  base=mix(base,paintCheek,cheek);
  base=mix(base,paintPrimary,eyes.x);
  base=mix(base,paintSecondary,eyes.y);
  base=mix(base,paintLip,lip);
  float r=mix(rough,paintFinish.x,foundation.x);
  r=mix(r,.6,foundation.y);
  r=mix(r,paintFinish.z,cheek);
  r=mix(r,paintFinish.y,eyes.x);
  r=mix(r,paintFinish.y,eyes.y);
  // The browser has a single cavity channel. Preserve its concavity
  // response while the native multi-channel micro-cavity is unavailable.
  r=mix(r,.8*r,1.-cavity);
  r=mix(r,paintFinish.w,lip);
  rough=mix(rough,clamp(r,.2,.8),s.coverage);
  s.metal=mix(mix(0.,paintExtra.y,eyes.x),paintExtra.y,eyes.y);
  s.metal=mix(s.metal,paintExtra.z,lip);
  s.fuzz=(1.-foundation.x)*(1.-foundation.y)*(1.-cheek)*(1.-eyes.x)*(1.-eyes.y)*(1.-lip);
  s.specular=mix(.5,min(.5,mix(.8*cavity,.8,lip)),s.coverage);
  return s;
}`;function bt({bands:e,paths:t},a){for(const[n,{y:i,width:o}]of e.entries())a([[-We,i],[We,i]],o,!1,0,n);for(const{points:n,width:i,closed:o,lift:l}of t)a(n,i,o,l)}function no(e,t){const a=typeof e=="string"?Nt[e]:e;t??=a.fit.roundness;const n=[],i=[];function o(r,c,s=!1,u=0,m){const v=m!==void 0,f=c/2,p=v?1:Math.min(1,c/a.gauge),h=v?.32:.45,S=.31+.69*t/100,g=x=>Math.sign(x)*Math.pow(Math.abs(x),S),y=[];for(let x=0;x<32;x++){const F=x*Math.PI/16,M=x<=16,D=h+g(Math.sin(F))*(M?1-h:h);y.push([f*g(Math.cos(F)),D*p,M])}const w=y.length,b=n.length,B=([x,F],[M,D])=>{const C=Math.hypot(M-x,D-F);return[(F-D)/C,(M-x)/C]};function k(x){const F=r[x],M=r.at(x-1),D=r[(x+1)%r.length],C=B(M,F),R=B(F,D);if(!s&&x===0)return R;if(!s&&x===r.length-1)return C;const _=1/Math.max(.18,1+C[0]*R[0]+C[1]*R[1]);return[(C[0]+R[0])*_,(C[1]+R[1])*_]}const z=(x,F)=>{for(let M=0;M<w;M++){const D=(M+1)%w;i.push(x+M,x+D,F+M,F+M,x+D,F+D)}},L=r.map((x,F)=>k(F)),P=s?r.length:r.length-1;for(let x=0;x<P;x++){const F=(x+1)%r.length,M=r[x],D=r[F],C=v?128:Math.max(2,Math.ceil(Math.abs(D[0]-M[0])/6));for(let R=0;R<C+(!s&&x===P-1&&!v?1:0);R++){const _=R/C,I=n.length;for(const[G,q,N]of y){const W=H=>(M[H]+G*L[x][H])*(1-_)+(D[H]+G*L[F][H])*_,d=W(0)/be,V=.032*(v&&N?Math.sin(d*13+m*7+G*.24)+.65*Math.cos(d*19-G*.4+m)+.22*Math.sin(37*d+m*5):0)*Math.max(0,1-(G/f)**2);n.push([d,W(1)/be,q+u/6+V])}I>b&&z(I-w,I)}}const A=n.length-w;if(s||v)z(A,b);else for(let x=1;x<w-1;x++)i.push(b,b+x+1,b+x,A,A+x,A+x+1)}bt(a,o);const l=a.fitSpan??n.reduce((r,[,c])=>Math.max(r,Math.abs(c)),.1);return{points:n,faces:i,roundness:t,span:l}}function Ea(e,t,{height:a,gap:n}){let i=0,o=0;for(const l of e){const r=Math.abs(t-l.y)-l.width/2;if(r<=0){const c=t-l.y+l.width/2,s=l.width-c;i=Math.max(i,.5*c/Math.hypot(c,n+.01)),o=Math.max(o,.5*s/Math.hypot(s,n+.01))}else{const c=r+l.width,s=.5*(c/Math.hypot(c,n)-r/Math.hypot(r,a+n));t<l.y?o=Math.max(o,s):i=Math.max(i,s)}}return Math.min(.98,i+o)}function Pa(e){const t=document.createElement("canvas"),a=e.length>16?128:256;t.width=1024,t.height=a*e.length;const n=t.getContext("2d");n.strokeStyle="white";for(const[o,l]of e.entries()){if(n.save(),n.beginPath(),n.rect(0,o*a,t.width,a),n.clip(),n.setTransform(t.width/(168*Math.PI),0,0,-a/168,t.width/2,a*(o+.5)),bt(l,(r,c,s)=>{n.beginPath();for(const[u,m]of r)n.lineTo(u,m);s&&n.closePath();for(const[u,m]of[[13,.035],[10,.07],[8,.12],[6,.18],[4,.24],[2,.38],[0,1]])n.lineWidth=c+u,n.globalAlpha=m,n.stroke()}),l.bandShadow){const{strength:r}=l.bandShadow;n.setTransform(1,0,0,1,0,0),n.globalCompositeOperation="destination-in",n.globalAlpha=(1-r)*l.contactShade,n.fillRect(0,o*a,t.width,a),n.globalCompositeOperation="lighter";for(let c=0;c<a;c++){const s=be-2*be*(c+.5)/a;n.globalAlpha=r*Ea(l.bands,s,l.bandShadow),n.fillRect(0,o*a+c,t.width,1)}}n.restore()}const i=new Ht(t);return i.wrapS=Fe,i.flipY=!1,i}function Ca(e){const t={value:0},a={value:[]},n={value:null},i=new xe,o={value:1};let l=[];e.addEventListener("dispose",()=>n.value?.dispose());function r(s){const u=new Map,m=[];let v=0;for(const p of s.children){const h=p.accessoryKey;if(!(!p.visible||!h))for(const S of p.children){const{bandShadow:g,contactShade:y}=S,w=g?.key??h;u.has(w)||(u.set(w,m.length),m.push(g?{...p.accessoryPattern,bandShadow:g,contactShade:y}:p.accessoryPattern));const b=a.value[v]??=new xe;b.multiplyMatrices(S.projection,i.copy(S.matrix).invert()),b.elements[3]=u.get(w),b.elements[7]=g?1:y,v++}}t.value=v,(l.length!==m.length||l.some((p,h)=>u.get(p)!==h))&&(l=[...u.keys()],o.value=m.length||1,n.value?.dispose(),n.value=v?Pa(m):null);const f=e.defines.JEWELRY_SLOTS??0;if(v>f||!v&&f){if(v){const p=2**Math.ceil(Math.log2(v));for(e.defines.JEWELRY_SLOTS=p;a.value.length<p;)a.value.push(new xe)}else delete e.defines.JEWELRY_SLOTS;e.needsUpdate=!0}}function c(s){Object.assign(s.uniforms,{jewelryCount:t,jewelryToLocal:a,jewelryMask:n,jewelryRows:o}),e.defines.JEWELRY_SLOTS&&(s.vertexShader=`varying vec3 wearPosition;
`+s.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
wearPosition=position;`),s.fragmentShader=`
      varying vec3 wearPosition;
      uniform int jewelryCount;
      uniform float jewelryRows;
      uniform mat4 jewelryToLocal[JEWELRY_SLOTS];
      uniform sampler2D jewelryMask;
    `+s.fragmentShader.replace("#include <opaque_fragment>",`
      float shadeMetal=0.;
      for(int j=0;j<jewelryCount;j++){
        mat4 m=jewelryToLocal[j];
        vec3 p=(m*vec4(wearPosition,1.)).xyz;
        if(abs(p.y)>.92 || dot(p.xz,p.xz)>1.75)continue;
        vec2 uv=vec2(.5+atan(p.x,p.z)/6.2831853,(m[0].w+.5-p.y*.5)/jewelryRows);
        float shadow=textureLod(jewelryMask,uv,0.).a*m[1].w;
        shadeMetal=max(shadeMetal,shadow*(1.-smoothstep(1.13,1.32,length(p.xz))));
      }
      outgoingLight*=1.-shadeMetal;
      #include <opaque_fragment>
    `))}return{update:r,compile:c}}const De=new WeakMap;function St(e){return De.has(e)||De.set(e,new J),De.get(e)}function ro({map:e,rest:t,origin:a,x:n,y:i,z:o,vertex:l,profile:r,shoulder:c,visibility:s,definition:u=0,span:m=0}){let v=0,f;function p(){const h=[],S=new ht,g=[];for(let b=0;b<r.length;b++){const[B,k]=r[b],z=1-$(.04,.55,k),P=(.4+.6*$(.25,.83,Math.abs(B)))*(1-$(.58,.96,k))*(.94+.87*m),A=z+u*(P-z);A>0&&g.push({k:3*(c+b),weight:A})}const y=.00177-u*(55e-5-1e-4*m);function w(b){S.fromArray(t,3*b).sub(a);const B=S.dot(n),k=S.dot(i),z=S.dot(o);let L=0;for(const{k:P,weight:A}of g){const x=l[P]-B,F=l[P+1]-k,M=l[P+2]-z,D=x*x+F*F+M*M;if(D>7*y*y)continue;const C=.56+.44*$(-38e-5,7e-4,M);L=Math.max(L,A*C*Math.exp(-D/(y*y)))}L>.001&&h.push({i:b,shade:L})}return e.mask.forEach(w),e.pad.forEach(w),h}return h=>{if(!(v===h||s?.itemSize!==4)){f??=p();for(const{i:S,shade:g}of f)s.setW(S,Math.min(1,g*h));s.needsUpdate=!0,St(s)[e.side==="left"?"x":"y"]=h?u:0,v=h}}}function lo(e){e.onBeforeCompile=t=>{t.vertexShader=`attribute vec3 nailContact; varying vec3 vNailContact;
`+t.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
vNailContact=nailContact;`),t.fragmentShader=`varying vec3 vNailContact;
`+t.fragmentShader.replace("#include <opaque_fragment>",`outgoingLight*=exp(-vNailContact);
#include <opaque_fragment>`)}}const Te=[116,96],de=[138,118],Ee=[154,106],Pe=[172,105],pe=[183,84],Ce=[106,64],X=[168,50],he=[136,82],Ae=[128,54],Xe=[143,137],Re=[166,132],Oe=[182,125],Be=[193,109],E=(e,t,a=!1)=>({visibility:e,points:t,fine:a}),Ze=[152.5,26],Ge=[163.5,63],_e=[146.5,10],Qe=[163,78],et=[154,31],Mt=[E([0,.91,0,0],[[[131.5,-25],1.66,0],[[141.5,-3],1.62,.04],[_e,1.67,.18],[Ze,1.52,.28],[[156.5,36],1.39,.58],[[162.5,48],1.63,.71],[Ge,1.78,.81],[[163.5,74],1.59,.88],[[169.5,86],1.7,.67],[[172.5,96],1.59,.32],[[177.5,116],.98,0]]),E([0,1,0,0],[[_e,1.52,.08],[[152.5,20],1.43,.33],[[161.5,26],1.29,.9],[[166.5,34],1.16,.43],[[166.5,43],.72,0]]),E([0,.63,0,0],[[Ze,1.44,.13],[[152.5,37],1.36,.39],[[156.5,43],1.18,.36],[[162.5,49],.75,0]],!0),E([0,1,0,0],[[_e,1.43,.05],[[138.5,30],1.19,.04],[[143.5,40],1.32,.18],[[153.5,46],1.17,.5],[[163.5,51],.79,0]],!0),E([0,.23,0,0],[[Ge,1.5,.33],[[160.5,76],1.51,.62],[[157.5,91],1.18,.34],[[159.5,105],.77,0]],!0),E([0,.72,0,0],[[Ge,1.04,.09],[[170.5,76],1.09,.15],[pe,.7,0]],!0),E([0,0,1,0],[[[141,-23],1.78,0],[et,1.84,.72],[X,1.78,.9],[Qe,1.54,.76],[[174,100],1.47,.62],[Be,1.16,.25],[[199,129],.8,0]]),E([0,0,1,0],[[Qe,1.43,.77],[[151,92],1.46,.59],[[144,112],1.29,.51],[[148,140],.85,0]]),E([0,0,1,0],[[et,1.06,.51],[[145,61],1.02,.35],[[128,88],.75,0]],!0),E([0,0,1,0],[[X,1.26,.55],[[177,75],1.11,.4],[[191,92],.79,0]],!0),E([1,0,0,1],[[[102,-24],2.45,0],[[104,21],2.34,.64],[Ce,2.18,.95],[Te,2.25,.79],[de,1.81,.74],[Ee,1.5,.31],[Pe,1.6,.58],[pe,1.77,.8],[X,2.14,.78],[[158,6],2.05,.31],[[154,-24],1.89,0]]),E([1,0,0,.81],[[Ce,1.52,.78],[Ae,1.5,.61],[he,1.67,.88],[Ee,1.41,.42]]),E([1,0,0,.2],[[he,1.12,.55],[[148,72],1.04,.35],[X,1.22,.42]],!0),E([1,0,0,.6],[[Ae,1.29,.46],[[124,33],1.08,.5],[[111,3],.86,0]],!0),E([1,0,0,.81],[[de,1.21,.6],[Xe,1.13,.46],[[152,168],.76,0]]),E([1,0,0,.3],[[Xe,.74,.34],[[135,158],.52,0]],!0),E([1,0,0,1],[[Ee,1.09,.48],[Re,.95,.55],[[172,160],.67,0]]),E([1,0,0,1],[[Re,.68,.35],[[158,154],.49,0]],!0),E([1,0,0,.71],[[Pe,.98,.44],[Oe,.87,.36],[[190,145],.53,0]]),E([1,0,0,.8],[[pe,1.19,.61],[Be,1.06,.42],[[198,133],.67,0]]),E([1,0,0,.48],[[Be,.75,.32],[Oe,.81,.3]],!0),E([1,0,0,.19],[[Oe,.62,.23],[[176,147],.49,0]],!0),E([1,0,0,.37],[[Ce,1.17,.56],[[124,79],.96,.41],[he,1.18,.38]],!0),E([1,0,0,.61],[[X,1.33,.44],[[159,36],1.14,.53],[[149,18],.86,.38],[[137,-12],.61,0]],!0),E([1,0,0,.86],[[Te,1.56,.63],[[111,123],1.34,.46],[[122,161],.83,0]]),E([0,0,0,.18],[[Ae,1.53,.71],[[131,74],1.77,.85],[[129,96],1.75,.79],[de,1.42,.64]]),E([0,0,0,.24],[[X,1.65,.64],[[163,68],1.57,.83],[[166,85],1.48,.79],[Pe,1.26,.49]]),E([0,0,0,1],[[Te,1.21,.56],[he,1.32,.64],[[161,88],1.25,.77],[pe,1.42,.51]]),E([0,0,0,1],[[de,.9,.47],[[151,129],.85,.42],[Re,.71,.35]],!0)];Mt.map(e=>e.points);function Aa(e,t){const[[a,n],i,o]=e[t],[[l,r],c,s]=e[t+1],u=l-a,m=r-n,v=Math.hypot(u,m);function f(g){const[[y,w]]=e[Math.max(0,g-1)],[[b,B]]=e[Math.min(e.length-1,g+1)],k=b-y,z=B-w;return Math.max(-1.45,Math.min(1.45,(u*z-m*k)/Math.max(1,u*k+m*z)))}function p(g,y,w){if(g===0||g===e.length-1)return 0;const b=e[g-1],B=e[g],k=e[g+1],z=(F,M)=>(M[y]-F[y])/Math.hypot(M[0][0]-F[0][0],M[0][1]-F[0][1]),L=z(b,B),P=z(B,k);if(L*P<=0)return 0;const A=3*Math.min(Math.abs(L),Math.abs(P))/Math.hypot(1,1.45);return Math.sign(L)*Math.min(A,Math.abs(2*L*P/(L+P)))*v*Math.hypot(1,w)}const h=f(t),S=f(t+1);return[[a,n,u/v,m/v],[v,h,S],[i,c,o,s],[p(t,1,h),p(t+1,1,S),p(t,2,h),p(t+1,2,S)]]}function Ft(e,t="w",a="branch"){const n=o=>"vec"+o.length+"("+o.map(l=>l.toFixed(5)).join(",")+")";return`    vec4 path=vec4(0.);
`+e.slice(1).map((o,l)=>"    footSpan(path,uv,pixel,"+t+","+a+","+Aa(e,l).map(n).join(",")+");").join(`
`)}function Ra({points:e,visibility:t,fine:a}){return`  gain=${"dot(blend,vec4("+t.map(o=>o.toFixed(2)).join(",")+"))"+(a?"*style.y":"")};
  if(gain>.001){
${Ft(e)}
    // Combine distinct tributaries only after the contiguous tube has
    // been reconstructed. Absorption accumulates, relief blends smoothly.
    path*=gain;
    field+=vec4(path.x,path.y*path.yzw);
  }`}const Oa=`
void footSpan(inout vec4 field,vec2 uv,float pixel,float w,float branch,vec4 basis,vec3 curve,vec4 shape,vec4 rates){
  vec2 q=uv-basis.xy;
  float u=dot(q,basis.zw),v=dot(q,vec2(-basis.w,basis.z));
  if(abs(v)>curve.x*.39+23.||u< -23.||u>curve.x+23.)return;
  // Partition the tube at its common tangent planes. A sample exactly
  // at a shared knot receives half from either side, avoiding a raised
  // bead where two rounded segment caps would otherwise overlap.
  vec2 along=(vec2(u,curve.x-u)+vec2(v,-v)*curve.yz)*inversesqrt(1.+curve.yz*curve.yz);
  vec2 cover=smoothstep(vec2(-1.6),vec2(1.6),along);
  if(cover.x*cover.y==0.)return;
  float t=clamp(u/curve.x,0.,1.);
  float h=t*(1.-t)*mix(curve.y,-curve.z,t);
  float slope=(1.-2.*t)*mix(curve.y,-curve.z,t)-t*(1.-t)*(curve.y+curve.z);
  // Correct the chord projection toward the actual nearest point.
  t=clamp(t+((u-curve.x*t)+slope*(v-curve.x*h))/(curve.x*(1.+slope*slope)),0.,1.);
  h=t*(1.-t)*mix(curve.y,-curve.z,t);
  vec2 delta=vec2(u,v)-curve.x*vec2(t,h);
  float blend=t*t*(3.-2.*t);
  vec2 radiusDepth=mix(shape.xz,shape.yw,blend)
    +t*(1.-t)*mix(rates.xz,-rates.yw,t);
  float radius=radiusDepth.x*w;
  float superficial=radiusDepth.y;
  // Fine branches can rise independently without making the main stem
  // thicker. Keep both ends buried and leave common tangent cuts intact.
  float weak=1.-smoothstep(.50,.86,superficial);
  superficial+=branch*weak*.46*smoothstep(.03,.44,superficial);
  radius*=1.-.15*branch;
  // A wider, weaker optical footprint survives after the surface crest
  // has disappeared. Unitless approximation to depth-dependent scattering.
  float coverDepth=1.-superficial;
  vec2 widths=vec2(1.25*radius+1.7+1.55*coverDepth,radius+.74+coverDepth);
  vec2 blurred=widths*widths+pixel*pixel;
  float dist2=dot(delta,delta);
  vec2 weight=widths*inversesqrt(blurred)*exp(-dist2/blurred);
  vec2 part=weight*(cover.x*cover.y*superficial)*vec2(.77,.21+.79*superficial);
  // Resolve the slope across the vessel in its local frame. Depth and
  // endpoint fades modulate the amplitude without raising seams at knots.
  vec2 radial=vec2(dot(delta,vec2(basis.z,-basis.w)),dot(delta,basis.wz));
  field+=vec4(part,(-2.*part.y/blurred.y)*radial);
}
float footRampSlope(float a,float b,float x){
  float t=clamp((x-a)/(b-a),0.,1.);
  return 6.*t*(1.-t)/(b-a);
}
vec3 footVessels(vec3 q,vec3 controls,float side,float pixel,vec2 style,vec2 variation,out vec2 gradient){
  float pattern=3.*style.x;
  vec4 blend=1.-smoothstep(vec4(0.),vec4(1.),abs(vec4(0.,1.,2.,3.)-pattern));
  vec2 uv=vec2(q.x,q.z-.47*(q.y-40.));
  float distal=1.-smoothstep(116.,165.,uv.y);
  float proximal=smoothstep(-12.,79.,uv.y);
  // Columns of warp are the gradients of the two warped coordinates.
  // Propagate both through the graph so a slanted vein catches the key
  // on the correct side, including under a reflected left/right chart.
  float dd=-footRampSlope(116.,165.,uv.y);
  float dp=footRampSlope(-12.,79.,uv.y);
  mat2 warp=mat2(1.,-.75*controls.x*dd,0.,1.-.8*controls.y*(dd*proximal+dp*distal));
  uv-=controls.xy*vec2(.25+.75*distal,.2+.8*distal*proximal);
  // Warp the entire graph together. Low frequency changes the course and
  // successive, weaker bands perturb local curvature without breaking joins.
  vec2 phase=vec2(side*2.71,side*1.42)+pattern*vec2(1.51,-2.09);
  // Keep the direction of the long channels. Short waves would put
  // equally prominent bends at every junction and crimp the highlights.
  float angle=.039*uv.y+.83*side;
  float swing=2.6*(blend.y-blend.z);
  warp[0]+=swing*(.039*cos(angle)*distal*warp[1]+vec2(0.,sin(angle)*dd));
  uv.x+=swing*sin(angle)*distal;
  angle=.05*uv.x+side;
  warp[1]+=3.4*blend.w*(-.05*sin(angle)*proximal*warp[0]+vec2(0.,cos(angle)*dp));
  uv.y+=3.4*blend.w*cos(angle)*proximal;
  vec2 wave=uv.yx*vec2(.056,.051)+uv*.021+phase;
  vec2 scale=vec2(2.6,2.1)*cos(wave);
  warp*=mat2(1.+.021*scale.x,.056*scale.x,.051*scale.y,1.+.021*scale.y);
  uv+=vec2(2.6,2.1)*sin(wave);
  wave=uv*vec2(.09,.076)-uv.yx*.096-phase.yx;
  scale=vec2(.68,.53)*cos(wave);
  warp*=mat2(1.+.09*scale.x,-.096*scale.x,-.096*scale.y,1.+.076*scale.y);
  uv+=vec2(.68,.53)*sin(wave);
  // Slant the network as a unit so forks remain connected.
  warp[0]+=1.85*variation.y*footRampSlope(54.,102.,uv.y)*warp[1];
  uv.x-=variation.y*(1.-1.85*smoothstep(54.,102.,uv.y));
  float branch=variation.x*smoothstep(2.,18.,uv.y)*(1.-smoothstep(63.,94.,uv.y));
  float w=controls.z*(1.+.095*sin(uv.x*.073-uv.y*.087+side));
  vec4 field=vec4(0.);
  float gain;
${Mt.map(Ra).join(`
`)}
  field.y=sqrt(field.y);
  float depth=.83+.19*cos(.082*uv.x+.069*uv.y+side)+.10*sin(.153*uv.x-.047*uv.y);
  // Different sections of the circuit are superficial on the two feet.
  float buried=side>0.?footGauss((uv.x-158.)/16.)*footGauss((uv.y-110.)/22.):
                       footGauss((uv.x-115.)/14.)*footGauss((uv.y-93.)/22.);
  // Suppress the opposite margin and bury short spans of the network.
  // A deeper vessel loses relief much faster than it loses coloration.
  float across=smoothstep(119.,176.,uv.x);
  float dominant=mix(1.-across,across,blend.z);
  float flank=mix(1.,.53+.62*dominant,blend.y+blend.z);
  float burial=footGauss((uv.y-74.+11.*sin(.18*uv.x+pattern))/13.);
  depth*=mix(1.-.77*buried,flank*(1.-.48*burial),1.-blend.x);
  // Expose a short crest on the inner instep and let the lower part
  // disappear under the skin before the knuckles.
  float crest=footGauss((uv.y-60.-side*6.)/36.);
  depth=mix(depth,.78+.34*crest+.105*sin(.11*uv.x+.074*uv.y+side),blend.y);
  // A steeply pointed ankle stretches the proximal chart along the shin.
  // Sink the relief before that bend, leaving some diffuse color visible.
  depth=min(depth,1.18)*mix(.16,1.,smoothstep(-6.,31.,uv.y));
  // Chain rule for the square root of the sum of squared path heights.
  gradient=warp*field.zw*(depth*depth/max(.0001,field.y));
  return vec3(field.xy*vec2(.25+.78*depth,depth*depth),depth);
}
`;function Ba(e,t,a,n,i){const o=(l,r=0)=>Number.isFinite(l)?Math.max(r,Math.min(1,l*.01)):0;if(i?.set(o(t?.left?.studySkin),o(t?.right?.studySkin)),a?.set(o(t?.left?.toeMatte),o(t?.right?.toeMatte)),n)for(const[l,r]of ia.entries()){const c=r+"JointRelief";n[l].set(o(t?.left?.[c]),o(t?.right?.[c]))}return e.set(o(t?.left?.matte),o(t?.left?.rose,-1),o(t?.right?.matte),o(t?.right?.rose,-1))}const Ga=`
uniform vec4 footFinish;
uniform vec2 toeMatte,studySkin;
uniform float footLayer;
uniform vec2 toeJoints[5];
varying vec4 vFootField,vFootVein;
varying vec4 vFootStyle;
varying vec4 vFootRelief;
float footGauss(float x){return exp(-x*x);}
${Qt}
${ea}
${ta}
${Oa}
// The same millimetre chart is used by the instep and the vessel paths.
// Its dimensionless slope feeds both the live normal and UV baking passes.
vec3 footSlope(vec2 gradient,float side){
  return vec3(side*gradient.x,-.47*gradient.y,gradient.y);
}
// Each toe has a short dorsal depression, a rounded shoulder and a pair
// of shallow creases. Evaluate the slopes in the rest skin so they follow
// the hinges. No horizontal color stroke or baked direction of lighting.
vec2 jointSlope(vec3 q,float pixel,float textureNoise,float compression,float side){
  if(q.z<125.||q.y<9.||q.y>33.||pixel>=2.)return vec2(0.);
  vec2 gain;
  vec3 center;
  float scale,skew;
  if(q.x<154.){
    gain=toeJoints[0];center=vec3(137.,23.,182.);scale=1.33;skew=.24;
  }else if(q.x<175.){
    gain=toeJoints[1];center=vec3(166.6,17.,183.);scale=1.;skew=.10;
  }else if(q.x<189.){
    gain=toeJoints[2];center=vec3(182.5,16.9,171.);scale=.84;skew=.32;
  }else if(q.x<201.){
    gain=toeJoints[3];center=vec3(194.7,16.,156.);scale=.72;skew=.41;
  }else{
    gain=toeJoints[4];center=vec3(205.6,15.4,138.);scale=.60;skew=.18;
  }
  float strength=side>0.?gain.x:gain.y;
  if(strength<=0.)return vec2(0.);
  vec3 d=(q-center)/scale;
  float mask=smoothstep(-4.,0.,d.y)*(1.-smoothstep(5.,7.,abs(d.x)))
    *(1.-smoothstep(8.,11.,abs(d.z)));
  if(mask<=0.)return vec2(0.);
  // Two flanking transitions around the joint. The narrower transverse
  // creases use their own curved axes and fade first at a distance.
  vec2 t=d.xz;
  vec2 joint=-dorsalSection(t,vec2(.14,-2.1),vec2(3.3,5.35),vec2(.13,0.)).yz
    +.48*dorsalSection(t,vec2(3.4,-3.2),vec2(2.45,5.8),vec2(.2,0.)).yz
    -.42*dorsalSection(t,vec2(-2.4,-2.5),vec2(2.85,5.88),vec2(.14,0.)).yz;
  vec2 u=t.yx+vec2(.14*textureNoise,0.);
  vec2 crease=-.36*dorsalSection(u,vec2(.44,-.5),vec2(.94,5.07),vec2(-skew,.038)).zy
    -.14*dorsalSection(u,vec2(-1.81,1.),vec2(.79,3.9),vec2(.17-skew,.018)).zy;
  float footprint=pixel/scale;
  float folds=(.87+.34*clamp(compression,0.,1.))*(1.-smoothstep(.39,1.36,footprint));
  return strength*mask*((1.-smoothstep(1.15,2.,footprint))*joint+folds*crease);
}
void footSkin(inout SkinSample s,vec3 p,inout float specular,out float recess){
  recess=0.;
  vec3 q=1000.*vec3(abs(p.x),p.yz);
  float pixel=length(fwidth(q))*.55;
  if(p.y>.205)return;
  vec4 detail=p.x>0.?dorsalLeft:dorsalRight;
  vec4 crest=p.x>0.?crestLeft:crestRight;
  if(dot(abs(vFootField)+abs(vFootVein)+abs(vFootRelief)+detail,vec4(1.))+crest.w<.0001)return;
  float x=q.x,y=q.y,z=q.z;
  // Signed residuals in the native split UVs. The ankle chart occupies
  // the last quarter of the layer. The lower islands are enlarged for
  // the digital rays. Zero confidence is neutral in both channels.
  float fit=(p.x>0.?studySkin.x:studySkin.y)*skinMask()*(1.-smoothstep(133.,200.,y));
  float digital=0.,cap=0.;
  if(fit>0.){
    // Follow the metatarsal arc. The tip band wraps further under the
    // pads, leaving the proximal joints and dorsal instep cooler.
    float lateral=max(0.,x-146.);
    float ray=z+lateral*(.24+.007*lateral);
    digital=smoothstep(112.,168.,ray)*(1.-smoothstep(36.,60.,y));
    cap=smoothstep(163.,204.,ray+max(0.,15.-y)*.76)*digital;
  }
  if(fit>0.&&footLayer>=0.){
    vec2 uv=vec2(2.*vNativeUV.x-1.,vNativeUV.y);
    if(nativeTiles)uv.y=1.-uv.y;
    else if(uv.y<1./3.)uv=vec2(.5+3.*(uv.x-.5),2.5*uv.y);
    else uv.y=.75+.75*(uv.y-1./3.);
    vec4 local=texture(customLayers,vec3(uv,footLayer))-128./255.;
    // Fade broad cool chroma over the small nail folds, keeping all
    // measured luminance detail there and the full instep variation.
    float value=dot(local.rgb,vec3(.299,.587,.114));
    vec3 pigment=mix(local.rgb,vec3(value),.28*digital+.37*cap);
    s.pigment*=exp(fit*pigment*vec3(.50,.60,.64));
    s.height+=.226*fit*local.a;
    s.rough-=.046*fit*local.a;
  }
  // Preserve the character's overall complexion and response to local
  // controls. Give the joint shoulders a narrower, wetter reflection
  // than the instep or sole, without stamping a highlight on the skin.
  if(fit>0.){
    float pulp=digital*(1.-smoothstep(7.,20.,y));
    float sole=1.-smoothstep(3.,15.,y);
    float wet=clamp(.64+.19*digital-.46*sole-.25*pulp,0.,1.);
    float grain=clamp(s.variation.x+.65*s.variation.y,-.36,.36);
    s.rough=mix(s.rough,.43+.068*sole+.027*digital+.32*(s.rough-.49)+.048*grain,fit);
    s.oil=mix(s.oil,.435*wet+.26*s.oil-.105*grain,fit);
    s.relief.slope*=1.-.34*fit;
    s.height*=1.-.30*fit;
  }
  vec3 form=dorsalHeight(q,pixel,detail);
  vec4 wall=lateralProfile(q,pixel,crest.w);
  float rise=form.x+wall.x;
  s.relief.slope+=wall.yzw*vec3(sign(p.x),1.,1.);
  // Approximate the blocked solid angle from the depth below the
  // surrounding wall, using a soft 2.4 mm horizon radius. A convex
  // shoulder stays open. Apply visibility only in the lighting pass.
  float depth=max(0.,-wall.x);
  recess=1.-1./(1.+.174*depth*depth);
  s.relief.slope+=footSlope(form.yz,sign(p.x));
  // Reuse the filtered, irregular complexion already sampled on the
  // rest mesh. A periodic pigment function reads as stripes on the instep.
  float fleck=clamp(2.4*s.variation.x,-1.,1.);
  float mottling=clamp(.73*fleck+1.18*s.variation.y,-1.,1.);
  // Work relative to the existing complexion, before applying local
  // flushing and vessel contrast. Both controls taper out at the ankle.
  float luma=dot(s.pigment,vec3(.2126,.7152,.0722));
  s.pigment=max(vec3(0.),mix(vec3(luma),s.pigment,1.+.63*vFootRelief.w))*exp2(vFootRelief.z);
  float warm=clamp(vFootField.x,-1.4,1.65);
  s.pigment*=1.+max(warm,0.)*vec3(.071,-.204,-.164)+min(warm,0.)*vec3(-.02,-.145,-.097);
  if(fit>0.){
    // The capillary bed sits under the surface finish. Pressure empties
    // the loaded pad and its warmth gradually returns after release.
    float pulp=1.-smoothstep(6.,24.,y);
    float perfusion=clamp(.82+.28*warm+.09*mottling,.38,1.16);
    float band=cap*(.69+.40*pulp);
    vec3 blood=vec3(.079,-.094,-.119)*digital+vec3(.068,-.142,-.135)*band;
    s.pigment*=exp(fit*perfusion*blood);
  }
  // Separate pink capillary patches from the smaller pigment grain.
  // The two scales are filtered in the rest chart so neither slides
  // when the foot swings. Keep flushed regions from becoming flat red.
  float cloud=clamp(3.3*s.variation.x-1.1*s.variation.y,-1.,1.);
  float flush=.24*cloud*vFootField.y*(.38+.62*smoothstep(.0,.84,max(warm,0.)));
  s.pigment*=exp(mottling*vFootField.y*vec3(.092,.124,.133)+flush*vec3(.071,-.102,-.078));
  s.oil=clamp(s.oil+.036*flush,0.,.94);
  float plantar=1.-smoothstep(3.,18.,y);
  s.rough=clamp(s.rough+vFootField.w*(.123*plantar-.052+.073*fleck),.1,.96);
  // Slightly lower absorption on stretched, exposed skin. The height
  // field supplies the moving highlight, never a fixed white stripe.
  float exposed=smoothstep(.09,.98,rise);
  s.pigment*=exp(crest.z*exposed*vec3(.111,.159,.173));
  float stretch=crest.z*smoothstep(0.,2.6,wall.x);
  s.pigment*=exp(stretch*vec3(.155,.216,.265));
  s.rough-=.030*clamp(rise,0.,1.);
  if(vFootVein.w>.001&&pixel<5.){
    vec2 gradient;
    vec3 vessel=footVessels(q,vFootVein.xyz,sign(p.x),pixel,vFootStyle.xy,crest.xy,gradient);
    float coverage=vFootVein.w*(1.-smoothstep(2.,5.,pixel));
    vessel.xy*=coverage;
    // Absorption is broad and faint. The narrower raised surface uses
    // the skin's own finish and receives the moving studio lights.
    // Buried blood attenuates long wavelengths preferentially. Keep the
    // shallowest crests closer to the surrounding skin tone.
    vec3 extinction=mix(vec3(.153,.068,.047),vec3(.102,.078,.069),smoothstep(.38,1.18,vessel.z));
    float absorb=vessel.x*vFootStyle.w;
    s.pigment*=exp(-extinction*absorb/(1.+.31*absorb));
    float ridge=vessel.y*vFootStyle.z;
    // A 1.407 mm height scale, with a saturating response at junctions.
    float taper=1./(1.+.50*ridge);
    float relief=1.407*coverage*vFootStyle.z*taper*taper;
    s.relief.slope+=relief*footSlope(gradient,sign(p.x));
    float shallow=crest.z*smoothstep(.09,.76,ridge);
    s.pigment*=exp(shallow*vec3(.118,.169,.19));
    s.rough-=.023*shallow;
  }
  // The coarse mesh response remains active at larger distances.
  s.rough=max(.10,s.rough-.016*min(vFootRelief.x,1.));
  // A dry surface broadens the main lobe and reduces the narrow oil
  // reflection. Preserve local roughness differences from the skin tile.
  float ridge=p.x>0.?ankleGain.x:ankleGain.y;
  if(ridge>0.&&z<150.)s.height+=ridge*ankleHeight(q);
  vec2 finish=(p.x>0.?footFinish.xy:footFinish.zw)*skinMask()*(1.-smoothstep(153.,200.,y));
  s.rough=min(.96,s.rough+.145*finish.x);
  s.oil*=1.-.89*finish.x;
  // Match the metatarsal arc. Let dry tips diffuse a broad window
  // reflection without changing the skin color or the nail material.
  float toes=(p.x>0.?toeMatte.x:toeMatte.y)*smoothstep(117.,161.,z+.48*(x-150.))
    *(1.-smoothstep(40.,80.,y))*skinMask();
  s.rough=min(.96,s.rough+.13*toes);
  s.oil*=1.-.90*toes;
  specular*=1.-.78*toes;
  // Target the instep, leaving the warmer toe pads and ankle alone.
  float instep=footGauss((z-119.)/59.)*smoothstep(8.,28.,y);
  s.pigment*=exp(finish.y*instep*vec3(.126,-.091,-.055));
  if(vFootRelief.y>.001){
    // Two short, diverging creases localized to the outer ball, only
    // during flexion. Leave the long surface between the tendons clear.
    vec3 u=q-vec3(192.,22.,106.);
    float offset=u.z+.15*u.x+.28*u.y+.007*u.x*u.x+.36*fleck;
    float fold=footGauss(offset/1.3)*footGauss(u.x/13.)
      +.56*footGauss((offset-5.+.29*u.x)/.93)*footGauss((u.x-5.)/8.);
    float gain=vFootRelief.y*footGauss(u.y/13.)*(1.-smoothstep(1.,2.6,pixel));
    s.height-=4.1*gain*fold;
    s.pigment*=1.-min(.35,.22*gain*fold);
  }
  vec2 joint=jointSlope(q,pixel,fleck,vFootField.z,p.x);
  s.relief.slope+=vec3(sign(p.x)*joint.x,0.,joint.y);
  // Only compressed dorsal skin bunches into small folds. No transverse
  // stroke through the relaxed toes, even with flexion lines turned up.
  if(vFootField.z>.6&&z>122.&&pixel<1.4){
    vec2 u=q.xz-vec2(135.,181.);
    vec2 v=q.xz-vec2(180.,158.);
    float fold=footGauss(u.x/5.9)*footGauss((u.y+.13*u.x+.031*u.x*u.x+.55*fleck)/1.1)
      +.52*footGauss(v.x/3.4)*footGauss((v.y+.51*v.x+.38*fleck)/.86);
    float depth=fold*smoothstep(.60,1.54,vFootField.z)*smoothstep(12.,21.,y);
    s.height-=1.8*depth*(1.-smoothstep(.35,1.4,pixel));
  }
}
`,tt=[8,0],at=[7,16],it=[.5,36],ot=[-17,23],st=[15,33],Z=(e,...t)=>({weight:e,points:t}),_a=[Z("central",[[4,-46],1.45,0],[[4,-22],1.58,.81],[tt,1.45,.66],[at,1.58,.85],[it,1.21,.7],[[-1,51],1.03,.52],[[1,74],.65,0]),Z("central",[at,1.14,.31],[st,1.27,.62],[[19,47],.94,.34],[[20,70],.64,0]),Z("lateral",[[-25,-42],1.45,0],[[-24,-4],1.34,.25],[ot,1.13,.32],[[-21,48],.95,.43],[[-19,75],.62,0]),Z("lateral",[ot,.91,.16],[[-9,32],1,.26],[it,.88,.17]),Z("central",[tt,1,.21],[[17,-13],.98,.29],[[19,-38],.72,0]),Z("lateral",[st,.89,.18],[[26,25],1.18,.26],[[30,8],.86,0])];function Ia({points:e,weight:t}){return`  {
${Ft(e,"width","0.")}
    path*=${t};
    path*=path;
    field+=path.xy*path.xy;
  }`}const Va=`
void handVessels(inout SkinSample s,vec2 uv,float side,float pixel,float mask,vec4 settings){
  if(mask<=0.||settings.x+settings.y<=0.||pixel>=5.)return;
  mask*=smoothstep(-46.,-23.,uv.y)*(1.-smoothstep(55.,75.,uv.y))*(1.-smoothstep(2.,5.,pixel));
  if(mask<=0.)return;
  // The broad collecting path is visible through a thicker layer over
  // the metacarpals. The extra attenuation follows the swept vein chart.
  float cover=footGauss((uv.y-38.)/17.)*footGauss((uv.x-6.)/15.);
  float layoutMix=settings.w-.5;
  float distal=smoothstep(17.,72.,uv.y);
  uv.x-=layoutMix*mix(24.,4.,distal);
  uv+=vec2(1.85,1.43)*sin(.047*uv.yx+.028*uv+side*vec2(1.3,2.3)+layoutMix*4.);
  uv+=vec2(.61,.55)*sin(.141*uv.yx-.061*uv-side+layoutMix*6.);
  float width=settings.z*(1.+.09*sin(.137*uv.y-.08*uv.x+side));
  float central=.61+.39*smoothstep(-.48,-.07,layoutMix);
  float lateral=.48+.92*(1.-smoothstep(-.5,.01,layoutMix))+.27*smoothstep(.19,.5,layoutMix);
  vec2 field=vec2(0.);
${_a.map(Ia).join(`
`)}
  field=sqrt(sqrt(field));
  // Buried segments retain a diffuse color after the skin above them
  // flattens. Attenuate reflected light, never add blue to the albedo.
  float crest=.80+.17*sin(.090*uv.y+.074*uv.x+side)+.09*sin(.164*uv.y-.051*uv.x);
  vec3 extinction=mix(vec3(.32,.110,.066),vec3(.285,.146,.117),crest);
  extinction*=1.+cover*vec3(.40,1.15,.72);
  float absorb=mask*settings.x*field.x*(.55+.5*crest);
  s.pigment*=exp(-extinction*absorb);
  float ridge=mask*settings.y*field.y*crest*crest;
  // One studio height unit is 0.105 mm.
  s.height+=6.2*ridge/(1.+.45*ridge);
}
`,Lt=[-.148,.014,.145],zt=[.012,-.351,-.334],nt=e=>"vec3("+e.join(",")+")",ja=`
const vec3 handUndertone=${nt(Lt)};
const vec3 handBlood=${nt(zt)};
`;function co(e,t,a){const n=(t?.saturation??0)*.0077,i=2**((t?.lightness??0)*.01),o=(t?.cool??0)*.01,l=.2126*e.r+.7152*e.g+.0722*e.b,r=(c,s)=>Math.max(0,c+(c-l)*n)*i*Math.exp(Lt[s]*o+zt[s]*a);return e.setRGB(r(e.r,0),r(e.g,1),r(e.b,2))}const Ua=`
${ja}
${Va}
// Split dense capillary color into the surface tint and the extra
// attenuation on a grazing path through the flushed tissue.
float handBloodDepth=0.;
float thumbDensity=0.;
void handSkin(inout SkinSample s,vec3 p){
  vec2 uv=vFootVein.xy;
  float pixel=.55*length(fwidth(uv));
  if(p.y<.45||abs(p.x)<.22||dot(abs(vFootField)+abs(vFootRelief)+abs(vFootStyle),vec4(1.))<.00001)return;
  float luma=dot(s.pigment,vec3(.2126,.7152,.0722));
  s.pigment=max(vec3(.0),mix(vec3(luma),s.pigment,1.+.77*vFootRelief.w))*exp2(vFootRelief.z);
  s.pigment*=exp(vFootRelief.y*handUndertone);
  // Capillary color is strongest beside and just beyond a joint. Pigment
  // variation changes its density without drawing a continuous red band.
  float fleck=clamp(2.5*s.variation.x-1.4*s.variation.y,-1.,1.);
  float cloud=clamp(1.7*s.variation.y+.87*s.variation.x,-1.,1.);
  float warm=clamp(vFootField.x,-1.,4.5)*(1.+.31*vFootField.y*fleck);
  handBloodDepth=.84*max(0.,warm-.91);
  warm-=handBloodDepth;
  vec3 transmission=max(0.,warm-1.)*vec3(.06,0.,-.055);
  s.pigment*=exp(warm*handBlood+transmission+vFootField.y*(cloud*vec3(.107,.146,.153)+fleck*vec3(.018,-.046,-.035)));
  float shine=vFootField.w*(1.+.19*fleck);
  s.rough=clamp(s.rough-.124*shine,.16,.96);
  s.oil=clamp(s.oil+.24*shine,0.,.94);
  thumbDensity=max(0.,-vFootStyle.w);
  handVessels(s,uv,sign(p.x),pixel,vFootVein.w,max(vec4(0.),vFootStyle.xzyw));
  // The coarse mesh raises the whole joint. Resolve the smaller radius
  // of the extensor hood between adjacent vertex rings as a height field.
  // Both slopes converge on the shaft instead of leaving a hard step.
  float hood=max(0.,-vFootVein.w);
  if(hood>0. && pixel<4.){
    float d=vFootVein.z;
    float shoulder=sqrt(d*d+21.5)-sqrt(d*d+1.+.38*pixel*pixel);
    s.height+=4.3*shoulder*hood*(1.-smoothstep(1.8,4.,pixel));
  }
  float crease=vFootField.z;
  if(crease>.005&&pixel<1.5){
    float d=vFootVein.z+.19*fleck;
    float fold=footGauss(d/.59)+.43*footGauss((d+2.65+.26*cloud)/.46);
    float depth=crease*fold*(1.-smoothstep(.4,1.5,pixel));
    s.height-=1.1*depth;
    s.pigment*=1.-.13*depth;
  }
}
`;function Na(){const e={...Gt("Face","Body"),slotGains:{value:new j(1,1,1,1)}};function t(a){Ue(e,"Face",a),Ue(e,"Body",a);const n=Ne(a,"Face"),i=Ne(a,"Body");e.slotGains.value.set(n?.roughGain??1,n?.specGain??1,i?.roughGain??1,i?.specGain??1)}return{uniforms:e,update:t}}const qa=`
uniform vec4 tintFace,tintBody,finishFace,finishBody,slotGains;
void materialInstance(inout SkinSample s,inout MakeupSample m){
  bool body=vTileUV.x>=.5;
  vec4 tint=body?tintBody:tintFace;
  if(tint.a<=0.)return;
  vec4 param=body?finishBody:finishFace;
  vec2 gain=body?slotGains.zw:slotGains.xy;
  if(tint.x>=0.)s.pigment=mix(s.pigment,tint.xyz*mix(vec3(1.),s.pigment,param.w),tint.a);
  float rough=param.x<0.?s.rough:param.x;
  s.rough=mix(s.rough,clamp(rough*gain.x,.025,1.),tint.a);
  if(param.y>=0.)m.metal=mix(m.metal,param.y,tint.a);
  float spec=param.z<0.?m.specular:param.z*2.;
  m.specular=mix(m.specular,clamp(spec*gain.y,0.,4.),tint.a);
}
`;function uo(e,t){if(!e?.isSpotLight||!e.castShadow||!Number.isFinite(t)||t<=0)return 0;const{camera:a,focus:n}=e.shadow,i=2*Math.tan(e.angle*n);return 5e-4*Math.min(la,t)*(1/a.near-1/a.far)/i}const Wa=`
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF_SOFT) && !defined(USE_REVERSED_DEPTH_BUFFER) && NUM_SPOT_LIGHT_SHADOWS == 1 && NUM_DIR_LIGHT_SHADOWS == 0
#define CLOSE_KEY_DISK
uniform float keyDiskScale;
float diskVisibility=1.;
vec2 receiverSlope;
void prepareKeyDisk(vec4 clip){
  // Compute the receiver plane before branching on per-fragment visibility.
  vec3 p=clip.xyz/max(clip.w,.00001);
  vec3 dx=dFdx(p),dy=dFdy(p);
  float det=dx.x*dy.y-dy.x*dx.y;
  vec2 slope=vec2(dx.z*dy.y-dy.z*dx.y,dx.x*dy.z-dy.x*dx.z);
  receiverSlope=clamp(slope*sign(det)/max(abs(det),1.e-12),vec2(-.25),vec2(.25));
}
float keyDiskShadow(sampler2D depths,vec2 size,float strength,float bias,float unusedRadius,vec4 clip){
  if(clip.w<=0.)return 1.;
  vec3 p=clip.xyz/clip.w;
  p.z+=bias;
  if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return 1.;

  // Share 36 texels between Three's 3x3 PCF Soft footprint and a 5x5
  // footprint. Fractional border weights keep both fixed to the shadow grid.
  vec2 pixel=p.xy*size;
  vec2 f=fract(pixel+.5);
  vec2 origin=pixel-f;
  vec2 slope=receiverSlope/size;
  vec3 sum=vec3(0.);
  for(int j=-2;j<=3;j++)for(int i=-2;i<=3;i++){
    vec2 offset=vec2(i,j),d=offset-f;
    vec2 a=saturate(2.-abs(d)),b=saturate(3.-abs(d));
    float dz=p.z-unpackRGBAToDepth(texture2D(depths,(origin+offset)/size));
    float gap=dz+dot(slope,d);
    float blocker=b.x*b.y*(gap>0.?1.:0.);
    sum+=vec3(a.x*a.y*(dz>0.?1.:0.),blocker,blocker*max(0.,gap));
  }

  // Match the additional per-axis variance of a disk (r²/4). The two
  // box variances differ by 4/3 texel². Clamp at the larger footprint so
  // nearby contacts stay tight without a second shadow pass or jitter.
  float radius=keyDiskScale*size.y*sum.z/max(.00001,sum.y);
  float blend=saturate(radius*radius*(3./16.));
  diskVisibility=1.-strength*mix(sum.x/9.,sum.y/25.,blend);
  return diskVisibility;
}
#else
#define keyDiskShadow getShadow
#endif
`,rt="#include <shadowmap_pars_fragment>",Ha="#include <lights_fragment_begin>",$a=`
#ifdef CLOSE_KEY_DISK
  prepareKeyDisk(vSpotLightCoord[0]);
#endif
`+Ut.lights_fragment_begin.replace("getShadow( spotShadowMap[ i ]","keyDiskShadow( spotShadowMap[ i ]");function Ka(e){const t={value:0},a=ca(e);function n(o,l){a.update(l),o>0!=t.value>0&&(o>0?e.defines.USE_KEY_DISK=1:delete e.defines.USE_KEY_DISK,e.needsUpdate=!0),t.value=o}function i(o){o.uniforms.keyDiskScale=t,t.value>0&&(o.fragmentShader=o.fragmentShader.replace(rt,rt+`
`+Wa).replace(Ha,$a)),a.compile(o)}return{update:n,compile:i}}const Dt={Epic:100,High:70,Medium:50},ee=Object.keys(Dt);function Ya(e){const t=e==="Epic",a=e!=="Medium";return{bPreviewingScreenPercentage:!0,PreviewScreenPercentage:Dt[e],bDynamicShadows:a,bTransmissionForAllLights:a,bSubsurfaceScattering:a,bGlobalIllumination:t,bLumenGlobalIllumination:t,bLumenReflections:t,bTemporalAA:!0,bDepthOfField:!0,bTonemapper:!0}}const Ja={AutoExposureMethod:"Manual",AutoExposureBias:0,AutoExposureApplyPhysicalCameraExposure:!1,BloomIntensity:0,LensFlareIntensity:0,VignetteIntensity:0,BlueCorrection:0,ExpandGamut:0,ToneCurveAmount:1,MotionBlurAmount:0,MotionBlurMax:0,PathTracingMaxBounces:4},Xa={AutoExposureBias:[-15,15],BloomIntensity:[0,8],LensFlareIntensity:[0,16],VignetteIntensity:[0,1],BlueCorrection:[0,1],ExpandGamut:[0,1],ToneCurveAmount:[0,1],MotionBlurAmount:[0,1],MotionBlurMax:[0,100],PathTracingMaxBounces:[1,128]},Za={fstop:0,focus:0},Qa={fstop:[0,32],focus:[0,1e4]},ei=(e,[t,a])=>Math.max(t,Math.min(e,a));function Me(e){const t=ee[e];return{name:t??"NewProfile",flags:Ya(t??"Medium"),post:{...Ja},optics:{...Za}}}function ti(e="Epic"){return{selected:Math.max(0,ee.indexOf(e)),profiles:ee.map((t,a)=>Me(a))}}const ke=e=>e>=0&&e<ee.length,Tt=e=>e?.studio?null:e?.profiles?.[e.selected]??null;function ai(e,t){let a=e,n=1;for(;t.some(i=>i.name===a);)a=e+"_"+n++;return a}function fo(e,t,a){const{profiles:n,selected:i}=e,o=n[i];switch(t){case"select":if(!Number.isInteger(a)||!n[a])throw Error("Unknown rendering profile");e.selected=a;break;case"reset":if(!ke(i))throw Error("Choose a built-in profile to reset.");n[i]=Me(i);break;case"remove":if(ke(i))throw Error("Built-in profiles cannot be removed.");n.splice(i,1),e.selected=0;break;case"clone":case"add":{const l=t==="clone"?structuredClone(o):Me(-1);l.name=ai(t==="clone"?o.name+"_Clone":l.name,n),n.push(l),e.selected=n.length-1;break}case"rename":{if(ke(i))throw Error("Built-in profile names are reserved.");const l=typeof a=="string"?a.trim():"";if(!l||l.length>120)throw Error("Enter a profile name of 1 to 120 characters.");if(ee.includes(l))throw Error("Epic, High and Medium are reserved profile names.");o.name=l;break}default:throw Error("Unknown profile operation")}return Tt(e)}function po(e){if(!e||!Array.isArray(e.profiles)||e.profiles.length<3)throw Error("Invalid rendering profile list");const t=ti();for(let a=0;a<e.profiles.length;a++){const n=e.profiles[a],i=Me(a);if(!n||typeof n!="object"||typeof n.name!="string"||!n.name.trim()||n.name.length>2048)throw Error("Invalid profile name");!ke(a)&&!ee.includes(n.name)&&(i.name=n.name);for(const[o,l]of[["flags",{PreviewScreenPercentage:[1,400]}],["post",Xa],["optics",Qa]])for(const[r,c]of Object.entries(i[o])){const s=n[o]?.[r];if(s!==void 0){if(typeof s!=typeof c||typeof s=="number"&&!Number.isFinite(s))throw Error("Invalid rendering option "+r);if(l[r]){const u=ei(s,l[r]);i[o][r]=["PreviewScreenPercentage","PathTracingMaxBounces"].includes(r)?Math.round(u):u}else typeof c=="boolean"&&(i[o][r]=s)}}t.profiles[a]=i}return Number.isInteger(e.selected)&&t.profiles[e.selected]&&(t.selected=e.selected),e.studio===!0&&(t.studio=!0),t}function ho(e,t,a,n,i=!1){const o=!i&&a?.flags.bPreviewingScreenPercentage?a.flags.PreviewScreenPercentage/100:1,l=Math.min(o,n/Math.max(1,e,t),Math.sqrt((i?24:10)*1e6/Math.max(1,e*t)));return[Math.max(1,Math.round(e*l)),Math.max(1,Math.round(t*l))]}let lt=0,me;async function ii(){const e=await fetch("/humanoit/app/studio/micro-normal.bin"),t=new Uint8Array(await e.arrayBuffer());if(!e.ok||t.length!==1024*1024*4)throw Error("Invalid baked skin micro-normal map");const a=new le(t,1024,1024,Le);return a.name="Pore slopes • cavity • second moment",a.wrapS=a.wrapT=Fe,a.generateMipmaps=!0,a.magFilter=te,a.minFilter=ce,a.anisotropy=4,a.needsUpdate=!0,a}async function oi(){me??=ii().catch(a=>{throw me=null,a});const e=await me;lt++;let t=!1;return{texture:e,release(){t||(t=!0,--lt===0&&(me=null,e.dispose()))}}}const si=`
uniform sampler2D skinMicro;
struct MicroSample {vec3 slope;float cavity;float variance;float fade;};
MicroSample skinNormals(vec3 p,float scale,float amount){
  vec3 dx=dFdx(p),dy=dFdy(p);
  float footprint=max(length(dx),length(dy))/scale;
  float fade=1.-smoothstep(.00038,.0012,footprint);
  MicroSample m;
  m.slope=vec3(0.);
  m.cavity=0.;
  m.variance=.00865*amount*amount;
  m.fade=fade;
  // At full-body distances preserve the footprint-averaged roughness and
  // skip all three fetches. The transition depends on resolution and zoom.
  if(fade<=0.||amount<=0.)return m;
  vec3 w=abs(cross(dx,dy));
  w/=max(1.e-16,max(w.x,max(w.y,w.z)));
  w*=w;w*=w;
  w/=max(1.e-6,w.x+w.y+w.z);
  float frequency=1./(.0512*scale);
  vec3 uv=p*frequency;
  dx*=frequency;dy*=frequency;
  vec4 a=textureGrad(skinMicro,uv.zy+.321,dx.zy,dy.zy);
  vec4 b=textureGrad(skinMicro,uv.xz-.084,dx.xz,dy.xz);
  vec4 c=textureGrad(skinMicro,uv.xy,dx.xy,dy.xy);
  vec2 bias=vec2(128./255.);
  vec3 slope=vec3(0.,a.g-bias.y,a.r-bias.x)*w.x
            +vec3(b.r-bias.x,0.,b.g-bias.y)*w.y
            +vec3(c.rg-bias,0.)*w.z;
  vec2 moments=a.ba*w.x+b.ba*w.y+c.ba*w.z;
  float variance=max(0.,.25*moments.y-dot(slope,slope));
  m.slope=slope*(amount*fade);
  m.cavity=(moments.x-.12783)*fade*amount;
  m.variance=mix(.00865,variance,fade)*amount*amount;
  return m;
}`,Ie=55,Ve=Math.PI*2;function ni(e){let t=e>>>0;return()=>{t=t+1831565813|0;let a=Math.imul(t^t>>>15,1|t);return a=a+Math.imul(a^a>>>7,61|a)^a,((a^a>>>14)>>>0)/4294967296}}function ct(e,t,a,n){const i=new Float32Array(t*t),o=new Float32Array(t),l=new Float32Array(t);let r=0;for(let c=0;c<a;c++){const s=Math.round((e()*2-1)*n),u=Math.round((e()*2-1)*n)||1,m=e()*Ve,v=1/(1+Math.hypot(s,u));r+=v;for(let f=0;f<t;f++){const p=Ve*s*f/t;o[f]=Math.cos(p),l[f]=Math.sin(p)}for(let f=0,p=0;f<t;f++){const h=Ve*u*f/t+m,S=Math.cos(h)*v,g=Math.sin(h)*v;for(let y=0;y<t;y++,p++)i[p]+=o[y]*S-l[y]*g}}for(let c=0;c<i.length;c++)i[c]/=r;return i}function ri(e=2,t=512){const a=t|0,n=((e|0)%9+9)%9,i=ni(Math.imul(n+1,2654435769)),o=Ie/a,l=30+Math.floor(i()*16),r=Math.max(8,Math.round(l*(.75+i()*.5))),c=.2+i()*.14,s=.018+i()*.02,u=120+Math.floor(i()*300),m=.006+i()*.008,v=ct(i,a,6,4),f=ct(i,a,5,6),p=new Float32Array(l*r*2);for(let k=0;k<p.length;k++)p[k]=i();const h=new Float32Array(a*a),S=Ie/l,g=Ie/r;for(let k=0,z=0;k<a;k++){const L=k/a*r,P=Math.floor(L);for(let A=0;A<a;A++,z++){const x=A/a*l,F=Math.floor(x);let M=1e9,D=1e9;for(let R=-1;R<=1;R++){const _=(P+R+r)%r*l;for(let I=-1;I<=1;I++){const G=(_+(F+I+l)%l)*2,q=(F+I+p[G]-x)*S,N=(P+R+p[G+1]-L)*g,W=q*q+N*N;W<M?(D=M,M=W):W<D&&(D=W)}}const C=(Math.sqrt(D)-Math.sqrt(M))/c;C<1&&(h[z]=s*(.65+.35*f[z])*(1-C)*(1-C))}}for(let k=0;k<u;k++){const z=i()*a,L=i()*a,P=(.1+i()*i()*.22)/o,A=.015+i()*.045,x=Math.ceil(P*2.6),F=1/(P*P),M=Math.floor(z),D=Math.floor(L);for(let C=-x;C<=x;C++){const R=D+C,_=R-L,I=(R%a+a)%a*a;for(let G=-x;G<=x;G++){const q=M+G,N=q-z;h[I+(q%a+a)%a]+=A*Math.exp(-(N*N+_*_)*F)}}}const y=new Float32Array(a*a);for(let k=0;k<y.length;k++)y[k]=v[k]*m-h[k];const w=new Uint8Array(a*a*4),b=254/(2*o),B=255/.06;for(let k=0,z=0,L=0;k<a;k++){const P=(k+a-1)%a*a,A=(k+1)%a*a,x=k*a;for(let F=0;F<a;F++,z++,L+=4){const M=128+(y[x+(F+1)%a]-y[x+(F+a-1)%a])*b,D=128+(y[A+F]-y[P+F])*b,C=h[z]*B;w[L]=M<0?0:M>255?255:M+.5,w[L+1]=D<0?0:D>255?255:D+.5,w[L+2]=C>255?255:C+.5,w[L+3]=255}}return w}const ve=new Map;async function li(e){const t=vt("native-relief-"+e)?await xa("native-relief-"+e):await Zt(e);if(t.length!==2048*2048*4)throw Error("Invalid body detail map");const a=new le(t,2048,2048,Le);return a.name="Body normal and cavity · 1002 · "+e,a.generateMipmaps=!0,a.minFilter=ce,a.magFilter=te,a.anisotropy=4,a.needsUpdate=!0,a}async function Et(e=2){if(!Number.isInteger(e)||e<0||e>8)throw Error("Invalid body texture index");if(!vt("native-relief-"+e)&&!Bt("Skin/surface-"+e+"-2048.bin"))return null;let t=ve.get(e);t||(t={owners:0,pending:li(e).catch(i=>(ve.delete(e),console.warn(i.message),null))},ve.set(e,t));const a=await t.pending;if(!a)return null;t.owners++;let n=!1;return{texture:a,index:e,release(){n||(n=!0,--t.owners===0&&(ve.delete(e),a.dispose()))}}}function Pt(e=2){const t=new le(ri(e),512,512,Le);return t.name="Humanoit body relief · "+e,t.wrapS=t.wrapT=Fe,t.generateMipmaps=!0,t.minFilter=ce,t.magFilter=te,t.needsUpdate=!0,{index:e,texture:t,procedural:!0,release:()=>t.dispose()}}function ci(e,t,a){let n=e,i=e.index,o=0;return{async select(l){if(!n||l===i)return;i=l;const r=++o;if(n.index===l){a("");return}a("Loading body texture "+l+"…");const c=e.procedural?Pt(l):await Et(l);if(o!==r){c?.release();return}if(!c){a("Body texture "+l+" unavailable. Showing "+n.index+".");return}t.value=c.texture,n.release(),n=c,a("")},dispose(){o++,n?.release(),n=null}}}const ui=`
uniform sampler2D bodyDetailMap;
uniform float bodyDefinition;
uniform bool generatedRelief;
// Combine the three rest-space height gradients before posing. The same
// gradient drives the viewport normal and UV bake, including across seams.
void nativeBodyRelief(vec3 p,float suit,float stocking,inout vec3 slope,inout float cavity){
  vec3 q=p/.055,dx=dFdx(q),dy=dFdy(q);
  vec3 w=abs(cross(dx,dy));
  w/=max(1.e-12,max(w.x,max(w.y,w.z)));
  w*=w;w*=w;w/=max(1.e-6,w.x+w.y+w.z);
  float gain=bodyDefinition*(1.-suit)*(1.-stocking)*(1.-smoothstep(1.31,1.346,p.y));
  float fade=1.-smoothstep(.008,.054,max(length(dx),length(dy)));
  if(gain<=0.||fade<=0.)return;
  vec3 x=textureGrad(bodyDetailMap,q.zy+.23,dx.zy,dy.zy).rgb;
  vec3 y=textureGrad(bodyDetailMap,q.xz+.46,dx.xz,dy.xz).rgb;
  vec3 z=textureGrad(bodyDetailMap,q.xy,dx.xy,dy.xy).rgb;
  vec2 zero=vec2(128./255.);
  vec3 gradient=vec3(0.,x.g-zero.y,x.r-zero.x)*w.x
               +vec3(y.r-zero.x,0.,y.g-zero.y)*w.y
               +vec3(z.rg-zero,0.)*w.z;
  slope+=gradient*(.68*fade*gain);
  cavity*=1.-min(.45,.36*gain*fade*dot(w,vec3(x.b,y.b,z.b)))*(1.-customBody.w);
}
#ifdef STUDIO_PREVIEW
// The second tile uses the active body layout, independently of the face.
// Filter out the fine grain under the opaque fitting layer. Its broad
// contours can still catch light without changing the fabric or opacity.
void bodyRelief(vec3 p,float suit,float stocking,inout CustomChannels mapped,inout float cavity){
  vec2 uv=vec2(2.*vTileUV.x-1.,1.-vTileUV.y);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  float amount=bodyDefinition*(1.-stocking)*(1.-smoothstep(1.31,1.346,p.y));
  float panel=smoothstep(.925,.985,p.y)*(1.-smoothstep(1.16,1.21,p.y));
  amount*=mix(1.,panel,suit);
  if(amount<=0.||uv.x<0.)return;
  float lod=.5*log2(max(1.,max(dot(dx,dx),dot(dy,dy))*2048.*2048.));
  vec4 broad=textureLod(bodyDetailMap,uv,max(2.3,lod));
  vec4 detail=textureGrad(bodyDetailMap,uv,dx,dy);
  vec2 slope=(broad.xy*2.-1.)/max(.4,broad.z*2.-1.);
  vec2 fine=(detail.xy*2.-1.)/max(.4,detail.z*2.-1.)-slope;
  // Increase the larger forms without magnifying pores at high strength.
  mapped.bodySlope.xy=amount*slope;
  mapped.bodySlope.zw=min(amount,1.)*(1.-suit)*fine;
  cavity*=1.-min(.72,amount*mix(detail.a,broad.a,suit))*(1.-customBody.w);
}
#endif
`;function fi(e,t,a,n,i){if(!Number.isInteger(n)||!Number.isInteger(i)||i<2||2*i>=n||[e,t,a].some(f=>f.length!==n*n*4))throw Error("Invalid skin sample dimensions.");const o=n-i,l=o*o*4,r=new Uint8ClampedArray(l*2),c=Float32Array.from({length:o},(f,p)=>p<i?.5-.5*Math.cos(Math.PI*p/i):1),s=new Float64Array(6),u=[e,e,e,t,a,a],m=[0,1,2,1,0,1];for(let f=0;f<o;f++)for(let p=0;p<o;p++){const h=c[p],S=c[f],g=(p+f*o)*4,y=(p+f*n)*4,w=p<i?y+4*o:y,b=f<i?y+4*o*n:y,B=b+w-y;for(let k=0;k<6;k++){const z=u[k],L=m[k],P=g+(k<4?k:l+k-4);r[P]=S*(h*z[y+L]+(1-h)*z[w+L])+(1-S)*(h*z[b+L]+(1-h)*z[B+L]),s[k]+=r[P]}}const v=Array.from(s,f=>f/(o*o*255));for(let f=0;f<o;f++)for(let p=0;p<o;p++){const h=(f*o+p)*4+3,S=p===o-1?h+4-4*o:h+4,g=p===0?h+4*o-4:h-4,y=f===o-1?h+4*o-l:h+4*o,w=f===0?h+l-4*o:h-4*o;r[h-1+l]=128+2*(r[S]-r[g]),r[h+l]=128+2*(r[y]-r[w])}return{data:new Uint8Array(r.buffer),width:o,mean:v}}async function di(e){const t=await createImageBitmap(await ka(e),{colorSpaceConversion:"none"});try{if(t.width!==2048||t.height!==2048)throw Error("Invalid skin map.");const a=document.createElement("canvas");a.width=a.height=2048;const n=a.getContext("2d");return n.drawImage(t,0,0),n.getImageData(0,0,2048,2048).data}finally{t.close()}}async function pi(e){const t=await Promise.all(e.keys.map(di)),{data:a,width:n,mean:i}=fi(...t,2048,144),o=new $t(a,n,n,2);return o.name=e.title,o.wrapS=o.wrapT=Fe,o.generateMipmaps=!0,o.minFilter=ce,o.magFilter=te,o.needsUpdate=!0,{texture:o,mean:i}}const oe=new Map;function hi(e){const t=oe.get(e)??{pending:pi(e),users:0};return oe.set(e,t),t.users++,t.pending.then(a=>({...a,release(){--t.users===0&&(a.texture.dispose(),oe.delete(e))}}),a=>{throw oe.get(e)===t&&oe.delete(e),a})}function mi(e,t=hi){const a={skinSampleMap:{value:null},skinSample:{value:new j},skinSampleMean:{value:new j},skinSampleMode:{value:new j}};let n,i,o,l,r,c=!1,s=!1;function u(){const g=o,y=l&&n;a.skinSample.value.set(y?g.skinTileWidth*.001:0,g.skinTileBump*.01,g.skinTileRough*.01,g.skinTileColor*.01),a.skinSampleMode.value.setZ(l?.gray?1:0).setW(g.skinTileTint*.01)}function m(){n?.release(),n=null,a.skinSampleMap.value=null}function v(g,y){if(!c){if(l=_t.get(It(g)),o=y,l&&l.item!==r&&(m(),i=null,s=!1,r=l.item),u(),!l){s&&(s=!1,e(""));return}n||i||s||f(l.item)}}function f(g){e("Loading "+g.title+"…");const y=t(g).then(w=>{if(c||i!==y){w.release();return}n=w,a.skinSampleMap.value=w.texture,a.skinSampleMean.value.fromArray(w.mean),a.skinSampleMode.value.setX(w.mean[4]).setY(w.mean[5]),u(),e("")},()=>{c||i!==y||(s=!!l,e(s&&Ye?"Download failed. Select Procedural, then try again.":s?g.title+" is missing or invalid. Showing procedural skin. Check Settings → Integrations → Packages.":""))}).finally(()=>{i===y&&(i=null)});i=y}async function p(){for(;i;)await i;if(s&&Ye)throw Error("Retry the skin download or choose Procedural before baking.");if(s)throw Error(l.item.title+" is unavailable. Download it in Packages or choose Procedural before baking.")}function h(g){!s||g.detail!==l?.item.id||(s=!1,f(l.item))}globalThis.addEventListener?.("humanoit-library-installed",h);function S(){globalThis.removeEventListener?.("humanoit-library-installed",h),c=!0,m()}return{uniforms:a,update:v,dispose:S,ready:p,get failed(){return s}}}const vi=`
uniform highp sampler2DArray skinSampleMap;
uniform vec4 skinSample,skinSampleMean,skinSampleMode;
vec2 sampleSlope(vec2 uv){
  vec4 pair=texture(skinSampleMap,vec3(uv,1.));
  vec2 normal=(pair.rg-skinSampleMode.xy)*vec2(-2.,2.);
  vec2 gray=(pair.ba-128./255.)*(255./180.);
  return mix(normal,gray,skinSampleMode.z);
}
void libraryDetail(vec3 p,float zone,float region,inout MicroSample relief,inout vec3 color,inout float rough){
  if(skinSample.x<=0.)return;
  vec3 uv=p/skinSample.x;
  vec3 weights=abs(cross(dFdx(p),dFdy(p)));
  weights/=max(max(weights.x,weights.y),max(weights.z,1.e-16));
  weights*=weights;weights*=weights;weights/=max(dot(weights,vec3(1.)),.00001);
  vec2 u=uv.zy+vec2(.231,.417),v=uv.xz+.617,w=uv.xy+vec2(.384,.766);
  vec4 tile=weights.x*texture(skinSampleMap,vec3(u,0.))+weights.y*texture(skinSampleMap,vec3(v,0.))+weights.z*texture(skinSampleMap,vec3(w,0.));
  vec2 a=sampleSlope(u),b=sampleSlope(v),c=sampleSlope(w);
  vec3 slope=vec3(0.,a.yx)*weights.x+vec3(b.x,0.,b.y)*weights.y+vec3(c,0.)*weights.z;
  relief.slope=mix(relief.slope,clamp(slope,vec3(-.29),vec3(.29))*relief.fade*region,skinSample.y*zone);
  relief.cavity*=1.-.55*skinSample.y;
  rough=clamp(rough+skinSample.z*zone*(tile.a-skinSampleMean.a),.22,.92);
  vec3 mean=max(skinSampleMean.rgb,vec3(.01));
  color*=exp(skinSample.w*2.25*clamp((tile.rgb-mean)/mean,vec3(-.19),vec3(.19)));
  // Calibrate tint relative to the default Petite swatch in linear light.
  color*=mix(vec3(1.),pow(mean/(vec3(231.,187.,170.)/255.),vec3(2.2)),skinSampleMode.w);
}
`,re=8,Q=K/re,O=Q-2;let ge;function gi(){if(ge)return ge;const e=wa(152023),t=new Uint8Array(K*K*4),a=O*O*O;let n=new Float32Array(a),i=new Float32Array(a);for(let o=0;o<3;o++){for(let l=0;l<a;l++)n[l]=e()-.5;for(const l of[1,O,O*O]){for(let c=0;c<a;c++){const s=Math.floor(c/l)%O,u=s?c-l:c+(O-1)*l,m=s<O-1?c+l:c-(O-1)*l;i[c]=(n[u]+4*n[c]+n[m])/6}const r=i;i=n,n=r}for(let l=0;l<O;l++)for(let r=0;r<Q;r++)for(let c=0;c<Q;c++){const s=l%re*Q+c+(Math.floor(l/re)*Q+r)*K,u=(c+O-1)%O,m=(r+O-1)%O;t[4*s+o]=Math.round(128+125*Math.tanh(n[(l*O+m)*O+u]*3.6))}}return ge=t,ge}const yi=`
uniform vec4 skinPatches;
vec3 patchSlice(vec2 xy,float z){
  vec2 tile=vec2(mod(z,${re}.),floor(z/${re}.));
  vec2 uv=(tile*${Q}.+1.5+xy)/${K}.;
  return textureLod(dermis,vec3(uv,2.),0.).rgb;
}
vec3 patchVolume(vec3 p){
  vec3 coord=mod(p,${O}.);
  float z=floor(coord.z);
  vec3 v=mix(patchSlice(coord.xy,z),patchSlice(coord.xy,mod(z+1.,${O}.)),fract(coord.z));
  return (v-128./255.)*6.6;
}
vec3 bodyVariation(vec3 p){
  // Avoid facial and neck skin. Keep the pattern on the same tissue
  // as it bends, irrespective of projection, seams or library tile size.
  float weight=1.-smoothstep(1.285,1.425,p.y);
  if(max(skinPatches.x,skinPatches.y)<=0.)return vec3(1.);
  vec3 q=p*skinPatches.z+vec3(.764,1.327,1.891)*skinPatches.w;
  float px=max(length(dFdx(q)),length(dFdy(q)));
  if(weight<=0.)return vec3(1.);
  // Rotate and decorrelate each octave. Fade it as its spacing drops
  // below a pixel, without lowering the contrast of larger patches.
  vec3 broad=patchVolume(q)*(.66*(1.-smoothstep(.45,1.6,px)));
  vec3 mid=patchVolume(2.61*q.zxy+16.77)*(.62*(1.-smoothstep(.17,.61,px)));
  vec3 fine=patchVolume(5.93*q.yzx+8.19)*(.44*(1.-smoothstep(.076,.27,px)));
  vec3 field=broad+mid.gbr+fine.brg;
  float pigment=clamp(field.r+.18*(field.b*field.b-.75),-2.8,2.8)*skinPatches.x;
  float flush=clamp(field.g+.22*field.g*field.b,-2.8,2.8)*skinPatches.y;
  return exp(-weight*(pigment*vec3(.082,.105,.124)+flush*vec3(-.018,.049,.033)));
}
`,xi=[[.08,.233,.455,.649],[.22,.1,.336,.344],[.432,.118,.198,0],[.753,.113,.007,.007],[1.411,.358,.004,0],[2.722,.078,0,0]],se=129,we=65;let ki;function wi(){const e=new Uint16Array(se*we*4);for(let t=0;t<we;t++){const a=1.5*(t/(we-1))**2,n=[];for(const[i,o,l,r]of xi)for(let c=-32;c<=32;c++){const s=c/8,u=a*i*s;Math.abs(u)>Math.PI||n.push([Math.cos(u),Math.sin(u),Math.exp(-.5*s*s),o,l,r])}for(let i=0;i<se;i++){const o=i*2/(se-1)-1,l=Math.sqrt(1-o*o);let r=0,c=0,s=0,u=0,m=0,v=0;for(const[p,h,S,g,y,w]of n){const b=S*(Math.max(0,p*o+h*l)-Math.max(0,o));r+=b*g,c+=b*y,s+=b*w,u+=S*g,m+=S*y,v+=S*w}const f=(t*se+i)*4;e[f]=ze.toHalfFloat(r/u),e[f+1]=ze.toHalfFloat(c/m),e[f+2]=ze.toHalfFloat(s/v)}}return e}function bi(){const e=new le(ki??=wi(),se,we,Le,Kt);return e.magFilter=e.minFilter=te,e.name="Skin diffusion • cosine × curvature",e.needsUpdate=!0,e}const Si=`
uniform sampler2D skinDiffusion;
uniform vec2 skinRenderFlags;
uniform vec4 skinSpread,skinBack,skinLight;
float skinExposure,skinWeight,skinOilWeight,skinFilmWidth,skinCurvature;
vec3 skinMacroNormal,skinEnergy;
vec3 diffuseProfile(float cosine,vec3 curvature){
  vec3 uv=(sqrt(clamp(curvature/1.5,0.,1.))*64.+.5)/65.;
  float x=(cosine*64.+64.5)/129.;
  return vec3(texture2D(skinDiffusion,vec2(x,uv.r)).r,
              texture2D(skinDiffusion,vec2(x,uv.g)).g,
              texture2D(skinDiffusion,vec2(x,uv.b)).b);
}
void RE_Direct_Dermal(const in IncidentLight light, const in vec3 pos, const in vec3 N,
 const in vec3 V, const in vec3 coatNormal, const in PhysicalMaterial mat,
 inout ReflectedLight sum) {
  if(skinWeight<=0.){
    RE_Direct_Physical(light,pos,N,V,coatNormal,mat,sum);
    return;
  }
  vec3 L=light.direction;
  float nl=saturate(dot(N,L)),t=clamp(dot(skinMacroNormal,L),-1.,1.);
  // Mix two complete GGX lobes with a common Fresnel response.
  PhysicalMaterial oilMat=mat;
  oilMat.roughness=min(mat.roughness,skinFilmWidth);
  vec3 base=BRDF_GGX_Multiscatter(L,V,N,mat);
  vec3 oil=BRDF_GGX(L,V,N,oilMat);
  vec3 sheen=mix(base,oil,skinWeight*skinOilWeight);
  // Leave the broad tissue response under a smoother mobile surface film.
  // Occlusion at the contact seam is applied after direct lighting.
  float film=lipCoating(vForm);
  if(film>0.){
    PhysicalMaterial coat=mat;
    coat.roughness=clamp(.45-.265*cosmetics.y,.205,.5);
    float glancing=pow(1.-saturate(dot(N,V)),5.);
    float fresnel=.032+.968*glancing;
    coat.specularColor=vec3(.032);
    float amount=film*cosmetics.y;
    sheen=mix(sheen*(1.-fresnel*amount),BRDF_GGX(L,V,N,coat),amount);
  }
  sum.directSpecular+=nl*light.color*sheen;

  vec3 scatter=skinSpread.rgb*skinCurvature;
  vec3 filtered=max(vec3(0.),vec3(max(t,0.))+diffuseProfile(t,scatter));
  vec3 blend=skinWeight*skinSpread.a*min(vec3(1.),skinSpread.rgb*vec3(1.4,.83,.62));
  vec3 delta=(filtered-nl)*blend*skinRenderFlags.x;
  // Projected rest-space chord, with an obliquity correction. Thick
  // regions fade fully before the 32 mm cap in the baked attribute.
  float back=max(0.,-t);
  float phase=mix(1.,pow(saturate(-dot(L,V)),4.),skinBack.z);
  // A thin MSAA triangle may cover a sample outside its pixel center.
  // Keep the exponential in its physical domain even at a degenerate rim.
  float thickness=clamp(vOptics.y,0.,32.);
  float depth=thickness/max(.0001,skinBack.y*(.62+.38*back));
  vec3 trans=exp(-depth*vec3(1.,2.45,3.65))*vec3(.86,.46,.32);
  trans*=skinWeight*skinBack.x*back*phase*(1.-smoothstep(19.,31.,thickness))*skinRenderFlags.y;
  vec3 lit=light.color*BRDF_Lambert(mat.diffuseColor);
  vec3 response=nl+delta+trans;
  // A direct light on the side of an opened fold should not retain
  // the deep red of a grazing ray. Only the dense component varies.
  if(handBloodDepth>0.)
    response*=exp(handBlood*handBloodDepth*(1.-smoothstep(.41,.95,t)));
  // The crest over the thumb joint loses more of a direct lamp than the
  // soft pad at its sides. Keep ambient light and surface glints intact.
  if(thumbDensity>0.)
    response*=exp2(-.71*thumbDensity*smoothstep(.2,.76,t));
  sum.directDiffuse+=lit*response;
  skinEnergy+=lit*(abs(delta)+trans);

  float fuzz=pow(1.-saturate(dot(skinMacroNormal,V)),3.)*(.14+.86*max(t,0.));
  sum.directSpecular+=light.color*fuzz*skinLight.y*.19*skinWeight;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Dermal
`,Mi=`
// Allow uncoated tissue to diffuse. The less translucent lip coating
// independently attenuates scattering and leaves a sharper reflection.
skinWeight=skinExposure*max(skinMask(),.74*lipBorder(vForm)*(1.-lipCoating(vForm))*(1.-vFeatures.y));
// A contact shadow blocks the external lamp, not transport inside the
// tissue. Use the same diffusion lookup at the posed lip roll, including
// the exposed rim of the seal. Derivatives measure local curvature in
// inverse millimetres and are evaluated outside divergent branches.
float outerLip=lipBorder(vForm)*vLipBand.z*skinRegion.w;
float kx=length(dFdx(skinMacroNormal))/max(1.e-5,1000.*length(dx));
float ky=length(dFdy(skinMacroNormal))/max(1.e-5,1000.*length(dy));
skinCurvature=mix(vOptics.x,max(vOptics.x,min(1.5,max(kx,ky))),outerLip);
skinWeight=max(skinWeight,skinExposure*outerLip);
skinEnergy=vec3(0.);
skinOilWeight=surface.oil;
skinFilmWidth=clamp(.49-.214*skinOil.y-.04*surface.sweat+2.8*surface.relief.variance,.245,.55);
`,Fi=`
if(skinLight.z>.5 && skinExposure>0.){
  int mode=int(skinLight.z);
  vec3 inspect=surface.pigment;
  if(mode==2)inspect=vec3(surface.skinRough);
  if(mode==3)inspect=vec3(skinOilWeight);
  if(mode==4)inspect=vec3(vOptics.x*2.);
  if(mode==5)inspect=vec3(vOptics.y/32.);
  if(mode==6)inspect=skinEnergy*4.;
  if(mode==7)inspect=totalSpecular;
  if(mode==8)inspect=normal*.5+.5;
  if(mode==9)inspect=vec3(.5)+surface.relief.slope*2.1;
  if(mode==10)inspect=vec3(surface.relief.fade);
  outgoingLight=mix(outgoingLight,inspect,skinExposure);
}
`,Li=`
#if defined(USE_SHADOWMAP) && !defined(SHADOWMAP_TYPE_VSM) && (NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SPOT_LIGHT_SHADOWS > 0)
  #if NUM_DIR_LIGHT_SHADOWS > 0
  #define STUDIO_SHADOW directionalShadowMap[0]
  vec4 lightSpace=vDirectionalShadowCoord[0];
  DirectionalLightShadow keyShadow=directionalLightShadows[0];
  vec3 keyEnergy=directionalLights[0].color;
  vec3 keyDirection=directionalLights[0].direction;
  #else
  #define STUDIO_SHADOW spotShadowMap[0]
  vec4 lightSpace=vSpotLightCoord[0];
  SpotLightShadow keyShadow=spotLightShadows[0];
  IncidentLight closeKey;
  getSpotLightInfo(spotLights[0],geometryPosition,closeKey);
  vec3 keyEnergy=closeKey.color;
  #ifdef STUDIO_KEY_FLAG
    keyEnergy*=studioKeyFlag(lightSpace.xy/max(.00001,lightSpace.w));
  #endif
  vec3 keyDirection=closeKey.direction;
  #endif
  vec3 shadowPos=lightSpace.xyz/max(.00001,lightSpace.w);
  vec3 du=dFdx(shadowPos),dv=dFdy(shadowPos);
  float keyCos=saturate(dot(skinMacroNormal,keyDirection));
  float strength=skinBack.w*skinWeight*skinSpread.a*keyCos*skinRenderFlags.x;
  if(receiveShadow && strength>0. && skinSpread.r>0. && lightSpace.w>0.){
    #ifdef CLOSE_KEY_DISK
    // Reuse the spot visibility already integrated for the direct light.
    float centerShadow=diskVisibility;
    #else
    float centerShadow=getShadow(STUDIO_SHADOW,keyShadow.shadowMapSize,keyShadow.shadowIntensity,
      keyShadow.shadowBias,keyShadow.shadowRadius,lightSpace);
    #endif
    // Orthonormalize the local axes before applying the world-space radius.
    float proj=dot(dx,dy)/max(dot(dx,dx),1.e-14);
    vec3 sx=du/max(length(dx),1.e-7);
    vec3 sy=(dv-proj*du)/max(length(dy-proj*dx),1.e-7);
    float visibility=0.;
    for(int tap=0;tap<8;tap++){
      float angle=float(tap)*2.399963;
      vec3 offset=(sx*cos(angle)+sy*sin(angle))*(.00062+float(tap)*.00034)*min(3.,skinSpread.r);
      vec3 coord=shadowPos+offset;
      visibility+=texture2DCompare(STUDIO_SHADOW,coord.xy,coord.z+keyShadow.shadowBias);
    }
    float broadShadow=mix(1.,visibility*.125,keyShadow.shadowIntensity);
    vec3 penumbra=(broadShadow-centerShadow)*min(skinSpread.rgb,vec3(1.))*vec3(.66,.18,.07);
    vec3 change=penumbra*strength*keyEnergy*BRDF_Lambert(material.diffuseColor);
    reflectedLight.directDiffuse=max(vec3(0.),reflectedLight.directDiffuse+change);
    skinEnergy+=abs(change);
  }
  #undef STUDIO_SHADOW
#endif
`,zi=[266232,466840,480360,246072,102580,62816,44480,33209.2,26629.2,23684.4,20932.8,20035.2,24202.4,39956.8,53236,43016,32613.2,44496,50104,14400.8,3200,1506,942,610,442,368,319.6,294,277.6,276,290],Di=[223296,303956,407560,528600,413280,103292,23388.8,16156.4,14550,16684,20862,25773.6,31589.6,39036.4,46592,53412,53788,45072,37020,28324.4,14677.2,9443.6,6509.6,5148.8,4345.2,3750.12,3226.56,2795.12,2407.92,2051.96,1794.28],Ti=zi.map((e,t)=>{const a=400+10*t,n=(r,c,s)=>Math.exp(-.5*((a-r)*(a<r?c:s))**2),i=1.056*n(599.8,.0264,.0323)+.362*n(442,.0624,.0374)-.065*n(501.1,.049,.0382),o=.821*n(568.8,.0213,.0247)+.286*n(530.9,.0613,.0322),l=1.217*n(437,.0845,.0278)+.681*n(459,.0385,.0725);return{x:i,y:o,z:l,eu:66e9*a**-3.33,ph:29e13*a**-4.75,o:e,h:Di[t]}});function ut(e,t,a,n,i){let o=0,l=0,r=0;for(const{x:c,y:s,z:u,eu:m,ph:v,o:f,h:p}of Ti){const h=2*a*e*(m+(v-m)*t),S=n*(p+(f-p)*i)*(Math.LN10*150/645e3),g=Math.exp(-h)*(.37*Math.exp(-.42*S)+.63*Math.exp(-2.4*S));o+=c*g,l+=s*g,r+=u*g}return[3.2406*o-1.5372*l-.4986*r,-.9689*o+1.8758*l+.0415*r,.0557*o-.204*l+1.057*r]}function Ei(e,t){const a=.036+.145*(1-t)**3,n=ut(a,.18,.08,.012,.76),i=e.skinMelanin/100,o=ut(a+(i<0?a*.98:.32)*i,e.skinPheo/100,e.skinEpidermis/1e3,e.skinBlood*.012/35,e.skinOxygen/100),l=e.skinWarmth*.003,r=e.skinOlive*.002,c=[l-.45*r,r,-l-.55*r],s=o.map((v,f)=>Math.log(Math.max(.006,v/n[f]))),u=.27*s[0]+.63*s[1]+.1*s[2],m=.56/(1+.64*Math.abs(u));return s.map((v,f)=>Math.exp(u+m*(v-u)+c[f]))}async function Pi(e,t){const a=e==="epic"?await mt("studio/epic.skin"):await dt("/humanoit/app/studio/"+e+".skin"),n=new Uint8Array(await a.arrayBuffer());if(!a.ok||n.length!==t*2)throw Error("Skin optics data does not match "+e+" mesh");const i=new Float32Array(t*2);for(let o=0;o<i.length;o+=2)i[o]=n[o]/510,i[o+1]=n[o+1]*32/255;return new U(i,2)}function Ci(e,t,a=pt(t)){const{microrelief:n=100,reflections:i=100}=t.realisticShading??{},o=i*.01;e.skinLight.value.x=Math.min(1,a.skinSpecular*.01*o),e.skinOil.value.y=Math.min(1,a.skinGloss*.01*Math.sqrt(o)),e.skinSpecks.value.y=Math.min(1,a.skinNormal*.01*(n*.01))}function Ai(e){const t=bi(),a=new Y,n=e.uniforms.dermis.value;let i,o=!1;const l={skinDiffusion:{value:t}};for(const c of["Photo","Coverage","Surface","Gain","Spread","Back","Oil","Light","Relief","Pattern","Region","Specks","Patches"])l["skin"+c]={value:new j};function r(c){const s=pt(c);if(!o&&(s.skinPatchTone||s.skinPatchFlush)&&(n.image.data.set(gi(),8*K*K),o=!0,n.needsUpdate=!0),l.skinPatches.value.set(s.skinPatchTone*.01,s.skinPatchFlush*.01,1e3/s.skinPatchSize,s.skinPatchSeed),i!==c.faceMap){if(c.faceMap){const v=da(c.faceMap),f=n.image.data;for(let p=0,h=4*K*K;p<v.length;p+=3,h+=4)f[h]=v[p],f[h+1]=v[p+1],f[h+2]=v[p+2];n.needsUpdate=!0}i=c.faceMap}l.skinPhoto.value.set(i?s.skinMapDepth*.01:0,i?s.skinMapRed*.01:0,s.skinMapWarm*.01,s.skinClusters*.01),l.skinCoverage.value.set(s.skinMapNose*.01,s.skinMapCheek*.01,s.skinMapOuter*.01,i?s.skinMapSheen*.01:0),l.skinSurface.value.set(s.skinCheekOil*.01,s.skinOilBreak*.01,s.skinPoreZone*.01,s.skinGrain*.01);const u=Ei(s,a.set(c.skin).r),m=s.skinRadius*.01;return l.skinGain.value.set(...u,s.skinSaturation*.01),l.skinSpread.value.set(m*s.skinRed,m*s.skinGreen,m*s.skinBlue,s.skinScatter*.01),l.skinBack.value.set(s.skinTransmission*.01,s.skinDepth,s.skinForward*.01,s.skinShadow*.01),l.skinOil.value.set(s.skinOil*.01,0,s.skinZone*.01,s.skinSweat*.01),l.skinLight.value.set(0,s.skinFuzz*.01,l.skinLight.value.z,((s.skinIOR-1)/(s.skinIOR+1))**2),l.skinRelief.value.set(s.skinPoreScale*.01,s.skinLines*.01,s.skinDry*.01,s.skinCavity*.01),l.skinPattern.value.set(s.skinMottle*.01,s.skinFreckleSize*.01,s.skinFreckleDark*.01,s.skinSpots*.01),l.skinRegion.value.set(s.skinEye*.01,s.skinJoint*.01,s.skinSun*.01,s.skinIndirectAO*.01),l.skinSpecks.value.set(s.skinBodySpots*.01,0,s.skinCrevice*.01,0),Ci(l,c,s),e.uniforms.skinFinish.value.set(s.skinTexture*.01,s.skinRoughness*.01,s.skinFlush*.01,s.skinFreckles*.01),s}return{uniforms:l,update:r,dispose(){t.dispose()}}}const Ri=si+vi+yi+`

uniform vec4 skinPhoto,skinCoverage,skinSurface;
uniform vec4 skinGain,skinOil,skinRelief,skinPattern,skinRegion,skinSpecks;
centroid varying vec3 vOptics;
float skinMask(){
  return (1.-vFeatures.x)*(1.-vFeatures.y)*(1.-smoothstep(.09,.8,vFeatures.w));
}
float patchAt(vec2 p,vec2 center,vec2 size){
  vec2 q=(p-center)/size;
  return exp(-dot(q,q));
}
struct SkinSample {
 vec3 pigment; MicroSample relief;
 float oil; float sweat; float rough; float height; vec2 fold; vec2 variation;
};
SkinSample sampleSkin(vec3 p,vec3 base){
  vec2 q=vec2(abs(p.x),p.y-1.6)*1000.;
  float zone=skinMask();
  float face=smoothstep(1.455,1.52,p.y);
  float front=smoothstep(.054,.094,p.z)*face;
  float eyes=front*patchAt(q,vec2(32.,-2.),vec2(19.,7.));
  float center=front*min(1.,patchAt(q,vec2(0.,-18.),vec2(16.,29.))
                          +patchAt(q,vec2(0.,30.),vec2(45.,24.)));
  float shoulder=patchAt(vec2(abs(p.x),p.y),vec2(.178,1.36),vec2(.106,.08));
  float sun=clamp(shoulder+front*(.25+.7*center+.8*vFeatures.z),0.,1.);
  float region=(.68+.32*face)*(1.-.6*eyes)*(.79+.18*center+.21*vFeatures.z);
  float cheek=front*patchAt(q,vec2(39.,-16.),vec2(25.,18.));
  float nose=front*patchAt(q,vec2(0.,-16.),vec2(15.,25.));
  float pores=skinSurface.z*(nose+cheek);
  region*=1.+pores;
  MicroSample relief=skinNormals(p,skinRelief.x,1.34*zone*region*skinSpecks.y);
  vec4 fine=complexionSample(p/skinRelief.x);
  vec4 broad=complexionSample(p*.277+vec3(.34,.73,.16));
  vec4 spots=complexionSample(p/skinPattern.y+vec3(.021,.051,.011));
  float mottle=.72*(broad.g-.5)+.28*(fine.g-.5);
  float dry=skinRelief.z*smoothstep(.25,.83,broad.g+.24*(fine.a-.5));
  float sweat=skinOil.w*smoothstep(.13,.89,1.-broad.g+.42*(spots.g-.5)+.25*center);
  float oil=clamp(skinOil.x*(.39+.44*fine.g)+skinOil.z*center*.42
                   +.59*sweat-.18*dry,0.,.9);
  float sheen=cheek*skinSurface.x+front*skinSurface.y*(fine.g-.5+fine.r-.5);
  oil=clamp(oil+.64*sheen,0.,.9);
  float rough=complexionRoughness(p,fine)-.155*sheen;
  rough=clamp(rough+zone*(.145*dry-.088*sweat-.046*center*skinOil.z),.22,.94);

  rough=clamp(rough+.119*relief.cavity+.85*relief.variance,.22,.94);
  oil=clamp(oil-.24*relief.cavity,0.,.9);

  // Small bands follow the eye socket and forehead. Suppress subpixel lines.
  float forehead=patchAt(q,vec2(0.,41.),vec2(44.,14.));
  vec2 corner=q-vec2(46.,7.);
  float lines=front*(forehead*pow(.5+.5*cos(.94*q.y+.0019*q.x*q.x+3.*broad.g),9.)
    +patchAt(q,vec2(55.,6.),vec2(10.,9.))*pow(.5+.5*cos(14.*atan(corner.y,corner.x+.001)+2.*fine.g),6.)
    +eyes*pow(.5+.5*cos(q.y*1.97-.004*corner.x*corner.x+4.*broad.g),6.));
  lines*=skinRelief.y*(1.-smoothstep(.7,2.6,fwidth(q.y)));

  float density=mix(skinSpecks.x,skinFinish.w,face);
  float weight=mix(.57,.14+.86*vFeatures.z,face);
  float freckles=density*spots.b*smoothstep(.55-.56*density,.95-.47*density,spots.b+spots.g*.32);
  float pigment=weight*freckles*skinPattern.z*2.+skinPattern.w*broad.b*(.23+.77*sun);
  // Independent scales break up the repeated stamp spacing. The captured
  // map is sampled on the undeformed head so it follows pose and expression.
  if(skinPhoto.w>0.){
    float small=complexionSample(p*1.52/skinPattern.y+.43).b;
    float large=complexionSample(p*.69/skinPattern.y+.16).b;
    pigment+=skinPhoto.w*(nose+cheek)*(.32+1.2*broad.g)*(.61*small+.33*large);
  }
  float red=0.;
  if(skinPhoto.x+skinPhoto.y+skinCoverage.w>0.){
    vec2 uv=(p.xy-vec2(0.,1.59))/.18+.5;
    vec3 detail=texture(dermis,vec3(uv,1.)).rgb;
    float coverage=mix(mix(skinCoverage.z,skinCoverage.y,cheek),skinCoverage.x,nose);
    float fade=front*coverage*(1.-smoothstep(.47,.5,max(abs(uv.x-.5),abs(uv.y-.5))));
    float sheenDetail=detail.b*skinCoverage.w*fade*zone;
    rough=max(.22,rough-.18*sheenDetail);
    oil=min(.9,oil+.46*sheenDetail);
    float spots=fade*detail.r*skinPhoto.x;
    red=fade*(detail.g-128./255.)*skinPhoto.y;
    base*=exp(-spots*mix(vec3(.77,.87,.98),vec3(.38,1.02,1.36),skinPhoto.z));
  }
  vec3 tone=base*skinGain.rgb;
  tone=mix(vec3(dot(tone,vec3(.2126,.7152,.0722))),tone,skinGain.w);
  float joints=exp(-pow(abs(p.y-.477)*19.,2.))+.41*exp(-pow(abs(p.y-.09)*35.,2.));
  float flush=vFeatures.z*(skinFinish.z-.32)+skinPattern.x*mottle+skinRegion.y*joints*.6;
  vec3 varied=tone*exp(vec3(.12,-.34,-.23)*flush-vec3(.87,1.37,1.63)*pigment
                -vec3(.39,.53,.27)*eyes*skinRegion.x-vec3(.29,.47,.68)*sun*skinRegion.z);
  varied*=exp(red*vec3(.27,-.32,-.48));
  varied*=1.+front*skinSurface.w*((fine.r-.5)*.34+(fine.a-.5)*.17+(spots.g-.5)*.18);
  varied*=1.+.136*dry-.19*lines-.081*sweat;
  varied*=exp(-skinSpecks.z*(1.+pores)*relief.cavity*vec3(.30,.39,.45));
  SkinSample sampleData;
  libraryDetail(p,zone,region,relief,varied,rough);
  varied*=bodyVariation(p);
  sampleData.relief=relief;
  sampleData.variation=vec2(broad.g,fine.g)-.5;
  vec4 chart=sampleLipChart(p);
  sampleData.fold=vec2(chart.r,chart.a)*lipResponse.y*lipControls.y;
  sampleData.pigment=complexionColor(clamp(mix(tone,varied,zone),.001,1.),p,fine,skinRegion.w,chart.g);
  sampleData.height=((fine.r-.5)*.49*skinFinish.x*(.68+.32*face)+dry*(fine.a-.5)*.28-.82*lines)*zone;
  // A wider dynamic range makes small captured furrows legible under
  // oblique light. Keep the softer response for procedural relief.
  sampleData.height+=mix(2.14,3.65,lipControls.y)*chart.r;
  // A personal chart carries independent roughness and wetness. Only the
  // default scalar map uses ridge height as a proxy for roughness.
  sampleData.rough=clamp(rough-.28*chart.r*(1.-lipControls.y)+.44*chart.b-.13*chart.a,.2,.95);
  sampleData.oil=mix(oil,.94,chart.a);
  sampleData.sweat=sweat;
  return sampleData;
}`,ye=new Y(12105913),mo={...pa,...Vt,skinLibrary:"procedural",skin:"#e4b7a6",top:"#292936",shorts:"#22232e",trim:"#b1adb8",hairColor:"#302328",clothing:!1,hair:"none",showHair:!0,stockings:0,stockTop:54,skirtLength:0,skirt:!1,light:"nocturne",shade:"studio",details:74};function ft(e,{animeNeck:t=!1}={}){const a=new Float32Array(e.anchor.length/3*2),n=e.engine==="momentum",i=t?.135:.114;for(let o=0,l=0;o<e.anchor.length;o+=3,l+=2){const r=Math.abs(e.anchor[o]),c=e.anchor[o+1],s=e.anchor[o+2],u=o/3,m=n?e.regions.arms[u]:Math.min(1,e.regions.bicep[u]+e.regions.elbow[u]+e.regions.forearm[u]+e.regions.wrist[u]+e.regions.hand[u]),v=$(.065,-.04,s),f=1.386+.024*v+.076*$(0,i,r)-c,p=.186-.055*$(1.207,1.386,c)-r-.057*m+.012*v,h=.23-r-.05*m,S=Math.min(f,p+.025*$(1.23,1.17,c),h);a[l]=n?Math.min(S+.02,(e.regions.shirt[u]-.5)*.055+.18*$(1.1,1.03,c),h+.14):S,a[l+1]=c+.042*(r-.106)}return a}const Oi=ya+Ri+fa+ui+Ta+qa+`
uniform vec3 skinColor,studioFabric;
uniform vec2 nailTransmission;
uniform bool meshTop,meshShorts,animePreview;
uniform float knitOpacity,knitHeight,detailLevel,clayMode;
varying vec2 vCut;
varying vec3 vForm;
varying vec3 vPigment;
varying vec4 vShade;
uniform bool nativeTiles;
${Ga}
${Ua}
#ifdef STUDIO_PREVIEW
uniform float studioOpacity;
uniform vec3 studioClayTint;
uniform float studioClayRoughness;
float studioCut(){
  float sides=mix(.235-abs(vForm.x),vCut.x,smoothstep(1.02,1.16,vForm.y));
  return min(sides,vCut.y-.735);
}
#endif
float aaPositive(float x) {
  float blur=max(.00012,fwidth(x)*.55);
  return smoothstep(-blur,blur,x);
}
float piping(float x,float size){
  float w=max(.00012,fwidth(x)*.53);
  return 1.-smoothstep(size-w,size+w,abs(x));
}
float grain(vec3 p) {
  p=fract(p*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
void fabricGrain(vec3 p,out float fibres,out float speck){
  float weaveScale=max(fwidth(p.y),fwidth(p.x));
  float visibility=1.-smoothstep(.00024,.0015,weaveScale);
  float stitchA=sin(5100.*(p.y+.34*p.x+.52*p.z));
  float stitchB=sin(4800.*(p.y-.39*p.x-.36*p.z));
  fibres=(stitchA*stitchB)*visibility;
  speck=(grain(floor(p*1060.))-.5)*(.15+.85*visibility);
}
${na}
${jt}
uniform float lipBounce,lipShelfShade;
struct SurfaceInfo {
 MakeupSample paint;
 vec3 albedo; vec3 baseColor; CustomChannels mapped; float cavity; float occlusion; float footRecess; vec2 fold; float stocking; float cloth; float seam; float micro; float skinRough; float pores; float oil; float sweat; vec3 pigment; MicroSample relief;
};
// The recessed mouth has two islands in the head tile. Work in
// neutral space so lip movement cannot drag a shadow over the face.
float cheekLining(vec3 p){
 if(momentum||vTileUV.x>=.5||(nativeTiles?vOptics.z<.5:(abs(vTileUV.x-.25)<.11||vTileUV.y<=.84)))return 0.;
 float deep=1.-smoothstep(.101,.113,p.z);
 float height=1.-smoothstep(.025,.039,abs(p.y-1.535));
 float width=1.-smoothstep(.039,.046,abs(p.x));
 return deep*height*width*(1.-customFace.x)*(1.-clayMode);
}
SurfaceInfo surfaceAt(float facing,float nasal) {
 vec3 p=vForm; float y=p.y; float x=abs(p.x);
 float shade=clamp(vShade.x,0.,1.);
 float cavity=clamp(vShade.y,0.,1.);
 // Baked neutral occlusion can duplicate shading from the posed upper lip.
 // Attenuate only the exterior, retaining contact at the seal and nostrils.
 vec3 upper=(vec3(x,y,p.z)-vec3(.004,1.548,.125))/vec3(.023,.011,.02);
 float bounce=lipBounce*exp(-dot(upper,upper))*(1.-vFeatures.y)*(1.-clayMode);
 shade=mix(shade,1.,bounce);
 cavity=mix(cavity,1.,bounce);
 SkinSample tissue=sampleSkin(p,skinColor*vPigment);
 CustomChannels mapped=applyMaps(tissue.pigment,tissue.rough,cavity,shade);
 // New chest layers fade along the base of the neck in neutral metres.
 // Migrated layers carry their original coverage on the new face tile.
 float collar=nativeTiles?1.-smoothstep(1.38,1.46,y):clamp(((1.-vTileUV.y)/.985-.9)*10.,0.,1.);
 if(collarLayer>=0.&&customBlend>0.)collar=texture(customLayers,vec3(vTileUV.x*2.,1.-vTileUV.y,collarLayer)).a;
 customDetail(tissue.pigment,cavity,mapped,collar);
 MakeupSample paint=applyMakeup(tissue.pigment,tissue.rough,cavity);
 materialInstance(tissue,paint);
 float footRecess;
 footSkin(tissue,p,paint.specular,footRecess);
 handSkin(tissue,p);
 if(shinDefinition>0.)tissue.relief.slope+=shinSlope(p);
 // The face map here carries no cheek pigment. Carry a warm tissue
 // colour into the separate albedo, with its own ambient visibility.
 float lining=cheekLining(p);
 tissue.pigment=mix(tissue.pigment,vec3(.103,.013,.012),lining);
 tissue.rough=mix(tissue.rough,.53,lining);
 shade=mix(shade,.056,lining);
 vec3 skin=tissue.pigment;
 float fibres=0.,speck=0.;
 float suit,seam,stocking=0.;
 vec3 fabric;
 #ifdef STUDIO_PREVIEW
   // Fade the material mask once, before color, relief and lighting diverge.
   suit=aaPositive(studioCut())*studioOpacity;
   seam=0.;
   fabric=studioFabric;
 #else
   fabricGrain(p,fibres,speck);
   fittingSet(p,suit,seam,fabric);
 #endif
 float waist=y-1.038-.013*smoothstep(0.,.16,x);
 if(meshTop)suit*=1.-aaPositive(waist);
 if(meshShorts)suit*=aaPositive(waist);
 if(meshTop&&meshShorts)suit=0.;
 seam*=suit;
 if(knitOpacity>=.002){
   fabricGrain(p,fibres,speck);
   float rim=pow(1.-facing,1.5);
   float cuff=knitHeight-vCut.y;
   stocking=aaPositive(cuff);
   float welt=aaPositive(cuff)*aaPositive(.025-cuff);
   float rib=piping(cuff-.002,.002)+piping(cuff-.021,.00095);
   float toe=1.-smoothstep(.015,.056,p.y);
   float density=clamp(knitOpacity*(.72+.43*rim+.46*welt+.22*toe+.26*rib)+.07*rim,0.,.93);
   vec3 sock=skin*vec3(.86,.88,.94)*pow(1.-density,1.48)+vec3(.016,.017,.023)*density;
   sock+=vec3(.052,.047,.057)*pow(facing,6.)*density;
   sock*=1.+detailLevel*(.17*fibres+.14*speck);
   skin=mix(skin,sock,stocking);
   seam+=(welt*.68+rib*.46)*stocking;
 }
 customFabric(fabric,mapped,suit,collar);
 if(generatedRelief)nativeBodyRelief(p,suit,stocking,tissue.relief.slope,cavity);
 #ifdef STUDIO_PREVIEW
   else bodyRelief(p,suit,stocking,mapped,cavity);
 #endif
 vec3 base=mix(skin,fabric*(1.+.04*fibres+.09*speck),suit);
 base=mix(base,mix(vec3(.48,.477,.485),vec3(.316,.32,.345),suit),clayMode);
 vec3 rawColor=base;
 vec3 ao=mix(vec3(.44,.335,.32),vec3(1.),pow(shade,1.22));
 // Live nasal shading uses visibility in the lighting pass, never twice.
 float separate=mix(skinRegion.w,1.,nasal)*(1.-suit)*(1.-stocking)*(1.-clayMode);
 base*=mix(ao,vec3(1.),separate);
 base*=.8+.2*cavity;
 base*=1.+(.5-skinRelief.w)*.92*(1.-cavity)*(1.-suit)*(1.-stocking)*(1.-clayMode);
 SurfaceInfo material;
 material.paint=paint;
 material.albedo=base;
 material.baseColor=rawColor;
 material.mapped=mapped;
 material.occlusion=shade;
 material.footRecess=footRecess;
 material.cavity=cavity;
 material.skinRough=tissue.rough;
 material.pores=tissue.height;
 material.fold=tissue.fold;
 material.pigment=tissue.pigment;
 material.oil=tissue.oil;
 material.sweat=tissue.sweat;
 material.relief=tissue.relief;
 material.stocking=stocking;
 material.cloth=suit;
 material.seam=seam;
 material.micro=(speck*.21+fibres*.14)*detailLevel*(.08+.92*max(stocking,suit));
 return material;
}`;async function vo(e,{studio:t=!1}={}){const a=ha(),n=Ai(a),i=ua(),o=Da(),l=Na(),r={...l.uniforms,studioFabric:{value:new Y},studioOpacity:{value:1},animePreview:{value:!1},...Ct(),animeHead:{value:!1},animeViewToHead:{value:new xe},animeJawOpen:{value:0},studioClayTint:{value:new Y},studioClayRoughness:{value:.63},...i.uniforms,...o.uniforms,...a.uniforms,...n.uniforms,skinRenderFlags:{value:new J(1,1)},shinDefinition:{value:0},ankleGain:{value:new J},dorsalLeft:{value:new j(0,0,0,0)},dorsalRight:{value:new j(0,0,0,0)},crestLeft:{value:new j(0,0,0,0)},crestRight:{value:new j(0,0,0,0)},skinColor:{value:new Y},footFinish:{value:new j(0,0,0,0)},toeMatte:{value:new J},studySkin:{value:new J},toeJoints:{value:Array.from({length:5},()=>new J)},tailored:{value:!1},seamTension:{value:1},baseTint:{value:new Y},baseLayer:{value:!0},momentum:{value:e.engine==="momentum"},meshTop:{value:!1},meshShorts:{value:!1},knitOpacity:{value:0},knitHeight:{value:.563},detailLevel:{value:1},clayMode:{value:0}},c=new Yt({color:16777215,roughness:.54});t&&(c.defines.ANIME_GUIDE=1);const s=mi(d=>{c.userData.skinLibraryStatus=d,c.dispatchEvent({type:"bodytexture"})});Object.assign(r,s.uniforms),c.addEventListener("dispose",s.dispose),c.addEventListener("dispose",a.dispose),c.addEventListener("dispose",n.dispose),c.addEventListener("dispose",i.dispose),c.addEventListener("dispose",o.dispose);const u=e.anchor.length/3,m=new U(new Float32Array(u*3).fill(1),3),v=new Float32Array(u*4);for(let d=0;d<u;d++)v[4*d]=v[4*d+1]=1;const[f,p]=await Promise.all([Pi(e.engine,u),e.engine==="epic"?mt("studio/epic.ao"):dt("/humanoit/app/studio/"+e.engine+".ao")]);if(p.ok){const d=new Uint8Array(await p.arrayBuffer());if(d.length===u*2)for(let T=0;T<u;T++)v[4*T]=d[2*T]/255,v[4*T+1]=d[2*T+1]/255}const[h,S]=await Promise.all([oi(),t&&e.engine==="epic"?Et():null]),g=S??(t&&e.blocks?Pt():null);r.nativeTiles={value:!!e.nativeOnly},r.generatedRelief={value:!!g?.procedural},r.bodyDetailMap={value:g?.texture??null},r.bodyDefinition={value:0};const y=g&&ci(g,r.bodyDetailMap,d=>{c.userData.bodyTextureStatus=d,c.dispatchEvent({type:"bodytexture"})});y&&c.addEventListener("dispose",y.dispose);const w=ma();r.lipSurface=w.uniform,c.addEventListener("dispose",w.dispose),r.skinMicro={value:h.texture},c.addEventListener("dispose",h.release);const b={footRelief:new U(new Float32Array(u*4),4),footField:new U(new Float32Array(u*4),4),footVein:new U(new Float32Array(u*4),4),footStyle:new U(new Float32Array(u*4),4),optics:f,lipBand:ga(e),features:new U(va(e),4),form:new U(e.anchor,3),cut:new U(ft(e),2),pigment:m,shade:new U(v,4)};if(e.lining){const d=new U(new Float32Array(u*3),3);for(let T=0;T<u;T++)d.setXY(T,f.getX(T),f.getY(T));b.optics=d}t&&(b.animeGuide=new U(new Float32Array(u*4),4).setUsage(Jt));const B=b.cut.array;let k,z,L,P,A,x;function F(d,T){const V=b.animeGuide;!V||!e.topology||!r.animePreview.value||L===d.array&&P===d.version&&A===T?.array&&x===T?.version||(z??=Rt(e),z(T?.array,d.array,V.array),A=T?.array,x=T?.version,V.needsUpdate=!0,L=d.array,P=d.version)}r.nailTransmission={value:St(b.shade)};const M=`
    attribute vec3 form,pigment,lipBand;
    varying vec2 vTileUV,vNativeUV;
    varying vec3 vLipBand;
    attribute vec3 optics;
    attribute vec4 shade;
    attribute vec4 footRelief;
    varying vec4 vFootRelief;
    centroid varying vec3 vOptics;
    attribute vec2 cut;
    attribute vec4 features,footField,footVein,footStyle;
    varying vec4 vFootField,vFootVein,vFootStyle;
    varying vec4 vFeatures;
    varying vec2 vCut;
    varying vec3 vForm,vPigment;
    varying vec4 vShade;`,D=t&&!!e.tileUV;D&&(c.defines.HUMANOIT_TILES=1,c.defaultAttributeValues={...c.defaultAttributeValues,tileUV:[0,0]});const C="vNativeUV=uv; vTileUV=uv; vLipBand=lipBand; vOptics=optics; vFeatures=features; vCut=cut; vForm=form; vPigment=pigment; vShade=shade; vFootRelief=footRelief; vFootField=footField; vFootVein=footVein; vFootStyle=footStyle;",R=Ca(c),_=Ka(c);c.onBeforeCompile=d=>{Xt(d),Object.assign(d.uniforms,r);const T=t?`varying vec4 vAnimeGuide;
`:"",V=t?"vAnimeGuide=vec4(normalMatrix*(normal+animeGuide.xyz),animeGuide.w);":"",H=D?`attribute vec2 tileUV;
`:"",ae=D?C.replace("vTileUV=uv;","vTileUV=tileUV;"):C;d.vertexShader=H+(t?`attribute vec4 animeGuide;
`:"")+T+M+`
`+d.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
`+ae+V),d.fragmentShader=T+(t?At:"")+Oi+`
`+d.fragmentShader.replace("#include <lights_physical_pars_fragment>",`#include <lights_physical_pars_fragment>
`+Si).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      // At a folded lip corner the area-weighted shared vertex normal
      // can point behind a tiny triangle. Keep its tangent direction,
      // limiting only the component along the actual deformed facet.
      vec3 fold=vec3(abs(vForm.x),vForm.yz)-vec3(.024,1.535,.110);
      bool atSeal=!momentum && dot(fold,fold)<.000144;
      vec3 facet=vec3(0.);
      if(atSeal){
        vec3 area=cross(dx,dy);
        facet=area*inversesqrt(max(1.e-24,dot(area,area)));
        float projection=dot(normal,facet);
        if(projection<.24)normal=normalize(normal+(.24-projection)*facet);
      }
      vec3 facingView=normalize(vViewPosition);
      float facing=saturate(dot(facingView,normal));
      // Respect authored base colors that replace the procedural complexion.
      bool proceduralFace=!momentum;
      float nasal=proceduralFace ? nasalRegion(vForm,vShade.x)*(1.-customFace.x) : 0.;
      SurfaceInfo surface=surfaceAt(facing,nasal);
      diffuseColor.rgb=surface.albedo;
      skinMacroNormal=normal;
      skinExposure=(1.-surface.cloth)*(1.-surface.stocking)*(1.-clayMode);
      ${Mi}
      // A highly visible lower rim still diffuses light even where the
      // inner-wall mask saturates. Use the existing skin profile and thickness.
      nasal*=skinExposure;
      float access=smoothstep(.13,.91,surface.occlusion);
      float rim=nasal*access;
      skinWeight=max(skinWeight,.35*rim);
      metalnessFactor=surface.paint.metal*skinExposure;
      skinOilWeight*=surface.paint.fuzz;
      roughnessFactor=mix(surface.skinRough,.77,surface.cloth)-surface.stocking*.117+surface.micro*.16;
      #ifdef STUDIO_PREVIEW
        diffuseColor.rgb*=mix(vec3(1.),studioClayTint,clayMode);
        roughnessFactor=mix(roughnessFactor,studioClayRoughness,clayMode);
      #else
        roughnessFactor=mix(roughnessFactor,.63,clayMode);
      #endif
      // A derivative height gradient resolves the fine binding of the fabric
      // without depending on UV scale or tangent discontinuities.
      vec3 bx=cross(dy,normal),by=cross(normal,dx);
      float det=dot(dx,bx);
      float bump=.00042*surface.seam+.000065*surface.micro+.000105*skinExposure*surface.pores;
      vec3 slope=skinExposure*surface.relief.slope;
      vec2 grad=vec2(dot(slope,dFdx(vForm)),dot(slope,dFdy(vForm)));
      float strain=lipSlopeGain(vForm,dx,dy);
      vec3 stepN=sign(det)*((dFdx(bump)*strain+grad.x)*bx+(dFdy(bump)*strain+grad.y)*by);
      normal=normalize(max(1.e-10,abs(det))*normal-stepN);
      vec3 broadNormal=normal;
      normal=mapNormal(dx,dy,skinMacroNormal,normal,surface.mapped,skinExposure,surface.cloth*(1.-clayMode));
      // A stretched, polished joint retains the broader hood and tendon
      // shape while reducing the imprint of fine registered skin lines.
      float jointGloss=vForm.y>.45?skinExposure*smoothstep(.04,.94,vFootField.w):0.;
      if(jointGloss>0.){
        normal=normalize(mix(normal,broadNormal,.52*jointGloss));
        skinFilmWidth=mix(skinFilmWidth,min(.30,skinFilmWidth),jointGloss);
      }
      // Resolve the broader ridges in diffuse lighting as well as in the
      // oil highlight. Keep this local to exposed dorsal skin.
      float dorsal=skinExposure*smoothstep(.02,.6,max(vFootRelief.x,vFootVein.w*vFootStyle.z));
      if(shinDefinition>0.)dorsal=max(dorsal,1.27*skinExposure*shinMask(vForm)*smoothstep(0.,.6,shinDefinition));
      if(dorsal>0.){
        float response=.62-.09*smoothstep(.02,.6,-vFootVein.w);
        skinMacroNormal=normalize(mix(skinMacroNormal,normal,response*dorsal));
      }
      if(atSeal && dot(normal,facet)<.12)
        normal=normalize(normal+(.12-dot(normal,facet))*facet);
      `).replace("#include <lights_physical_fragment>",`#include <lights_physical_fragment>
      material.specularColor=mix(material.specularColor,vec3(skinLight.w*surface.paint.specular*2.),skinWeight*(1.-metalnessFactor));`).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
      ${Li}
      // Separate AO normally affects only ambient irradiance.
      if(handBloodDepth>0.)reflectedLight.indirectDiffuse*=exp(.8*handBlood*handBloodDepth);
      float ambient=mix(1.,surface.occlusion,skinRegion.w*skinExposure);
      // The studio fill and edge lights have no shadow maps. Limit their
      // reach inside the opening and keep bounced light warm at the rim.
      vec3 bounce=mix(vec3(.21,.13,.105),vec3(.86,.70,.66),access);
      reflectedLight.indirectDiffuse*=mix(vec3(ambient),surface.occlusion*bounce,nasal);
      reflectedLight.directDiffuse*=mix(1.,mix(.014,.77,access*access),nasal);
      reflectedLight.indirectSpecular*=mix(ambient,access,nasal);
      // The short lateral hollow partly shields grazing studio lights.
      // Keep a soft diffuse return from the surrounding tissue.
      float blocked=surface.footRecess*skinExposure;
      reflectedLight.indirectDiffuse*=1.-blocked;
      reflectedLight.indirectSpecular*=1.-blocked;
      reflectedLight.directDiffuse*=1.-blocked*vec3(.66,.82,.84);
      reflectedLight.directSpecular*=1.-.82*blocked;
      // Nearby toe walls block the sky and reflections. Keep some direct
      // light in the narrowest gaps to approximate soft tissue transport.
      if(skinExposure>0. && vShade.z+vShade.w>0.){
        // A smoothed normal on the underside of the web can face away
        // from the eye even on a visible triangle. Fade its direct lobe at
        // grazing angles and preserve light scattered into the recess.
        float underside=1.-smoothstep(.008,.016,vForm.y);
        float grazing=1.-smoothstep(-.09,.09,dot(skinMacroNormal,facingView));
        float visibleWeb=1.-skinExposure*grazing*underside*smoothstep(0.,.025,vShade.z);
        reflectedLight.directDiffuse*=visibleWeb;
        reflectedLight.directSpecular*=visibleWeb;
        // Two facing walls reduce the open fraction of the hemisphere
        // on both sides. Keep slightly more long-wavelength return.
        float openSky=1.-clamp(vShade.z,0.,1.);
        float enclosed=(1.-openSky*openSky)*skinExposure;
        // A little red-weighted return between adjacent pads. Only
        // relax the diffuse occlusion, leaving reflections blocked.
        float tissueCover=(vForm.x>0.?studySkin.x:studySkin.y)*skinMask()
          *(1.-smoothstep(.055,.10,vForm.y));
        float softWeb=enclosed*(1.-.39*tissueCover);
        float fold=clamp(vShade.w,0.,1.)*skinExposure;
        fold*=1.-.22*tissueCover;
        // The thin skin in a nail groove returns more red light. The
        // transfer remains absorptive in all three channels.
        float transfer=vForm.x>0.?nailTransmission.x:nailTransmission.y;
        vec3 absorption=vec3(1.30,1.36,1.37)-transfer*vec3(.72,-.072,-.23);
        vec3 bounceLight=exp(-vec3(.47,.73,.78)*softWeb-absorption*fold);
        reflectedLight.indirectDiffuse*=bounceLight*(1.-.86*softWeb);
        reflectedLight.directDiffuse*=bounceLight*(1.-.57*softWeb);
        reflectedLight.indirectSpecular*=(1.-.96*enclosed)*exp(-1.68*fold);
        reflectedLight.directSpecular*=(1.-.88*enclosed)*exp(-2.04*fold);
      }
      // Translucent tissue scatters light into the outer contact crease.
      // Confine the lift to the exposed rim, retaining the occluded cavity.
      if(lipResponse.x>0. && vLipBand.z>0.){
        float seam=1.-smoothstep(.0,.77,abs(vLipBand.y));
        float spread=seam*lipResponse.x*skinExposure*lipBorder(vForm)*vLipBand.z;
        reflectedLight.indirectDiffuse+=spread*surface.albedo*vec3(.88,.62,.56);
      }
      // Only mapped folds carry a signed height and a measured wetness
      // response. They travel with the lip even when the highlight moves.
      float groove=clamp(surface.fold.x*1.10,-.38,.12)*skinExposure;
      reflectedLight.indirectDiffuse*=1.+groove;
      reflectedLight.directDiffuse*=1.+groove;
      float wet=surface.fold.y*skinExposure;
      // The film thins towards the rim and corners. Keep glints
      // on the rolled wet surface instead of the skin over the bow.
      float rimFilm=max(smoothstep(.015,.023,abs(vForm.x)),smoothstep(.4,.93,vLipBand.y));
      float dryEdge=rimFilm*lipBorder(vForm)*vLipBand.z*skinExposure*lipResponse.x;
      reflectedLight.directSpecular*=(1.+wet*.9)*(1.-.92*dryEdge);
      reflectedLight.indirectSpecular+=wet*.29*vec3((reflectedLight.directDiffuse.r+reflectedLight.indirectDiffuse.r)/max(.1,surface.albedo.r));
      reflectedLight.indirectSpecular*=(1.+wet*.48)*(1.-.85*dryEdge);
      // Fine creases occlude some fill light even outside specular highlights.
      float crease=lipControls.y*clamp(-surface.pores*.56,0.,.52)*skinExposure*outerLip;
      reflectedLight.indirectDiffuse*=1.-crease;
      reflectedLight.directDiffuse*=1.-.46*crease;
      // Approximate short-range occlusion below a projecting lower rim.
      // Its distance follows the anatomical rim through pose changes.
      // Keep it out of the pigment texture and fade on upward facing skin.
      if(lipShelfShade>0. && vLipBand.y<-.85 && vLipBand.z>0.){
        float d=(vLipBand.x+.92)/1.31;
        float zone=exp(-d*d)*(1.-smoothstep(.006,.018,abs(vForm.x)));
        float fold=lipShelfShade*zone*skinExposure*vLipBand.z*(1.-smoothstep(.0,.62,inverseTransformDirection(skinMacroNormal,viewMatrix).y));
        reflectedLight.indirectDiffuse*=1.-.93*fold;
        reflectedLight.indirectSpecular*=1.-.90*fold;
        reflectedLight.directDiffuse*=1.-.67*fold;
      }
      // Occlude reflections behind the lip seal and in the nostrils. A
      // front-facing lip keeps its own glossy highlight and pore response.
      float polish=.67+.21*lipBorder(vForm)+.25*vFeatures.w;
      float inner=vFeatures.y*(1.-.35*rim);
      float reflection=mix(1.,mix(polish,skinLight.x*1.56,skinMask())*(1.-.992*inner),skinExposure);
      reflectedLight.directSpecular*=reflection*mix(1.,access,nasal);
      reflectedLight.indirectSpecular*=reflection;
      // Studio key and environment light reach this surface only through
      // the aperture. A little scattered light remains even at the back.
      float cheek=cheekLining(vForm);
      reflectedLight.directSpecular*=1.-.986*cheek;
      reflectedLight.indirectSpecular*=1.-.98*cheek;
      reflectedLight.directDiffuse*=1.-.922*cheek;
      reflectedLight.indirectDiffuse*=1.-.64*cheek;
      reflectedLight.indirectDiffuse+=vec3(.0032,.00049,.00047)*cheek;`).replace("#include <opaque_fragment>",`
      float grazing=pow(1.-facing,3.);
      outgoingLight+=grazing*(surface.cloth*.035+surface.stocking*.043)*vec3(.9,.93,1.);
      #if defined(STUDIO_PREVIEW) && defined(ANIME_GUIDE)
        if(animePreview){
          vec3 eye=isOrthographic?vec3(0.,0.,1.):facingView;
          float cloth=max(surface.cloth,surface.stocking);
          vec3 base=mix(skinColor,surface.baseColor,mix(.045,1.,cloth));
          // Follow the neutral fabric coordinates as legs bend. Fade the
          // fill out at the waist and keep the rear fold legible.
          float fill=surface.cloth*(1.-smoothstep(.80,1.055,vCut.y))*mix(.7,1.,smoothstep(-.07,.04,vForm.z));
          float dorsum=smoothstep(-.013,.055,-vForm.z)*(1.-smoothstep(.124,.224,abs(vForm.x)))*
            smoothstep(.83,1.035,vForm.y)*(1.-smoothstep(1.39,1.465,vForm.y));
          float collar=(1.-cloth)*smoothstep(1.392,1.45,vForm.y)*(1.-smoothstep(1.477,1.50,vForm.y))*
            (1.-smoothstep(.074,.133,abs(vForm.x)));
          outgoingLight=animeShade(normalize(vNormal),eye,base,cloth,surface.occlusion,vViewPosition,
            normalize(vAnimeGuide.xyz),fill,dorsum,animeBackRelief(vForm,vAnimeGuide.w,dorsum),collar);
          // A restrained inline follows the border between the two
          // materials. Its width is in pixels and follows the cut in pose.
          float cut=studioCut();
          float width=max(.0001,fwidth(cut));
          float hem=studioOpacity*(1.-smoothstep(.08,.94,abs(cut)/width));
          if(!(meshTop||meshShorts))outgoingLight*=1.-vec3(.62,.90,.86)*animeDetailInk*hem;
        }
      #endif
      ${Fi}
      #include <opaque_fragment>`),R.compile(d),_.compile(d)};function I(){r.baseTint.value.set(ra??r.skinColor.value),r.studioFabric.value.set(Ke.color),r.studioOpacity.value=Ke.opacity/100}function G(d){const T=Tt(d)?.flags;r.skinRenderFlags.value.set(T?.bSubsurfaceScattering===!1?0:1,T?.bTransmissionForAllLights===!1?0:1)}function q(d){a.update(d)}function N(d){const T=d.shade==="clay"?d.clayShading??d.pipelineSettings?.clay:null,V=r.studioClayTint.value.set(T?.tint??ye);V.r/=ye.r,V.g/=ye.g,V.b/=ye.b,r.studioClayRoughness.value=.63*((T?.roughness??72)/72)}function W(d,T,V=!1){const H=t&&V?k??=ft(e,{animeNeck:!0}):B;b.cut.array!==H&&(b.cut.array=H,b.cut.needsUpdate=!0),G(d.quality),l.update(d),i.update(d,e.engine==="epic"?aa(d.footDetail):void 0),o.update(d),w.update(d.lipMap),a.update(d);const ae=n.update(d);s.update(qe(d)?d.skinLibrary:"procedural",ae),y?.select(ae.skinBodyTexture),r.bodyDefinition.value=g&&d.shade==="studio"&&qe(d)?ae.skinBodyDefinition*.01:0;const ue=d.clothing===!1;r.baseLayer.value=ue,r.tailored.value=e.engine==="epic"&&!!d.tailored,r.seamTension.value=(d.seamTension??70)/70;const ie=d.footDetail;r.ankleGain.value.set(He(ie?.left),He(ie?.right)),Ba(r.footFinish.value,ie,r.toeMatte.value,r.toeJoints.value,r.studySkin.value),$e(r.dorsalLeft.value,r.crestLeft.value,ie?.left),$e(r.dorsalRight.value,r.crestRight.value,ie?.right),r.skinColor.value.set(d.skin),I(),r.knitOpacity.value=ue?0:d.stockings*.01,r.knitHeight.value=.497+.00128*d.stockTop,r.meshTop.value=!ue&&!!d.meshTop,r.meshShorts.value=!ue&&!!d.meshShorts,r.animePreview.value=d.renderStyle==="anime"&&d.shade==="studio",r.animePreview.value&&Ot(r,d),r.clayMode.value=d.shade==="studio"?0:1,t&&N(d),r.detailLevel.value=d.details*.01,T&&(m.array.set(T),m.needsUpdate=!0)}return{attributes:b,uniforms:r,material:c,shadows:R,keyDisk:_,update:W,animeNormals:F,updatePolish:q,updateClayShading:N,quality:G,refreshBaseTint:I,attrs:M,assign:C,overrides:i,makeup:o,library:s}}export{uo as A,ja as B,Oi as C,wt as a,ba as b,vo as c,kt as d,La as e,Sa as f,Tt as g,Je as h,ke as i,bt as j,fo as k,Xa as l,gt as m,oo as n,Qa as o,so as p,ti as q,ee as r,mo as s,no as t,lo as u,po as v,ro as w,co as x,Ci as y,ho as z};
