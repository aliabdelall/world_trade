"""Ark sizing, stage 4: floor area -> hull -> weight, draught, stability, strength. Uses data/results.json"""
import json,sys,subprocess,math
def need(R):
    crew=math.ceil(R['crew']/10)*10
    a=dict(animals=R['tot']['deck_m2'],food=R['tot']['food_m3']/.65/2.2,bedding=250/.65/2.2,crew=crew*8,clinic=.04*R['tot']['deck_m2'],plant=350)
    s=sum(a.values()); a['stairs, ducts, drains']=.12*s; a['margin']=.10*s*1.12
    return a,sum(a.values()),crew
def girder(L,B,D,Cb,tb,td,ts,inner=0):
    """extreme bending stress MPa: IACS UR S11 wave moment + still water at 40% of it, on a solid wooden box"""
    C=10.75-((300-L)/100)**1.5
    hog=.19*C*L*L*B*Cb; sag=.11*C*L*L*B*(Cb+.7); M=1.4*max(hog,sag)           # kN m
    parts=[(B*tb,tb/2,B*tb**3/12),(B*td,D-td/2,B*td**3/12),(2*ts*D,D/2,2*ts*D**3/12)]+([(2*inner*D,D/2,2*inner*D**3/12)] if inner else [])
    A=sum(p[0] for p in parts); y=sum(p[0]*p[1] for p in parts)/A; I=sum(p[2]+p[0]*(p[1]-y)**2 for p in parts)
    E=9000. # MPa along the grain, fully bonded
    return dict(M_MNm=M/1000,sigma=M/1000*max(y,D-y)/I,I=I,defl_m=M/1000*L*L/(10*E*I))
def ship(R,n,LB=5.0,dd=2.6,Cb=.85,tb=.6,td=.45,ts=.45,inner=.3):
    a,area,crew=need(R); D=n*dd+1.0; LBp=area/(n*.88); B=math.sqrt(LBp/LB); L=LB*B
    vol=L*B*D*.94
    rho=.55
    hull=(L*B*.92*(tb+td)+2*L*D*ts*.97+2*B*D*ts*.8+2*inner*L*D*.9)*rho
    frames=.30*hull; decks=(n-1)*L*B*.9*.13*rho; pens=.030*R['tot']['deck_m2']; metal=.05*hull; roof=.12*L*B*rho
    light=hull+frames+decks+pens+metal+roof+250
    pay=R['tot']['live_t']+R['tot']['food_t']+R['tank_water_t']+100+crew*.25
    W=light+pay; T=W/(1.025*L*B*Cb); KB=.52*T; BM=.075*L*B**3/(W/1.025)
    KG=(hull*.47*D+frames*.45*D+(decks+pens)*.5*D+metal*.45*D+roof*D+250*.6*D+R['tank_water_t']*2.2+R['tot']['food_t']*3.5+(R['tot']['live_t']+100+crew*.25)*.55*D)/W
    GM=KB+BM-KG
    # ballast is water in the double bottom, added until draught >= 0.34 D (windage, slamming)
    bal=max(0,.34*D*1.025*L*B*Cb-W); W2=W+bal; T2=W2/(1.025*L*B*Cb); KG2=(KG*W+bal*.6)/W2; GM2=.52*T2+.075*L*B**3/(W2/1.025)-KG2
    g=girder(L,B,D,Cb,tb,td,ts,inner)
    return dict(n=n,L=L,B=B,D=D,area=area,vol=vol,timber_t=hull+frames+decks+roof+pens,timber_m3=(hull+frames+decks+roof+pens)/rho,light=light,payload=pay,ballast=bal,disp=W2,T_light=T,T=T2,GM=GM2,KG=KG2,roll_s=.8*B/math.sqrt(GM2),freeboard=D-T2,**g,crew=crew,alloc=a)
if __name__=='__main__':
    R=json.load(open('data/results.json')); a,area,crew=need(R); print({k:round(v) for k,v in a.items()},round(area))
    w=girder(100.4,15.3,10,.75,.45,.15,.40); print('WYOMING',{k:round(v,2) for k,v in w.items()})
    for n in(5,6,7,8):
        for LB in(4.5,5,5.5):
            s=ship(R,n,LB); print(n,LB,{k:round(v,1) for k,v in s.items() if k in('L','B','D','vol','timber_t','light','payload','ballast','disp','T_light','T','GM','roll_s','freeboard','sigma','defl_m')})
