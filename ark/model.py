"""Ark sizing, stages 1-3: animals -> food -> housing. Run: python3 model.py <data dir>
Mass g unless noted. Assumptions are in A{} so each can be changed and re-run."""
import sys, json, glob, numpy as np, pandas as pd
D=sys.argv[1]
A=dict(days=122, waste=1.15, reserve=1.10, space_k=3*0.047, bird_k=6*0.047, exp=0.66, use=0.50, deck_clear=2.2,
  fish_kg_m3=15, fish_min_L=20, rack_fill=0.35,
  # metabolisable energy MJ/kg as stored, bulk density kg/m3
  me=dict(hay=7.5,grain=12.5,fruit=12,nectar=15,insect=17,meat=17), rho=dict(hay=400,grain=650,fruit=650,nectar=800,insect=350,meat=500))
if len(sys.argv)>2: A.update(json.loads(sys.argv[2]))
IUCN=dict(mam=6815,bird=11185,rep=12502,amp=8918)
FMR=dict(mam=(4.82,.734),bird=(10.5,.681),rep=(.196,.889),amp=(.196,.889))      # kJ/day, Nagy et al. 1999
def rd(p): return pd.read_csv(p,sep='\t',encoding='latin1')
ren={'BodyMass-Value':'M','Scientific':'sp','Diet-Inv':'inv','Diet-Fruit':'fru','Diet-Nect':'nec','Diet-Seed':'seed','Diet-PlantO':'plant'}
def diet(d):
    d['meat']=d[[c for c in d if c in('Diet-Vend','Diet-Vect','Diet-Vfish','Diet-Vunk','Diet-Scav')]].sum(axis=1); return d
m=diet(rd(D+'/elton_mam.txt').rename(columns=ren)).dropna(subset=['M'])
CET='Balaenidae Balaenopteridae Neobalaenidae Eschrichtiidae Physeteridae Ziphiidae Delphinidae Monodontidae Phocoenidae Dugongidae'.split()
gone=['Bos sauveli','Hippotragus leucophaeus','Monachus tropicalis','Lipotes vexillifer','Pontoporia blainvillei','Trichechus manatus','Trichechus senegalensis','Thylacinus cynocephalus']
cet=m.MSWFamilyLatin.isin(CET)|m.sp.isin(['Trichechus manatus','Trichechus senegalensis','Pontoporia blainvillei'])
nsea=int(cet.sum()); m=m[~cet&~m.sp.isin(gone)].copy(); m['cls']='mam'
m['aqua']=m.sp.isin(['Trichechus inunguis','Inia geoffrensis','Platanista gangetica'])
m['pinn']=m.MSWFamilyLatin.isin(['Phocidae','Otariidae','Odobenidae'])
b=diet(rd(D+'/elton_bird.txt').rename(columns=ren)).dropna(subset=['M']); b['cls']='bird'
a=pd.read_csv(glob.glob(D+'/rept/**/Amniote_Database_Aug*.csv',recursive=True)[0],encoding='latin1',na_values=-999)
r=a[a['class']=='Reptilia'].copy(); r['sp']=r.genus+' '+r.species
r=r[~r.family.isin(['Cheloniidae','Dermochelyidae'])&~r.genus.isin('Hydrophis Aipysurus Emydocephalus Pelamis Enhydrina Lapemis Astrotia Acalyptophis Thalassophis Kerilia Parahydrophis Ephalophis Hydrelaps Kolpophis Disteira'.split())]
r['M']=r.adult_body_mass_g; r['M']=r.M.fillna(r.groupby('family').M.transform('mean')).fillna(r.groupby('order').M.transform('median'))
plant=r.family.isin(['Testudinidae','Iguanidae']); r['plant']=np.where(plant,100,0); r['inv']=np.where(~plant&(r.M<200),100,0); r['meat']=np.where(~plant&(r.M>=200),100,0); r['cls']='rep'
q=pd.read_csv(D+'/amph/AmphiBIO_v1.csv',encoding='latin1'); L=q.Body_size_mm
est=np.select([q.Order=='Anura',q.Order=='Caudata'],[1e-4*L**2.9,3.5e-6*L**3],5e-7*L**3)
q['M']=q.Body_mass_g.fillna(pd.Series(est,index=q.index)); q['M']=q.M.fillna(q.groupby('Order').M.transform('median')); q['inv']=100; q['cls']='amp'; q['sp']=q.Species
def pad(d,k,target,cap):   # species described since the database: drawn from its own small species (new species are mostly small)
    n=target-len(d); s=d[d.M<cap].sample(n,replace=True,random_state=1).copy(); s['sp']='(later described)'; return pd.concat([d,s])
