"""Verified passenger list: every living named vertebrate that cannot live in the sea, one row each, with the origin of its weight.
usage: census.py <first data dir> <checklist dir>.  Lists: Mammal Diversity Database 2.5, IOC World Bird List 15.2, Catalogue of Life Dec 2026."""
from ssp import living
import sys,glob,re,json,numpy as np,pandas as pd
D,K=sys.argv[1:3]
acc=pd.read_pickle(K+'/acc.pkl'); acc['name']=acc['name'].str.replace(r' \(.*?\)','',regex=True)
syn=pd.read_csv(K+'/syn.tsv',sep='\t',names=['id','name'],dtype=str,quoting=3,na_filter=False)
sp=acc[(acc['rank']=='species')]; ver=sp[sp.phylum=='Chordata']; ids=set(ver.id); syn=syn[syn.id.isin(ids)]
n2id=dict(zip(syn.name,syn.id)); n2id.update(zip(ver.name,ver.id)); allnames=syn.groupby('id').name.apply(list).to_dict(); idn=dict(zip(ver.id,ver.name))
def names(n):
    i=n2id.get(n); return [n]+([idn[i]]+allnames.get(i,[]) if i else [])
def stem(e): return re.sub(r'(us|a|um|is|e|i|ae|orum|er|ra|rum)$','',e)
LOG=[]
def attach(T,db,extra=None,floor=True):
    """T: name,genus,family,order. db: name->row dict with M. Returns T with weight and origin"""
    byst={}
    for n,(M,fam) in db.items(): byst.setdefault((fam,stem(n.split()[-1])),[]).append((n,M))
    out=[];src=[];hit=[]
    for r in T.itertuples():
        got=None
        for n in ([r.name]+([r.old] if getattr(r,'old','') else [])+names(r.name)+(names(r.old) if getattr(r,'old','') else [])):
            if n in db: got=(n,db[n][0]); break
        if not got:
            c=byst.get((r.family,stem(r.name.split()[-1])),[])
            if len(c)==1: got=c[0]
        out.append(got[1] if got else np.nan); hit.append(got[0] if got else ''); src.append('recorded' if got else '')
    T=T.assign(M=out,src=src,hit=hit)
    for lv in('genus','family','order'):
        m=np.exp(np.log(T.M.where(T.src=='recorded')).groupby(T[lv]).transform('median' if lv!='genus' else 'mean'))
        k=T.M.isna()&m.notna()&(T[lv]!=''); T.loc[k,'M']=m[k]; T.loc[k,'src']=lv+' average'
    m=T.M.median(); T.loc[T.M.isna(),'src']='group average'; T['M']=T.M.fillna(m); return T
rd=lambda p:pd.read_csv(p,sep='\t',encoding='latin1')
ren={'BodyMass-Value':'M','Scientific':'sp','Diet-Inv':'inv','Diet-Fruit':'fru','Diet-Nect':'nec','Diet-Seed':'seed','Diet-PlantO':'plant'}
def diets(d): d['meat']=d[[c for c in d if c in('Diet-Vend','Diet-Vect','Diet-Vfish','Diet-Vunk','Diet-Scav')]].sum(axis=1); return d
DI=['inv','fru','nec','seed','plant','meat']
def diet(T,d,fam):
    ix=d.drop_duplicates('sp').set_index('sp')[DI]; a=ix.reindex(T.hit); a.index=T.index
    g=d.assign(genus=d.sp.str.split().str[0]).groupby('genus')[DI].mean(); f=d.groupby(fam)[DI].mean()
    a=a.fillna(g.reindex(T.genus).set_index(T.index)).fillna(f.reindex(T.family).set_index(T.index)).fillna(d[DI].mean()); T[DI]=a; return T
