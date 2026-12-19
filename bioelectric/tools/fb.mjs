import { BASE, Sheet } from "./bioelectric.js";
// 1. how fast does a depolarized square shrink (pure biophysics, ggj=4)?
for (const R of [4,9,15]) {
  const S=new Sheet(60,60,{...BASE,ggj:4}); S.V.fill(-71.2);
  for(let y=30-R;y<30+R;y++)for(let x=30-R;x<30+R;x++)S.V[y*60+x]=-20.4;
  const t0=[]; for(let t=0;t<=8000;t++){ if(t%1000===0) t0.push(`${t/1000}s:${S.V.filter(v=>v>-46).length}`); S.step(1);}
  console.log(`patch ${2*R}x${2*R} (${4*R*R} cells):`, t0.join(" "));
}
// 2. with slow feedback: sustained depolarization raises depolarizing-channel density (hypothesis)
class FB extends Sheet {
  constructor(w,h,p,tau=3000,gain=0.10){ super(w,h,p); this.tau=tau; this.gain=gain; this.base=new Float64Array(this.n); }
  stepFB(dt){ this.step(dt);
    for(let i=0;i<this.n;i++){ const target=this.V[i]>-46?this.gain:0; this.dNa[i]+=(target-this.dNa[i])*(dt/this.tau);
      const tK=this.V[i]<-46?this.gain:0; this.dK[i]=this.base[i]+(this.dK[i]-this.base[i])+((tK-(this.dK[i]-this.base[i]))*(dt/this.tau)); }
  }
}
for (const R of [4,9]) {
  const S=new FB(60,60,{...BASE,ggj:4}); S.V.fill(-71.2);
  for(let y=30-R;y<30+R;y++)for(let x=30-R;x<30+R;x++)S.V[y*60+x]=-20.4;
  const o=[]; for(let t=0;t<=20000;t++){ if(t%4000===0)o.push(`${t/1000}s:${S.V.filter(v=>v>-46).length}`); S.stepFB(1);}
  console.log(`patch ${2*R}x${2*R} WITH slow feedback:`, o.join(" "));
}
