import { BASE, Sheet } from "./bioelectric.js";
const area=S=>S.V.filter(v=>v>-46).length;
function patch(S,R){for(let y=30-R;y<30+R;y++)for(let x=30-R;x<30+R;x++)S.V[y*60+x]=-20.4;}
// voltage only
let S=new Sheet(60,60,{...BASE}); S.V.fill(-71.2); patch(S,15);
const o=[]; for(let t=0;t<=10000;t++){if(t%500===0&&t<=3000)o.push(`${t}ms:${area(S)}`);S.step(1);}
console.log("voltage only, 30x30 patch (900 cells):",o.join(" "),"-> 10 s:",area(S));
// with slow expression feedback
let F=new Sheet(60,60,{...BASE,feedback:1}); F.V.fill(-71.2); F.setExpressionToState(); patch(F,15); F.setExpressionToState();
const o2=[]; for(let t=0;t<=600000;t++){if(t%100000===0)o2.push(`${t/1000}s:${area(F)}`);F.step(1);}
console.log("with expression feedback:",o2.join(" "));
// the planaria-style experiment: transient gap-junction block rewrites the pattern permanently
let G=new Sheet(60,60,{...BASE,feedback:1}); G.V.fill(-71.2); G.setExpressionToState();
for(let y=0;y<60;y++)for(let x=25;x<35;x++)G.dNa[y*60+x]=0.6;      // transient depolarizing drug in a stripe
for(let t=0;t<60000;t++)G.step(1);
console.log("during drug:",area(G),"cells depolarized, stripe V=",G.V[30*60+30].toFixed(1));
G.dNa.fill(0);
for(let t=0;t<300000;t++)G.step(1);
console.log("300 s after drug washout:",area(G),"cells depolarized, stripe V=",G.V[30*60+30].toFixed(1),"outside V=",G.V[30*60+5].toFixed(1));