m=pad(m,'mam',IUCN['mam']-nsea,5000); b=pad(b,'bird',IUCN['bird'],1000); r=pad(r,'rep',IUCN['rep']-75,2000); q=pad(q,'amp',IUCN['amp'],1e9)
C=['sp','cls','M','inv','fru','nec','seed','plant','meat','aqua','pinn','ForStrat-Value']
V=pd.concat([x.reindex(columns=C) for x in(m,b,r,q)],ignore_index=True)
for c in ['inv','fru','nec','seed','plant','meat']: V[c]=V[c].fillna(0)
s=V[['inv','fru','nec','seed','plant','meat']].sum(axis=1); V.loc[s==0,'inv']=100
V[['aqua','pinn']]=V[['aqua','pinn']].fillna(False).astype(bool); V['kg']=V.M/1000
co=V.cls.map({k:v[0] for k,v in FMR.items()}); ex=V.cls.map({k:v[1] for k,v in FMR.items()}); V['MJd']=co*V.M**ex/1000
F={}
tot=V[['inv','fru','nec','seed','plant','meat']].sum(axis=1)
big=(V.plant>0)&(V.kg>=5)
fr=dict(insect=V.inv/tot,fruit=V.fru/tot,nectar=V.nec/tot,meat=V.meat/tot,hay=np.where(big,V.plant/tot,0),grain=V.seed/tot+np.where(big,0,V.plant/tot))
fr={k:pd.Series(v,index=V.index) for k,v in fr.items()}
mult=2*A['days']*A['waste']*A['reserve']
for k,v in fr.items(): F[k]=V.MJd*v/A['me'][k]*mult          # kg per pair for the voyage
V['food']=sum(F.values())
# housing per pair
k=np.where(V.cls=='bird',A['bird_k'],A['space_k']); V['area']=2*np.maximum(k*V.kg**A['exp'],np.where(V.cls=='bird',.06,.01))
h=np.select([V.cls=='mam',V.cls=='bird'],[.25*V.kg**(1/3)*np.where(V['ForStrat-Value'].isin(['Ar','S']),1.6,1),.7*V.kg**(1/3)],.18*V.kg**(1/3))
h=np.clip(h,np.where(V.cls=='bird',.35,.2),np.where(V.cls=='bird',2.6,4.5)); h=np.where(V.sp=='Giraffa camelopardalis',5.5,h); V['h']=h
t=np.clip(np.floor(A['deck_clear']/(h+.1)),1,8); V['tiers']=np.where(V.kg>30,1,t); V['decks']=np.where(h>5,3,np.where(h>A['deck_clear'],2,1))
V['gross']=V.area/V.tiers*V.decks/A['use']; V.loc[V.aqua,['gross']]=0
V.loc[V.cls.isin(['rep'])&(V.kg>20)&(V.plant==0),'gross']*=1.5     # crocodile pools
# fish that cannot live in the sea
f=pd.read_parquet(D+'/src/fish.parquet',columns=['Genus','Species','FBname','Fresh','Saltwater','Length','CommonLength']); f=f[(f.Fresh==1)&(f.Saltwater==0)].copy()
Lm=f.Length.fillna(f.Length.median()); f['len']=np.maximum(.6*Lm,np.minimum(f.CommonLength.fillna(0),Lm)); f['kg']=.01*f['len']**3/1000
nf=int(round(19021*len(f)/pd.read_parquet(D+'/src/fish.parquet',columns=['Fresh']).Fresh.eq(1).sum())); sc=nf/len(f)
f['m3']=np.maximum(A['fish_min_L']/1000,2*f.kg/A['fish_kg_m3']); fishw=f.m3.sum()*sc; fishkg=2*f.kg.sum()*sc
fishfood=(2*f.kg*.01*(f.kg/.1).clip(lower=.001)**-.2).sum()*sc*A['days']*1.265
aqw=3*120.                                               # manatee, two river dolphins: 120 m3 a pair
# invertebrates that cannot live in the sea: species, g each, litres per pair, water?
I=[('Insects',1003469,.1,1,0),('Extra room for ant, bee, wasp and termite colonies',20000,0,5,0),('Spiders, mites, scorpions',97085,.1,1,0),('Land snails and slugs',30000,2,2,0),('Freshwater snails and mussels',5000,5,4,1),('Freshwater crustaceans',10000,.5,3,1),('Woodlice and land crabs',4000,1,1.5,0),('Millipedes and centipedes',12010,1,1.5,0),('Earthworms and leeches',6000,2,2,0),('Velvet worms',220,1,1,0),('Roundworms, flatworms, rotifers, water bears',55000,.001,.05,0)]
I=pd.DataFrame(I,columns=['g','n','m','L','w']); inn=I.n[I.g.str.startswith('Extra')==False].sum(); inkg=(2*I.n*I.m).sum()/1000; inL=(I.n*I.L).sum()/1000; inw=(I.n*I.L*I.w).sum()/1000; infood=inkg*.1*A['days']*1.265
rk=2.1*A['use']                                          # rack height x share of floor that is rack
deck=dict(mam=V.gross[(V.cls=='mam')].sum(),bird=V.gross[V.cls=='bird'].sum(),rep=V.gross[V.cls=='rep'].sum(),amp=V.gross[V.cls=='amp'].sum(),
  fish=fishw/.6/rk+0, invert=inL/A['rack_fill']/rk, aqua=aqw/2.2/.7)
