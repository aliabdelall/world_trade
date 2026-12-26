"""Names every passenger and gives each one a ship and a deck. usage: manifest.py <checklist dir>  (after fleet.py)
writes subspecies.csv, herd.json (animals of 10 kg and over, drawn one by one), data/ships.json (deck by deck loads) and data/coverage.json"""
import zlib,json,sys,re,glob,csv,collections as C,numpy as np,pandas as pd
import fleet as Q
from ssp import living
K=sys.argv[1]; P=Q.P; G=Q.groups(K); GG={g['name']:g for g in G}; N,cap,ships,fx=Q.pack(G); FL=json.load(open('data/fleet.json')); D=Q.D
V=pd.read_pickle(K+'/census.pkl')
# ---- subspecies names
acc=pd.read_pickle(K+'/acc.pkl'); a=acc[(acc['rank']=='subspecies')&(acc.extinct!='true')&(acc.phylum=='Chordata')]; a=a.assign(n=a.name.str.replace(r' \(.*?\)','',regex=True).str.split()); col=C.defaultdict(list)
for w in a.n: col[' '.join(w[:2])].append(w[-1])
m=pd.read_csv(glob.glob(K+'/m/MDD/MDD_v*species.csv')[0],low_memory=False); mdd={n.replace('_',' '):living(s) for n,s in zip(m.sciName,m.subspecies.fillna(''))}
b=pd.read_excel(K+'/ioc.xlsx',header=1); b.columns=['x','a','b','c','Rank','Ext','En','name','Auth','BR','NB','Code','Com']; ioc=C.defaultdict(list)
q=b[b.Rank.astype(str).str.lower().str.startswith('ssp')|b.Rank.astype(str).str.lower().str.contains('subsp')]; q=q[q.Ext.fillna('')!='†']
for n in q.name.astype(str): w=n.split(); ioc[' '.join(w[:2])].append(w[-1])
SS={};bad=0
for n,c,k in zip(V.name,V.cls,V.nssp):
    if k<=1: continue
    o=[mdd.get(n) or col.get(n,[])] if c=='mam' else [ioc.get(n,[])] if c=='bird' else [col.get(n,[])]; l=max(o,key=len); SS[n]=l; bad+=len(l)!=k
print('subspecies named',sum(map(len,SS.values())),'census',int(V.nssp[V.nssp>1].sum()),'species that disagree',bad)
with open('subspecies.csv','w',newline='') as f:
    w=csv.writer(f); w.writerow(['name','subspecies']); [w.writerow([n,' '.join(l)]) for n,l in sorted(SS.items())]
# ---- breed names
br=C.defaultdict(list)
for x in csv.DictReader(open('breeds.csv')): br[x['kind']].append(x['name'])
led={r['kind']:r for r in json.load(open('data/breeds.json'))['ledger']}
for k,r in led.items(): br[k]=br[k]+[f'{k} breed on the UN count, name not found' for _ in range(r['unnamed'])]
# ---- one row per pair
def rows(name):
    t=Q.MEM[name]; o=[]
    for r in t.itertuples():
        n=int(r.n); tall=r.h>2.3
        for i in range(n):
            if not r.wild: nm,en=br[r.name][i],r.name
            else: en=r.En if isinstance(r.En,str) else ''; nm=r.name+(' '+SS[r.name][i] if n>1 and i<len(SS.get(r.name,[])) else '')
            o.append((nm,en,r.kg,r.pen,r.gross*(1+P['hosp']),r.food,r.heat/1000,2*r.kg/500,int(tall),r.cls=='mam' and r.kg>=10,1 if r.kg>30 else int(np.clip(np.floor(2.3/(r.h+.1)),1,8))))
    o.sort(key=(lambda x:(-x[8],-x[2])) if any(x[9] for x in o) else (lambda x:zlib.crc32(x[0].encode()))); return o
