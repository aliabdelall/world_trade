// Ark simulation core. Runs in the page and in Node, so the tested code is the code shown.
(function(X){'use strict';
const G=9.81,OUT={T:24.5,rh:.79},pv=T=>610.94*Math.exp(17.625*T/(T+243.04)),hum=(T,rh)=>.622*rh*pv(T)/(101325-rh*pv(T)); // kg/kg
const wetbulb=(T,w)=>{const r=Math.min(100,Math.max(5,100*w*101325/(.622+w)/pv(T)));return T*Math.atan(.151977*Math.sqrt(r+8.313659))+Math.atan(T+r)-Math.atan(r-1.676331)+.00391838*r**1.5*Math.atan(.023101*r)-4.686035}; // Stull 2011
const rnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
function Sim(D){
 const plan=D.L*D.B*.92,V=plan*2.44,S=this;
 // one space per deck, from the passenger manifest: volume, fan air changes an hour, care minutes a day, feed t/day, heat kW, livestock units
 S.sp=D.decks.map((d,i)=>{const u=Object.entries(d.u).sort((a,b)=>b[1]-a[1]),live=(d.u.Animals||0)+(d.u.Racks||0)+(d.u['Open to the deck below']||0),all=u.reduce((a,b)=>a+b[1],0);
  return{id:String(i+1),name:u.slice(0,2).filter(x=>x[1]>all*.12).map(x=>x[0]).join(', ').replace(/, (.)/g,(_,c)=>', '+c.toLowerCase()),V,ach:live>all*.1?20:d.u.Crew?8:6,need:d.mins,feed:d.feed,q:d.heat+plan*.003,lu:d.lu,A:plan*3.2}});
 S.D=D;S.opt={fans:'on',makers:'on',crew:D.crew,Hs:1,vent:60,T:OUT.T,rh:OUT.rh};
 S.reset=()=>{S.t=0;S.day=0;S.store=D.food_t;S.fuel=960;S.tank=350;S.sea=0;S.waste=0;S.lift=0;S.back=0;S.sp.forEach(s=>{s.T=OUT.T+2;s.w=hum(s.T,.75);s.c=600;s.nh=2;s.Tw=OUT.T+1;s.done=0;s.late=0});return S};
 S.flow=s=>{ // m3/s
  if(S.opt.fans==='on')return s.V*s.ach/3600;
  if(S.opt.fans==='shut')return s.V*.2/3600;
  const wind=S.opt.Hs?2+3*S.opt.Hs:0,share=s.q/S.sp.reduce((a,b)=>a+b.q,0),open=S.opt.Hs>=4?.3:1,dT=Math.max(0,s.T-S.opt.T);
  return share*.6*S.opt.vent*open/Math.SQRT2*Math.sqrt(.4*wind*wind+2*G*12*dT/(273+s.T))};
 S.air=dt=>{const wo=hum(S.opt.T,S.opt.rh);let left=dt;while(left>0){const h=Math.min(left,15);left-=h;for(const s of S.sp){const Q=S.flow(s),m=s.V*1.17,lat=.35+.5*Math.min(1,Math.max(0,(s.T-24)/14)); // more sweat and panting when hot
  const k=8*s.A/1000;s.T+=h*(s.q*(1-lat)-Q*1.17*1.006*(s.T-S.opt.T)-k*(s.T-s.Tw))/(m*1.006);s.Tw+=h*k*(s.T-s.Tw)/(26*s.A);
  s.w+=h*(s.q*lat/2430-Q*1.17*(s.w-wo))/m;const cap=hum(s.T,1);if(s.w>cap)s.w=cap;
  s.c+=h*(s.q*.185/3600*1e6-Q*(s.c-420))/s.V;s.nh+=h*(s.lu*1.5/3600*1e6/700-Q*s.nh)/s.V; // 1.5 g/h per 500 kg, 0.7 kg/m3
  s.wb=wetbulb(s.T,s.w);s.Q=Q}}};
 S.shift=h=>h>=6&&h<15?.55:h>=15&&h<24?.33:.12;
 S.step=min=>{ // one step of 'min' minutes, 1 to 5
  const h=(S.t/60)%24,hands=Math.max(0,S.opt.crew-65)/.864*S.shift(h)*(S.opt.Hs>=6?.6:S.opt.Hs>=4?.8:1);S.hands=hands;
  let todo=S.sp.reduce((a,s)=>a+Math.max(0,s.need+s.late-s.done),0);S.busy=0;
  for(const s of S.sp){const left=Math.max(0,s.need+s.late-s.done),w=todo>0?Math.min(left,hands*min*left/todo):0;s.done+=w;s.on=w/min;S.busy+=s.on;const g=s.need?s.feed*w/s.need:0;S.store-=g;S.waste+=g*2.1;S.lift+=g*3.1/.4}
  S.store-=D.crewfood*min/1440;S.tank=Math.min(350,Math.max(0,S.tank+((S.opt.makers==='on'?300:0)-D.fw)*min/1440));
  S.fuel-=((S.opt.fans==='on'?S.fanKW():0)+(S.opt.makers==='on'?D.fw*4/24:0)+1010)*min/60*.21/1000;S.air(min*60);S.t+=min;
  if(S.t%1440<min){S.day++;S.back=0;S.sp.forEach(s=>{s.late=Math.max(0,s.need+s.late-s.done);S.back+=s.late;s.done=0});S.lifts=S.lift;S.lift=0}};
 S.fanKW=()=>S.sp.reduce((a,s)=>a+s.V*s.ach/3600,0)*600/.6/1000;S.total=()=>S.sp.reduce((a,s)=>a+s.V*s.ach,0);
 // loading: two cargo hoists of 10 pallets an hour each, two animal ramps
 const c=D.cnt;S.jobs=[['Food and bedding','hoist',(D.food_t/.5+50),3],['Insect boxes','hoist',c.invm3,3],['Fish in bags','hoist',c.fish/40,3],['Small animals in crates','hoist',c.small/30,3],['Medium mammals','ramp',c.medium,4],['Large mammals','ramp',c.large,10],['Giants','ramp',c.giant,30]].map(a=>({name:a[0],by:a[1],n:a[2],min:a[3]})).filter(j=>j.n>0);
 S.loadPlan=()=>{let t=0;S.jobs.filter(j=>j.by==='hoist').forEach(j=>{j.a=t;t+=j.n*j.min/60;j.b=t});const end=t,r=S.jobs.filter(j=>j.by==='ramp');let u=end-r.reduce((a,j)=>a+j.n*j.min/60,0);r.forEach(j=>{j.a=u;u+=j.n*j.min/60;j.b=u});return end};
 S.reset()}
function Sea(D,seed){ // roll as an oscillator on the real righting curve; heave and pitch follow the averaged wave
 const S=this,N=60;S.y=S.v=0;S.t=0;S.set=(Hs,o)=>{const Tp={0:5,1:6,2:7,4:9,6:11,9:13}[Hs]||6+Hs*.8,wp=2*Math.PI/Tp,r=rnd(seed||5);S.Hs=Hs;S.o=Object.assign({z:.08,head:1},o);S.w=[];for(let i=0;i<N;i++){const w=.25+1.95*(i+.5)/N,E=5/16*Hs*Hs*wp**4/w**5*Math.exp(-1.25*(wp/w)**4),a=Math.sqrt(2*E*1.95/N),k=w*w/G,x=k*D.B/2;S.w.push({w,a,k,p:r()*6.2832,q:r(),s:a*k*Math.exp(-k*D.T/2)*Math.abs(Math.sin(x)/x),l:a*Math.exp(-k*D.T/2)*Math.abs(Math.sin(k*D.L/2.6)/(k*D.L/2.6))})}};
 const GZ=a=>{const d=Math.min(69.9,Math.abs(a)*57.2958),i=Math.floor(d/5),f=d/5-i;return Math.sign(a)*(D.gz[i]*(1-f)+D.gz[i+1]*f)},wn=2*Math.PI/D.period;
 S.step=dt=>{const n=Math.max(1,Math.round(dt/.05)),h=dt/n;for(let j=0;j<n;j++){let e=0;for(const q of S.w)e+=q.s*Math.sin(q.w*S.t+q.p);S.v+=(wn*wn*(e*S.o.head-GZ(S.y)/D.GM)-2*S.o.z*wn*S.v)*h;S.y+=S.v*h;S.t+=h}
  let z=0,p=0;for(const q of S.w){z+=(1-.6*(1-S.o.head))*q.l*Math.cos(q.w*S.t+q.p)*.8;p+=(S.o.head<1?.55:.15)*q.l*q.k*Math.sin(q.w*S.t+q.p)}S.heave=z;S.pitch=p;return S.y};
 S.height=(x,z)=>{let e=0;const c=S.o.head<1?.94:.1,s=S.o.head<1?.34:.995;for(let i=2;i<N;i+=2){const q=S.w[i];e+=1.41*q.a*Math.cos(q.k*(x*c+z*s)+q.w*S.t+q.p)}return e};S.set(1)}
X.Ark={Sim,Sea,wetbulb,hum,pv}})(typeof window==='undefined'?module.exports:window);
