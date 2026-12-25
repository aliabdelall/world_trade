"""Floating check: hull sections integrated numerically; IMO 2008 IS Code part A 2.2 and 2.3; flooding; still-water bending; roll in waves."""
import json,math,numpy as np
G=9.81;RO=1.025
def hw(x,z,L,B):
    t=np.abs(x)/(L/2); e=np.where(x>0,.6,.74); q=np.clip((t-e)/(1-e),0,1); k=np.where(x>0,1-q**2.1,np.sqrt(np.clip(1-q**2.6,0,1)))
    return B/2*np.maximum(k,.02)*(1-.22*np.clip(1-z/5,0,1)**2)
class Hull:
    def __init__(s,L,B,D,nx=81):
        s.L,s.B,s.D=L,B,D; s.x=np.linspace(-L/2,L/2,nx); s.dx=np.gradient(s.x); s.dx[[0,-1]]/=1
        s.w=np.full(nx,L/(nx-1)); s.w[[0,-1]]/=2; z=np.concatenate([np.linspace(0,5,9),[D]]); s.polys=[]
        for x in s.x:
            h=hw(x,z,L,B); s.polys.append(np.r_[np.c_[h,z],np.c_[-h[::-1],z[::-1]]])
    def clip(s,P,phi,c):      # area, first moments of part with n.p <= c ; n is 'up' in ship axes when heeled phi
        n=np.array([math.sin(-phi),math.cos(phi)]); d=P@n-c; Q=[]
        for i in range(len(P)):
            a,b=P[i],P[(i+1)%len(P)]; da,db=d[i],d[(i+1)%len(P)]
            if da<=0:Q.append(a)
            if da*db<0:Q.append(a+(b-a)*da/(da-db))
        if len(Q)<3:return 0.,0.,0.
        Q=np.array(Q);y,z=Q.T;y2,z2=np.roll(y,-1),np.roll(z,-1);k=y*z2-y2*z;A=k.sum()/2
        return A,((y+y2)*k).sum()/6,((z+z2)*k).sum()/6
    def vol(s,phi,c,perm=None):
        R=np.array([s.clip(P,phi,c) for P in s.polys]); w=s.w if perm is None else s.w*perm
        return (R*w[:,None]).sum(0),R[:,0]
    def solve(s,V,phi,perm=None):
        lo,hi=-s.B,s.D+s.B
        for _ in range(34):
            m=(lo+hi)/2
            if s.vol(phi,m,perm)[0][0]<V: lo=m
            else: hi=m
        return m
    def gz(s,V,KG,phi,perm=None):
        c=s.solve(V,phi,perm); (v,my,mz),_=s.vol(phi,c,perm); y,z=my/v,mz/v
        return y*math.cos(phi)+(z-KG)*math.sin(phi)*1.0,c      # lever from G, heel toward +y
