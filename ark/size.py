"""Stage 1-4 sizing from the verified list. size(level) level: 0 species, 1 +subspecies, 2 +livestock and pet breeds"""
import json,sys,math,numpy as np,pandas as pd
A=dict(days=122,waste=1.15,reserve=1.10,sk=3*.047,bk=6*.047,use=.5,clear=2.3)
ME=dict(hay=7.5,grain=12.5,fruit=12,nectar=15,insect=17,meat=17); RHO=dict(hay=400,grain=650,fruit=650,nectar=800,insect=350,meat=500)
FMR=dict(mam=(4.82,.734),bird=(10.5,.681),rep=(.196,.889),amp=(.196,.889),fish=(.196,.889))
BREED=[('Cattle',1265,500,'mam','plant'),('Sheep',1401,55,'mam','plant'),('Goat',754,45,'mam','plant'),('Pig',635,150,'mam','seed'),('Horse',839,450,'mam','plant'),('Donkey',186,200,'mam','plant'),('Buffalo',142,450,'mam','plant'),('Dromedary',106,500,'mam','plant'),('Bactrian camel',16,650,'mam','plant'),('Yak',40,300,'mam','plant'),('Rabbit',346,3.5,'mam','seed'),('Guinea pig',18,1,'mam','seed'),('Other livestock',205,80,'mam','plant'),('Dog and cat (my count)',400,20,'mam','meat'),
 ('Chicken',1624,2.5,'bird','seed'),('Duck',300,2.5,'bird','seed'),('Goose',207,5,'bird','seed'),('Guinea fowl',59,1.5,'bird','seed'),('Pigeon',83,.4,'bird','seed'),('Quail',48,.2,'bird','seed'),('Turkey',120,8,'bird','seed'),('Other poultry',95,10,'bird','seed')]
DI=['inv','fru','nec','seed','plant','meat']
BOX={'Insects':(1,1,.1),'Spiders, mites, scorpions':(1,1,.1),'Millipedes and centipedes':(1.5,1.5,1),'Snails, slugs, mussels':(2,4,2),'Worms and leeches':(2,2,2),'Crabs, shrimps, woodlice':(1.5,3,.6),'Microscopic and tiny':(.05,.05,.001),'Other small life':(.5,1,.05)}
def table(K,level=0):
    V=pd.read_pickle(K+'/census.pkl'); V['n']=1
    if level>=1: V['n']=np.where(V.nssp>1,V.nssp,1)
    if level>=2:
        b=pd.DataFrame([dict(name=n,cls=c,kg=w,n=k,**{d:100}) for n,k,w,c,d in BREED]); V=pd.concat([V,b],ignore_index=True)
        for d in DI: V[d]=V[d].fillna(0)
    for d in ('aqua','tree'): V[d]=V[d].eq(True)
    t=V[DI].sum(axis=1); V.loc[t==0,'inv']=100; t=V[DI].sum(axis=1); M=V.kg*1000
    V['MJd']=V.cls.map({k:v[0] for k,v in FMR.items()})*M**V.cls.map({k:v[1] for k,v in FMR.items()})/1000
    big=V.kg>=5; fr=dict(insect=V.inv,fruit=V.fru,nectar=V.nec,meat=V.meat,hay=V.plant.where(big,0),grain=V.seed+V.plant.where(~big,0)); mult=2*A['days']*A['waste']*A['reserve']; land=V.cls!='fish'
    for k,v in fr.items(): V['f_'+k]=(V.MJd*v/t/ME[k]*mult).where(land,0)
    fk=V.kg*.01*(V.kg/.1).clip(lower=.001)**-.2*mult; V['f_fishfeed']=fk.where(~land,0); V['food']=V[[c for c in V if c.startswith('f_')]].sum(axis=1)
    bird=V.cls=='bird'; V['area']=2*np.maximum(np.where(bird,A['bk'],A['sk'])*V.kg**.66,np.where(bird,.06,.01))
    h=np.select([V.cls=='mam',bird],[.25*V.kg**(1/3)*np.where(V.tree,1.6,1),.7*V.kg**(1/3)],.18*V.kg**(1/3)); h=np.clip(h,np.where(bird,.35,.2),np.where(bird,2.6,4.5)); V['h']=np.where(V.name.str.startswith('Giraffa'),5.5,h)
    ti=np.where(V.kg>30,1,np.clip(np.floor(A['clear']/(V.h+.1)),1,8)); lv=np.where(V.h>5,3,np.where(V.h>A['clear'],2,1)); V['gross']=V.area/ti*lv/A['use']
    V.loc[(V.cls=='rep')&(V.kg>20)&(V.plant==0),'gross']*=1.5
    V['m3']=np.where(V.cls=='fish',np.maximum(.02,2*V.kg/15),0); V.loc[V.aqua,'m3']=120; V.loc[V.cls=='fish','gross']=V.m3/.6/(2.1*.5); V.loc[V.aqua,'gross']=120/2.2/.7
    V['heat']=np.where(land&~V.aqua,2*V.MJd*1e3/86.4,0); return V   # W per pair