heat=(V.MJd.sum()*2*1e6/86400)/1000                      # kW
ton={k:v.sum()/1000 for k,v in F.items()}; vol={k:v*1000/A['rho'][k] for k,v in ton.items()}
ton['fish and invertebrate feed']=(fishfood+infood)/1000; vol['fish and invertebrate feed']=ton['fish and invertebrate feed']*1000/600
enc=len(V); mins=(np.where(V.kg>100,20,np.where(V.kg>5,6,np.where(V.cls.isin(['rep','amp']),.6,1.2)))).sum()+nf*.4+inn*.04
R=dict(species=dict(mam=len(m),bird=len(b),rep=len(r),amp=len(q),fish=nf,invert=int(inn)),
 live_t={c:float(2*V.kg[V.cls==c].sum()/1000) for c in('mam','bird','rep','amp')}|dict(fish=fishkg/1000,invert=inkg/1000),
 deck_m2=deck, food_t=ton, food_m3=vol, food_by_class={c:float(V.food[V.cls==c].sum()/1000) for c in('mam','bird','rep','amp')},
 tank_water_t=fishw+aqw+inw, heat_kW=heat, vent_m3h=heat*.185/(3000-420)*1e6, crew=mins/60/9*1.25, invert_m3=inL,
 pinnipeds=dict(n=int(V.pinn.sum()),live_t=float(2*V.kg[V.pinn].sum()/1000),food_t=float(V.food[V.pinn].sum()/1000)))
R['tot']=dict(species=sum(R['species'].values()),live_t=sum(R['live_t'].values()),deck_m2=sum(deck.values()),food_t=sum(ton.values()),food_m3=sum(vol.values()))
if __name__=='__main__':
    print(json.dumps(R,indent=1,default=float))
    if len(sys.argv)<=2:
        json.dump(R,open('data/results.json','w'),indent=1,default=float)
        top=V[V.sp!='(later described)'].sort_values('food',ascending=False)
        print(top.head(14)[['sp','kg','food','area','h','gross']].round(1).to_string(index=False))
        for lo,hi in((0,.1),(.1,1),(1,10),(10,100),(100,1000),(1000,1e5)):
            z=V[(V.kg>=lo)&(V.kg<hi)]; print(f'{lo}-{hi} kg: {len(z)} species, {2*z.kg.sum()/1000:.0f} t alive, {z.food.sum()/1000:.0f} t food, {z.gross.sum():.0f} m2')
        for n,w in(('elephant',3940),('horse',500),('sheep',40),('rabbit',3),('rat',.3),('mouse',.02)): print(n,'area each m2',round(A['space_k']*w**.66,3))
        c=4.82*5e5**.734/1000/7.5*1.265; print('500 kg cattle feed kg/day',round(c,1),f'{c/5:.2f}% of weight')
        V[V.sp!='(later described)'][['sp','cls','kg','MJd','food','area','h','gross']].round(4).to_csv('data/species.csv',index=False)
