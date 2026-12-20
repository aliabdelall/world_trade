import"./three.module-CSaGtfEI.js";import{f as m}from"./curves-BJzPNtYS.js";import{C as c,f}from"./three.core-D8pcPryA.js";const h={rootColor:"#302522",rootLength:0,rootFeather:14};function x(t,e){return f.clamp((t.rootLength??0)+(t.rootOffsets?.[e]??0),0,120)*.001}function D(t){if(!(t.strandDetail!==!0||!t.rootOffsets?.some(Boolean)))return Float32Array.from(t.rootOffsets,(e,a)=>x(t,a))}function L({fiberLocks:t,rig:e},a,r){if(!r)return;const n=new Float64Array(e.parent.length),l=new Uint32Array(n.length);for(let o=0;o<t.length;o++){const s=t[o];n[s]+=r[a.ids[o]],l[s]++}for(let o=0;o<n.length;o++)n[o]/=l[o]||1;return n}function b(t,e){return e===void 0?t:-1-Math.round(e*(4095/.12))*4096-Math.round(t*4095)}function F(t){if(t.strandDetail===!0)return{rootDye:new c(t.rootColor??h.rootColor).toArray(),rootSpan:[(t.rootLength??0)*.001,(t.rootFeather??h.rootFeather)*.001]}}const A=`
// Pass rootSpan and the rest distance in metres. Cards use seed .5,
// fine fibers use a stable seed in [0,1]. All colors are linear RGB.
// In a Runtime archive with guideRootLengths, use the linked guide's
// length for lengths.x. Cards use the mean of their lock's fibers.
float hairGrowth(vec2 lengths,float arc,float id,float seed){
  float start=lengths.x*(.77+.32*fract(id*.618034)+.15*seed);
  return lengths.x<=0.?1.:smoothstep(start,start+lengths.y,arc);
}
vec3 hairPigment(vec3 tint,vec3 accent,float weight,vec3 rootDye,float grow){
  vec3 color=mix(tint,accent,weight);
  // Mix optical densities to hold the dark tones through the transition.
  if(grow>=1.)return color;
  if(grow<=0.)return rootDye;
  return exp(mix(log(max(rootDye,vec3(.0001))),log(max(color,vec3(.0001))),grow));
}
`;function u(t,e,a){return Math.exp(f.lerp(Math.log(Math.max(t,1e-4)),Math.log(Math.max(e,1e-4)),a))}function R(t,e){const a=new c(t.accent??m),r=new c;if(t.strandDetail!==!0)return(s,d)=>r.copy(e).lerp(a,s*f.smoothstep(d,.14,.44));const n=new c(t.rootColor??h.rootColor),l=(t.rootLength??0)*.001,o=(t.rootFeather??h.rootFeather)*.001;return(s,d,y,p,g=t.rootOffsets?x(t,p):l)=>{if(r.copy(e).lerp(a,s),!g)return r;const w=g*(.845+.32*(p*.618034%1)),i=f.smoothstep(y,w,w+o);return i===1?r:i?r.setRGB(u(n.r,r.r,i),u(n.g,r.g,i),u(n.b,r.b,i)):r.copy(n)}}export{x as a,A as b,b as c,F as d,D as g,L as l,R as p,h as r};
