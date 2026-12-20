import{p as an,h as Ut,n as sn,f as cn}from"./guide-width-Bc3gnm4b.js";import{_ as ln}from"./preload-helper-0qfSDNUq.js";import{k as dn}from"./rig-light-DYgdhEzZ.js";import{a as fn,s as De}from"./scalp-field-DC3GtI1o.js";import{s as B,N as F,b as pn,f as hn}from"./curves-BJzPNtYS.js";import{g as un,l as mn,c as zt,b as gn,r as Ft}from"./root-pigment-DF_JNehc.js";import"./three.module-CSaGtfEI.js";import{V as X,aa as _t,a as Z,Y as gt,a6 as He,a8 as Ue,a7 as Ke,f as Le,B as vn,h as yn,ab as it,d as Bt,G as wn,ai as xn,_ as lt,$ as bn,a9 as kn,x as at,C as st,l as Mn,y as It,D as Dt,cS as An,M as Sn}from"./three.core-D8pcPryA.js";const{min:ee,max:se,floor:Ce,ceil:Lt,abs:zn,sqrt:Fn}=Math,oe=.006,me=[-.24,.96,-.222],ie=[81,97,89],[W,Be,_e]=ie,te=W*Be,Rt=5e-4;function Ro(e,n){const d=new Float32Array(te).fill(1/0),s=new Float32Array(te).fill(-1/0);for(const{positions:o,index:h,anchor:l}of e){const r=new Float32Array(o.length),a=n?.elements;for(let t=0;t<o.length;t+=3){const f=o[t],p=o[t+1],m=o[t+2];for(let v=0;v<3;v++)r[t+v]=((a?f*a[v]+p*a[v+4]+m*a[v+8]+a[12+v]:o[t+v])-me[v])/oe}for(let t=0;t<r.length;t+=3){if(l&&l[t+1]>1.49)continue;const f=Math.round(r[t]),p=Math.round(r[t+1]),m=f+p*W;f<0||f>=W||p<0||p>=Be||(d[m]=ee(d[m],r[t+2]),s[m]=se(s[m],r[t+2]))}for(let t=0;t<h.length;t+=3){const f=3*h[t],p=3*h[t+1],m=3*h[t+2];if(l&&ee(l[f+1],l[p+1],l[m+1])>1.49)continue;const v=r[f],g=r[f+1],w=r[f+2],M=se(0,Lt(ee(g,r[p+1],r[m+1]))),A=ee(Be-1,Ce(se(g,r[p+1],r[m+1])));if(A<M)continue;const y=se(0,Lt(ee(v,r[p],r[m]))),x=ee(W-1,Ce(se(v,r[p],r[m])));if(x<y)continue;const b=r[p]-v,k=r[p+1]-g,z=r[m]-v,I=r[m+1]-g,C=b*I-z*k;if(!(zn(C)<1e-10))for(let D=M;D<=A;D++)for(let E=y;E<=x;E++){const O=((E-v)*I-(D-g)*z)/C,j=(b*(D-g)-k*(E-v))/C;if(O<0||j<0||O+j>1)continue;const T=w+O*(r[p+2]-w)+j*(r[m+2]-w),U=D*W+E;d[U]=ee(d[U],T),s[U]=se(s[U],T)}}}const c=new Float32Array(te*_e),u=new Uint8Array(c.length);for(let o=0,h=0;o<_e;o++)for(let l=0;l<te;l++,h++)c[h]=se(-10,ee(10,se(d[l]-o,o-s[l])));function i(o,h){const l=c[o],r=c[h];c[o]=l<0?se(l,ee(-.5,r-1)):ee(l,se(.5,r+1))}for(let o=0;o<_e;o++){const h=o*te,l=h+te;for(let r=h+W;r<l;r++)i(r,r-W);for(let r=l-W-1;r>=h;r--)i(r,r+W);for(let r=h;r<l;r+=W){for(let a=r+1;a<r+W;a++)i(a,a-1);for(let a=r+W-2;a>=r;a--)i(a,a+1)}}u.fill(248);for(let o=te+W+1;o<c.length-te-W-1;o++){const h=(c[o]*6+c[o-1]+c[o+1]+c[o-W]+c[o+W]+c[o-te]+c[o+te])/12;u[o]=Math.round(128+h*oe/Rt)}return In(u)}function In(e){function n(s,c,u){if(c>1.53)return .06;const i=(s-me[0])/oe,o=(c-me[1])/oe,h=(u-me[2])/oe;if(i<1||i>=W-2||o<1||o>=Be-2||h<1||h>=_e-2)return .06;const l=Ce(i),r=Ce(o),a=Ce(h),t=i-l,f=o-r,p=h-a,m=l+r*W+a*te,v=m+te;return Rt*((1-p)*((1-f)*((1-t)*e[m]+t*e[m+1])+f*((1-t)*e[m+W]+t*e[m+W+1]))+p*((1-f)*((1-t)*e[v]+t*e[v+1])+f*((1-t)*e[v+W]+t*e[v+W+1]))-128)}function d(s,c,u=.006,i=.004){let o=!1;for(let h=0;h<4;h++){const l=s[c],r=s[c+1],a=s[c+2],t=n(l,r,a);if(t>=u-1e-4)break;const f=n(l+i,r,a)-n(l-i,r,a),p=n(l,r+i,a)-n(l,r-i,a),m=n(l,r,a+i)-n(l,r,a-i),v=Fn(f*f+p*p+m*m);if(v<1e-7){s[c+1]+=.012,o=!0;continue}const g=ee(.022,(u-t)*ee(1.4,2*i/v))/v;s[c]+=f*g,s[c+1]+=p*g,s[c+2]+=m*g,o=!0}return o}return{data:e,gap:n,project:d}}function Vo(e){const n=[];return e?.traverseVisible(d=>{const s=d.geometry;d.isMesh&&s?.index&&n.push({positions:s.attributes.position.array,index:s.index.array})}),n}const Dn={},Ln=5,Re=new Map,vt=["out","ids","keys","holds","zones","sourceLocks","inner","wisps"],Cn=new TextEncoder;async function Ct(e){const n=await crypto.subtle.digest("SHA-256",e);return Array.from(new Uint8Array(n),d=>d.toString(16).padStart(2,"0")).join("")}async function jn(e,n){const d=await Promise.all(vt.map(async s=>{const c=e[s];return c==null?null:[s,c.constructor.name,c.length,await Ct(c)]}));return Ct(Cn.encode(JSON.stringify([Ln,n,e.cut,d])))}function $n(e,n,d){const s=new Worker(new URL("/humanoit/app/assets/worker-DVt5BbvW.js",import.meta.url),{type:"module",name:"Hair lock generation"}),c={worker:s,key:e,rebuild:d,clients:new Set,progress:.04};Re.set(e,c);function u(i,o){for(const h of[...c.clients])h(i,o)}s.onerror=i=>u(Error(i.message||"Hair worker failed")),s.onmessageerror=()=>u(Error("Could not read generated hair locks")),s.onmessage=({data:i})=>{if(i?.error)return u(Error(i.error));if(i?.bake?.key===e)return u(null,i.bake);if(!Number.isFinite(i?.progress))return u(Error("Unexpected hair worker result"));c.generating=!0,c.progress=i.progress,u()};try{s.postMessage({key:e,input:n,rebuild:d},vt.flatMap(i=>n[i]?[n[i].buffer]:[]))}catch(i){throw Vt(c),i}return c}function Vt(e){Re.get(e.key)===e&&Re.delete(e.key),e.worker.onerror=e.worker.onmessageerror=e.worker.onmessage=null,e.worker.terminate()}async function En(e,{signal:n,onProgress:d,rebuild:s=!1}={}){n?.throwIfAborted();const c={cut:e.cut};for(const h of vt)e[h]!=null&&(c[h]=e[h].slice());d?.(0),n?.throwIfAborted();const u=Dn?await ln(()=>import("./_virtual_dynamic-version-BZPHaPV_.js"),[]):{default:"node"},i=await jn(c,u.lockVersion??u.default);n?.throwIfAborted();let o=Re.get(i);return(!o||s&&!o.rebuild)&&(o=$n(i,c,s)),new Promise((h,l)=>{const r=()=>a(n.reason);function a(f,p){o.clients.delete(t)&&(n?.removeEventListener("abort",r),o.clients.size||Vt(o),p?h(p):l(f))}function t(f,p){if(o.clients.has(t)){if(f)return a(f);try{d?.(p?1:o.progress,!!o.generating),p&&o.clients.has(t)&&a(null,o.clients.size>1?structuredClone(p):p)}catch(m){a(m)}}}o.clients.add(t),n?.addEventListener("abort",r,{once:!0}),t()})}function qn(e,n){if(!n)return e.set(0,0,0,0);const d=(32.25+n.tilt)*Math.PI/180,s=Math.cos(d),c=Math.sin(d),u=s*1.614-c*.027+(n.height-50)*34e-5;return e.set(s,-c,u,.0015+Math.max(0,n.ease)*8e-4)}const On=`
#ifndef GAME_POSE
uniform vec4 hairCover;
#endif
vec3 fitToScalp(vec3 p,vec3 r,float len,float radius){
  float shift=max(0.,radius/len-1.);
  #ifndef GAME_POSE
  if(hairCover.w>0.&&radius>.02){
    vec3 limit=skinOrigin+r*((radius+hairCover.w)/len);
    // Measure the fall down the nape at the actual strand height. Using
    // the projected height would pull the free ends up into the cuff.
    float h=dot(vec2(p.y,limit.z),hairCover.xy)-hairCover.z;
    // The rolled opening dips at the back. Follow it until the yarn
    // has turned inward so long locks clear the underside as they fall.
    h+=.021*smoothstep(.024,.090,-r.z);
    float cover=smoothstep(-.045,-.004,h)*smoothstep(-.135,-.10,r.y);
    // The thick turned rib has room to keep the fringe full over
    // the forehead as it emerges from under the opening.
    float fringe=.013*smoothstep(.061,.105,r.z)*(1.-smoothstep(.004,.040,h));
    shift+=min(0.,(radius+hairCover.w+fringe)/len-1.)*cover;
    // A long lock can bridge the concave nape between scalp samples.
    // Guide it through the back opening horizontally, keeping its length.
    if(r.z<-.025){
      vec3 q=p+r*shift;
      float edge=dot(vec2(q.y,-.070),hairCover.xy)-hairCover.z;
      vec2 radial=q.xz-skinOrigin.xz;
      float tuck=smoothstep(-.068,-.019,edge)*smoothstep(.025,.061,-r.z);
      q.xz+=radial*min(0.,(.0685+hairCover.w)/length(radial)-1.)*tuck;
      return q;
    }
  }
  #endif
  return p+r*shift;
}
`,{min:qe,max:ye,sqrt:je,sin:dt,cos:ft,atan2:Wt,PI:ct}=Math,yt=F-1;function Oe(e,n,d,s=0,c=[],u=0){const i=3*n,{centers:o,normals:h,binormals:l,tangents:r}=e,a=d[s]-o[i],t=d[s+1]-o[i+1],f=d[s+2]-o[i+2];return c[u]=a*h[i]+t*h[i+1]+f*h[i+2],c[u+1]=a*l[i]+t*l[i+1]+f*l[i+2],c[u+2]=a*r[i]+t*r[i+1]+f*r[i+2],c}function jt(e,n,d){return e.set(n[d],ye(0,n[d+1]-1.61),n[d+2]-.01).normalize()}function Gt(e){const n=()=>new Float32Array(e.length);return{centers:e,tangents:n(),normals:n(),binormals:n()}}function Nt(e,n,d){const{centers:s,tangents:c,normals:u,binormals:i}=e;for(let o=0;o<s.length;o+=B){let h=0,l=0,r=0,a=0,t=0,f=0,p=0,m=0,v=0;for(let g=o;g<o+B;g+=3){let w=0,M=0,A=0,y=g+3;for(;y<o+B;y+=3){w=s[y]-s[g],M=s[y+1]-s[g+1],A=s[y+2]-s[g+2];const L=je(w*w+M*M+A*A);if(L){w/=L,M/=L,A/=L;break}}let x=h+w,b=l+M,k=r+A;const z=je(x*x+b*b+k*k);if(z>1e-5?(x/=z,b/=z,k/=z):w||M||A?(x=w,b=M,k=A):(x=0,b=-1,k=0),y===g+3&&(h=w,l=M,r=A),g===o)if(n)a=n.tangents[g],t=n.tangents[g+1],f=n.tangents[g+2],p=n.normals[g],m=n.normals[g+1],v=n.normals[g+2];else{const L=s[g],q=ye(0,s[g+1]-1.61),S=s[g+2]-.01;p=q*k-S*b,m=S*x-L*k,v=L*b-q*x,p*p+m*m+v*v<1e-12&&(Math.abs(k)<.9?(p=-b,m=x,v=0):(p=k,m=0,v=-x))}const I=1+a*x+t*b+f*k;if(I>1e-6){const L=-(p*x+m*b+v*k)/I;p+=L*(a+x),m+=L*(t+b),v+=L*(f+k)}const C=p*x+m*b+v*k;p-=C*x,m-=C*b,v-=C*k;const D=1/je(p*p+m*m+v*v);p*=D,m*=D,v*=D,a=x,t=b,f=k,c[g]=x,c[g+1]=b,c[g+2]=k;const E=b*v-k*m,O=k*p-x*v,j=x*m-b*p,T=(n?.twist[g/3]??0)+(d?.[g/3]??0);if(!Number.isFinite(s[g]+s[g+1]+s[g+2]+D+T))throw Error("Invalid lock station");const U=ft(T),R=dt(T);u[g]=U*p+R*E,u[g+1]=U*m+R*O,u[g+2]=U*v+R*j,i[g]=U*E-R*p,i[g+1]=U*O-R*m,i[g+2]=U*j-R*v}}return e}function Pn(e,n,d,s){if(n.length!==e.centers.length||s&&s.length!==n.length/3)throw Error("Mismatched moving lock stations");if(d&&(d.tangents===e.tangents||d.normals===e.normals||d.binormals===e.binormals))throw Error("Cannot overwrite rest frames");return(!d||d.tangents?.length!==n.length)&&(d=Gt(n)),d.centers=n,Nt(d,e,s)}function Tn(e,n,d,s){const{centers:c,normals:u,binormals:i,twist:o}=e,h=new Float64Array(F*2),l=new Float64Array(F),r=new X,a=new X,t=new X,f=[];for(let v=0;v<F;v++){const g=n*F+v,w=3*g;let M=0,A=0,y=0;for(const z of s){Oe(e,g,d,z*B+v*3,f);const[I,C]=f;M+=I*I,A+=I*C,y+=C*C}jt(r,c,w);const x=t.fromArray(i,w).dot(r),b=-a.fromArray(u,w).dot(r),k=1/(M+y+s.length*1e-6);h[2*v]=(M-y)*k+.32*(x*x-b*b),h[2*v+1]=2*(A*k+.32*x*b)}let p=0;for(let v=0;v<F;v++){const g=v*2,w=ye(0,g-2),M=qe(g+2,2*yt),A=h[w]+2*h[g]+h[M],y=h[w+1]+2*h[g+1]+h[M+1];if(A*A+y*y>1e-6){const x=Wt(y,A)*.5,b=x+Math.round((p-x)/ct)*ct-p;p+=v===0?b:ye(-.32,qe(.32,b))}l[v]=p}let m=0;for(let v=0;v<F;v++){const g=n*B+3*v;jt(r,c,g),m+=t.fromArray(i,g).dot(r)*ft(l[v])-a.fromArray(u,g).dot(r)*dt(l[v])}for(let v=0;v<F;v++){const g=n*F+v,w=g*3,M=l[v]+(m<0?ct:0),A=ft(M),y=dt(M);o[g]=l[v]-l[0];for(let x=w;x<w+3;x++){const b=u[x],k=i[x];u[x]=A*b+y*k,i[x]=A*k-y*b}}}function Un(e,n,d,s){const{radii:c,coreRadii:u}=e,i=new Float32Array(s.length),o=new Float32Array(s.length),h=[],l=s.length-1,r=Math.ceil(.95*s.length)-1;for(let a=0;a<F;a++){const t=n*F+a;for(let f=0;f<s.length;f++)Oe(e,t,d,s[f]*B+3*a,h),i[f]=Math.abs(h[0]),o[f]=Math.abs(h[1]);if(i.sort(),o.sort(),!Number.isFinite(i[l]+o[l]))throw Error("Invalid lock envelope");c[2*t]=i[l]+5e-5,c[2*t+1]=o[l]+5e-5,u[2*t]=i[r]+5e-5,u[2*t+1]=o[r]+5e-5}}function _n(e,n,d){if(d==="braid"||d==="tail")return d;if(e.lengths[n]<.07)return"short";if(d==="coils"||d==="curl")return"curl";if(d==="waves")return"wave";const{centers:s,tangents:c}=e,u=n*B,i=u+24,o=u+3*yt,h=new X,l=new X,r=new X;function a(w){l.fromArray(c,w).multiplyScalar(2),l.add(h.fromArray(c,w-3)).add(h.fromArray(c,qe(o,w+3))).normalize()}a(i);const t=l.clone(),f=l.clone(),p=new X().fromArray(s,o).sub(new X().fromArray(s,i)).normalize();let m=0,v=0;for(let w=i+3;w<=o;w+=3)a(w),r.crossVectors(f,l),m+=Wt(r.length(),f.dot(l)),v+=r.dot(p),f.copy(l);if(m>3.8&&Math.abs(v)>1.6)return"curl";const g=l.angleTo(t);return m-g>1?"wave":"straight"}function Bn(e,n,d){const{centers:s,arcLengths:c,u,curvature:i,tangents:o}=e,h=n*F;let l=0;for(let a=1;a<F;a++){const t=h+a,f=t*3,p=s[f]-s[f-3],m=s[f+1]-s[f-2],v=s[f+2]-s[f-1],g=je(p*p+m*m+v*v);l+=g,c[t]=l;const w=(o[f]-o[f-3])**2+(o[f+1]-o[f-2])**2+(o[f+2]-o[f-1])**2;i[t]=g>1e-7?2*Math.asin(qe(1,je(w)*.5))/g:0}e.lengths[n]=l;for(let a=0;a<F;a++)u[h+a]=l?c[h+a]/e.lengths[n]:a/yt;const r=e.kinds[n]=_n(e,n,d);if(r==="tail"||r==="braid"){let a=1/0;for(let t=0;t<F;t++){const f=3*(h+t),p=s[f]**2+(s[f+1]-1.675)**2+(s[f+2]+.126)**2;p<a&&(a=p,e.tie[n]=t)}}}function Rn(e){const n=e.centers.slice(),d=new Float32Array(B);for(let s=0;s<e.kinds.length;s++){if(e.kinds[s]!=="curl"&&e.kinds[s]!=="braid")continue;const c=n.subarray(s*B,(s+1)*B);for(let u=0;u<5;u++){d.set(c);for(let i=3*ye(1,e.tie[s]+1);i<B-3;i++)c[i]=.25*(d[i-3]+d[i+3])+.5*d[i]}}return n}function Wo(e,n){const{out:d,ids:s,holds:c,zones:u,cut:i}=e,{groups:o,representatives:h}=n,l=o.length,r=l*F,a={...Gt(new Float32Array(r*3)),radii:new Float32Array(r*2),coreRadii:new Float32Array(r*2),lengths:new Float32Array(l),holds:new Float32Array(l),zones:new Uint8Array(l),kinds:new Array(l),tie:new Int8Array(l).fill(-1),u:new Float32Array(r),arcLengths:new Float32Array(r),curvature:new Float32Array(r),twist:new Float32Array(r)};for(let t=0;t<l;t++){const f=h[t],p=s[f];if(!o[t].includes(f)||!Number.isFinite(c[p]))throw Error("Invalid lock representative");a.holds[t]=ye(0,qe(1,c[p])),a.zones[t]=u[p],a.centers.set(d.subarray(f*B,(f+1)*B),t*B)}Nt(a);for(let t=0;t<l;t++)Bn(a,t,i),Tn(a,t,d,o[t]),Un(a,t,d,o[t]);return a.axes=Rn(a),a}const{abs:Ae,min:ce,max:Se,sqrt:Ve}=Math,pt=24,ve=.004,Te=.002,Ht=.4;function Go(e,n,d,{margin:s,foot:c,railGap:u},i){const{centers:o,kinds:h,tangents:l}=e,r=n.length/3,a=new Float32Array(r),t=new Uint8Array(r),f=new Float32Array(n.length),p=new Float32Array(r),m=new Float32Array(3),v=new Float32Array(n.length),g=new Uint8Array(r),w=new Float32Array(h.length),M=new Float32Array(h.length);for(let x=0;x<h.length;x++){const b=h[x];w[x]=b==="curl"?.81:b==="braid"?.78:b==="short"?.56:1,M[x]=b==="curl"?.08:b==="braid"?0:b==="wave"?.55:b==="short"?.22:1}function A(x,b,k){if(!x?.moving||!x.motion||!x.gap)return!1;for(let z=b;z<k;z++){const I=3*z,C=4*z,D=c[C+3]>0,E=n[I]+(D?c[C]:0),O=n[I+1]+(D?c[C+1]:0),j=n[I+2]+(D?c[C+2]:0);if(!(O>1.53||x.gap(E,O,j)>(D?u:s[z])+Te)&&x.motion(E,O,j,m)&&Ae(m[0])+Ae(m[1])+Ae(m[2])>8e-5)return!0}return!1}function y(x,b,k,z,I,C,D,E){const O=k/pt-1;let j=0,T=!1;for(let L=b;L<k;L++){const q=3*L,S=4*L,P=c[S+3]>0,$=n[q]+(P?c[S]:0),_=n[q+1]+(P?c[S+1]:0),V=n[q+2]+(P?c[S+2]:0),N=P?u:s[L],G=g[L];if(p[L]=0,g[L]=0,f[q]=f[q+1]=f[q+2]=0,a[L]>0&&(T=!0),!x?.gap||_>1.53||!P&&!E[L]&&D[L]>N+Te+.0015){t[L]=0;continue}const H=x.gap($,_,V);if(H>N+Te||H<-.002){t[L]=0;continue}if(C||G!==(P?2:1)||E[L]===1&&Ae(D[L]-H)>.002){const tt=x.gap($+ve,_,V)-x.gap($-ve,_,V),nt=x.gap($,_+ve,V)-x.gap($,_-ve,V),ot=x.gap($,_,V+ve)-x.gap($,_,V-ve),St=tt*tt+nt*nt+ot*ot;if(St<1e-10){t[L]=0;continue}const rt=1/Ve(St);v[q]=tt*rt,v[q+1]=nt*rt,v[q+2]=ot*rt}const J=v[q],Q=v[q+1],ge=v[q+2];if(g[L]=P?2:1,!I){t[L]=0;continue}const bt=z&&x.motion?x.motion($,_,V,m):0,Qe=bt?z:0;let le=n[q]-o[q]-d[S]-m[0]*Qe,de=n[q+1]-o[q+1]-d[S+1]-m[1]*Qe,fe=n[q+2]-o[q+2]-d[S+2]-m[2]*Qe;const Xe=J*le+Q*de+ge*fe;le-=J*Xe,de-=Q*Xe,fe-=ge*Xe;const we=l[q],xe=l[q+1],be=l[q+2],ke=we*J+xe*Q+be*ge,Ze=(le*we+de*xe+fe*be)/Se(.1,1-ke*ke),kt=Ae(le*(xe*ge-be*Q)+de*(be*J-we*ge)+fe*(we*Q-xe*J));le-=.55*Ze*(we-ke*J),de-=.55*Ze*(xe-ke*Q),fe-=.55*Ze*(be-ke*ge);const Pe=Ve(le*le+de*de+fe*fe),Mt=ce(1,Se(0,1-(H-N)/Te)),nn=P?c[S+3]:Se(0,s[L]-D[L]),on=ce(.0038,.0011+.91*ce(.003,nn)),At=Mt*I*w[O]*(bt===2?1.28:1)*on,et=Pe>At*(t[L]?.77:1.14),Me=Pe<1e-8?0:et?ce(1,.65*At/Pe):1;t[L]=et?1:0,et?i.sliding++:i.gripping++,f[q]=-Me*le,f[q+1]=-Me*de,f[q+2]=-Me*fe,j=Se(j,Me*Pe);const rn=ce(1,(kt*Me+.32*ce(1,I)*ce(.003,kt))*420);p[L]=Ht*Mt*M[O]*rn}if(j===0&&!T)return 0;const U=3*b,R=3*(k-1);for(let L=b;L<k;L++){const q=L*3,S=Se(U,q-3),P=ce(R,q+3),$=(L-b+1)*.35,_=ce(1,$);for(let G=0;G<3;G++)n[q+G]+=_*(.54*f[q+G]+.23*(f[S+G]+f[P+G]));const V=_*(.54*p[L]+.23*(p[S/3]+p[P/3])),N=a[L]+(V-a[L])*(V>a[L]?.29:.14);a[L]=N>4e-4?N:0}return j}return{fan:a,awake:A,correct:y,active:g,normal:v,state:{fan:a,sliding:t,frictionNormal:v,frictionActive:g}}}function Vn(e,n){const{centers:d,axes:s,kinds:c}=e;if(!s||!c)return n;for(let u=0;u<c.length;u++){if(c[u]!=="curl")continue;const i=u*3*pt,o=i+3*pt;let h=n[i]-d[i],l=n[i+1]-d[i+1],r=n[i+2]-d[i+2];for(let a=i+3;a<o;a+=3){const t=d[a]-d[a-3],f=d[a+1]-d[a-2],p=d[a+2]-d[a-1];let m=s[a]-s[a-3],v=s[a+1]-s[a-2],g=s[a+2]-s[a-1],w=m-h,M=v-l,A=g-r;h=n[a]-d[a],l=n[a+1]-d[a+1],r=n[a+2]-d[a+2],w+=h,M+=l,A+=r;const y=Ve(m*m+v*v+g*g),x=Ve(w*w+M*M+A*A);let b=0,k=0;if(ce(y,x)>1e-7){m/=y,v/=y,g/=y,w/=x,M/=x,A/=x;const z=1+m*w+v*M+g*A;if(z>1e-5){const I=m*t+v*f+g*p;b=(I+w*t+M*f+A*p)/z,k=2*I-b}}n[a]=n[a-3]+t+k*w-b*m,n[a+1]=n[a-2]+f+k*M-b*v,n[a+2]=n[a-1]+p+k*A-b*g}}return n}const[Je,We]=ie,$e=Je*We*4,he=64,ue=32768,Kt=.8,Jt=3,Yt=6,ht=.026,Wn=.3,Gn=.012,Nn=.55,Hn=5e-4,[Kn,Jn,Yn]=me,{min:ae,max:ne,round:$t}=Math;function No(e,n,d=new Uint8Array($e),s=0){if(s<0||s+$e>d.length)throw Error("Invalid hair support destination");const c=Je;for(let u=0,i=0,o=s;u<We;u++){const h=u>0?-c:0,l=u<We-1?c:0;for(let r=0;r<c;r++,i++,o+=4){const a=r>0?i-1:i,t=r<c-1?i+1:i,f=ae(e[i],ae(e[a],e[t],e[i+h],e[i+l])+.125,ae(e[a+h],e[a+l],e[t+h],e[t+l])+.4375),p=ne(n[i],ne(n[a],n[t],n[i+h],n[i+l])-.125,ne(n[a+h],n[a+l],n[t+h],n[t+l])-.4375),m=ne(0,ae(65535,$t(f*he)+ue)),v=ne(0,ae(65535,$t(p*he)+ue));d[o]=m>>8,d[o+1]=m,d[o+2]=v>>8,d[o+3]=v}}return d}const Qn=`
uniform bool checkSupport;
uniform highp sampler2D supportA,supportB;
uniform float supportMix;
vec2 supportDepth(sampler2D sheet,ivec2 uv,float z){
  vec4 q=texelFetch(sheet,uv,0)*255.;
  return (q.rb*256.+q.ga-${ue}.)/${he}.-z;
}
vec2 supportBounds(ivec2 uv,float z){
  vec2 a=supportDepth(supportA,uv,z);
  if(supportMix<=0.)return a;
  vec2 b=supportDepth(supportB,uv,z);
  if(supportMix>=1.)return b;
  if(a.x>a.y||b.x>b.y){
    a=clamp(a,-1.,1.);
    b=clamp(b,-1.,1.);
  }
  return mix(a,b,supportMix);
}
vec4 supportSample(vec3 p){
  ivec2 uv=ivec2(p.xy);
  vec2 a=supportBounds(uv,p.z);
  vec2 b=supportBounds(uv+ivec2(1,0),p.z);
  vec2 c=supportBounds(uv+ivec2(0,1),p.z);
  vec2 e=supportBounds(uv+ivec2(1),p.z);
  vec4 lo=vec4(a.x,b.x,c.x,e.x);
  vec4 hi=-vec4(a.y,b.y,c.y,e.y);
  vec4 r=max(lo,hi);
  vec4 side=step(lo,hi)*2.-1.;
  vec4 d=clamp(r,-1.,1.);
  if(all(lessThan(r,vec4(0.))))d=r;
  else side*=1.-step(vec4(1.),abs(r));
  vec2 f=fract(p.xy);
  vec4 w=vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y);
  return vec4(mix(d.y-d.x,d.w-d.z,f.y),mix(d.z-d.x,d.w-d.y,f.x),dot(side,w),dot(d,w));
}
vec3 drapeSupport(vec3 p,float margin,float limit){
  if(p.y>1.53)return p;
  for(int pass=0;pass<${Jt};pass++){
    vec3 q=(p-vec3(${me.join(",")}))/${oe};
    if(any(lessThan(q,vec3(1.)))||any(greaterThanEqual(q,vec3(${ie.map(e=>e-2+".").join(",")}))))break;
    vec4 s=supportSample(q);
    if(s.w>=margin)break;
    float stepSize=min(limit,(margin-s.w)/max(.75,length(s.xyz)));
    p+=unitOr(s.xyz,vec3(0,1,0))*(stepSize*${oe});
  }
  return p;
}
vec3 drapeMoving(vec3 p){
  return drapeSupport(p,${Kt},${Yt}.);
}
`;function Qt({length:e=ht,margin:n=Wn,limit:d=Gn,slope:s=Nn}={}){return`
vec3 drapeSpan(vec3 a,vec3 b,out float weight){
  weight=0.;
  float lengthExcess=length(b-a)-${e};
  if(lengthExcess<=0.)return b;
  vec3 m=.5*(a+b);
  vec3 shift=drapeSupport(m,${n},2.)-m;
  float d=length(shift);
  if(d<1.e-7)return b;
  float offset=min(d,min(${d},${s}*lengthExcess));
  weight=smoothstep(0.,${Hn},offset);
  return mix(b,m,weight)+shift*(offset/d);
}
`}const Xn=Qt();function Zn(e,n,d,s,c,u){const i=Math.floor(s),o=Math.floor(c),h=s-i,l=c-o,r=[],a=[];let t=!0;for(let p=0;p<4;p++){const m=(i+(p&1)+(o+(p>>1))*Je)*4;let v=(e[m]*256+e[m+1]-ue)/he-u,g=u-(e[m+2]*256+e[m+3]-ue)/he;if(d>0){let w=(n[m]*256+n[m+1]-ue)/he-u,M=u-(n[m+2]*256+n[m+3]-ue)/he;d<1&&(v>-g||w>-M)&&(v=ne(-1,ae(1,v)),g=ne(-1,ae(1,g)),w=ne(-1,ae(1,w)),M=ne(-1,ae(1,M))),v+=(w-v)*d,g+=(M-g)*d}r[p]=ne(v,g),a[p]=g>=v?1:-1,r[p]>=0&&(t=!1)}if(!t)for(let p=0;p<4;p++)Math.abs(r[p])>=1&&(a[p]=0),r[p]=ne(-1,ae(1,r[p]));const f=p=>(1-l)*((1-h)*p[0]+h*p[1])+l*((1-h)*p[2]+h*p[3]);return[(1-l)*(r[1]-r[0])+l*(r[3]-r[2]),(1-h)*(r[2]-r[0])+h*(r[3]-r[1]),f(a),f(r)]}function eo(e,n,d,s,c,u,i){if(e[n+1]>1.53)return!1;let o=!1;for(let h=0;h<Jt;h++){const l=(e[n]-Kn)/oe,r=(e[n+1]-Jn)/oe,a=(e[n+2]-Yn)/oe;if(l<1||l>=ie[0]-2||r<1||r>=ie[1]-2||a<1||a>=ie[2]-2)break;const t=Zn(d,s,c,l,r,a);if(t[3]>=u)break;const f=Math.sqrt(t[0]*t[0]+t[1]*t[1]+t[2]*t[2]),p=oe*ae(i,(u-t[3])/ne(.75,f));if(f>1e-7)for(let m=0;m<3;m++)e[n+m]+=t[m]*p/f;else e[n+1]+=p;o=!0}return o}function Ho(e,n,d,s=d,c=0){return eo(e,n,d,s,c,Kt,Yt)}const Xt=4,re=4,K=Math.ceil((F-1)/re),Y=Xt,ut=2*Y+1,Fe=new Int16Array(ut**3).fill(-1),Ie=(e,n,d)=>((e+Y)*ut+n+Y)*ut+d+Y,Ee=new Float32Array(3*(4*Y*Y+2));for(let e=0,n=-Y;n<=Y;n++)for(let d=-Y;d<=Y;d++){const s=Y-Math.abs(n)-Math.abs(d);if(!(s<0))for(const c of s?[-s,s]:[0]){Fe[Ie(n,d,c)]=e;const u=Math.hypot(n,d,c);Ee.set([n/u,d/u,c/u],3*e++)}}function Ko(){return Ee.slice()}function to(e,n,d,s,c){const u=Math.abs(e)+Math.abs(n)+Math.abs(d);if(!(u>0&&Number.isFinite(u)))throw Error("Invalid hair view direction");const i=e<0?-1:1,o=n<0?-1:1,h=d<0?-1:1,l=Y*Math.abs(e)/u,r=Y*Math.abs(n)/u;let a=Math.floor(l),t=Math.floor(r);a+t>=Y&&(a?a--:t--);const f=l-a,p=r-t,m=Y-a-t;f+p>1&&m>1?(s[0]=Fe[Ie(i*(a+1),o*(t+1),h*(m-2))],c[0]=f+p-1,c[1]=1-p,c[2]=1-f):(s[0]=Fe[Ie(i*a,o*t,h*m)],c[0]=Math.max(0,1-f-p),c[1]=f,c[2]=p),s[1]=Fe[Ie(i*(a+1),o*t,h*(m-1))],s[2]=Fe[Ie(i*a,o*(t+1),h*(m-1))]}function no(e,n){return e?.resolution===Xt&&e.blockSize===re&&e.blocksPerFiber===K&&e.directions instanceof Float32Array&&e.directions.length===Ee.length&&e.directions.every((d,s)=>d===Ee[s])&&e.masks instanceof Uint32Array&&e.masks.length===Ee.length/3*Math.ceil(n*K/32)}function Ye(e){let n=Math.imul(e+1,2654435761);return n=Math.imul(n^n>>>16,2246822519),((n^n>>>13)>>>0)/4294967296}function Jo(e,n){const{path:d,tipLengths:s,layout:c}=e??{},u=n*K;return d instanceof Float32Array&&d.length===8*F*Math.ceil(n/8)*4&&s instanceof Float32Array&&s.length===n&&["risks","error","body","round"].every(i=>c?.[i]instanceof Uint8Array&&c[i].length===u)&&Number.isInteger(c.capacity)&&c.capacity>=2*u&&c.capacity<=4*u}const oo={length:.02,margin:.8,limit:.014,slope:.55};function ro(e,n){const d=e.length/B,s=new Uint8Array(d*K);for(let c=0;c<d;c++)for(let u=1,i=c*B+3;u<F;u++,i+=3){const o=c*K+Math.floor((u-1)/re);if(s[o]||Math.min(e[i-2],e[i+1])>1.49)continue;const h=e[i]-e[i-3],l=e[i+1]-e[i-2],r=e[i+2]-e[i-1],a=h*h+l*l+r*r;if(a<.012*.012)continue;const t=Math.max(e[i-1],e[i+2])>0,f=a>=.024*.024;if(!t&&!f)continue;const p=t?.012:.024;(t&&f||!n?.gap||n.gap(e[i-3],e[i-2],e[i-1])<=p||n.gap(e[i],e[i+1],e[i+2])<=p)&&(s[o]=1)}return s}const io=.065,ao=.017,so=Qt(oo)+`
vec3 guardTip(vec3 p,vec3 prev,float restLength){
  float d=length(p-prev);
  float excess=d-max(${io},4.*restLength);
  if(excess<=0.)return p;
  vec3 goal=drapeMoving(mix(prev,p,restLength/d));
  return mix(p,goal,smoothstep(0.,${ao},excess));
}
`;function co(e,n,d,s){const{out:c,ids:u}=e,i=ro(c,n),o=new Uint8Array(i.length),h=new Uint8Array(i.length),l=new Uint8Array(i.length);let r=0;for(let a=0;a<u.length;a++){const t=d?.frames.kinds?.[s[a]],f=t==="curl"||t==="braid"||t==="wave";for(let p=0;p<K;p++){const m=a*K+p,v=p*re;let g=0;for(let w=v;w<v+re&&w+2<F;w+=2){const M=a*B+w*3,A=c[M+6]-c[M],y=c[M+7]-c[M+1],x=c[M+8]-c[M+2],b=c[M+3]-c[M],k=c[M+4]-c[M+1],z=c[M+5]-c[M+2],I=Math.min(1,Math.max(0,(A*b+y*k+x*z)/(A*A+y*y+x*x||1))),C=(b-A*I)**2+(k-y*I)**2+(z-x*I)**2;g=Math.max(g,C),Math.min(c[M+1],c[M+4],c[M+7])<=1.55&&(h[m]=1)}o[m]=Math.min(255,Math.ceil(Math.sqrt(g)*1e4+Ye(m)*3)),f&&g>16e-7&&(l[m]=1),r+=i[m]?4:2}}return{risks:i,error:o,body:h,round:l,capacity:r}}function lo(e,n,d,s,c){const u=s+3*Math.max(0,c-1),i=s+3*Math.min(F-1,c+1),o=d[i]-d[u],h=d[i+1]-d[u+1],l=d[i+2]-d[u+2],{normals:r,binormals:a,tangents:t}=e,f=n*3;let p=o*r[f]+h*r[f+1]+l*r[f+2],m=o*a[f]+h*a[f+1]+l*a[f+2];const v=o*t[f]+h*t[f+1]+l*t[f+2],g=Math.abs(p)+Math.abs(m)+Math.abs(v);if(g>1e-10?(p/=g,m/=g):(p=0,m=0),v<0&&g>1e-10){const w=p;p=(1-Math.abs(m))*(p<0?-1:1),m=(1-Math.abs(w))*(m<0?-1:1)}return Math.round((p+1)*1023)+2048*Math.round((m+1)*1023)}function fo(e,n,d,s){const{out:c,ids:u}=e,i=u.length,o=co(e,s,n,d),h=new Float32Array(8*F*Math.ceil(i/8)*4),l=new Float32Array(i);for(let r=0;r<i;r++){const a=d[r],t=(r+1)*B-3;l[r]=Math.hypot(c[t]-c[t-3],c[t+1]-c[t-2],c[t+2]-c[t-1]);for(let f=0;f<F;f++){const p=(r*F+f)*4;Oe(n.frames,a*F+f,c,r*B+f*3,h,p),h[p+3]=lo(n.frames,a*F+f,c,r*B,f)}}return{path:h,tipLengths:l,layout:o}}function Ge(e,n,d=!1,s){s??=new Float32Array(e*n*(d?4:1));const c=new gt(s,e,n,d?He:Ue,Ke);return c.needsUpdate=!0,c}const ze=1<<20,po=.23,ho=.75;function uo({exposure:e,fiberLocks:n,rig:d},s){if(!no(e,n.length))throw Error("Invalid fitted exposure masks");const{masks:c}=e,u=d.parent.length,i=n.length*K,o=Math.ceil(i/32),h=Ge(512,Math.ceil((s?.capacity??i)/512)),l=Ge(K,u),r=h.image.data,a=l.image.data,t=new Uint32Array(a.length*8),f=new Uint32Array(u);for(const D of n)f[D]++;const p=new Int16Array(3),m=new Float32Array(3),v=new Float32Array(8);let g=-2,w=-2,M=-2,A=-1,y=!1,x=0,b=0,k=0,z=0;function I(D,E,O,j,T){x=b=k=z=0,t.fill(0);let U=-1;for(let R=0;R<o;R++){const L=D<0?0:c[D*o+R],q=E<0?0:c[E*o+R],S=O<0?0:c[O*o+R];for(let P=L|q|S;P;P&=P-1){const $=P&-P,_=R*32+31-Math.clz32($),V=_/K|0,N=(L&$?1:0)|(q&$?2:0)|(S&$?4:0);U!==V&&(b++,U=V);const G=_*8+N;if(k++,!j&&s?.round?.[_])r[x++]=G+ze*7,r[x++]=G+ze*8,T&&s.risks[_]&&z++;else if(T&&s?.risks[_]){z++;const J=j?4:2;for(let Q=0;Q<J&&!(J===4&&_%K===K-1&&Q===3);Q++)r[x++]=G+ze*(3+Q)}else j&&s&&(s.error[_]>j||T&&s.body[_])?(r[x++]=G+ze,r[x++]=G+ze*2):r[x++]=G;const H=n[V]*K+_%K;t[H*8+N]++}}h.needsUpdate=!0}function C(D,E,O,j=0,T=!1){to(D,E,O,p,m);const U=Math.max(m[0],m[1],m[2]);for(let S=0;S<3;S++)m[S]=Le.smoothstep(m[S]/U,po,ho),m[S]||(p[S]=-1);const R=p[0],L=p[1],q=p[2];if(R!==g||L!==w||q!==M||j!==A||T!==y)I(R,L,q,j,T),g=R,w=L,M=q,A=j,y=T;else if(m[0]===v[1]&&m[1]===v[2]&&m[2]===v[4])return x;for(let S=1;S<=7;S++)v[S]=Math.max(S&1?m[0]:0,S&2?m[1]:0,S&4?m[2]:0);for(let S=0;S<a.length;S++){let P=0;for(let $=1;$<=7;$++)P+=t[8*S+$]*v[$];a[S]=P/(f[S/K|0]||1)}return l.needsUpdate=!0,x}return{drawList:h,represented:l,influence:v,select:C,get fiberCount(){return b},get blockCount(){return k},get bendCount(){return z}}}function mo(e,n,d,s){const{rig:c,fiberLocks:u}=e,i=u.length,{path:o,tipLengths:h,layout:l}=e.bindings??fo(n,c,u,d),r=uo(e,l),a=Ge(8*F,Math.ceil(i/8),!0,o),t=Ge(256,Math.ceil(i/256),!0),f=t.image.data;for(let g=0;g<i;g++)f[g*4]=u[g],f[g*4+1]=Ye(g+9847)+(n.ids[g]>=s?2:0),f[g*4+3]=h[g];const p=new _t,m=[];for(let g=1;g<=re;g++){const w=g*2;m.push(w-2,w-1,w,w-1,w+1,w)}p.setIndex(m),p.setDrawRange(0,re*6),p.setAttribute("position",new Z(new Float32Array(2*(re+1)*3),3)),p.instanceCount=0;function v(g){for(let w=0;w<i;w++)f[w*4+2]=g[n.ids[w]];t.needsUpdate=!0}return{geometry:p,texture:a,updateDye:v,selection:r,step:re,maps:{fiberInfo:t,drawList:r.drawList,represented:r.represented}}}function go({fiberLocks:e,rig:{frames:n,parent:d}},{ids:s,inner:c,out:u}){const i=new Float32Array(s.length),o=new Int32Array(d.length).fill(-1);for(let l=0;l<s.length;l++){const r=e[l],a=l*B,t=a+B-3,f=(r+1)*B-3,p=Math.hypot(u[t]-n.centers[f],u[t+1]-n.centers[f+1],u[t+2]-n.centers[f+2]),m=u[t+2]>.067&&u[t+1]>1.485,v=u[a+23]>.064&&Math.abs(u[a+21])<.077,g=Math.abs(u[a])<.018&&u[a+1]>1.685;let w=!1;for(let M=a+9;M<=t&&!(u[M+1]<1.536);M+=3)if(u[M+1]<1.605&&Math.abs(Math.abs(u[M])-.076)<.014&&u[M+2]>.019){w=!0;break}i[l]=Ye(l)*.68+(c?.[l]?0:.24)+Math.min(.15,p*6)+(m?.23:0)+(g?.11:0)+(v?.17:0)+(w?.23:0),(o[r]===-1||i[l]>i[o[r]])&&(o[r]=l)}for(const l of o)l>=0&&(i[l]+=2);const h=Uint16Array.from(s,(l,r)=>r);return h.sort((l,r)=>i[r]-i[l]||l-r),h.slice(0,Math.min(s.length,8e3))}function vo(e,n,d){let s=0,c=0;for(let u=1,i=n*B+3;u<F;u++,i+=3){const o=.5*(e[i+1]+e[i-2]);if(o>=1.53)continue;const h=e[i]-e[i-3],l=e[i+1]-e[i-2],r=e[i+2]-e[i-1],a=h*h+l*l+r*r;let t=a*Math.min(1,(1.53-o)/.22)*(u===F-1?1.2:1);if(d?.gap&&a>=ht*ht){const f=d.gap(e[i-3],e[i-2],e[i-1]),p=d.gap(e[i],e[i+1],e[i+2]);t*=Math.max(1,Math.min(3,(f-p)/.004))}t>s&&(s=t,c=u)}return c}function yo(e,n,d){const s=go(e,n),c=s.length,u=new Float32Array(Math.ceil(c/4)*4*F*4),i=new Uint8Array(c),o=new Float32Array(c*2),h=new Float32Array(c);for(let t=0;t<c;t++){const f=s[t],p=e.fiberLocks[f];i[t]=vo(n.out,f,d),o[2*t]=p,o[2*t+1]=Ye(f+9847);for(let m=0;m<F;m++){const v=(t*F+m)*4;Oe(e.rig.frames,p*F+m,n.out,f*B+m*3,u,v),u[v+3]=m}}const l=new gt(u,F*4,Math.ceil(c/4),He,Ke);l.needsUpdate=!0;const r=new _t,a=[];for(let t=1;t<=F;t++){const f=2*t;a.push(f-2,f-1,f,f-1,f+1,f)}return r.setIndex(a),r.setDrawRange(0,6*(F-1)),r.setAttribute("position",new Z(new Float32Array(2*(F+1)*3),3)),r.setAttribute("detail",new it(o,2)),r.setAttribute("spanEnd",new it(i,1)),r.setAttribute("dyeWeight",new it(h,1)),r.instanceCount=c,{geometry:r,texture:l,order:s,hasSpans:i.some(Boolean)}}function wo({cards:e,rig:{frames:n}}){const{positions:d,indices:s,uv:c,lockIds:u,stations:i}=e,o=u.length,h=new vn,l=new Float32Array(o*4),r=l.slice(),a=l.slice(),t=new Float32Array(o*3),f=new Float32Array(o*3);for(let p=0;p<o;p++)Oe(n,u[p]*F+i[p],d,p*3,l,4*p),l[4*p+3]=i[p];for(const{first:p,count:m,columns:v,tile:g}of e.cards){let w=0;for(let A=p;A<p+m;A+=v){const y=4*A,x=4*(A+v-1);for(let b=A;b<A+v;b++){const k=A===p?b:b-v,z=A+v>=p+m?b:b+v;for(let I=0;I<4;I++)r[4*b+I]=l[4*k+I],a[4*b+I]=l[4*z+I],I<3&&(t[3*b+I]=l[x+I]-l[y+I])}w+=Math.hypot(t[3*A],t[3*A+1],t[3*A+2])}const M=Math.min(120,Math.max(3,w*v/m/32e-5));for(let A=p;A<p+m;A++)f[3*A]=(A-p)%v/(v-1),f[3*A+1]=M,f[3*A+2]=Le.clamp((c[2*A+1]*g.size-g.y)/g.h,0,1)}return h.setAttribute("position",new Z(d,3)),h.setAttribute("uv",new Z(c,2)),h.setAttribute("lockId",new Z(u,1)),h.setAttribute("path",new Z(l,4)),h.setAttribute("prevPath",new Z(r,4)),h.setAttribute("nextPath",new Z(a,4)),h.setAttribute("rail",new Z(t,3)),h.setAttribute("strip",new Z(f,3)),h.setAttribute("dyeWeight",new Z(new Float32Array(o),1)),h.setIndex(new Z(s.slice(),1).setUsage(yn)),h}function xo(e,n,d,s){const{fiberLocks:c,rig:{parent:u},cards:{lockIds:i}}=e,o=new Uint32Array(u.length),h=new Float32Array(u.length);for(const t of c)o[t]++;let l=null,r,a;return t=>{const f=t.guideWidths;if(f?!a||f.some((y,x)=>y!==a[x]):a){const y=s.maps?.fiberInfo,x=y??s.geometry.attributes.detail,b=y?y.image.data:x.array;for(let k=0;k<(s.order?.length??c.length);k++){const z=s.order?.[k]??k;b[k*(y?4:2)]=an(c[z],f?.[n.ids[z]])}x.needsUpdate=!0,a=f?.slice()}const p=pn(t),m=un(t);if((m?r&&m.every((y,x)=>r[x]===y):!r)&&l&&p.every((y,x)=>l[x]===y))return;l=p,r=m,h.fill(0);const g=mn(e,n,m);for(let y=0;y<c.length;y++)h[c[y]]+=p[n.ids[y]];for(let y=0;y<h.length;y++)h[y]=zt(h[y]/(o[y]||1),g?.[y]);const w=d.attributes.dyeWeight,M=s.geometry.attributes.dyeWeight;for(let y=0;y<w.count;y++)w.array[y]=h[i[y]];w.needsUpdate=!0;const A=m?p.map((y,x)=>zt(y,m[x])):p;if(s.updateDye)return s.updateDye(A);for(let y=0;y<M.count;y++)M.array[y]=A[n.ids[s.order[y]]];M.needsUpdate=!0}}function bo(e,n){const d=e.cards,s=n.index,c=Uint32Array.from(d,(h,l)=>l),u=c.slice(),i=new Float32Array(d.length),o=new Bt;return(h,l,r)=>{const a=o.multiplyMatrices(l.matrixWorldInverse,h.matrixWorld).elements;for(let f=0;f<d.length;f++){const p=d[f].lock*B;let m=0;for(let v=3;v<F;v+=5){const g=p+v*3;m+=a[2]*r[g]+a[6]*r[g+1]+a[10]*r[g+2]}i[f]=m}if(c.sort((f,p)=>i[f]-i[p]||f-p),c.every((f,p)=>f===u[p]))return;let t=0;for(let f=0;f<d.length;f++){const{indexStart:p,indexCount:m}=d[c[f]];for(let v=0;v<m;v++)s.array[t++]=e.indices[p+v]}u.set(c),s.needsUpdate=!0}}const wt=`
uniform sampler2D framesMap,skinRadius;
uniform highp sampler3D bodyField;
uniform bool checkBody,checkScalp;
uniform vec3 skinOrigin,fieldOrigin,fieldSize;
${On}

vec3 unitOr(vec3 v,vec3 fallbackAxis){
  float d=dot(v,v);
  return d>1.e-14?v*inversesqrt(d):fallbackAxis;
}

${Qn}
#ifdef GAME_POSE
// The baked clip has its own support for each posed key. Referencing
// the static editor field here would also require an unbound 3D sampler.
vec3 drape(vec3 p){return checkSupport?drapeMoving(p):p;}
#else
float gap(vec3 q){return (textureLod(bodyField,q,0.).r*255.-128.)*.0005;}
vec3 drape(vec3 p){
  if(checkSupport)return drapeMoving(p);
  if(!checkBody||p.y>1.53)return p;
  vec3 h=1./fieldSize;
  for(int pass=0;pass<3;pass++){
    vec3 q=((p-fieldOrigin)/${oe}+.5)*h;
    if(any(lessThan(q,h))||any(greaterThan(q,1.-h)))break;
    float d=gap(q);
    if(d>=.0059)break;
    vec3 g=vec3(gap(q+vec3(h.x,0,0))-gap(q-vec3(h.x,0,0)),
                gap(q+vec3(0,h.y,0))-gap(q-vec3(0,h.y,0)),
                gap(q+vec3(0,0,h.z))-gap(q-vec3(0,0,h.z)));
    float r=length(g);
    p+=r<1.e-6?vec3(0,.012,0):g/r*min(.025,(.006-d)*min(1.4,.012/r));
  }
  return p;
}
#endif
${fn}
vec3 clearSurface(vec3 p,float station){
  if(station<.5)return p;
  p=drape(p);
  vec3 r=p-skinOrigin;
  float len=length(r);
  if(!checkScalp||len>.2||len<1.e-6||r.y<-.135)return p;
  float clearance=mix(.00055,.0028,smoothstep(0.,4.,station));
  return projectScalp(p,r,len,clearance);
}
vec3 deformed(vec4 point, int lock, out mat3 basis){
  #ifdef GAME_POSE
  vec3 center,widthAxis;
  samplePose(lock,int(point.w),center,basis,widthAxis);
  vec3 p=center+widthAxis*point.x+basis[1]*point.y+basis[2]*point.z;
  #else
  ivec2 texel=ivec2(int(point.w)*3,lock);
  vec4 n=texelFetch(framesMap,texel,0);
  vec4 b=texelFetch(framesMap,texel+ivec2(1,0),0);
  vec4 t=texelFetch(framesMap,texel+ivec2(2,0),0);
  basis=mat3(cross(b.xyz,t.xyz),b.xyz,t.xyz);
  vec3 p=vec3(n.w,b.w,t.w)+n.xyz*point.x+b.xyz*point.y+t.xyz*point.z;
  #endif
  return clearSurface(p,point.w);
}
`,xt=`
${Ut}
uniform vec3 tint,accent,sun;
uniform vec4 finish;
uniform float power,density;
uniform bool showLocks;
vec3 palette(float id){
  return .52+.45*cos(id*2.39996+vec3(0.,2.1,4.2));
}
`,Zt=`
${gn}
uniform sampler2D arcMap;
uniform vec2 rootSpan;
uniform vec3 rootDye;
vec3 pigment(float t,float weight,int id,int j,float bend,float seed){
  // Negative span preserves the original accent ramp. With guide paint,
  // unpack both the length and accent from the existing weight channel.
  if(rootSpan.x<0.)return mix(tint,accent,weight*smoothstep(.14,.44,t));
  vec2 span=rootSpan;
  if(weight<0.){
    float code=-weight-1.;
    span.x=floor(code/4096.)*(.12/4095.);
    weight=mod(code,4096.)/4095.;
  }
  if(span.x==0.)return mix(tint,accent,weight);
  float arc=texelFetch(arcMap,ivec2(j,id),0).r;
  if(bend>0.)arc=mix(arc,texelFetch(arcMap,ivec2(max(0,j-1),id),0).r,.5*bend);
  float grow=hairGrowth(span,arc,float(id),seed);
  return hairPigment(tint,accent,weight,rootDye,grow);
}
`,en=`
attribute float lockId;
attribute vec4 path;
attribute vec3 strip;
varying vec2 ribbon;
varying vec2 texcoord;
`,tn=`
varying vec3 illumination;
varying vec4 materialData;
varying float backing,residual;
`,Et=`
${wt}
${en}
${tn}
${xt}
${Zt}
uniform sampler2D visibilityMap,sheenMap;
#ifdef SECTIONS
uniform sampler2D represented;
#endif
#ifdef GAME_POSE
attribute vec3 bakedTangent;
#else
attribute vec4 prevPath,nextPath;
#endif
attribute vec3 rail;
attribute float dyeWeight;
void main(){
  int id=int(lockId);
  mat3 basis,tmp;
  vec3 p=deformed(path,id,basis);
  #ifndef GAME_POSE
  vec3 p0=deformed(prevPath,id,tmp);
  vec3 p1=deformed(nextPath,id,tmp);
  #endif
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  vec3 v=isOrthographic?vec3(0,0,1):normalize(-mv.xyz);
  vec3 l=mat3(viewMatrix)*sun;
  mat3 frame=mat3(modelViewMatrix)*basis;
  vec3 width=unitOr(frame*rail,frame[0]);
  vec3 radial=unitOr(mat3(modelViewMatrix)*vec3(p.x,max(.0,p.y-1.61),p.z-.01),frame[1]);
  #ifdef GAME_POSE
  vec3 dir=unitOr(frame*bakedTangent,frame[2]);
  #else
  vec3 dir=unitOr(mat3(modelViewMatrix)*(p1-p0),frame[2]);
  #endif
  vec3 tangent=unitOr(mix(frame[2],dir,.56),frame[2]);
  vec4 vis=texelFetch(visibilityMap,ivec2(int(path.w),id),0);
  float reach=hairDirectionalVisibility(vis,l,frame[0],frame[1]);
  vec4 silk=texelFetch(sheenMap,ivec2(int(path.w),id),0);
  tangent=hairSheenTangent(silk,frame,tangent);
  reach=hairSheenVisibility(silk,reach);
  // Evaluate the broad lobes once at each deformed rail station. The
  // atlas can still tilt a highlight within a lock. The signed slope of
  // the longitudinal lobe is proportional to -h * dh/d(width).
  #ifdef SECTIONS
    // A station on a block boundary sees the average of its two spans.
    // Remove that share from the card to avoid doubling the fringe.
    int q=int(path.w);
    float incoming=texelFetch(represented,ivec2(max(q-1,0)/${re},id),0).r;
    float outgoing=texelFetch(represented,ivec2(min(q,${F-2})/${re},id),0).r;
    float missing=1.-.5*(incoming+outgoing);
    // Even a fully exposed section only supplies the real fine hairs.
    // Preserve the virtual children carried by the atlas on thin locks.
    float shaft=smoothstep(.19,.43,strip.z);
    residual=mix(missing*missing,.48+.52*missing,shaft);
  #else
    residual=1.;
  #endif
  float seed=fract(.61803399*lockId);
  illumination=hairLighting(pigment(strip.z,dyeWeight,id,int(path.w),0.,.5),tangent,radial,v,l,
    finish.y,finish.z,finish.w,strip.z,seed,silk.b,.5,reach);
  vec3 h=.5*(l+v);
  float slope=-dot(h,tangent)*dot(h,width-tangent*dot(tangent,width));
  materialData=vec4(lockId,dot(radial,v),clamp(4.*slope,-1.,1.)*finish.y,seed);
  // The rear part and nape have very few overlapping layers. Preserve
  // their optical mass when replacing the full groom by selected fibers.
  // Bind in rest space so a swing cannot change a lock's coverage.
  backing=smoothstep(.004,.073,-position.z)*(1.-smoothstep(.055,.125,abs(position.x)));
  texcoord=uv;ribbon=strip.xy;
}
`,qt=`
${xt}
${tn}
uniform sampler2D coverageMap,flowMap;
uniform float opticalScale;
varying vec2 texcoord;
varying vec2 ribbon;
float strandRandom(float x){
  float v=fract(x*.1031);
  v*=v+33.33;
  return fract(v*(v+v));
}
float grain(float u){
  float i=floor(u);
  return mix(strandRandom(i),strandRandom(i+1.),smoothstep(.06,.94,fract(u)))-.5;
}
void main(){
  vec4 data=texture2D(coverageMap,texcoord);
  vec4 flow=texture2D(flowMap,texcoord);
  // Break up the low-frequency coverage with fine flow-aligned grain.
  // Attenuate above Nyquist instead of letting it crawl during motion.
  float u=ribbon.x*ribbon.y+materialData.w*99.;
  float footprint=fwidth(u);
  float stripe=grain(u)*(1.-smoothstep(.55,1.3,footprint))+
      .85*grain(.38*u)*(1.-smoothstep(1.35,3.,footprint))+
      .46*grain(.13*u)*(1.-smoothstep(3.,7.,footprint));
  float edge=min(ribbon.x,1.-ribbon.x);
  float weight=smoothstep(0.,.19-.10*backing,edge)*smoothstep(0.,.018,data.g);
  // Suppress the reverse curtain where two layers coincide in projection.
  // Leave loose tips visible through gaps in the foreground.
  float facing=materialData.y;
  weight*=mix(.32+.68*smoothstep(-.52,.08,facing),1.,smoothstep(.58,.91,data.g));
  float opacity=hairCoverage(min(data.r,254./255.),data.g,flow.a,density*opticalScale*residual)*weight;
  // Resolve solid interiors with depth even on single-sample targets.
  // Smoothly approach opacity one at the transition into the core.
  const float opaqueAt=.92;
  #ifdef SOLID
    if(opacity<opaqueAt)discard;
    opacity=1.;
  #else
    if(opacity>=opaqueAt)discard;
    // Additional blended layers stay out of the opaque depth pass.
    float fill=backing*(1.-smoothstep(.68,.99,data.g));
    #ifdef SECTIONS
      float shaft=smoothstep(.19,.39,data.g)*(1.-smoothstep(.68,.89,data.g));
      opacity=1.-pow(1.-opacity,1.+.45*fill+.90*shaft);
    #else
      opacity=1.-pow(1.-opacity,1.+3.4*fill);
    #endif
    if(opacity<.003)discard;
    // Fine grain must never promote isolated texels to depth writers.
    opacity+=opacity*(1.-opacity)*stripe*.71;
    opacity=mix(opacity,1.,smoothstep(.84,opaqueAt,opacity));
  #endif
  float tilt=materialData.z*(flow.r-.5)*flow.b;
  vec3 c=illumination*(1.+.035*(data.b-.5)+.18*(data.a-.5)+.065*(flow.a-.5)+.32*tilt);
  gl_FragColor=vec4(showLocks?palette(materialData.x):c*power*max(.28,1.+.64*stripe),opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,ko=`