# ---- mammals
em=diets(rd(D+'/elton_mam.txt').rename(columns=ren)).dropna(subset=['M'])
m=pd.read_csv(glob.glob(K+'/m/MDD/MDD_v*species.csv')[0],low_memory=False); m['name']=m.sciName.str.replace('_',' '); tot=len(m)
ext=(m.extinct==1)|(m.iucnStatus=='EX'); SEA='Balaenidae Balaenopteridae Cetotheriidae Neobalaenidae Eschrichtiidae Physeteridae Kogiidae Ziphiidae Delphinidae Monodontidae Phocoenidae Dugongidae Pontoporiidae Lipotidae'.split()
river=m.family.isin(['Iniidae','Platanistidae'])|m.name.isin(['Sotalia fluviatilis','Trichechus inunguis'])
sea=(m.family.isin(SEA)|m.family.eq('Trichechidae'))&~river
LOG.append(('Mammals',tot,int(ext.sum()),int((sea&~ext).sum())))
missE=set(em.sp)&set(m[ext].name)|set(em.sp)&set(m[ext].MSW3_sciName.dropna().str.replace('_',' '))
m=m[~ext&~sea].copy(); m['old']=m.MSW3_sciName.fillna('').str.replace('_',' '); m['aqua']=river.reindex(m.index); m['nssp']=m.subspecies.fillna('').apply(lambda s:len(living(s))); DEADSSP=int(m.subspecies.fillna('').apply(lambda s:len(living(s,True))).sum())
m['En']=m.mainCommonName; M=attach(m[['name','En','old','genus','family','order','aqua','nssp','domestic']],{r.sp:(r.M,r.MSWFamilyLatin) for r in em.itertuples()}); M=diet(M,em,'MSWFamilyLatin'); M['cls']='mam'
strat=em.drop_duplicates('sp').set_index('sp')['ForStrat-Value']; M['tree']=strat.reindex(M.hit).isin(['Ar','S']).values|M.order.isin(['Chiroptera'])|((M.src!='recorded')&(M.order=='Primates'))
# weights in the 2003-2014 compilation that disagree with field handbooks (adult male/female mean, my entries)
FIX={'Loxodonta cyclotis':2700e3,'Loxodonta africana':4500e3,'Elephas maximus':3400e3,'Rhinoceros unicornis':1900e3,'Hippopotamus amphibius':1450e3,'Sus philippensis':70e3,'Sus cebifrons':50e3,'Bubalus depressicornis':225e3,'Bos taurus':650e3,'Equus caballus':450e3}
F0={}
for n,w in FIX.items():
    k=M.name==n
    if k.any(): F0[n]=[float(M.loc[k,'M'].iloc[0])/1e3,w/1e3]; M.loc[k,['M','src']]=[w,'corrected']
