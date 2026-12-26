"""Put the tested engine and the computed results into page.html -> index.html"""
import json,re
r=json.load(open('data/report.json'));c=r['census'];i=r['imo'];s=r['sizing'];sim=json.load(open('data/sim.json'));ok=i['ok'];n=lambda v,d=2:f'{v:.{d}f}'
imo=[['Righting energy to 30°','0.055 m·rad',n(i['a30']),ok['a30']],['Righting energy to 40°','0.090 m·rad',n(i['a40']),ok['a40']],['From 30° to 40°','0.030 m·rad',n(i['a3040']),ok['a3040']],['Lever at 30°','0.20 m',n(i['gz30']),ok['gz']],['Metacentric height','0.15 m',n(i['GM'],1)+' m',ok['GM']],['Heel in a steady gale','under 16°',n(i['wind_heel'],1)+'°',ok['steady']],['Storm gust and roll reserve',f"{i['area_a']:.2f}",n(i['area_b']),ok['storm']]]
lab=dict(mam='Mammals',bird='Birds',rep='Reptiles',amp='Amphibians',fish='Freshwater fish');log={x['g']:x for x in c['log']}
cen=[]
for k,g in(('mam','Mammals'),('bird','Birds'),('rep','Reptiles'),('amp','Amphibians'),('fish','Fish')):
    a=c['src'][k];t=sum(a.values());cen.append([lab[k],log[g]['listed'],log[g]['extinct'],log[g]['sea'],c['aboard'][k],f"{100*(a.get('recorded',0)+a.get('corrected',0))/t:.0f}%"])
iv=c['inv'];ins=sum(iv['Insects'].values());cen+= [['Insects','','','',ins,'group'],['Other invertebrates','','','',sum(sum(v.values()) for v in iv.values())-ins,'group']]
w=r['wyoming'];wy=[['Weight it can carry',100*w['payload']/w['cap']],['Floor, everyone',100*w['ships_floor']],['Floor, mammals only',100*w['mammal_floor']/w['floor']],['Volume',100*w['ships_vol']]]
var=[[a,s[k]['one_ship_L'],f"{140 if k=='species' else round(s[k]['one_ship_L'])} m"] for a,k in(('Species only','species'),('With subspecies','subspecies'),('And farm breeds, dogs, cats','breeds'))]
vent=json.load(open('data/vent.json'))
hot=open('hot.txt').read();h=open('page.html').read()
for k,v in(('/*SIM*/',open('sim.js').read()),('/*DATA*/',json.dumps(sim,separators=(',',':'),ensure_ascii=False)),('/*REP*/',json.dumps(dict(imo=imo,census=cen,wy=wy,vars=var,vent=vent),ensure_ascii=False)),('/*HOT*/',hot)): assert h.count(k)==1,k; h=h.replace(k,v)
open('index.html','w').write(h);print(len(h),vent)

# the project page on the site: same page plus a way home, a description and the data download
import shutil
D='../riyadh_web/site/ark/'
def one(h,a,b): assert h.count(a)==1,a; return h.replace(a,b)
h=one(h,'<title>Wooden ark sizing</title>','<title>The Ark</title>\n<meta name="description" content="A 3D simulation of a wooden ark carrying a male and female of every animal that cannot live in the sea, with checks on species, floating, ventilation and space.">')
h=one(h,'<header class="band sea" style="padding-bottom:0"><div class="in">','<header class="band sea" style="padding-bottom:0;padding-top:16px"><div class="in"><p style="margin-bottom:18px"><a href="../" style="display:inline-flex;align-items:center;min-height:44px">All projects</a></p>')
h=one(h,'CIGR heat and CO₂ factors</p>','CIGR heat and CO₂ factors</p><p><a href="species.csv" download>Download the vertebrate list</a> (CSV, 57,844 species, 3.9 MB). Fish sizes derive from FishBase, which allows non-commercial use only.</p>')
open(D+'index.html','w').write(h);shutil.copy('species.csv',D)
