import{h as B}from"./definitions-Dcmt0nrJ.js";import{O as q,y as $,a$ as A,cK as Z,c9 as U,D as ee,V as te,l as _,S as oe,M as x,z as G,c as W,W as ae,_ as E,f as ie,C as re}from"./three.core-D8pcPryA.js";function ne(a,u,i){const l=[];for(const t of a.children)if(t.visible){if(t===u?.group)for(const r of t.children){if(!r.visible)continue;const d=u.items.find(m=>m.id===r.userData.previewGarmentId);B(d?.type)===i&&l.push(r)}else if(B(t.userData.ultrahumanGarment?.type)===i)for(const r of t.children)r.visible&&r.isMesh&&l.push(r)}return l}function se(a,u){return ne(a,u,"feet").map(i=>i.geometry)}function fe(a,u,{closeUp:i=!1,key:l}={}){const t=i?1.9:3.7,r=i?1536:768,d=f=>new ae(f,f,{minFilter:E,magFilter:E,depthBuffer:!1}),m=d(r),v=d(r),w=d(r),k=d(r/2),y=new q(-t/2,t/2,t/2,-t/2,.01,5);y.position.set(0,3,0),y.up.set(0,0,-1),y.lookAt(0,0,0);const M=new $({side:ee,transparent:!0,blending:U,blendEquation:Z,blendSrc:A,blendDst:A,depthWrite:!1,depthTest:!1,vertexShader:`varying float h; void main(){
      vec4 w=modelMatrix*vec4(position,1.0);h=max(0.,w.y);
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,fragmentShader:`varying float h;
      void main(){gl_FragColor=vec4(exp(-h*${i?210:48}.),exp(-h*3.65),exp(-h*${i?"22.0":"7.5"}),0.);}`}),p=M.clone(),h=new te;p.uniforms.slope={value:new _},p.vertexShader=`uniform vec2 slope;
    varying float h;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);
      h=max(0.,w.y);
      w.xz-=slope*h;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,p.fragmentShader=`varying float h;
    void main(){gl_FragColor=vec4(0.,0.,0.,exp(-h*1.85));}`;const n=new oe,T=new x(void 0,M);T.frustumCulled=!1,n.add(T);const I=new q(-1,1,1,-1,0,1),b=new $({uniforms:{image:{value:null},d:{value:new _}},vertexShader:"varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",fragmentShader:`uniform sampler2D image;uniform vec2 d;varying vec2 v;
    void main(){vec4 col=vec4(0.);float sum=0.;
      for(int i=-12;i<=12;i++){
        float x=float(i)/12.;float w=exp(-4.*x*x);
        col+=w*texture2D(image,v+x*d);
        sum+=w;
      }
      gl_FragColor=col/sum;
    }`}),O=new x(new G(2,2),b),c=new $({uniforms:{nearMap:{value:w.texture},farMap:{value:k.texture},deep:{value:1},guides:{value:1},contactMap:{value:m.texture},contactDetail:{value:0},matteFloor:{value:0},shoes:{value:!1},keyShadow:{value:0},center:{value:new _},radius:{value:new _}},transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetUnits:1,vertexShader:`varying vec2 v;
      varying float sweep;
      varying float fade;
      uniform bool shoes;
      uniform vec2 center,radius;
      void main(){
        v=uv;
        vec4 point=modelViewMatrix*vec4(position,1.);
        float pitch=viewMatrix[1].z;
        sweep=shoes&&isOrthographic?1.-smoothstep(0.,.17,pitch):0.;
        fade=mix(1.,smoothstep(-.035,0.,pitch),sweep);
        vec2 axis=vec2(viewMatrix[0].z,viewMatrix[2].z);
        float depth=modelViewMatrix[3].z-point.z+dot(axis,center);
        float pivot=dot(abs(axis),radius)*.36;
        point.y+=sweep*(.0015+.047*(depth+pivot)+.20*max(0.,depth)*max(0.,depth));
        // In an elevation the whole receiver can overlap the farther foot.
        // Move it behind the subject without changing its ortho projection.
        point.z-=sweep*${t};
        gl_Position=projectionMatrix*point;
      }`,fragmentShader:`varying vec2 v;
      varying float sweep;
      varying float fade;
      uniform sampler2D nearMap,farMap;uniform float deep,guides,keyShadow;
      uniform sampler2D contactMap;
      uniform float contactDetail,matteFloor;
      void main(){
        vec2 p=(v-.5)*${t};
        float r=length(p);
        vec4 t=texture2D(nearMap,v);
        vec4 f=texture2D(farMap,v);
        float shadow=clamp(${i?".61*t.r+.19*t.b+.14*f.g":".84*t.r+.34*t.b+.59*f.g"},0.,.97);
        if(contactDetail>0.){
          // Reuse the original projection before its two blur kernels.
          // Squaring the height falloff keeps the darkest band under
          // touching pads and opens space beneath an elevated heel.
          float local=texture2D(contactMap,v).r;
          float close=.38*local*local+.49*t.r*t.r;
          float focused=min(.97,close+.20*t.b+.34*f.g);
          shadow=mix(shadow,focused,contactDetail);
        }
        if(sweep>0.){
          // At grazing angles many centimetres of ground collapse into a
          // pixel. Filter along that axis. The ratio of height falloffs
          // distinguishes a raised sole from partial coverage at its edge.
          vec2 d=vec2(viewMatrix[0].z,-viewMatrix[2].z)*(.042/${t});
          vec4 soft=.32*t+.22*(texture2D(nearMap,v+d)+texture2D(nearMap,v-d))
            +.12*(texture2D(nearMap,v+2.*d)+texture2D(nearMap,v-2.*d));
          float pressure=clamp(t.r/max(.001,t.g),0.,1.);
          float contact=min(.96,.75*soft.r*pressure+.28*soft.b+.63*f.g);
          float projected=mix(f.a,soft.a,.45*smoothstep(.015,.24,f.g));
          shadow=mix(shadow,contact+keyShadow*projected*(1.-contact),sweep);
        }
        float glow=exp(-dot(p,p)*1.65);
        vec3 dark=mix(vec3(.62,.64,.71),vec3(.024,.028,.045),deep);
        vec3 lit=mix(vec3(.92,.94,.98),vec3(.71,.76,.84),deep);
        float a=exp(-dot(p,p)*mix(1.95,1.6,deep))*(.4+.36*deep);
        vec3 base=mix(dark,lit,glow);
        if(matteFloor>0.){
          float pool=.19+.105*exp(-12.*dot(p-vec2(.17,.04),p-vec2(.17,.04)));
          base=mix(base,vec3(1.,.92,.86)*pool,matteFloor);
          a=mix(a,.99,matteFloor);
        }
        float grid=1.-smoothstep(0.,.6*fwidth(r)+.0005,abs(r-.676));
        float ring=guides*(1.-sweep)*.22*grid;
        float opacity=1.-(1.-a)*(1.-ring)*(1.-shadow);
        vec3 result=mix(base,lit,ring/(ring+a+.00001));
        result=mix(result,vec3(.035,.035,.064),shadow/max(.0001,opacity));
        gl_FragColor=vec4(result,fade*opacity*smoothstep(0.,.24,${i?.91:1.8}-r));
      }`}),s=new x(new G(t,t,48,48),c);s.rotation.x=-Math.PI/2,s.position.y=i?0:-.0015,s.renderOrder=-2,u.add(s);const L=s.position.y,D=new W,K=new W;function H(f,P,N){T.geometry=f;const g=P?se(P,N):[];for(;n.children.length>g.length+1;)n.remove(n.children.at(-1));let S=0;D.makeEmpty();for(const[o,e]of g.entries()){const F=n.children[o+1];if(F)F.geometry=e;else{const j=new x(e,M);j.frustumCulled=!1,n.add(j)}D.union(K.setFromBufferAttribute(e.attributes.position)),S=Math.min(S,D.min.y-Math.max(0,f.boundingBox.min.y))}if(s.position.y=S+L,n.position.y=-S,c.uniforms.shoes.value=!!g.length,g.length){const{min:o,max:e}=D;c.uniforms.center.value.set((o.x+e.x)/2,(o.z+e.z)/2),c.uniforms.radius.value.set((e.x-o.x)/2,(e.z-o.z)/2)}const C=c.uniforms.keyShadow;if(C.value=0,g.length&&l){h.subVectors(l.position,l.target.position).normalize();const o=Math.max(.2,h.y);p.uniforms.slope.value.set(h.x/o,h.z/o),C.value=.54*ie.smoothstep(h.y,0,.35)*Math.min(1,l.intensity/2)}for(const o of n.children){let e=o.children[0];!e&&C.value&&(e=new x(o.geometry,p),e.frustumCulled=!1,o.add(e)),e&&(e.visible=C.value>0,e.geometry=o.geometry)}const Q=a.getRenderTarget(),X=a.getClearAlpha(),Y=a.getClearColor(new re);a.setClearColor(0,0),a.setRenderTarget(m),a.render(n,y);function z(o,e,F,j){b.uniforms.image.value=o.texture,b.uniforms.d.value.set(F/t,j/t),a.setRenderTarget(e),a.render(O,I)}const R=i?.007:.03,V=i?.145:.278;z(m,v,R,0),z(v,w,0,R),z(w,v,V,0),z(v,k,0,V),a.setRenderTarget(Q),a.setClearColor(Y,X)}function J(){s.removeFromParent();for(const f of[s.geometry,O.geometry,M,p,b,c,w,v,k,m])f.dispose()}return{floor:s,surface:c,refresh:H,destroy:J}}export{fe as c,se as f,ne as g};
