"""The whole register at sea for 122 days, sized with the evidence in reports/Living four months on the ark.md.
usage: fleet.py <checklist dir>.  Every species + subspecies + breed, packed into identical 140 m hulls, each hull then checked afloat.
Tags: [E] evidence, [A] my assumption (shown as a range on the page)."""
from multiprocessing import Pool
import json,sys,math,numpy as np,pandas as pd
import float as F
from ship import girder
from size import table,BOX,A as S0
D=122; L,B,H=140,28,19.2; USABLE=L*B*.88*7
P=dict(crew_m2=17,          # [E] cabin 3.6-7 m2 plus wash, mess, hospital (15-20)
 hosp=.05,                  # [E] 1% legal minimum for cattle, 5% suggested
 vert_care=350*600/57844,   # [E] min per wild pair per day: 350 people x 10 h for the vertebrate list (laboratory ratios)
 inv_care=140*600/1224781,  # [E/A] 140 people for the invertebrate list
 ship_crew=65,              # [E] ship, hotel and medical staff per hull
 dormant=.5,dorm_L=.5,act_L=4., # [A] half the invertebrates chilled as eggs/pupae in 0.5 L, half as live cultures in 4 L (10 founders per sex)
 fish_min=.06,fish_kg_m3=7.5,   # [A] 60 L minimum, half the first stocking density
 wet=dict(insect=3.3,meat=3.),  # [A] frozen weight per dry weight
 cold_m3_t=2.25,            # [E] FAO cold stores 2.0-2.5 m3 per tonne
 drink=.065,drink_hot=.12,  # [A] cool-route average, [E] Australian export standard for cattle in heat
 crew_water=.2,crew_food=4.,# [E] 190-250 L and 4.0 kg per person per day
 fuel=960.,plant=600.)      # [E] 1.3 MW average + 20% reserve; three gensets, water makers, treatment plant
MEM={}
def load(K):
    V=table(K,1); V['wild']=True; b=json.load(open('data/breeds.json'))['ledger']
    pl={'Cattle','Sheep','Goat','Horse','Donkey','Buffalo','Camel','Yak','Other mammals'}; bd={'Chicken','Duck','Goose','Guinea fowl','Pigeon','Quail','Turkey','Other birds'}
    import size as Z
    keep=Z.BREED; Z.BREED[:]=[(r['kind'],r['berths'],r['kg'],'bird' if r['kind'] in bd else 'mam','plant' if r['kind'] in pl else 'meat' if r['kind'] in('Dog','Cat') else 'seed') for r in b if r['kind']!='Goldfish']
    T=table(K,2); T['wild']=T.nssp.notna(); g=next(r for r in b if r['kind']=='Goldfish')
    n=T.name.fillna(''); T['pen']=T.area
    # zoo and transport guidance for the largest [E]
    fix=lambda q,a:T.loc.__setitem__((q,'pen'),np.maximum(T.pen[q],a))
    fix(n.str.startswith(('Loxodonta','Elephas')),93); fix(n.str.startswith('Giraffa'),74.4); fix(n.str.contains('Diceros|Ceratotherium|Rhinoceros|Dicerorhinus'),120); fix(n.str.startswith('Hippopotamus'),80); fix(n.isin(['Panthera leo','Panthera tigris']),30)
    fix(n.str.startswith(('Pan ','Pongo','Gorilla')),35); T['gross']*=T.pen/T.area.replace(0,np.nan).fillna(1)
    fi=T.cls=='fish'; T.loc[fi,'m3']=np.maximum(P['fish_min'],2*T.kg/P['fish_kg_m3']); T.loc[fi,'gross']=T.m3/.6/(2.1*.5); return T,g['berths']
