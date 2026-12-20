import{U as le}from"./three.module-CSaGtfEI.js";import{N as u,g as Z}from"./curves-BJzPNtYS.js";import{r as ce,b as fe,a as he}from"./root-pigment-DF_JNehc.js";import{g as de,e as me}from"./guide-width-Bc3gnm4b.js";import{s as J}from"./scalp-field-DC3GtI1o.js";import{Y as X,a5 as pe,a4 as ve,l as ge,C as ue,V as ye,cg as xe,a8 as be,a7 as ae,a6 as ne,a9 as we,_ as Me,Z as Fe,aa as Se,c as Le,u as ke,al as ze}from"./three.core-D8pcPryA.js";function Ie({data:e,w:c,h:x,l:U,ox:F,oy:m,oz:h,scale:z}){const f=new Uint8Array(e.length*4),p=c*x;function i(r,t,n){if(r<=0||t<=0||n<=0||r>=c-1||t>=x-1||n>=U-1)return 0;const o=(r|0)+c*(t|0)+p*(n|0),a=r-(r|0),s=t-(t|0),v=n-(n|0),y=(1-s)*(e[o]*(1-a)+e[o+1]*a)+s*(e[o+c]*(1-a)+e[o+c+1]*a),w=(1-s)*(e[o+p]*(1-a)+e[o+p+1]*a)+s*(e[o+p+c]*(1-a)+e[o+p+c+1]*a);return y*(1-v)+w*v}for(let r=0,t=0;r<U;r++)for(let n=0;n<x;n++)for(let o=0;o<c;o++,t++){const a=t*4;if(f[a]=Math.min(255,128*e[t]+.5),f[a+2]=f[a+3]=128,!o||!n||!r||o+1===c||n+1===x||r+1===U||!e[t]&&!e[t-1]&&!e[t+1]&&!e[t-c]&&!e[t+c]&&!e[t-p]&&!e[t+p])continue;const s=F+o/z,v=h+r/z-.01,y=Math.max(0,m+n/z-1.61),w=y+.55*Math.sqrt(s*s+y*y+v*v)+1e-7,A=1/Math.sqrt(s*s+w*w+v*v),b=s*A,S=w*A,L=v*A,M=.56*i(o+.32*b,n+.32*S,r+.32*L)+i(o+1.12*b,n+1.12*S,r+1.12*L)+1.38*i(o+2.35*b,n+2.35*S,r+2.35*L)+1.84*i(o+3.9*b,n+3.9*S,r+3.9*L)+2.25*i(o+6*b,n+6*S,r+6*L);f[a+1]=Math.round(255*M/(1+M));const q=e[t-1]-e[t+1],g=e[t-p]-e[t+p];f[a+2]=Math.max(0,Math.min(255,128.5+330*q)),f[a+3]=Math.max(0,Math.min(255,128.5+330*g))}return f}const G=12,K=G,Ae=3,C=16,Q=2*C+1;function qe(){const e=new Float32Array((C+1)*Q*(K+1)),c=new Uint16Array(e.length),x=G+1,U=new Float64Array(x*x),F=new Float64Array(x),m=new Uint16Array(x);for(let h=0;h<=C;h++)for(let z=-C;z<=C;z++){const f=h/C,p=1-f,i=(h*Q+z+C)*(K+1),r=t=>f*f+2*f*p*(z/C)*t+p*p*t*t;for(let t=0;t<G;t++)for(let n=t+1;n<=G;n++){const o=(n-t)/G,a=(n+t)/G-1,s=Math.max(r(a),.5625*r(a-o/6),.5625*r(a+o/6));U[t*x+n]=s*o**4}F.fill(1/0),F[0]=0;for(let t=1;t<=K;t++){for(let n=G;n>=t;n--){let o=1/0,a=0;for(let s=t-1;s<n;s++){const v=Math.max(F[s],U[s*x+n]);v<o&&(o=v,a=m[s]|1<<s)}F[n]=o,m[n]=a}e[i+t]=F[G],c[i+t]=m[G]}}return{errors:e,masks:c}}let De;function Ue(e,c){const{errors:x,masks:U}=De??=qe(),F=e.length/3,m=new Uint16Array(F),h=new Uint32Array(K+1),z=F/u*(u-1)*Ae;let f=0,p=0;for(let i=0;i<F;i+=u){let r,t,n;for(let o=i;o<i+u-1;o++){const a=3*o,s=a+3,v=o===i+u-2?s:s+3,y=e[s]-e[a],w=e[s+1]-e[a+1],A=e[s+2]-e[a+2],b=Math.sqrt(y*y+w*w+A*A);if(o===i){const V=1/(b||1);r=y*V,t=w*V,n=A*V}let S=e[v]-e[a],L=e[v+1]-e[a+1],M=e[v+2]-e[a+2];const q=1/(Math.sqrt(S*S+L*L+M*M)||1);S*=q,L*=q,M*=q;const g=(r-S)*b*.125,D=(t-L)*b*.125,T=(n-M)*b*.125,I=(2*y-(S+r)*b)*.375,$=(2*w-(L+t)*b)*.375,_=(2*A-(M+n)*b)*.375,W=.5*(e[a+1]+e[s+1]),E=Math.max(0,Math.min(1,(W-1.6)/.06)),N=E*Math.max(0,Math.min(1,(W-c+.04)/.02)),O=Math.min(18e-5-1e-4*E-6e-5*N,Math.max(1e-5,b*.02)),l=O*(b/(.018-.01*N))**2,d=Math.sqrt(g*g+D*D+T*T+l*l),k=Math.sqrt(I*I+$*$+_*_),P=d+k,R=Math.floor(C*d/(P||1)+.5),H=Math.floor(C*(g*I+D*$+T*_)/(d*k||1)+.5),B=(R*Q+H+C)*(K+1);let j=1;for(;j<K&&P*P*x[B+j]>O*O;)j++;m[o]=B+j,h[j]++,f+=j,p=Math.max(p,d+k/3),r=S,t=L,n=M}}for(let i=K;f>z;i--){const r=Math.min(f-z,h[i]);let t=0;for(let n=0;n<F;n++)m[n]%(K+1)===i&&(t+=r,t>=h[i]&&(m[n]--,t-=h[i]));h[i-1]+=r,f-=r}for(let i=0;i<F;i++)m[i]=U[m[i]];return{choices:m,total:f,unit:(p||1)/511}}function Te({out:e,ids:c,inner:x},{choices:U,total:F,unit:m}){const h=new Uint32Array(F),z=new Int32Array(F);let f=0;for(let p=0;p<c.length;p++)for(let i=0;i<u-1;i++){const r=p*u+i,t=r*3,n=t+3,o=i===0?t:t-3,a=i===u-2?n:n+3,s=e[n]-e[t],v=e[n+1]-e[t+1],y=e[n+2]-e[t+2],w=Math.sqrt(s*s+v*v+y*y),A=e[n]-e[o],b=e[n+1]-e[o+1],S=e[n+2]-e[o+2],L=e[a]-e[t],M=e[a+1]-e[t+1],q=e[a+2]-e[t+2],g=w/(Math.sqrt(A*A+b*b+S*S)||1),D=w/(Math.sqrt(L*L+M*M+q*q)||1),T=g*A-s,I=g*b-v,$=g*S-y,_=s-D*L,W=v-D*M,E=y-D*q;let N=U[r]&-2|1<<G,O=0;for(;N;){const l=31-Math.clz32(N&-N);h[f]=r<<10|O<<6|l-O;const d=O/G,k=l/G,P=.5*(k*(1-k)**2+d*(1-d)**2)/m,R=.5*(k*k*(1-k)+d*d*(1-d))/m,H=Math.floor(P*T+R*_+.5),B=Math.floor(P*I+R*W+.5),j=Math.floor(P*$+R*E+.5);z[f++]=H<<22|(B&1023)<<12|(j&1023)<<2|(x?.[p]?0:1),O=l,N&=N-1}}return{codes:h,bends:z}}function oe(e){const c=Math.ceil(e/1024);return new X(new Uint32Array(c*1024),1024,c,pe,ve)}function je(e,c,x,U,F){const{out:m,ids:h,inner:z,times:f}=c,p=Ue(m,e.boundingBox.max.y),{choices:i,total:r,unit:t}=p;let n,o,a,s,v,y,w,A;function b(S,L,M,q,g){v||(v=new Uint16Array(r),y=new Uint32Array(16384),w=new Float32Array(h.length*u),A=new Float32Array(x));const D=L.x*2e3,T=L.y*2e3,I=L.z*2e3,$=4096.5-D*J[0]-T*J[1]-I*J[2];for(let l=0,d=0;l<A.length;l++,d+=4)A[l]=D*M[d]+T*M[d+1]+I*M[d+2];for(let l=0,d=0,k=0;l<h.length;l++){const P=h[l]*u;for(let R=0;R<u;R++,d++,k+=3){const H=f?f[d]:R,B=H|0,j=A[P+B],V=H===B?j:j+(A[P+B+1]-j)*(H-B);w[d]=$+D*m[k]+T*m[k+1]+I*m[k+2]+V}}if(q)for(let l=0;l<w.length;l++){const d=g?g[l]-1:l;if(d<0)continue;const k=4*d;w[l]+=.001*(D*(q[k]-128)+T*(q[k+1]-128)+I*(q[k+2]-128))}y.fill(0);let _=r;if(S){s??=new Uint32Array(h.length*(u-1)),_=0;for(let l=0;l<h.length;l++){let d=l*u;const k=z?.[l]?0:1;for(let P=1;P<u;P++){const R=l*u+P;if(F(m,R*3,P))continue;const H=(w[d]+w[R])*.5,B=Math.max(0,Math.min(8191,H))<<1|k;v[_]=B,y[B]++,s[_++]=d<<10|(R-d)*G,d=R}}a??=oe(_)}else{o??=oe(r);const{codes:l,bends:d}=n??=Te(c,p),k=D*t,P=T*t,R=I*t;for(let H=0;H<_;H++){const B=l[H],j=B>>10,V=d[H],ee=w[j],re=(B>>5&30)+(B&63),ie=k*(V>>22)+P*(V<<10>>22)+R*(V<<20>>22),se=ee+(w[j+1]-ee)*re/(2*G)+ie,te=Math.max(0,Math.min(8191,se))<<1|V&1;v[H]=te,y[te]++}}let W=0;for(let l=0;l<y.length;l++){const d=y[l];y[l]=W,W+=d}const E=U.value=S?a:o,N=E.image.data,O=S?s:n.codes;for(let l=0;l<_;l++)N[y[v[l]]++]=O[l];e.instanceCount=_,E.needsUpdate=!0}return b.subdivisions={choices:i,spans:r},b.dispose=()=>{o?.dispose(),a?.dispose(),U.value=null},b}const Y=40,$e={...ce,strandDepth:65,strandChroma:0,tipFullness:0,rootFade:0};function Ne(){return{...xe.clone(le.lights),orderedSpans:{value:null},fiberPath:{value:null},fiberInfo:{value:null},fiberShape:{value:null},extinction:{value:null},gridOrigin:{value:new ye},gridScale:{value:1},rootLengths:{value:null},hasGuideWidths:{value:!1},rootFeather:{value:.014},shadowDepth:{value:1},rootDye:{value:new ue},chromaResponse:{value:new ge(0,1)},tipFullness:{value:0},rootFade:{value:0}}}function Ce(e,c,x){if(e.hasGuideWidths.value=!!c.guideWidths,!x&&!c.guideWidths){e.rootLengths.value?.dispose(),e.rootLengths.value=null;return}const U=e.rootLengths.value??=new X(new Float32Array(2*Z),Z,2,be,ae);let F=!1;const m=U.image.data;for(let h=0;h<Z;h++){const z=x?Math.fround(he(c,h)):0,f=Math.fround(de(c,h));(m[h]!==z||m[Z+h]!==f)&&(m[h]=z,m[Z+h]=f,F=!0)}F&&(U.needsUpdate=!0)}function We({out:e,ids:c,widths:x,times:U,shade:F,inner:m},h,z,f){const p=c.length,i=Math.ceil(p/Y),r=Y*i,t=new Float32Array(r*u*4),n=x||U?new Float32Array(r*u*2):null,o=new Float32Array(r*4);for(let g=0;g<p;g++){o[g*4]=c[g],o[g*4+1]=F[g],o[g*4+2]=h[c[g]];let D=0;for(let T=0;T<u;T++){const I=g*u+T,$=3*I,_=4*I,W=e[$],E=e[$+1],N=e[$+2];T&&(D+=Math.sqrt((W-e[$-3])**2+(E-e[$-2])**2+(N-e[$-1])**2)),t[_]=W,t[_+1]=E,t[_+2]=N,t[_+3]=D,n&&(n[2*I]=U?.[I]??T,n[2*I+1]=x?Math.max(.001,x[I]/255):1)}o[g*4+3]=(x?m?.[g]:c[g]>=z)?-D:D}function a(g,D,T=ne){const I=new X(g,D,i,T,ae);return I.needsUpdate=!0,I}f.fiberPath.value=a(t,Y*u),f.fiberInfo.value=a(o,Y),n&&(f.fiberShape.value=a(n,Y*u,ze));const s=me(e,{padding:2,minSize:32}),{w:v,h:y,l:w,ox:A,oy:b,oz:S,scale:L}=s,M=new we(Ie(s),v,y,w);M.format=ne,M.magFilter=Me,M.minFilter=Fe,M.generateMipmaps=!0,M.needsUpdate=!0,f.extinction.value=M,f.gridOrigin.value.set(A,b,S),f.gridScale.value=L;const q=new Se;return q.setIndex([0,1,2,1,3,2]),q.boundingBox=new Le().setFromArray(e),q.boundingSphere=q.boundingBox.getBoundingSphere(new ke),q}function Ee(e){for(const c of["fiberPath","fiberInfo","fiberShape","extinction","rootLengths"])e[c].value?.dispose(),e[c].value=null}const Oe=`
#ifdef FINE_STRANDS
${fe}
uniform highp sampler3D extinction;
uniform highp usampler2D orderedSpans,spanIndices;
uniform sampler2D fiberPath,fiberInfo;
#ifdef FIBER_SHAPE
uniform sampler2D fiberShape;
#endif
uniform float gridScale,shadowDepth;
uniform float rootFeather,tipFullness,rootFade;
uniform vec2 chromaResponse;
uniform vec3 gridOrigin,rootDye;
vec4 strand;
float guideStep;
uint curveWord;
bool spatialSpan;
float accentWeight;
vec3 correction(int id){
  if(offsetMode==2)id=int(texelFetch(slotMap,ivec2(id%1024,id/1024),0).r)-1;
  if(id<0)return vec3(0.);
  return (floor(texelFetch(offsets,ivec2(id%1024,id/1024),0).xyz*255.+.5)-128.)*.001;
}

// Hermite interpolation with unit tangents rescaled to each chord. A very
// short last segment after trimming cannot inherit a long neighbor's slope.
void sampleFiber(out vec3 p,out vec3 axis,out float station,out float arc,out float fade){
  // Full-detail R32UI reads zero in G. The viewport can supply a fitted
  // bend in that channel without changing the source paths or guide IDs.
  int address=gl_InstanceID;
  if(textureSize(spanIndices,0).x>1)
    address=int(texelFetch(spanIndices,ivec2(address%1024,address/1024),0).r);
  uvec2 encoded=texelFetch(orderedSpans,ivec2(address%1024,address/1024),0).rg;
  int packedSpan=int(encoded.r&0x3fffffffu);
  spatialSpan=(encoded.r&0x40000000u)!=0u;
  curveWord=encoded.g;
  int first=packedSpan>>10,fiber=first/${u};
  int q=(first%${u})*${G}+((packedSpan>>6)&15)+(gl_VertexID/2)*(packedSpan&63);
  int j=min(q/${G},${u-2});
  float t=float(q-j*${G})/float(${G});
  station=float(j)+t;
  ivec2 id=ivec2(fiber%${Y},fiber/${Y});
  vec4 info=texelFetch(fiberInfo,id,0);
  ivec2 at=ivec2(id.x*${u}+j,id.y);
  vec4 a=texelFetch(fiberPath,at,0),b=texelFetch(fiberPath,at+ivec2(1,0),0);
  vec3 prev=texelFetch(fiberPath,at-ivec2(min(1,j),0),0).xyz;
  vec3 next=texelFetch(fiberPath,at+ivec2(min(2,${u-1}-j),0),0).xyz;
  vec3 l=normalize(b.xyz-prev+vec3(1.e-9)),r=normalize(next-a.xyz+vec3(1.e-9));
  vec3 d=b.xyz-a.xyz;
  float lengthAB=b.w-a.w;
  vec3 m=l*lengthAB-d,n=d-r*lengthAB;
  vec3 offset=mix(m,n,t);
  p=mix(a.xyz,b.xyz,t)+t*(1.-t)*offset;
  axis=d+(1.-2.*t)*offset+t*(1.-t)*(n-m);
  arc=mix(a.w,b.w,t);
  #ifdef FIBER_SHAPE
  vec2 shapeA=texelFetch(fiberShape,at,0).xy,shapeB=texelFetch(fiberShape,at+ivec2(1,0),0).xy;
  vec2 shape=mix(shapeA,shapeB,t);
  guideStep=shapeB.x-shapeA.x;
  #else
  vec2 shape=vec2(station,1.);
  guideStep=1.;
  #endif
  // Stagger the last full-width point by lock, then by individual hair.
  // Use distance along the rest curve so trimming or uneven sampling
  // cannot give all the tips a matching horizontal fade.
  float total=max(.00001,abs(info.w)),remaining=total-arc;
  float group=fract(info.x*.381966+.43);
  float seed=fract(info.y*57.31);
  float soft=.12+.325*sqrt(group)+.07*(seed-.5);
  float full=.055+.34*group*group+.068*(seed-.5);
  float taper=total*mix(soft,full,tipFullness);
  float radius=info.w<0.?(useTaper?1.52:.15):1.;
  radius*=mix(.74,1.26,fract(17.59*info.y));
  radius*=.05+.95*smoothstep(0.,taper,remaining);
  fade=smoothstep(0.,min(.021,.082*total),remaining);
  // Keep short hairs intact and soften the line where many follicles
  // emerge at the same height. This affects coverage only, never pigment.
  if(rootFade>0.){
    float entry=min(.22*total,rootFade*(.83+.34*fract(info.y*13.17)));
    fade*=mix(.03,1.,smoothstep(0.,entry,arc));
  }
  strand=vec4(info.x,shape.x,(gl_VertexID%2==0?-1.:1.)*shape.y*radius,info.y);
  accentWeight=info.z;
  if(offsetMode==1||offsetMode==2){
    int base=fiber*${u}+j;
    vec3 offA=correction(base),offB=correction(base+1);
    p+=mix(offA,offB,t);
    axis+=offB-offA;
  }
}

float density(vec3 q){
  return textureLod(extinction,q,0.).r*2.;
}
float transmittance(vec3 q,vec3 d){
  float depth=.56*density(q+.32*d)+density(q+1.12*d)
    +1.38*density(q+2.35*d)+1.84*density(q+3.9*d)+2.25*density(q+6.*d);
  return exp(-1.9*depth*shadowDepth);
}
// The key and hemisphere use the same scene lights as the character.
// Library portraits have only one directional light. A studio shot also
// has fill and two rim lights, in view space, with exposure already applied.
#if NUM_DIR_LIGHTS > 0
struct DirectionalLight { vec3 direction; vec3 color; };
uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
#endif
#if NUM_HEMI_LIGHTS > 0
struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };
uniform HemisphereLight hemisphereLights[NUM_HEMI_LIGHTS];
#endif
uniform vec3 ambientLightColor;

// The fill and rim lobes are wider and use the baked visibility. Only the
// key integrates a fresh beam through the volume when the light rotates.
vec3 secondary(vec3 light,vec3 T,vec3 n,vec3 v,vec3 color,float gloss,float access){
  float ll=dot(T,light),lv=dot(T,v);
  float cl=sqrt(max(0.,1.-ll*ll)),cv=sqrt(max(0.,1.-lv*lv));
  float phi=clamp((dot(light,v)-ll*lv)/max(.06,cl*cv),-1.,1.);
  float h=(ll+lv)*inversesqrt(max(.08,2.*(1.+ll*lv+cl*cv)));
  float change=.5-.5*phi;
  vec2 f=vec2(h)+vec2(.075,-.06);
  vec2 peak=exp2(-vec2(18.,34.)*f*f);
  float wrap=clamp(.46+.56*dot(n,light),0.,1.);
  vec3 body=color*(.12+.88*wrap);
  vec3 r=vec3(.18*peak.x*(1.-.44*change));
  vec3 tr=sqrt(color)*peak.y*(change*change);
  return access*cl*(body+gloss*r+tr*.75);
}
vec3 shadeFiber(vec3 rest,vec3 T,vec3 n,vec3 l,vec3 v,float t,float arc){
  vec3 cell=1./vec3(textureSize(extinction,0));
  vec3 uv=((rest-gridOrigin)*gridScale+.5)*cell;
  vec3 mainPower=vec3(0.);
  #if NUM_DIR_LIGHTS > 0
  l=directionalLights[0].direction;
  mainPower=directionalLights[0].color/2.38;
  #endif
  vec3 domePower=ambientLightColor;
  #if NUM_HEMI_LIGHTS > 0
  domePower+=hemisphereLights[0].skyColor/1.31;
  #endif
  vec3 key=normalize(transpose(mat3(modelViewMatrix))*l);
  float reach=transmittance(uv,cell*key);
  vec4 env=textureLod(extinction,uv,0.);
  float sky=exp(-1.9*shadowDepth*env.g/max(.002,1.-env.g));
  vec3 grad=vec3(env.b-128./255.,0.,env.a-128./255.);
  vec3 bent=normalize(n+mat3(modelViewMatrix)*grad*2.2+vec3(1.e-7));
  n=normalize(mix(n,bent,.56));
  float seed=clamp((strand.w-.72)/.56,0.,1.);
  float lengthAtRoot=texelFetch(rootLengths,ivec2(int(strand.x),0),0).r;
  float grow=hairGrowth(vec2(lengthAtRoot,rootFeather),arc,strand.x,seed);
  vec3 color=hairPigment(tint,accent,accentWeight,rootDye,grow);
  // Project light and eye into the fiber cross-section. Separate
  // reflection, transmission and internal reflection along the tangent.
  float tl=clamp(dot(T,l),-1.,1.),tv=clamp(dot(T,v),-1.,1.);
  float cl=sqrt(max(0.,1.-tl*tl)),cv=sqrt(max(0.,1.-tv*tv));
  float phi=clamp((dot(l,v)-tl*tv)/max(.065,cl*cv),-1.,1.);
  float front=.5+.5*phi,transmit=(1.-front)*(1.-front);
  float h=(tl+tv)*inversesqrt(max(.08,2.*(1.+tl*tv+cl*cv)));
  float spread=.102+.060*(1.-finish.y)+.027*seed;
  vec3 theta=(vec3(h)+vec3(.078,-.039,-.117)+.035*(seed-.5))/(spread*vec3(1.,.73,1.85));
  vec3 lobes=exp2(-.72135*theta*theta);
  float wrap=clamp(.49+.61*dot(n,l),.02,1.);
  float outer=clamp(dot(n,v),0.,1.);
  float root=1.-finish.z*.48*(1.-smoothstep(0.,.034,arc));
  vec3 pigment=color*root*strand.w*(1.+.16*finish.w*smoothstep(.42,1.,t));
  vec3 pale=sqrt(pigment);
  vec3 other=vec3(0.);
  #if NUM_DIR_LIGHTS > 1
  other+=.116*directionalLights[1].color*secondary(directionalLights[1].direction,T,n,v,pigment,finish.y,sky*sky);
  #endif
  #if NUM_DIR_LIGHTS > 2
  float rim=.034+.118*pow(1.-outer,1.4);
  other+=rim*.292*directionalLights[2].color*secondary(directionalLights[2].direction,T,n,v,pigment,finish.y,sky*sky);
  #endif
  #if NUM_DIR_LIGHTS > 3
  other+=rim*.318*directionalLights[3].color*secondary(directionalLights[3].direction,T,n,v,pigment,finish.y,sky*sky);
  #endif
  // Approximate multiply scattered light where adjacent fibers screen
  // some of the key. Let pale dye return more of the scattered energy.
  float broad=sqrt(reach)-reach;
  float soft=clamp(.49+.52*dot(n,l),0.,1.);
  vec3 environment=pigment*(.036+.176*sky*sky);
  vec3 body=pigment*(.98*wrap*cl*reach);
  vec3 bounce=pigment*pale*broad*(.26+.61*soft);
  vec3 reflectance=vec3(.235*lobes.x)*(.28+.72*front);
  vec3 through=pale*transmit*lobes.y*1.16;
  vec3 internal=pigment*(.26+.74*front)*lobes.z*.51;
  vec3 gloss=cl*reach*(through+finish.y*(internal+reflectance));
  float source=dot(T,normalize(v+vec3(.3,.53,.31)));
  vec3 fill=vec3(.13,.134,.143)*finish.y*sky*exp2(-15.*source*source)*(.21+.79*outer);
  vec3 rgb=mainPower*(body+bounce+gloss)+domePower*(environment+fill)+other;
  // Optional dye response. Under the same lighting, dark sections absorb
  // more color and highlights approach neutral. Grade before exposure so
  // changing camera brightness alone cannot shift the dye. Limit the gain
  // by the least channel to keep saturated dyes in gamut at constant luma.
  if(chromaResponse.x<=0.)return rgb;
  float y=dot(rgb,vec3(.2126,.7152,.0722)),value=y*chromaResponse.y;
  float gain=1.+chromaResponse.x*(1.1*(1.-smoothstep(.015,.215,value))-.68*smoothstep(.245,.65,value));
  float minimum=min(rgb.r,min(rgb.g,rgb.b));
  gain=min(gain,y/max(.000001,y-minimum));
  return max(vec3(0.),vec3(y)+(rgb-vec3(y))*gain);
}
#endif
`;export{Ne as a,Oe as b,We as c,$e as d,G as f,Ee as r,je as s,Ce as u};