R={}; herd=[]; out=[]; used=C.Counter(); where={}; BS=C.defaultdict(set); SP=C.defaultdict(set)
TYPES=['Machinery','Fish tanks','Stores','Cold store','Animals','Racks','Insects','Clinic','Crew']
for i,s in enumerate(ships):
    seq=[];q=lambda c:sum(GG[n][c]*f for n,f in s['parts']); crew=FL['ships'][i]['crew']; k=1.12*1.05
    seq.append(('Machinery',700*k,{})); st=q('dryfloor'); cs=q('frozen')*P['cold_m3_t']/2.2; care=q('care'); seq+=[('Stores',st*k,{}),('Cold store',cs*k,{})]; big=[];small=[]
    for n,f in s['parts']:
        g=GG[n]; food=g['dry']+g['frozen']
        if n in('Freshwater fish','River dolphins and manatees'): seq.insert(1,('Fish tanks',g['pen']*f*k,dict(mins=g['care']*f*600,feed=food*f/1.265/D))); where.setdefault(n,[]).append(i+1); continue
        if n.startswith('Insects'): small.append(('Insects',g['pen']*f*k,dict(mins=g['care']*f*600,feed=food*f/1.265/D,heat=6*f))); where.setdefault(n,[]).append(i+1); continue
        if n not in R: R[n]=rows(n)
        a=used[n]; tot=len(R[n]); acc_=0;gt=sum(x[4] for x in R[n]); lim=gt*f-1e-6; e=a
        if a+0<tot and f>=1-1e-6: e=tot
        else:
            while e<tot and acc_<lim: acc_+=R[n][e][4]; e+=1
            if tot-e<=1 and i==max(j for j,z in enumerate(ships) if any(y==n for y,_ in z['parts'])): e=tot
        part=R[n][a:e]; used[n]=e
        for x in part: (BS if x[1] in led else SP)[(x[1],x[0]) if x[1] in led else ' '.join(x[0].split()[:2])].add(i+1)
        where.setdefault(n,[]).append(i+1); c=g['care']*600/tot; ft=food/1.265/D/sum(x[5] for x in R[n])
        for x in part: (big if x[9] else small).append(('Animals' if x[9] else 'Racks',x[4]*k,dict(mins=c,feed=x[5]*ft,heat=x[6],lu=x[7],row=x)))
    big.sort(key=lambda x:(-x[2]['row'][8],-x[2]['row'][3])); seq+=big+small+[('Clinic',250*k,{}),('Crew',crew*(P['crew_m2']+1)*k,dict(heat=crew*.1))]
    tot=sum(x[1] for x in seq); per=tot/7; dk=[dict(u=C.Counter(),heat=0,lu=0,mins=0,feed=0,open=0) for _ in range(7)]; H=[[] for _ in range(7)]; d=0
    room=lambda j:per-sum(dk[j]['u'].values())
    for t,ar,p in seq:
        x=p.get('row')
        if x and x[8]:      # taller than one deck: stands on a lower deck, open to the one above
            while d<5 and (room(d)<ar/2-1 or room(d+1)<ar/2-1 or (dk[d]['open'])): d+=1
            dk[d]['u'][t]+=ar/2; dk[d+1]['u']['Open to the deck below']+=ar/2; dk[d+1]['open']=1; j=d
        else:
            left=ar; j=None
            for z in range(7):
                if x is None and left>1e-6 and room(z)>1e-6 or (x and room(z)>=min(ar,1)-1e-6 and j is None and not(x[9] and dk[z]['open'])):
                    u=min(left,room(z)) if x is None else ar; dk[z]['u'][t]+=u; fr=u/ar if ar else 0
                    for c in('heat','lu','mins','feed'): dk[z][c]+=p.get(c,0)*fr
                    left-=u; j=z if j is None else j
                    if x is not None: break
            if x is None: continue
            if j is None: j=max(range(7),key=room); dk[j]['u'][t]+=ar; [dk[j].__setitem__(c,dk[j][c]+p.get(c,0)) for c in('heat','lu','mins','feed')]
        if x and x[8]: [dk[j].__setitem__(c,dk[j][c]+p.get(c,0)) for c in('heat','lu','mins','feed')]
        if x and x[9]: H[j].append([x[0],x[1],round(x[2],1),round(x[3],1),round(x[5]),(1 if x[8] else 0)+(2 if x[1] in led else 0),x[10]])
    herd.append(H); fr=FL['ships'][i]; need=65+int(-(-sum(x['mins'] for x in dk)//600)); assert abs(need-crew)*(P['crew_m2']+1)*k<Q.USABLE-fr['floor'],(i,need,crew); crew=need; cnt=dict(giant=sum(1 for t,_,p in big if p['row'][2]>=1000),large=sum(1 for t,_,p in big if 100<=p['row'][2]<1000),medium=sum(1 for t,_,p in big if p['row'][2]<100),small=sum(1 for t,_,p in small if 'row' in p),fish=round(sum(GG[n]['pairs']*f for n,f in s['parts'] if n=='Freshwater fish')),invm3=round(sum(GG[n]['pen']*f for n,f in s['parts'] if n.startswith('Insects'))*.35*1.05))
    top=sorted(s['parts'],key=lambda p:-GG[p[0]]['floor']*p[1]); top=[n for n,f in top if GG[n]['floor']*f>1000][:3]; nm=[n.replace(' breeds','').replace(', over 1 tonne','').replace('Wild mammals, 100 kg to 1 t','Large wild mammals').replace('Wild mammals, 10 to 100 kg','Medium wild mammals').replace('Insects and other small life','Insects').replace('Poultry and pigeon','Poultry') for n in top]; nm=', '.join([nm[0]]+[x.lower() for x in nm[1:]])
    out.append(dict(name=nm,parts=s['parts'],crew=crew,food_t=fr['dry']+fr['frozen']+crew*P['crew_food']*D/1000,crewfood=crew*P['crew_food']/1000,fw=fr['freshwater']+(crew-fr['crew'])*P['crew_water'],pairs=round(fr['pairs']),live=fr['live'],GM=fr['GM'],load=fr['load'],cnt=cnt,wb=29 if any(n=='Sheep breeds' for n,_ in s['parts']) else 30,decks=[dict(u={a:round(b) for a,b in x['u'].items() if b>1},heat=x['heat'],lu=x['lu'],mins=x['mins'],feed=x['feed']) for x in dk]))
    print(i+1,[len(h) for h in H],cnt,[{a[:9]:round(b) for a,b in x['u'].items()} for x in dk][:7] if i in(0,7,11) else '')
for n in R: assert used[n]==len(R[n]),(n,used[n],len(R[n]))
drawn=sum(len(h) for H in herd for h in H); print('pairs of 10 kg and over',drawn); json.dump(herd,open('herd.json','w'),separators=(',',':'),ensure_ascii=False)
print('crew by ship',[x['crew'] for x in out],'fleet',sum(x['crew'] for x in out),'fleet.py said',FL['crew'])
json.dump(dict(ships=out,drawn=drawn),open('data/ships.json','w'),default=float)

# ---- search lists, with the ship each one sails on
T=pd.concat([Q.MEM[n] for n in Q.MEM if n in ('Giants, over 1 tonne','Wild mammals, 100 kg to 1 t','Wild mammals, 10 to 100 kg','Small wild mammals','Wild birds','Reptiles','Amphibians','Freshwater fish','River dolphins and manatees')])
fs=' '.join(map(str,where['Freshwater fish'])); dv=' '.join(map(str,where['River dolphins and manatees']))
sh=[fs if c=='fish' else dv if q else ' '.join(map(str,sorted(SP[n]))) for n,c,q in zip(T.name,T.cls,T.aqua)]; assert all(sh)
o=pd.DataFrame(dict(name=T.name,en=T.En.fillna(''),cls=T.cls,kg=T.kg.map(lambda x:f'{x:.3g}'),src=T.src,food=T.food.map(lambda x:f'{x:.3g}'),m2=T.pen.where(T.cls!='fish',T.m3).map(lambda x:f'{x:.2g}'),ssp=T.n.where(T.n>1,0).astype(int),ship=sh)); o.to_csv('species.csv',index=False); print('species rows',len(o),'pairs',int(T.n.sum()))
bs=list(csv.reader(open('breeds.csv'))); gf=fs
with open('breeds.csv','w',newline='') as f:
    w=csv.writer(f); w.writerow(['kind','name','confirmed_by','ship'])
    for x in bs[1:]: w.writerow(x[:3]+[gf if x[0]=='Goldfish' else ' '.join(map(str,sorted(BS[(x[0],x[1])])))])
print('breeds without a ship',sum(1 for x in csv.DictReader(open('breeds.csv')) if not x['ship']))
print([x['name'] for x in out])