def groups(K):
    T,gold=load(K); m=T.cls=='mam'; w=T.wild; mam=lambda a,b:m&w&~T.aqua&(T.kg>=a)&(T.kg<b); G=[]
    def add(name,q,care,tier):
        t=T[q]; MEM[name]=t; n=t.n; z=lambda c:float((t[c]*n).sum()); fz=z('f_insect')*P['wet']['insect']/1000+z('f_meat')*P['wet']['meat']/1000 if t.wild.any() else 0; dry=sum(z(c) for c in t if c.startswith('f_'))/1000-(z('f_insect')+z('f_meat') if t.wild.any() else 0)/1000
        G.append(dict(name=name,pairs=int(n.sum()),pen=z('gross')*(1+P['hosp']),live=2*z('kg')/1000,frozen=fz,dry=dry,dryfloor=(z('f_hay')/400+(dry*1000-z('f_hay'))/650)/.65/2.2,water=z('m3'),care=care*float(n.sum())/600,heat=z('heat')/1000,drink=2*z('kg')/1000*P['drink'],tier=tier))
    add('Giants, over 1 tonne',mam(1000,9e9),40,0); add('Wild mammals, 100 kg to 1 t',mam(100,1000),20,0); add('Wild mammals, 10 to 100 kg',mam(10,100),8,1); add('Small wild mammals',mam(0,10),P['vert_care'],2)
    add('Wild birds',(T.cls=='bird')&w,P['vert_care'],2); add('Reptiles',T.cls=='rep',2.5,2); add('Amphibians',T.cls=='amp',2.5,2); add('Freshwater fish',T.cls=='fish',1.,0); add('River dolphins and manatees',T.aqua,60,0)
    for k,c in(('Cattle',6),('Buffalo',6),('Yak',6),('Camel',6),('Horse',8),('Donkey',6),('Pig',5),('Sheep',3),('Goat',3),('Other mammals',5),('Dog',8),('Cat',5),('Rabbit',2),('Guinea pig',1.5)): add(k+' breeds',T.name==k,c,0 if c>=5 and k not in('Dog','Cat','Other mammals') else 1)
    bd=['Chicken','Duck','Goose','Guinea fowl','Pigeon','Quail','Turkey','Other birds']; add('Poultry and pigeon breeds',T.name.isin(bd),1.2,2)
    c=json.load(open('data/census.json')); n0=sum(v['dry']+v['wet'] for v in c['inv'].values()); ni=n0+c['invsub']; vol=ni*(P['dormant']*P['dorm_L']+(1-P['dormant'])*P['act_L']); wet=sum(v['wet']*BOX[g][1] for g,v in c['inv'].items())*ni/n0
    kg=20*sum((v['dry']+v['wet'])*BOX[g][2] for g,v in c['inv'].items())/1e6*ni/n0*.5
    G.append(dict(name='Insects and other small life',pairs=ni,pen=vol/1000/.35/1.05*1.0,live=kg,frozen=0,dry=kg*.1*D*1.265*.5,dryfloor=kg*.1*D*1.265*.5/.6/.65/2.2,water=wet/1000,care=ni*P['inv_care']/600,heat=0,drink=1,tier=2)); 
    for g in G:
        if g['name']=='Freshwater fish': g['pairs']+=gold; g['water']+=gold*.06; g['pen']+=gold*.1
    for g in G:
        crew=g['care']; g['floor']=g['pen']+g['dryfloor']+g['frozen']*P['cold_m3_t']/2.2+crew*(P['crew_m2']+P['crew_food']*D/1000*2.5/2.2)
    return G
def pack(G,k=1.12*1.05):
    """first-fit by fraction: a group may span ships; each ship carries its own 65 ship staff, machinery and clinic. k = stairs, ducts, 5% margin"""
    fixed=P['ship_crew']*(P['crew_m2']+1)+700+250; cap=USABLE/k-fixed; tot=sum(g['floor'] for g in G); N=math.ceil(tot/cap); fill=tot/N
    lo=sorted(G,key=lambda g:-(g['live']+g['water']+g['dry']+g['frozen'])/g['floor']); hi=[]; ships=[dict(parts=[],free=fill) for _ in range(N)]
    # spread each group evenly by weight per floor: heavy with light, so that no hull is all cattle or all feathers
    order=sorted(lo,key=lambda g:-g['floor']); i=0
    for g in order:
        left=1.
        while left>1e-9:
            s=max(ships,key=lambda s:s['free']) if left==1. and g['floor']<=max(x['free'] for x in ships) else next((s for s in ships if s['free']>1e-6),ships[-1])
            f=min(left,s['free']/g['floor']) if s['free']>0 else left
            if left-f<1e-6:f=left
            s['parts'].append((g['name'],f)); s['free']-=f*g['floor']; left-=f
    return N,cap,ships,fixed
