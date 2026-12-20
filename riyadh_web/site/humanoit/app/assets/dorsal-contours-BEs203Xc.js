const H=[[[168,43,7],[.3,-.67,.68],[-.1,.69,.72],15,32,2.18],[[171,46,28],[.3,-.67,.68],[-.1,.69,.72],7,15,-2.45],[[172,47,37],[.35,-.61,.71],[-.18,.7,.69],5,10,.5],[[182,25,38],[.35,-.42,.83],[-.33,.78,.54],8.5,19,2.38],[[179,36,49],[.35,-.42,.83],[-.33,.78,.54],8,17,-2.5],[[189,24,58],[.42,-.28,.86],[-.54,.69,.49],7,12,3.24],[[200,19,90],[.4,-.26,.88],[-.54,.71,.45],8,19,1.7],[[158,88,28],[.1,-.91,.41],[-.43,.34,.84],8.5,19,-1.6],[[158,77,37],[.02,-.58,.81],[-.47,.71,.52],7.5,17,1.25]],F=1/225,R=H.map(([e,o,n,t,r,i])=>{const a=(l,c)=>o[l]*o[c]*(1/(r*r)-F)+n[l]*n[c]*(1/(t*t)-F)+(l===c?F:0),s=[a(0,0),a(1,1),a(2,2)],u=[a(0,1),a(1,2),a(2,0)],f=i<0?.4:.12;return{center:e,diagonal:s,cross:u,height:i,fraction:f}}),M=e=>Number.isFinite(e)?Math.min(1,Math.max(0,e*.01)):0;function G(e){return 1.2*M(e?.lateralChannel)*(1-.62*M(e?.cushion))}function E(e,o,n,t){if(!t||e<90||o>165||n>165)return 0;let r=0;for(const{center:i,diagonal:a,cross:s,height:u,fraction:f}of R){const l=e-i[0],c=o-i[1],v=n-i[2],h=l*l*a[0]+c*c*a[1]+v*v*a[2]+2*(l*c*s[0]+c*v*s[1]+v*l*s[2]);h<16&&(r+=u*f*Math.exp(-h))}return r*t}const z=e=>"vec3("+e.map(o=>o.toFixed(8)).join(",")+")",B=`
vec4 lateralLobe(vec3 p,vec3 diagonal,vec3 coupling,float fraction){
  vec3 d=p*diagonal+p.yzx*coupling+p.zxy*coupling.zxy;
  float h=exp(-dot(p,d));
  return vec4(h,(-2.*h*(1.-fraction))*d);
}
vec4 lateralProfile(vec3 q,float pixel,float gain){
  if(gain<=0.||pixel>=5.||q.x<90.||q.y>165.||q.z>165.)return vec4(0.);
  vec4 h=vec4(0.);
  ${R.map(({center:e,diagonal:o,cross:n,height:t,fraction:r})=>"h+="+t.toFixed(3)+"*lateralLobe(q-"+[e,o,n].map(z).join(",")+","+r.toFixed(3)+");").join(`
  `)}
  return h*gain*(1.-smoothstep(1.6,5.,pixel));
}
`,L=[[[36,124,107,10,0],[60,122,79,8,.68],[91,125,58,6.8,1.61],[131,129,42,6.1,2.1],[155,131,32,7.4,1.68],[171,135,27,6,.95],[185,137,24,6,0]],[[43,140,92,9,0],[75,145,68,6,.38],[102,149,53,5.5,1.5],[135,154,36,5.3,2.03],[149,156,31,5.4,1.45],[162,160,26,5.1,.82],[176,163,23,4.6,0]],[[54,149,77,8,0],[87,158,56,6.2,.64],[111,165,44,6.2,1.16],[135,172,33,5.5,1.29],[150,176,26,5.6,.92],[166,179,21,4.8,0]],[[57,155,72,8,0],[83,167,51,7,.58],[105,178,37,6,.95],[127,186,28,6.4,.89],[142,191,22,5.4,.71],[156,195,19,4.7,0]],[[44,153,78,9,0],[68,166,51,7,.51],[85,176,39,6.4,1.12],[102,184,33,6.8,1.26],[110,194,26,6.8,.92],[122,200,21,5.8,.64],[137,204,18,5.2,.52],[151,205,15,5,0]]],D=[[11,165,54,12,0],[30,170,49,9,.89],[54,173,46,9,1.77],[68,179,36,9.8,2.17],[85,189,29,8.8,2.03],[102,199,23,8.6,1.68],[118,202,21,8.1,1.29],[131,204,19,6.7,.86],[146,200,17,5.2,.51],[153,199,16,5,0]],p=e=>Math.exp(-e*e);function w(e,o,n,t,r){if(t<=e[0][0]||t>=e[e.length-1][0])return 0;let i=1;for(;e[i][0]<t;)i++;const a=e[i-1],s=e[i],u=e[i-2]??a,f=e[i+1]??s,l=s[0]-a[0],c=(t-a[0])/l,v=c*c*(3-2*c);function h(m){const y=u===a?0:(s[m]-u[m])*l/(s[0]-u[0]),q=f===s?0:(f[m]-a[m])*l/(f[0]-a[0]);return a[m]+v*(s[m]-a[m])+c*(1-c)*((1-c)*y-c*q)}const g=h(2),x=(o-h(1))/(h(3)*r),d=(n-g)/Math.min(16,.37*g);return h(4)*p(x)*p(d)}const $=[[[159,83,30],[14,7.1,39],[.3,.42],3.9],[[163,76,18],[12,6.9,13],[0,.26],-3.24],[[165,61,11],[13,11,18],[0,.1],2.7]],N=.49,S=e=>Number.isFinite(e)?Math.min(100,Math.max(0,e)):0;function C(e){return .01*S(e?.ankleRidge)*(1-.0052*S(e?.cushion))}function P(e,o,n){let t=0;for(const[[r,i,a],[s,u,f],[l,c],v]of $){const h=n-a,g=(e-r+l*h)/s,x=(o-i+c*h)/u,d=h/f;t+=v*Math.exp(-g*g-x*x-d*d)}return t*N}const b=e=>"vec"+e.length+"("+e.map(o=>o.toFixed(4)).join(",")+")",I=`
uniform vec2 ankleGain;
float ankleLobe(vec3 p,vec3 center,vec3 radius,vec2 slope){
  vec3 q=p-center;
  q.xy+=slope*q.z;
  q/=radius;
  return exp(-dot(q,q));
}
float ankleHeight(vec3 p){
  float h=0.;
  ${$.map(([e,o,n,t])=>"h+="+t.toFixed(4)+"*ankleLobe(p,"+b(e)+","+b(o)+","+b(n)+");").join(`
  `)}
  return h*${((1-N)/.105).toFixed(6)};
}
`;function J(e,o,n,t,r,i){const a=t.cushion*.01,s=1+.5*a;let u=0,f=0;if(t.medialWarmth&&(f=w(L[0],e-3,o,n,1.65)),t.toeExtensors&&t.tendon)for(let q=0;q<L.length;q++){const k=w(L[q],e,o,n,s);k<.001||(u+=k,t.tendonFlex&&r.push({tendon:i[q],weight:k*t.toeExtensors*.01}))}const l=w(D,e,o,n,s),c=p((e-157)/11)*p((n-45)/15)*p((o-82)/20),v=p((e-168)/9)*p((n-30)/25)*p((o-60)/19),h=p((e-204)/14)*p((n-110)/17)*p((o-21)/11),g=.01*(.43*f*t.medialWarmth+.78*h*t.outerFlush),x=t.ankleRidge?C(t)*P(e,o,n):0,d=l*.01*t.outerSweep*(1-.52*a),m=E(e,o,n,G(t));return{relief:x+d+m-.01*(2.3*c-1.64*v)*t.ankleHollow*(1-.52*a),outer:d,warmth:g,tendon:u*(1-.62*a)}}function K(e,o,n){const t=(s,u=100)=>Number.isFinite(s)?Math.max(0,Math.min(u,s))*.01:0,r=t(n?.fineRelief,150),i=t(n?.cushion),a=r*t(n?.tendon,150)*(.35+.65*t(n?.toeExtensors))*(1-.62*i);e.set(1.2*r*C(n),r*t(n?.outerSweep,150)*(1-.52*i),.71*a,.62*a),o.set(t(n?.branchRelief),Number.isFinite(n?.trunkSlant)?Math.max(-9,Math.min(9,n.trunkSlant)):0,t(n?.crestLight),G(n))}const W=[[[-1.38,159,16,4.5,13,.14,.006],[1.82,150,36,6.8,28,.31,.005],[.96,147,12,6,18,.03,-.004],[-1.52,153,40,6.7,12,.31,-.005],[.55,167,23,3.4,21,.1,.003],[-.53,162,38,4.1,17,.04,.003],[1.69,126,45,3.9,20,.16,0],[-1.38,165,9,7,10,.04,.005],[-.66,169,40,4.5,14,.97,-.003],[-.96,163,47,5,10,.54,.003]],[[-1.56,172,49,3.8,21,.11,-.002],[-1.49,177,66,4.8,26,.38,.005],[2.01,187,70,3.7,22,.31,.004],[1.66,191,90,6.7,19,.17,-.003],[1.51,198,131,7.6,10,.25,-.007],[1.05,175,88,3.9,16,.72,.003],[.73,183,103,3.9,16,.5,-.005],[-.47,173,95,4,18,.33,-.003],[-1.04,197,119,4.2,16,.52,-.007]],[[1.66,112,46,4.9,28,.2,-.002],[1.47,118,80,4.4,25,.13,-.001],[-1.39,129,101,7.4,32,.12,.001],[1.5,121,117,4.7,32,0,.001],[-1.1,130,135,6,20,.01,-.001],[1.01,141,116,4.7,34,.35,.001],[-1.01,146,139,4.7,24,-.16,-.003],[-1.28,151,111,6.5,29,.23,-.004]],[[.31,159,54,7,12,1.82,.004],[-.45,161,65,7.4,10,1.6,-.003],[.62,153,64,4.4,21,.65,0],[-.36,160,82,6,16,.78,.002],[-1.08,150,92,7.3,16,.56,.003],[.81,160,76,4.6,11,.1,-.002],[1.12,160,119,4.6,22,.16,.001],[1.51,165,139,4.2,16,.23,-.006],[-1.01,168,134,5.4,23,.11,-.005],[.86,167,94,4,13,-.15,.002],[1.12,169,92,6,20,.22,.006],[-.42,177,87,6,15,.3,.005],[-.44,163,116,7.5,16,.12,-.004],[.38,176,122,5,24,.44,.002],[1.53,173,117,5.9,18,.32,.001],[.81,180,111,6.3,18,.54,-.002],[1.32,184,137,3.9,13,.21,-.007],[-1.19,186,129,5.7,17,.2,0],[1.29,195,135,4,17,.12,-.002]]];function A(e){return e.map(([o,n,t,r,i,a,s])=>o.toFixed(3)+"*dorsalSection(p,"+b([n,t])+","+b([r,i])+","+b([a,s])+")").join(`
    +`)}const O=`
uniform vec4 dorsalLeft,dorsalRight;
uniform vec4 crestLeft,crestRight;
// Height and its two derivatives in the rest chart. Screen derivatives
// would give a whole 2x2 pixel quad the same slope at the brightest edge.
vec3 dorsalSection(vec2 p,vec2 center,vec2 radius,vec2 tangent){
  vec2 q=p-center;
  q.x-=(tangent.x+tangent.y*q.y)*q.y;
  vec2 d=q/(radius*radius);
  float h=exp(-dot(d,q));
  d.y-=d.x*(tangent.x+2.*tangent.y*q.y);
  return vec3(h,(-2.*h)*d);
}
vec3 dorsalHeight(vec3 q,float pixel,vec4 gain){
  if(pixel>=5.||q.z>173.||q.y>153.||dot(gain,vec4(1.))==0.)return vec3(0.);
  float gate=smoothstep(41.,62.,q.y+.50*q.z)*smoothstep(-11.,10.,q.z)
    *(1.-smoothstep(154.,173.,q.z))*smoothstep(9.,19.,q.y)*(1.-smoothstep(116.,153.,q.y));
  if(gate==0.)return vec3(0.);
  vec2 p=vec2(q.x,q.z-.47*(q.y-40.));
  vec3 h=${W.map((e,o)=>"gain."+"xyzw"[o]+"*("+A(e)+")").join(`
    +`)};
  float tension=.89+.11*min(1.8,vFootRelief.x);
  return h*(gate*tension*(1.-smoothstep(1.6,5.,pixel)));
}
`;export{I as a,C as b,J as d,O as f,B as l,K as u};
