const RTF=25.44, E_K=RTF*Math.log(5/140), E_Na=RTF*Math.log(145/12);
function analyse(p){
  const gP=V=>p.gKleak+p.gPol/(1+Math.exp((V-p.Vpol)/p.sPol));
  const gD=V=>p.gDep/(1+Math.exp((p.Vdep-V)/p.sDep));
  const I=V=>gP(V)*(V-E_K)+gD(V)*(V-E_Na)+p.gLeak*(V-p.Eleak);
  const r=[];let prev=I(-110);
  for(let V=-109.8;V<=40;V+=0.2){const c=I(V);if(prev*c<0){let a=V-0.2,b=V;for(let k=0;k<50;k++){const m=(a+b)/2;(I(a)*I(m)<=0?b=m:a=m);}const Vr=(a+b)/2;r.push({V:Vr,st:(I(Vr+0.05)-I(Vr-0.05))>0});}prev=c;}
  const st=r.filter(x=>x.st); if(st.length!==2) return null;
  // Maxwell integral between the two stable states (0 => stationary front)
  let A=0; const a=st[0].V,b=st[1].V,n=4000,h=(b-a)/n;
  for(let k=0;k<n;k++)A+=I(a+h*(k+0.5))*h;
  return {lo:st[0].V,hi:st[1].V,mid:r.find(x=>!x.st).V,A};
}
let best=null;
for(const gKleak of [0.06,0.09,0.12,0.15,0.19])
for(const gPol of [0.3,0.45,0.65,0.9,1.3])
for(const Vpol of [-52,-47,-42,-37])
for(const sPol of [2.5,4,6])
for(const gDep of [0.08,0.12,0.17,0.24,0.33])
for(const Vdep of [-62,-56,-50,-44])
for(const sDep of [4,6,9,13])
for(const gLeak of [0.015,0.03,0.05,0.08])
for(const Eleak of [-40,-20,0]){
  const p={gKleak,gPol,Vpol,sPol,gDep,Vdep,sDep,gLeak,Eleak};
  const a=analyse(p); if(!a) continue;
  if(a.hi-a.lo<35) continue;
  const cost=Math.abs(a.lo+72)*1.0+Math.abs(a.hi+20)*1.0+Math.abs(a.A)*7;
  if(!best||cost<best.cost)best={cost,p,...a};
}
console.log(JSON.stringify(best,null,1));
