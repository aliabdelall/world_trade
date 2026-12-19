import { BASE, Sheet } from "./bioelectric.js";
const W=40,H=40,TAU=2000;
const area=S=>S.V.filter(v=>v>-40).length;
function run(fb,R,ms,label){
  const S=new Sheet(W,H,{...BASE,feedback:fb,tauExpr:TAU});
  for(let y=H/2-R;y<H/2+R;y++)for(let x=W/2-R;x<W/2+R;x++) S.V[y*W+x]=-20.4;
  S.setExpressionToState();
  const o=[],N=ms;
  for(let t=0;t<=N;t++){ if(t%(N/5)===0) o.push(`${(t/1000).toFixed(1)}s:${area(S)}`); S.step(1); }
  console.log(label.padEnd(34),o.join(" "),"| in",S.V[(H/2)*W+W/2].toFixed(1),"out",S.V[2*W+2].toFixed(1));
}
run(0,10,10000,"voltage only, 20x20 patch:");
run(1,10,10000,"feedback,     20x20 patch:");
run(1,4, 10000,"feedback,      8x8  patch:");
run(1,2, 10000,"feedback,      4x4  patch:");
