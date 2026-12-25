"""Final design checks and the data the simulation uses. usage: export.py <checklist dir>"""
import json,sys,math,numpy as np,pandas as pd
import float as F
from size import table,size,BREED
from ship import girder
K=sys.argv[1]; V=table(K); S=json.load(open('data/sizing.json')); s=S['species']; L,B,D=140,28,19.2; h=F.Hull(L,B,D)
# validate the solver on a plain box, where the answer is known exactly
class Box(F.Hull):
    def __init__(o):
        super().__init__(100,20,12,41); o.polys=[np.array([[10,0],[10,12],[-10,12],[-10,0.]]) for _ in o.x]
b=Box(); V0=100*20*5; ex=lambda a:math.sin(a)*((400/60+2.5-6)+.5*400/60*math.tan(a)**2); a=math.radians(15); val=dict(box=b.gz(V0,6,a)[0],exact=ex(a)); print('solver check',val)
w=F.weights(s,L,B,D); W0=sum(x[1] for x in w); K0=sum(x[1]*x[2] for x in w)/W0; W=float(h.vol(0,5.5)[0][0]*F.RO); KG=(W0*K0+(W-W0)*.7)/W; r=F.imo(h,W,KG); r.update(W=W,KG=KG,ballast=W-W0,light=W0)
seas=[(1,6),(2,7),(4,9),(6,11),(9,13)]; fix={}
for nm,z,sc in(('beam, keels only',.08,1),('beam, keels and roll tanks',.20,1),('bow to the waves, keels and roll tanks',.20,.35)): fix[nm]=[F.roll(h,W,KG,r,H*sc,T,z) for H,T in seas]; print(nm,[(q['rms'].__round__(1),q['max'].__round__(1),q['lat2'].__round__(3)) for q in fix[nm]])
dm=F.damage(h,W,KG); wv=girder(L,B,D,r['Cb'],.6,.45,.45,.3); swm=F.stillwater(h,W,W0,5.5,W-W0); tot=wv['M_MNm']/1.4+swm; sig=wv['sigma']*tot/wv['M_MNm']; wy=girder(100.4,15.3,10,.75,.45,.15,.40)
timber=sum(x[1] for x in w if x[0] in('Hull timber','Frames','Decks','Pens and racks','Roof'))/.55
pay=s['live_t']+s['food_t']+s['water_t']+200+100+.25*s['crew']+.03*sum(s['zones'].values()); wf=100.4*15.3*4*.8
wyo=dict(floor=wf,ships_floor=s['floor']/wf,ships_vol=s['floor']*2.6/10564,payload=pay,cap=6100,mammal_floor=sum(v for k,v in s['zones'].items() if 'mammal' in k or 'Giant' in k))
print('sigma',sig,'M',tot,'wyoming',wy['sigma'],wyo,'timber',timber,'light',W0,'usable',L*B*.88*7,'need',s['floor']); print('damage',min(d['freeboard'] for d in dm),min(d['GM'] for d in dm),max(abs(d['trim']) for d in dm))
Z=lambda q,c:float(V[c][q].sum()); m=V.cls=='mam'; dk={1:V.aqua|(V.cls=='fish'),2:m&(V.kg>=100)&~V.aqua,4:m&(V.kg<100)&~V.aqua,5:V.cls.isin(['bird','rep','amp'])}
kw={k:Z(q,'heat')/1000 for k,q in dk.items()}; lu={k:2*Z(q,'kg')/500 for k,q in dk.items()}; food={k:Z(q,'food')/1000/1.265/122*1.15 for k,q in dk.items()}
mins=np.select([V.cls=='fish',V.kg>100,V.kg>5,V.cls.isin(['rep','amp'])],[.4,20,6,.6],1.2); mn={k:float(mins[q.values].sum()) for k,q in dk.items()}
cnt=dict(giant=int((m&(V.kg>=1000)).sum()),large=int((m&V.kg.between(100,999.99)).sum()),medium=int((m&V.kg.between(10,99.99)).sum()),small=int(((V.cls!='fish')&~V.aqua&~(m&(V.kg>=10))).sum()),fish=int((V.cls=='fish').sum()),inv=s['inv_n'],invm3=s['invL']/1000)
g=V[m&(V.kg>=10)&~V.aqua].sort_values('kg',ascending=False); big=[[a,b if isinstance(b,str) else '',round(float(c),1),round(float(d),1),round(float(e)),f] for a,b,c,d,e,f in zip(g.name,g.En,g.kg,g.area,g.food,g.src)]
json.dump(dict(L=L,B=B,D=D,T=5.5,GM=r['GM'],period=r['period'],KG=KG,W=W,deg=r['deg'],gz=r['gz'],heat=kw,lu=lu,foodday=food,mins=mn,crew=s['crew'],food_t=s['food_t'],food=s['food'],cnt=cnt,seed=1,big=big),open('data/sim.json','w'))
json.dump(dict(imo=r,box=val,motion=fix,seas=seas,damage=dm,sigma=sig,moment=tot,still=swm,wy_sigma=wy['sigma'],wyoming=wyo,timber=timber,usable=L*B*.88*7,weights=[(a,b) for a,b,_ in w],sizing={k:{q:v for q,v in x.items()} for k,x in S.items()},breeds=BREED,census=json.load(open('data/census.json'))),open('data/report.json','w'),default=lambda v:bool(v) if isinstance(v,np.bool_) else float(v),indent=1)
dn=np.select([dk[1],dk[2],dk[4]],['1','2-3','4'],'5'); o=pd.DataFrame(dict(name=V.name,en=V.En.fillna(''),cls=V.cls,kg=V.kg.map(lambda x:f'{x:.3g}'),src=V.src,food=V.food.map(lambda x:f'{x:.3g}'),m2=V.gross.map(lambda x:f'{x:.2g}'),ssp=V.nssp.where(V.nssp>1,0).astype(int),deck=dn)); o.to_csv('species.csv',index=False); print(len(o)); print({k:kw,**cnt})if 0 else print(kw,lu,food,mn,cnt)
