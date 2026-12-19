const RTF=25.44, E_K=(RTF)*Math.log(5/140), E_Na=RTF*Math.log(145/12);
function roots(p){
  const gP=V=>p.gKleak+p.gPol/(1+Math.exp((V-p.Vpol)/p.sPol));
  const gD=V=>p.gDep/(1+Math.exp((p.Vdep-V)/p.sDep));
  const I=V=>gP(V)*(V-E_K)+gD(V)*(V-E_Na)+p.gLeak*(V-p.Eleak);
  const r=[];let prev=I(-110);
  for(let V=-109.8;V<=40;V+=0.2){const c=I(V);if(prev*c<0){let a=V-0.2,b=V;for(let k=0;k<50;k++){const m=(a+b)/2;(I(a)*I(m)<=0?b=m:a=m);}const Vr=(a+b)/2;r.push({V:Vr,st:(I(Vr+0.05)-I(Vr-0.05))>0});}prev=c;}
  return r;
}
let best=null;
for(const gKleak of [0.04,0.06,0.08,0.10,0.13,0.17])
for(const gPol of [0.4,0.6,0.9,1.3,1.8])
for(const Vpol of [-55,-50,-45,-40,-35])
for(const sPol of [3,5,7])
for(const gDep of [0.10,0.15,0.22,0.3,0.4])
for(const Vdep of [-60,-55,-50,-45])
for(const sDep of [4,6,9])
for(const gLeak of [0.02,0.04,0.07]){
  const p={gKleak,gPol,Vpol,sPol,gDep,Vdep,sDep,gLeak,Eleak:-20};
  const r=roots(p),st=r.filter(x=>x.st);
  if(st.length!==2)continue;
  const lo=st[0].V,hi=st[1].V;
  const cost=Math.abs(lo+72)+Math.abs(hi+20)+Math.abs(r.find(x=>!x.st).V+45)*0.3;
  if(!best||cost<best.cost)best={cost,p,lo,hi,mid:r.find(x=>!x.st).V};
}
console.log(JSON.stringify(best,null,1));
