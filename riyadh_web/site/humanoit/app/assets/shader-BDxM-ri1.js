import{a as be}from"./material-variants-CXh8noMU.js";import{packImage as He}from"./pack-reader-CdtAuj15.js";import{n as Ie,z as Ee}from"./night-_FBTcxhV.js";import{s as Pe}from"./night-surface-BJbroZnq.js";import{t as De}from"./tables-B3DYDric.js";import{a as pe}from"./three.module-CSaGtfEI.js";import{s as ue}from"./stocking-pack-CpKoMJ0f.js";import{r as Be}from"./softbox-CbaRitL2.js";import{i as ke,n as Se,a as Ce,s as j,b as se,k as Ne,m as We,c as Ke}from"./shader-settings-D1fQkYNU.js";import{f as le,d as B,x as O,Y as ce,$,Z as fe,_ as de,az as Ge,D as Te,U as qe,cE as Ye,b as je,aJ as $e,B as Xe,y as Je,V as Ze,R as Qe,l as et,C as tt}from"./three.core-D8pcPryA.js";const ot=new Set(De.textiles);function Me(e){return ot.has("Addons/textiles/"+e+".png")?"/textiles/"+e+".png":null}const A=64,V=32,N=2e-4,ie=new WeakMap,at=`
uniform vec4 g_pullEdges[${A}],g_pullRect,g_pullViewport;
uniform int g_pullCount;
uniform float g_pullFade;
float stockingEdge(float face,float gap){
  if(g_pullCount==0||g_pullFade<=0.)return 0.;
  vec2 p=(gl_FragCoord.xy-g_pullViewport.xy)/max(1.,g_pullViewport.w);
  float width=max(.0001,g_pearlPullEdgeWidth);
  if(any(lessThan(p,g_pullRect.xy-width))||any(greaterThan(p,g_pullRect.zw+width)))return 0.;
  float nearest=width*width;
  for(int i=0;i<${A};i++){
    if(i>=g_pullCount)break;
    vec4 ends=g_pullEdges[i];
    vec2 d=ends.zw-ends.xy,v=p-ends.xy;
    v-=d*clamp(dot(v,d)/max(dot(d,d),1.e-10),0.,1.);
    nearest=min(nearest,dot(v,v));
  }
  return (1.-smoothstep(0.,width,sqrt(nearest)))*g_pullFade;
}
`;function it(e,t){const{restFaces:a,baseVertex:o,count:n}=e,s=[],i=[],c=[],u=new Map,l=new Map;function r(f){let d=u.get(f);return d||(d={k:f*3,x:0,y:0,z:0,degree:0,first:null,second:null},u.set(f,d),s.push(d)),d}function h(f,d,v){if(f===d||!(t[f]||t[d]))return;if(f>d){const m=f;f=d,d=m}const p=f*n+d,g=l.get(p);if(g)g.other=v;else{const m={a:r(f),b:r(d),face:v,other:null};l.set(p,m),i.push(m)}}for(let f=0;f<a.length;f+=3){const d=o[a[f]],v=o[a[f+1]],p=o[a[f+2]];if(!(t[d]||t[v]||t[p]))continue;const g={k:f,a:r(d),b:r(v),c:r(p),inv:0,front:!1,removed:!1,x0:0,y0:0,x1:0,y1:0};c.push(g),h(d,v,g),h(v,p,g),h(p,d,g)}return{vertices:s,edges:i,faces:c}}const U=e=>Math.max(0,Math.min(V-1,Math.floor(e)));function nt(e,t,a){const{vertices:o,faces:n}=e.patch,{grid:s}=e,i=t.attrs.position,c=t.geometry.index.array,u=e.modelView.elements,l=e.clip.elements;for(const g of o){const m=g.k,y=i[m],x=i[m+1],_=i[m+2],w=l[3]*y+l[7]*x+l[11]*_+l[15];g.x=.5+.5*(l[0]*y+l[4]*x+l[8]*_+l[12])/w,g.y=.5+.5*(l[1]*y+l[5]*x+l[9]*_+l[13])/w,g.z=-(u[2]*y+u[6]*x+u[10]*_+u[14])}for(const g of s)g.length=0;let r=1/0,h=1/0,f=-1/0,d=-1/0;for(const g of n){const{a:m,b:y,c:x,k:_}=g;g.removed=c[_]===c[_+1]||c[_]===c[_+2]||c[_+1]===c[_+2];const w=(y.x-m.x)*(x.y-m.y)-(y.y-m.y)*(x.x-m.x);g.front=w>=0,g.inv=0,!(g.removed||Math.min(m.z,y.z,x.z)<=a.near||Math.abs(w)<1e-12)&&(g.inv=1/w,g.x0=Math.min(m.x,y.x,x.x)-N,g.x1=Math.max(m.x,y.x,x.x)+N,g.y0=Math.min(m.y,y.y,x.y)-N,g.y1=Math.max(m.y,y.y,x.y)+N,r=Math.min(r,g.x0),f=Math.max(f,g.x1),h=Math.min(h,g.y0),d=Math.max(d,g.y1))}if(r===1/0)return!1;const v=V/Math.max(1e-6,f-r),p=V/Math.max(1e-6,d-h);e.minX=r,e.minY=h,e.sx=v,e.sy=p;for(const g of n)if(g.inv){const m=U((g.x0-r)*v),y=U((g.x1-r)*v),x=U((g.y0-h)*p),_=U((g.y1-h)*p);for(let w=x;w<=_;w++)for(let b=m;b<=y;b++)s[w*V+b].push(g)}return!0}function rt(e,t,a,o){const n=(t.z+a.z)*.5,s=o?.5:a.z/(t.z+a.z),i=a.x-t.x,c=a.y-t.y,u=t.x+i*s,l=t.y+c*s,r=Math.sqrt(i*i+c*c);if(r<1e-10)return!0;const h=-c*1e-4/r,f=i*1e-4/r;let d=!1,v=!1;const p=U((u-e.minX)*e.sx),g=U((l-e.minY)*e.sy);for(const m of e.grid[g*V+p]){if(u<m.x0||u>m.x1||l<m.y0||l>m.y1)continue;const{a:y,b:x,c:_,inv:w}=m,b=((u-y.x)*(_.y-y.y)-(l-y.y)*(_.x-y.x))*w,S=((x.x-y.x)*(l-y.y)-(x.y-y.y)*(u-y.x))*w,M=1-b-S,k=(h*(_.y-y.y)-f*(_.x-y.x))*w,C=((x.x-y.x)*f-(x.y-y.y)*h)*w;if(d||=M-k-C>=0&&b+k>=0&&S+C>=0,v||=M+k+C>=0&&b-k>=0&&S-C>=0,d&&v)return!0;if(M<0||b<0||S<0)continue;if((o?M*y.z+b*x.z+S*_.z:1/(M/y.z+b/x.z+S/_.z))<n-.001)return!0}return!1}function ve(e,t){e.degree++===0?e.first=t:e.second=t}function st(e,t,a){const o=e.x-t.x,n=e.y-t.y,s=a.x-t.x,i=a.y-t.y,c=le.clamp((s*o+i*n)/Math.max(1e-12,s*s+i*i),0,1);return(o-c*s)**2+(n-c*i)**2}function lt(e,t,a){for(let o=0;o<16;o++){for(const i of e)i.degree=0;for(const i of t)ve(i.a,i),ve(i.b,i);let n=!1;for(const i of e){if(i.degree!==2)continue;const c=i.first,u=i.second;if(!c.a||!u.a||c.a!==i&&c.b!==i||u.a!==i&&u.b!==i)continue;const l=c.a===i?c.b:c.a,r=u.a===i?u.b:u.a;l===r||st(i,l,r)>a*a||(c.a=l,c.b=r,u.a=null,n=!0)}if(!n)break;let s=0;for(const i of t)i.a&&(t[s++]=i);t.length=s}}const me=e=>(e.a.x-e.b.x)**2+(e.a.y-e.b.y)**2;function ct(e,t,a){const{vertices:o,edges:n}=e.patch,{segments:s,packed:i,rect:c,viewport:u}=e;if(s.length=0,c.set(0,0,0,0),!nt(e,t,a))return;for(const{a:f,b:d,face:v,other:p}of n){const g=v.removed?!1:v.front,m=p&&!p.removed?p.front:!1;g!==m&&(Math.min(f.z,d.z)<=a.near||rt(e,f,d,a.isOrthographicCamera)||s.push({a:f,b:d}))}if(!s.length)return;const l=u.z/Math.max(1,u.w);for(const f of o)f.x*=l;let r=7e-4;do lt(o,s,r),r*=2;while(s.length>A&&r<.025);s.length>A&&(s.sort((f,d)=>me(d)-me(f)),s.length=A),c.set(1/0,1/0,-1/0,-1/0);let h=0;for(const{a:f,b:d}of s)i[h++]=f.x,i[h++]=f.y,i[h++]=d.x,i[h++]=d.y,c.x=Math.min(c.x,f.x,d.x),c.y=Math.min(c.y,f.y,d.y),c.z=Math.max(c.z,f.x,d.x),c.w=Math.max(c.w,f.y,d.y)}function ft(e,t,a,o){const{shell:n,viewport:s,projection:i,modelView:c}=t,u=t.view.multiplyMatrices(o.matrixWorldInverse,e.matrixWorld);if(a.getCurrentViewport(t.current),!(t.camera===o&&s.equals(t.current)&&c.equals(u)&&i.equals(o.projectionMatrix)&&!t.dirty)){t.dirty=!1,t.camera=o,s.copy(t.current),c.copy(u),i.copy(o.projectionMatrix),t.clip.multiplyMatrices(i,c),ct(t,n,o);for(const l of t.slots)l.g_pullViewport.value.copy(s),l.g_pullRect.value.copy(t.rect),l.g_pullCount.value=t.segments.length,l.g_pullFade.value=t.fade,t.segments.length&&l.g_pullEdges.value.set(t.packed)}}function dt(e,t,a){const o={shell:t,before:e.onBeforeRender,slots:e.material.map(a),grid:Array.from({length:V**2},()=>[]),segments:[],packed:new Float32Array(4*A),current:new O,viewport:new O,rect:new O,view:new B,modelView:new B,projection:new B,clip:new B,active:new Uint8Array(t.count),next:new Uint8Array(t.count)};return e.onBeforeRender=function(n,s,i,c,u,l){o.before.call(this,n,s,i,c,u,l),ft(this,o,n,i)},ie.set(e,o),o}function Xt(e,t,a,o){let n=ie.get(e),s=0;for(const r of a)s=Math.max(s,r.lift);if(s<2e-4){if(n){for(const r of n.slots)r.g_pullCount.value=r.g_pullFade.value=0;e.onBeforeRender=n.before,ie.delete(e)}return}n??=dt(e,t,o);const{next:i,active:c}=n;i.fill(0);let u=!1;for(const r of a){if(r.lift<2e-4)continue;if(!r.grip){u=!0;continue}const{ids:h,weights:f}=r.grip;for(const d of h)f[d]>.002&&(i[d]=1)}if(u){const{lift:r}=t.attrs;for(let h=0;h<i.length;h++)r[h]>.002*s&&(i[h]=1)}let l=!n.patch;for(let r=0;!l&&r<i.length;r++)l=i[r]!==c[r];l&&(n.patch=it(t,i),c.set(i)),n.fade=le.smoothstep(s,0,.015),n.dirty=!0}const gt=`
#ifdef CLOTH_TEAR
uniform highp sampler2D g_tearTable;
uniform highp sampler2DArray g_tearAtlas;
uniform vec2 g_tearRange;

bool inTearMask(vec2 uv){
  return all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)));
}
vec4 tearMask(float layer,vec2 uv,mat2 footprint){
  if(!inTearMask(uv))return vec4(0.);
  return textureGrad(g_tearAtlas,vec3(uv,layer),footprint[0],footprint[1]);
}

// A loose column spreads from the grip, losing a few courses at a time.
// Only the envelope moves during a pull. The stitches stay in place.
float looseColumn(vec2 p,vec2 pixel,float progress){
  float reach=max(-p.y/.76,p.y/.24);
  if(abs(p.x)>.06||reach>=progress)return 0.;
  float strength=smoothstep(0.,.11,progress-reach)*smoothstep(.33,.835,sqrt(progress));
  float drift=.005*sin(23.*p.y)+.002*sin(71.*p.y);
  float x=p.x-drift;
  float line=1.-smoothstep(.002,.019+.5*pixel.x,abs(x));
  line*=min(1.,.021/max(pixel.x,.0001));

  float row=77.*p.y+.13*sin(49.*x);
  vec2 noise=fract((floor(row)+13.5)*vec2(.75487767,.56984029));
  float width=.023+.025*noise.x;
  float broken=1.-smoothstep(.45*width,width,abs(x+.013*(noise.y-.5)));
  float strand=1.-smoothstep(.05,.22,abs(fract(row)-.5));
  float loss=broken*strand*smoothstep(.25,.9,noise.y);
  float resolved=1.-smoothstep(.18,.85,77.*pixel.y);
  return strength*(.114*line+.32*loss*resolved);
}

// Channels are opening, thinning, rim height and edge shadow.
vec4 stockingDamage(vec3 rest){
  mat2x3 pixel=mat2x3(dFdx(rest),dFdy(rest));
  if(vTearSupport.y<=0.)return vec4(0.);
  vec4 damage=vec4(0.);
  float runnerUp=0.;
  for(int i=int(g_tearRange.x);i<int(g_tearRange.y);i++){
    vec4 origin=texelFetch(g_tearTable,ivec2(0,i),0);
    if(origin.x*vTearSupport.z<0.)continue;
    vec4 across=texelFetch(g_tearTable,ivec2(1,i),0);
    vec4 along=texelFetch(g_tearTable,ivec2(2,i),0);
    vec3 local=rest-origin.xyz;
    vec3 axis=normalize(cross(across.xyz,along.xyz));
    float depth=abs(dot(axis,local))/origin.w;
    if(depth>=1.)continue;

    float fade=1.-smoothstep(.7,1.,depth);
    mat3x2 frame=transpose(mat2x3(across.xyz,along.xyz));
    vec2 offset=frame*local;
    mat2 footprint=frame*pixel;
    vec4 mark=texelFetch(g_tearTable,ivec2(3,i),0);
    vec2 uv=offset+vec2(across.w,along.w);
    vec2 trailUV;
    mat2 trailPixel;
    vec4 hole=vec4(0.);
    if(mark.w<1.){
      // A partial run has no cutout. Its width tracks the length of
      // the run, independent of the opening that may eventually form.
      float aspect=length(along.xyz)/length(across.xyz);
      if(mark.w<0.){
        vec2 scale=vec2(aspect,1.);
        vec2 span=abs(footprint[0])+abs(footprint[1]);
        damage.y=max(damage.y,fade*looseColumn(offset*scale,span*scale,-mark.w));
        continue;
      }
      trailUV=vec2(.5,.67)+offset*vec2(aspect/.45,1.);
      trailPixel=mat2(aspect/.45,0.,0.,1.)*footprint;
      fade*=.25+.5*mark.w;
    }else{
      hole=fade*tearMask(mark.x,uv,footprint);
      trailUV=vec2(uv.x,.5+(uv.y-.5)/mark.z);
      // Keep the original stitch footprint even as courses separate.
      trailPixel=footprint;
    }

    vec2 trail=tearMask(mark.y,trailUV,trailPixel).gb;
    float stretch=mark.z*(mark.x>=5.?.78:1.);
    if(trail.x>0.&&stretch>1.&&textureSize(g_tearAtlas,0).z>7){
      // Mirror only the detail coordinate. Derive its footprint from
      // the unfolded row so a turn never collapses the mip level.
      float row=1.-abs(mod(uv.y,2.)-1.);
      mat2 detailPixel=mat2(vec2(trailPixel[0].x,footprint[0].y),
                            vec2(trailPixel[1].x,footprint[1].y));
      float detail=tearMask(7.,vec2(trailUV.x,row),detailPixel).r;
      trail.x*=1.-.8*detail*min(1.,.25+smoothstep(1.,2.,stretch));
    }
    float thin=fade*min(.72,trail.x)*(1.-hole.r);
    float thread=min(1.,1.64*fade*trail.y);
    float edge=mix(hole.a,1.,thread);
    float rim=.25*smoothstep(.45,.85,hole.r)*(1.-smoothstep(.85,.94,hole.r));
    // Fine bridges in the widest opening rise wherever several nearby
    // stitches are missing. Sample an eight-texel neighborhood.
    if(mark.x==6.&&mark.w>=1.&&hole.r<.94&&inTearMask(uv)){
      float gaps=textureLod(g_tearAtlas,vec3(uv,6.),textureSize(g_tearAtlas,0).x==512?2.:3.).r;
      rim=max(rim,.48*fade*smoothstep(.10,.64,gaps));
    }
    runnerUp=max(runnerUp,min(damage.x,hole.r));
    damage=max(damage,vec4(hole.r,thin,rim,edge));
  }
  // Union only the two deepest openings, even when more than two masks
  // overlap. Additional runs cannot enlarge the cut by repeated blending.
  float join=max(0.,.24-damage.x+runnerUp);
  damage.x=min(1.,damage.x+join*join*min(1.,8.*runnerUp)/.96);
  return damage;
}

vec2 tearSlope(vec2 uv,float height){
  mat2 basis=mat2(dFdx(uv),dFdy(uv));
  vec2 delta=vec2(dFdx(height),dFdy(height));
  if(height==0.||abs(determinant(basis))<=1.e-10)return vec2(0.);
  vec2 gradient=.00035*delta*inverse(basis);
  return gradient*inversesqrt(1.+dot(gradient,gradient)/.09);
}
#endif
`,ht=`
#ifdef CLOTH_TEAR
  if(g_tearRange.x<g_tearRange.y){
    float side=vTearSupport.z;
    vec3 rest=.001*vec3(vAnkleRest.x+130.*side,vAnkleRest.y*side,vAnkleRest.z-4.);
    vec4 wearMask=stockingDamage(rest);
    slope-=tearSlope(clothUV,.8*wearMask.z-.12*wearMask.y);
    if(wearMask.x>.94&&g_diagnostic==0)discard;
    float shadow=wearMask.w*(1.-smoothstep(.003,.020,liftM));
    float cover=mix(diffuseColor.a*(1.-wearMask.y),1.,.65*max(shadow,wearMask.z));
    float tone=(1.-.94*wearMask.z)*(1.-shadow);
    diffuseColor.a=cover*(1.-wearMask.x);
    diffuseColor.rgb*=tone;
    clothSheen*=tone;
    clothPearl*=tone;
  }
#endif
`,ge=[{x:2,other:8,from:47,to:177,slack:.036},{x:-25,other:19,from:370,to:610,slack:.005},{x:-32,other:33,from:666,to:862,slack:.003},{x:30,other:21,from:-209,to:-94,slack:.009}],W={limit:.29681249,power:.72},K={limit:.087566666,power:1.26},z={wale:[.002,.092],extension:[.035,.22],lift:[.001,.014]};function Q(e,t){const a=Math.max(0,Math.min(1,(t[1]-e)/(t[1]-t[0])));return a*a*(3-2*a)}function Jt(e,t,a,o,n,s,i,c,u){e.x=e.y=0;const l=t.wrinkleMap;if(!l)return;const r=Math.abs(o),h=r<65&&n>94,f=h?3:r<270?0:r<630?1:2,d=ge[f],v=h?-n:r;if(v<=d.from||v>=d.to)return;const p=Q(c,z.wale)*Q(i,z.extension)*Q(u,z.lift);if(!p)return;const m=(t.baseWrinkleMap?0:d.slack)+Math.max(s,-.5*c),y=Math.min(1,m/W.limit)**W.power,x=Math.min(1,i/K.limit)**K.power,_=Math.min(1,Math.max(1.5*y,x))*t.tensionNormalBoost,w=p*t.wrinkleStrength*y*(1+_)/254,b=a-Math.sign(o)*d.x,S=(h?r:n)-d.other,M=Math.atan2(b,S)/(2*Math.PI),k=f*2+(o<0?0:1),C=l.offset(.5+M,(k+(v-d.from)/(d.to-d.from))/8);e.x=(l.data[C]-128)*w,e.y=(l.data[C+1]-128)*w}const pt=ge.map(e=>`vec4(${e.x}.,${e.other}.,${e.from}.,${e.to-e.from}.)`),ut=`
#ifdef CLOTH_STOCKING_FOLDS
const vec4 foldCharts[4]=vec4[4](${pt.join(",")});
const vec4 foldSlack=vec4(${ge.map(e=>e.slack).join(",")});

vec2 stockingFolds(float shortening,float elongation,float liftM){
  if(!g_wrinkleMapSet)return vec2(0.);
  float h=abs(vAnkleRest.y);
  bool toe=h<65.&&vAnkleRest.z>94.;
  int zone=toe?3:h<270.?0:h<630.?1:2;
  // Static chart selection keeps neighboring fragments on the same
  // mip at the ankle seam on Metal-backed WebGL.
  vec4 band=toe?foldCharts[3]:h<270.?foldCharts[0]:h<630.?foldCharts[1]:foldCharts[2];
  float side=step(0.,vAnkleRest.y);
  float t=((toe?-vAnkleRest.z:h)-band.z)/band.w;
  vec2 radial=vec2(vAnkleRest.x,toe?h:vAnkleRest.z)-band.xy*vec2(sign(vAnkleRest.y),1.);
  float angle=dot(radial,radial)>0.?atan(radial.x,radial.y):0.;
  vec2 uv=vec2(.5+angle/6.28318530718,(2.*float(zone)+side+clamp(t,0.,1.))/8.);
  // A quad straddling the back seam takes the short arc around the axis.
  // Capture gradients before rejecting individual fragments.
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);
  dy.x-=round(dy.x);
  if(t<=0.||t>=1.)return vec2(0.);

  float cover=(1.-smoothstep(${z.wale.join(",")},vWaleStrain))
             *(1.-smoothstep(${z.extension.join(",")},elongation))
             *(1.-smoothstep(${z.lift.join(",")},liftM));
  if(cover==0.)return vec2(0.);
  float slack=g_baseWrinkleMapSet?0.:foldSlack[zone];
  vec2 strain=vec2(slack+max(shortening,-.5*vWaleStrain),elongation);
  vec2 load=clamp(strain/vec2(${W.limit},${K.limit}),0.,1.);
  vec2 response=pow(load,vec2(${W.power},${K.power}));
  float boost=min(1.,max(1.5*response.x,response.y))*g_tensionNormalBoost;
  vec2 yarn=textureGrad(g_wrinkleMap,uv,dx,dy).rg*255.-128.;
  return yarn*(cover*g_wrinkleStrength*response.x*(1.+boost)/(2.*127.));
}
#endif
`;function Le(e,t,a){const o=new Float32Array(e*e);for(let n=t;n<=e;n*=2){const s=Float32Array.from({length:n*n},a);for(let i=0;i<e;i++)for(let c=0;c<e;c++){const u=c*n/e,l=i*n/e,r=Math.floor(u),h=Math.floor(l),f=u-r,d=l-h,v=(r+1)%n,p=(h+1)%n;o[i*e+c]+=(1-d)*((1-f)*s[h*n+r]+f*s[h*n+v])+d*((1-f)*s[p*n+r]+f*s[p*n+v])}}return o}function vt(){let o=261188;const n=()=>(o=Math.imul(o,1664525)+1013904223>>>0)/4294967296-.5,s=new Float32Array(512*512),i=new Uint8ClampedArray(4*512*512),c=(f,d)=>(d+512)%512*512+(f+512)%512,u=Le(512,8,n),l=Float32Array.from({length:64},n),r=Float32Array.from({length:64},n);for(let f=0;f<512;f++)for(let d=0;d<512;d++){const v=c(d,f),p=Math.floor(d/8),g=Math.floor(f/8),m=(d+.5)/8-p-.5,y=(f+.5)/8-g-.5,x=(p-g+64)%4<2,_=x?m:y,w=x?y:m,b=x?l[p]:r[g],S=Math.sin(16*_+6.283*w+b*5),M=Math.sqrt(Math.max(0,1-4*_*_)),k=Math.sin((p-g+m-y+.5)*Math.PI*.5),C=.61*M+.39*Math.abs(k);s[v]=C+.045*S+.13*n(),i[4*v+2]=127+203*(C-.73)+24*S+48*b+62*n()+(x?17:-17),i[4*v+3]=127+78*u[v]}for(let f=0;f<512;f++)for(let d=0;d<512;d++){const v=c(d,f);i[4*v]=127.5+202*(s[c(d-1,f)]-s[c(d+1,f)]),i[4*v+1]=127.5+202*(s[c(d,f-1)]-s[c(d,f+1)])}const h=new ce(new Uint8Array(i.buffer),512,512);return h.name="Pleated twill",h.wrapS=h.wrapT=$,h.minFilter=fe,h.magFilter=de,h.generateMipmaps=!0,h.anisotropy=8,h.needsUpdate=!0,h}let ee,te=0;function Fe(e,t,a,o=!1){!!t.value!==a&&(a?(t.value=ee??=vt(),te++,e.defines[o?"CLOTH_COUTURE":"CLOTH_TWILL"]=1):(t.value=null,delete e.defines.CLOTH_TWILL,delete e.defines.CLOTH_COUTURE,te--,te===0&&(ee.dispose(),ee=null)),e.needsUpdate=!0)}const mt=`
  vec2 tileUV=clothUV*vec2(15.,18.)*(g_weaveTiling/7.5);
  // Small changes in yarn spacing break up the diagonal at grazing angles.
  vec2 drift=vec2(texture2D(g_twill,tileUV*.31).a,texture2D(g_twill,tileUV*.37).a)-.5;
  vec4 yarn=texture2D(g_twill,tileUV+.009*drift);
  float dye=texture2D(g_twill,tileUV*.43).a-.5;
  float nap=yarn.a-.5;
  float pick=yarn.b-.5;
  vec2 slope=(yarn.rg-.5)*(.86*relieved);
  float microLoop=2.64*pick+2.23*nap+2.62*dye;
  float h=1000.*vFabricUV.y;
  float aa=max(.055,.54*fwidth(h));
  float stripe=0.;
  float seam=0.;
  if(g_stripedHem){
    float offset=h-g_stripeOffset-.5*g_stripeWidth;
    float pitch=g_stripeWidth+g_stripeGap;
    float nearest=offset-step(.5*pitch,offset)*pitch;
    float border=abs(nearest)-.5*g_stripeWidth;
    // Dye changes on the yarn boundary. Pull a little dark warp through
    // the pale weft, and seat the two bands against a narrow recessed edge.
    float edge=border-.38*pick-.24*nap;
    stripe=1.-smoothstep(-aa,aa,edge);
    seam=exp(-abs(border-.23)/(.38+aa))*.55/(.55+aa);
    float interlace=smoothstep(.06,.34,-pick);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.93,1.04)*g_stripeColor,stripe*(1.-.49*interlace));
    microLoop=mix(microLoop,1.67*pick+.52*nap+.52*dye,stripe);
    slope+=vec2(sc,-cc)*sign(nearest)*seam*.11;
  }
  // The turned edge catches grazing light. Use a low contrast lockstitch
  // in the cloth dye so that it disappears cleanly at outfit distance.
  float lip=exp(-h/(.43+aa))*.54/(.54+aa);
  float turn=(1.-smoothstep(0.,5.+aa,h))*(1.-stripe);
  float line=exp(-abs(h-1.45)/(.16+aa))*.32/(.32+aa);
  float dash=.5+.5*cos(2327.*vPleatGrain.x)*clothResolved(vec2(vPleatGrain.x*370.,0.));
  slope+=vec2(-sc,cc)*(.42*lip-.13*line);
  diffuseColor.rgb*=1.-.38*seam+1.8*lip+.3*turn+line*(.56*dash-.29);
  roughnessFactor+=.11*nap-.045*stripe;

  // Column 2 is the outside press, 3 the hidden valley. The return
  // shades the next face, while a narrow roll catches the key at the lip.
  float phase=mod(vPleatGrain.y,5.);
  float exposure=vPleatGrain.z*smoothstep(.032,.094,vFabricRegion.z);
  float footprint=max(.002,fwidth(vPleatGrain.y));
  float ridge=abs(phase-2.);
  float roll=exp(-ridge/(.043+.42*footprint))*.043/(.043+.42*footprint);
  float valley=mod(phase+2.,5.);
  float cavity=exp(-2.12*valley);
  if(phase>=2.&&phase<3.)cavity=.38+.62*(phase-2.);
  float edgeLight=exposure*roll*(1.-.76*stripe);
  slope+=vec2(cc,sc)*sign(2.-phase)*.35*edgeLight;
  float twillShade=(1.-exposure*.77*cavity)*(1.-.18*seam);
  // A pressed edge compresses the nap. At a raking angle, the fibres on
  // the exposed side pick up a thin broken line of light.
  float pressed=exposure*exp(-ridge/(.017+.42*footprint))*.017/(.017+.42*footprint);
  float fiber=clamp(1.+1.6*pick+nap,.25,1.75);
  twillShade*=1.+pressed*(.65-.81*stripe)*fiber+.45*lip*fiber;
  twillShade*=1.+.16*exposure*cavity*(fiber-1.);
  twillShade*=1.-.15*smoothstep(20.,132.,h);
  twillShade*=max(.08,1.+g_weaveContrast*(.82*nap+.92*dye+.56*pick)*(1.-.58*stripe));
  diffuseColor.rgb*=mix(vec3(.90,.94,.81),vec3(1.),stripe)*(1.+.85*edgeLight+.22*grazing*grazing);
`,Oe=`
vec2 knitAmounts(float mean,float magnitude){
  return .5*(max(abs(mean),magnitude)+vec2(mean,-mean));
}
// Keep in sync with knitCoverage in shader-settings.js for portable maps.
float knitCoverage(vec2 cover,float foot,float stretchPct,vec2 amounts){
  #ifdef CLOTH_STOCKING
  // The slider marks the midpoint of the leg response. Ease the shoulders
  // of a sheer veil and retain the opaque yarn floor in a dense knit.
  float ratio=.5*amounts.x/(stretchPct*.01);
  float t=min(1.,ratio);
  const float shoulder=.12;
  float u=min(1.,min(t,1.-t)/shoulder);
  float side=shoulder*u*u*u*(1.-.5*u)/(1.-shoulder);
  float clear=t<shoulder?side:t>1.-shoulder?1.-side:(t-.5*shoulder)/(1.-shoulder);
  float dense=smoothstep(.45,.76,cover.x);
  float leg=cover.x*(1.-mix(clear,.28*smoothstep(0.,1.,t),dense));
  float reinforced=cover.y*exp2(-.4*ratio);
  float density=mix(leg,reinforced,foot);
  #else
  float coverage=mix(cover.x,cover.y,foot);
  float span=stretchPct*.01*(1.+.6*foot);
  float thinning=amounts.x/(amounts.x+span)*(.84-.44*coverage)*(1.-.32*foot);
  float density=coverage*(1.-thinning);
  #endif
  return min(1.,density*(1.+.3*min(1.,amounts.y/.22)));
}
float knitSeparation(float liftM){
  return smoothstep(.001,.012,liftM);
}
`;function yt({vertexShader:e,fragmentShader:t}){const a=`varying vec4 vKnitState; varying vec2 vKnitUV; varying float vKnitFoot; uniform vec4 knitOptions;
`;return{vertexShader:a+`attribute float lift, damage, foot, strain, knitMagnitude;
`+e.replace("#include <begin_vertex>",`#include <begin_vertex>
      vKnitState=vec4(lift,damage,strain,knitMagnitude);
      vKnitUV=mat2(knitOptions.z,knitOptions.w,-knitOptions.w,knitOptions.z)*uv;
      vKnitFoot=foot;`),fragmentShader:a+`#define CLOTH_STOCKING
`+Oe+`
      uniform vec4 knitDensity;
      uniform bool knitMaskSet, knitOpacitySet;
      uniform sampler2D knitMask, knitOpacity;
    `+t.replace("#include <alphatest_fragment>",`
      if(knitDensity.x<=0.)discard;
      float foot=knitMaskSet?texture2D(knitMask,vKnitUV).r:max(knitOptions.x,vKnitFoot);
      float mapped=knitOpacitySet?texture2D(knitOpacity,vKnitUV).r:1.;
      float gap=knitSeparation(vKnitState.x);
      if(gap<=0.||vKnitState.y>=.82)discard;
      vec2 amounts=knitAmounts(vKnitState.z,vKnitState.w)*knitOptions.y;
      float density=knitCoverage(knitDensity.yz,foot,knitDensity.w,amounts);
      float pathLength=mix(1.,.42,smoothstep(.002,.065,vKnitState.x));
      float alpha=mapped*knitDensity.x*(1.-pow(max(1.-density,.00001),pathLength));
      alpha*=gap*.62*(1.-smoothstep(.34,.82,vKnitState.y));
      // The studio's soft PCF filter spans three shadow texels per axis.
      // Give every 3×3 footprint all nine thresholds exactly once. Sampling
      // this pattern in stretched yarn UVs casts moving diamonds on the skin.
      vec2 cell=floor(gl_FragCoord.xy);
      float rank=3.*mod(cell.x+cell.y,3.)+mod(cell.x+2.*cell.y,3.);
      if(alpha*9.<=rank+.5)discard;`)}}const ye=`
#ifdef CLOTH_TWILL
varying vec3 vPleatGrain;
#endif
varying float vOcclusion;
#ifdef CLOTH_LAYER_CONTACT
varying float vLayerContact;
#endif
varying vec3 vAnkleRest;
#ifdef CLOTH_TEAR
varying vec3 vTearSupport;
#endif
varying float vWaleStrain;
#ifdef CLOTH_KNIT
varying float vKnitMagnitude;
#endif
varying vec2 vFabricUV;
varying vec4 vFabricState;
varying vec4 vFabricRegion;
`;function xt(e,t){const a={color:"vec3",boolean:"bool",number:"float",texture:"sampler2D"},o=["uniform int g_kind, g_diagnostic;","uniform float g_regionFoot, g_legOpacity;","uniform bool g_regionBand, g_ribbon;"];t.forEach(([n],s)=>o.push("const int FAB_"+n.toUpperCase()+" = "+s+";"));for(const[n,s]of e)["color","roughness","metalness","opacity"].includes(n)||(o.push("uniform "+a[s.type]+" g_"+n+";"),s.type==="texture"&&o.push("#ifdef CLOTH_MAP_"+n,"uniform bool g_"+n+"Set;","#else","const bool g_"+n+"Set=false;","#endif"));return o.join(`
`)+`
`}const _t=`
#ifdef CLOTH_KNIT
${Oe}
#endif
#if defined(CLOTH_TWILL) || defined(CLOTH_COUTURE)
uniform sampler2D g_twill;
#endif
#ifdef CLOTH_WOOL
uniform sampler2D g_woolLoops;
#endif
#ifdef CLOTH_TEXTILE
uniform sampler2D g_textile;
#endif
uniform bool g_builtinWeave;
#ifdef CLOTH_SWATCH
uniform sampler2D g_swatch;
uniform bool g_swatchSet;
uniform vec4 g_sampleProperties;
#endif
float clothRandom(vec2 q){
  vec3 p=fract(q.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float clothResolved(vec2 coord){
  vec2 d=fwidth(coord);
  return 1.-smoothstep(.23,.81,max(d.x,d.y));
}
#ifdef CLOTH_STOCKING
// Successive courses interlock half a stitch apart. At a glancing view the
// stitches across the leg disappear before the rows along it do. Filter the
// two frequencies separately so stretching a row still reveals its yarn.
vec3 stockingYarn(vec2 uv){
  vec2 px=fwidth(uv);
  float course=1.-smoothstep(.26,.72,px.y);
  float loop=1.-smoothstep(.26,.72,px.x+.5*px.y);
  vec2 a=uv*6.2831853;
  float stitch=a.x-.5*a.y;
  float bend=sin(stitch)*loop,crest=cos(stitch)*loop;
  float row=a.y+.58*bend;
  float flank=sin(row)*course,top=cos(row)*course;
  return vec3(.11*bend+.075*crest*flank,
              (.145+.052*crest)*flank-.044*bend,
              (.58+.25*crest)*top+.27*crest);
}
#endif
float yarnGlint(vec2 coord,vec2 aspect){
  vec2 cell=floor(coord);
  vec2 center=.5+(vec2(clothRandom(cell),clothRandom(cell+19.))-.5)*vec2(.64,.36);
  vec2 p=(fract(coord)-center)*aspect;
  #ifdef CLOTH_KNIT
    // Each fleck belongs to one loop. Vary its slant and size without
    // changing the sample as a light, camera or leg moves.
    float tilt=(clothRandom(cell+41.)-.5)*1.6*g_pearlRandomness;
    vec2 axis=normalize(vec2(1.,tilt));
    vec2 q=fract(coord)-center;
    p=vec2(dot(q,axis),dot(q,vec2(-axis.y,axis.x)))*aspect;
    p*=1.+.64*g_pearlRandomness*(clothRandom(cell+5.)-.5);
  #endif
  float selected=step(1.-g_pearlGlintDensity,clothRandom(floor(coord)+vec2(3.,55.)));
  return selected*(.32+.68*clothRandom(cell-28.))*exp(-12.*dot(p,p));
}
vec3 clothUnit(vec3 v){
  return v*inversesqrt(max(dot(v,v),1.e-26));
}
mat3 clothFrame(vec3 n, vec2 st){
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec2 a=dFdx(st),b=dFdy(st);
  float orient=sign(a.x*b.y-a.y*b.x);
  vec3 warp=(dx*b.y-dy*a.y)*orient;
  warp-=n*dot(warp,n);
  if(dot(warp,warp)<1.e-24)warp=cross(abs(n.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.),n);
  warp=clothUnit(warp);
  vec3 weft=cross(n,warp);
  if(dot(weft,dy*a.x-dx*b.x)*orient<0.)weft=-weft;
  return mat3(warp,weft,n);
}
${ut}
${gt}
float clothPattern(vec2 uv){
  vec2 a=uv*6.2831853;
  float visible=clothResolved(uv);
  if(g_kind==FAB_WOVEN){
    // Irregular yarn colour at two scales, stable in material coordinates.
    vec2 q=uv*vec2(.74,.61);
    vec2 cell=floor(q),w=smoothstep(vec2(0.),vec2(1.),fract(q));
    float fleck=mix(mix(clothRandom(cell),clothRandom(cell+vec2(1,0)),w.x),
                    mix(clothRandom(cell+vec2(0,1)),clothRandom(cell+vec2(1)),w.x),w.y)-.5;
    return visible*(.58*cos(a.x)*cos(a.y)+.24*sin(a.y))+1.45*fleck*clothResolved(q);
  }
  if(g_kind==FAB_RIB)return visible*(.64*cos(a.x)+.36*sin(a.x*2.));
  if(g_kind==FAB_DENIM)return visible*sin(a.x-.5*a.y);
  if(g_kind==FAB_SATIN)return visible*(.8*sin(a.y)+.2*cos(.25*a.x));
  if(g_kind==FAB_LEATHER)return visible*(clothRandom(floor(uv*1.3))-.5);
  if(g_kind==FAB_HOSIERY||g_kind==FAB_SILK||g_kind==FAB_JERSEY){
    // An interlocking pair of sloped loops, with the reverse pass in shadow.
    float arch=.19+.61*cos(a.x);
    return visible*(.53*cos(a.y+arch)+.31*sin(a.x)*sin(a.y-arch)+.16*cos(2.*a.x));
  }
  return visible*(cos(a.x)*cos(a.y)+.28*sin(a.y));
}
float clothLace(vec2 uv){
  vec2 cell=uv*g_laceScale;
  vec2 p=fract(cell)-.5;
  float angle=atan(p.y,p.x+.00001);
  float petal=abs(length(p)-(.282+.1*cos(6.*angle)));
  float edge=min(petal,min(abs(p.x-p.y),abs(p.x+p.y)));
  float thick=.016+.108*g_laceDensity;
  float aa=max(.002,.54*length(fwidth(cell)));
  float pattern=1.-smoothstep(thick-aa,thick+aa,edge);
  return mix(.19+.71*g_laceDensity,pattern,clothResolved(cell));
}
// A damaged loop first thins and loses adjacent courses. As it opens,
// irregular vertical ladders give way to isolated transverse filaments.
vec2 clothRun(vec2 uv,float damage){
  vec2 yarn=uv*vec2(644.,375.);
  yarn.x+=.23*sin(.36*yarn.y)+.41*sin(.071*yarn.y);
  yarn.y+=.16*sin(.47*yarn.x);
  vec2 px=fwidth(yarn);
  vec2 cell=floor(yarn);
  vec2 t=smoothstep(vec2(.08),vec2(.92),fract(yarn));
  float column=mix(clothRandom(vec2(cell.x,17.)),clothRandom(vec2(cell.x+1.,17.)),t.x);
  float row=mix(clothRandom(vec2(29.,cell.y)),clothRandom(vec2(29.,cell.y+1.)),t.y);
  float fine=clothResolved(yarn);
  float d=damage+fine*((column-.5)*.058+(row-.5)*.036);
  float thin=smoothstep(.20,.58,d);
  float opening=smoothstep(.60,.82,d);
  float rim=(1.-smoothstep(.016,.099,abs(d-.584)))*thin;
  float a=clamp(px.y*.6,.04,.4);
  float distanceToRow=abs(fract(yarn.y+.067*sin(1.7*yarn.x))-.5);
  float thread=(1.-smoothstep(.074-a,.074+a,distanceToRow))*smoothstep(.52,.65,row)*fine;
  float trail=smoothstep(.012,.15,damage)*(1.-thin);
  float missing=smoothstep(.12,.74,column);
  float ladder=mix(.47,missing*(.48+.52*row),fine);
  float retain=(1.-thin*(.22+(.5-column)*fine*.28))*(1.-opening);
  retain*=1.-.40*trail*ladder;
  retain+=thread*opening*(1.-smoothstep(.88,1.,damage));
  return vec2(saturate(retain+.24*rim),rim);
}
vec3 clothHeat(float value){
  vec3 low=mix(vec3(.018,.08,.34),vec3(.03,.74,.67),smoothstep(0.,.46,value));
  vec3 high=mix(vec3(1.,.68,.07),vec3(.9,.03,.01),smoothstep(.64,1.,value));
  return mix(low,high,smoothstep(.41,.66,value));
}
vec3 clothAxis;
float clothSheen;
float clothSparkle;
float clothRim;
float clothPearl;
#ifdef CLOTH_STOCKING
float stockingContour;
float stockingFiber;
${at}
// Select reflective loops independently from the rare, hotter reflections.
// Keep the grain bound to the rest cut. Once a fleck shrinks below a pixel,
// the broad yarn lobe carries its average and the discrete highlight fades.
void stockingPearls(vec2 coord,float grazing,float yarn,float lift,inout vec2 slope,inout float rough){
  float band=smoothstep(min(.95,g_pearlEdgeStart),1.,grazing);
  float edge=max(stockingContour,pow(band,max(.1,g_pearlEdgeWidthPower)));
  float footprint=max(length(dFdx(coord)),length(dFdy(coord)));
  float resolved=1.-smoothstep(1.5,3.,footprint);
  vec2 cell=floor(coord);
  float patchHash=clothRandom(floor(cell/5.));
  float grain=.045*mix(.6,1.3,patchHash)*edge,glint=0.;
  vec2 h=vec2(clothRandom(cell),clothRandom(cell+19.));
  if(resolved>0.&&edge>0.){
    vec2 q=fract(coord)-(.2+.6*h);
    float size=clothRandom(cell+41.);
    float shine=clothRandom(cell-28.);
    float chance=clothRandom(cell+vec2(3.,55.));
    float aspect=clothRandom(cell+vec2(-19.,85.));
    float angle=6.2831853*clothRandom(cell+5.);
    vec2 axis=vec2(cos(angle),sin(angle));
    q=vec2(dot(axis,q),dot(vec2(-axis.y,axis.x),q)*mix(.85,1.65,aspect));
    float radius=.11+.16*size;
    float aa=clamp(.35*footprint,.015,.4);
    float disc=1.-smoothstep(max(0.,radius-aa),radius+aa,length(q));
    disc*=step(mix(.12,.42,patchHash),aspect);
    float bright=mix(1.,.025+2.775*pow4(shine),g_pearlRandomness);
    grain=mix(grain,disc*bright*smoothstep(.0,.025,chance+edge-1.),resolved);
    float count=g_pearlGlintDensity*edge;
    glint=disc*resolved*(.4+.6*size)*smoothstep(.0,.025,shine+count-1.);
  }
  float response=g_pearlStrength*grain*edge;
  float spec=saturate(response*g_pearlSpecularStrength);
  slope+=(h*2.-1.)*.32*max(saturate(response),.7*spec);
  rough=max(.18,rough-.24*max(saturate(response),spec));
  stockingFiber=max(.1,1.+(.63+lift)*yarn);
  clothPearl=g_pearlStrength*(.022+edge*(grain+.035+g_pearlEdgeStrength*stockingContour));
  clothSparkle=g_pearlStrength*g_pearlGlintStrength*edge*glint;
}
#endif
float clothLobe(vec3 h,vec3 n,float shift,float smoothness){
  #ifdef CLOTH_STOCKING
  vec3 strand=clothUnit(clothAxis+n*(shift*.32-dot(clothAxis,n)));
  #else
  vec3 strand=clothUnit(clothAxis+n*(shift*.32));
  #endif
  float q=dot(strand,h);
  float width=mix(7.,135.,smoothness*smoothness);
  return exp(-width*q*q)*pow(saturate(dot(h,n)),2.+5.*smoothness);
}
// Extend the standard light loop after its visibility and shadow sampling.
// Tints, shifts and widths describe separate specular returns from the yarn.
void clothDirect(const in IncidentLight light,const in vec3 p,const in vec3 n,
  const in vec3 view,const in vec3 ccNormal,const in PhysicalMaterial mat,
  inout ReflectedLight reflected){
  RE_Direct_Physical(light,p,n,view,ccNormal,mat,reflected);
  if(clothSheen<=0.&&clothPearl<=0.&&clothRim<=0.&&clothSparkle<=0.)return;
  vec3 h=clothUnit(view+light.direction);
  float diffuseFacing=saturate(dot(light.direction,n));
  #ifdef CLOTH_TEXTILE
    // Broad, dye-tinted highlights across the warp. The nap catches light
    // near the silhouette even as the surface turns away from the key.
    float width=(g_kind==FAB_FINEWOVEN?.62:.28)*(1.-.6*mat.roughness);
    float warp=clothLobe(h,n,.055,width);
    float fuzz=clothRim*(.28+.72*saturate(dot(-light.direction,view)));
    vec3 tint=sqrt(max(vec3(0.),mat.diffuseColor));
    reflected.directSpecular+=light.color*(
      (.029+.075*tint)*warp*clothSheen*diffuseFacing+
      (.012+.035*tint)*fuzz);
    return;
  #endif
  vec3 highlights=g_primaryTint*clothLobe(h,n,g_primaryShift,g_primarySmoothness);
  if(g_secondaryLobe)highlights+=.68*g_secondaryTint*clothLobe(h,n,g_secondaryShift,g_secondarySmoothness);
  #ifdef CLOTH_STOCKING
  // Nylon returns light along the yarn, with a broader reflection as the
  // strand turns away. The visible rim picks up the actual backlight colour.
  float reflectedFace=saturate(dot(h,n));
  float back=saturate(-dot(light.direction,view));
  float wrap=saturate(.5+.5*dot(light.direction,n));
  float hot=pow4(reflectedFace);
  vec3 spec=highlights*(.077*clothSheen*stockingFiber*diffuseFacing);
  float flash=clothSparkle*(.13+.42*hot);
  float pearl=clothPearl*g_pearlSpecularStrength*(.07+.18*hot);
  float contour=.055*stockingContour*g_pearlEdgeStrength*g_pearlStrength;
  spec+=(flash+pearl+contour)*wrap;
  // A light crossing a taut, open course catches the individual yarns.
  float taut=smoothstep(.002,.035,vFabricState.w);
  float fiber=pow2(max(0.,stockingFiber-.56));
  spec+=g_secondaryTint*(.045*clothSheen*taut*wrap*min(fiber,3.));
  spec+=clothRim*g_rimColor*stockingFiber*(.006+.095*back*back)*wrap;
  reflected.directSpecular+=light.color*spec;
  #else
  float pearlHot=pow(saturate(dot(h,n)),12.);
  vec3 reflectedYarn=highlights*(.061*clothSheen)+
    vec3(1.,.926,.94)*clothPearl*(.022*g_pearlSpecularStrength*pearlHot+clothSparkle*(.057+.58*pearlHot));
  float backlit=saturate(-dot(light.direction,view));
  vec3 transmission=clothRim*g_rimColor*(.005+.053*backlit*backlit);
  reflected.directSpecular+=light.color*(reflectedYarn*diffuseFacing+transmission);
  #endif
}
#undef RE_Direct
#define RE_Direct clothDirect
`,wt=`
  float radiansGrain=radians(g_rotation);
  float sc=sin(radiansGrain),cc=cos(radiansGrain);
  vec2 clothUV=mat2(cc,sc,-sc,cc)*vFabricUV;
  vec2 mapUV=clothUV*g_mapScale;
  #ifdef CLOTH_TWILL
    clothUV=mat2(cc,sc,-sc,cc)*vec2(vPleatGrain.x,vFabricUV.y);
  #endif
  mat3 yarnBasis=clothFrame(normal,clothUV);
  vec3 clothView=isOrthographic?vec3(0.,0.,1.):clothUnit(vViewPosition);
  float clothFace=saturate(dot(normal,clothView));
  float grazing=1.-clothFace;
  float wear=saturate(vFabricState.y);
  float liftM=max(0.,vFabricState.w);
  #ifdef CLOTH_KNIT
  vec2 amounts=g_tensionMode?knitAmounts(vFabricState.x,vKnitMagnitude):vec2(0.);
  float elongation=amounts.x;
  float shortening=amounts.y;
  float separated=knitSeparation(liftM);
  #else
  float elongation=g_tensionMode?max(0.,vFabricState.x):0.;
  float shortening=g_tensionMode?max(0.,-vFabricState.x):0.;
  #endif
  float compression=smoothstep(.023,.21,shortening);
  float draw=smoothstep(.005,.7,elongation);
  vec2 yarnUV=clothUV*vec2(50.,61.)*g_weaveTiling;
  // A second output for renderers that shade broad areas of colour.
  // Keep the cut's map, print and vertex paint. Thread relief, wear
  // and specular finishes continue to affect the physical output only.
  vec3 clothPigment=diffuseColor.rgb;
  float clothRoughness=roughnessFactor;
  float relieved=g_weaveNormalStrength*(1.+draw*g_tensionNormalBoost);
  #ifdef CLOTH_TEXTILE
    // Panel UVs in metres at rest. One repeat spans 32 warp yarns, or
    // twelve knit wales by sixteen courses. Keep the broader mottling
    // independent of stitch size and coherent when the wearer moves.
    float count=g_kind==FAB_BRUSHEDKNIT?12.:32.;
    vec2 tileUV=clothUV*(1000./(g_yarnPitch*count));
    vec4 wash=texture2D(g_textile,clothUV*vec2(4.8,3.6));
    vec4 slub=texture2D(g_textile,clothUV*vec2(25.,9.)+.37);
    float irregularity=g_kind==FAB_BRUSHEDKNIT?.28:.68;
    vec2 drift=irregularity*(vec2(wash.a,slub.a)-.5)/count;
    vec4 thread=texture2D(g_textile,tileUV+drift);
    float pick=thread.b-.5;
    float variation=(wash.a-.5)+.71*(slub.a-.5)+.43*(thread.a-.5);
    float microLoop=2.1*pick+.64*(thread.a-.5);
    vec2 slope=vec2(0.);
    if(!g_weaveNormalMapSet&&!g_normalMapSet)slope=(thread.rg*2.-1.)*relieved;
    if(!g_colorMapSet){
      diffuseColor.rgb*=max(.2,1.+g_dyeVariation*variation);
      if(g_kind==FAB_WASHEDTWILL){
        float worn=smoothstep(.04,.68,.6*variation+.94*pick);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.81,.88),.16*g_dyeVariation*worn);
      }
    }
    if(!g_roughnessMapSet)roughnessFactor+=.13*(thread.a-.5)-.16*pick;
    float nap=g_fiberNap*max(.2,1.+.75*variation);
    diffuseColor.rgb+=(.012+.18*sqrt(diffuseColor.rgb))*nap*grazing*grazing;
  #elif defined(CLOTH_TWILL)
    ${mt}
    clothPigment=mix(clothPigment,g_stripeColor,stripe);
  #elif defined(CLOTH_COUTURE)
    #ifdef CLOTH_INTERLOCK
    // Compact cotton jersey. Resolve opposing loops up close, then fade
    // to the smaller variations in dye retained by the filtered grain.
    vec2 repeatUV=clothUV*g_weaveTiling;
    vec4 grain=texture2D(g_twill,repeatUV*vec2(1.7,4.4));
    vec4 fleck=texture2D(g_twill,repeatUV*.59);
    float nap=.75+.5*grain.a;
    float loop=clothPattern(yarnUV*1.55);
    float microLoop=1.3*loop+2.9*(grain.a-.5)+1.7*(fleck.a-.5);
    vec2 slope=(vec2(loop,clothPattern(yarnUV*1.55+vec2(.25,.3)))*.17+
      (grain.rg-.5)*.38)*relieved;
    roughnessFactor=.29+.68*roughnessFactor+.08*(grain.a-.5);
    diffuseColor.rgb*=vec3(.82,.8,.8);
    diffuseColor.rgb+=nap*(.009+.115*sqrt(diffuseColor.rgb))*pow(grazing,3.2);
    #else
    // Mip-filtered interlaced thread, plus the slower mottling of the
    // dye bath. The fine structure vanishes first as the camera pulls out.
    vec2 yarn=clothUV*g_weaveTiling*vec2(1.84,1.52);
    vec4 batch=texture2D(g_twill,yarn*.173);
    vec4 thread=texture2D(g_twill,yarn+.012*(batch.rg-.5));
    vec4 grain=texture2D(g_twill,yarn*.57+vec2(.3,.1));
    float microLoop=3.2*(thread.b-.5)+2.25*(thread.a-.5)+2.1*(grain.a-.5)+1.5*(batch.a-.5);
    vec2 slope=((thread.rg-.5)*.84+(grain.rg-.5)*.32)*relieved;
    float nap=.6+.3*grain.a+.3*thread.b;
    roughnessFactor=.58+.36*roughnessFactor+.09*(grain.a-.5);
    diffuseColor.rgb*=vec3(.89,.86,.91)*(1.-.08*clothFace);
    diffuseColor.rgb+=(.009+.14*sqrt(diffuseColor.rgb))*nap*pow(grazing,2.6);
    diffuseColor.a*=1.+.38*grazing*grazing*(1.-diffuseColor.a);
    #endif
  #elif defined(CLOTH_WOOL)
    // Rib centres coincide with the raised columns on the physical cut.
    // Yarn dye and the wrist trim remain in rest coordinates while spinning
    // the grain changes the stitch direction independently.
    vec2 mm=clothUV*1000.;
    float hem=vFabricUV.y*1000.;
    float ribScale=g_woolRepeat;
    vec2 stitch=mm/vec2(ribScale,8.*g_woolCourse)*(g_weaveTiling/12.);
    float rib=cos(stitch.x*6.2831853);
    vec2 drift=vec2(sin(stitch.y*3.4+stitch.x),cos(stitch.x*5.1+1.3*stitch.y));
    vec4 yarn=texture2D(g_woolLoops,stitch+.012*drift);
    vec2 heatherUV=stitch*vec2(17.,25.);
    float grain=(clothRandom(floor(heatherUV))-.5)*clothResolved(heatherUV);
    float relief=clothResolved(stitch)*sin(stitch.x*6.2831853);
    vec2 slope=(1.12*(yarn.rg*2.-1.)+vec2(.34*relief,0.))*relieved;
    float groove=1.-smoothstep(.04,.27+fwidth(rib),abs(rib+.13));
    float microLoop=1.59*(yarn.b-.725)+.056*rib-.31*groove;
    float haze=yarn.a-.35;
    float fibers=1.+.72*g_woolHeather*grain+.65*g_woolFuzz*haze;
    if(g_woolGradient){
      float fade=pow(smoothstep(0.,g_woolFade,hem),.76);
      diffuseColor.rgb=mix(g_woolHemColor,diffuseColor.rgb,fade);
    }
    if(g_woolStripe){
      float aa=max(.12,.55*fwidth(hem));
      float edge=abs(hem-g_woolStripeOffset+.63*(yarn.b-.65))-.5*g_woolStripeWidth;
      diffuseColor.rgb=mix(diffuseColor.rgb,g_woolStripeColor,1.-smoothstep(-aa,aa,edge));
    }
    clothPigment=diffuseColor.rgb;
    diffuseColor.rgb*=max(.12,fibers);
    float nap=g_woolFuzz*(.68+.58*yarn.a)*grazing*grazing;
    diffuseColor.rgb+=nap*(.046+.30*sqrt(diffuseColor.rgb));
  #elif defined(CLOTH_STOCKING)
    vec2 slope;
    float microLoop;
    if(g_builtinWeave&&g_weaveNormalMapSet){
      // The normal tile holds 51 by 58 pairs of crossed yarns. Follow
      // the garment's rest grain even while the pinch fans it open.
      vec2 thread=texture2D(g_weaveNormalMap,clothUV*vec2(1.04,.72)*g_weaveTiling).rg*2.-1.;
      slope=thread*g_weaveNormalStrength;
      microLoop=dot(thread,vec2(.63,1.12));
    }else{
      vec3 stitch=stockingYarn(yarnUV);
      microLoop=stitch.z;
      slope=stitch.xy*relieved;
    }
  #else
    // The narrow satin weave runs much finer than the decorative rib.
    // Suppress broad periodic stripes along the pinched bow and tails.
    if(g_ribbon&&g_kind==FAB_SATIN)yarnUV*=vec2(2.3,2.8);
    float microLoop=clothPattern(yarnUV);
    vec2 slope=vec2(microLoop,clothPattern(yarnUV+vec2(.23,.36)))*(.136*relieved);
  #endif
  if(g_weaveNormalMapSet&&!g_builtinWeave)slope+=(texture2D(g_weaveNormalMap,clothUV*g_weaveTiling).xy*2.-1.)*relieved;
  if(g_normalMapSet)slope+=texture2D(g_normalMap,mapUV).xy*2.-1.;
  #ifndef CLOTH_TWILL
  // Stripes follow the rest cut so they fold with the pleats. Filter at a
  // pixel footprint and retain a fine stitched thread along the turned hem.
  if(g_kind==FAB_WOVEN&&g_stripedHem){
    float h=vFabricUV.y*1000.;
    float aa=max(.16,.5*fwidth(h));
    float d=h-g_stripeOffset-.5*g_stripeWidth;
    float border=min(abs(d),abs(d-g_stripeWidth-g_stripeGap))-.5*g_stripeWidth;
    float stripe=1.-smoothstep(-aa,aa,border);
    float stitch=1.-smoothstep(.3,.3+aa,abs(h-1.4));
    float thread=.5+.5*cos(2180.*vFabricUV.x)*clothResolved(vFabricUV*347.);
    clothPigment=mix(clothPigment,g_stripeColor,stripe);
    diffuseColor.rgb=mix(diffuseColor.rgb,g_stripeColor,clamp(stripe+.45*stitch*thread,0.,1.));
  }
  #endif
  if(g_kind==FAB_WOVEN&&vFabricRegion.z<.08){
    float waistMm=vFabricRegion.z*1000.;
    float softness=max(.23,fwidth(waistMm)*.55);
    float lip=1.-smoothstep(33.-softness,33.+softness,waistMm);
    float line=1.-smoothstep(.23,.55+softness,min(abs(waistMm-32.5),abs(waistMm-1.)));
    float piping=exp(-.45*abs(waistMm-35.));
    diffuseColor.rgb*=1.-.11*lip-.53*line-.29*piping;
    slope.y+=.14*line-.16*piping;
  }
  if(g_colorMapSet){
    vec3 printColor=texture2D(g_colorMap,mapUV).rgb;
    clothPigment*=printColor;
    diffuseColor.rgb*=printColor;
  }
  if(g_opacityMapSet)diffuseColor.a*=texture2D(g_opacityMap,mapUV).r;
  if(g_roughnessMapSet){
    float finish=texture2D(g_roughnessMap,mapUV).r;
    clothRoughness*=finish;
    roughnessFactor*=finish;
  }
  vec2 restSlope=vec2(0.);
  if(g_baseWrinkleMapSet)restSlope=texture2D(g_baseWrinkleMap,mapUV).xy*2.-1.;
  float tuck=0.;
  #ifdef CLOTH_STOCKING_FOLDS
    if(g_tensionMode&&g_wrinkleStrength>0.){
      vec2 folds=stockingFolds(shortening,elongation,liftM);
      slope+=mat2(cc,sc,-sc,cc)*folds;
      tuck=min(1.,.7*length(folds));
      diffuseColor.rgb*=1.-.13*tuck;
    }
    restSlope*=1.-smoothstep(.001,.014,liftM);
    diffuseColor.rgb*=max(.04,1.+microLoop*g_weaveContrast);
  #else
  // Compressed courses gather into short creases across the direction of pull.
  // A few local, interrupted ridges on gathered cloth. Uniform compression
  // over a whole garment should never generate parallel contour stripes.
  vec2 wrinkleUV=clothUV*vec2(14.,102.);
  float bandPhase=wrinkleUV.y+.27*sin(3.3*wrinkleUV.x+wrinkleUV.y*.17)+.25*cos(2.1*wrinkleUV.x-wrinkleUV.y*.34);
  float gathered=smoothstep(.07,.91,sin(.71*bandPhase+1.3*wrinkleUV.x)*cos(.19*bandPhase-2.8*wrinkleUV.x));
  float localSlope=sin(6.2831853*bandPhase)+.38*cos(10.9*bandPhase);
  float fold=localSlope*clothResolved(wrinkleUV)*gathered;
  vec2 foldSlope=vec2(fold*.17,fold);
  float foldWeight=compression;
  if(g_wrinkleMapSet)foldSlope=texture2D(g_wrinkleMap,mapUV).xy*2.-1.;
  if(g_tensionMode&&(g_kind==FAB_HOSIERY||g_kind==FAB_SILK)){
    float h=abs(vAnkleRest.y);
    float zone=smoothstep(-12.,22.,vAnkleRest.z)*smoothstep(58.,73.,h)*(1.-smoothstep(110.,128.,h));
    float ease=(1.-smoothstep(.002,.092,vWaleStrain))*(1.-smoothstep(.001,.014,liftM))
              *(1.-smoothstep(.035,.22,elongation));
    restSlope*=mix(1.,ease,zone);
    foldWeight=mix(compression,smoothstep(.018,.235,-vWaleStrain)*ease,zone);
  }
  slope+=foldSlope*foldWeight*(.017*g_wrinkleStrength);
  diffuseColor.rgb*=max(.04,1.+microLoop*g_weaveContrast-.068*foldWeight*abs(fold));
  #endif
  slope+=restSlope*(1.-draw)*(.017*g_wrinkleStrength);
  clothRim=0.;
  clothSheen=0.;
  clothSparkle=0.;
  clothPearl=0.;
  #ifdef CLOTH_TEXTILE
    clothSheen=g_specularStrength*(1.-.32*draw)*max(.2,1.+.72*pick);
    clothRim=nap*grazing*grazing;
  #endif
  if(g_regionBand){
    // A folded lip and inset line of stitching follow the cut (including
    // tilted bands) independently of material rotation or pattern scale.
    float dist=vFabricRegion.z;
    float aa=max(.00004,.6*fwidth(dist));
    float piping=1.-smoothstep(.00078-aa,.00078+aa,dist);
    float stitch=1.-smoothstep(.00023-aa,.00023+aa,abs(dist-.0021));
    float loops=cos(1570.*vFabricUV.x)*clothResolved(vFabricUV*250.);
    diffuseColor.rgb*=1.-.37*piping+.36*stitch*(.72+.28*loops);
    slope.y+=.13*piping-.075*stitch;
  }
  if(g_kind==FAB_LACE)diffuseColor.a*=clothLace(clothUV);
  if(g_kind==FAB_VELVET)diffuseColor.rgb*=.69+1.15*grazing*grazing;
  if(g_kind==FAB_DENIM)diffuseColor.rgb+=vec3(.041,.044,.047)*max(0.,microLoop);
  #if CLOTH_HOSIERY_SURFACE
  if(g_kind==FAB_SILK){
    vec2 detailUV=clothUV*g_detailTiling;
    if(g_detailNormalSet)slope+=(texture2D(g_detailNormal,detailUV).xy*2.-1.)*g_detailNormalPower;
    if(g_detailOcclusionSet)diffuseColor.rgb*=mix(1.,texture2D(g_detailOcclusion,detailUV).r,g_detailOcclusionPower);
    if(g_emissionMapSet)totalEmissiveRadiance+=texture2D(g_emissionMap,clothUV*g_emissionTiling).rgb*g_emissionColor*g_emissionPower;
  }
  if(g_kind==FAB_HOSIERY||g_kind==FAB_SILK){
    float clearAtStretch=1.;
    float coverage=1.;
    if(g_kind==FAB_HOSIERY){
      float footWeight=max(vFabricRegion.x,g_regionFoot);
      if(g_footMaskSet)footWeight=texture2D(g_footMask,mapUV).r;
      #ifdef CLOTH_KNIT
        coverage=knitCoverage(vec2(g_frostBodyCoverage,g_frostFootCoverage),footWeight,g_thinningStretch,amounts);
      #else
        coverage=mix(g_frostBodyCoverage,g_frostFootCoverage,footWeight);
      #endif
      // The knit bridges the space between toes. Where air separates yarn
      // from skin, transmitted detail softens and adjacent rows cast shade.
      // This is a rest gap in metres. Pulling still opens the weave below.
      float bridge=smoothstep(.0006,.006,vFabricRegion.w);
      coverage*=1.+.09*bridge;
      diffuseColor.rgb*=1.-.11*bridge;
      clearAtStretch=g_frostClearAtStretch;
      #ifdef CLOTH_STOCKING
      stockingContour=stockingEdge(clothFace,liftM);
      stockingPearls(clothUV*g_pearlGrainScale,grazing,microLoop,smoothstep(.002,.04,liftM),slope,roughnessFactor);
      // Stretch removes the veil between yarns. The remaining filaments
      // retain their matte finish even where the gaps have become large.
      float matte=max(coverage,(1.-footWeight)*sqrt(g_frostBodyCoverage)*draw);
      roughnessFactor=mix(roughnessFactor,1.-g_frostMatteSmoothness,.21*matte);
      #else
      float angle=pow(grazing,2.8);
      float boundary=saturate(fwidth(footWeight)*g_frostBoundaryWidth+fwidth(draw)*g_frostBoundaryWidth+angle);
      coverage*=1.+.095*g_frostBoundaryStrength*boundary;
      roughnessFactor=mix(roughnessFactor,1.-g_frostMatteSmoothness,.21*coverage);
      vec2 grainUV=clothUV*g_pearlGrainScale;
      float grainVisibility=clothResolved(grainUV);
      vec2 grainCell=floor(grainUV);
      float grain=clothRandom(grainCell),randomness=grainVisibility*g_pearlRandomness;
      float edge=pow(saturate((grazing-g_pearlEdgeStart)/max(.001,1.-g_pearlEdgeStart)),g_pearlEdgeWidthPower);
      float pull=4.*smoothstep(0.,g_pearlPullEdgeWidth,liftM)*(1.-smoothstep(0.,g_pearlPullEdgeWidth,liftM));
      #ifdef CLOTH_KNIT
        float contour=saturate(fwidth(separated)*g_frostBoundaryWidth);
        pull=max(pull,contour*(.3+.7*edge));
      #endif
      clothPearl=g_pearlStrength*(1.+(grain-.5)*randomness)*(1.+g_pearlEdgeStrength*(edge+pull));
      // Foreshortening compresses several rows into one pixel on the
      // instep. Fade to the combined reflection of nearby yarns there,
      // maintaining sparse highlights anchored to the garment at both scales.
      vec2 wideGrain=grainUV*vec2(.79,.34);
      float wideVisibility=clothResolved(wideGrain)*footWeight;
      float wideSparkle=.84*wideVisibility*yarnGlint(wideGrain,vec2(2.6,1.98));
      clothSparkle=g_pearlGlintStrength*mix(.56,1.38,footWeight)*mix(wideSparkle,yarnGlint(grainUV,vec2(2.14,1.)),grainVisibility);
      #ifndef CLOTH_KNIT
        diffuseColor.rgb+=clothPearl*vec3(.012,.009,.013)*(edge+pull);
      #endif
      #endif
    }
    if(g_regionFoot>.5&&g_legOpacity>=0.&&vFabricRegion.y>=0.){
      float opacityMix=smoothstep(0.,1.,vFabricRegion.y);
      float localOpacity=mix(g_legOpacity,opacity,opacityMix);
      diffuseColor.a=opacity>0.?diffuseColor.a*(localOpacity/opacity):0.;
    }
    roughnessFactor=mix(roughnessFactor,max(.67,roughnessFactor),vFabricRegion.x);
    #ifdef CLOTH_STOCKING
    float loopDensity=(mix(.075,.056,vFabricRegion.x)+.32*draw)*microLoop;
    #else
    float loopDensity=mix(.12,.07,vFabricRegion.x)*microLoop;
    #endif
    #ifdef CLOTH_KNIT
    float density=coverage*(1.+.099*tuck+loopDensity);
    #ifndef CLOTH_STOCKING
      density*=1.-.22*separated;
    #endif
    // The two-pass transparent path reverses winding for its back draw.
    // Settled knit uses one pass with the usual front-facing convention.
    #ifdef FLIP_SIDED
      diffuseColor.a*=.68*separated;
    #else
      if(!gl_FrontFacing)diffuseColor.a*=.68*separated;
    #endif
    #else
    float density=coverage*(1.+.32*compression+.099*tuck+loopDensity)/(1.+clearAtStretch*elongation*1.6);
    #endif
    // Longer optical path through the yarn at grazing angles. Zero coverage
    // stays truly transparent and the opacity control remains an upper bound.
    float pathLength=1./(.46+.54*clothFace);
    #ifdef CLOTH_STOCKING
    // A long pull reduces optical depth continuously, while the folded
    // silhouette sees several strands in projection. The fitted allowance
    // and the gap between toes do not count as a pull.
    float detached=smoothstep(.002,.065,liftM);
    #ifndef CLOTH_KNIT
      detached*=smoothstep(0.,.06,elongation);
    #endif
    pathLength*=mix(1.,.42,detached);
    float veil=1.-pow(1.-clamp(density,0.,.99999),pathLength);
    float grazingFade=1.-smoothstep(.025,.18,clothFace);
    veil*=1.-.55*grazingFade*(1.-smoothstep(.003,.02,liftM));
    float boundary=smoothstep(0.,1.,stockingContour)*g_frostBoundaryStrength;
    diffuseColor.a*=mix(veil,1.,.22*boundary*saturate(4.*density));
    #else
    diffuseColor.a*=1.-pow(1.-clamp(density,0.,.99999),pathLength);
    #endif
  }
  #endif
  if(g_kind==FAB_SATIN||g_kind==FAB_VELVET||g_kind==FAB_HOSIERY||g_kind==FAB_SILK){
    float noiseRim=1.;
    if(g_rimNoiseSet)noiseRim=texture2D(g_rimNoise,clothUV*g_rimNoiseTiling).r;
    clothRim=pow(grazing,g_rimPower)*noiseRim*g_rimTransmission;
    clothSheen=g_specularStrength*(1.-.47*draw);
    if(g_ribbon&&g_kind==FAB_SATIN&&!g_regionBand){
      float grain=clothRandom(floor(clothUV*2600.))-.5;
      float edge=vFabricRegion.z;
      float pixel=max(.00004,.58*fwidth(edge));
      float roll=1.-smoothstep(.00048-pixel,.00048+pixel,edge);
      slope.y+=.29*roll;
      diffuseColor.rgb*=1.+.24*grain*clothResolved(clothUV*1900.);
      // Broad anisotropic return across the fan and finer along the ends.
      float nap=pow(saturate(dot(normal,clothView)),8.);
      float gloss=smoothstep(.8,1.,clothSheen);
      float threads=clothResolved(clothUV*vec2(440.,1350.))*sin(8482.*clothUV.y);
      diffuseColor.rgb*=.84+.09*threads;
      diffuseColor.rgb+=.035*roll*(.6+nap);
      clothSheen*=1.+.26*roll;
      diffuseColor.rgb+=mix(.018,.096,gloss)*nap*clothSheen*g_primaryTint;
    }
    if(g_kind==FAB_HOSIERY||g_kind==FAB_SILK){
      #ifdef CLOTH_STOCKING
      clothSheen*=(1.25-.52*vFabricRegion.x)*(1.+1.5*smoothstep(.003,.036,liftM));
      clothRim*=1.-.21*vFabricRegion.x;
      #else
      clothSheen*=1.25-.94*vFabricRegion.x;
      clothRim*=1.-.54*vFabricRegion.x;
      #endif
    }
  }
  #ifdef CLOTH_COUTURE
    clothSheen*=.15*nap;
    clothRim*=.32;
  #endif
  ${ht}
  #ifdef CLOTH_TEAR
    if(g_tearRange.y>g_tearRange.x)wear=vTearSupport.x;
  #endif
  vec2 run=clothRun(clothUV,wear);
  diffuseColor.a*=run.x;
  diffuseColor.rgb*=1.-.56*run.y;
  slope.x+=.35*run.y;
  if(g_diagnostic==0){
    #ifdef OPAQUE
      if(run.x<.48)discard;
    #else
      if(diffuseColor.a<.003)discard;
    #endif
  }
  #ifdef CLOTH_SWATCH
    float cavity=1.;
    if(g_swatchSet){
      // Physical repeat in panel space. Break up larger leather creases
      // without breaking the grain across stretched triangles or animated folds.
      vec2 sampleUV=clothUV/g_sampleProperties.x;
      if(g_kind==FAB_LEATHER){
        sampleUV+=.17*sin(2.19*sampleUV.yx+sin(3.7*sampleUV.xy));
      }
      vec4 grainTile=texture2D(g_swatch,sampleUV);
      #ifdef CLOTH_BUNDLES
        // Low-frequency yarn bundles survive minification of the individual
        // strands. The same UV and grain orientation keep them on the cut.
        vec4 bundle=texture2D(g_swatch,sampleUV*vec2(.347,.403)+vec2(.61,.29));
        grainTile.rg+=.18*(bundle.rg-.5);
        grainTile.b+=.16*(bundle.b-.5);
        if(!g_colorMapSet)diffuseColor.rgb*=1.+.18*(bundle.a-.91);
      #endif
      if(!g_normalMapSet&&!g_weaveNormalMapSet)
        slope+=(grainTile.rg*2.-1.)*g_sampleProperties.y;
      if(!g_roughnessMapSet)
        roughnessFactor+=(grainTile.b-.5)*g_sampleProperties.z;
      cavity=mix(1.,grainTile.a,g_sampleProperties.w);
      // Preserve dye midtones. The deep parts of the weave catch less
      // light. Direct highlights still follow the perturbed normal.
      diffuseColor.rgb*=1.+.56*(cavity-1.+.09*g_sampleProperties.w);
    }
  #endif
  normal=clothUnit(yarnBasis*vec3(slope*g_normalStrength,1.));
  #ifdef CLOTH_TEXTILE
    clothAxis=yarnBasis[1];
  #else
    clothAxis=g_strandTangent?yarnBasis[0]:yarnBasis[1];
  #endif
  roughnessFactor=clamp(roughnessFactor,.06,1.);
`,bt=`
  float textileAccess=g_occlusionMapSet?texture2D(g_occlusionMap,mapUV).r:1.;
  #ifdef CLOTH_SWATCH
    float localExposure=cavity*textileAccess;
  #else
    float localExposure=textileAccess;
  #endif
  outgoingLight-=(1.-localExposure)*(reflectedLight.indirectDiffuse+.45*reflectedLight.indirectSpecular);
  #ifdef CLOTH_TWILL
    outgoingLight*=twillShade;
  #endif
  #ifdef CLOTH_STOCKING
    // Preserve the reflected light on a transparent, detached strand.
    // Three blends the entire fragment by alpha. Return part of the
    // specular term independently, fading it away in the open gaps.
    float freeYarn=smoothstep(.001,.038,liftM);
    float reflectance=min(.86,diffuseColor.a*(1.+2.35*freeYarn));
    float extra=max(0.,reflectance-diffuseColor.a);
    vec3 reflection=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
    outgoingLight+=reflection*extra/max(.01,diffuseColor.a);
  #endif
  if(vOcclusion>0.){
    outgoingLight*=1.-.76*vOcclusion;
    diffuseColor.a+=.62*vOcclusion*(1.-diffuseColor.a)*min(1.,diffuseColor.a*3.);
  }
  #ifdef CLOTH_LAYER_CONTACT
    // A near layer blocks a far larger fraction of the hemispheric fill
    // than of a directional key. Keep the shape of the direct highlight.
    vec3 baseLight=reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular;
    vec3 fraction=baseLight/(baseLight+reflectedLight.directDiffuse+reflectedLight.directSpecular+.00001);
    outgoingLight*=1.-vLayerContact*(.39+.60*fraction);
    #ifdef CLOTH_STOCKING
      // The leg seen through an open knit receives the same shade. Never
      // turn fully open stitches into a solid silhouette.
      diffuseColor.a+=.62*vLayerContact*(1.-diffuseColor.a)*smoothstep(.0,.55,diffuseColor.a);
    #endif
  #endif
  if(g_diagnostic!=0){
    float heat=g_diagnostic==1?.44+vFabricState.x*1.7:g_diagnostic==2?vFabricState.z:vFabricState.y;
    outgoingLight=clothHeat(saturate(heat))*(.63+.37*clothFace);
    diffuseColor.a=1.;
  }
`;function kt(e,t,a,o){e.surfaceInputs={pigment:"clothPigment",roughness:"clothRoughness",access:"clothAccess",lit:"g_diagnostic==0"},Object.assign(e.uniforms,t),e.vertexShader=ye+`
    #ifdef CLOTH_TWILL
      attribute vec3 pleatGrain;
    #endif
    #ifdef CLOTH_KNIT
      attribute float knitMagnitude;
    #endif
    #ifdef CLOTH_LAYER_CONTACT
      attribute vec2 layerContact;
    #else
      attribute float occlusion;
    #endif
    attribute vec3 ankleRest;
    #ifdef CLOTH_TEAR
      attribute vec3 tearSupport;
    #endif
    attribute float waleStrain, strain, damage, contact, lift, foot, footBlend, edgeDistance, toeClearance;
  `+e.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
    #ifdef CLOTH_TWILL
      vPleatGrain=pleatGrain;
    #endif
    #ifdef CLOTH_KNIT
      vKnitMagnitude=knitMagnitude;
    #endif
    #ifdef CLOTH_TEAR
      vTearSupport=tearSupport;
    #endif
    #ifdef CLOTH_LAYER_CONTACT
      vOcclusion=layerContact.x;
      vLayerContact=layerContact.y;
    #else
      vOcclusion=occlusion;
    #endif
    vAnkleRest=ankleRest; vWaleStrain=waleStrain; vFabricUV=uv;
    vFabricState=vec4(strain,damage,contact,lift);
    vFabricRegion=vec4(foot,footBlend,edgeDistance,toeClearance);`),e.fragmentShader=ye+xt(a,o)+e.fragmentShader.replace("#include <lights_physical_pars_fragment>",`#include <lights_physical_pars_fragment>
`+_t).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
`+wt).replace("#include <lights_physical_fragment>",`#include <lights_physical_fragment>
      #ifdef CLOTH_TEXTILE
        // The anisotropic yarn lobe above supplies the fabric highlight.
        // Retain a soft base reflection on the yarn and full metallic trims.
        material.specularColor*=mix(.32,1.,metalnessFactor);
      #elif defined(CLOTH_COUTURE)
        material.specularColor*=.29;
      #endif
      if(g_kind==FAB_HOSIERY||g_kind==FAB_SILK)material.specularColor*=.73-.4*vFabricRegion.x;
    `).replace("#include <opaque_fragment>",bt+`
      float clothAccess=(1.-saturate(vOcclusion))*textileAccess;
      #ifdef CLOTH_LAYER_CONTACT
        clothAccess*=1.-saturate(vLayerContact);
      #endif
      #include <opaque_fragment>`)}const T=384;function St(){const e=T/6,t=T/8,a=new Float32Array(T*T).fill(-.36),o=new Float32Array(T*T),n=new Float32Array(T*T);let s=7709869;const i=()=>(s=Math.imul(1664525,s)+1013904223>>>0)/4294967296-.5,c=(r,h)=>(h+T)%T*T+(r+T)%T;function u(r,h,f,d,v,p,g){const m=d*e,y=Math.ceil(r-m),x=Math.floor(r+m);for(let _=Math.ceil(h-m);_<=h+m;_++){const w=(_-h)/m;for(let b=y;b<=x;b++){const S=(b-r)/m,M=1-S*S-w*w;if(M<=0)continue;const k=c(b,_),C=f+d*Math.sqrt(M);C<=a[k]||(a[k]=C,o[k]=g+4.6*(w*v-S*p))}}}for(let r=0;r<6;r++)for(let h=0;h<8;h++){const f=(r+.075*i())*e,d=(h+.128*i())*t,v=r<2||r===5;for(const p of[-1,1]){const g=.208+.031*i(),m=i()*6.28;for(let y=0;y<=36;y++){const x=y/36,_=Math.PI*x;if(v){const w=.044+.363*x+.04*Math.sin(_);u(f+p*w*e,d+t*(1.46*x-.73),.05-.2*Math.cos(2*_),g,p*.22,1,m+7.4*x)}else{const w=x-.5;u(f+e*(p*.24+w*.92),d+t*(p*.24+.23*Math.cos(Math.PI*w)),-.038-.19*Math.cos(2*_),g,1,-w,m+7.4*x)}}}}for(let r=0;r<4900;r++){const h=i()*T,f=i()*T,d=i()*Math.PI*2,v=6+28*(i()+.5),p=i()*3;for(let g=0;g<v;g++){const m=d+p*g/v,y=Math.round(h+g*Math.cos(m)),x=Math.round(f+g*Math.sin(m));n[c(y,x)]+=Math.sin(Math.PI*g/v)}}const l=new Uint8ClampedArray(T*T*4);for(let r=0;r<T;r++)for(let h=0;h<T;h++){const f=r*T+h,d=(a[c(h-1,r)]-a[c(h+1,r)])*e*.5,v=(a[c(h,r-1)]-a[c(h,r+1)])*e*.5,p=Math.cos(3*o[f]),g=i(),m=1/Math.sqrt(1+d*d+v*v);l[4*f]=127.5+117*d*m+13*p+g*26,l[4*f+1]=127.5+117*v*m+13*Math.sin(3*o[f])+g*26,l[4*f+2]=91+a[f]*257+38*m+p*8+g*31,l[4*f+3]=n[f]*142+g*60+38}return new Uint8Array(l.buffer)}let Ct;function Tt(e){return Ct??=e??St()}function Mt(){const e=new ce(Tt(),T,T);return e.name="Wool loops",e.wrapS=e.wrapT=$,e.minFilter=fe,e.magFilter=de,e.anisotropy=4,e.generateMipmaps=!0,e.needsUpdate=!0,e}let oe=null,ae=0;function Re(e,t,a){!!t.value!==a&&(a?(t.value=oe??=Mt(),ae++,e.defines.CLOTH_WOOL=1):(t.value=null,delete e.defines.CLOTH_WOOL,ae--,ae===0&&(oe.dispose(),oe=null)),e.needsUpdate=!0)}function Lt(e){const t=e==="brushedKnit",a=e==="washedTwill",o=256,n=t?12:32,s=t?16:32,i=(p,g)=>(g+o)%o*o+(p+o)%o,c=new Float32Array(o*o),u=new Uint8ClampedArray(o*o*4);let l=7643849;const r=()=>(l=Math.imul(l,1664525)+1013904223>>>0)/4294967296-.5,h=Float32Array.from({length:n},r),f=Float32Array.from({length:s},r),d=Le(o,4,r);if(t){for(let p=0;p<2600;p++){const g=r()*o,m=r()*o,y=r()*2.8,x=r()*4,_=8+18*(.5+r());for(let w=0;w<_;w++){const b=y+x*w/_,S=i(Math.round(g+w*Math.sin(b)),Math.round(m+w*Math.cos(b)));d[S]+=.72*Math.sin(Math.PI*w/_)}}for(let p=0;p<d.length;p++)d[p]-=.31}for(let p=0;p<o;p++)for(let g=0;g<o;g++){const m=(g+.5)*n/o,y=(p+.5)*s/o,x=Math.floor(m),_=Math.floor(y),w=m-x-.5,b=y-_-.5,S=i(g,p),M=r(),k=d[S];let C,F;if(t){const L=Math.abs(w),R=b+.5,P=L-.09-.3*R-.027*k,D=Math.exp(-38*P*P),J=Math.exp(-40*(L-.38)**2-23*(R+.04)**2),Z=Math.sin(15*R+19*L+4*h[x]);C=.62*D+.42*J+.08*Z+.23*M,F=C-.38+.26*h[x]+.35*M+.21*k}else{const L=a?(x-_+n)%4<3:(x+_)%2===0,R=L?w:b,P=L?b:w,D=L?h[x]:f[_],J=Math.sqrt(Math.max(0,1-4*R*R)),Z=Math.cos(15*R+6.283*P+5*D),ze=a?Math.cos((m-y-1)*Math.PI*.5):Math.cos(Math.PI*w)*Math.cos(Math.PI*b);C=.62*J+.21*ze+.06*Z+.1*M,F=C-(a?.49:.57)+.33*D+.16*M+(a?L?-.12:.36:0)}c[S]=C,u[4*S+2]=127.5+175*F,u[4*S+3]=127.5+74*k}for(let p=0;p<o;p++)for(let g=0;g<o;g++){const m=i(g,p);u[4*m]=127.5+166*(c[i(g-1,p)]-c[i(g+1,p)]),u[4*m+1]=127.5+166*(c[i(g,p-1)]-c[i(g,p+1)])}const v=new ce(new Uint8Array(u.buffer),o,o);return v.name=e,v.wrapS=v.wrapT=$,v.minFilter=fe,v.magFilter=de,v.generateMipmaps=!0,v.anisotropy=8,v.needsUpdate=!0,v}const I=new Map;function Ue(e,t,a,o=!1){const n=ke(a);n!==!!e.defines.CLOTH_TEXTILE&&(n?e.defines.CLOTH_TEXTILE=1:delete e.defines.CLOTH_TEXTILE,e.needsUpdate=!0);const s=t.value;if(!(o||s?.name===a)){if(s){const i=I.get(s.name);i.users--,i.users||(I.delete(s.name),s.dispose()),t.value=null}if(n){I.has(a)||I.set(a,{tile:Lt(a),users:0});const i=I.get(a);i.users++,t.value=i.tile}}}const H=new WeakMap,ne=new Map,G="/stockings/stocking-weave.png",q="/stockings/stocking-folds.png",X=new Map(j.flatMap(([e])=>se(e,2)).map(e=>[e.key,e])),Ft=["none","strain","contact","damage"];function he(e){return H.get(be(e))?.uniforms}function Ot(e,t,a){const o=H.get(be(e)),n=o?.images.get(t),s=n?.uri??(X.get(t)?.type==="texture"&&o?.settings?.[t]),{ready:i=!1,failed:c=!1,texture:u}=n?.resource??{},l={configured:!!s,project:typeof s=="string"&&s.startsWith("data:"),ready:i,failed:c};return a!==void 0&&(l.matches=s===a),i&&(l.width=u.image.naturalWidth,l.height=u.image.naturalHeight),l}const E=new WeakMap;function xe(e){const t=new Je({...yt(e),clipping:!0,uniforms:{knitDensity:{value:new O},knitOptions:{value:new O},knitMask:{value:null},knitMaskSet:{value:!1},knitOpacity:{value:null},knitOpacitySet:{value:!1},referencePosition:{value:new Ze},nearDistance:{value:0},farDistance:{value:1}}});return t.depthPacking=Qe,t}function Rt(e,t,a,o,n,s,i){const c=E.get(t),u=i?t.material[i.materialIndex]:t.material,{uniforms:l}=s,r=he(u);if(c.active&&r?.g_knitVersion.value===2&&!r.g_diagnostic.value){const h=le.degToRad(r.g_rotation.value),f=r.g_mapScale.value;l.knitDensity.value.set(u.opacity,r.g_frostBodyCoverage.value,r.g_frostFootCoverage.value,r.g_thinningStretch.value),l.knitOptions.value.set(r.g_regionFoot.value,+r.g_tensionMode.value,f*Math.cos(h),f*Math.sin(h)),l.knitMask=r.g_footMask,l.knitMaskSet=r.g_footMaskSet,l.knitOpacity=r.g_opacityMap,l.knitOpacitySet=r.g_opacityMapSet}else l.knitDensity.value.x=0;s===t.customDistanceMaterial&&(l.referencePosition.value.setFromMatrixPosition(o.matrixWorld),l.nearDistance.value=o.near,l.farDistance.value=o.far),s.uniformsNeedUpdate=!0}function Ut(e){const t=new Xe;return t.index=e.index,t.attributes=e.attributes,t.groups=e.groups,t.drawRange=e.drawRange,e.boundingSphere||e.computeBoundingSphere(),e.boundingBox||e.computeBoundingBox(),t.boundingSphere=e.boundingSphere,t.boundingBox=e.boundingBox,t}function At(e,t){let a=!1;for(const n of e.material){const s=he(n);if(s?.g_knitVersion.value!==2)continue;const i=!!t&&!s.g_diagnostic.value;n.forceSinglePass===i&&(n.forceSinglePass=!i,n.needsUpdate=!0),i&&n.opacity>0&&(a=!0)}let o=E.get(e);a&&!o&&(o={before:e.onBeforeShadow,surface:e.geometry,lifted:Ut(e.geometry)},E.set(e,o),e.customDepthMaterial=xe(pe.depth),e.customDistanceMaterial=xe(pe.distanceRGBA),e.onBeforeShadow=Rt),o&&(o.active=a,e.geometry=a?o.lifted:o.surface),e.castShadow=a}function Vt(e){const t=E.get(e);t&&(e.castShadow=!1,e.onBeforeShadow=t.before,e.geometry=t.surface,t.lifted.attributes={},t.lifted.index=null,t.lifted.dispose(),E.delete(e),e.customDepthMaterial.dispose(),e.customDistanceMaterial.dispose(),e.customDepthMaterial=e.customDistanceMaterial=void 0)}function zt(){const e={g_pullEdges:{value:new Float32Array(256)},g_pullRect:{value:new O},g_pullViewport:{value:new O},g_pullCount:{value:0},g_pullFade:{value:0},g_builtinWeave:{value:!1},g_tearTable:{value:null},g_tearAtlas:{value:null},g_tearRange:{value:new et},g_ribbon:{value:!1},g_regionFoot:{value:0},g_regionBand:{value:!1},g_legOpacity:{value:-1},g_diagnostic:{value:0},g_kind:{value:0},g_woolLoops:{value:null},g_twill:{value:null},g_knitVersion:{value:1},g_textile:{value:null}};for(const[t,a]of X){const o="g_"+t;let n=a.default;a.type==="texture"&&(n=null,e[o+"Set"]={value:!1}),a.type==="color"&&(n=new tt(n)),e[o]={value:n}}return e}const Y=new Set;let re=!1;function _e(){re=!1;const e=[...Y],t=new Set;Y.clear();for(const{state:a,resource:o,apply:n}of e)!o.listeners.has(n)||!a.refresh||t.has(a.refresh)||(t.add(a.refresh),a.refresh())}function Ht(e){Y.add(e),!re&&(re=!0,typeof requestAnimationFrame=="function"?requestAnimationFrame(_e):queueMicrotask(_e))}function Ae(e,t){const a=e.images.get(t);if(!a)return;Y.delete(a),e.images.delete(t);const{resource:o,apply:n}=a;o.listeners.delete(n),o.listeners.size||(ne.delete(o.id),o.texture.dispose()),e.uniforms["g_"+t].value=null,e.uniforms["g_"+t+"Set"].value=!1}function we(e,t,a){if(e.precompile||a===e.images.get(t)?.uri||(Ae(e,t),!a||typeof Image>"u"))return;const o=t==="colorMap"||t==="emissionMap",n=(o?"color:":"data:")+a;let s=ne.get(n);if(!s){const u=new Image,l=new Ye(u);l.colorSpace=o?je:$e,l.wrapS=l.wrapT=$,l.anisotropy=4,s={id:n,texture:l,listeners:new Set,ready:!1},ne.set(n,s),s.loaded=new Promise(r=>{u.onerror=()=>{s.failed=!0,r()},u.onload=()=>{if(r(),!!s.listeners.size){if(a!==q&&a!==G&&(u.naturalWidth>512||u.naturalHeight>512)){s.failed=!0;return}s.ready=!0,l.needsUpdate=!0;for(const h of s.listeners)h(!0)}}}),u.src=a===q||a===G||a.startsWith("/textiles/")?He(a.slice(1),a):a}const i=u=>{e.uniforms["g_"+t].value=s.texture,e.uniforms["g_"+t+"Set"].value=!0,u&&e.refresh&&Ht(c)},c={state:e,resource:s,uri:a,apply:i};s.listeners.add(i),e.images.set(t,c),s.ready&&i(!1)}async function It(e){const t=new Set;e.traverseVisible(a=>{if(a.isMesh)for(const o of[].concat(a.material)){const n=H.get(o);if(n)for(const{resource:s}of n.images.values())s.ready||t.add(s)}}),await Promise.all(Array.from(t,async a=>{if(await a.loaded,!(a.id==="data:"+q||a.id==="data:"+G)&&!a.ready)throw Error("A garment texture could not load. Check the material maps before exporting.")}))}function Et(e,t){if(!e.settings||t?.shader!==e.shader||t?.knitVersion!==e.previous.knitVersion)return!0;for(const a of se(e.settings.shader,e.settings.knitVersion))if(t?.[a.key]!==e.previous[a.key])return!0;return!1}function Ve(e,t,a={}){const o=H.get(e);if(!o)return e;const{uniforms:n}=o;a.refresh&&(o.refresh=a.refresh),n.g_ribbon.value=a.type==="ribbon";const s=n.g_regionBand.value;a.region!=null&&(n.g_regionFoot.value=["foot","heel","toe"].includes(a.region)?1:0,n.g_regionBand.value=a.region==="band"),n.g_legOpacity.value=Number.isFinite(a.legOpacity)?a.legOpacity:-1;const i=Math.max(0,Ft.indexOf(a.diagnostic)),c=a.type==="stocking"?"hosiery":"woven",u=o.fallback!==c||s!==n.g_regionBand.value||Et(o,t);if(!u&&n.g_diagnostic.value===i)return e;if(u){const v=Se(t,c);o.shader=t?.shader,o.previous={...t},o.settings=v,o.fallback=c;const{shader:p,color:g,roughness:m,metalness:y,opacity:x}=v,_=a.type==="stocking"&&p==="hosiery";_!==!!e.defines.CLOTH_STOCKING&&(_?e.defines.CLOTH_STOCKING=1:delete e.defines.CLOTH_STOCKING,e.needsUpdate=!0);const w=ue&&_&&!n.g_regionBand.value&&!v.weaveNormalMap;n.g_builtinWeave.value=w;const b=ue&&Ce(a.type,a.region??e.name,p)&&!v.wrinkleMap;b!==!!e.defines.CLOTH_STOCKING_FOLDS&&(b?e.defines.CLOTH_STOCKING_FOLDS=1:delete e.defines.CLOTH_STOCKING_FOLDS,e.needsUpdate=!0),n.g_knitVersion.value=v.knitVersion??1;const S=v.knitVersion===2;S!==!!e.defines.CLOTH_KNIT&&(S?e.defines.CLOTH_KNIT=1:delete e.defines.CLOTH_KNIT,e.forceSinglePass=S,e.needsUpdate=!0);const M=o.interlock&&p==="jersey";if(M!==!!e.defines.CLOTH_INTERLOCK&&(M?e.defines.CLOTH_INTERLOCK=1:delete e.defines.CLOTH_INTERLOCK,e.needsUpdate=!0),e.color.set(g),e.roughness=m,e.metalness=y,e.opacity=x,n.g_kind.value=j.findIndex(([k])=>k===p),Ue(e,n.g_textile,p,o.precompile),Fe(e,n.g_twill,o.pleated&&p==="woven"||o.couture&&["satin","woven","jersey","velvet"].includes(p),o.couture),o.precompile&&p==="wool"?e.defines.CLOTH_WOOL=1:Re(e,n.g_woolLoops,p==="wool"),o.swatch){const k=o.swatch.fabric===p?Me(o.swatch.name):null;we(o,"swatch",k)}for(const[k,C]of X){const F=b&&k==="wrinkleMap"?q:w&&k==="weaveNormalMap"?G:v[k]??C.default;if(C.type==="texture"){const L="CLOTH_MAP_"+k;!!F!=!!e.defines[L]&&(F?e.defines[L]=1:delete e.defines[L],e.needsUpdate=!0),we(o,k,F)}else C.type==="color"?n["g_"+k].value.set(F):n["g_"+k].value=F}}n.g_diagnostic.value=i;const l=o.settings,r=+(l.shader==="hosiery"||l.shader==="silk");e.defines.CLOTH_HOSIERY_SURFACE!==r&&(e.defines.CLOTH_HOSIERY_SURFACE=r,e.needsUpdate=!0);const h=!!r||l.shader==="lace",f=!i&&(h||l.opacity<1||!!l.opacityMap),d=l.twoSided===!1?Ge:Te;return(e.transparent!==f||e.side!==d)&&(e.transparent=f,e.side=d,e.depthWrite=!f,e.needsUpdate=!0),e}function Pt(e,t={}){const a=Ie[t.type],o=a?.materialFor?.(t.region)??new qe({side:Te});o.name=t.region||"Fabric",t.type==="stocking"&&(o.polygonOffset=!0,o.polygonOffsetUnits=-4),t.type==="stocking"&&t.region!=="band"&&(o.defines.CLOTH_TEAR=1),o.defaultAttributeValues={tearSupport:[0,0,0],occlusion:[0],ankleRest:[0,0,0],waleStrain:[0],knitMagnitude:[0],strain:[0],contact:[0],lift:[0],damage:[0],foot:[0],footBlend:[-1],edgeDistance:[1],toeClearance:[0],uv:[0,0]};const n=["suntunic","sunveil","sandTop","sandShorts"].includes(t.type)&&!["gold","jewel","snaps"].includes(t.region),s=n&&["sandTop","sandShorts"].includes(t.type),i={couture:n,interlock:s,pleated:!!t.pleated,precompile:t.precompile,uniforms:zt(),images:new Map},c=Pe(t.type,t.region,a);c&&Me(c.name)&&(i.swatch=c,o.defines.CLOTH_SWATCH=1,["flannel","crepe","denim","fleece","woven"].includes(c.name)&&(o.defines.CLOTH_BUNDLES=1),Object.assign(i.uniforms,{g_swatch:{value:null},g_swatchSet:{value:!1},g_sampleProperties:{value:new O(...c.params)}}));const u=a?.regions[t.region]?.material?.metalness>.4&&["hardware","eyelets","snaps"].includes(t.region)&&t.type!=="eyeletBelt";return H.set(o,i),u&&(o.defines.CLOTH_TRIM=1),o.defines.CLOTH_HOSIERY_SURFACE=0,o.customProgramCacheKey=()=>"ultrahuman-fabric-v1",o.onBeforeCompile=l=>{Be(l),kt(l,i.uniforms,X,j),u&&Ee(l)},o.addEventListener("dispose",()=>{Ue(o,i.uniforms.g_textile),Fe(o,i.uniforms.g_twill,!1),Re(o,i.uniforms.g_woolLoops,!1);for(const l of i.images.keys())Ae(i,l);H.delete(o),i.refresh=null}),Ve(o,e,t),a?.finish?.(o,t.region,t),o}const Zt=Object.freeze(Object.defineProperty({__proto__:null,createGarmentMaterial:Pt,disposeKnitShadow:Vt,garmentMapStatus:Ot,garmentUniforms:he,isTextile:ke,knitCoverage:Ne,materialControls:We,materialFields:se,normalizeMaterial:Se,readyGarmentMaps:It,shaderDefaults:Ke,shaderOptions:j,stockingFoldSlot:Ce,syncKnitShadow:At,updateGarmentMaterial:Ve},Symbol.toStringTag,{value:"Module"}));export{Jt as a,Xt as b,Pt as c,Vt as d,Zt as e,he as g,It as r,At as s,Ve as u,Tt as w};
