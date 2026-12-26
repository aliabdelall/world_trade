"""Upper bound: what if every species were counted as closely as the animals people breed?
usage: upper.py <checklist dir>.  Ratio species : wild subspecies : breeds, measured on the 24 domestic species, applied to every species not already counted that way.
Breeds are counted per species, not per subspecies, so kinds per species = subspecies + breeds (a product would count each breed several times)."""
import json,sys,math,statistics as st,numpy as np,pandas as pd
import fleet as Q, float as F
K=sys.argv[1]; led={r['kind']:r['berths'] for r in json.load(open('data/breeds.json'))['ledger']}; V=pd.read_pickle(K+'/census.pkl'); ns=V.set_index('name').nssp
# kind: (domestic species, wild ancestor or None where it is extinct)
DOM={'Chicken':[('Gallus gallus','Gallus gallus')],'Sheep':[('Ovis aries','Ovis gmelinii')],'Cattle':[('Bos taurus',None)],'Dog':[('Canis familiaris','Canis lupus')],'Horse':[('Equus caballus','Equus ferus')],'Goat':[('Capra hircus','Capra aegagrus')],'Pig':[('Sus domesticus','Sus scrofa')],'Pigeon':[('Columba livia','Columba livia')],'Rabbit':[('Oryctolagus cuniculus','Oryctolagus cuniculus')],'Duck':[('Anas platyrhynchos','Anas platyrhynchos'),('Cairina moschata','Cairina moschata')],'Cat':[('Felis catus','Felis lybica')],'Goose':[('Anser anser','Anser anser'),('Anser cygnoides','Anser cygnoides')],'Donkey':[('Equus asinus','Equus africanus')],'Buffalo':[('Bubalus bubalis','Bubalus arnee')],'Camel':[('Camelus dromedarius',None),('Camelus bactrianus','Camelus ferus')],'Turkey':[('Meleagris gallopavo','Meleagris gallopavo')],'Guinea fowl':[('Numida meleagris','Numida meleagris')],'Quail':[('Coturnix japonica','Coturnix japonica')],'Yak':[('Bos grunniens','Bos mutus')],'Guinea pig':[('Cavia porcellus','Cavia tschudii')],'Goldfish':[('Carassius auratus','Carassius auratus')]}
wild=[w for v in DOM.values() for _,w in v if w]; assert all(w in ns.index for w in wild); done={x for v in DOM.values() for p in v for x in p if x}; nd=sum(map(len,DOM.values()))
per=[led[k]/len(v) for k,v in DOM.items() for _ in v]; S=float(np.mean([max(1,ns[w]) for w in wild])); mean=sum(led[k] for k in DOM)/nd; med=st.median(per); print('domestic species',nd,'breeds',sum(led[k] for k in DOM),'S',S,'mean',mean,'median',med)
C=json.load(open('data/census.json')); iv=C['inv']; n0=sum(v['dry']+v['wet'] for v in iv.values()); arth=sum(iv[g]['dry']+iv[g]['wet'] for g in('Insects','Spiders, mites, scorpions','Millipedes and centipedes')); STORK=7.0e6
load0=Q.load
def run(B,unnamed=False,s=S):
    def load(K):
        T,g=load0(K); q=T.wild&~T.name.isin(done); T['n']=T.n.astype(float); T.loc[q,'n']=np.maximum(T.n[q],s)+B; return T,g
    Q.load=load; G=Q.groups(K); g=G[-1]; assert g['name'].startswith('Insects'); N0=n0+(STORK-arth if unnamed else 0); k=N0*(s+B)/g['pairs']
    for c in('pairs','pen','live','dry','dryfloor','water','care','drink','floor'): g[c]*=k
    par=C['parasites']*(s+B); fx=Q.P['ship_crew']*(Q.P['crew_m2']+1)+950; cap=Q.USABLE/(1.12*1.05)-fx; N=math.ceil(sum(x['floor'] for x in G)/cap)
    while True:                                   # every ship carries the same mix; add ships until that mix floats and passes
        r=Q.one((G,0,dict(parts=[(x['name'],1/N) for x in G]),fx)); 
        if r['passed'] and r['sigma']<3.25: break
        N=math.ceil(N*1.03)
    t={c:sum(x[c] for x in G) for c in('pairs','pen','live','dry','frozen','water','floor')}
    Sz=dict(zones={'a':t['pen']/N},water_t=0,food_t=0,live_t=0,crew=0); wood=sum(w[1] for w in F.weights(Sz,Q.L,Q.B,Q.H) if w[0] in('Hull timber','Frames','Decks','Pens and racks','Roof'))/.55
    vert=sum(x['pairs'] for x in G[:-1])
    return dict(B=B,S=s,kinds=t['pairs']+par,pairs=t['pairs'],species=len(V)+N0+C['parasites'],ships=N,crew=r['crew']*N,crew_ship=r['crew'],live=t['live'],dry=t['dry'],frozen=t['frozen'],food=t['dry']+t['frozen'],fresh=r['freshwater']*N,timber=wood*N,timber_ship=wood,vert=vert,T=r['T'],GM=r['GM'],sigma=r['sigma'],roll=r['roll_worst'],flood=r['flood'],passed=r['passed'],failed=r['failed'],groups=[[x['name'],x['pairs'],x['floor']] for x in G])
if __name__=='__main__':
    # check: with no multiplier the same code must give the listed fleet back
    base=Q.groups(K); F0=json.load(open('data/fleet.json')); assert abs(sum(g['pairs'] for g in base)-F0['total']['pairs'])<1 and abs(sum(g['floor'] for g in base)-F0['total']['floor'])<1
    A=dict(sub=run(0),median=run(med),mean=run(mean),unnamed=run(mean,True),chicken=run(max(per)))
    m=V[V.cls=='mam']; f=lambda q:float(q.nssp.clip(lower=1).mean())
    ev=dict(big=f(m[m.kg>=10]),tiny=f(m[m.kg<.1]),bird=f(V[V.cls=='bird']),rep=f(V[V.cls=='rep']),inv=1+C['invsub']/n0)
    rows=sorted([[k,len(v),led[k],[int(max(1,ns[w])) if w else None for _,w in v]] for k,v in DOM.items()],key=lambda r:-r[2]/r[1])
    out=dict(S=S,mean=mean,median=med,nd=nd,breeds=sum(led[k] for k in DOM),rows=rows,evidence=ev,cases=A,arth=arth); json.dump(out,open('data/upper.json','w'),indent=1,default=lambda v:bool(v) if isinstance(v,np.bool_) else float(v))
    for k,r in A.items(): print(k,{a:(round(b,2) if isinstance(b,float) else b) for a,b in r.items() if a!='groups'})
    print(ev); [print(g[0],round(g[1]),round(g[2])) for g in A['mean']['groups']]
