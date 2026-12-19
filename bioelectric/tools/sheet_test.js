const RTF=25.44, E_K=RTF*Math.log(5/140), E_Na=RTF*Math.log(145/12);
const P={gKleak:0.15,gPol:0.30,Vpol:-47,sPol:2.5,gDep:0.12,Vdep:-62,sDep:13,gLeak:0.015,Eleak:-20,C:12.6};
const gP=(V,p)=>p.gKleak+p.gPol/(1+Math.exp((V-p.Vpol)/p.sPol));
const gD=(V,p)=>p.gDep/(1+Math.exp((p.Vdep-V)/p.sDep));
const Iion=(V,p)=>gP(V,p)*(V-E_K)+gD(V,p)*(V-E_Na)+p.gLeak*(V-p.Eleak);
const N=40;
function run(V,ms,ggj,dt=0.05,mod=null){
  for(let t=0;t<ms;t+=dt){
    const dV=new Float64Array(N*N);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=y*N+x; const p=mod?mod(x,y,P):P;
      let c=0; if(x>0)c+=V[i-1]-V[i]; if(x<N-1)c+=V[i+1]-V[i]; if(y>0)c+=V[i-N]-V[i]; if(y<N-1)c+=V[i+N]-V[i];
      dV[i]=(-Iion(V[i],p)+ggj*c)/P.C*dt;
    }
    for(let i=0;i<N*N;i++)V[i]+=dV[i];
  }
  return V;
}
const stats=V=>{let d=0,h=0;for(const v of V){if(v>-45)d++;else h++;}return`dep=${d} pol=${h} mean=${(V.reduce((a,b)=>a+b)/V.length).toFixed(1)}mV`};
// 1. random start, normal coupling -> domains coarsen
let V=new Float64Array(N*N).map(()=>-80+Math.random()*70);
console.log('t=0   ',stats(V));
run(V,200,0.25); console.log('200ms ',stats(V));
run(V,3000,0.25); console.log('3.2s  ',stats(V));
// 2. hyperpolarize a stripe (like misexpressing Kir) then release -> does it persist?
let V2=new Float64Array(N*N).fill(-20.6);
const stripe=(x,y,p)=>(x>14&&x<26)?{...p,gKleak:p.gKleak+0.5}:p;   // extra K conductance in a stripe
run(V2,2000,0.25,0.05,stripe); console.log('stripe on ',stats(V2),'in-stripe V=',V2[20*N+20].toFixed(1),'out V=',V2[20*N+5].toFixed(1));
run(V2,5000,0.25); console.log('stripe off',stats(V2),'in-stripe V=',V2[20*N+20].toFixed(1),'out V=',V2[20*N+5].toFixed(1));
// 3. the same but with gap junctions blocked during release (octanol-like) -> different outcome?
let V3=new Float64Array(N*N).fill(-20.6);
run(V3,2000,0.25,0.05,stripe); run(V3,5000,0.02); console.log('GJ blocked',stats(V3),'in=',V3[20*N+20].toFixed(1),'out=',V3[20*N+5].toFixed(1));
run(V3,5000,0.25); console.log('GJ restored',stats(V3),'in=',V3[20*N+20].toFixed(1),'out=',V3[20*N+5].toFixed(1));