def imo(h,W,KG,fs=.15,keel_k=.8):
    V=W/RO; T=h.solve(V,0); deg=np.arange(0,71,5.); gz=np.array([h.gz(V,KG+fs,math.radians(a))[0] for a in deg]); GM=(h.gz(V,KG+fs,.02)[0])/math.sin(.02)
    f=np.linspace(0,70,1401); g=np.interp(f,deg,gz); r=np.radians(f); area=lambda a,b:float(np.trapezoid(np.where((f>=a)&(f<=b),g,0),r))
    # downflooding when the top deck edge goes under
    ed=next((a for a in f if (h.B/2)*math.sin(math.radians(a))+T*0+0>=0 and h.B/2*math.tan(math.radians(a))>=(h.D-T)),70.)
    A=h.L*.97*(h.D-T)+100*2.6*.5; Z=(h.D+1-T)/2+T/2+T*0; Z=(h.D+1-T)/2+T-T/2; lw=504*A*Z/(1000*G*W); lg=1.5*lw
    Cb=V/(h.L*h.B*T); bd=h.B/T; X1=float(np.interp(bd,[2.4,2.5,2.6,2.7,2.8,2.9,3,3.1,3.2,3.4,3.5],[1,.98,.96,.95,.93,.91,.9,.88,.86,.82,.8])); X2=float(np.interp(Cb,[.45,.5,.55,.6,.65,.7],[.75,.82,.89,.95,.97,1]))
    C=.373+.023*bd-.043*h.L/100; Tr=2*C*h.B/math.sqrt(GM); sf=float(np.interp(Tr,[6,7,8,12,14,16,18,20],[.1,.098,.093,.065,.053,.044,.038,.035])); rr=min(.73+.6*(KG-T)/T,1.0) if True else 1
    p1=109*keel_k*X1*X2*math.sqrt(max(rr,.05)*sf); p0=float(f[np.argmax(g>=lw)]); a0=p0-p1; pg=float(f[np.argmax(g>=lg)]); p2=min(ed,50)
    neg=lambda a:np.sign(a)*np.interp(abs(a),deg,gz); u=np.radians(np.linspace(a0,pg,400)); aa=float(np.trapezoid(lg-neg(np.degrees(u)),u)); m=(f>=pg)&(f<=p2); bb=float(np.trapezoid((g-lg)[m],r[m]))
    imax=float(deg[np.argmax(gz)])
    return dict(T=T,GM=float(GM),Cb=Cb,period=Tr,deg=deg.tolist(),gz=[float(v) for v in gz],a30=area(0,30),a40=area(0,min(40,ed)),a3040=area(30,min(40,ed)),gz30=float(np.interp(30,deg,gz)),maxat=imax,edge=float(ed),wind_heel=p0,roll_ang=float(p1),area_a=aa,area_b=bb,
      ok=dict(a30=area(0,30)>=.055,a40=area(0,min(40,ed))>=.09,a3040=area(30,min(40,ed))>=.03,gz=float(np.interp(30,deg,gz))>=.2,max=imax>=25,GM=GM>=.15,steady=p0<=min(16,.8*ed),storm=bb>=aa))
def damage(h,W,KG,n=9,p=.85):
    """two neighbouring compartments of n open to the sea: sinkage + trim by iteration, upright"""
    e=np.linspace(-h.L/2,h.L/2,n+1); out=[]; V=W/RO; T0=h.solve(V,0); wl=2*hw(h.x,np.full_like(h.x,T0),h.L,h.B)
    lcb0=float((h.vol(0,T0)[1]*h.w*h.x).sum()/V)
    for i in range(n-1):
        perm=np.where((h.x>=e[i])&(h.x<=e[i+2]),1-p,1.); T,th=T0,0.
        for _ in range(60):
            zz=T+th*h.x; Ar=np.array([h.clip(P,0,min(max(c,0),h.D))[0] for P,c in zip(h.polys,zz)])*perm*h.w; v=Ar.sum(); m=(Ar*h.x).sum(); k=wl*perm*h.w; A0=k.sum();A1=(k*h.x).sum();A2=(k*h.x**2).sum(); J=np.array([[A0,A1],[A1,A2]]); d=np.linalg.solve(J,[V-v,V*lcb0-m]); T+=.7*d[0]; th+=.7*d[1]
        zz=T+th*h.x; g=h.gz(V,KG+.15,.05,perm)[0]/math.sin(.05); out.append(dict(c=i+1,max_draught=float(zz.max()),freeboard=float(h.D-zz.max()),trim=float(th*h.L),GM=float(g)))
    return out
def roll(h,W,KG,GZ,Hs,Tp,zeta,secs=3600,seed=3):
    deg=np.radians(GZ['deg']);gz=np.array(GZ['gz']);GM=GZ['GM'];wn=2*math.pi/GZ['period'];rng=np.random.default_rng(seed);w=np.linspace(.25,2.2,140);dw=w[1]-w[0];wp=2*math.pi/Tp
    S=5/16*Hs**2*wp**4/w**5*np.exp(-1.25*(wp/w)**4); a=np.sqrt(2*S*dw); k=w*w/G; red=np.exp(-k*GZ['T']/2)*np.abs(np.sinc(k*h.B/2/math.pi)); slope=a*k*red; ph=rng.uniform(0,6.283,len(w)); dt=.05;N=int(secs/dt);t=np.arange(N)*dt
    ex=(slope[:,None]*np.sin(w[:,None]*t[None,::4]+ph[:,None])).sum(0); ex=np.interp(t,t[::4],ex); y=v=0.;Y=np.empty(N)
    for i in range(N):
        r=math.copysign(np.interp(abs(y),deg,gz),y); ac=wn*wn*(ex[i]-r/GM)-2*zeta*wn*v; v+=ac*dt; y+=v*dt; Y[i]=y
    acc=np.gradient(np.gradient(Y,dt),dt); lat=lambda z:float(np.std(G*np.sin(Y)+acc*(z-KG))/G)
    return dict(Hs=Hs,Tp=Tp,rms=float(np.degrees(Y.std())),max=float(np.degrees(np.abs(Y).max())),lat2=lat(4.),lat7=lat(17.))
