"""Fixed concept dimensions, checks and sensitivity. Writes data/ship.json"""
import json,subprocess,sys,math,copy
from ship import need,girder
D0=sys.argv[1]; R=json.load(open('data/results.json')); rho=.55
def check(R,L,B,D,n,T,Cb=.85,tb=.6,td=.45,ts=.45,inner=.3):
    a,area,crew=need(R); hull=(L*B*.92*(tb+td)+2*L*D*ts*.97+2*B*D*ts*.8+2*inner*L*D*.9)*rho; fr=.3*hull; dk=(n-1)*L*B*.9*.13*rho; pens=.03*R['tot']['deck_m2']; roof=.12*L*B*rho; met=.05*hull
    items=[('Hull timber',hull,.47*D),('Frames and beams',fr,.45*D),('Decks',dk,.5*D),('Pens, cages, racks',pens,.5*D),('Roof',roof,D+1),('Metal fastenings',met,.45*D),('Machinery and gear',250,.5*D),('Tank water',R['tank_water_t'],2.2),('Food',R['tot']['food_t'],3.5),('Animals',R['tot']['live_t'],.4*D),('Crew, stores, bedding',100+crew*.25,.7*D)]
    W=sum(i[1] for i in items); disp=1.025*L*B*T*Cb; bal=disp-W; KG=(sum(w*z for _,w,z in items)+bal*.6)/disp; KB=.52*T; BM=.075*L*B**3/(disp/1.025); GM=KB+BM-KG
    g=girder(L,B,D,Cb,tb,td,ts,inner); tim=hull+fr+dk+pens+roof
    return dict(L=L,B=B,D=D,n=n,T=T,usable=L*B*.88*n,need=area,disp=disp,ballast=bal,light_draught=W/(1.025*L*B*Cb),weights={k:w for k,w,_ in items},timber_m3=tim/rho,KG=KG,GM=GM,roll_s=.8*B/math.sqrt(GM),freeboard=D-T,crew=crew,alloc=a,**g)
S=check(R,135,27,19.2,7,5.5); W=girder(100.4,15.3,10,.75,.45,.15,.40)
f=check(R,75,15.5,11.4,4,4.5,tb=.4,td=.3,ts=.35,inner=0)
print(json.dumps(S,indent=1)); print('Wyoming sigma',W['sigma'],'ark',S['sigma'],'75 m hull',f['sigma'],'ships',S['need']/f['usable'])
def run(ch): return json.loads(subprocess.run([sys.executable,'model.py',D0,json.dumps(ch)],capture_output=True,text=True).stdout)
out=[]
def rec(name,r):
    a,area,_=need(r); L=(area/(7*.88)*5)**.5; out.append(dict(name=name,area=area,L=L,B=L/5,food=r['tot']['food_t'],crew=r['crew'])); print(f"{name:52s} area {area:7.0f}  7-deck hull {L:.0f} x {L/5:.0f} m  food {r['tot']['food_t']:.0f} t crew {r['crew']:.0f}")
rec('Base case',R)
rec('Twice the pen and cage space',run(dict(space_k=6*.047,bird_k=12*.047)))
rec('Transport-only space (one third)',run(dict(space_k=.047,bird_k=2*.047)))
rec('Eight months instead of four',run(dict(days=244)))
rec('Aisles 40% of floor instead of 50%',run(dict(use=.60)))
x=copy.deepcopy(R); d=x['deck_m2']['invert']; x['tot']['deck_m2']-=d; x['crew']-=1222784*.04/60/9*1.25; rec('Without insects and other invertebrates',x)
x=copy.deepcopy(R); m=(5.5e6-1003469)/1e6; d=m*1e6*1/1000/.35/(2.1*.5); x['tot']['deck_m2']+=d; x['crew']+=(5.5e6-1003469)*.04/60/9*1.25; rec('Insects not yet named (5.5 million species)',x)
print('invert crew share',1222784*.04/60/9*1.25/R['crew'])
heat=R['heat_kW']+S['crew']*.12; print('vent for 5C rise m3/h',heat/(1.2*1.006*5/3600),'drinking water t',R['tot']['food_t']/1.265*3.5)
import csv
z=dict(L=0,M=0,S=0); wt=dict(L=0,M=0,S=0)
for r in csv.DictReader(open('data/species.csv')):
    if r['cls']!='mam':continue
    kg=float(r['kg']); k='L' if kg>=100 else 'M' if kg>=10 else 'S'; z[k]+=float(r['gross'])
print('mammal gross',z)
json.dump(dict(ship=S,wyoming=W,fleet=dict(ships=S['need']/f['usable'],sigma=f['sigma'],L=75,B=15.5),sens=out,vent=heat/(1.2*1.006*5/3600),drink=R['tot']['food_t']/1.265*3.5,mam=z),open('data/ship.json','w'),indent=1)
