import { BASE, E } from "./bioelectric.js";
function statesFor(s,gE){
  const p=BASE;
  const f=(V)=>((p.gKleak+p.gPol/(1+Math.exp((V-p.Vpol)/p.sPol)))+(1-s)*gE)*(V-E.K)
             + ((p.gDep/(1+Math.exp((p.Vdep-V)/p.sDep)))+s*gE)*(V-E.Na) + p.gLeak*(V-p.Eleak);
  const r=[];let prev=f(-110);
  for(let V=-109.8;V<=40;V+=0.2){const c=f(V);if(prev*c<0){let a=V-0.2,b=V;for(let k=0;k<60;k++){const m=(a+b)/2;(f(a)*f(m)<=0?b=m:a=m);}const Vr=(a+b)/2;r.push({V:+Vr.toFixed(1),st:f(Vr+0.05)-f(Vr-0.05)>0});}prev=c;}
  return r;
}
for(const gE of [0,0.01,0.02,0.03,0.04,0.05,0.07,0.10,0.15]){
  const a=statesFor(0,gE), b=statesFor(1,gE);
  console.log(`gExpr=${gE.toFixed(2)}  s=0: ${a.map(x=>x.V+(x.st?"*":"")).join(" ")}   |   s=1: ${b.map(x=>x.V+(x.st?"*":"")).join(" ")}`);
}
