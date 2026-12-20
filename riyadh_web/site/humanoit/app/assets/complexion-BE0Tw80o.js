import{s as h,a as G,r as fe,b as A,T as we,c as de,l as Y,m as he,d as Q,p as ye,e as V,P as ue,g as F}from"./surface-BO3EIQXu.js";import{h as oe}from"./scalp-BBaQI70z.js";import{a as be,Y as Me,_ as me,Z as ve,a6 as Fe,a8 as Le,an as Be,$ as Ce,V as ne,C as Z,l as ie,x as se}from"./three.core-D8pcPryA.js";const _=384,j=_*_*3;function qe(e){if(e.length!==j)throw Error("Incorrect face map size");let t="";for(let i=0;i<j;i+=8192)t+=String.fromCharCode(...e.subarray(i,i+8192));return btoa(t)}function We(e){if(typeof e!="string"||e.length!==4*Math.ceil(j/3))throw Error("Invalid face map");const t=atob(e);if(t.length!==j)throw Error("Invalid face map length");const i=new Uint8Array(j);for(let s=0;s<j;s++)i[s]=t.charCodeAt(s);return i}function Ne(e,t){const{anchor:i,triangles:s,topology:{offsets:n,neighbors:o}}=e,a=t.tint.slice(),l=new Map;function b(c,u){for(let r=n[c];r<n[c+1];r++)u.add(o[r])}for(let c=0;c<i.length;c+=3){const u=Math.abs(i[c])*1e3-32,r=i[c+1]*1e3-1608;if(Math.abs(u)>25||Math.abs(r)>20||i[c+2]<.075)continue;const f=h(1.09,.43,(u/24)**2+(r/18)**2)*h(.075,.092,i[c+2]);if(f<=0)continue;const d=new Set;b(c/3,d);for(const m of[...d])b(m,d);d.delete(c/3),l.set(c,{i:c,mask:f,fan:[],samples:Array.from(d,m=>3*m)})}for(let c=0;c<s.length;c+=3)for(let u=0;u<3;u++){const r=l.get(3*s[c+u]);r&&r.fan.push(3*s[c+(u+1)%3],3*s[c+(u+2)%3])}const y=[...l.values()];let M;function p(c,u){const r=c?.anchor??i;if(M===r&&!u)return!1;M=r,u&&a.set(t.tint);for(const{i:f,fan:d,samples:m,mask:v}of y){let x=0,w=0,g=0;const B=r[f],C=r[f+1],z=r[f+2];for(let k=0;k<d.length;k+=2){const R=d[k],I=d[k+1],E=r[R]-B,H=r[R+1]-C,J=r[R+2]-z,X=r[I]-B,ee=r[I+1]-C,te=r[I+2]-z;x+=H*te-J*ee,w+=J*X-E*te,g+=E*ee-H*X}let S=0;const q=Math.max(1e-12,Math.sqrt(x*x+w*w+g*g));for(const k of m){const R=r[k]-B,I=r[k+1]-C,E=r[k+2]-z,H=Math.sqrt(R*R+I*I+E*E+1e-10);S+=Math.max(0,(x*R+w*I+g*E)/(q*H)-.035)}const U=v*G(3.15*S/Math.max(1,m.length));a[f]=t.tint[f]*(1-.52*U),a[f+1]=t.tint[f+1]*(1-.68*U),a[f+2]=t.tint[f+2]*(1-.63*U)}return!0}return{tint:a,update:p}}const ze=`
uniform vec2 eyeClosure;
float lidBand(float distanceToRim,float width){
  float q=distanceToRim/width;
  return exp(-q*q);
}
float lowerMargin(float x){
  float dx=x-34.;
  return 2.39+dx*dx*(.019+.002*smoothstep(35.,43.,x))-.34*(1.-smoothstep(23.,30.,x));
}
float wetMargin(vec3 p){
  float x=abs(p.x)*1000.,y=p.y*1000.-1600.;
  if(x<20.||x>46.||y<1.||y>9.||p.z<.094)return 0.;
  float line=lowerMargin(x)+.71;
  return lidBand(y-line,.45)*smoothstep(20.,25.,x)*(1.-smoothstep(42.,46.,x));
}
vec3 lidColour(vec3 p,vec4 detail){
  float x=abs(p.x)*1000.,y=p.y*1000.-1600.;
  if(x<18.||x>49.||y< -8.||y>22.||p.z<.086)return vec3(1.);
  float span=smoothstep(18.,25.,x)*(1.-smoothstep(42.,49.,x));
  float dx=x-33.;
  float upper=y-(13.4-.029*dx*dx+.024*dx);
  float lower=lowerMargin(x)-y;
  float grain=(detail.g-.5)*.39+(detail.a-.5)*.15;
  float roots=lidBand(upper-.19,.88)*(.86+.32*detail.g);
  // The upper skin turns back on itself over the tarsal plate.
  // Carry a soft contact shadow up onto the visible lip of that fold.
  float ridge=upper-4.07-.045*dx+grain;
  float fold=lidBand(ridge,.86)+.26*lidBand(ridge-1.1,1.28);
  float roll=lidBand(lower-2.56-.045*dx+grain,.96);
  float crease=lidBand(lower-3.76-.063*dx+grain,.32);
  float lashes=lidBand(lower-.32,.54)*smoothstep(23.,40.,x);
  // The fold flattens as the upper lid unrolls during a blink.
  float openLid=1.-smoothstep(.08,.97,p.x>0.?eyeClosure.x:eyeClosure.y);
  vec3 shadow=vec3(.87,1.13,1.06)*(2.25*roots+(.055+.695*openLid)*fold+.14*crease+.44*lashes);
  return exp(span*(vec3(.096,.061,.048)*roll-shadow));
}
`,T=512,$=256,P=T*$*4,Te=4*Math.ceil(P/3),K=e=>"lip1:"+e+":";function $e(e,t){if(t!=="photo"&&t!=="generated")throw Error("Invalid lip map source");if(!(e instanceof Uint8Array)||e.length!==P)throw Error("Invalid lip map size");let i="";for(let s=0;s<P;s+=8192)i+=String.fromCharCode(...e.subarray(s,s+8192));return K(t)+btoa(i)}function ge(e){const t=typeof e=="string"&&["photo","generated"].find(o=>e.startsWith(K(o)));if(!t||e.length!==K(t).length+Te)throw Error("Invalid lip map");const i=e.slice(K(t).length);if(!/[AEIMQUYcgkosw048]=$/.test(i)||/[^A-Za-z0-9+/]/.test(i.slice(0,-1)))throw Error("Invalid lip map encoding");const s=atob(i);if(s.length!==P)throw Error("Invalid lip map size");const n=new Uint8Array(P);for(let o=0;o<P;o++)n[o]=s.charCodeAt(o);return{bytes:n,source:t}}function He(e){e.lipMap!=null&&ge(e.lipMap);for(const i of["lipMapStrength","lipLowerMix","lipScattering","lipDefinition"]){const s=e[i];if(s!==void 0&&(!Number.isFinite(s)||s<0||s>100))throw Error("Invalid lip material value")}const t=e.lipLowerColor;if(t!==void 0&&(typeof t!="string"||!/^#[\da-f]{6}$/i.test(t)))throw Error("Invalid lower lip color")}const D=$/2;function Ae(){const e=fe(73459),t=new Float32Array(T*$);function i(n,o,a,l,b,y,M){const p=e()*we,c=4+e()*6,u=(n?D-1:D)*T,r=n?-T:T;for(let f=Math.ceil(a);f<l;f++){const d=(f-a)/(l-a),m=h(0,.24,d)*h(1,.58,d),v=Math.sin(p+d*c),x=o+b*d+.85*v+.22*Math.sin(p+15*d),w=y*(.71+.29*m+.11*v),g=m*M*(1+.17*Math.cos(p+19*d)),B=u+r*f;for(let C=Math.max(0,Math.ceil(x-5*w));C<T&&C<=x+5*w;C++){const z=(C-x)/w;t[B+C]+=g*(.5*A(.5*z)-A(z))}}}for(const n of[!0,!1]){for(let o=12;o<T-12;o+=6+e()*8){const a=(o-T/2)/(T/2),l=e()*18,b=D*(.68+e()*.32),y=a*(n?39:-12)+(e()-.5)*7,M=(40+e()*111)*(n?1.12:1);if(i(n,o,l,b,y,2.1+e()*2.6,M),e()<.63){const p=.18+e()*.36,c=y*(1-p)+(e()<.5?-1:1)*(4+e()*10);i(n,o+p*y,l+(b-l)*p,b,c,1.4+e(),M*.34)}}for(let o=0;o<105;o++){const a=e()*.72*D;i(n,e()*T,a,Math.min(D,a+15+e()*49),(e()-.5)*15,1.2+e()*.9,9+e()*16)}}const s=new Uint8ClampedArray(t.length);for(let n=0,o=0;n<$;n++){const a=h(0,12,Math.min(n%D,D-1-n%D));for(let l=0;l<T;l++,o++)s[o]=128+t[o]*a*h(0,52,Math.min(l,T-1-l))}return new Uint8Array(s.buffer)}const ke=[2878,6130,3104,6126,3103,6128,3087,6103,3088,6158,3122,6161,3091,6107,3092,6116,3093,6123,3094,6120,3100,6115,3096,6110,3097,6146,3107,6143,3108],Re=[12104,21062,6163,21063,6155,21059,6151,21057,6094,21039,6096,21058,6099,21040,6089,21037,6085,21036,6087,21038,6093,21053,6137,21052,6139,21056,6133,21051,6135],ae=[7826,4032,7786,4033,8693,4030,7783,4029,9124,3988,7712,3987,7820,4053,8751,3914,7603,3913,7600,3912],re=[3953,7657,3952,7659,3954,9115,3936,7634,3935,8758,3933,7632,3929,7626,3899,7584,3900,8745,3895,7579];function O(e,t,i,s){let n=0;for(;n<t.length-2&&e[t[n+1]*3]*1e3<i;)n++;const o=t[n]*3,a=t[n+1]*3,l=he(0,Q(1,(i*.001-e[o])/(e[a]-e[o])));return Y(e[o+s],e[a+s],l)*1e3-(s===1?1600:0)}function xe(e,t){return[O(e,Re,t,1),O(e,ke,t,1)]}function Se(e,t,i){const s=V(ue*e*.877);return 23.6+5.08*s-1.41*e-1.48*ye(e,5)-t*(1.36+2.02*s)+i*(.46*A((e-.62)/.4)-.39*A((e-.13)/.27))}function Ie(e,t){return(2.37+1.06*t)*(.81+.22*V(ue*e))*(1-.746*h(.51,1.08,e))}function le(e,t,i,s,n){const o=de(e[t])*1e3,a=e[t+1]*1e3-1600,l=e[t+2]*1e3;if(a<-110||a>112||o>94||l<-35)return;let b=1,y=1,M=1;function p(c,u,r,f){b*=1+c*(u-1),y*=1+c*(r-1),M*=1+c*(f-1)}if(l>42){const c=F(o,a,43,-18,24,20),u=F(o,a,3,-31,17,13),r=F(o,a,32,7,21,11),f=F(o,a,32,.4,16,4),d=F(o,a,21,-73,37,25),m=.5+.5*V(o*.25+a*.31)*V(o*.43-a*.56);p(.73*c+.42*u,1.068,.787,.844),p(f,.884,.86,.96),p(r,.836,.755,.742),p(m*.042,1.07,.33,.46);const v=V(t*18.7254)*V(t*2.2813);p((.053+.047*c)*v,1.28,1.55,1.51);const x=h(-17,-57,a)*(1-h(57,78,o))*h(48,89,l),w=F(o,a,8,-53,24,6.4);p(Q(1,x*.73+d*.29+w*.56)*i,.733,.819,.891);const g=(o-11.8)/42.2,B=he(0,Q(1,g)),C=(a-Se(B,i,Math.sign(e[t])))/(Ie(B,i)+.63),z=A(C*.88)*h(-.06,.12,g)*(1-h(.79,1.045,g));if(z>1e-4&&n.set(t,z),p(z,.217,.178,.172),p(F(o,a,35,14,16,3.85)*(1-.37*i),.607,.49,.52),a>1&&a<18&&o>16&&o<50){const S=O(e,ae,o,1),q=O(e,ae,o,2),U=A((a-S)/1.07)*A((l-q)/1.86)*h(17,23,o)*(1-h(45,48,o));p(U*(1-.26*i),.059,.042,.056);const k=O(e,re,o,1),R=O(e,re,o,2),I=A((a-k)/.71)*A((l-R)/1.15)*h(22,32,o)*(1-h(44,46,o)),E=A((a-k-.69)/.52)*A((l-R+.81)/.92);p(I,.52,.373,.355),p(E,1.091,.812,.83),p(F(o,a,19.4,5.8,3,1.85),.96,.45,.49),p(F(o,a,20.3,5.24,2.9,.53),.8,.62,.58),p(F(o,a,19.7,5.91,1.42,.43),1.19,1.12,1.1)}a<-46&&a>-81&&o<29&&l>96&&p(F(o,a,25.7,-64.9,3.1,1.94),.48,.37,.32),a>-47&&a<-22&&o<23&&p(F(o,a,17.4,-36,3.46,7),.87,.74,.716),p(F(o,a,0,-80,13,4),.87,.802,.795),p(F(o,a,45,40,19,35),.972,.92,.91)}if(o>67&&l<43){const c=F(l,a,7,-17,23,33)*h(69,85,o);p(c,1.018,.685,.623)}s[t]=b,s[t+1]=y,s[t+2]=M}function Ye(e){const t=new Float32Array(e.length).fill(1),i=t.slice(),s=t.slice(),n=[],o=[],a=new Map,l=new Map;for(let r=0;r<e.length;r+=3)if(e[r+1]>1.486){le(e,r,0,t,a),le(e,r,1,i,l);const f=e[r]*1e3,d=e[r+1]*1e3-1610,m=e[r+2]*1e3-10;if(d>-102&&de(f)<85){const v=Math.atan2(f,m),x=Math.atan2(d,Math.hypot(f,m)),w=h(-.071,.053,x-oe(v,!1)),g=h(-.08,.074,x-oe(v,!0))*(.24+.76*h(0,62,m));(w>0||g>0)&&o.push([r,w,g])}(t[r]!==1||i[r]!==1)&&n.push(r)}const b=Array.from(new Set([...a.keys(),...l.keys()])),y=[.217,.178,.172];let M,p,c;function u(r,f,d=68){if(r===M&&f===p&&c===d)return!1;M=r,p=f,c=d;for(const m of n)for(let v=m;v<m+3;v++)s[v]=Y(t[v],i[v],r);for(const[m,v,x]of o){const w=1-.66*(f==="bun"?v:f==="crop"?x:0);for(let g=m;g<m+3;g++)s[g]=Y(t[g],i[g],r)*w}if(d!==68){const m=Math.min(1.135,Math.max(0,d/68));for(const v of b)for(let x=0;x<3;x++){const w=(a.get(v)||0)*(y[x]-1),g=(l.get(v)||0)*(y[x]-1);s[v+x]=Y(t[v+x]*(1+m*w)/(1+w),i[v+x]*(1+m*g)/(1+g),r)}}return!0}return u(.5),{tint:s,update:u}}function Ke(e){const t=e.anchor,i=new Float32Array(t.length);for(let s=0;s<i.length;s+=3){if(i[s]=-24,e.engine!=="epic"||s>=24049*3)continue;const n=Math.abs(t[s]*1e3),o=t[s+1]*1e3-1600,a=t[s+2]*1e3;if(n>=36||o>-42||o<-88||a<88)continue;const[l,b]=xe(t,n),y=-63.55-.04*n-.52*h(14,25,n)+.24*A((n-6)/4),M=o-y,p=M>0?l-y:y-b;i[s]=Math.min(l-o,o-b,25.5-n),i[s+1]=Math.max(-2,Math.min(2,M/Math.max(1.3,p))),i[s+2]=h(113-.023*n*n,123-.023*n*n,a)}return new be(i,3)}function ce(e,t,i){const s=new Me(e,T,$,t);return s.name=i,s.magFilter=me,s.minFilter=ve,s.generateMipmaps=!0,s.anisotropy=4,s.needsUpdate=!0,s}let pe;function Ze(){pe??=Ae();const e=ce(pe,Le,"Vermilion · Humanoit relief"),t={value:e};let i;function s(n){if(i===n)return;let o=e;if(n!=null){const{bytes:a,source:l}=ge(n);o=ce(a,Fe,"Vermilion · "+l)}t.value!==e&&t.value.dispose(),t.value=o,i=n}return{uniform:t,update:s,dispose(){s(void 0),e.dispose()}}}const Ee=`
uniform vec4 lipFinish;
uniform vec2 lipResponse; // light spread near contact and fold definition
uniform vec3 lowerLipTint;
uniform vec3 lipControls; // lower blend, custom chart present, chart strength
uniform sampler2D lipSurface;
varying vec3 vLipBand;
float lipBorder(vec3 p){
  float x=abs(p.x)*1000.;
  float side=smoothstep(10.,25.,x);
  float lower=1.-smoothstep(-.4,.35,vLipBand.y);
  // Edge width is an art control, not an anatomical constant. The centre
  // of the bow can stay legible while the outer third dissolves into skin.
  float width=.94-.33*lipResponse.y+lipFinish.z*(6.15-2.55*lower+1.12*side);
  // At high softness let the bow diffuse further without washing out the lower rim.
  width+=smoothstep(.78,1.,lipFinish.z)*mix(1.55,-.32,lower)*(1.-.5*side);
  float limit=lipFinish.w*side*(1.24+1.45*lower);
  float d=vLipBand.x-limit+lipFinish.z*(.26+.87*lower)*(1.-side);
  return smoothstep(-.82*width,1.16*width,d)*(1.-lipFinish.w*smoothstep(17.,26.,x)*.87);
}
// Filter in the neutral frame. An RGBA8 chart uses signed height, pigment
// and roughness centred on byte 128. Alpha is linear wetness, not coverage.
vec4 sampleLipChart(vec3 p){
  vec2 uv=vec2(.5+p.x/.0508,.5-.5*vLipBand.y);
  vec2 du=dFdx(uv),dv=dFdy(uv);
  if(vLipBand.x<0.||vLipBand.z<=0.)return vec4(0.);
  vec4 field=textureGrad(lipSurface,uv,du,dv)-vec4(vec3(128./255.),0.);
  float core=smoothstep(.025,.19,abs(vLipBand.y))*smoothstep(.0,2.7,vLipBand.x);
  if(lipControls.y<.5)
    return vec4(field.r*core*vLipBand.z*lipFinish.y*(1.-smoothstep(.014,.025,abs(p.x))),0.,0.,0.);
  // Only the height contribution follows the relief slider. No donor
  // sample is mixed in as the artist fades the captured surface.
  field*=lipControls.z*vLipBand.z*(1.-smoothstep(.020,.0254,abs(p.x)));
  field.r*=core*lipFinish.y;
  field.gba*=smoothstep(.0,1.5,vLipBand.x)*smoothstep(.015,.11,abs(vLipBand.y));
  return field;
}
// The screen direction perpendicular to the gradient of the lip band
// follows a row of grooves. Compare its 3D length on the template and
// on the deformed surface, independent of perspective and head rotation.
float lipSlopeGain(vec3 p,vec3 dx,vec3 dy){
  if(lipControls.y<.5)return 1.;
  vec2 along=vec2(dFdy(vLipBand.y),-dFdx(vLipBand.y));
  vec3 rest=dFdx(p)*along.x+dFdy(p)*along.y;
  vec3 posed=dx*along.x+dy*along.y;
  float stretch=sqrt((dot(posed,posed)+1.e-20)/(dot(rest,rest)+1.e-20));
  float weight=smoothstep(.0,2.7,vLipBand.x)*vLipBand.z*lipControls.z*lipFinish.y;
  return 1.+weight*clamp(1.35*(1.-stretch),-.56,.45);
}
float lipCoating(vec3 p){
  float rim=smoothstep(.09,1.15,abs(vLipBand.y));
  return lipBorder(p)*cosmetics.x*(1.-lipFinish.x*.85*rim);
}
vec3 colourLips(vec3 skin,vec3 p,vec4 detail,float separateAO,float pigment){
  float lip=lipBorder(p);
  float top=smoothstep(-.08,.2,vLipBand.y);
  float core=1.-smoothstep(.04,.84,abs(vLipBand.y));
  float tone=clamp(.61+.45*dot(skin,vec3(.59,.31,.1)),.48,1.1);
  // A thin, partially transmitting layer preserves the native colour
  // variation. Use a separate narrower region for the contact line.
  vec3 tissue=skin*mix(vec3(1.),mix(vec3(1.01,.52,.6),vec3(.94,.46,.54),top),lip);
  vec3 tint=mix(vermilionTint,lowerLipTint,(1.-top)*lipControls.x);
  vec3 dye=tint*tone*(1.+.22*(detail.g-.5)+.11*(detail.a-.5));
  dye*=mix(vec3(1.12,1.03,1.06),vec3(.91,.97,1.),top);
  // Finite-layer Kubelka–Munk composition. Artist RGB approximates
  // infinite-layer reflectance. Estimate channel optical depth from tint,
  // not a measured pigment concentration. At zero thickness R=0 and T=1.
  float coverage=lipCoating(p);
  vec3 Rinf=clamp(dye,.001,.985);
  vec3 attenuation=pow(vec3(1.-coverage),vec3(.48,.84,.71));
  vec3 denom=1.-Rinf*Rinf*attenuation*attenuation;
  vec3 reflectance=Rinf*(1.-attenuation*attenuation)/denom;
  vec3 transmittance=(1.-Rinf*Rinf)*attenuation/denom;
  vec3 result=reflectance+transmittance*transmittance*tissue/max(vec3(.001),1.-tissue*reflectance);
  result*=exp(-vec3(.38,1.18,.95)*lip*pigment);
  result*=1.+lip*vec3(.02,-.10,-.075)*core;
  // Tint the recessed, moist part of the fold. The actual opening and
  // its outline still come from the mesh, including for open-mouth poses.
  float recess=1.-smoothstep(.04,.38,abs(vLipBand.y));
  result*=1.-vec3(.48,.62,.57)*lip*recess*(1.-.29*vLipBand.z)*(1.-separateAO*vLipBand.z);
  return result;
}
`,De={Skin:[["skinTexture","Texture",65],["skinRoughness","Roughness",52],["skinFlush","Flush",32],["skinFreckles","Freckles",8]],Eyes:[["eyeColor","Iris color","#845229"],["eyeIris","Iris size",50],["eyePupil","Pupil size",40],["eyeRing","Limbal ring",55],["eyeVeins","Veins",40],["eyeVesselReach","Vessel reach",65],["eyeIrisDepth","Iris depth",55],["eyeWetness","Wetness",62]],Brows:[["browColor","Brow color","#392322"],["browDensity","Density",68],["browLength","Brow length",0],["browSoftness","Brow softness",0]],Lips:[["lipColor","Lip color","#af565f"],["lipLowerColor","Lower lip color","#af565f"],["lipLowerMix","Lower lip mix",0],["lipTint","Tint",15],["lipGloss","Gloss",28],["lipGradient","Gradient tint",0],["lipFeather","Edge softness",60],["lipScattering","Light at the seam",0],["lipDefinition","Fold definition",0],["lipCorners","Corner fade",55],["lipFine","Lip relief",30],["lipMapStrength","Captured surface",100],["lipBounce","Lift baked lip shadows",0]],Nails:[["nailColor","Nail color","#edc5b7"],["nailTint","Polish",18]]},Ge=Object.entries(De).flatMap(([e,t])=>t.map(([i,s,n])=>({id:i,label:s,group:e,type:typeof n=="number"?"range":"color",min:0,max:100,step:1,default:n}))),W=Object.fromEntries(Ge.map(e=>[e.id,e.default])),L=(e,t)=>G((Number.isFinite(e[t])?e[t]:W[t])*.01);function Qe(e){const t=e.anchor,i=new Float32Array(t.length/3*4);if(e.engine!=="epic")return i;const s=e.nailMask;if(s)for(let n=0;n<s.length;n++)i[n*4+3]=s[n];for(let n=0;n<Math.min(24049,t.length/3);n++){const o=Math.abs(t[3*n])*1e3,a=t[3*n+1]*1e3-1600,l=t[3*n+2]*1e3;if(a<-116||a>125)continue;let b=0,y=0,M=0;if(l>45){if(a<-45&&a>-84&&o<29&&l>90){const[r,f]=xe(t,o),d=Math.min(r-a,a-f),m=h(26.8,23.8,o);b=h(-1.12,.78,d)*m;const v=-63.39-.037*o+.22*Math.sin(.26*o),x=A((a-v)/1.65),w=h(124.1-.019*o*o,119-.021*o*o,l);y=b*Math.max(w,x)}const p=F(o,a,7.8,-34.2,6.2,3.65)*h(134,128,l)*h(1.9,4.1,o),c=Math.max(p,F(o,a,10.48,-37.33,4.75,3.15)*h(123.4,120,l)),u=F(o,a,19,5.7,2.85,2.45);y=Math.max(y,G(c*1.68)),M=.84*F(o,a,47,-18,24,19)+.61*F(o,a,5,-29,16,14)+.56*u}o>65&&l<51&&(M+=h(65,84,o)*F(l,a,8,-17,25,34)),i[n*4]=b,i[n*4+1]=y,i[n*4+2]=G(M)}return i}let Ue;const N=_;function Ve(){const e=N,t=fe(79193),i=new Uint8Array(e*e*4),s=new Float32Array(i.length);function n(o,a,l,b,y,M){for(let p=0;p<a;p++){const c=t()*e,u=t()*e,r=l+t()*(b-l),f=y*(.48+.52*t())*(M&&t()>.5?-1:1),d=Math.PI*t(),m=Math.cos(d),v=Math.sin(d),x=.87+.94*t(),w=Math.ceil(r*1.2);for(let g=Math.floor(u)-w;g<=u+w;g++)for(let B=Math.floor(c)-w;B<=c+w;B++){const C=((B-c)*m+(g-u)*v)/r,z=(-(B-c)*v+(g-u)*m)*x/r,S=C*C+z*z;if(S>=1)continue;const q=4*((g+e)%e*e+(B+e)%e)+o,U=o===2?1-h(.06,1,S):(1-S)*(1-S);s[q]+=U*f}}}n(0,13800,1.05,2.38,-.47,!1),n(0,3800,1.4,3.2,.17,!1),n(1,164,14,51,.27,!0),n(1,1800,2.8,14,.18,!0),n(2,142,2.4,7.8,.91,!1),n(2,294,1,3.4,.38,!1);for(let o=0;o<i.length;o+=4)i[o]=Math.round(G(.544+s[o]+.17*(t()-.5))*255),i[o+1]=Math.round(G(.5+s[o+1])*255),i[o+2]=Math.round(G(s[o+2])*255),i[o+3]=Math.round(t()*255);return i}function _e(){const e=new Uint8Array(N*N*12);e.set(Ue??=Ve());const t=new Be(e,N,N,3);t.name="Dermal relief and pigment",t.wrapS=t.wrapT=Ce,t.generateMipmaps=!0,t.magFilter=me,t.minFilter=ve,t.anisotropy=4,t.needsUpdate=!0;const i={eyeClosure:{value:new ie},dermis:{value:t},skinFinish:{value:new se},cosmetics:{value:new ne},enamelTint:{value:new Z},vermilionTint:{value:new Z},lipFinish:{value:new se},lipBounce:{value:0},lipShelfShade:{value:0},lipResponse:{value:new ie},lowerLipTint:{value:new Z},lipControls:{value:new ne}};function s(n){i.skinFinish.value.set(L(n,"skinTexture"),L(n,"skinRoughness"),L(n,"skinFlush"),L(n,"skinFreckles")),i.cosmetics.value.set(L(n,"lipTint"),L(n,"lipGloss"),L(n,"nailTint")),i.enamelTint.value.set(n.nailColor??W.nailColor),i.vermilionTint.value.set(n.lipColor??W.lipColor),i.lowerLipTint.value.set(n.lipLowerColor??W.lipLowerColor),i.lipResponse.value.set(L(n,"lipScattering"),L(n,"lipDefinition")),i.lipControls.value.set(L(n,"lipLowerMix"),n.lipMap!=null?1:0,L(n,"lipMapStrength")),i.lipBounce.value=L(n,"lipBounce"),i.lipShelfShade.value=n.lipMap?G((n.lowerLipShade||0)*.01):0,i.lipFinish.value.set(L(n,"lipGradient"),L(n,"lipFine"),L(n,"lipFeather"),L(n,"lipCorners"))}return s(W),{uniforms:i,update:s,dispose:()=>t.dispose()}}const Je=`
uniform highp sampler2DArray dermis;
uniform vec4 skinFinish;
uniform vec3 cosmetics,enamelTint,vermilionTint;
${Ee}
varying vec4 vFeatures;
vec4 complexionSample(vec3 p) {
  vec3 gradient=abs(cross(dFdx(p),dFdy(p)));
  gradient/=max(1.e-12,max(max(gradient.x,gradient.y),gradient.z));
  vec3 w=gradient*gradient;
  w*=w;
  w/=max(.00001,w.x+w.y+w.z);
  vec3 st=p*20.8;
  return texture(dermis,vec3(st.zy+.13,0.))*w.x + texture(dermis,vec3(st.xz-.61,0.))*w.y + texture(dermis,vec3(st.xy,0.))*w.z;
}
${ze}
// The lip seal and nostrils share vFeatures.y. Keep contact color at the
// lips only. The nasal mask locates tissue, not the depth of its shadow.
float nasalRegion(vec3 p,float visibility){
  float nose=smoothstep(1.554,1.560,p.y)*(1.-smoothstep(1.570,1.580,p.y))
    *(1.-smoothstep(.015,.025,abs(p.x)))*smoothstep(.100,.108,p.z);
  return nose*max(1.-smoothstep(.55,.95,visibility),smoothstep(.05,.97,vFeatures.y));
}
vec3 complexionColor(vec3 color,vec3 p,vec4 detail,float separateAO,float lipPigment){
  float nail=smoothstep(.13,.83,vFeatures.w);
  color*=1.+skinFinish.x*((detail.r-.5)*.088+(detail.a-.5)*.04);
  color*=lidColour(p,detail);
  color=colourLips(color,p,detail,separateAO,lipPigment);
  color=mix(color,color*vec3(1.025,.953,.945)+vec3(.015,.007,.006),nail);
  color=mix(color,enamelTint,nail*cosmetics.z);
  float seal=(1.-smoothstep(1.554,1.560,p.y))*vFeatures.y;
  color*=1.-.365*seal*(1.-separateAO);
  return color;
}
float complexionRoughness(vec3 p,vec4 detail){
  float central=(1.-smoothstep(.012,.038,abs(p.x)))*smoothstep(.083,.111,p.z)*smoothstep(1.545,1.585,p.y);
  float rough=.344+.389*skinFinish.y-.039*central+.032*vFeatures.z;
  rough+=skinFinish.x*(.087*(detail.g-.5)+.13*(.52-detail.r));
  float wet=1.-smoothstep(.07,.86,abs(vLipBand.y));
  float polish=.51-.236*cosmetics.y-.032*wet+.036*smoothstep(.0,.32,vLipBand.y);
  rough=mix(rough,polish,lipBorder(p)*(.68+.32*wet));
  rough=mix(rough,.431-.196*cosmetics.z,smoothstep(.12,.78,vFeatures.w));
  vec3 duct=(vec3(abs(p.x),p.y,p.z)-vec3(.0196,1.6057,.1045))*vec3(317.,559.,455.);
  rough=mix(rough,.235,exp(-dot(duct,duct)));
  rough=mix(rough,.318,wetMargin(p));
  return mix(rough,.86,vFeatures.y);
}`;export{Ge as a,Ke as b,_e as c,W as d,Je as e,Qe as f,Se as g,Ie as h,ae as i,re as j,Ne as k,Ze as l,_ as m,$ as n,T as o,Ye as p,$e as q,ge as r,qe as s,We as u,He as v};
