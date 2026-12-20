import{d as St,f as jt,b as Lt,u as Ft}from"./anime-lighting-B6_sq9U_.js";import"./three.module-CSaGtfEI.js";import{s as V,c as le,e as Vt}from"./mesh-DYbngqGe.js";import{G as qe,M as Pe,h as fe,B as Ue,a as X,Y as It,a6 as Et,a7 as Pt,b5 as Rt,x as Re,d as De,o as Ut,D as ft,f as Qe,y as Xe,l as Ct,C as ce,V as P,Q as Ee,cU as ot}from"./three.core-D8pcPryA.js";import{a as Me,l as Ne,s as Te}from"./surface-BO3EIQXu.js";import{a as Ot}from"./eye-motion-BcxkgQev.js";import{H as Tt}from"./archive-CLgxagKI.js";const ut=i=>Math.acos(le(1-2*i,-1,1)),ve=[[0,0,.294,.294],[.012,.048,.338,.184],[.048,.123,.352,.035],[.105,.209,.376,-.148],[.136,.238,.385,-.202],[.16,.259,.395,-.227],[.195,.282,.4,-.243],[.225,.301,.398,-.26],[.3,.33,.375,-.338],[.41,.358,.362,-.402],[.5,.373,.418,-.43],[.59,.38,.431,-.438],[.7,.374,.416,-.424],[.8,.343,.37,-.383],[.9,.271,.285,-.302],[.97,.174,.173,-.198],[1,0,0,0]].map(([i,t,a,c])=>[ut(i),t,(a+c)/2,(a-c)/2]);function nt(i){const t=ut(i);let a=0;for(;a<ve.length-2&&t>ve[a+1][0];)a++;const c=ve[a-1],n=ve[a],s=ve[a+1],o=ve[a+2],e=s[0]-n[0],l=(t-n[0])/e,r=1-l;function p(h){const f=c?e*(s[h]-c[h])/(s[0]-c[0]):h===2?0:s[h]-n[h],k=o?e*(o[h]-n[h])/(o[0]-n[0]):h===2?0:s[h]-n[h];return n[h]*r*r*(1+2*l)+s[h]*l*l*(1+2*r)+l*r*(r*f-l*k)}return{width:p(1),center:p(2),radius:p(3)}}const I=i=>Math.exp(-i*i),at=i=>1-V(.09,.24,i),rt=i=>V(.102,.294,i);function it(i,t,a,c,n,s){const o=c.center+a*c.radius;if(t>.84||t<.015||a<=0)return o;const e=Math.abs(i),l=-.017*I((e-.21)/.156)*I((t-.46)/.114),r=-.048*I((e-.296)/.105)*I((t-.542)/.116),p=-.022*I((e-.107)/.105)*I((t-.445)/.126),h=-.053*I((e-.189)/.184)*I((t-.579)/.089)*V(.375,.522,t),f=.035*I((e-.078)/.085)*I((t-.601)/.085),k=-.029*I((e-.154)/.13)*(I((t-.343)/.057)+.71*I((t-.49)/.059)),d=.016*I((e-.21)/.077)*I((t-.415)/.084),w=(p+h+f+k+d)*V(.014,.082,e)*V(.16,.3,t),u=.052*I((t-.368)/.109)*I(i/.074),m=.061*I((t-.281)/.044)*I(i/.064),v=.016*I((t-.208)/.041)*I(i/.095),M=t-.157-.008*n*V(0,.059,e),b=(.019+.018*s)*I(M/.024)*I(i/.12),y=-.017*I((e-.154)/.093)*I((t-.161)/.106)*V(.035,.168,e),S=(.012+.009*n)*I((e-.177)/.109)*I((t-.275)/.08);return o+(l+r+w+u+m+v+b+y+S)*V(0,.55,a)*V(.015,.074,t)*V(.84,.615,t)}function gt(i,t){const a=new Ue,c=[],n=i*(t-1)+2;a.setAttribute("position",new X(new Float32Array(3*n),3));for(let s=0;s<i;s++){const o=(s+1)%i;c.push(0,1+o,1+s);let e=1;for(;e+i<n-1;e+=i)c.push(e+s,e+o,e+s+i,e+o,e+o+i,e+s+i);c.push(e+s,e+o,n-1)}return a.setIndex(c),a}function _t(){const a=gt(56,44),c=a.attributes.position,n=new X(new Float32Array(3*c.count),3);a.setAttribute("ear",n);for(let s=0,o=0;s<=44;s++){const e=-Math.cos(Math.PI*s/44),l=Math.sin(Math.PI*s/44);for(let r=0;r<(s===0||s===44?1:56);r++){const p=-r*Math.PI*2/56,h=l*Math.sin(p),f=l*Math.cos(p),k=Math.sqrt(h*h+e*e),d=.016*I((k-.79)/.108)*V(-.45,.145,e),w=.012*I((k-.49)/.132)*V(-.55,.43,e-h)*V(-.5,.05,e),u=.026*I((h-.12)/.49)*I((e+.03)/.59),m=.0345*f+(d+w-u)*V(0,.45,f),v=h*.084*(1+.251*e);n.setXYZ(o,h,e,f);const M=V(.35,1,e),b=.013*I((e+.47)/.38)*V(.03,.81,-h),y=(.0068+.001*e-.028*V(.26,.88,-e))*l*l-.004*V(.64,1,-e),S=.003*f*V(.16,.89,-e),x=.004*I((e+.66)/.28)*V(.15,.7,f),j=.034*V(.32,.69,h)+.009*V(.12,.65,e)*V(0,.48,h),A=.015*V(.1,.63,-e)*V(.16,.8,-f);c.setXYZ(o++,.3445+.87*m-.49*v+.023*e+y-.005*M-.009*V(.7,1,e)-j+b-A+S,.3365+.121*e+.016*M+.0085*l*l,-.075+.49*m+.87*v-.036*e+.011*M+.017*V(.45,1,-e)+x)}}return a.computeVertexNormals(),a}function qt(i){const t=new qe,a=144,c=144;t.name="Anime head";const n=gt(a,c),s=new Pe(n,i),o=n.index;n.attributes.position.setUsage(fe),s.name="Anime face",t.add(s);const e=_t();for(const w of[-1,1]){const u=new Pe(e,i);u.name=w>0?"Left ear":"Right ear",u.scale.x=w,t.add(u)}const l=Array.from({length:c+1},(w,u)=>{const m=.5-.5*Math.cos(Math.PI*u/c);return{y:m,...nt(m)}});let r,p,h;function f(w,u){const m=nt(u),v=m.width?w/m.width:0;return it(w,u,Math.sqrt(Math.max(0,1-v*v)),m,p,h)}function k(w,u){let m=u;if(r&&u<.24){let v=Math.max(0,u),M=Math.min(.24,u+.09*r);for(let b=0;b<16;b++){m=(v+M)*.5;const y=Math.abs(w)<.1&&u>.045?1:rt(f(w,m));m-.09*r*at(m)*y<u?v=m:M=m}}return f(w,m)}function d(w={}){const u=le(w.jawOpen??0,0,1),m=le(w.smile??0,0,1),v=le(w.pucker??0,0,1);if(u===r&&m===p&&v===h)return;const M=r==null,b=m===p&&v===h;r=u,p=m,h=v;const y=n.attributes.position;let S=0;for(let j=0;j<=c;j++){const A=l[j],{y:F,width:z}=A;if(!M&&F>(b?.24:.58))break;const L=.09*r*at(F);for(let O=0;O<(j===0||j===c?1:a);O++){const U=O*2*Math.PI/a,Q=z*Math.sin(U),T=b?y.getZ(S):it(Q,F,Math.cos(U),A,p,h),g=F-L*rt(T);y.setXYZ(S++,Q,g,T)}}y.needsUpdate=!0;const x=n.index;n.index=o,n.computeVertexNormals(),n.index=x,n.computeBoundingSphere()}return d(),{group:t,head:s,depth:k,update:d,dispose(){t.removeFromParent(),n.dispose(),e.dispose()}}}const We=1024,ke=We-1;function Bt(i,t){const a=new Map,c=new Uint32Array(i.length*2);let n=0;for(let s=0;s<i.length;s+=3)for(let o=0;o<3;o++){const e=i[s+o],l=i[s+(o+1)%3],r=Math.min(e,l)*t+Math.max(e,l),p=a.get(r);p===void 0?(a.set(r,n),c[n++]=e,c[n++]=l,c[n++]=s/3,c[n++]=i.length/3):c[p+3]=s/3}return c}function st(i,t,a,c,n,s){if(t===c)return;const o=(n-a)/(c-t),e=Math.ceil(Math.min(t,c)),l=Math.floor(Math.max(t,c));let r=a+(e-t)*o;for(let p=e;p<=l;p++,r+=o){const h=4*p+s;r<i[h]&&(i[h]=r),r>i[h+1]&&(i[h+1]=r)}}function Yt(i){const t=i.attributes.position,a=i.index.array,c=t.count,n=Bt(a,c),s=new Uint8Array(a.length/3+1),o=new Float32Array(c),e=new Float32Array(c),l=new Float32Array(We*4),r=new It(l,We,1,Et,Pt);r.magFilter=r.minFilter=Rt,r.generateMipmaps=!1;const p=new Re,h=new De,f=new De,k={headSpans:{value:r},headRect:{value:p},headOutlineValid:{value:!1}};let d;function w(m){let v=1/0,M=1/0,b=-1/0,y=-1/0;const S=t.array;for(let x=0,j=0;x<c;x++,j+=3){const A=S[j],F=S[j+1],z=S[j+2],L=m[3]*A+m[7]*F+m[11]*z+m[15];if(!(L>1e-6))return!1;o[x]=(m[0]*A+m[4]*F+m[8]*z+m[12])/L,e[x]=(m[1]*A+m[5]*F+m[9]*z+m[13])/L,v=Math.min(v,o[x]),b=Math.max(b,o[x]),M=Math.min(M,e[x]),y=Math.max(y,e[x])}if(!(b>v&&y>M))return!1;p.set(v,M,ke/(b-v),ke/(y-M));for(let x=0;x<c;x++)o[x]=(o[x]-v)*p.z,e[x]=(e[x]-M)*p.w;for(let x=0;x<l.length;x+=4)l[x]=l[x+2]=ke,l[x+1]=l[x+3]=0;for(let x=0,j=0;x<a.length;x+=3,j++){const A=a[x],F=a[x+1],z=a[x+2];s[j]=+((o[F]-o[A])*(e[z]-e[A])>(e[F]-e[A])*(o[z]-o[A]))}for(let x=0;x<n.length;x+=4){if(s[n[x+2]]===s[n[x+3]])continue;const j=n[x],A=n[x+1];st(l,e[j],o[j],e[A],o[A],0),st(l,o[j],e[j],o[A],e[A],2)}return r.needsUpdate=!0,!0}function u(m,v){h.multiplyMatrices(v.projectionMatrix,v.matrixWorldInverse).multiply(m.matrixWorld),!(d===t.version&&h.equals(f))&&(d=t.version,f.copy(h),k.headOutlineValid.value=w(h.elements))}return{uniforms:k,update:u,dispose:()=>r.dispose()}}const Nt=`
uniform sampler2D headSpans;
uniform vec4 headRect;
uniform bool headOutlineValid;
varying vec4 headClip;
vec4 headSpan(float t){
  float q=clamp(t,0.,${ke}.);
  int i=min(${ke-1},int(q));
  return mix(texelFetch(headSpans,ivec2(i,0),0),texelFetch(headSpans,ivec2(i+1,0),0),q-float(i));
}
float headOutline(float stroke,float weight){
  if(!headOutlineValid)return 0.;
  vec2 p=(headClip.xy/headClip.w-headRect.xy)*headRect.zw;
  vec2 lr=headSpan(p.y).rg,bt=headSpan(p.x).ba;
  vec2 px=max(fwidth(p),vec2(1.e-6));
  vec2 span=min(p-vec2(lr.x,bt.x),vec2(lr.y,bt.y)-p);
  // At diagonal edges an axis-aligned span overestimates distance by up
  // to sqrt(2). Derivatives convert the projected span to normal distance.
  vec2 dx=dFdx(span),dy=dFdy(span);
  vec2 tilt=sqrt(dx*dx+dy*dy);
  vec2 along=span/clamp(tilt,px,1.414214*px);
  float dist=min(along.x,along.y);
  float width=clamp(weight*${ke}./px.y,.84,3.25)*stroke;
  return 1.-smoothstep(width-.6,width+.6,dist);
}
`,Dt=.1855,wt=.409,lt=.0905,xe=48,be=12;function Qt(i){return new Xe({name:"Violet iris and sclera",uniforms:{gaze:{value:new Ct},side:{value:i}},side:ft,toneMapped:!1,vertexShader:`
      attribute float opening;
      varying vec2 localEye;
      varying float lid;
      varying float profile;
      void main(){
        lid=opening;
        vec3 axis=vec3(modelViewMatrix[0][2],modelViewMatrix[1][2],modelViewMatrix[2][2]);
        profile=smoothstep(.4,.98,abs(normalize(axis).x));
        localEye=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,fragmentShader:`
      uniform vec2 gaze;
      uniform float side;
      varying vec2 localEye;
      varying float lid;
      varying float profile;
      float oval(vec2 uv,vec2 size){
        float r=length(uv/size);
        float aa=max(.015,.55*fwidth(r));
        return 1.-smoothstep(1.-aa,1.+aa,r);
      }
      void main(){
        vec2 p=(localEye-vec2(-.096,.011)-gaze)/vec2(.6,.798);
        float r=length(p);
        float light=smoothstep(-.21,1.04,-p.y);
        vec3 iris=mix(vec3(.073,.034,.085),vec3(.82,.475,.80),light);
        iris+=vec3(.016,.008,.09)*smoothstep(.15,.65,abs(p.x));
        float pupil=oval(p+vec2(.089,.143),vec2(.28,.292));
        iris=mix(iris,vec3(.024,.008,.04),pupil*.795);
        // Soft lower crescent, dark limbal ring and a cool upper lid shadow.
        iris+=vec3(.108,.083,.071)*exp(-85.*pow(abs(r-.69),2.))*smoothstep(.36,.78,-p.y);
        vec3 ring=mix(vec3(.040,.015,.029),vec3(.19,.079,.09),light);
        iris=mix(ring,iris,oval(p,vec2(.852,.872)));
        vec3 white=mix(vec3(.99,.91,.92),vec3(.59,.48,.54),smoothstep(.40,1.,lid));
        vec3 color=mix(white,iris,oval(p,vec2(1.)));
        color*=1.-.42*smoothstep(.79,1.,lid);
        // The reflection moves and dims toward grazing angles.
        // Both eyes catch the key on the same side of the face.
        vec2 glint=vec2(p.x*side,p.y);
        float key=oval(glint-vec2(-.581+profile*.235,.254),vec2(.208,.154));
        float fill=oval(glint-vec2(.462,-.476),vec2(.075,.055));
        color=mix(color,vec3(1.,.966,1.),max(key,.56*fill)*(1.-profile*.57));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`})}function ct(i,t,a,c){const n=new Ue,s=[],o=t+1,e=new X(new Float32Array((i+1)*o*3),3);e.setUsage(fe),n.setAttribute("position",e);for(let r=0;r<i;r++)for(let p=0;p<t;p++){const h=r*o+p;s.push(h,h+o,h+1,h+1,h+o,h+o+1)}n.setIndex(s);const l=new Pe(n,a);return l.name=c,l}function ht(i,t,a,c){const n=t===1?"Left":"Right",s=Qt(t),o=ct(xe,be,s,n+" eye");i.add(o);const e=o.geometry.attributes.position,l=new X(new Float32Array(e.count*2),2),r=new X(new Float32Array(e.count),1);o.geometry.setAttribute("uv",l),o.geometry.setAttribute("opening",r);for(let y=0;y<e.count;y++)r.setX(y,y%(be+1)/be);function p(y,S,x,j,A){const F=t*(Dt+lt*x),z=wt+lt*j;y.setXYZ(S,F,z,a(F,z)+A)}function h(y){y.geometry.attributes.position.needsUpdate=!0,y.geometry.computeBoundingSphere()}function f(y,S,x,j=0){const A=j?3:2,F=ct(xe,A-1,S,n+" "+y);i.add(F);const z=F.geometry.attributes.position;return L=>{let O=L(0),U=O;for(let Q=0;Q<=xe;Q++){const T=L(Math.min(1,(Q+1)/xe)),g=T[0]-O[0],C=T[1]-O[1],Y=.5*U[2]/Math.max(1e-6,Math.hypot(g,C)),W=A*Q;p(z,W,U[0]+C*Y,U[1]-g*Y,x),j&&p(z,W+1,U[0],U[1],x+j*U[2]),p(z,W+A-1,U[0]-C*Y,U[1]+g*Y,x),O=U,U=T}h(F)}}const k=f("upper lid",c.lash,.0058),d=f("lash wing",c.lash,.0056),w=f("outer lash",c.lash,.0056),u=f("lid crease",c.crease,.003),m=f("brow",c.brow,.003,.037);let v,M,b;return y=>{const S=Me(y["blink"+n]??0),x=Me(y["brow"+n]??0),j=Me(y.smile??0);if(s.uniforms.gaze.value.set(t*Qe.clamp(y.lookX??0,-1,1)*.38,Qe.clamp(y.lookY??0,-1,1)*.31),v===S&&M===x&&b===j)return;v=S,M=x,b=j;const F=g=>Math.pow(Math.sin(Math.PI*g),.645),z=g=>(.16-.01*g)*(1-F(g)),L=g=>F(g)*(-.285+j*.52),O=g=>z(g)+Ne(F(g)*(.611+.201*(g-.5)),L(g),S),U=g=>z(g)+Ne(F(g)*(-.751+j*.247),L(g),S);if(o.visible=S<.999,o.visible){for(let g=0;g<=xe;g++){const C=g/xe,Y=2*C-1,W=U(C),J=O(C);for(let B=0;B<=be;B++){const Z=B/be,ae=g*(be+1)+B,ee=Ne(W,J,Z);p(e,ae,Y,ee,.0015+6e-4*(1-Y*Y)*4*Z*(1-Z)),l.setXY(ae,Y,ee)}}l.needsUpdate=!0,h(o)}k(g=>{if(g>.75){const W=(g-.75)*4,J=W*W;return[1-.254*J,U(1-.127*J),.274*(1-.25*S)*(1-W)]}const C=1-(1-g/.75)**2,Y=(.168+.178*C)*Math.min(1,C*5)*(1-.25*S);return[2*C-1,O(C)+Y*.28*(1-C*C*C),Y]});const Q=O(.912);d(g=>[.824+.483*g,Q+.014-.264*g+.126*g*g,.216*(1-g)*(1-.35*S)]);const T=O(.801);w(g=>[.602+.461*g,T+.012+.158*g*g,.21*(1-g)]),u(g=>[1.21*g-.918,.768+.316*g-.241*g*g+.142*Math.sin(Math.PI*g)-.29*S,.059*F(g)]),m(g=>[-1.072+g*2.26,1.444+.242*Math.pow(Math.sin(Math.PI*g),.825)+x*(.27-.08*g),.161*F(g)*(1.42-1.108*g)])}}function Wt(i){const t=new qe;t.name="Anime eyes";const a=e=>new Ut({color:e,side:ft,toneMapped:!1}),c={lash:a(4400426),crease:a(12423810),brow:a(6767929)},n=[ht(t,1,i,c),ht(t,-1,i,c)];function s(e={}){for(const l of n)l(e)}function o(){const e=new Set;for(const l of t.children)l.geometry.dispose(),e.add(l.material);for(const l of e)l.dispose();t.removeFromParent(),t.clear()}return s(),{group:t,update:s,dispose:o,level:wt}}function Zt(i,t,a,c){const{geometry:n}=i,{position:s}=n.attributes,o=new X(new Float32Array(s.count*4),4).setUsage(fe);n.setAttribute("lipEdge",o);const e=[new Re,new Re];i.material.uniforms.chin={value:e},i.onBeforeRender=r=>r.getCurrentViewport(a.value);function l(r,p){const h=r<t?r:r-t,f=r+t>=s.count?r:r+t,k=s.getX(f)-s.getX(h),d=(s.getY(f)-s.getY(h))/k,w=(s.getZ(f)-s.getZ(h))/k;for(let u=0;u<=2;u++){const m=r+p*u;o.setXYZW(m,s.getY(m)-s.getY(r),s.getZ(m)-s.getZ(r),d,w)}}return()=>{for(let r=0;r<4;r++)e[0].setComponent(r,c(.035*r,.04)),e[1].setComponent(r,c(.065*r,.1));for(let r=0;r<s.count;r+=t)l(r+2,-1),l(r+12,1);o.needsUpdate=!0}}function dt(i,t,a,c,n,s,o,e={value:1}){const l=new Ue,r=(a+1)*c,p=new X(new Float32Array(r*3),3).setUsage(fe),h=new X(new Float32Array(r*4),4).setUsage(fe);l.setAttribute("position",p),l.setAttribute("color",h);const f=[];for(let M=0;M<a;M++)for(let b=0;b<c-1;b++){const y=M*c+b;f.push(y,y+1,y+c,y+1,y+c+1,y+c)}l.setIndex(f);const k={value:new Re},d=new Xe({vertexColors:!0,transparent:!0,depthWrite:!1,toneMapped:!1,uniforms:{neutral:o??{value:0},halfWidth:e,viewport:k},vertexShader:`
      uniform float neutral,halfWidth;
      #ifdef LIP_STROKE
      uniform vec4 viewport,chin[2];
      attribute vec4 lipEdge;
      // A depth test hides occluded pixels but passes empty background.
      // Trace the crease ray down to the chin and taper the paint before
      // it crosses the silhouette. Each row is a conservative chord.
      float chinDepth(vec3 p,vec3 eye,float y,float stepSize,vec4 profile){
        vec2 at=p.xz-eye.xz*(p.y-y)/eye.y;
        float x=abs(at.x)/stepSize;
        int i=int(min(x,2.));
        return min((3.-x)*stepSize,mix(profile[i],profile[i+1],x-float(i))-at.y);
      }
      #endif
      varying vec4 pigment;
      void main(){
        vec3 axis=normalize(vec3(modelViewMatrix[0][2],modelViewMatrix[1][2],modelViewMatrix[2][2]));
        float turn=smoothstep(.58,.99,abs(axis.x)/max(.0001,length(axis.xz)));
        float x=abs(position.x);
        // Let the far corner recede behind the cheek before
        // the near corner moves into profile.
        float start=mix(-halfWidth-.092,.118,neutral*turn);
        float end=halfWidth+mix(.008,.096*turn-.006,neutral);
        float visible=smoothstep(start-.007,start+.007,position.x*sign(axis.x))*(1.-smoothstep(end-.008,end+.008,x));
        pigment=color;
        pigment.a*=visible;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #ifdef LIP_STROKE
        // From above the lip can turn edge-on and reverse winding.
        // Enforce a minimum width perpendicular to the projected crease,
        // with its original centre depth and taper. A distant mouth still
        // shrinks with the head. Leave profiles and speech alone.
        if(neutral>.78&&dot(lipEdge,lipEdge)>0.){
          vec3 c=position-vec3(0.,lipEdge.xy);
          vec4 view=modelViewMatrix*vec4(c,1.);
          vec3 eye=projectionMatrix[2][3]==0.?axis:normalize((vec4(-view.xyz,0.)*modelViewMatrix).xyz);
          float high=smoothstep(.78,.99,neutral)*smoothstep(.2,.55,eye.y)*(1.-smoothstep(.65,.98,turn));
          if(high<=0.)return;
          float inside=max(chinDepth(c,eye,.04,.035,chin[0]),chinDepth(c,eye,.10,.065,chin[1]));
          pigment.a*=mix(1.,smoothstep(.001,.008,inside),high);
          float amount=high*smoothstep(.15,.4,eye.z)*(1.-smoothstep(.2,.9,turn));
          if(lipEdge.x==0.||amount<=0.)return;
          mat4 mvp=projectionMatrix*modelViewMatrix;
          vec4 anchor=projectionMatrix*view;
          vec4 tangent=mvp*vec4(1.,lipEdge.zw,0.);
          vec2 px=.5*viewport.zw;
          vec2 t=(tangent.xy*anchor.w-anchor.xy*tangent.w)*px;
          vec2 up=vec2(-t.y,t.x)/max(length(t),.00001);
          float scale=px.y*projectionMatrix[1][1]*length(modelViewMatrix[1].xyz)/anchor.w;
          // The .00592-unit opaque core covers .95px at portrait size.
          float minimum=lipEdge.x*min(160.,.64*scale);
          vec2 delta=(gl_Position.xy/gl_Position.w-anchor.xy/anchor.w)*px;
          float projected=dot(delta,up)/minimum;
          anchor.xy+=up*minimum*anchor.w/px;
          gl_Position=mix(gl_Position,anchor,amount*(1.-smoothstep(.65,1.,projected)));
        }
        #endif
      }`,fragmentShader:`
      varying vec4 pigment;
      void main(){
        gl_FragColor=pigment;
        #include <colorspace_fragment>
      }`});o&&(d.defines={LIP_STROKE:1});const w=new Pe(l,d),u=o&&Zt(w,c,k,n);w.name=t,i.add(w);let m=0;function v(M,b,y,S=1){p.setXYZ(m,M,b,n(M,b)+s),h.setXYZW(m++,y.r,y.g,y.b,S)}return M=>{m=0;for(let b=0;b<=a;b++)M(2*b/a-1,v);o?.value>.78&&u(),p.needsUpdate=h.needsUpdate=!0,l.computeBoundingSphere()}}function Xt(i){const t=new qe;t.name="Anime articulation";const a={value:1},c={value:0},n=dt(t,"Mouth · lip line, enamel, cavity and tongue",56,18,i,.0026,a,c),s=dt(t,"Nose · underside accent",10,5,i,.0015),o=new ce(9656649),e=new ce(12613992),l=new ce(16774380),r=new ce(5710643),p=new ce(14843778),h=new ce(12277094),f=new ce;let k,d,w;function u({jawOpen:v=0,smile:M=0,pucker:b=0}={}){if(k===v&&d===M&&w===b)return;k=v,d=M,w=b;const y=Me(v),S=Me(b),x=Me(M)*(1-S),j=.071+.024*x-.041*S+.002*y;c.value=j;const A=Te(.01,.18,y);a.value=(1-A)*(1-x)*(1-S),f.copy(o).lerp(r,.8*A),n((F,z)=>{const L=(j+.092*a.value)*F,O=F*F,U=Math.sqrt(1-O),T=.1517+(.003+.014*x)*O+.004*x-.002*S-.075*y*(.13*(1-x)+.34*S)*(1-U),g=.075*y*U*(1-.38*O*(1-S)),C=T-g,Y=(.0037+6e-4*S)*Math.pow(U,.64),W=a.value*(1-Te(.004,.024,Math.abs(L))),J=(.72+.28*A)*(1-.91*W);z(L,T+1.8*Y,f,0),z(L,T+.8*Y,f,J),z(L,T,f,J);const B=g*(.16+.18*x)*(1-S)*(1-Te(.55,.95,Math.abs(F)));z(L,T,l,A),z(L,T-B,l,A),z(L,T-B,r,A);const Z=C+g*.42*(1-O*(1-.61*S)),ae=T-B;z(L,(2*ae+Z)/3,r,A),z(L,(ae+2*Z)/3,r,A),z(L,Z,r,A),z(L,Z,p,A),z(L,(Z+C)/2,p,A),z(L,C,h,A),z(L,C,o,J),z(L,C-.8*Y,o,J),z(L,C-1.8*Y,o,0);const ee=T-.075*y-.029;z(L,ee+.014,e,0),z(L,ee,e,.31*(1-Te(0,.65,Math.abs(L/j)))),z(L,ee-.013,e,0)}),s((F,z)=>{const L=.009*F,O=.252-.003*F,U=.65*(1-F*F)**2;z(L,O+.025,e,0),z(L,O+.007,e,U*.59),z(L,O,o,U),z(L,O-.004,e,U*.63),z(L,O-.011,e,0)})}function m(){for(const v of t.children)v.geometry.dispose(),v.material.dispose();t.removeFromParent(),t.clear()}return u(),{group:t,update:u,dispose:m}}const K=2*Math.PI;function yt(i,t){const a=new Map,c=[];for(let o=0;o<i.length;o+=3){const e=i[o],l=i[o+1],r=i[o+2];!t[e]&&!t[l]&&!t[r]?c.push(e,l,r):t[e]&&!t[l]&&!t[r]?a.set(l,r):t[l]&&!t[r]&&!t[e]?a.set(r,e):t[r]&&!t[e]&&!t[l]&&a.set(e,l)}const n=[];let s=a.keys().next().value;for(;a.has(s);){n.push(s);const o=a.get(s);a.delete(s),s=o}if(a.size||n.length<3||s!==n[0])throw Error("Expected one closed neck opening");return{ring:n,triangles:Uint32Array.from(c)}}function Jt(i,t,a){const c=e=>Math.atan2(t[3*e],t[3*e+2]-a);let n=0;for(let e=1;e<i.length;e++)Math.abs(c(i[e]))<Math.abs(c(i[n]))&&(n=e);const s=i.slice(n).concat(i.slice(0,n)),o=s.map((e,l)=>c(e)+(l&&c(e)<-.5?K:0));for(let e=1;e<o.length;e++)o[e]-o[e-1]>Math.PI&&(o[e]-=K),o[e]<o[e-1]-Math.PI&&(o[e]+=K);for(let e=0;e<5;e++)for(let l=0;l<o.length;l++){const r=l?o[l-1]:o.at(-1)-K,p=l+1===o.length?o[0]+K:o[l+1];o[l]=.5*o[l]+.25*(r+p)}return{ids:s,angles:o}}function $t(i,t,a){const c=t.angles.length,n=a.angles.length,s=({angles:l},r)=>r>=l.length?1/0:(l[r]+(r+1===l.length?l[0]+K:l[r+1]))*.5;let o=0,e=0;for(;o<c||e<n;){const l=t.start+o%c,r=a.start+e%n;s(t,o)<s(a,e)?i.push(l,t.start+ ++o%c,r):i.push(l,a.start+ ++e%n,r)}}function Gt(i,t){const a=d=>i[3*d]/.2093,c=d=>(i[3*d+2]+.05)/.2455,n=Uint8Array.from({length:i.length/3},(d,w)=>+(i[3*w+1]<.38&&a(w)**2+c(w)**2<1)),s=yt(t,n),o=[],e=[],l=new Map;function r(d,w){if(n[d])return r(w,d);const u=d*n.length+w;if(l.has(u))return l.get(u);const m=a(d),v=c(d),M=a(w)-m,b=c(w)-v,y=m*M+v*b,S=M*M+b*b,x=(-y-Math.sqrt(y*y-S*(m*m+v*v-1)))/S,j=Math.atan2((m+x*M)*.2093,(v+x*b)*.2455),A=o.length;return o.push({a:d,b:w,t:x,theta:j<0?j+K:j}),l.set(u,A),A}for(let d=0;d<t.length;d+=3){const w=n[t[d]]+n[t[d+1]]+n[t[d+2]];if(!w||w===3)continue;const u=[];for(let m=0;m<3;m++){const v=t[d+m],M=t[d+(m+1)%3];n[v]||u.push(~v),n[v]!==n[M]&&u.push(r(v,M))}for(let m=2;m<u.length;m++)e.push(u[0],u[m-1],u[m])}const p=o.map((d,w)=>w).sort((d,w)=>o[d].theta-o[w].theta),h=p.map(d=>o[d]),f=new Map(p.map((d,w)=>[d,w])),k=new Map(s.ring.map((d,w)=>[d,w+h.length]));return{...s,rim:h,angles:h.map(d=>d.theta),patch:e.map(d=>d<0?k.get(~d):f.get(d))}}const se=128,Ze=Array.from({length:se},(i,t)=>t*K/se);function pt(i){const t=i.angles,a=t.length;return Ze.map(c=>{c<t[0]&&(c+=K);let n=0;for(;n+1<a&&t[n+1]<c;)n++;const s=(n+1)%a,o=t[s]+(s?0:K),e=le((c-t[n])/(o-t[n]),0,1);return[i.start+n,i.start+s,e]})}const he=(i,t)=>new P().fromArray(i,3*t),_e=(i,[t,a,c])=>he(i,t).lerp(he(i,a),c);function Kt(i,t,a,c){const n=new Uint8Array(c),s=new P,o=new P,e=new P,l=new P,r=new P,p=new P,h=new P,f=new P;return(k,d,w)=>{n.fill(0);for(let u=0;u<30;u++){let m=!1;for(let v=0;v<t;v+=3){const M=i[v],b=i[v+1],y=i[v+2];if(n[M]<u&&n[b]<u&&n[y]<u)continue;s.fromArray(k,3*M),o.fromArray(k,3*b),e.fromArray(k,3*y),l.fromArray(d,3*M).add(f.fromArray(d,3*b)).add(f.fromArray(d,3*y)).normalize(),r.subVectors(o,e),p.subVectors(e,s),h.subVectors(s,o),f.crossVectors(p,h);const S=f.dot(l),x=Math.min(.015**2,.055*Math.max(r.lengthSq(),p.lengthSq(),h.lengthSq())),j=Math.max(x,f.length()*w);if(S>=j*.9999)continue;r.cross(l),p.cross(l),h.cross(l),M<a&&r.set(0,0,0),b<a&&p.set(0,0,0),y<a&&h.set(0,0,0);const A=(j-S)/Math.max(1e-10,r.lengthSq()+p.lengthSq()+h.lengthSq());M>=a&&(s.addScaledVector(r,A).toArray(k,3*M),n[M]=u+1),b>=a&&(o.addScaledVector(p,A).toArray(k,3*b),n[b]=u+1),y>=a&&(e.addScaledVector(h,A).toArray(k,3*y),n[y]=u+1),m=!0}if(!m)break}}}function Ht(i){const t=[],a=i.anchor,c=i.triangles;for(let n=0;n<c.length;n++){const s=c[n]*3,o=c[n%3===2?n-2:n+1]*3;a[s+1]>1.4&&a[s+1]<1.54&&t.push(s,o)}return(n,s)=>{let o=0,e=-1/0,l=1/0;for(let r=0;r<t.length;r+=2){const p=t[r],h=t[r+1],f=n[p+1],k=n[h+1];if(!(f<=s&&k>s))continue;const d=(s-f)/(k-f),w=n[p]+d*(n[h]-n[p]),u=n[p+2]+d*(n[h+2]-n[p+2]);o=Math.max(o,Math.abs(w)),e=Math.max(e,u),l=Math.min(l,u)}return{width:o,front:e,back:l}}}function eo(i,t){const a=i.anchor,c=Uint8Array.from({length:i.vertexCount},(E,_)=>+(_<Tt&&a[3*_+1]>1.466-.01*V(.012,.049,a[3*_+2]))),n=yt(i.triangles,c),s=t.getObjectByName("Anime face").geometry,o=s.attributes.position.array,e=Gt(o,s.index.array);s.setIndex(new X(e.triangles,1));const l=Jt(n.ring,a,0),r={angles:e.angles},p=8,h=15,f=p+h;l.start=0;const k=E=>l.ids.length+(E-1)*se;r.start=k(f);const d=r.start+e.rim.length,w=d+e.ring.length,u=new Ue,m=[],v=new Float32Array(3*w),M=new Float32Array(w),b=new Float32Array(v.length),y=new Float32Array(se*3),S=new Float32Array(se*3);let x=l,j;for(let E=1;E<=f;E++){const _=E===f?r:{angles:Ze,start:k(E)},D=E<=p?.25*E/p:.25+.75*(E-p)/h;M.fill(D,_.start,_.start+_.angles.length),$t(m,x,_),E===p&&(j=m.length),x=_}const A=Kt(m,j,k(1),k(p+1));m.push(...e.patch.map(E=>r.start+E)),M.fill(1,d),u.setAttribute("position",new X(v,3).setUsage(fe)),u.setAttribute("normal",new X(b,3).setUsage(fe)),u.setAttribute("neck",new X(M,1)),u.setAttribute("ear",new X(new Int8Array(v.length),3)),u.setIndex(m);const F=new Pe(u,t.getObjectByName("Anime face").material);F.name="Anime neck",t.add(F);const z=pt(l),L=pt(r),O=Ht(i),U=i.jointNames.indexOf("neck_01"),Q=i.jointNames.indexOf("neck_02"),T=new Ee,g=new Ee,C=new Ee,Y=new Ee,W=new P,J=new P,B=new P;let Z,ae,ee,de,Je;function vt(E){const _=t.scale.x;T.copy(t.quaternion).invert();const D=Oe=>he(E.joints,Oe),$=he(E.restJoints,U).lerp(he(E.restJoints,Q),.57),{width:te,front:H,back:re}=O(E.restBodyPositions??E.restPositions,$.y);Z=le(te*.94/_,.111,.221),ae=Number.isFinite(H)?le((H-re)*.48/_,.126,.222):Z,ee=Number.isFinite(H)?le(((H+re)*.5-$.z)/_,-.045,.079):0,C.fromArray(E.restRotations,4*Q).normalize().invert(),g.fromArray(E.rotations,4*Q).normalize().multiply(C).premultiply(T);const q=new P(0,1,0).applyQuaternion(g),oe=V(0,.63,-q.z),ue=new P(0,-.17-.16*oe,.041).multiplyScalar(_),Ae=ue.clone().applyQuaternion(g).sub(ue);Ae.addScaledVector(q,Math.max(0,-q.z)*.13*_),C.fromArray(E.restRotations,4*U).normalize().invert(),Y.fromArray(E.rotations,4*U).normalize().multiply(C).premultiply(T);const ze=new P(0,1,0),Ce=V(.6,.98,Math.abs(q.x)),Se=V(.84,.99,q.z)+V(.7,.99,-q.z),ge=q.z-B.copy(ze).applyQuaternion(Y).z,we=Math.min(.16,Math.hypot(.16*Ce,.16*Se,.13*V(.28,.64,ge)));we&&Ae.addScaledVector(q.lerp(ze,.65).normalize(),_*we),t.position.add(Ae.applyQuaternion(t.quaternion)),Je=.72-.47*V(.15,.38,ge);const pe=Math.abs(C.copy(g).invert().multiply(Y).y);g.slerp(Y,.58-.12*V(.04,.19,pe)),de=2*Math.atan2(g.y,g.w),de>Math.PI&&(de-=K),de<-Math.PI&&(de+=K),J.copy(t.position),W.copy(D(U)).lerp(D(Q),.57).sub(J).applyQuaternion(T).divideScalar(_)}function xt(E){const _=y.length;for(let D=1;D<=p;D++){const $=k(D)*3,te=M[k(D)],H=b.subarray($,$+_),re=.65*V(0,.04,te)*V(.27,.15,te);S.set(H);for(let q=0;q<6;q++){y.set(H);for(let oe=0;oe<_;oe++){const ue=(y[(oe+_-3)%_]+y[(oe+3)%_])*.5;H[oe]+=re*(ue-y[oe])}}for(let q=0;q<_;q+=3)E.fromArray(S,q),B.fromArray(H,q).normalize().sub(E).clampLength(0,.16).add(E).normalize().toArray(H,q)}}function bt(E){const _=t.scale.x,D=s.attributes.normal.array;l.ids.forEach((R,N)=>{B.fromArray(E.positions,R*3).sub(J).applyQuaternion(T).divideScalar(_).toArray(v,3*N),B.fromArray(E.normals,R*3).applyQuaternion(T).toArray(b,3*N)}),e.ring.forEach((R,N)=>{B.fromArray(o,3*R).toArray(v,3*(d+N)),B.fromArray(D,3*R).toArray(b,3*(d+N))}),e.rim.forEach(({a:R,b:N,t:me},ye)=>{const je=3*(r.start+ye);B.fromArray(o,3*R).lerp(he(o,N),me).toArray(v,je),B.fromArray(D,3*R).lerp(he(D,N),me).normalize().toArray(b,je)});const $=new P(0,1,0).applyQuaternion(g);let te=-1/0;for(let R=0;R<l.ids.length;R++)te=Math.max(te,B.fromArray(v,3*R).dot($));const H=Math.max(0,te+.026-W.dot($)),re=W.clone().addScaledVector($,H),q=new P(0,1,.19).applyQuaternion(g).normalize(),{neckAxis:oe,neckCenter:ue,neckFade:Ae}=F.material.uniforms;oe.value.copy(q),ue.value.set(0,0,ee).applyQuaternion(g).add(re),Ae.value.set($.x,$.y,$.z,-te).multiplyScalar(1/(re.dot($)-te));const ze=L.map(R=>_e(v,R)),Ce=L.map(R=>_e(b,R).normalize()),Se=new P,ge=new P,we=new P,pe=new P,Oe=new P,$e=new P,Mt=new P(0,1,0);for(let R=0;R<se;R++){let He=function(G,ne,Le,Fe,Ve,Ie){const ie=1-ne;B.copy(Le).multiplyScalar(ie*ie*(1+2*ne)).addScaledVector(Fe,ne*ne*(1+2*ie)).addScaledVector(Ve,ne*ie*ie).addScaledVector(Ie,-ie*ne*ne).toArray(v,3*(k(G)+R))};const N=Ze[R],me=Math.sin(N),ye=Math.cos(N),je=_e(v,z[R]),Be=_e(b,z[R]).normalize(),Ge=new P(me*Z,0,ye*ae+ee).applyQuaternion(g).add(re),Ye=new P(me,0,ye).applyQuaternion(g),kt=q.clone().addScaledVector(Ye,-le(Be.dot(q)/Math.max(.3,Be.dot(Ye)),0,2.5)),Ke=Math.max(.012,Ge.clone().sub(je).dot(q)),At=kt.multiplyScalar(Ke),zt=q.clone().multiplyScalar(Ke*.9);for(let G=1;G<=p;G++)He(G,G/p,je,Ge,At,zt),B.copy(Be).lerp(Ye,G/p).normalize().toArray(b,3*(k(G)+R));for(let G=1;G<h;G++){const ne=G/h,Le=N-de*ne,Fe=Le+de;we.set(Z*Math.sin(Le),0,ae*Math.cos(Le)+ee).applyQuaternion(g).add(re);const Ve=(Fe/K+1)*se,Ie=Math.floor(Ve)%se,ie=(Ie+1)%se;Se.copy(ze[Ie]).lerp(ze[ie],Ve%1),ge.copy(Ce[Ie]).lerp(Ce[ie],Ve%1).normalize(),pe.set(Math.sin(Fe),0,Math.cos(Fe));const et=V(.4,-.9,pe.z),tt=Se.distanceTo(we);Oe.copy(q).multiplyScalar(tt*(1.05+.18*et)),$e.copy(pe).multiplyScalar(-ge.y).addScaledVector(Mt,ge.dot(pe)).normalize().multiplyScalar(tt*(.83+.12*et)),He(p+G,ne,we,Se,Oe,$e)}}A(v,b,Je),u.computeVertexNormals(),xt(pe),l.ids.forEach((R,N)=>B.fromArray(E.normals,R*3).applyQuaternion(T).toArray(b,3*N)),e.ring.forEach((R,N)=>B.fromArray(D,R*3).toArray(b,3*(d+N))),e.rim.forEach(({a:R,b:N,t:me},ye)=>B.fromArray(D,3*R).lerp(he(D,N),me).normalize().toArray(b,3*(r.start+ye))),u.attributes.position.needsUpdate=!0,u.attributes.normal.needsUpdate=!0,u.computeBoundingSphere()}return{prepare:vt,update:bt,removed:c,triangles:n.triangles,dispose:()=>u.dispose()}}function co(){let i,t,a;function c(n,s){if(!s?.group.visible)return n;const{toWelded:o,contactLayout:e}=n.userData;if(n!==i||t!==e){if(a?.dispose(),a=new Ue,!o)a.setIndex(new X(s.triangles,1));else{const l=n.index.array,r=[],p=Math.min(l.length,n.drawRange.start+n.drawRange.count),h=f=>s.removed[o[l[f]]];for(let f=n.drawRange.start;f<p;f+=3)h(f)||h(f+1)||h(f+2)||r.push(l[f],l[f+1],l[f+2]);a.setIndex(r)}a.userData=n.userData,a.attributes=n.attributes,i=n,t=e}return a.boundingBox=n.boundingBox,a.boundingSphere=n.boundingSphere,a}return{update:c,dispose:()=>a?.dispose()}}function mt(i,t){const a=o=>t[i.indexOf(o)]??0,c=o=>(a(o+"L")+a(o+"R"))*.5,n=o=>Math.max(a("browRaiseIn"+o),a("browRaiseOuter"+o)),s=o=>Math.min(1,a("eyeBlink"+o)+a("eyeSquintInner"+o)*.45);return{blinkLeft:s("L"),blinkRight:s("R"),browLeft:n("L"),browRight:n("R"),lookX:c("eyeLookLeft")-c("eyeLookRight"),lookY:c("eyeLookUp")-c("eyeLookDown"),smile:c("mouthCornerPull"),jawOpen:a("jawOpen"),pucker:Math.max(c("mouthLipsPurseU"),c("mouthFunnelU"))}}function to(){const i=new qe;i.name="Anime face rig";const t=new Xe({uniforms:{...Lt(),skin:{value:new ce("#e7bbaa")},jawOpen:{value:0},neckAxis:{value:new P(0,1,0)},neckCenter:{value:new P},neckFade:{value:new Re}},vertexShader:`
      ${jt}
      varying vec3 local,viewNormal,fold,axis,sight,toEye,headLight,headFill;
      varying float neckAmount;
      attribute vec3 ear;
      attribute float neck;
      varying vec4 headClip;
      void main(){
        local=position;
        vec3 key=animeKey();
        headLight=normalize((vec4(key,0.)*modelMatrix).xyz);
        headFill=normalize((vec4(key*vec3(-1.,1.,-1.),0.)*modelMatrix).xyz);
        neckAmount=neck;
        axis=normalize(vec3(modelViewMatrix[0][2],modelViewMatrix[1][2],modelViewMatrix[2][2]));
        fold=ear;
        viewNormal=normalMatrix*normal;
        vec4 view=modelViewMatrix*vec4(position,1.);
        toEye=-view.xyz;
        sight=projectionMatrix[2][3]==0.?vec3(0.,0.,1.):-view.xyz;
        gl_Position=projectionMatrix*view;
        headClip=gl_Position;
      }`,fragmentShader:`
      ${St}
      ${Nt}
      uniform vec3 skin,neckAxis,neckCenter;
      uniform float jawOpen;
      uniform vec4 neckFade;
      varying vec3 local,viewNormal,fold,axis,sight,toEye,headLight,headFill;
      varying float neckAmount;
      void main(){
        vec3 n=normalize(viewNormal);
        // The broad planes of the skull receive the light. The small
        // eye socket and lip normals never get a vote on a face shadow.
        float front=smoothstep(-.22,.31,local.z);
        float base=local.y+.445*front-.01;
        float feather=.016+.109*animeSoftness;
        // Turn the cheek up into the ear. Move its light boundary with
        // the same hinge as the surface and roll it with the studio key.
        float z=local.z;
        float floorY=.21-z*(1.8-z*(7.2-12.*z));
        floorY-=.09*jawOpen*(1.-smoothstep(.09,.24,floorY))*smoothstep(.102,.294,z);
        floorY+=.043*(headLight.y-.7)-.12*local.x*headLight.x;
        float cheekZone=smoothstep(.065,.145,abs(local.x))*smoothstep(-.045,.015,z)*
          (1.-smoothstep(.211,.282,z))*(1.-smoothstep(.195,.292,local.y));
        float band=max(.006+.025*animeSoftness,.5*fwidth(local.y-floorY));
        float chin=smoothstep(-band,band,local.y-floorY);
        float soft=mix(smoothstep(.374-feather,.374+feather,base),chin,cheekZone);
        vec3 plane=normalize((local-vec3(0.,.48,0.))*vec3(1.29,1.,1.));
        float key=.86+.14*smoothstep(-.34,.8,dot(plane,headLight));
        // Two mirrored, head-local shadow boundaries describe the
        // forehead, cheek and bridge. Azimuth moves the terminator
        // sideways. Elevation independently controls the jaw accent.
        float lateral=-clamp(18.*headLight.x,-1.,1.)*local.x;
        float horizontal=length(headLight.xz);
        float yaw=acos(clamp(headLight.z/max(.00001,horizontal),-1.,1.));
        float bridge=.046*exp(-pow(abs(local.y-.305)*15.,2.));
        float temple=.064*exp(-pow(abs(local.y-.47)*9.,2.));
        float distanceToShadow=lateral+.295*yaw-.49+temple-bridge;
        float side=smoothstep(-feather,feather,distanceToShadow);
        // Carry a sidelight around the temple instead of fading a
        // detached patch to zero at the edge of the facial plane.
        float cap=1.-smoothstep(-.18,.14,dot(plane,headLight));
        float portrait=smoothstep(-.06,.26,local.z)*(1.-smoothstep(.54,.79,local.y));
        float power=smoothstep(.004,.22,horizontal)*smoothstep(.27,.79,yaw);
        float face=mix(cap,side,portrait)*power*smoothstep(-.28,-.06,local.z);
        float jaw=(1.-smoothstep(.0,.086,local.y))*smoothstep(-.38,.18,local.z);
        float accent=.19*jaw*smoothstep(-.16,.89,headLight.y);
        float k=soft*key*(1.-min(.83,animeFaceLight*(1.14*face+2.*accent)));
        // Fade out the painted boundary at the temples. The rear skull
        // catches the studio key and counterlight on a smooth ellipsoid.
        vec3 dome=normalize((local-vec3(0.,.607,-.012))*vec3(1.48,1.,1.18));
        float sky=dot(dome,headLight);
        float bounce=dot(dome,headFill);
        float diff=sky-bounce;
        float lift=.5*(sky+bounce+sqrt(diff*diff+.182))+
          dome.x*(.08*dome.x+.67*headLight.x);
        float blur=.048+.158*animeSoftness;
        float broad=smoothstep(-.17,.96,lift);
        float spot=smoothstep(.21-blur,.21+blur,lift);
        float curved=mix(broad,spot,.54+.32*animeBands);
        float nape=(1.-smoothstep(.17,.29,local.y))*(1.-smoothstep(.05,.32,abs(local.x)));
        float rearKey=curved*(.92+.08*smoothstep(.3,.92,lift))*(1.-.17*nape);
        k=mix(rearKey,k,smoothstep(-.262,-.066,local.z));
        vec3 shadowTone=mix(vec3(.95,1.045,1.06),vec3(1.01,.725,.664),animeWarmth);
        vec3 day=vec3(1.175,1.546,1.586);
        vec3 color=skin*mix(day,shadowTone,min(1.4,2.*animeShadow*(1.-k)));
        vec2 cheek=(vec2(abs(local.x),local.y)-vec2(.219,.296))*vec2(9.,16.);
        color=mix(color,vec3(1.,.32,.26),.20*exp(-dot(cheek,cheek))*front);
        bool earSurface=dot(fold,fold)>.5;
        // Use the exterior of each projected shell, never a grazing
        // normal on an interior landmark. The ears have their own rim.
        float ink=headOutline(2.*animeInk,earSurface?.022:.0075);
        if(earSurface){
          // A curved inner fold runs from the root to the concha.
          vec2 p=fold.xy;
          float d=length((p-vec2(-.111,.13))*vec2(1.18,1.));
          float hollow=1.-smoothstep(.282,.897,d);
          float lip=(1.-smoothstep(.014,.1,abs(d-.67)))*smoothstep(-.46,.08,p.y);
          float inner=(1.-smoothstep(.017,.088,abs(d-.51)))*smoothstep(.22,.48,p.y);
          // The outer bowl and the projecting tragus meet below
          // the opening. Scale their strokes by the local slope.
          float ridge=p.x-.306+.112*cos(12.*(p.y-.081));
          float line=(1.-smoothstep(.025,.115,abs(ridge)))*(1.-smoothstep(.29,.47,abs(p.y-.01)));
          float rim=p.x+.57-4.3*p.y*p.y;
          float curve=abs(rim)*inversesqrt(1.+74.*p.y*p.y);
          float foldInk=(1.-smoothstep(.012,.065,curve))*(1.-smoothstep(.19,.36,p.x));
          float bowl=smoothstep(-.2,.27,ridge)*(1.-smoothstep(.28,.63,d));
          float outer=smoothstep(-.08,.36,fold.z);
          vec3 baseTone=mix(vec3(1.03,1.,1.07),vec3(1.17,1.35,1.40),smoothstep(-.85,-.14,fold.z));
          // Carry the head tone into the root. Restrict warm reflected
          // light and painted line work to the thin outer fold.
          vec3 earTone=skin*mix(baseTone,vec3(.868,.711,.68),outer*hollow);
          float rimLight=smoothstep(.54,.93,d)*(1.-smoothstep(.43,.88,p.x));
          color=mix(color,earTone,.37+.46*outer);
          color+=skin*vec3(.13,.019,.006)*animeWarmth*rimLight;
          float pigment=max(lip*.638+inner*.4,max(line*.55,foldInk*.33)+bowl*.13);
          color*=1.-outer*min(.92,2.*animeDetailInk*pigment);
          ink*=1.-smoothstep(.69,.94,p.x);
        }
        if(neckAmount>-.5){
          // The collar flares into the shoulders. A grazing normal on
          // this slope can draw a second edge inside the neck. Only
          // admit ink near the two flanks of the rotating neck axis.
          vec3 p=local-neckCenter;
          vec3 radius=p-neckAxis*dot(p,neckAxis);
          vec3 turn=axis-neckAxis*dot(axis,neckAxis);
          float inward=abs(dot(radius,turn))/max(.0001,length(radius)*length(turn));
          float flank=1.-smoothstep(.21,.51,inward);
          float rearJoin=smoothstep(.56,.93,neckAmount)*smoothstep(.19,.82,-axis.z);
          ink=animeOutline(n,normalize(sight),toEye)*flank*(1.-rearJoin);
          // Light the collar once and place the line after blending.
          vec3 lower=animeThroat(skin,dot(n,mat3(viewMatrix)*animeKey()),.115);
          // Use the moving neck cylinder for the broad shadow. The
          // stepped edge of the source cut must not draw a forked line.
          vec3 outward=radius/max(.0001,length(radius));
          float keySide=dot(outward,headLight);
          float fillSide=dot(outward,headFill);
          float level=dot(neckAxis,headLight);
          float anterior=smoothstep(-.2,.99,outward.z);
          float arch=smoothstep(.58,1.,-outward.z);
          // Roll the jaw shadow around the throat. Leave the nape
          // exposed to the counterlight below the base of the skull.
          float reach=.586+.12*arch-.506*anterior+.087*(.7-level)+.033*fillSide;
          float tilt=outward.x*headLight.x;
          reach+=.08*arch*tilt;
          float edge=.072+.156*animeSoftness+.13*arch;
          float under=smoothstep(reach-edge,reach+edge,mix(neckAmount,.25+2.18*dot(p,neckAxis),.75*anterior));
          float indirect=mix(keySide,.2+.8*fillSide,(1.-anterior)*(1.-under));
          float contact=.11+under*(.58+.61*anterior)*smoothstep(-.45,.85,level);
          contact+=.17*arch*smoothstep(.08,.6,neckAmount)*(1.-under)*smoothstep(.03,.98,level);
          contact*=1.-.56*anterior;
          contact+=.035*smoothstep(-.3,.35,tilt)*arch;
          vec3 throat=animeThroat(skin,indirect,contact);
          float collar=neckAmount<.25?smoothstep(0.,1.,dot(neckFade,vec4(local,1.))):1.;
          vec3 shaded=animeChinShade(mix(lower,throat,collar),skin,local,headLight,jawOpen);
          color=mix(shaded,color,smoothstep(.66,1.,neckAmount));
        }
        color=mix(color,vec3(.13,.047,.039),ink*smoothstep(0.,.18,animeInk));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}),a=qt(t);for(const{geometry:h}of a.group.children){const f=h.attributes.position.count;h.attributes.neck||h.setAttribute("neck",new ot(new Int8Array(f).fill(-1),1)),h.attributes.ear||h.setAttribute("ear",new ot(f*3,3))}const c=a.group.children.map(h=>{const f=Yt(h.geometry);return Object.assign(t.uniforms,f.uniforms),h.onBeforeRender=(k,d,w)=>{f.update(h,w),Object.assign(t.uniforms,f.uniforms),t.uniformsNeedUpdate=!0},f}),n=Wt(a.depth),s=Xt(a.depth);i.add(a.group,n.group,s.group);let o;function e(h,f){f&&t.uniforms.skin.value.set(f);const k=JSON.stringify(h);o!==k&&(t.uniforms.jawOpen.value=Qe.clamp(h.jawOpen??0,0,1),a.update(h),n.update(h),s.update(h),o=k)}function l(){for(const h of c)h.dispose();n.dispose(),s.dispose(),a.dispose(),t.dispose(),i.removeFromParent()}function r(h,f){h.animeHead.value=i.visible,i.visible&&(h.animeViewToHead.value.copy(i.matrixWorld).invert().multiply(f.matrixWorld),h.animeJawOpen.value=t.uniforms.jawOpen.value)}e({});const p=n.level+.02;return{group:i,head:a.head,update:e,dispose:l,projectChin:r,shading:h=>Ft(t.uniforms,h),eyeSeat:new P(0,p,a.depth(0,p))}}function ho(i){const t=to(),a=i.jointNames.indexOf("head"),c=new P,n=new Ee,s=eo(i,t.group),o=new De,e=new P(0,-.262,.054);let l,r,p;function h(d,w){if(d.restPositions!==l){l=d.restPositions;const u=d.restJoints[3*a+1];r=(Vt(l)[1]-u)/.738,o.makeScale(r,r,r).setPosition(c.fromArray(d.restJoints,3*a).addScaledVector(e,r))}c.fromArray(d.joints,3*a),n.fromArray(d.restRotations,4*a).normalize().invert(),t.group.quaternion.fromArray(d.rotations,4*a).normalize().multiply(n),t.group.scale.setScalar(r),t.group.position.copy(e).multiplyScalar(r).applyQuaternion(t.group.quaternion).add(c),p=null,t.update(mt(i.head.rawControls,d.head.raw),w.skin),t.shading(w),s.prepare(d)}function f(d,w){const u=i.head.rawControls;p??=Ot(u,d.head.raw);const m=w?p(w):d.head.raw;return t.update(mt(u,m)),m}function k(d){return s.update(d),{positions:d.positions,normals:d.normals,triangles:s.triangles}}return{...t,restMatrix:o,gaze:f,surface:k,update:h,removed:s.removed,triangles:s.triangles,dispose(){s.dispose(),t.dispose()}}}export{ho as a,co as n};