# ---- birds
eb=diets(rd(D+'/elton_bird.txt').rename(columns=ren)).dropna(subset=['M'])
b=pd.read_excel(K+'/ioc.xlsx',header=1); b.columns=['x','a','b','c','Rank','Ext','En','name','Auth','BR','NB','Code','Com']
b['family']=b.name.where(b.Rank=='Family').ffill().str.replace('Family ',''); b['order']=b.name.where(b.Rank=='ORDER').ffill().str.replace('ORDER ','')
s=b[b.Rank=='Species']; ss=b[(b.Rank=='ssp')&b.Ext.isna()]; nss=ss.name.str.split().str[:2].str.join(' ').value_counts()
dead=s.Ext.fillna('').eq('†'); LOG.append(('Birds',len(s),int(dead.sum()),0)); s=s[~dead].copy(); s['name']=s.name.str.strip(); s['genus']=s.name.str.split().str[0]; s['nssp']=s.name.map(nss).fillna(0).astype(int)
B=attach(s[['name','En','genus','family','order','nssp']],{r.sp:(r.M,r.BLFamilyLatin) for r in eb.itertuples()}); B=diet(B,eb,'BLFamilyLatin'); B['cls']='bird'
# ---- reptiles, amphibians, fish from the Catalogue of Life
liv=lambda c:ver[ver.cls.isin(c)]
sub=acc[(acc['rank']=='subspecies')&(acc.extinct!='true')]; sub=sub.name.str.split().str[:2].str.join(' ').value_counts()
a=pd.read_csv(glob.glob(D+'/rept/**/Amniote_Database_Aug*.csv',recursive=True)[0],encoding='latin1',na_values=-999); a=a[(a['class']=='Reptilia')&a.adult_body_mass_g.notna()]
R=liv(['Reptilia']); x=R.extinct=='true'; SS='Hydrophis Aipysurus Emydocephalus Ephalophis Hydrelaps Kolpophis Parahydrophis Microcephalophis Thalassophis'.split()
z=R.family.isin(['Cheloniidae','Dermochelyidae'])|R.genus.isin(SS); LOG.append(('Reptiles',len(R),int(x.sum()),int((z&~x).sum()))); R=R[~x&~z].copy(); R['nssp']=R.name.map(sub).fillna(0).astype(int)
R=attach(R[['name','genus','family','order','nssp']],{r.genus+' '+r.species:(r.adult_body_mass_g,r.family) for r in a.itertuples()}); R['cls']='rep'
pl=R.family.isin(['Testudinidae','Iguanidae']); R['plant']=np.where(pl,100,0); R['inv']=np.where(~pl&(R.M<200),100,0); R['meat']=np.where(~pl&(R.M>=200),100,0)
q=pd.read_csv(D+'/amph/AmphiBIO_v1.csv',encoding='latin1'); L=q.Body_size_mm; q['M']=q.Body_mass_g.fillna(pd.Series(np.select([q.Order=='Anura',q.Order=='Caudata'],[1e-4*L**2.9,3.5e-6*L**3],5e-7*L**3),index=q.index)); q=q.dropna(subset=['M'])
P=liv(['Amphibia']); x=P.extinct=='true'; LOG.append(('Amphibians',len(P),int(x.sum()),0)); P=P[~x].copy(); P['nssp']=P.name.map(sub).fillna(0).astype(int); P=attach(P[['name','genus','family','order','nssp']],{r.Species:(r.M,r.Family) for r in q.itertuples()}); P['cls']='amp'; P['inv']=100
FC=['Teleostei','Elasmobranchii','Holocephali','Cladistii','Chondrostei','Holostei','Dipneusti','Dipnoi','Petromyzonti','Actinopterygii','Actinopteri']
G=liv(FC); e=G.env.str.split(','); x=G.extinct=='true'; fr=e.apply(lambda v:'freshwater' in v); mar=e.apply(lambda v:'marine' in v); un=G.env==''
f=pd.read_parquet(D+'/src/fish.parquet',columns=['Genus','Species','Fresh','Saltwater','Length','CommonLength','Weight']); f['n']=f.Genus+' '+f.Species; Lm=f.Length; f['len']=np.maximum(.6*Lm,np.minimum(f.CommonLength.fillna(0),Lm)); f['M']=np.fmin(.01*f.len**3,f.Weight.where(f.Weight>0))
sw={n for n,v in zip(f.n,f.Saltwater) if v==1}; swm=G.name.apply(lambda n:any(k in sw for k in names(n)))
keep=(fr|un)&~mar&~x&~swm; LOG.append(('Fish',len(G),int(x.sum()),int((~keep&~x).sum()))); clash=int((fr&~mar&~x&swm).sum()); G=G[keep].copy(); G['nssp']=G.name.map(sub).fillna(0).astype(int)
fm=f.dropna(subset=['M']); G=attach(G[['name','genus','family','order','nssp']],{r.n:(r.M,'') for r in fm.itertuples()}); G['cls']='fish'
V=pd.concat([M,B,R,P,G],ignore_index=True); V['kg']=V.M/1000
for c in DI: V[c]=V[c].fillna(0)
# mammals the main list gives no subspecies for: use the Catalogue of Life's living ones
mm=(V.cls=='mam')&(V.nssp==0); fromM=int(V.nssp[(V.cls=='mam')&(V.nssp>1)].sum()); V.loc[mm,'nssp']=V.name[mm].map(sub).fillna(0).astype(int); mm=V.cls=='mam'
V[['aqua','tree']]=V[['aqua','tree']].fillna(False).astype(bool)
# ---- outliers: recorded weight more than 12x away from its genus mean
lg=np.log(V.kg); rec=V.src=='recorded'; gm=lg.where(rec).groupby([V.cls,V.genus]).transform('median'); gn=rec.groupby([V.cls,V.genus]).transform('sum'); odd=V[rec&(gn>=4)&((lg-gm).abs()>np.log(12))]
# ---- invertebrates
I=sp[(sp.phylum!='Chordata')&(sp.extinct!='true')]; en=I.env.str.split(','); land=en.apply(lambda v:'terrestrial' in v or 'freshwater' in v or v==['']) & ~en.apply(lambda v:'marine' in v)
# these live inside their hosts, so they are counted aboard but get no box of their own
PAR=['Trematoda','Cestoda','Monogenea','Myxozoa','Palaeacanthocephala','Eoacanthocephala','Archiacanthocephala','Polyacanthocephala']
SEAO=['Entoprocta','Sipuncula','Hemichordata','Dicyemida','Kinorhyncha','Gnathostomulida','Xenacoelomorpha','Loricifera','Priapulida','Echinodermata','Brachiopoda','Ctenophora','Chaetognatha','Phoronida','Orthonectida']
hal=I.family.eq('Halacaridae')|I.phylum.isin(SEAO); wet=en.apply(lambda v:'freshwater' in v and 'terrestrial' not in v)
par=I.cls.isin(PAR); J=I[land&~hal&~par].assign(w=wet)
def grp(r):
    c,p=r
    return {'Insecta':'Insects','Arachnida':'Spiders, mites, scorpions','Diplopoda':'Millipedes and centipedes','Chilopoda':'Millipedes and centipedes','Gastropoda':'Snails, slugs, mussels','Bivalvia':'Snails, slugs, mussels','Clitellata':'Worms and leeches','Polychaeta':'Worms and leeches','Malacostraca':'Crabs, shrimps, woodlice'}.get(c) or ({'Nematoda':'Microscopic and tiny','Platyhelminthes':'Microscopic and tiny','Rotifera':'Microscopic and tiny','Tardigrada':'Microscopic and tiny','Gastrotricha':'Microscopic and tiny'}.get(p) or 'Other small life')
