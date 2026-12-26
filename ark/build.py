"""Put the tested engine and the computed results into page.html -> index.html"""
import json,re
c=json.load(open('data/census.json'));i=json.load(open('data/imo.json'));sim=json.load(open('data/sim.json'));F=json.load(open('data/fleet.json'));B=json.load(open('data/breeds.json'));S=json.load(open('data/ships.json'));ok=i['ok'];n=lambda v,d=2:f'{v:.{d}f}'
imo=[['Righting energy to 30°','0.055 m·rad',n(i['a30']),ok['a30']],['Righting energy to 40°','0.090 m·rad',n(i['a40']),ok['a40']],['From 30° to 40°','0.030 m·rad',n(i['a3040']),ok['a3040']],['Lever at 30°','0.20 m',n(i['gz30']),ok['gz']],['Metacentric height','0.15 m',n(i['GM'],1)+' m',ok['GM']],['Heel in a steady gale','under 16°',n(i['wind_heel'],1)+'°',ok['steady']],['Storm gust and roll reserve',f"{i['area_a']:.2f}",n(i['area_b']),ok['storm']]]
assert all(s['passed'] for s in F['ships']) and max(s['sigma'] for s in F['ships'])<3.25 and max(s['roll_worst'] for s in F['ships'])<11.5 and min(s['flood'] for s in F['ships'])>=6.95
lab=dict(mam='Mammals',bird='Birds',rep='Reptiles',amp='Amphibians',fish='Fish');log={x['g']:x for x in c['log']};sp=[]
for k,g in lab.items(): sp.append([g,log[g]['listed'],log[g]['extinct'],log[g]['sea'],c['aboard'][k]])
iv=c['inv'];ins=sum(iv['Insects'].values());oth=sum(sum(v.values()) for v in iv.values())-ins;sp+=[['Insects','','','',ins],['Other invertebrates','','','',oth]];sp+=[['Parasites, inside their hosts','','','',c['parasites']]];tot=sum(x[4] for x in sp);sp.append(['<b>All</b>','','','',tot])
ssp=[[lab[k],c['poly'][k][1] or 'none listed',c['poly'][k][1] or 'none listed'] for k in('bird','mam','rep','amp','fish')]+[['Invertebrates',c['invsub'],c['invsub']]]
br=[[r['kind'],r['un'] if r['un'] else 'none exists',r['berths'],r['named']] for r in B['ledger']]+[['<b>All</b>','',B['berths'],B['named']]]
v=F['vert'];loss=[[f'{p}%']+[round(v*(1-(1-(p/100)**m)**2)) for m in(1,2,3)] for p in(1,5,13)]
fl=[[f"{q+1}. {x['name']}",x['pairs'],round(x['live']),round(x['food_t']),x['crew'],round(x['fw'])] for q,x in enumerate(S['ships'])];fl.append(['<b>Fleet</b>']+[sum(r[z] for r in fl) for z in range(1,6)])
floor=sum(s['floor'] for s in F['ships']);vent=[r[:2] for r in json.load(open('data/vent.json'))]
subs=sum(r[2] for r in ssp if isinstance(r[2],int));allk=sum(x['pairs'] for x in S['ships'])+c['parasites'];
rep=dict(allk=allk,subs=subs,nsp=tot,imo=imo,species=sp,ssp=ssp,breeds=br,loss=loss,fleet=fl,vent=vent,kinds=v,crew=sum(x['crew'] for x in S['ships']),wy=round(floor/(100.4*15.3*4*.8)),drawn=S['drawn'])
U=json.load(open('data/upper.json'));u=U['cases'];m=u['mean'];assert all(c['passed'] and c['sigma']<3.25 for c in u.values())
rep['upper']=dict(S=U['S'],mean=U['mean'],median=U['median'],nd=U['nd'],breeds=U['breeds'],ev=U['evidence'],ships=m['ships'],pairs=m['pairs'],crew=m['crew'],timber=m['timber'],food=m['food'],fresh=m['fresh'],giants=m['groups'][0][1],
 rows=[[k,n,b,' and '.join('extinct' if x is None else str(x) for x in s)] for k,n,b,s in U['rows']],
 cases=[['Only what is on the lists',allk,F['n'],rep['crew'],0]]+[[t,u[k]['kinds'],u[k]['ships'],u[k]['crew'],k=='mean'] for k,t in(('sub','5 subspecies and no breeds'),('median','The middle animal: 5 and 171'),('mean','Upper bound, the average: 5 and 442'),('unnamed','The average, plus land arthropods not yet named (7 million in all)'),('chicken','As many breeds as chickens: 5 and 1,629'))])
print({k:rep[k] for k in('allk','nsp','subs','kinds','crew','wy','drawn','loss')},'floor',round(floor),'species',tot,'frozen',round(F['total']['frozen']),'fish L/pair',round(1000*next(g for g in F['groups'] if g['name']=='Freshwater fish')['water']/18568))
import shutil;shutil.copy('../reports/Living four months on the ark.md','report.md')
hot=open('hot.txt').read();h=open('page.html').read()
for k,v in(('/*SIM*/',open('sim.js').read()),('/*DATA*/',json.dumps(sim,separators=(',',':'),ensure_ascii=False)),('/*REP*/',json.dumps(rep,ensure_ascii=False)),('/*HOT*/',hot)): assert h.count(k)==1,k; h=h.replace(k,v)
open('index.html','w').write(h);print(len(h))

# the project page on the site: same page plus a way home, a description and the data download
import shutil
D='../riyadh_web/site/ark/'
def one(h,a,b): assert h.count(a)==1,a; return h.replace(a,b)
h=one(h,'<title>Wooden ark sizing</title>','<title>The Ark</title>\n<meta name="description" content="A 3D simulation of twelve wooden arks carrying a male and female of every land and freshwater species, subspecies and breed for four months at sea.">')
h=one(h,'<header class="band sea" style="padding-bottom:0"><div class="in">','<header class="band sea" style="padding-bottom:0;padding-top:16px"><div class="in"><p style="margin-bottom:18px"><a href="../" style="display:inline-flex;align-items:center;min-height:44px">All projects</a></p>')
h=one(h,'The rest are in the report.</p>','The rest are in the report.</p><p><a href="species.csv" download>Vertebrate species</a>, <a href="subspecies.csv" download>subspecies</a> and <a href="breeds.csv" download>breeds</a> as spreadsheets (CSV). Fish sizes derive from FishBase, which allows non-commercial use only.</p>')
h=one(h,'then change the sea, the air or the crew.</p></div>','then change the sea, the air or the crew.</p><p style="margin-top:14px"><a href="../ark-film/" style="display:inline-flex;align-items:center;min-height:44px;font-weight:600">Watch the film of the voyage</a></p></div>')
open(D+'index.html','w').write(h);[shutil.copy(x,D) for x in('species.csv','subspecies.csv','breeds.csv','herd.json','report.md')]
[shutil.copy('ship/'+x,D) for x in('ship.glb','lod.glb','wood_s.webp','wood_n_s.webp','plank_s.webp')]
