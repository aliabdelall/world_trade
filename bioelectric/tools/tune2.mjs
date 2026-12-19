import { E } from "./bioelectric.js";
const P0={gKleak:0.15,gPol:0.30,Vpol:-47,sPol:2.5,gDep:0.12,Vdep:-62,sDep:13,gLeak:0.015};
function an(p){const gP=V=>p.gKleak+p.gPol/(1+Math.exp((V-p.Vpol)/p.sPol)),gD=V=>p.gDep/(1+Math.exp((p.Vdep-V)/p.sDep));
 const I=V=>gP(V)*(V-E.K)+gD(V)*(V-E.Na)+p.gLeak*(V-p.Eleak);
 const r=[];let pr=I(-110);for(let V=-109.8;V<=40;V+=0.2){const c=I(V);if(pr*c<0){let a=V-0.2,b=V;for(let k=0;k<60;k++){const m=(a+b)/2;(I(a)*I(m)<=0?b=m:a=m);}const Vr=(a+b)/2;r.push({V:Vr,st:I(Vr+0.05)-I(Vr-0.05)>0});}pr=c;}
 const st=r.filter(x=>x.st);if(st.length!==2)return null;let A=0;const a=st[0].V,b=st[1].V,n=20000,h=(b-a)/n;
 for(let k=0;k<n;k++)A+=I(a+h*(k+0.5))*h;return{lo:st[0].V,hi:st[1].V,A};}
for(const El of [-60,-50,-40,-30,-20,-10,0,10,20]){const a=an({...P0,Eleak:El});console.log(`Eleak=${El}`, a?`lo=${a.lo.toFixed(1)} hi=${a.hi.toFixed(1)} A=${a.A.toFixed(3)}`:"not bistable");}