def one(a,k=1.12*1.05):
        G,i,s,fixed=a; h=F.Hull(L,B,H); GG={g['name']:g for g in G}; V55=float(h.vol(0,5.5)[0][0]*F.RO)
        q=lambda c:sum(GG[n][c]*f for n,f in s['parts']); crew=q('care')+P['ship_crew']; floor=(q('floor')+fixed)*k
        Sz=dict(zones={'a':q('pen')},water_t=q('water'),food_t=q('dry')+q('frozen')+crew*P['crew_food']*D/1000,live_t=q('live'),crew=crew)
        w=[x for x in F.weights(Sz,L,B,H) if x[0] not in('Fuel','Drinking water buffer','Machinery, ducts','Animals')]
        low=sum(GG[n]['live']*f for n,f in s['parts'] if GG[n]['tier']==0); mid=q('live')-low
        w+=[('Fuel',P['fuel'],1.5),('Drinking water',350,2),('Machinery, water makers, treatment',330+P['plant'],4),('Heavy animals, lower decks',low,6.),('Lighter animals, upper decks',mid,12.),('Bedding',.028*q('pen')*.35,8.),('Waste holding',150,2.),('Copper sheathing',.0065*8.9*(L*B*.8+2*L*5.5),2.)]
        W0=sum(a[1] for a in w); K0=sum(a[1]*a[2] for a in w)/W0; Wd=max(V55,W0+300); KG=(W0*K0+(Wd-W0)*.7)/Wd; r=F.imo(h,Wd,KG)
        sea=[F.roll(h,Wd,KG,r,Hs,Tp,z*1.,1800) for Hs,Tp,z in((1.8,8,.2),(3.1,9,.2))]; dm=F.damage(h,Wd,KG); gd=girder(L,B,H,r['Cb'],.6,.45,.45,.3); sig=gd['sigma']*(gd['M_MNm']/1.4+F.stillwater(h,Wd,W0,r['T'],Wd-W0))/gd['M_MNm']
        water=q('drink')+crew*P['crew_water']; return dict(ship=i+1,parts=[(n,round(f,4)) for n,f in s['parts']],pairs=sum(GG[n]['pairs']*f for n,f in s['parts']),floor=floor,crew=math.ceil(crew),live=q('live'),dry=q('dry'),frozen=q('frozen'),cold_m3=q('frozen')*P['cold_m3_t'],tank=q('water'),drink=q('drink'),freshwater=water,heat=q('heat'),load=W0,W=Wd,T=r['T'],ballast=Wd-W0,KG=KG,GM=r['GM'],period=r['period'],maxat=r['maxat'],passed=all(r['ok'].values()),failed=[a for a,v in r['ok'].items() if not v],imo=r,sigma=sig,roll_mean=sea[0]['rms'],roll_worst=sea[1]['max'],freeboard=H-r['T'],flood=min(d['freeboard'] for d in dm),flood_GM=min(d['GM'] for d in dm))
def check(G,ships,fixed):
    with Pool(4) as p: return p.map(one,[(G,i,s,fixed) for i,s in enumerate(ships)])
def founders(n,p): return 1-(1-p**n)**2          # chance that a kind loses every male or every female
if __name__=='__main__':
    G=groups(sys.argv[1]); N,cap,ships,fx=pack(G); R=check(G,ships,fx)
    for g in G: print(f"{g['name']:32s}",*(f"{g[c]:9.0f}" for c in('pairs','pen','live','dry','frozen','water','care','heat','floor')))
    print('ships',N)
    for r in R: print(r['ship'],'MPa',round(r['sigma'],2),round(r['floor']),'/',round(USABLE),'crew',r['crew'],'load',round(r['load']),'W',round(r['W']),'T',round(r['T'],2),'bal',round(r['ballast']),'GM',round(r['GM'],1),r['passed'],r['failed'],'roll',round(r['roll_mean'],1),round(r['roll_worst'],1),'flood',round(r['flood'],1),round(r['flood_GM'],1),'fw',round(r['freshwater']),[(a,round(f,2)) for a,f in r['parts']])
    t={c:sum(g[c] for g in G) for c in('pairs','pen','live','dry','frozen','water','care','heat','drink','floor')}; vert=sum(g['pairs'] for g in G[:-1])
    loss={str(p):{str(n):founders(n,p) for n in(1,2,3,4)} for p in(.01,.05,.13)}
    json.dump(dict(P=P,groups=G,ships=R,n=N,usable=USABLE,total=t,crew=sum(r['crew'] for r in R),vert=vert,loss=loss),open('data/fleet.json','w'),default=lambda v:bool(v) if isinstance(v,np.bool_) else float(v),indent=1); print(t,vert,loss)
