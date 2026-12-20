import{s as f}from"./mesh-DYbngqGe.js";import{a as T}from"./preview-fields-3GL5nJvb.js";const M=T.map(o=>({...o,name:"anime"+o.id[0].toUpperCase()+o.id.slice(1),scale:o.unit==="°"?Math.PI/180:.01}));function I(){return Object.fromEntries(M.map(o=>[o.name,{value:o.default*o.scale}]))}function O(o,m){const k=m.animeShading??m.pipelineSettings?.anime;for(const n of M){const h=k?.[n.id],p=Number.isFinite(h)?Math.max(n.min,Math.min(n.max,h)):n.default;o[n.name].value=p*n.scale}}function F(o){const{anchor:m,topology:{neighbors:k,offsets:n}}=o,h=[],p=[];for(let a=0;a<m.length;a+=3){const v=Math.abs(m[a]),e=m[a+1];if(v>=.435||e<=.12||e>=1.45||n[a/3]===n[a/3+1])continue;const l=f(.66,.94,e)*f(1.45,1.39,e)*f(.278,.148,v),u=.68*f(.12,.22,e)*f(.95,.7,e)*f(.29,.21,v),t=.55*f(.435,.33,v)*f(1.385,1.3,e)*f(.9,1.02,e),r=Math.max(l,u,t);r&&(h.push(a/3),p.push(r))}const b=new Float32Array(m.length),c=new Float32Array(m.length);return(a,v)=>{b.set(a),c.set(a);let e=b,l=c;for(let u=0;u<9;u++){for(let r=0;r<h.length;r++){const i=h[r],x=n[i],g=n[i+1],s=3*i;let d=0,S=0,y=0;for(let L=x;L<g;L++){const A=k[L]*3;d+=e[A],S+=e[A+1],y+=e[A+2]}const w=.76/(g-x);l[s]=.24*e[s]+w*d,l[s+1]=.24*e[s+1]+w*S,l[s+2]=.24*e[s+2]+w*y}const t=e;e=l,l=t}for(let u=0;u<h.length;u++){const t=3*h[u],r=e[t],i=e[t+1],x=e[t+2],g=Math.sqrt(r*r+i*i+x*x),s=p[u]*f(.16,.45,g),d=s/Math.max(g,.001);v[t]=r*d-a[t]*s,v[t+1]=i*d-a[t+1]*s,v[t+2]=x*d-a[t+2]*s}}}function z({anchor:o,topology:{offsets:m,neighbors:k}}){const n=[],h=[],p=[0],b=[],c=new Int32Array(o.length/3).fill(-1),a=[];for(let e=0;e<c.length;e++){const l=e*3,u=Math.abs(o[l]),t=o[l+1],r=o[l+2],i=f(.18,.11,u)*f(.925,1.055,t)*f(1.46,1.39,t)*f(-.018,-.065,r);if(!i)continue;c[e]=e,a.length=0,a.push(e);let x=0;for(let g=0;g<3;g++){const s=a.length;for(let d=x;d<s;d++){const S=a[d];for(let y=m[S];y<m[S+1];y++){const w=k[y];c[w]!==e&&(c[w]=e,a.push(w),g>0&&h.push(w*3))}}x=s}n.push(e),b.push(i),p.push(h.length)}const v=new Float32Array(c.length);return(e,l,u)=>{for(let t=0;t<n.length;t++){const r=n[t],i=3*r;let x=0;for(let g=p[t];g<p[t+1];g++){const s=h[g],d=e[s]-e[i],S=e[s+1]-e[i+1],y=e[s+2]-e[i+2],w=d*d+S*S+y*y;if(w<1e-10)continue;const L=(l[i]-l[s])*d+(l[i+1]-l[s+1])*S+(l[i+2]-l[s+2])*y;x+=Math.min(.48,Math.max(0,L/Math.sqrt(w)-.022))}v[r]=b[t]*Math.min(.55,3.9*x/Math.max(1,p[t+1]-p[t]))}for(const t of n){let r=v[t]*2;for(let i=m[t];i<m[t+1];i++)r+=v[k[i]];u[4*t+3]=r/(2+m[t+1]-m[t])}}}function R(o){const m=F(o),k=o.engine==="epic"?z(o):null,n=new Float32Array(o.anchor.length);return(h,p,b)=>{m(p,n);for(let c=0,a=0;c<n.length;c+=3,a+=4)b[a]=n[c],b[a+1]=n[c+1],b[a+2]=n[c+2],b[a+3]=0;k&&h&&k(h,p,b)}}const j=`
uniform float animeAzimuth,animeElevation;
vec3 animeKey(){
  float h=cos(animeElevation);
  return vec3(h*sin(animeAzimuth),sin(animeElevation),h*cos(animeAzimuth));
}
`,H=`
// Narrow the broad curvature signal along the spine and the inner
// margins of the shoulder blades. The guide follows material coordinates
// as the pose changes. Flat areas without a measured hollow stay unmarked.
vec2 animeBackRelief(vec3 form,float cavity,float dorsum){
  float x=abs(form.x);
  float lower=smoothstep(1.,1.083,form.y)*(1.-smoothstep(1.19,1.27,form.y));
  float line=x/.010;
  float middle=.32+exp(-line*line);
  middle*=.48+.56*(1.-smoothstep(1.042,1.215,form.y))+.23*(1.-smoothstep(1.08,1.124,form.y));
  float midline=mix(cavity,cavity*middle,lower*(1.-smoothstep(.035,.072,x)));
  // A slender medial border turns out and softens at the lower
  // tip. End the arc before the ribs turn into the waist.
  float t=(1.29-form.y)/.05;
  float border=.044+.019*t+.011*t*t;
  float width=mix(.005,.018,1.-smoothstep(1.22,1.317,form.y));
  float edge=(x-border)/width;
  float taper=smoothstep(1.202,1.236,form.y)*(1.-smoothstep(1.261,1.354,form.y));
  float blade=exp(-edge*edge)*taper*smoothstep(.001,.019,cavity);
  // Separate light placement from persistent contact shadow. The
  // signed bias rounds the flank, while the inner margin turns with it.
  float hollow=min(.69,midline+.52*blade)*animeRelief*2.;
  float flank=smoothstep(.056,.155,x);
  // The shoulder turns up toward the light above the rib cage.
  // Keep the shadow under the blade separate from the side plane.
  float bias=.042+mix(-.197,.16,smoothstep(1.194,1.253,form.y))*flank;
  return vec2(bias*dorsum-.53*hollow,hollow);
}
`,q=`
// A constant Fresnel threshold produces oversized strokes on flat folds
// and a broken line on fingers. Estimate the radius normal to the edge,
// then convert a screen-space stroke into a local facing threshold.
// Position is the vector from the surface to the camera, in view metres.
float animeOutline(vec3 n,vec3 eye,vec3 position){
  float facing=dot(n,eye);
  vec3 dx=dFdx(position),dy=dFdy(position);
  vec2 across=n.xy/max(.001,length(n.xy));
  vec2 gradient=vec2(dFdx(facing),dFdy(facing));
  float curvature=-dot(across,gradient)/max(1.e-6,length(across.x*dx+across.y*dy));
  float pixel=sqrt(abs(dot(cross(dx,dy),eye)));
  float stroke=clamp(.002,1.13*pixel,1.76*pixel)*2.*animeInk;
  float angle=sqrt(2.*stroke*max(0.,curvature));
  float width=clamp(angle,.06,.64);
  float aa=clamp(.63*length(gradient),.035,.25);
  float coverage=1.-smoothstep(width-aa,width+aa,abs(facing));
  float convex=-dot(across,gradient)/max(length(gradient),.0001);
  return coverage*smoothstep(.06,.58,convex)*smoothstep(0.,.12,angle)*smoothstep(0.,.25,animeInk);
}
`,K=`
${j}
uniform float animeShadow,animeSoftness,animeWarmth,animeInk,animeHighlight;
uniform float animeBands,animeDetailInk;
vec3 animeDirect(){return mat3(viewMatrix)*animeKey();}
vec3 animeCounter(){return mat3(viewMatrix)*(animeKey()*vec3(-1.,1.,-1.));}
// A neutral midpoint preserves blonde, auburn and dyed roots. Both
// swept combs and bundled grooms follow the same warmth adjustment.
vec3 animeHairTint(){
  return mix(vec3(.27,.305,.46),vec3(.47,.315,.255),animeWarmth);
}
vec3 animePalette(vec3 day,vec3 tint,float shade){
  // At maximum strength use two shadow layers. Linear extrapolation
  // past the default would clip individual colour channels to black.
  vec3 layer=mix(vec3(1.),tint,shade);
  vec3 color=day*mix(vec3(1.),layer,min(1.,2.*animeShadow));
  return color*mix(vec3(1.),layer,max(0.,2.*animeShadow-1.));
}
`,P=`
${K}
${q}
`,W=`
${P}
uniform float animeRelief,animeFaceLight;
vec3 animeLight(vec3 guide,vec3 eye,vec3 base,float cloth,float occlusion,float fill,float dorsum,vec2 form){
  vec3 light=animeDirect();
  float mainLight=dot(guide,light);
  float backLight=.83*dot(guide,animeCounter());
  // A hard switch between the two lights leaves a dark stripe down a
  // cylindrical limb. Round their meeting point on skin, retaining the
  // tighter falloff that defines the folds of the matte fabric.
  float delta=backLight-mainLight;
  float wrap=.5*(mainLight+backLight+sqrt(delta*delta+.115));
  float panel=mix(mainLight,backLight,smoothstep(-.12,.12,delta));
  float key=mix(wrap,panel,cloth)+form.x;
  float blur=.004+animeSoftness*animeSoftness*.22;
  float spread=max(blur,min(.3,.63*fwidth(key)));
  spread=max(spread,mix(.008+.304*animeSoftness,.02+.23*animeSoftness,cloth));
  // Broad, curved panels need a continuous halftone between their bands.
  // This avoids a solid plate of shadow across the back on a camera turn.
  spread=mix(spread,max(spread,.13+.16*animeSoftness),dorsum);
  float boundary=.28-key;
  float shadow=smoothstep(-spread,spread,boundary);
  float deep=smoothstep(.28-spread,.28+spread,boundary);
  float contact=1.-smoothstep(.22,.94,occlusion);
  float band=.68*shadow+.32*deep;
  float shade=mix(1.-smoothstep(-.12,.83,key),band,.36+.64*animeBands);
  shade=min(1.,shade+.42*contact);
  // Reflected fill softens broad downward-facing folds on matte fabric.
  float matte=.32*(1.-smoothstep(-.52,.68,key))+.06*contact;
  shade=mix(shade,matte,fill);
  float broadTone=.79*(1.-smoothstep(-.35,.91,key));
  shade=mix(shade,broadTone,dorsum*.64);
  shade=min(1.,shade+.19*form.y);

  // Different light and shadow palettes for warm skin and opaque fabric.
  // Keep the hue of the shadow edge independent of its softness.
  vec3 lit=base*mix(vec3(1.162,1.493,1.544),vec3(1.009,1.075,1.166),cloth);
  vec3 tint=mix(vec3(.62,.62,.65),vec3(.764,.352,.306),animeWarmth);
  vec3 fabricTint=mix(vec3(.56,.536,.683),vec3(.625,.555,.635),dorsum);
  vec3 color=animePalette(lit,mix(tint,fabricTint,cloth),shade);
  float edge=1.-smoothstep(.02,.05+spread,abs(boundary));
  color*=1.-vec3(.0,.05,.06)*animeWarmth*edge*animeShadow*2.*(1.-cloth);

  // A restrained view-dependent highlight on the side facing the key.
  vec3 halfAngle=eye+light;
  float h=dot(guide,halfAngle)/max(.0001,length(halfAngle));
  float aa=max(.004+.035*animeSoftness,min(.08,.63*fwidth(h)));
  float highlight=smoothstep(.966-aa,.966+aa,h)*(1.-shadow)*(1.-contact)*
    smoothstep(.04,.52,mainLight)*(1.-smoothstep(0.,.22,form.y));
  color=mix(color,vec3(1.,.975,.94),highlight*animeHighlight*mix(.32,.17,cloth)*(1.-.48*dorsum));
  return max(color,vec3(0.));
}
${H}
uniform bool animeHead;
uniform mat4 animeViewToHead;
uniform float animeJawOpen;
// At the neck seam both meshes use the same normal and the same soft
// palette. Hard bands on the tendons would form a fork below the chin.
vec3 animeThroat(vec3 base,float light,float contact){
  vec3 shade=mix(vec3(.95,1.045,1.06),vec3(1.01,.725,.664),animeWarmth);
  float dark=.38*(1.-smoothstep(-.67,.64,light));
  return base*mix(vec3(1.175,1.546,1.586),shade,min(1.4,2.*animeShadow*(dark+contact)));
}

// The jaw casts onto both the neck bridge and the upper body. Evaluate
// the same soft, oval occluder in head heights on each side of the seam.
// The distance from the ray toward the key determines the penumbra.
vec3 animeChinShade(vec3 color,vec3 base,vec3 p,vec3 key,float opening){
  vec3 delta=vec3(0.,.068-.06*opening,.228)-p;
  float t=max(0.,dot(delta,key));
  float radius=length((delta-key*t)*vec3(.76,1.,1.));
  float band=.168*(.72+.56*animeSoftness);
  float hit=1.-smoothstep(.19-band,.19+band,radius);
  // Taper toward the clavicles. A bent head must never project a
  // second shadow onto the nape or across the shoulders.
  float arch=p.y-1.5*p.x*p.x;
  float throat=smoothstep(-.14,.03,p.z-.55*max(0.,-.038-p.y))*smoothstep(-.295,-.129,arch);
  float power=smoothstep(.03,.68,key.y)*smoothstep(0.,.13,t);
  vec3 tone=mix(vec3(.81,.89,.92),vec3(.86,.573,.488),animeWarmth);
  float alpha=min(1.,1.96*animeShadow*throat*hit*power);
  return mix(color,min(base*tone*.94,color),alpha);
}

vec3 animeShade(vec3 n,vec3 eye,vec3 base,float cloth,float occlusion,vec3 position,vec3 guide,float fill,float dorsum,vec2 form,float collar){
  vec3 color=animeLight(guide,eye,base,cloth,occlusion,fill,dorsum,form);
  color=mix(color,animeThroat(base,dot(n,mat3(viewMatrix)*animeKey()),.115),collar);
  if(animeHead&&collar>0.){
    vec3 p=(animeViewToHead*vec4(-position,1.)).xyz;
    vec3 key=normalize(mat3(animeViewToHead)*mat3(viewMatrix)*animeKey());
    color=mix(color,animeChinShade(color,base,p,key,animeJawOpen),collar);
  }
  vec3 ink=mix(vec3(.13,.047,.039),vec3(.082,.055,.093),cloth);
  // A narrow fold can graze the camera for less than one pixel. Fade
  // interior strokes where the broader surface still faces the viewer.
  float broad=abs(dot(guide,eye));
  float interior=smoothstep(0.,.086,dot(guide-n,eye))*smoothstep(.03,.13,broad);
  return mix(color,ink,animeOutline(n,eye,position)*(1.-interior));
}
`;export{R as a,I as b,K as c,W as d,P as e,j as f,O as u};