${wt}
${xt}
${Zt}
#ifdef SECTIONS
${so}
#else
${Xn}
#endif
uniform sampler2D visibilityMap,sheenMap;
#ifdef GAME_POSE
uniform highp usampler2D detailPath;
uniform vec3 pathScale;
vec4 fineSample(ivec2 coord){
  uvec4 v=texelFetch(detailPath,coord,0);
  vec2 slope=vec2(float(v.w&255u),float(v.w>>8u));
  vec2 code=floor(slope*(2046./255.)+.5);
  return vec4((vec3(v.xyz)-32768.)*pathScale,code.x+2048.*code.y);
}
#else
uniform sampler2D detailPath;
vec4 fineSample(ivec2 coord){return texelFetch(detailPath,coord,0);}
#endif
uniform float viewportHeight,detailCount;
#ifdef SECTIONS
uniform sampler2D drawList,fiberInfo;
uniform float influence[8];
uniform float curveDetail;
uniform int detailStride;
vec3 decodeTangent(float bits){
  vec2 v=vec2(mod(bits,2048.),floor(bits/2048.))/1023.-1.;
  vec3 t=vec3(v,1.-abs(v.x)-abs(v.y));
  t.xy-=clamp(-t.z,0.,1.)*sign(t.xy);
  return normalize(t);
}
#else
attribute vec2 detail;
attribute float dyeWeight,spanEnd;
#endif
varying vec4 strandColor;
varying vec2 edgeRadius;
void main(){
  #ifdef SECTIONS
    int code=int(texelFetch(drawList,ivec2(gl_InstanceID%512,gl_InstanceID/512),0).r);
    int lane=code>>20;
    int section=(code&1048575)/8;
    int fiber=section/${K};
    int start=(section%${K})*${re};
    int row=gl_VertexID/2;
    // Lane 0 uses the current zoom stride. Lanes 1 and 2 preserve a
    // sharp bend at distance. Lanes 3..6 can bend each span over cloth.
    // Lanes 7..8 interpolate the most curved visible sections up close.
    bool midpoint=false;
    if(lane>=3){
      start+=(lane>=7?lane-7:lane-3)*(2/detailStride);
      midpoint=row%2==1&&start+row/2<${F-1};
      row=(row+1)/2;
    }else if(lane>0)start+=(lane-1)*2;
    else row*=detailStride;
    int j=min(${F-1},start+row);
    vec4 info=texelFetch(fiberInfo,ivec2(fiber%256,fiber/256),0);
    vec2 detail=vec2(info.x,fract(info.y));
    float dyeWeight=info.z;
    int id=int(info.x);
    float radiusScale=info.y>=2.?.15:1.;
    ivec2 base=ivec2((fiber%8)*${F},fiber/8);
  #else
    float radiusScale=1.;
    int id=int(detail.x),row=gl_VertexID/2;
    int split=checkSupport && spanEnd>0.?int(spanEnd):${F};
    int j=min(${F-1},row>split?row-1:row);
    // Four centerlines per row, keeping this within WebGL2 texture limits.
    ivec2 base=ivec2((gl_InstanceID%4)*${F},gl_InstanceID/4);
  #endif
  mat3 basis,tmp;
  float bend=0.;
  #ifdef SECTIONS
    vec4 knot=fineSample(base+ivec2(j,0));
    vec3 p=deformed(vec4(knot.xyz,float(j)),id,basis);
    mat3 frame=mat3(modelViewMatrix)*basis;
    vec3 dir=normalize(frame*decodeTangent(knot.w));
    if(midpoint||(checkSupport&&j==${F-1})){
      vec4 q=fineSample(base+ivec2(j-1,0));
      vec3 p0=deformed(vec4(q.xyz,float(j-1)),id,tmp);
      if(checkSupport&&j==${F-1})p=guardTip(p,p0,info.w);
      if(midpoint){
        if(lane>=7){
          // Cubic Hermite at one half using the two baked tangents.
          // Neither endpoint moves. Clamp the bulge across hard folds.
          vec3 a=tmp*decodeTangent(q.w),b=basis*decodeTangent(knot.w);
          vec3 delta=p-p0;
          float len=length(delta);
          vec3 offset=(a-b)*min(.003,.125*len);
          p=clearSurface(.5*(p0+p)+curveDetail*offset,float(j)-.5);
          vec3 mid=1.5*delta-.25*len*(a+b);
          dir=unitOr(mat3(modelViewMatrix)*mid,dir);
          bend=1.;
        }else{
          vec3 chord=unitOr(mat3(modelViewMatrix)*(p-p0),dir);
          p=drapeSpan(p0,p,bend);
          dir=unitOr(mix(dir,chord,bend),dir);
        }
      }
    }
  #else
    vec3 p=deformed(texelFetch(detailPath,base+ivec2(j,0),0),id,basis);
    vec3 p0=deformed(texelFetch(detailPath,base+ivec2(max(0,j-1),0),0),id,tmp);
    vec3 p1=deformed(texelFetch(detailPath,base+ivec2(min(${F-1},j+1),0),0),id,tmp);
    if(row==split && split<${F}){
      vec3 endpoint=p;
      p=drapeSpan(p0,endpoint,bend);
      p1=mix(p1,endpoint,bend);
    }
    mat3 frame=mat3(modelViewMatrix)*basis;
    vec3 dir=unitOr(mat3(modelViewMatrix)*(p1-p0),frame[2]);
  #endif
  vec4 mv=modelViewMatrix*vec4(p,1.);
  vec3 v=isOrthographic?vec3(0,0,1):normalize(-mv.xyz);
  vec3 l=mat3(viewMatrix)*sun;
  vec3 side=unitOr(cross(dir,v),frame[0]);
  float t=(float(j)-.5*bend)/${F-1}.;
  float px=.5*viewportHeight*projectionMatrix[1][1]/(isOrthographic?1.:max(.001,-mv.z));
  // Only the integer part identifies the lock for motion, dye and light.
  float localWidth=fract(detail.x)*2.56;
  if(localWidth>0.)radiusScale*=localWidth;
  float radius=finish.x*radiusScale*px*hairStrandTaper(t);
  float edge=(gl_VertexID%2==0?-1.:1.)*(radius+.72);
  edgeRadius=vec2(edge,radius);
  mv.xyz+=side*(edge/px);
  gl_Position=projectionMatrix*mv;
  vec4 vis=texelFetch(visibilityMap,ivec2(j,id),0);
  float reach=hairDirectionalVisibility(vis,l,frame[0],frame[1]);
  vec3 normalVS=unitOr(mat3(modelViewMatrix)*vec3(p.x,max(.0,p.y-1.61),p.z-.01),frame[1]);
  vec3 tangent=unitOr(mix(frame[2],dir,.58),dir);
  vec4 silk=texelFetch(sheenMap,ivec2(j,id),0);
  tangent=hairSheenTangent(silk,frame,tangent);
  reach=hairSheenVisibility(silk,reach);
  float seed=mix(fract(float(id)*.61803399),detail.y,.4);
  vec3 c=hairLighting(pigment(t,dyeWeight,id,j,bend,detail.y),tangent,normalVS,v,l,
    finish.y,finish.z,finish.w,t,seed,silk.b,.76,reach);
  float facing=dot(normalVS,v);
  #ifdef SECTIONS
    float fade=influence[code%8];
    float opacity=mix(.28,1.,smoothstep(-.42,.28,facing));
    opacity*=mix(smoothstep(-.08,.2,facing),1.,smoothstep(.15,.42,t));
    opacity=mix(opacity,1.,smoothstep(.53,.84,t));
  #else
    float fade=smoothstep(0.,max(1.,detailCount*.15),detailCount-float(gl_InstanceID));
    float opacity=mix(.18+.82*smoothstep(-.44,.09,facing),1.,smoothstep(.54,.86,t));
  #endif
  float fiberGain=mix(.46,1.77,detail.y);
  strandColor=vec4(showLocks?palette(float(id)):power*c*fiberGain,fade*opacity*hairStrandOpacity(t,seed));
}
`,Mo=`
varying vec4 strandColor;
varying vec2 edgeRadius;
void main(){
  float r=edgeRadius.y;
  float coverage=clamp(min(2.*r,r+.72-abs(edgeRadius.x))/1.44,0.,1.);
  gl_FragColor=vec4(strandColor.rgb,coverage*strandColor.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,Ao=`
${wt}
${en}
void main(){
  mat3 basis;
  vec3 p=deformed(path,int(lockId),basis);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  texcoord=uv;ribbon=strip.xy;
}
`,So=`
#include <common>
#include <packing>
${Ut}
uniform sampler2D coverageMap;
uniform float density;
varying vec2 texcoord;
varying vec2 ribbon;
void main(){
  vec4 data=texture2D(coverageMap,texcoord);
  float edge=min(ribbon.x,1.-ribbon.x);
  // Threshold in shadow texels, independent of the viewing camera.
  // The existing PCF filter integrates a thin lock into a partial shadow.
  float alpha=hairCoverage(data.r,data.g,.5,density)*smoothstep(0.,.22,edge);
  float mask=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(alpha<.23+.66*mask)discard;
  gl_FragColor=packDepthToRGBA(gl_FragCoord.z);
}
`;function pe(e,n,d,s=He,c=xn){const u=new gt(e,n,d,s,c);return u.needsUpdate=!0,u}function Ot(e,n){const d=pe(e[n],e.size,e.size);return d.magFilter=d.minFilter=lt,e.mips?.length&&(d.mipmaps=[e,...e.mips].map(s=>({data:s[n],width:s.size,height:s.size})),d.minFilter=An,d.anisotropy=4),d}function zo(e){const n=e.centers.slice(),d=new Float32Array(n.length/3),s=new Float32Array(d.length*12),c=pe(s,3*F,d.length/F,He,Ke);let u=null,i=e;function o(l,r){const{normals:a,binormals:t,tangents:f,centers:p}=i=l,m=r instanceof Uint8Array;let v=0;for(let g=0,w=0,M=0;g<p.length;g+=3,w+=12,M++){const A=r?r[M]*(m?Ht/255:1):0;if(M%F===0)v=0;else if(l!==e){const y=e.kinds[M/F|0];if(y!=="curl"&&y!=="braid"){let x=0;for(let b=g;b<g+3;b++)x+=(f[b]-f[b-3])*(a[b]+a[b-3])-(e.tangents[b]-e.tangents[b-3])*(e.normals[b]+e.normals[b-3]);v=Math.max(-.45,Math.min(.45,.96*v+.5*x))}}for(let y=0;y<3;y++)s[w+y]=a[g+y]*(1+A)+f[g+y]*v,s[w+y+4]=t[g+y],s[w+y+8]=f[g+y],s[w+4*y+3]=p[g+y]}c.needsUpdate=!0}o(e);function h(l,r){if(!l){i!==e&&o(e);return}if(l.length!==d.length*4||r&&r.length!==d.length)throw Error("Lock count changed. Rebuild Dynamic.");for(let a=0,t=0;a<d.length;a++,t+=3){for(let f=0;f<3;f++)n[t+f]=e.centers[t+f]+l[4*a+f];d[a]=l[4*a+3]}Vn(e,n),u=Pn(e,n,u,d),o(u,r)}return{texture:c,applyMotion:h,get current(){return i}}}function Fo(e,n,d,s,c){const{cards:u,rig:i,optics:o}=e,h=i.parent.length;if(!h||!u.cards.length||e.fiberLocks.length!==n.ids.length||i.frames.centers.length!==h*F*3||o.visibility.length!==h*F*4)throw Error("The fitted hairstyle and lock bake disagree.");const l=new wn;l.name="Hair Studio locks";const r=zo(i.frames),a=wo(e),t=e.exposure?mo(e,n,s,c):yo(e,n,s),f=t.order?.length??n.ids.length,p=t.step??F-1,m=xo(e,n,a,t),v=bo(u,a),g=pe(d?.data??new Uint8Array(1),d?.w??1,d?.h??1,Ue);g.magFilter=g.minFilter=lt,g.wrapS=bn;const w=new kn(s?.data??new Uint8Array([255]),...s?ie:[1,1,1]);w.format=Ue,w.magFilter=w.minFilter=lt,w.needsUpdate=!0;const M=()=>pe(new Uint8Array($e),Je,We),A={framesMap:r.texture,visibilityMap:pe(o.visibility,F,h),arcMap:pe(i.frames.arcLengths,F,h,Ue,Ke),sheenMap:pe(o.sheen??sn(h),F,h),supportA:M(),supportB:M(),coverageMap:Ot(u.atlas,"coverage"),flowMap:Ot(u.atlas,"flow"),skinRadius:g,bodyField:w,detailPath:t.texture,...t.maps},y={};for(const[S,P]of Object.entries({...A,checkScalp:!!d,checkBody:!!s,checkSupport:!1,supportMix:0,hairCover:new at,rootDye:new st,rootSpan:new Mn(-1,0),skinOrigin:new X(...De),fieldOrigin:new X(...me),fieldSize:new X(...ie),power:1,density:1,opticalScale:1,viewportHeight:1,detailCount:f,detailStride:1,curveDetail:1,influence:t.selection?.influence,showLocks:!1,tint:new st,accent:new st,sun:new X(0,1,0),finish:new at}))y[S]={value:P};function x(S,P,$,_,V,N){const G=new It({name:S,uniforms:y,vertexShader:$,fragmentShader:_,transparent:N,depthWrite:!N,side:Dt,forceSinglePass:!0}),H=new Sn(P,G);return H.name=S,H.frustumCulled=!1,H.renderOrder=V,l.add(H),H}const b=x("Lock coverage",a,Et,qt,2,!1);b.material.defines.SOLID=1,b.castShadow=!0,b.customDepthMaterial=new It({name:"Lock shadow",uniforms:y,side:Dt,vertexShader:Ao,fragmentShader:So});const k=x("Lock fringe",a,Et,qt,3,!0),z=x("Fine hairs",t.geometry,ko,Mo,4,!0);if(t.selection)for(const S of[b,k,z])S.material.defines.SECTIONS=1;const I=new Bt,C={locks:h,cards:u.cards.length,cardTriangles:a.index.count/3,detailLimit:f,detailCount:0,detailSections:0,triangles:0,frameBytes:r.texture.image.data.byteLength},D=new at,E=new X;b.onBeforeRender=(S,P,$)=>{const _=y.viewportHeight.value=S.getCurrentViewport(D).w;E.fromArray(De).applyMatrix4(l.matrixWorld).applyMatrix4($.matrixWorldInverse);const V=.1*_*$.projectionMatrix.elements[5]/($.isOrthographicCamera?1:Math.max(.01,-E.z));let N;if(t.selection){const H=I.multiplyMatrices($.matrixWorldInverse,l.matrixWorld).elements,J=Math.max(0,Math.min(18,Math.ceil((184-V)/4))),Q=J?2:1;y.curveDetail.value=Le.smoothstep(V,184,265),C.detailStride=y.detailStride.value=Q,t.geometry.setDrawRange(0,6*p/Q),N=t.selection.select(H[2],H[6],H[10],J,y.checkSupport.value),C.detailCount=t.selection.fiberCount,C.detailSections=t.selection.blockCount,C.contactSections=t.selection.bendCount,y.opticalScale.value=.39}else{const H=2400*(1-Le.smoothstep(y.density.value,0,.32)),J=Math.min(C.detailLimit,Math.max(H,(V-55)*6+4900*Le.smoothstep(V,200,600)));N=Math.ceil(J),y.detailCount.value=J,y.opticalScale.value=.39-.18*J/C.detailLimit,C.detailCount=N}t.geometry.instanceCount=N;const G=y.opticalScale.value*y.density.value>=.45;a.setDrawRange(0,G?a.index.count:0),C.triangles=(G?2:1)*C.cardTriangles+N*t.geometry.drawRange.count/3,v(l,$,r.current.centers)},b.onAfterRender=()=>a.setDrawRange(0,a.index.count);let O=null,j=!1;function T(S,P,$=0){if(!S){y.checkSupport.value=!1,y.supportMix.value=0,t.geometry.setDrawRange(0,6*p);return}if(S.length!==$e||P&&P.length!==$e||!Number.isFinite($)||$<0||$>1)throw Error("Invalid moving hair support. Rebuild Dynamic.");A.supportA.image.data.set(S),A.supportA.needsUpdate=!0,P&&$>0&&(A.supportB.image.data.set(P),A.supportB.needsUpdate=!0),y.checkSupport.value=!0,y.supportMix.value=P?$:0,!t.selection&&t.hasSpans&&t.geometry.setDrawRange(0,6*(p+1))}function U(S){O=S&&S!==s?S:null;const P=O??s;P&&(Object.assign(w.image,{data:P.data,width:ie[0],height:ie[1],depth:ie[2]}),w.needsUpdate=!0),y.checkBody.value=!!O||!!s&&!j}function R(S,P=!1){qn(y.hairCover.value,S.hairCover),j=P,y.checkBody.value=!!O||!!s&&!P;const $=S.groom,_=S.shade==="clay"||S.shade==="rig";dn(y.sun.value,S).normalize(),y.power.value=2**(S.exposure||0)*(.45+.55*(S.keyPower??100)/100),y.density.value=($.coverage??100)*.01,y.tint.value.set(_?"#aaa8ae":S.hairColor),y.accent.value.set(_?"#aaa8ae":$.accent??hn),y.rootDye.value.set(_?"#aaa8ae":$.rootColor??Ft.rootColor),y.rootSpan.value.set($.strandDetail===!0?($.rootLength??0)*.001:-1,($.rootFeather??Ft.rootFeather)*.001);const V=t.selection?21e-7*$.width:21e-7*Math.min($.width,39)+39e-8*Math.max($.width-39,0);y.finish.value.set(V,.01*$.gloss,.01*$.roots,.01*$.tips),m($)}function L(S){y.showLocks.value=S==="Locks"}function q(){l.removeFromParent();for(const S of[b,k,z])S.material.dispose();b.customDepthMaterial.dispose();for(const S of Object.values(A))S.dispose();a.dispose(),t.geometry.dispose(),l.clear()}return{mesh:l,uniforms:y,update:R,applyMotion:r.applyMotion,dispose:q,setDebug:L,useSurface:U,useSupport:T,stats:C,get frames(){return r.current}}}function Io(e,n,d){const{out:s,ids:c,inner:u}=d,i=new Uint32Array(c.length),o=e.renderLockId&&new Int32Array(c.length),h=e.wispStart==null?void 0:new Uint8Array(c.length);for(let l=0;l<c.length;l++)i[l]=cn(e,c.length,l),o&&(o[l]=e.renderLockId[i[l]]),h&&(h[l]=c[l]>=e.wispStart?1:0);return{out:s,ids:c,keys:i,inner:u,sourceLocks:o,wisps:h,holds:n.holds,zones:n.zones,cut:e.cut}}function Yo(e,n,d=En,s=Fo){let c,u,i,o,h,l={phase:"idle"};const r=new Set;function a(g){l=g;for(const{fn:w}of r){if(l!==g)break;w(g)}}function t(){clearTimeout(i),i=null;const g=u;u=null,g?.controller.abort()}function f(g){t(),o?.dispose(),o=h=null,c=g,a({phase:"idle"})}function p({rebuild:g=!1}={}){if(!c)return Promise.reject(Error("Show and fit the hairstyle before preparing locks."));if(u&&(!g||u.rebuild))return u.promise;if(h&&!g)return Promise.resolve(h);t();const{base:w,current:M,fibers:A,scalp:y,contact:x}=c,b=new AbortController,k=performance.now(),{signal:z}=b,I=u={controller:b,rebuild:g},C=(D,E=!1)=>{u===I&&a({phase:"building",progress:D,generating:E})};return I.promise=Promise.resolve().then(async()=>{try{z.throwIfAborted();const D=await d(Io(w,M,A),{signal:z,rebuild:g,onProgress:C});z.throwIfAborted();const E=o,O=h,j=E?.mesh.visible,T=s(D,A,y,x,w.wispStart);z.aborted&&(T.dispose(),z.throwIfAborted()),E&&(E.mesh.visible=!1),o=T,h=D;try{e.add(o.mesh),z.throwIfAborted(),n(),z.throwIfAborted()}catch(U){throw o===T?(o=E,h=O,E&&(E.mesh.visible=j),T.dispose()):E?.dispose(),U}return E?.dispose(),a({phase:"ready",cached:D.cached,elapsed:performance.now()-k,stats:o.stats,parents:D.rig.parentCount}),z.throwIfAborted(),D}catch(D){throw z.throwIfAborted(),u===I&&a({phase:"error",message:D.message}),D}finally{u===I&&(u=null)}}),I.promise}function m(){!c||i||u||h||l.phase==="error"||typeof Worker>"u"||(i=setTimeout(()=>{i=null,p().catch(()=>{})},125))}function v(g,w){if(w?.aborted)return;const M={fn:g,remove(){w?.removeEventListener("abort",M.remove),r.delete(M)}};r.add(M),w?.addEventListener("abort",M.remove,{once:!0}),g(l)}return{ensure:p,bind:f,schedule:m,watch:v,get status(){return l},get bake(){return h},get view(){return o},dispose(){for(const g of r)g.remove();f(null)}}}const mt=1/120,{sqrt:Pt,max:Do,min:Tt,sin:Ne,abs:Lo}=Math,Co=[0,0,0];function jo(e,n,d=[],s,c){const{out:u,holds:i}=e,o=u.slice(),h=o.slice(),l=new Float32Array(o.length/3*4),r=new Float32Array(o.length/3),a=new Uint32Array(r.length);let t=0;for(let m=0;m<i.length;m+=4){const v=Tt(m+4,i.length);for(let g=2;g<F;g++)for(let w=m;w<v;w++){const M=w*F+g;r[M]=Tt(1,Do(0,(g/(F-1)-i[w])*6)),r[M]&&(a[t++]=M)}}const f=[1,2,4].map(m=>{const v=new Float32Array(t),g=new Float32Array(t);for(let w=0;w<t;w++){const M=a[w];if(M%F<m)continue;const A=3*M,y=3*(M-m);v[w]=Math.hypot(u[A]-u[y],u[A+1]-u[y+1],u[A+2]-u[y+2])}return{span:m,len:v,lambda:g}});function p(m,v=0,g=Co,w){const M=n.stiffness*.01,A=n.wind*.01,y=1-n.damping*(w?.0035:.006);for(let x=0;x<t;x++){const b=a[x],k=r[b],z=b*3,I=b%F/(F-1),C=w?.0016+M**2*.017+.006*(1-I):.002+M**2*.056+.002*(1-I);let D=v*(.6+2*I),E=w?0:-5,O=0;if(A&&(D+=A*(13+5*Ne(m*4+o[z+1]*9)),O=A*4*Ne(m*6+b*.002)),w){const j=o[z]-De[0],T=o[z+1]-De[1],U=o[z+2]-De[2];D+=w.y*U-w.z*T,E+=w.z*j-w.x*U,O+=w.x*T-w.y*j}for(let j=0;j<3;j++){const T=o[z+j],U=j===0?D:j===1?E:O;o[z+j]+=((T-h[z+j])*y+(U+g[j])*mt*mt)*k+(u[z+j]-T)*C,h[z+j]=T}}for(const x of f)x.lambda.fill(0);for(let x=0;x<4;x++){for(const{span:b,len:k,lambda:z}of f){const I=b===1?2e-4:(1-M)*.18+.002;for(let C=0;C<t;C++){if(!k[C])continue;const D=a[C],E=D*3,O=E-b*3,j=o[E]-o[O],T=o[E+1]-o[O+1],U=o[E+2]-o[O+2],R=Pt(j*j+T*T+U*U)||1e-7,L=(k[C]-R-I*z[C])/(r[D]+r[D-b]+I);z[C]+=L;const q=L/R*r[D],S=L/R*r[D-b];o[E]+=j*q,o[E+1]+=T*q,o[E+2]+=U*q,o[O]-=j*S,o[O+1]-=T*S,o[O+2]-=U*S}}for(let b=0;b<t;b++){const k=a[b]*3;if(c&&o[k+1]<1.53){const z=o[k],I=o[k+1],C=o[k+2];if(c.project(o,k,.008)){h[k]+=o[k]-z,h[k+1]+=o[k+1]-I,h[k+2]+=o[k+2]-C;for(let D=0;D<3;D++)h[k+D]+=.16*(o[k+D]-h[k+D])}}for(let z=0;z<d.length;z++){const I=d[z],C=o[k+1]-I[1];if(Lo(C)>I[4])continue;const D=o[k]-I[0],E=o[k+2]-I[2],O=(D/I[3])**2+(C/I[4])**2+(E/I[5])**2;if(O>=1||O<1e-9)continue;const j=1/Pt(O)-1;o[k]+=D*j,o[k+1]+=C*j,o[k+2]+=E*j}}}for(let x=0;x<t;x++){const b=a[x];if(s){const k=b*3,z=o[k],I=o[k+1],C=o[k+2];s.project(o,k),h[k]+=o[k]-z,h[k+1]+=o[k+1]-I,h[k+2]+=o[k+2]-C}for(let k=0;k<3;k++)l[b*4+k]=o[3*b+k]-u[3*b+k]}}return{step:p,p:o,delta:l}}const $o=e=>e<1.65?Ne(12*e)*Ne(Math.PI*e/1.65)*29:0;function Qo(e,n,d,s=90,c,u){const i=jo(e,n,d,c,u),o=new Float32Array(s*e.out.length);for(let h=0;h<s;h++){for(let l=0;l<4;l++){const r=(4*h+l)*mt;i.step(r,$o(r))}o.set(i.p,h*e.out.length)}return o}export{So as A,Mo as B,qt as C,Qn as D,Ao as E,ko as F,Et as G,Jo as H,to as I,wo as J,Ko as K,go as L,ie as a,In as b,oe as c,Ho as d,Wo as e,qn as f,Vo as g,On as h,Io as i,Yo as j,Ro as k,Go as l,jo as m,$o as n,me as o,No as p,mt as q,Qo as r,$e as s,Pn as t,Ye as u,K as v,no as w,re as x,Ht as y,Vn as z};
