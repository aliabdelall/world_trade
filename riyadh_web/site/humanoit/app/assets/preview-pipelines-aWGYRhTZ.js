import{r as C,a as M,p as f,c as w,t as y}from"./preview-fields-3GL5nJvb.js";import{e as x,b as A,u as I}from"./anime-lighting-B6_sq9U_.js";import{a as O}from"./hair-BnGgVERf.js";import{m as D}from"./material-variants-CXh8noMU.js";function j(e,{center:i,dye:t}){e.uniforms.combCenter={value:i},e.uniforms.combDye={value:t};const n="#include <begin_vertex>";return e.vertexShader=`
    uniform vec3 combCenter;
    varying vec3 vCombGuide;
  `+e.vertexShader.replace(n,n+`
    vCombGuide=normalize(normalMatrix*(position-combCenter));
  `),`
  ${x}
  uniform vec3 combDye;
  varying vec3 vCombGuide;
  vec3 animeCombed(vec3 n,vec3 view,vec3 point){
    vec3 radial=normalize(vCombGuide);
    vec3 guide=normalize(mix(radial,n,.19));
    float direct=dot(guide,animeDirect()),back=.74*dot(guide,animeCounter());
    float level=mix(direct,back,smoothstep(-.1,.1,back-direct));
    float soft=.024+.13*animeSoftness;
    float mid=smoothstep(.28-soft,.28+soft,level);
    float lit=smoothstep(.56-soft,.56+soft,level);
    float band=mix(smoothstep(-.35,.85,level),.54*mid+.46*lit,animeBands);
    vec3 dye=combDye*vec3(.88,.92,1.02)+vec3(.014,.011,.022);
    vec3 paint=animePalette(dye,animeHairTint(),1.-band);
    // The comb chart follows the sweep, including the whorl. Reserve
    // dark lines for the valleys and break the shine into tapered flecks.
    vec2 uv=vMapUv;
    float flow=uv.x+.11*sin(uv.x*3.14159+uv.y*2.);
    float lane=abs(fract(flow)-.5);
    float aa=min(.14,.68*fwidth(flow));
    float valley=smoothstep(.443-aa,.48+aa,lane);
    float ridge=smoothstep(.79,.976,dot(n,radial));
    paint*=1.-animeDetailInk*(.18*valley+.22*(1.-ridge));
    float crest=dot(guide,viewMatrix[1].xyz)-.39-.36*sin(animeElevation)+.11*(direct-.6);
    float phase=flow-.46*crest;
    float seed=.5+.5*cos(2.618*floor(phase)+.81);
    float dash=abs(fract(phase)-.46);
    float taper=abs(crest+.046*(seed-.5))+.22*dash;
    float width=.014+.057*seed;
    float shine=1.-smoothstep(width-.012,width+.006+aa*.15,taper);
    float gleam=.13*(1.-smoothstep(.09,.23,abs(crest)));
    float facing=smoothstep(.08,.53,dot(view,guide))*smoothstep(.1,.52,level);
    vec3 reflection=mix(sqrt(min(dye,vec3(1.))),vec3(1.,.955,.97),.61);
    paint=mix(paint,reflection,facing*animeHighlight*(.95*shine+gleam));
    float edge=animeOutline(n,view,point)*smoothstep(.58,.93,dot(n,radial));
    return mix(paint,.18*paint,.84*edge);
  }
  `}const V=`
${x}
uniform float animeSurfaceDetail;
vec3 animeMaterial(vec3 base,vec3 n,vec3 view,vec3 point,float access,float metal,float rough){
  // The same key and weaker reverse key as the skin, with a flatter
  // textile palette. A matte panel shouldn't carry plastic specular spots.
  vec3 key=animeDirect();
  float k=dot(n,key),r=.83*dot(n,animeCounter());
  float level=mix(k,r,smoothstep(-.12,.12,r-k))-.16*(1.-access);
  float aa=min(.21,.62*fwidth(level));
  float edge=max(.004+.26*animeSoftness*animeSoftness,aa);
  float middle=1.-smoothstep(.41-edge,.41+edge,level);
  float deep=1.-smoothstep(.04-edge,.04+edge,level);
  float wash=1.-smoothstep(-.28,.84,level);
  float shade=mix(wash,.69*middle+.31*deep,1.-pow(1.-animeBands,3.));
  // Lift dark dyes before building the cel palette. Multiplying nearly
  // black cloth by a shadow colour would erase the shape of its folds.
  float dark=1.-smoothstep(.01,.155,dot(base,vec3(.213,.715,.072)));
  vec3 tint=mix(vec3(.36,.40,.66),vec3(.63,.32,.40),animeWarmth);
  tint*=1.-.30*dark;
  vec3 light=base*vec3(1.08,1.096,1.16)+vec3(.02,.018,.028)*dark;
  light*=1.+.14*dark*smoothstep(.6,.88,level);
  vec3 day=animePalette(light,tint,shade);
  day*=1.-(1.-access)*(.17+.33*animeDetailInk);
  // A short, bright reflection distinguishes enamel, hardware and patent
  // trim from the much broader, weaker highlight on fabric.
  vec3 h=view+key;
  float spec=dot(n,h)/max(.0001,length(h));
  // A white specular step turns small folds on dark, semi-gloss fabric
  // into isolated dots. Widen that transition and tint it with the dye.
  float satin=dark*smoothstep(.22,.43,rough)*(1.-metal);
  edge=max(.006+.022*animeSoftness+.016*satin,min(.09,.63*fwidth(spec)));
  float boundary=.991-.087*rough;
  float shine=smoothstep(boundary-edge,boundary+edge,spec)*smoothstep(-.05,.3,dot(n,key));
  float polished=max(metal,1.-smoothstep(.10,.53,rough));
  vec3 dielectric=mix(vec3(.38),.08+1.2*light,satin);
  day+=animeHighlight*shine*access*mix(.29*light,mix(dielectric,.45+base,metal),polished);
  // Keep alternating reflected planes on hardware, even with a white
  // base colour. Matte fabrics and their print are unaffected.
  vec3 ray=reflect(-view,n);
  float panel=dot(ray,mat3(viewMatrix)*normalize(vec3(.45,1.,.25)));
  float gloss=1.-smoothstep(.13,.75,rough);
  float strip=1.-smoothstep(.09,.20,abs(panel+.33));
  float window=smoothstep(.09,.19,panel);
  vec3 silver=base*mix(vec3(.12,.10,.16),vec3(1.14),max(strip,window));
  day=mix(day,silver*access+animeHighlight*.78*shine,metal*gloss*.93);
  // Silhouettes follow the actual panel normal. Dye the stroke so a
  // black seam can't turn into a pale stripe when the light moves.
  vec3 ink=min(.24*day,vec3(.081,.041,.072));
  return mix(day,ink,.88*animeOutline(n,view,point));
}
`,g="#include <clipping_planes_pars_fragment>",v="#include <opaque_fragment>";function F(e,i,t){if(!e.fragmentShader.includes(g)||!e.fragmentShader.includes(v))return;const{pigment:n,roughness:s="roughnessFactor",access:o="1.",lit:d="true"}=e.surfaceInputs??{},c=n?`mix(${n},diffuseColor.rgb,animeSurfaceDetail)`:"diffuseColor.rgb";Object.assign(e.uniforms,i);const u=t?j(e,t):V,a=e.fragmentShader.includes("#include <transmission_fragment>")?"material.transmission":"transmission",r=t?"animeCombed(nonPerturbedNormal,animeView,vViewPosition)":`animeMaterial(${c},nonPerturbedNormal,animeView,vViewPosition,${o},metalnessFactor,${s})`;e.fragmentShader=e.fragmentShader.replace(g,g+`
`+u).replace(v,`
    if(${d}){
      vec3 animeView=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
      vec3 toon=${r}+totalEmissiveRadiance;
      #ifdef USE_TRANSMISSION
        toon=mix(toon,outgoingLight,${a});
      #endif
      outgoingLight=toon;
    }
    ${v}`)}function L(){const e=A(),i=D((a,r,l)=>F(a,e,l)),t=[];function n(a,r){return a.defines?.STUDIO_PREVIEW?null:r?"anime-"+r.role:"anime-surface"}function s(a){if(!a.isMesh)return;const r=O(a);r?.role==="fiber"?(t.push(a),a.visible=!1):i.bind(a,n,r)}const o=[];function d(a,r){const l=a.preparePortraitFit?.();l&&o.push(l);const h=a.studio?.prepareAnime?.(r);h&&o.push(h),a.group.traverseVisible(s)}function c(){for(i.restore();t.length;)t.pop().visible=!0;for(;o.length;)o.pop()()}function u({pipeline:a,figure:r,reference:l,seat:h}){c(),i.begin(),I(e,a.look),d(r,a.look),l&&d(l,a.look),h?.traverseVisible(s),i.sweep()}return{prepare:u,restore:c,dispose(){c(),i.dispose()}}}function $(e,i){const t={...e,realisticShading:i,exposure:(e.exposure??0)+i.exposure};for(const n of["key","fill","ambient","edge"]){const s=n+"Power";t[s]=(e[s]??100)*i[n]/100}return e.rimIndependent&&(t.rimPower=(e.rimPower??100)*i.edge/100),i.portrait&&(t.keySpot=t.fillSpot=t.rimIndependent=!1,t.keyColor=t.fillColor=t.ambientColor=void 0,t.keyWarmth=0),t}const m=[{id:"realistic",label:"Realistic",icon:"Sun",description:"Preview changes leave the Scene lights and skin settings intact.",preset:{label:"Portrait study",settings:{portrait:!0,microrelief:85,reflections:125,nailWindow:52,contactDetail:80,diffusion:35,deepDiffusion:!0}},fields:C,resolve:$,preview:({light:e,figure:i},t)=>{e?.setMood(t.light,t),i?.updateRealisticShading?.(t)}},{id:"anime",label:"Anime",icon:"Brush",description:"Light the character, hair and clothing together. Adjust outlines and inner details separately.",fields:M,createPass:L,resolve:(e,i)=>({...e,animeShading:i}),preview:({figure:e},i)=>e.updateAnimeShading(i)}],p={id:"studio",label:"Full",icon:"Sun"},b=[p,{id:"clay",label:"Clay",icon:"Box",description:"Inspect the surface with a single material. Lower roughness gives a glossier finish.",fields:[f("roughness","Roughness",72),w("tint","Clay color","#b8b8b9")],resolve:(e,i)=>({...e,clayShading:i}),preview:({figure:e},i)=>e.updateClayShading(i)},{id:"wire",label:"Wireframe",icon:"Grid3X3",description:"Inspect mesh edges and see how the surface is constructed.",fields:[f("opacity","Line opacity",60),w("color","Line color","#26223f"),y("xray","Show hidden edges",!1)],resolve:(e,i)=>({...e,wireShading:i}),preview:({wire:e},i)=>e.update(!0,i.wireShading)},{id:"rig",label:"Rig",icon:"Bone",description:"Adjust the skeleton overlay. Pose editing keeps its own handles.",fields:[f("opacity","Overlay opacity",100),f("joints","Joint size",100,200,25),f("width","Bone width",100,200,25),y("fingers","Finger joints",!0)],resolve:(e,i)=>({...e,rigOverlay:i})}],E=[...m,...b.filter(e=>e!==p)],k=e=>b.find(i=>i.id===e.shade)??p,P=e=>m.find(i=>i.id===e.renderStyle)??m[0],R=e=>m.some(i=>i.id===e);function _(e){const i=k(e);return i===p?P(e):i}function H(e,i){b.some(t=>t.id===i)&&(e.shade=i)}function q(e,i){R(i)&&(e.renderStyle=i)}function z(e,i={}){const t=i.pipelineSettings?.[e.id];return Object.fromEntries(e.fields.map(n=>[n.id,t?.[n.id]??n.default]))}function G(e,i){return e.type==="number"?Number.isFinite(i)&&i>=e.min&&i<=e.max:e.type==="color"?typeof i=="string"&&/^#[0-9a-f]{6}$/i.test(i):e.type==="boolean"&&typeof i=="boolean"}function B(e,i){if(!i||typeof i!="object"||Array.isArray(i))throw Error("Invalid "+e.label+" settings");const t={};for(const[n,s]of Object.entries(i)){const o=e.fields.find(d=>d.id===n);if(!o||!G(o,s))throw Error("Invalid "+e.label+" setting: "+n);s!==o.default&&(t[n]=s)}return t}function S(e,i,t){const n={...e.pipelineSettings},s=B(i,t);Object.keys(s).length?n[i.id]=s:delete n[i.id],Object.keys(n).length?e.pipelineSettings=n:delete e.pipelineSettings}function J(e){e.shade=k(e).id,e.renderStyle!==void 0&&(e.renderStyle=P(e).id);const i=e.pipelineSettings;if(i!==void 0&&(!i||typeof i!="object"||Array.isArray(i)))throw Error("Invalid render pipeline settings");delete e.pipelineSettings,e.animeShading!==void 0&&(S(e,m.find(t=>t.id==="anime"),e.animeShading),delete e.animeShading);for(const[t,n]of Object.entries(i??{})){const s=E.find(o=>o.id===t);if(!s)throw Error("Unknown render pipeline: "+t);S(e,s,n)}}function K(e,i){const t=_(e),n=i?.id===t.id?i.settings:z(t,e);return{id:t.id,settings:n,look:t.resolve(e,n),preview:t.preview,createPass:t.createPass}}export{_ as a,k as b,S as c,m as d,b as e,P as f,H as g,J as h,R as i,z as p,K as r,q as s};
