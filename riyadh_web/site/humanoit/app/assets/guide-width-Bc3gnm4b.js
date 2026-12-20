import{N as y,s as E,d as nt,o as ot,g as at}from"./curves-BJzPNtYS.js";function it(o,n,t){if(o.fibers)return Math.floor(t*o.links.length/n);if(o.cut!=="cascade")return t;const e=o.src.length/E,a=Math.floor(t*e/n);return(t-Math.ceil(a*n/e))*e+a}function gt(o,n){let t=o.edits.find(a=>a.op==="Scissors");t||o.edits.push(t={op:"Scissors",cuts:[]});const e=new Map;for(let a=0;a<t.cuts.length;a+=2)e.set(t.cuts[a],t.cuts[a+1]);for(const[a,g]of n)e.set(a,Math.min(e.get(a)??y-1,g));t.cuts=[];for(const[a,g]of e)t.cuts.push(a,g)}function st(o){let n=1/0,t=1/0;for(let e=1;e<o.fibers.length;e+=3){const a=o.fibers[e];e%E===1&&(t=Math.min(t,a)),n=Math.min(n,a)}return{min:Math.max(500,Math.floor(n*1e3)),max:Math.floor(t*1e3)-1}}function pt(o,n){const{src:t,fibers:e,links:a,follicleIds:g}=o;if(n.endHeight==null)return{src:t,fibers:e};const v=e.slice(),c=t.slice(),{max:p}=st(o);for(let i=0;i<a.length;i++){const m=i*E,l=a[i]*E,h=(Math.imul(g[i],2654435761)>>>0)/4294967296,M=Math.min(p,n.endHeight+(h*2-1)*(n.tipVariation||0))*.001;for(let u=1;u<y;u++){const f=m+u*3+1;if(v[f]>=M)continue;const b=v[f-3],L=u-1+(b-M)/(b-v[f]);et(v,m,L),e[m]===t[l]&&e[m+1]===t[l+1]&&e[m+2]===t[l+2]&&t.subarray(l,l+E).every((D,d)=>e[m+d]===D)&&c.set(v.subarray(m,m+E),l);break}}return{src:c,fibers:v}}function ut(o,n,t){const e=t.edits.find(i=>i.op==="Scissors"),a=[];for(const i of nt(t)||[])i[3]&&(a[i[0]]=i[3]);if(!e&&!a.length)return;const g=new Map,{out:v,ids:c}=n;if(e)for(let i=0;i<e.cuts.length;i+=2)g.set(e.cuts[i],e.cuts[i+1]);const p=n.times=new Float32Array(c.length*y);for(let i=0;i<c.length;i++){const m=it(o,c.length,i),l=i*E,h=a[c[i]];let M=g.get(m)??y-1;if(h&&(M=Math.min(M,ot(v,l,y,m,h))),M===y-1){for(let u=0;u<y;u++)p[i*y+u]=u;continue}et(v,l,M,p,n.widths)}}function et(o,n,t,e,a){const g=Math.ceil(t),v=n/3;for(let c=y-1;c>=0;c--){const p=Math.min(g-1,Math.floor(c*g/(y-1))),i=Math.ceil(p*(y-1)/g),m=Math.ceil((p+1)*(y-1)/g),l=(c-i)/(m-i)*Math.min(1,t-p);if(e&&(e[v+c]=p+l),a){const h=v+p;a[v+c]=Math.round(a[h]*(1-l)+a[h+1]*l)}for(let h=0;h<3;h++){const M=n+p*3+h;o[n+c*3+h]=o[M]+(o[M+3]-o[M])*l}}}function rt(o){const n=new Uint8Array(o*y*4);for(let t=0;t<n.length;t+=4)n[t]=n[t+1]=128,n[t+2]=235,n[t+3]=128;return n}function lt(o,n,t){const{centers:e,tangents:a,normals:g,binormals:v}=n;if(!a||!o.length)return rt(o.length);const c=[1/0,1/0,1/0],p=[-1/0,-1/0,-1/0];for(let d=0;d<e.length;d+=3)for(let s=0;s<3;s++)c[s]=Math.min(c[s],e[d+s]),p[s]=Math.max(p[s],e[d+s]);const i=p.map((d,s)=>d-c[s]),m=1/Math.max(.018,Math.max(...i)/64),[l,h,M]=i.map(d=>Math.ceil(d*m)+2),u=l*h,f=new Float32Array(u*M*8),b=new Float64Array(8),L=new Uint8Array(t.length),D=(d,s)=>Math.hypot(e[d]-e[s],e[d+1]-e[s+1],e[d+2]-e[s+2]);for(let d=0;d<2;d++)for(let s=0;s<e.length/3;s++){const r=s*3,x=s*4,H=s%y,U=(e[r]-c[0])*m,z=(e[r+1]-c[1])*m,A=(e[r+2]-c[2])*m,q=(U|0)+(z|0)*l+(A|0)*u,F=U-(U|0),k=z-(z|0),S=A-(A|0),w=a[r],V=a[r+1],I=a[r+2];if(d===0){const C=(H?D(r,r-3):0)+(H<y-1?D(r,r+3):0),G=Math.max(1e-4,Math.min(.05,C))*Math.sqrt(o[s/y|0].length);b[0]=G*w*w,b[1]=G*w*V,b[2]=G*w*I,b[3]=G*V*V,b[4]=G*V*I,b[5]=G*I*I,b[6]=G,b[7]=G*(t[x]+t[x+1]+t[x+2]+t[x+3])/4}else b.fill(0);for(let C=0;C<8;C++){const G=8*(q+(C&1)+(C&2?l:0)+(C&4?u:0)),tt=(C&1?F:1-F)*(C&2?k:1-k)*(C&4?S:1-S);if(d===0)for(let N=0;N<8;N++)f[G+N]+=tt*b[N];else for(let N=0;N<8;N++)b[N]+=tt*f[G+N]}if(d===0)continue;const[O,R,J,P,W,T,j,Q]=b,B=O*w+R*V+J*I,K=R*w+P*V+W*I,X=J*w+W*V+T*I,Y=1/Math.max(1e-12,Math.hypot(B,K,X)),Z=(B*g[r]+K*g[r+1]+X*g[r+2])*Y,_=(B*v[r]+K*v[r+1]+X*v[r+2])*Y,$=127/Math.max(.5,Math.hypot(Z,_));L[x]=128+Math.round($*Z),L[x+1]=128+Math.round($*_),L[x+2]=Math.round(255*Math.min(1,Math.max(0,(w*B+V*K+I*X)/j))),L[x+3]=Math.round(Q/j)}return L}const ct=55e-6,ht=.055;function ft(o,{size:n,cell:t,origin:e,data:a,padding:g=0,minSize:v=0}={}){const c=[1/0,1/0,1/0],p=[-1/0,-1/0,-1/0];for(let s=0;s<o.length;s+=3)for(let r=0;r<3;r++)c[r]=Math.min(c[r],o[s+r]),p[r]=Math.max(p[r],o[s+r]);const i=p.map((s,r)=>s-c[r]),m=n?Math.max(t,...i.map((s,r)=>s/(n[r]-4))):Math.max(.005,Math.max(...i)/96),[l,h,M]=n??i.map(s=>Math.max(v,Math.ceil(s/m)+4+2*g)),u=l*h,f=a?a.fill(0):new Float32Array(u*M),[b,L,D]=c.map((s,r)=>n?Math.min(s-1.01*m,Math.max(e[r],p[r]-(n[r]-2.01)*m)):s-(1+g)*m),d=1/m;for(let s=0;s<o.length;s+=E)for(let r=1;r<y;r++){const x=s+3*r,H=(o[x-3]-b)*d,U=(o[x-2]-L)*d,z=(o[x-1]-D)*d,A=(o[x]-o[x-3])*d,q=(o[x+1]-o[x-2])*d,F=(o[x+2]-o[x-1])*d,k=Math.sqrt(A*A+q*q+F*F),S=Math.ceil(k);if(!S)continue;const w=Math.max(0,((r-.5)/(y-1)-.69)/.31),V=k*ct*d*(1-.95*w*w*(3-2*w))/S;for(let I=0;I<S;I++){const O=(I+.5)/S,R=H+O*A,J=U+O*q,P=z+O*F,W=(R|0)+l*(J|0)+u*(P|0),T=R-(R|0),j=J-(J|0),Q=P-(P|0),B=V*(1-Q),K=V*Q;f[W]+=B*(1-T)*(1-j),f[W+1]+=B*T*(1-j),f[W+l]+=B*(1-T)*j,f[W+l+1]+=B*T*j,f[W+u]+=K*(1-T)*(1-j),f[W+u+1]+=K*T*(1-j),f[W+u+l]+=K*(1-T)*j,f[W+u+l+1]+=K*T*j}}return{data:f,w:l,h,l:M,ox:b,oy:L,oz:D,scale:d}}function dt(o){const{data:n,w:t,h:e,l:a,ox:g,oy:v,oz:c,scale:p}=ft(o),i=t*e;return function(l,h,M,u,f){const b=(l[h]-g)*p,L=(l[h+1]-v)*p,D=(l[h+2]-c)*p,d=M[h]*u,s=M[h+1]*u,r=M[h+2]*u,x=.5+.65*f*p,H=x+ht*p;let U=0;for(let z=x;z<H;z++){const A=b+z*d,q=L+z*s,F=D+z*r;if(A<0||q<0||F<0||A>=t-1||q>=e-1||F>=a-1)break;const k=(A|0)+t*(q|0)+i*(F|0),S=A-(A|0),w=q-(q|0),V=F-(F|0),I=(1-w)*(n[k]*(1-S)+n[k+1]*S)+w*(n[k+t]*(1-S)+n[k+t+1]*S),O=(1-w)*(n[k+i]*(1-S)+n[k+i+1]*S)+w*(n[k+i+t]*(1-S)+n[k+i+t+1]*S);if(U+=(I*(1-V)+O*V)*(1-(z-x)/(H-x)),U>6)return 0}return Math.exp(-U)}}function yt(o,n,t){const e=n.groups.length*y,a=new Uint8Array(e*4);if(!e)return{visibility:a,sheen:new Uint8Array};const{centers:g,normals:v,binormals:c,radii:p}=t,i=dt(o.out),m=new Float32Array(y);for(let l=0;l<e;l+=y)for(let h=0;h<4;h++){const M=h<2?v:c,u=h%2?-1:1;for(let f=0;f<y;f++)m[f]=i(g,(l+f)*3,M,u,p[2*(l+f)+(h>>1)]);for(let f=0;f<y;f++){const b=(m[Math.max(0,f-1)]+2*m[f]+m[Math.min(y-1,f+1)])*.25;a[(l+f)*4+h]=Math.round(255*b)}}return{visibility:a,sheen:lt(n.groups,t,a)}}const vt=`
float hairDirectionalVisibility(vec4 vis, vec3 lightVS, vec3 frameN, vec3 frameB){
  vec2 axis=vec2(dot(lightVS,frameN),dot(lightVS,frameB));
  vec2 side=mix(vis.yw,vis.xz,step(vec2(0.),axis));
  // A light along the lock sees no preferred side.
  vec2 w=axis*axis;
  return clamp(dot(w,side)+(1.-w.x-w.y)*dot(vis,vec4(.25)),0.,1.);
}

// A broad direction shared by nearby fibers, transported in the deformed
// frame. Keep more of the individual tangent where curls cross or diverge.
vec3 hairSheenTangent(vec4 silk,mat3 frame,vec3 tangent){
  vec2 slope=(255.*silk.rg-128.)/255.;
  vec3 axis=frame*vec3(slope,sqrt(max(0.,1.-dot(slope,slope))));
  float blend=.40+.33*smoothstep(.4,.94,silk.b);
  return normalize(mix(tangent,axis,blend*smoothstep(.0,.65,dot(tangent,axis))));
}
float hairSheenVisibility(vec4 silk,float reach){
  return mix(reach,silk.a,.24);
}

float hairStrandTaper(float t){
  // Match the extinction used by the exposure bake. Analytic pixel
  // coverage already makes a thin cylinder increasingly transparent.
  return 1.-.95*smoothstep(.69,1.,t);
}
float hairStrandOpacity(float t,float seed){
  // Feather just the last two to three stations. Vary the onset per
  // strand so a whole lock does not terminate in a single visible band.
  return 1.-smoothstep(.887+.041*seed,1.,t);
}

// Atlas fibers already taper geometrically. Feather the final texels only
// after scaling their optical depth to keep the core weight independent.
float hairCoverage(float rawCoverage,float t,float depth,float density){
  if(density<=0.)return 0.;
  float alpha=density==1.?rawCoverage:1.-pow(max(0.,1.-rawCoverage),density);
  return alpha*(1.-smoothstep(.912+.019*depth,1.,t));
}

// Linear-light approximation of reflection, transmission and internal
// reflection. The narrow and broad lobes share the moving direction field.
// Their projected width grows with local angular variance at crossings.
vec3 hairLighting(vec3 tint,vec3 tangentVS,vec3 normalVS,vec3 viewVS,vec3 lightVS,
                  float gloss,float rootDark,float tipLight,float t,float seed,
                  float coherence,float depth,float visibility){
  float l=clamp(dot(tangentVS,lightVS),-1.,1.);
  float v=clamp(dot(tangentVS,viewVS),-1.,1.);
  float cosL=sqrt(max(.0,1.-l*l));
  float cosV=sqrt(max(.0,1.-v*v));
  float azimuth=clamp((dot(viewVS,lightVS)-v*l)/max(.14,cosL*cosV),-1.,1.);
  float front=.5+.5*azimuth;
  float facing=clamp(.52+.56*dot(normalVS,lightVS),.07,1.);
  float nv=dot(normalVS,viewVS);
  float outer=smoothstep(-.29,.62,nv);
  float root=1.-min(.88,1.33*rootDark)*(1.-smoothstep(.0,.22,t));
  float lengthGain=(1.+2.5*tipLight*t)*mix(1.,mix(.23,.35,outer),smoothstep(.32,.73,t));
  vec3 dye=max(tint,vec3(0.));
  vec3 color=dye*root*lengthGain*(1.+.07*(seed-.5));
  float pale=smoothstep(.02,.55,dot(dye,vec3(.2126,.7152,.0722)));
  float light=mix(.55,1.,visibility)*mix(.90,1.,depth);
  // Diffuse return in the interior is dyed twice. Light hair passes
  // more of this secondary light, while dark dyes retain deep shadows.
  float local=.16+.25*visibility+.11*outer;
  float incident=cosL*light*1.18*facing;
  vec3 bounce=color*sqrt(dye)*(.065+.18*(1.-visibility))*(.68+.32*cosL);
  vec3 body=color*(local+incident)+bounce;
  float h=.5*(v+l);
  float width=.245-.095*gloss+.16*(1.-coherence);
  float r=(h-.042)/width;
  float trt=(h+.109)/(width+.095);
  float tt=h/(width+.072);
  // Keep the primary glint neutral. Internal reflection picks up the
  // pigment and trails the glint as a broader, softer band.
  float sheen=gloss*light*cosL*(.64+.36*coherence)*(.23+.77*facing);
  vec3 reflection=.231*exp2(-r*r)*vec3(1.,.988,.966);
  vec3 internal=.285*exp2(-trt*trt)*sqrt(color);
  float forward=(1.-front)*(1.-front);
  float escape=mix(.11,.54,visibility)*(1.-.68*abs(nv));
  vec3 transmission=color*(.26+.72*exp2(-tt*tt))*forward*escape*cosL*(.68+.45*pale);
  body*=1.-.29*forward;
  // Extended studio source. Its broad, lower-energy band stays legible on
  // black hair and shares the same tangent on cards and individual fibers.
  float sky=dot(tangentVS,normalize(viewVS+vec3(.32,.58,.30)));
  vec3 softbox=vec3(.216,.231,.248)*exp2(-20.*sky*sky);
  return .86*(body+transmission+(reflection+internal)*(.22+.78*front)*sheen+
      softbox*gloss*light*(.22+.78*outer)*(.4+.6*front));
}
`,xt=(o,n)=>(o.guideWidths?.[n]??100)*.01;function Mt(o,n,t){const e=o.guideWidths;let a=e;for(const g of n)(e?.[g]??100)!==t&&(a===e&&(a=e?.slice()??Array(at).fill(100)),a[g]=t);a!==e&&(a.some(g=>g!==100)?o.guideWidths=a:delete o.guideWidths)}const bt=(o,n=100)=>n===100?o:o+n/256;export{pt as a,st as b,gt as c,yt as d,ft as e,it as f,xt as g,vt as h,rt as n,bt as p,Mt as s,ut as t};
