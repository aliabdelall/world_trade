import{packFetch as V}from"./pack-reader-CdtAuj15.js";import"./three.module-CSaGtfEI.js";import{g as O}from"./shader-BDxM-ri1.js";import{M as S}from"./damage-record-B6B5tOgl.js";import{a as E}from"./tear-pattern-sH23qLTr.js";import{s as X,t as H}from"./stocking-pack-CpKoMJ0f.js";import{an as Y,Z,_ as K,Y as q,a6 as j,a7 as J,X as Q,d as $,V as C,x as ee,C as te,a as ae}from"./three.core-D8pcPryA.js";import{B as ie}from"./fabric-DparE7iM.js";import{s as k,c as D}from"./mesh-DYbngqGe.js";async function oe(e,a,r){const i=new Uint8Array(e.length/4),t=a*4;for(let o=0,g=0;o<e.length;o+=t*2){if(o%(t*128)===0&&r&&!await r())return null;for(let s=o;s<o+t;s+=8)for(let c=s;c<s+4;c++)i[g++]=e[c]+e[c+4]+e[c+t]+e[c+t+4]+2>>2}return i}const re="/stockings/stocking-tears.bin",p=new Set,T=new WeakMap;let u,h,N,v,y;function U(e){if(e!==u){u!==v&&u!==y&&u.dispose(),u=e;for(const a of p)for(const r of a.slots)r.g_tearAtlas.value=u}}const ne=new Q,F=new $;function Me(e,a,r){if(v&&y){const i=a*Math.abs(e.projectionMatrix.elements[5])*.5/(e.isPerspectiveCamera?Math.max(e.near,r-.32):1);let t=!e.userData.studioViewport;for(const o of p){const g=o.mesh;if(!(g?.geometry.boundingBox&&!o.editing&&(F.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse).multiply(g.matrixWorld),!ne.setFromProjectionMatrix(F).intersectsBox(g.geometry.boundingBox)))&&(o.editing||i*o.extent>(u===v?320:440))){t=!0;break}}U(t?v:y)}return u?.image.width??0}function I(e,a,r){const i=new Y(e,a,a,r);return i.minFilter=Z,i.magFilter=K,i.generateMipmaps=!0,i.needsUpdate=!0,i}async function le(e){try{const a=await V(re,{signal:e.signal});if(!a.ok)throw Error("HTTP "+a.status);const r=new Uint8Array(await new Response(a.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());if(e!==h)return;if(r.length!==8*1024*1024*4)throw Error("Invalid stocking mask size");E(r),U(v=I(r,1024,8));for(const i of p)i.refresh?.();return oe(r,1024,()=>new Promise(i=>setTimeout(()=>i(e===h),0))).then(i=>{if(!(!i||e!==h)){y=I(i,512,8);for(const t of p)t.refresh?.()}}),!0}catch(a){e.signal.aborted||console.error("Stocking detail failed to load",a)}}function W(e){p.size||(u=I(H,128,7),h=new AbortController,N=le(h)),p.add(e)}function G(e){if(p.delete(e)){e.table?.dispose();for(const a of e.slots)a.g_tearAtlas.value=a.g_tearTable.value=null,a.g_tearRange.value.set(0,0);if(!p.size){h.abort(),h=N=null;for(const a of new Set([u,v,y]))a?.dispose();u=v=y=null,E(null)}}}async function Pe(e,a){if(!e.some(i=>i.damageBake?.generator===2))return a();const r={slots:[]};W(r);try{if(!await N)throw Error("Stocking tear artwork is unavailable. Reload the editor before exporting.");return a()}finally{G(r)}}function be(e,a,r,i){if(!X||typeof document>"u"||!a)return;let t=T.get(e);if(t&&(t.mesh=i),t?.runs===a)return;if(!a.some(s=>s.pattern)){t&&(t.runs=a,G(t));return}t||(t={slots:e.map(O),refresh:r,mesh:i},T.set(e,t),e[0].addEventListener("dispose",()=>G(t))),t.runs=a,t.editing=a.some(s=>s.preview),t.extent=a.reduce((s,c)=>c.pattern?Math.max(s,1/c.uAxis.length(),1/c.vAxis.length()):s,0),p.has(t)||(W(t),t.table=new q(new Float32Array(S*16),4,S,j,J));const o=t.table.image.data;let g=0;for(let s=0;s<e.length;s++){const c=g,l=t.slots[s];for(const n of a){if(!n.pattern||n.region!==e[s].name)continue;const f=g++*16;n.center.toArray(o,f),o[f+3]=n.depth,n.uAxis.toArray(o,f+4),o[f+7]=n.u,n.vAxis.toArray(o,f+8),o[f+11]=n.v,o[f+12]=n.pattern.hole,o[f+13]=n.pattern.run,o[f+14]=n.runScale,o[f+15]=n.preview?-n.progress:n.kind==="opening"?1:n.progress}l.g_tearTable.value=t.table,l.g_tearAtlas.value=u,l.g_tearRange.value.set(c,g)}t.table.needsUpdate=!0}const se=ie+`
varying vec4 vFold;
varying vec3 vGrowth;
float foldWeight=0.;
void cuticleDirect(IncidentLight lamp,vec3 P,vec3 N,vec3 V,vec3 coat,
                   PhysicalMaterial M,inout ReflectedLight reflected){
  RE_Direct(lamp,P,N,V,coat,M,reflected);
  if(foldWeight<=0.)return;
  vec3 support=normalize(N-.53*vGrowth*dot(N,vGrowth));
  vec3 wrap=vec3(.30,.23,.25);
  vec3 diffuse=max(vec3(0.),dot(support,lamp.direction)+wrap)/((1.+wrap)*(1.+wrap));
  reflected.directDiffuse+=foldWeight*(diffuse-saturate(dot(N,lamp.direction)))
                          *lamp.color*RECIPROCAL_PI*M.diffuseColor;
}
#undef RE_Direct
#define RE_Direct cuticleDirect
`,ce=`
#ifdef LIVING_CUTICLE
  foldWeight=1.;
#else
  foldWeight=smoothstep(.025,.30,vFold.z);
  #ifdef USE_CLEARCOAT
    material.clearcoat*=1.-foldWeight;
    material.clearcoatRoughness=mix(material.clearcoatRoughness,min(.54+geometryRoughness,1.),foldWeight);
  #endif
  material.roughness=mix(material.roughness,min(.54+geometryRoughness,1.),foldWeight);
#endif
float foldSkin=smoothstep(0.,.41,vFold.z);
float grain=texture2D(foldGrain,mat2(.14,.05,-.05,.14)*vFold.xy).g;
float fleck=texture2D(foldGrain,mat2(.15,-.32,.32,.15)*vFold.xy).g;
float variation=clamp(9.*(grain+.68*fleck-1.68*.855),-1.,1.);
float lip=vFold.w+.155*variation;
float ridge=1.-smoothstep(.035,.47,abs(lip-.49));
float side=smoothstep(.67,3.85,abs(vFold.x));
float warmth=.29*side-.21*ridge+.15*variation+.075;
float cool=.19*ridge-.05*side;
vec3 tint=handBlood*warmth+handUndertone*cool+.20*variation+.061*ridge;
material.diffuseColor*=exp(foldSkin*(tint-vec3(.204,.234,.232)));
material.roughness=clamp(material.roughness+.11*foldSkin*variation,.0525,1.);
#ifdef LIVING_CUTICLE
  // Keep the groove seated and let the outer bank reveal the actual skin
  // beneath it. The exposed side remains opaque at grazing angles.
  float facing=smoothstep(.015,.51,dot(normal,normalize(vViewPosition)));
  float thin=smoothstep(.45,.94,vFold.z)*(.28+.72*smoothstep(.33,.88,lip));
  diffuseColor.a*=1.-.96*thin*facing;
#endif
`;function fe(e,a){a&&(e.uniforms.foldGrain={value:a});const r=a?`#define LIVING_CUTICLE
uniform sampler2D foldGrain;`:"#define foldGrain roughnessMap";e.vertexShader=`attribute vec2 nailFold;
    varying vec4 vFold;
    varying vec3 vGrowth;
  `+e.vertexShader.replace("void main() {",`void main() {
    vFold=vec4((uv-.5)*24.,nailFold);
    vGrowth=normalize(normalMatrix*vec3(0.,1.,0.));`);const i="#include <lights_physical_fragment>";e.fragmentShader=e.fragmentShader.replace("void main() {",r+`
`+se+`
void main() {`).replace(i,i+`
`+ce)}const z=new WeakMap,de=`
varying vec4 vNailGap, vPalm;
uniform vec3 edgeDelta, palmColor;
uniform float nailClarity, nailBacking;
vec3 throughLight=vec3(0.);
void plateDirect(IncidentLight lamp,vec3 P,vec3 N,vec3 V,vec3 coat,
                 PhysicalMaterial M,inout ReflectedLight reflected){
  #ifdef USE_CLEARCOAT
    // The real emitter has finite area. Keep a delta light from burning
    // through a softer studio catchlight when viewed under magnification.
    M.clearcoatRoughness=max(.235,M.clearcoatRoughness);
  #endif
  RE_Direct_Physical(lamp,P,N,V,coat,M,reflected);
  throughLight+=lamp.color*(.25*RECIPROCAL_PI*pow2(1.-dot(N,lamp.direction)));
}
#undef RE_Direct
#define RE_Direct plateDirect

// Approximate the opposite palm as a diffuse sphere. Its apparent area
// and orientation change with the hands, independently of the camera.
float palmPhase(vec3 toNail,vec3 L){
  float c=clamp(dot(toNail,L),-1.,1.);
  return (2./3.)*RECIPROCAL_PI*(sqrt(max(0.,1.-c*c))+(PI-acos(c))*c);
}
vec3 palmLight(vec3 P,vec3 N,float air){
  if(vPalm.w<=0.)return vec3(0.);
  vec3 delta=P-vPalm.xyz;
  float coverage=pow2(vPalm.w)/(pow2(vPalm.w)+dot(delta,delta));
  if(coverage<.004)return vec3(0.);
  vec3 dir=delta*inversesqrt(max(dot(delta,delta),1e-9));
  vec3 power=vec3(0.);
  IncidentLight lamp;
  #if NUM_SPOT_LIGHTS>0
    for(int i=0;i<NUM_SPOT_LIGHTS;i++){
      getSpotLightInfo(spotLights[i],vPalm.xyz,lamp);
      power+=lamp.color*palmPhase(dir,lamp.direction);
    }
  #endif
  #if NUM_DIR_LIGHTS>0
    for(int i=0;i<NUM_DIR_LIGHTS;i++){
      getDirectionalLightInfo(directionalLights[i],lamp);
      power+=lamp.color*palmPhase(dir,lamp.direction);
    }
  #endif
  float r=sqrt(coverage),c=dot(dir,N);
  float facing=(max(0.,r-c)+nailBacking*mix(.72,.96,air)*max(0.,r+c))/(1.+r);
  return power*palmColor*(RECIPROCAL_PI*coverage*facing);
}
`,ge=`
float gap=vNailGap.x;
float air=mix(smoothstep(-.88,.88,gap),smoothstep(-3.2,3.2,gap),.31);
air=mix(air,vNailGap.y,.05);
diffuseColor.rgb+=edgeDelta*(air-vNailGap.y)*vNailGap.z;
`,ue=`
// The existing, longitudinal relief map also controls the fraction of
// light scattered back at the surface versus transmitted through the plate.
float grooves=clamp(roughnessFactor/max(roughness,.05)-.855,-.2,.2);
float path=1.+grooves*.85;
vec3 scatter=(1.-foldWeight)*palmLight(geometryPosition,geometryNormal,air)
            +air*nailClarity*.46*throughLight/path;
reflectedLight.directDiffuse+=material.diffuseColor*scatter;
reflectedLight.indirectDiffuse*=mix(1.,mix(.54,1.02,air),nailBacking*(1.-foldWeight));
reflectedLight.directDiffuse*=mix(1.,path,nailBacking*(.26+.74*air));
`,pe=`
float facing=saturate(dot(geometryNormal,geometryViewDir));
float pass=.48*nailClarity/path*smoothstep(1.,1.15,vNailGap.w)*(1.-pow(1.-facing,5.));
diffuseColor.a*=1.-pass;
outgoingLight/=1.-pass;
#ifndef TONE_MAPPING
  // Let each channel approach white independently. One hot colour
  // channel can otherwise carve a dark pin out of a white reflection.
  vec3 shoulder=max(vec3(0.),outgoingLight-.68);
  outgoingLight-=shoulder*shoulder/(.32+shoulder);
#endif
`;function Ce(e,a,r){const i=d=>e.jointNames.indexOf(d+(a.side==="left"?"_r":"_l"))*3,t=i("hand"),o=i("middle_01"),g=i("index_01"),s=i("pinky_01"),c=new C,l=new C,n=new ee(0,0,0,0),f={skinDisc:{value:n},palmColor:{value:new te},edgeDelta:{value:new C},nailClarity:{value:0},nailBacking:{value:1}};function A(d,{origin:w,x:m,y:x,z:P}){if(!d||Math.min(t,o,g,s)<0||Math.max(t,o,g,s)+2>=d.length){n.w=0;return}const _=.7*c.fromArray(d,g).distanceTo(l.fromArray(d,s));c.fromArray(d,t).lerp(l.fromArray(d,o),.5).sub(w),n.set(c.dot(m),c.dot(x),c.dot(P),_)}function L(d,w,m,x,P,_,B){z.set(d,f),f.palmColor.value.copy(w);const b=x.clone().lerp(P,_);f.edgeDelta.value.set(m.r-b.r,m.g-b.g,m.b-b.b),f.nailClarity.value=Math.min(1,(1-_)*B*Math.exp(1.1*(.45-r))),f.nailBacking.value=Math.min(1,2*(1-_));const R=f.nailClarity.value>0;d.transparent!==R&&(d.transparent=R,d.needsUpdate=!0)}function M(d){Object.assign(d.uniforms,f),d.vertexShader=d.vertexShader.replace("void main() {",`
      attribute vec4 nailGap;
      uniform vec4 skinDisc;
      varying vec4 vNailGap,vPalm;
      void main() {
        vNailGap=nailGap;
        vPalm=vec4((modelViewMatrix*vec4(skinDisc.xyz,1.)).xyz,skinDisc.w*length(modelViewMatrix[0].xyz));
    `);const w="#include <color_fragment>",m="#include <aomap_fragment>",x="#include <opaque_fragment>";d.fragmentShader=d.fragmentShader.replace("void main() {",de+`
void main() {`).replace(w,w+`
`+ge).replace(m,ue+`
`+m).replace(x,pe+`
`+x),fe(d)}return{compile:M,set:L,update:A}}function ke(e,a){const r=e.getAttribute("nailGap");if(!r)return;e.deleteAttribute("nailGap"),e.deleteAttribute("nailFold");const i=z.get(a);if(!i)return;const t=e.getAttribute("color"),o=i.edgeDelta.value,g=new ae(new Float32Array(t.count*4),4),s=new Uint8Array(t.count);for(const l of e.groups)if(l.materialIndex===1)for(let n=l.start;n<l.start+l.count;n++)s[e.index.getX(n)]=1;const c=a.clone();c.transparent=!1;for(let l=0;l<t.count;l++){const n=r.getX(l),f=r.getY(l),A=.69*k(-.88,.88,n)+.31*k(-3.2,3.2,n),L=s[l]?0:.95*(A-f)*r.getZ(l),M=s[l]?0:.48*i.nailClarity.value*k(1,1.15,r.getW(l));g.setXYZW(l,D(t.getX(l)+o.x*L,0,1),D(t.getY(l)+o.y*L,0,1),D(t.getZ(l)+o.z*L,0,1),1-M),g.getW(l)<1&&(c.transparent=!0)}return e.setAttribute("color",g),c}export{be as b,fe as c,Ce as n,ke as p,Me as t,Pe as w};