key=J[['cls','phylum']].drop_duplicates(); mp={tuple(k):grp(k) for k in key.values}; J['grp']=[mp[(c,p)] for c,p in zip(J.cls,J.phylum)]
inv=J.groupby(['grp','w']).size().unstack(fill_value=0); isub=acc[(acc['rank']=='subspecies')&(acc.extinct!='true')&(acc.phylum!='Chordata')]; nis=int((~isub.env.str.contains('marine')).sum())
V.drop(columns=['M']).to_pickle(K+'/census.pkl'); J[['name','grp','w','family','order']].to_pickle(K+'/inv.pkl')
res=dict(log=[dict(g=g,listed=l,extinct=e,sea=s) for g,l,e,s in LOG],aboard=V.cls.value_counts().to_dict(),inv={g:dict(dry=int(r.get(False,0)),wet=int(r.get(True,0))) for g,r in inv.iterrows()},parasites=int((par&land&~hal).sum()),shore=int((en.apply(lambda v:'marine' in v and ('terrestrial' in v or 'freshwater' in v))).sum()),
 src={c:g.value_counts().to_dict() for c,g in V.groupby('cls').src},massrec={c:float(g.kg[g.src.isin(['recorded','corrected'])].sum()/g.kg.sum()) for c,g in V.groupby('cls')},poly={c:[int((g.nssp>1).sum()),int(g.nssp[g.nssp>1].sum())] for c,g in V.groupby('cls')},mamssp=[fromM,int(V.nssp[mm&(V.nssp>1)].sum())],mamssp_dead=DEADSSP,invsub=nis,fishclash=clash,extinct_in_first_list=len(missE),fix=F0,aqua=V[V.aqua].name.tolist(),giraffe=V[V.genus=='Giraffa'].name.tolist(),odd=odd[['name','cls','kg']].assign(gen=np.exp(gm[odd.index])).round(4).values.tolist())
if __name__=='__main__':
    json.dump(res,open('data/census.json','w'),indent=1); print(json.dumps({k:v for k,v in res.items() if k!='odd'},indent=0)); print('odd',len(odd)); print(odd.assign(gen=np.exp(gm[odd.index])).sort_values('kg',ascending=False)[['name','kg','gen']].head(25).to_string(index=False))
    print(V[~V.cls.eq('fish')].sort_values('kg',ascending=False).head(40)[['name','kg','src']].to_string(index=False)); print(V[V.cls=='fish'].sort_values('kg',ascending=False).head(12)[['name','kg','src']].to_string(index=False)); print(V.groupby('cls').kg.sum()*2/1000)
