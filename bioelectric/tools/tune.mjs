import { E } from "./bioelectric.js";
const P0={gKleak:0.15,gPol:0.30,Vpol:-47,sPol:2.5,gDep:0.12,Vdep:-62,sDep:13,gLeak:0.015,Eleak:-20};
const mk=p=>({gP:V=>p.gKleak+p.gPol/(1+Math.exp((V-p.Vpol)/p.sPol)),gD:V=>p.gDep/(1+Math.exp((p.Vdep-V)/p.sDep))});
function an(p){const{gP,gD}=mk(p);const I=V=>gP(V)*(V-E.K)+gD(V)*(V-E.Na)+p.gLeak*(V-p.Eleak);
 const r=[];let pr=I(-110);for(let V=-109.8;V<=40;V+=0.2){const c=I(V);if(pr*c<0){let a=V-0.2,b=V;for(let k=0;k<60;k++){const m=(a+b)/2;(I(a)*I(m)<=0?b=m:a=m);}const Vr=(a+b)/2;r.push({V:Vr,st:I(Vr+0.05)-I(Vr-0.05)>0});}pr=c;}
 const st=r.filter(x=>x.st);if(st.length!==2)return null;let A=0;const a=st[0].V,b=st[1].V,n=20000,h=(b-a)/n;
 for(let k=0;k<n;k++)A+=I(a+h*(k+0.5),p)*h;return{lo:st[0].V,hi:st[1].V,A,I};}
// bisect on Eleak to drive the Maxwell integral to zero
let lo=-60,hi=20;
for(let k=0;k<60;k++){const m=(lo+hi)/2;const a=an({...P0,Eleak:m});if(!a){hi=m;continue;} (a.A<0?lo=m:hi=m);}
const El=(lo+hi)/2, a=an({...P0,Eleak:El});
console.log(`Eleak=${El.toFixed(4)} mV -> states ${a.lo.toFixed(2)} / ${a.hi.toFixed(2)} mV, Maxwell A=${a.A.toExponential(2)}`);
console.log(JSON.stringify({...P0,Eleak:+El.toFixed(3)}));
