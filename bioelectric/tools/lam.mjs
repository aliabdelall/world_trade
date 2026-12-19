import { BASE, Sheet, gPol, gDep } from "./bioelectric.js";
const gm = gPol(-71.2,BASE)+gDep(-71.2,BASE)+BASE.gLeak;
console.log("membrane conductance at rest:", gm.toFixed(3), "nS");
for (const ggj of [0.25,1,2,4,8,16]) console.log(`ggj=${ggj} nS -> length constant lambda = ${Math.sqrt(ggj/gm).toFixed(1)} cells`);
// nucleation: how big must a depolarized patch be to take over a polarized sheet?
for (const ggj of [2,4,8]) {
 const out=[];
 for (const R of [1,2,3,4,6,9]) {
  const S=new Sheet(60,60,{...BASE,ggj}); S.V.fill(-71.2);
  for(let y=30-R;y<30+R;y++)for(let x=30-R;x<30+R;x++)S.V[y*60+x]=-20.4;
  for(let t=0;t<4000;t++)S.step(1);
  out.push(`${2*R}x${2*R}->${S.V.filter(v=>v>-46).length}`);
 }
 console.log(`ggj=${ggj}: depolarized cells after 4 s:`, out.join("  "));
}
