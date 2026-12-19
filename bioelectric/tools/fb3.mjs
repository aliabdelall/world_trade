import { BASE, Sheet, restStates, E } from "./bioelectric.js";
// states for the two frozen expression states
const withS = (s)=>({...BASE, gKleak:BASE.gKleak+(1-s)*BASE.gExpr, gDep:BASE.gDep, gLeakExtra:0, _s:s});
function statesFor(s){
  const p={...BASE};
  const f=(V)=>{
    const gp=(p.gKleak+p.gPol/(1+Math.exp((V-p.Vpol)/p.sPol)))+(1-s)*p.gExpr;
    const gd=(p.gDep/(1+Math.exp((p.Vdep-V)/p.sDep)))+s*p.gExpr;
    return gp*(V-E.K)+gd*(V-E.Na)+p.gLeak*(V-p.Eleak);
  };
  const r=[];let prev=f(-110);
  for(let V=-109.8;V<=40;V+=0.2){const c=f(V);if(prev*c<0){let a=V-0.2,b=V;for(let k=0;k<60;k++){const m=(a+b)/2;(f(a)*f(m)<=0?b=m:a=m);}const Vr=(a+b)/2;r.push({V:+Vr.toFixed(1),stable:f(Vr+0.05)-f(Vr-0.05)>0});}prev=c;}
  return r;
}
console.log("s=0 (K-rich) states:",JSON.stringify(statesFor(0)));
console.log("s=1 (Na-rich) states:",JSON.stringify(statesFor(1)));
console.log("s=0.5 states:",JSON.stringify(statesFor(0.5)));

// tractable feedback test: 40x40, tauExpr scaled to 2 s (still 2600x the 0.76 ms voltage tau)
const W=40,H=40, TAU=2000;
const area=S=>S.V.filter(v=>v>-46).length;
function run(fb,R,ms,label){
  const S=new Sheet(W,H,{...BASE,feedback:fb,tauExpr:TAU});
  S.V.fill(statesFor(0).filter(s=>s.stable)[0].V); S.setExpressionToState();
  for(let y=H/2-R;y<H/2+R;y++)for(let x=W/2-R;x<W/2+R;x++) S.V[y*W+x]=statesFor(1).filter(s=>s.stable).slice(-1)[0].V;
  S.setExpressionToState();
  const o=[]; const N=Math.round(ms);
  for(let t=0;t<=N;t++){ if(t%Math.round(N/5)===0) o.push(`${(t/1000).toFixed(1)}s:${area(S)}`); S.step(1); }
  console.log(label,o.join(" "),"| in",S.V[(H/2)*W+W/2].toFixed(1),"out",S.V[2*W+2].toFixed(1));
  return S;
}
run(0,10,10000,`voltage only, ${20*20} patch:`);
run(1,10,10000,`feedback,    ${20*20} patch:`);
run(1,4, 10000,`feedback,    ${8*8} patch:`);
