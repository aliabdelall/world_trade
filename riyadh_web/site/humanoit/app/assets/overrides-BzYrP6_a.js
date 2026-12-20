import{l as T,V as S,an as D,Z as R,_ as V,x as G,f as E,am as j,b as W}from"./three.core-D8pcPryA.js";const P=["BaseColor","Normal","Cavity"],L=["BaseColor","Normal","Mask"],A=[...P.map(a=>"mapChest"+a),...L.map(a=>"mapBodyUnderwear"+a),...L.slice(0,2).map(a=>"mapChestUnderwear"+a)];function q(a,t,i={}){const o=A.filter(l=>a[l]);if(!o.length)return{};const c=o.length,e=Math.min(t,2048,Math.max(...o.map(l=>Math.max(a[l].width,a[l].height)))),u=new Uint8Array(e*e*4*c),r={},s=document.createElement("canvas");s.width=s.height=e;const n=o.find(l=>l.startsWith("mapChest")&&i[l]?.collar),f=s.getContext("2d",{alpha:!!n,willReadFrequently:!0});f.imageSmoothingQuality="high";for(const[l,d]of o.entries())r[d]=l,f.clearRect(0,0,e,e),f.drawImage(a[d],0,0,e,e),u.set(f.getImageData(0,0,e,e).data,l*e*e*4);return s.width=s.height=1,{map:z(u,e,c),indices:r,size:e,mask:r[n]}}function z(a,t,i){const o=new D(a,t,t,i);return o.name="Regional surface maps",o.minFilter=R,o.magFilter=V,o.generateMipmaps=!0,o.needsUpdate=!0,o}function Q(a,t){const i=Math.sqrt(t.length/4),o=a?.image.width??i;if(!a)return z(t,o,1);const{depth:c,data:e}=a.image,u=o*o*4*(c+1);let r;if(!e.byteOffset&&e.buffer.byteLength===u?r=new Uint8Array(e.buffer):(r=new Uint8Array(u),r.set(e),a.image.data=r.subarray(0,e.length)),a.dispose(),o===i)r.set(t,e.length);else{const s=new Uint32Array(t.buffer,t.byteOffset,t.length/4),n=new Uint32Array(r.buffer,e.length),f=Uint32Array.from({length:o},(l,d)=>Math.floor((d+.5)*i/o));for(let l=0,d=0;l<o;l++){const m=i*f[l];for(let p=0;p<o;p++)n[d++]=s[m+f[p]]}}return z(r,o,c+1)}function _(){const a={collarLayer:{value:-1},customLayers:{value:null},footLayer:{value:-1},customChest:{value:new S(-1,-1,-1)},customKnit:{value:new S(-1,-1,-1)},customCollar:{value:new T(-1,-1)},customBlend:{value:0}};let t={},i,o;function c(s){o?.dispose(),i=s,o=s?Q(t.map,s):null,a.customLayers.value=o??t.map??null,a.footLayer.value=o?o.image.depth-1:-1}function e(s={}){t.map!==s.map&&t.map?.dispose(),t=s,a.collarLayer.value=s.mask??-1,c(i);const n=A.map(f=>t.indices?.[f]??-1);for(const[f,l]of["customChest","customKnit","customCollar"].entries())a[l].value.fromArray(n,f*3)}function u(s,n){n!==i&&c(n),a.customBlend.value=t.map?s:0}function r(){i=void 0,e()}return{uniforms:a,use:e,update:u,dispose:r}}const J=`
uniform highp sampler2DArray customLayers;
uniform vec3 customChest,customKnit;
uniform vec2 customCollar;
uniform float customBlend,collarLayer;
vec3 layerRGB(vec2 st,vec2 dx,vec2 dy,float layer){
  return textureGrad(customLayers,vec3(st,layer),dx,dy).rgb;
}
vec3 layerN(vec3 n){
  vec3 t=n*2.-1.;
  return normalize(vec3(t.x,t.y*customGreen,max(.001,t.z)));
}
void customDetail(inout vec3 color,inout float cavity,inout CustomChannels c,float collar){
  if(customBlend<=0.)return;
  vec2 st=vec2(vTileUV.x*2.,1.-vTileUV.y);
  vec2 dx=dFdx(st),dy=dFdy(st);
  if(st.x>=1.)return;
  float chest=customBlend*collar;
  if(chest>0.){
    if(customChest.x>=0.)color=mix(color,sRGBTransferEOTF(vec4(layerRGB(st,dx,dy,customChest.x),1.)).rgb,chest);
    if(customChest.y>=0.){
      c.ts=normalize(mix(c.ts,layerN(layerRGB(st,dx,dy,customChest.y)),chest));
      c.normalAmount=mix(c.normalAmount,1.,chest);
    }
    if(customChest.z>=0.)cavity=mix(cavity,layerRGB(st,dx,dy,customChest.z).r,chest);
  }
}
// Underlayer maps can modulate the garment and its relief. The fitted panel's
// silhouette and opacity are independent of the imported mask.
void customFabric(inout vec3 cloth,inout CustomChannels c,float suit,float collar){
  if(customBlend<=0.)return;
  vec2 st=vec2(vTileUV.x*2.,1.-vTileUV.y);
  vec2 dx=dFdx(st),dy=dFdy(st);
  bool face=st.x<1.;
  vec2 ids=face?customCollar:customKnit.xy;
  float k=customBlend;
  if(face)k*=collar;
  else {
    st.x-=1.;
    if(customKnit.z>=0.)k*=layerRGB(st,dx,dy,customKnit.z).r;
  }
  if(suit*k<=0.)return;
  if(ids.x>=0.)cloth=mix(cloth,sRGBTransferEOTF(vec4(layerRGB(st,dx,dy,ids.x),1.)).rgb,k);
  if(ids.y>=0.){
    c.clothDirection=layerN(layerRGB(st,dx,dy,ids.y));
    c.clothNormal=k;
  }
}
`,N=["BaseColor","Normal","Roughness","Cavity","Occlusion"],U=["Face","Body"],F=U.flatMap(a=>N.map(t=>"map"+a+t)),H=[...F,...A],Y=["CM1","CM2","CM3","WM1","WM2","WM3"].map(a=>"mapFace"+a),k={min:32,max:8192,maxArea:4096*4096*2};async function X(a){const t=a instanceof Uint8Array?a:new Uint8Array(a),i=(c,...e)=>e.every((u,r)=>t[c+r]===u);if(!i(0,137,80,78,71,13,10,26,10)&&!i(0,255,216,255)&&!(i(0,82,73,70,70)&&i(8,87,69,66,80)))throw Error("Choose a PNG, JPEG or WebP texture.");if(t.length>4e7)throw Error("Choose a texture under 40 MB.");const o=await createImageBitmap(new Blob([t]),{colorSpaceConversion:"none",premultiplyAlpha:"none"});if(Math.min(o.width,o.height)<k.min||Math.max(o.width,o.height)>k.max||o.width*o.height>k.maxArea)throw o.close(),Error("Use a texture from 32 px to 8K, up to 32 megapixels.");return o}function I(a,t,i,o){const c=a.flat().filter(Boolean);if(!c.length)return;const e=o??Math.min(4096,i>>1,Math.max(...c.map(n=>Math.max(n.width,n.height)))),u=document.createElement("canvas");u.width=2*e,u.height=e;const r=u.getContext("2d",{alpha:!1});r.fillStyle=t===0?"#ffffff":t===1?"#8080ff":"#80ffff",r.fillRect(0,0,u.width,e),r.imageSmoothingQuality="high";for(let n=0;n<2;n++)if(a[n].some(Boolean))if(t<2)r.drawImage(a[n][0],n*e,0,e,e);else{const f=r.getImageData(n*e,0,e,e);for(let l=0;l<3;l++)if(a[n][l]){r.drawImage(a[n][l],n*e,0,e,e);const d=r.getImageData(n*e,0,e,e).data;for(let m=0;m<d.length;m+=4)f.data[m+l]=d[m]}r.putImageData(f,n*e,0)}const s=new j(u);return s.name=["Custom base color","Custom tangent normal","Custom roughness cavity occlusion"][t],t===0&&(s.colorSpace=W),s.anisotropy=4,s}function Z(a,t){const i=[a.map(n=>n.slice(1,2)),a.map(n=>n.slice(2,5))],o=i.flat(2).filter(Boolean);if(!o.length)return{};const c=Math.min(4096,t>>1,Math.max(...o.map(n=>Math.max(n.width,n.height)))),e=i.map(n=>n.flat().some(Boolean)),u=e.filter(Boolean).length,r=new Uint8Array(8*c*c*u);for(const[n,f]of i.entries()){if(!e[n])continue;const l=I(f,n+1,t,c),d=l.image;r.set(d.getContext("2d").getImageData(0,0,2*c,c).data,n&&e[0]?8*c*c:0),d.width=d.height=1,l.dispose()}const s=new D(r,2*c,c,u);return s.name="Custom tangent and surface detail",s.generateMipmaps=!0,s.minFilter=R,s.magFilter=V,s.anisotropy=4,s.needsUpdate=!0,{map:s,maskIndex:u-1}}function ee(){const a=["customAlbedo","customRelief"],t=Object.fromEntries(a.map(m=>[m,{value:null}])),i=Array.from({length:2},()=>new G(0,0,0,0));for(let m=0;m<2;m++)t["custom"+U[m]]={value:new G(0,0,0,0)};t.customAO={value:new T},t.customGreen={value:1},t.customMaskIndex={value:0};const o=_();Object.assign(t,o.uniforms);let c="",e="",u=!1,r=!1,s=[0,0];function n(){for(const m of a){const p=t[m].value;p&&(p.dispose(),p.isCanvasTexture&&(p.image.width=p.image.height=1)),t[m].value=null}}function f(){n(),o.dispose(),u=r=!1,c=e=""}async function l(m,p,b=8192){const g=h=>h.filter(v=>m[v]).map(v=>v+"="+m[v].id).join(","),x=g(F),C=g(A),O=[...x!==e?F:[],...C!==c?A:[]].filter(h=>m[h]),M={},B=[];try{for(const y of O)M[y]=await X(await p(m[y].id));const h=x!==e?U.map(y=>N.map(w=>M["map"+y+w])):null;let v;if(h&&(B.push(I(h.map(y=>y.slice(0,1)),0,b)),v=Z(h,b),B.push(v.map)),C!==c&&o.use(q(M,b,m)),h){n(),t.customMaskIndex.value=v.maskIndex??0;for(const[y,w]of a.entries())t[w].value=B[y]??null;for(const[y,w]of h.entries())i[y].fromArray(w.map(K=>K?1:0));s=h.map(y=>y[4]?1:0)}u=!!(x||C),c=C,e=x}catch(h){for(const v of B)v?.dispose();throw h}finally{for(const h of Object.values(M))h.close()}}function d(m,p){r=u&&m.textureOverrides===!0&&m.shade==="studio";const b=g=>r?E.clamp((m["map"+g+"Strength"]??100)/100,0,1):0;for(const[g,x]of U.entries()){const C=b(x);t["custom"+x].value.copy(i[g]).multiplyScalar(C),t.customAO.value.setComponent(g,C*s[g])}o.update(b("Body"),p),t.customGreen.value=m.textureDirectX?-1:1}return{restore:l,update:d,dispose:f,uniforms:t,get enabled(){return r||t.footLayer.value>=0}}}const te=`
varying vec2 vTileUV,vNativeUV;
uniform sampler2D customAlbedo;
uniform highp sampler2DArray customRelief;
uniform float customMaskIndex;
uniform vec4 customFace,customBody;
uniform vec2 customAO;
uniform float customGreen;
struct CustomChannels {
  vec4 bodySlope;
  float normalAmount;
  vec3 ts;
  float clothNormal;
  vec3 clothDirection;
};
${J}
CustomChannels applyMaps(inout vec3 color,inout float roughness,inout float cavity,inout float ao){
  float body=step(.5,vTileUV.x);
  vec4 flags=mix(customFace,customBody,body);
  float amount=mix(customAO.x,customAO.y,body);
  CustomChannels c;
  c.bodySlope=vec4(0.);
  c.ts=vec3(0.,0.,1.);
  c.clothNormal=0.;
  c.clothDirection=c.ts;
  c.normalAmount=flags.y;
  if(flags.x>0.)color=mix(color,texture2D(customAlbedo,vTileUV).rgb,flags.x);
  if(flags.y>0.){
    vec3 ts=texture(customRelief,vec3(vTileUV.x,1.-vTileUV.y,0.)).xyz*2.-1.;
    ts.y*=customGreen;
    c.ts=normalize(vec3(ts.xy,max(.001,ts.z)));
  }
  if(flags.z+flags.w+amount>0.){
    vec3 channels=texture(customRelief,vec3(vTileUV.x,1.-vTileUV.y,customMaskIndex)).rgb;
    roughness=mix(roughness,channels.r,flags.z);
    cavity=mix(cavity,channels.g,flags.w);
    ao=mix(ao,channels.b,amount);
  }
  return c;
}
vec3 blendSurfaceNormal(vec3 procedural,vec3 mapped,vec3 garment,CustomChannels c,float skin,float cloth){
  vec3 surface=mix(procedural,mapped,c.normalAmount*skin);
  return normalize(mix(surface,garment,c.clothNormal*cloth));
}
vec3 mapNormal(vec3 dx,vec3 dy,inout vec3 origin,vec3 procedural,CustomChannels c,float skin,float cloth){
  vec2 u=dFdx(vTileUV),v=dFdy(vTileUV);
  float signD=sign(u.x*v.y-u.y*v.x);
  vec3 t=(dx*v.y-dy*u.y)*signD;
  vec3 b=(dy*u.x-dx*v.x)*signD;
  t-=origin*dot(t,origin);
  float mixAmount=c.normalAmount*skin+c.clothNormal*cloth;
  if((mixAmount<.00001&&dot(c.bodySlope,c.bodySlope)==0.)||dot(t,t)<1.e-23)return procedural;
  t=normalize(t);
  vec3 ortho=cross(origin,t)*sign(dot(b,cross(origin,t)));
  // The broad forms affect diffuse scattering too. Keep the small-scale
  // grain in the surface normal, below any custom normal map.
  vec3 broad=t*c.bodySlope.x+ortho*c.bodySlope.y;
  procedural=normalize(procedural+broad+t*c.bodySlope.z+ortho*c.bodySlope.w);
  vec3 detail=normalize(t*c.ts.x+ortho*c.ts.y+origin*c.ts.z);
  vec3 garment=normalize(mat3(t,ortho,origin)*c.clothDirection);
  origin=normalize(origin+broad*(1.-mixAmount));
  return blendSurfaceNormal(procedural,detail,garment,c,skin,cloth);
}`;export{U as a,P as b,N as c,X as d,ee as e,L as f,Y as l,te as o,H as t};
