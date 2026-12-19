import { BASE, Sheet } from "./bioelectric.js";
const W=48,H=32;
for(const d of [0.02,0.03,0.04,0.05,0.07,0.10]){
  const S=new Sheet(W,H,{...BASE,ggj:0.25});
  for(let y=0;y<H;y++)for(let x=20;x<28;x++) S.dNa[y*W+x]=d;
  for(let t=0;t<4000;t++) S.step(1);
  const mid=S.V[16*W+24], edge=S.V[16*W+20], out=S.V[16*W+2];
  const dep=S.V.filter(v=>v>-46).length;
  console.log(`dNa=${d.toFixed(2)} stripe=${mid.toFixed(1)} edge=${edge.toFixed(1)} out=${out.toFixed(1)} depolarized=${dep}/${W*H}`);
}
