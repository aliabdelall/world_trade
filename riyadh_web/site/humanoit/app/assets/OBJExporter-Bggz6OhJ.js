import"./three.module-CSaGtfEI.js";import{V as B,C as W,l as L,g as S,ay as N,b as k}from"./three.core-D8pcPryA.js";class G{parse(j){let r="",a=0,v=0,A=0;const n=new B,b=new W,y=new B,M=new L,d=[];function w(e){let m=0,x=0,f=0;const l=e.geometry,t=new S,i=l.getAttribute("position"),u=l.getAttribute("normal"),p=l.getAttribute("uv"),V=l.getIndex();if(r+="o "+e.name+`
`,e.material&&e.material.name&&(r+="usemtl "+e.material.name+`
`),i!==void 0)for(let o=0,s=i.count;o<s;o++,m++)n.fromBufferAttribute(i,o),n.applyMatrix4(e.matrixWorld),r+="v "+n.x+" "+n.y+" "+n.z+`
`;if(p!==void 0)for(let o=0,s=p.count;o<s;o++,f++)M.fromBufferAttribute(p,o),r+="vt "+M.x+" "+M.y+`
`;if(u!==void 0){t.getNormalMatrix(e.matrixWorld);for(let o=0,s=u.count;o<s;o++,x++)y.fromBufferAttribute(u,o),y.applyMatrix3(t).normalize(),r+="vn "+y.x+" "+y.y+" "+y.z+`
`}if(V!==null)for(let o=0,s=V.count;o<s;o+=3){for(let c=0;c<3;c++){const g=V.getX(o+c)+1;d[c]=a+g+(u||p?"/"+(p?v+g:"")+(u?"/"+(A+g):""):"")}r+="f "+d.join(" ")+`
`}else for(let o=0,s=i.count;o<s;o+=3){for(let c=0;c<3;c++){const g=o+c+1;d[c]=a+g+(u||p?"/"+(p?v+g:"")+(u?"/"+(A+g):""):"")}r+="f "+d.join(" ")+`
`}a+=m,v+=f,A+=x}function z(e){let m=0;const x=e.geometry,f=e.type,l=x.getAttribute("position");if(r+="o "+e.name+`
`,l!==void 0)for(let t=0,i=l.count;t<i;t++,m++)n.fromBufferAttribute(l,t),n.applyMatrix4(e.matrixWorld),r+="v "+n.x+" "+n.y+" "+n.z+`
`;if(f==="Line"){r+="l ";for(let t=1,i=l.count;t<=i;t++)r+=a+t+" ";r+=`
`}if(f==="LineSegments")for(let t=1,i=t+1,u=l.count;t<u;t+=2,i=t+1)r+="l "+(a+t)+" "+(a+i)+`
`;a+=m}function C(e){let m=0;const x=e.geometry,f=x.getAttribute("position"),l=x.getAttribute("color");if(r+="o "+e.name+`
`,f!==void 0){for(let t=0,i=f.count;t<i;t++,m++)n.fromBufferAttribute(f,t),n.applyMatrix4(e.matrixWorld),r+="v "+n.x+" "+n.y+" "+n.z,l!==void 0&&(b.fromBufferAttribute(l,t),N.workingToColorSpace(b,k),r+=" "+b.r+" "+b.g+" "+b.b),r+=`
`;r+="p ";for(let t=1,i=f.count;t<=i;t++)r+=a+t+" ";r+=`
`}a+=m}return j.traverse(function(e){e.isMesh===!0&&w(e),e.isLine===!0&&z(e),e.isPoints===!0&&C(e)}),r}}export{G as OBJExporter};
