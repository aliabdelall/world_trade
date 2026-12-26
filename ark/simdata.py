"""Everything the page's simulation reads: one hull, twelve sets of deck loads."""
import json
F=json.load(open('data/fleet.json'));S=json.load(open('data/ships.json'));w=min(F['ships'],key=lambda r:r['GM']);i=w['imo']
json.dump(dict(L=140,B=28,D=19.2,T=5.5,GM=i['GM'],period=i['period'],KG=w['KG'],W=w['W'],deg=i['deg'],gz=i['gz'],ships=S['ships']),open('data/sim.json','w'),separators=(',',':'));json.dump(i,open('data/imo.json','w'));print('sim.json ok, weakest hull is ship',w['ship'])
