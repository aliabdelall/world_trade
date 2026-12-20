import{C as G}from"./fabric-DparE7iM.js";import{B as P,a as g,l as L,y as _,D as I,M as D,ah as W,C as E,W as j,U as q,Y as J,b as Y,aJ as Z,_ as H,cS as K}from"./three.core-D8pcPryA.js";function M(n,e){const u=n.itemSize,o=new n.array.constructor(e.length*u);for(let i=0,a=0;i<e.length;i++){const c=e[i]*u;for(let s=0;s<u;s++)o[a++]=n.array[c+s]}return new g(o,u,n.normalized)}function ee(n){const{body:e,geometry:u}=n,o=new P,i=e.baseIndex;o.setIndex(new g(e.indices.slice(),1)),o.setAttribute("position",M(u.attributes.position,i)),o.setAttribute("normal",M(n.exportNormals(),i));const a=Float32Array.from(e.nativeOnly?e.uv:e.tileUV??e.uv);if(e.tileUV&&o.setAttribute("uv1",new g(e.uv.slice(),2)),!e.tileUV&&e.engine==="epic")for(let c=0;c<a.length;c+=2)a[c]*=.5;return o.setAttribute("uv",new g(a,2)),o}function Q(n,e,u,o){const i=e*u,a=new Uint32Array(n[0].buffer),c=n.map(t=>new Uint32Array(t.buffer)),s=new Int32Array(i);let v=0,p=0;for(let t=0;t<i;t++)a[t]&&(t>=e&&!a[t-e]||t<i-e&&!a[t+e]||t%e!==0&&!a[t-1]||t%e<e-1&&!a[t+1])&&(s[p++]=t);function f(t,l){if(!a[l]){for(const r of c)r[l]=r[t];s[p++]=l}}for(let t=0;t<o&&v<p;t++){const l=p;for(;v<l;){const r=s[v++];r>=e&&f(r,r-e),r<i-e&&f(r,r+e),r%e&&f(r,r-1),r%e<e-1&&f(r,r+1)}}}function k(n,e,u,o,i=!1){const a=new J(n,e,u);return a.name=o,a.colorSpace=i?Y:Z,a.magFilter=H,a.minFilter=K,a.generateMipmaps=!0,a.needsUpdate=!0,a}function te(n,e,u=2048,{tile:o=null}={}){const{figure:i,renderer:a}=n,{surface:c,body:s}=i,v=n.look.shade,p=s.engine==="epic"?2:1,f=o!==null,t=Math.min(u,Math.floor(a.capabilities.maxTextureSize/p)),l=f?t:t*p,r=e.clone();s.tileUV&&r.setAttribute("paintUV",new g(s.tileUV,2));for(const[d,m]of Object.entries(c.attributes))r.setAttribute(d,M(m,s.baseIndex));if(s.lining)for(let d=0;d<s.lining.length;d++)r.attributes.optics.setZ(d,s.lining[d]);const F={...c.uniforms,bakeOutput:{value:0},separateMaps:{value:f},bakeTile:{value:new L(f?p:1,o??0)},clayMode:{value:v==="clay"?1:0}},h=new _({uniforms:F,depthTest:!1,depthWrite:!1,side:I,vertexShader:(s.tileUV?`attribute vec2 paintUV;
`:"")+c.attrs+`
      uniform vec2 bakeTile;
      varying vec3 surfaceP;
      varying vec3 surfaceN;
      void main(){
        `+(s.tileUV?c.assign.replace("vTileUV=uv;","vTileUV=paintUV;"):c.assign)+`
        surfaceP=position;
        surfaceN=normal;
        gl_Position=vec4(2.*vec2(uv.x*bakeTile.x-bakeTile.y,uv.y)-1.,0.,1.);
      }`,fragmentShader:`#include <common>
`+G+`
      varying vec3 surfaceP;
      varying vec3 surfaceN;
      uniform int bakeOutput;
      uniform bool separateMaps;
      void main(){
        // A combined atlas keeps its ordinary AO since it has no live lighting pass.
        SurfaceInfo s=surfaceAt(.82,0.);
        if(bakeOutput==0){
          gl_FragColor=sRGBTransferOETF(vec4(max(separateMaps?s.baseColor:s.albedo,vec3(0.)),1.));
        }else if(bakeOutput==1){
          float r=mix(s.skinRough,.77,s.cloth)-s.stocking*.117+s.micro*.16;
          gl_FragColor=vec4(1.,clamp(mix(r,.63,clayMode),.1,1.),s.paint.metal*(1.-s.cloth)*(1.-s.stocking)*(1.-clayMode),1.);
        }else if(bakeOutput==3){
          gl_FragColor=vec4(s.occlusion,s.cavity,max(s.cloth,s.stocking),1.);
        }else{
          // dFdx and dFdy now span the atlas U/V axes. Convert the physical
          // gradient to the orthonormal tangent space used by glTF viewers.
          vec3 dx=dFdx(surfaceP),dy=dFdy(surfaceP),n=normalize(surfaceN);
          vec3 t=normalize(dx-n*dot(dx,n));
          vec3 b=normalize(cross(n,t))*sign(dot(cross(n,t),dy));
          float skin=(1.-s.cloth)*(1.-s.stocking)*(1.-clayMode);
          float bump=.00042*s.seam+.000065*s.micro+.000105*skin*s.pores;
          vec3 slope=skin*s.relief.slope;
          float strain=lipSlopeGain(vForm,dx,dy);
          float u=dFdx(bump)*strain+dot(slope,dFdx(vForm));
          float v=dFdy(bump)*strain+dot(slope,dFdy(vForm));
          float x=u/max(dot(dx,t),.000001);
          float y=(v-dot(dy,t)*x)/max(dot(dy,b),.000001);
          vec3 result=normalize(vec3(clamp(-vec2(x,y),vec2(-1.4),vec2(1.4)),1.));
          result=blendSurfaceNormal(result,s.mapped.ts,s.mapped.clothDirection,s.mapped,skin,s.cloth*(1.-clayMode));
          gl_FragColor=vec4(result*.5+.5,1.);
        }
      }`}),C=new D(r,h),T=new W;C.frustumCulled=!1;const A=a.getRenderTarget(),V=a.getClearAlpha(),O=a.getClearColor(new E),y=new j(l,t,{depthBuffer:!1,stencilBuffer:!1}),b=[];try{a.setRenderTarget(y),a.setClearColor(0,0);for(let d=0;d<(f?4:3);d++){F.bakeOutput.value=d,h.uniformsNeedUpdate=!0,a.render(C,T);const m=new Uint8Array(l*t*4);a.readRenderTargetPixels(y,0,0,l,t,m);let U=0;for(let x=3;x<m.length;x+=256)m[x]&&U++;if(U<l*t/1600)throw Error("The graphics device could not bake the material atlas.");b.push(m)}}finally{a.setRenderTarget(A),a.setClearColor(O,V),r.dispose(),h.dispose(),y.dispose()}if(Q(b,l,t,Math.ceil(t/185)),f)return{maps:b,w:l,h:t};const[w,N,R]=b,z=k(w,l,t,"Surface color",!0),S=k(N,l,t,"Surface roughness"),B=k(R,l,t,"Surface normal");return new q({map:z,normalMap:B,roughnessMap:S,metalnessMap:S,roughness:1,metalness:c.makeup?.enabled?1:0,name:"Character surface"})}export{te as b,ee as e};
