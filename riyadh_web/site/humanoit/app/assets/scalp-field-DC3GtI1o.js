import{s as S}from"./mesh-DYbngqGe.js";const O=[[-.079,1.588,.002,.016,.035,.022],[.079,1.588,.002,.016,.035,.022]],a=160,u=96,A=2*Math.PI,w=[0,1.61,.01],C=.2/255;function R(p,q){const c=q?.anchor??p.anchor,x=p.triangles,z=new Float32Array(Math.min(c.length,24049*3));for(let t=0;t<z.length;t+=3){const n=c[t],r=c[t+1]-w[1],s=c[t+2]-w[2];z[t]=a*(.5+Math.atan2(n,s)/A)-.5,z[t+1]=u*(.5+Math.atan2(r,Math.hypot(n,s))/Math.PI)-.5,z[t+2]=Math.hypot(n,r,s)}const e=new Uint8Array(a*u),o=z;for(let t=0;t<x.length;t+=3){const n=x[t]*3,r=x[t+1]*3,s=x[t+2]*3;if(Math.max(n,r,s)>=o.length||Math.max(c[n+1],c[r+1],c[s+1])<1.47)continue;const i=o[n],M=o[n+1],m=o[r+1]-M,f=o[s+1]-M;let h=o[r]-i,l=o[s]-i;h-=Math.round(h/a)*a,l-=Math.round(l/a)*a;const y=h*f-l*m;if(!(Math.abs(y)<1e-8))for(let v=Math.max(0,Math.ceil(M+Math.min(0,m,f)));v<=Math.min(u-1,M+Math.max(0,m,f));v++)for(let g=Math.ceil(i+Math.min(0,h,l));g<=i+Math.max(0,h,l);g++){const j=((g-i)*f-(v-M)*l)/y,b=(h*(v-M)-m*(g-i))/y;if(j<0||b<0||j+b>1)continue;const L=(1-j-b)*o[n+2]+j*o[r+2]+b*o[s+2],P=v*a+(g+a)%a;e[P]=Math.max(e[P],Math.min(255,Math.ceil(L/C)))}}let d=0;for(let t=0;t<o.length;t+=3)d=Math.max(d,c[t+1]-w[1]);const I=Math.min(255,Math.ceil(d/C));for(let t=u-1;t>=u-5;t--)for(let n=t*a;n<(t+1)*a;n++)e[n]||(e[n]=I);const k=e.slice();for(let t=1;t<u-1;t++)for(let n=0;n<a;n++){const r=t*a+n;if(!k[r])continue;const s=Math.abs(A*((n+.5)/a-.5)),i=Math.hypot((s-Math.PI*.5)/.43,((t+.5)/u-.47)*5.5),M=Math.round(5*Math.max(0,1-i*i)**2),m=i<1?3:1;for(let f=-m;f<=m;f++)for(let h=-m;h<=m;h++){const l=k[(t+f)*a+(n+a+h)%a],y=Math.max(Math.abs(h),Math.abs(f));l>e[r]+y&&(e[r]=l-y)}e[r]=Math.min(255,e[r]+M)}return E(e)}const F=-.91,$=Math.cos(F);function E(p){if(p.length!==a*u)throw Error("Invalid fitted scalp dimensions");function q(c,x,z=.002){const e=c[x],o=c[x+1]-w[1],d=c[x+2]-w[2],I=e*e+o*o+d*d;if(o<-.135||I>.04||I<1e-12)return;const k=Math.hypot(e,d),t=o<-.041&&k>1e-4?S(.041,.067,-o)*(1-S(.3,.7,d/k)*S(-.114,-.084,o)):0,n=Math.atan2(o,k),r=n+t*Math.max(0,F-n),s=a*(.5+Math.atan2(e,d+1e-7)/A)-.5,i=Math.min(u-1,Math.max(0,u*(.5+r/Math.PI)-.5)),M=(Math.floor(s)+a)%a,m=(M+1)%a,f=Math.floor(i)*a,h=Math.min(f+a,(u-1)*a),l=s-Math.floor(s),y=i-Math.floor(i),v=((p[f+M]*(1-l)+p[f+m]*l)*(1-y)+(p[h+M]*(1-l)+p[h+m]*l)*y)*C,g=v+z;if(!t&&I>=g*g)return;const j=Math.sqrt(I),b=(1-t)*Math.max(0,g/j-1),L=t?S(-.135,-.121,o)*Math.max(0,(v*Math.max($,k/j)+z)/k-1):0;if(!b&&!L)return;const P=1+b+t*L;c[x]=e*P,c[x+1]=o*(1+b)+w[1],c[x+2]=d*P+w[2]}return{data:p,w:a,h:u,project:q}}const T=`
vec3 projectScalp(vec3 p,vec3 r,float len,float margin){
  float horizontal=length(r.xz);
  float neck=0.;
  if(r.y<-.041&&horizontal>.0001){
    float face=smoothstep(.3,.7,r.z/horizontal)*smoothstep(-.114,-.084,r.y);
    neck=smoothstep(.041,.067,-r.y)*(1.-face);
  }
  float latitude=atan(r.y,horizontal);
  float angle=mix(latitude,max(latitude,${F}),neck);
  vec2 uv=vec2(.5+atan(r.x,r.z+.0000001)/6.2831853,.5+angle/3.14159265);
  float skin=.2*textureLod(skinRadius,uv,0.).r;
  vec3 fitted=fitToScalp(p,r,len,skin+margin);
  if(neck==0.)return fitted;
  float radial=max(0.,(skin+margin)/len-1.);
  float radius=skin*max(${$},horizontal/len)+margin;
  float side=smoothstep(-.135,-.121,r.y)*max(0.,radius/horizontal-1.);
  return fitted+neck*(vec3(r.x,0.,r.z)*side-r*radial);
}
`;export{T as a,R as b,O as e,w as s};