def size(K,level=0,V=None):
    V=table(K,level) if V is None else V; n=V.n; inv=json.load(open('data/census.json'))
    z=lambda q,c:float((V[c]*n)[q].sum())
    ivn=sum(v['dry']+v['wet'] for v in inv['inv'].values()); L=100000.;w=0.;kg=0.
    for g,v in inv['inv'].items(): d,e,m=BOX[g]; L+=v['dry']*d+v['wet']*e; w+=v['wet']*e; kg+=2*(v['dry']+v['wet'])*m/1000
    if level: k=inv['invsub']/ivn; L*=1+k; ivn+=inv['invsub']; kg*=1+k; w*=1+k
    land=V.cls!='fish'; al=pd.Series(True,index=V.index)
    zones={'Giants, over 1 tonne':z((V.cls=='mam')&(V.kg>=1000)&~V.aqua,'gross'),'Large mammals, 100 kg to 1 t':z((V.cls=='mam')&V.kg.between(100,999.99)&~V.aqua,'gross'),'Medium mammals, 10 to 100 kg':z((V.cls=='mam')&V.kg.between(10,99.99),'gross'),'Small mammals':z((V.cls=='mam')&(V.kg<10),'gross'),'Birds':z(V.cls=='bird','gross'),'Reptiles and amphibians':z(V.cls.isin(['rep','amp']),'gross'),'Fish tanks':z(V.cls=='fish','gross'),'River dolphins and manatee':z(V.aqua,'gross'),'Insects and small life':L/1000/.35/1.05}
    an=sum(zones.values()); food={c[2:]:z(al,c)/1000 for c in V if c.startswith('f_')}; food['fishfeed']+=kg*.1*A['days']*1.265/1000; fm=sum(v*1000/RHO.get(k,600) for k,v in food.items())
    mins=float((np.select([V.cls=='fish',V.kg>100,V.kg>5,V.cls.isin(['rep','amp'])],[.4,20,6,.6],1.2)*n).sum())+ivn*.04; crew=math.ceil(mins/60/9*1.30/10)*10
    sv={'Food':fm/.65/2.2,'Bedding':250/.65/2.2*(z(V.kg>10,'area')/2300 if True else 1),'Crew':crew*8.,'Clinic':.04*an,'Machinery':450.}; s=an+sum(sv.values()); sv['Stairs, ducts, drains']=.12*s; sv['Margin']=.10*1.12*s
    return dict(pairs=int(n.sum()+ivn),live_t=2*z(al,'kg')/1000+kg/1000,food=food,food_t=sum(food.values()),food_m3=fm,zones=zones,services=sv,floor=an+sum(sv.values()),water_t=z(al,'m3')+w/1000,crew=crew,heat_kW=z(al,'heat')/1000,invL=L,inv_n=ivn)
if __name__=='__main__':
    K=sys.argv[1]; out={}
    for l,nm in enumerate(['species','subspecies','breeds']):
        r=out[nm]=size(K,l); Lh=(r['floor']/6.16*5)**.5; r['one_ship_L']=Lh; print(nm,{k:round(v) for k,v in r.items() if not isinstance(v,dict)}); 
        if l==0: print({k:round(v) for k,v in (r['zones']|r['services']|r['food']).items()})
    json.dump(out,open('data/sizing.json','w'),indent=1)