def weights(Sz,L,B,D,n=7,rho=.55,tb=.6,td=.45,ts=.45,inn=.3):
    hull=(L*B*.92*(tb+td)+2*L*D*ts*.97+2*B*D*ts*.8+2*inn*L*D*.9)*rho; hull+=8*B*(D-3)*.2*rho*.95     # eight watertight bulkheads
    w=[('Hull timber',hull,.47*D),('Frames',.3*hull,.45*D),('Decks',(n-1)*L*B*.9*.13*rho,.5*D),('Pens and racks',.03*sum(Sz['zones'].values()),.5*D),('Roof',.12*L*B*rho,D+1),('Fastenings',.05*hull,.45*D),('Machinery, ducts',330,.45*D),('Fuel',290,1.5),('Tank water',Sz['water_t'],2.2),('Drinking water buffer',200,2),('Food',Sz['food_t'],3.),('Animals',Sz['live_t'],6.),('Crew and stores',100+.25*Sz['crew'],15.)]
    return w
def stillwater(h,W,ligh,T,ball):
    V=W/RO; b=h.vol(0,T)[1]*RO*h.w; pl=2*hw(h.x,np.full_like(h.x,10.),h.L,h.B)*h.w; m=np.abs(h.x)<h.L*.36; bl=np.where(m,pl,0); w=ligh*pl/pl.sum()+ball*bl/bl.sum(); w+= (b.sum()-w.sum())*pl/pl.sum(); sh=np.cumsum((b-w)); sh-=np.linspace(0,sh[-1],len(sh)); M=np.cumsum(sh)*(h.L/(len(h.x)-1))*G/1000; M-=np.linspace(0,M[-1],len(M)); return float(np.abs(M).max())
if __name__=='__main__':
    from ship import girder
    Sz=json.load(open('data/sizing.json'))['species']; L,B,D=140,28,19.2; h=Hull(L,B,D); w=weights(Sz,L,B,D); W0=sum(a[1] for a in w); K0=sum(a[1]*a[2] for a in w)/W0
    print('light+load',round(W0),'KG',round(K0,2)); R={}
    for nm,T,hi in(('no ballast',None,0),('low ballast',5.5,0),('raised ballast',5.5,.55),('raised, shallower',4.8,.6)):
        W=W0 if T is None else float(h.vol(0,T)[0][0]*RO); bal=W-W0; KG=(W0*K0+bal*((1-hi)*.7+hi*13.5))/W; r=imo(h,W,KG); r.update(W=W,ballast=bal,KG=KG,failed=[k for k,v in r['ok'].items() if not v]); r['roll']=[roll(h,W,KG,r,a,b,.08) for a,b in((2,7),(4,9),(6,11),(9,13))]; r['nokeel']=roll(h,W,KG,r,6,11,.03); R[nm]=r
        print(nm,{k:(round(v,2) if isinstance(v,float) else v) for k,v in r.items() if k in('T','GM','Cb','period','a30','a40','a3040','gz30','maxat','edge','wind_heel','roll_ang','area_a','area_b','W','ballast','KG','failed')}); print('   roll',[(x['Hs'],round(x['rms'],1),round(x['max'],1),round(x['lat2'],3),round(x['lat7'],3)) for x in r['roll']],'no keels',round(r['nokeel']['rms'],1))
    json.dump(R,open('data/float_options.json','w'),default=lambda v:bool(v) if isinstance(v,np.bool_) else float(v))
    r=R['low ballast']; d=damage(h,r['W'],r['KG']); print('damage worst',min(d,key=lambda q:q['freeboard'])); print('still water MNm',stillwater(h,r['W'],W0,r['T'],r['ballast']),'wave part',girder(L,B,D,r['Cb'],.6,.45,.45,.3)['M_MNm']/1.4)
