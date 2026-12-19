import { BASE, Sheet } from "./bioelectric.js";
const W=40,H=40;
const dep=S=>S.V.filter(v=>v>-40).length;
// A: pattern stored as channel expression heterogeneity (dNa in a stripe), voltage reads it out
for(const ggj of [0.25,1,4]){
  const S=new Sheet(W,H,{...BASE,ggj});
  for(let y=0;y<H;y++)for(let x=15;x<25;x++) S.dNa[y*W+x]=0.10;   // extra depolarizing channels
  for(let t=0;t<3000;t++) S.step(1);
  console.log(`A ggj=${ggj}: stripe V=${S.V[20*W+20].toFixed(1)} edge V=${S.V[20*W+15].toFixed(1)} outside V=${S.V[20*W+2].toFixed(1)} depolarized=${dep(S)}`);
}
// B: sustained drug then washout, with expression feedback (tau 2 s, scaled)
for(const ggj of [0.25,1,4]){
  const S=new Sheet(W,H,{...BASE,ggj,feedback:1,tauExpr:2000});
  S.setExpressionToState();
  for(let y=0;y<H;y++)for(let x=15;x<25;x++) S.dNa[y*W+x]=0.6;    // drug
  for(let t=0;t<20000;t++) S.step(1);                              // 20 s = 10 tau
  const during=[dep(S),S.V[20*W+20].toFixed(1)];
  S.dNa.fill(0);
  for(let t=0;t<20000;t++) S.step(1);                              // washout 20 s
  console.log(`B ggj=${ggj}: during ${during[0]} cells V=${during[1]} | after washout ${dep(S)} cells stripeV=${S.V[20*W+20].toFixed(1)} outV=${S.V[20*W+2].toFixed(1)} s_in=${S.s[20*W+20].toFixed(2)} s_out=${S.s[20*W+2].toFixed(2)}`);
}
