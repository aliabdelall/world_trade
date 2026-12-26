"""Name every living breed and confirm it against the official totals.
usage: breeds.py <vbo.obo> <folder of saved FCI and list pages>.  Sources: Vertebrate Breed Ontology 2026-11-17 (built on the UN's DAD-IS), FCI nomenclature, UN FAO Third Report (Aug 2025), Entente Europeenne pigeon codes."""
import sys,re,json,html,glob,unicodedata,collections as C,csv
F,S=sys.argv[1:3]
T={}
for b in open(F,encoding='utf8').read().split('\n\n['):
    if not b.startswith('Term]'):continue
    d=C.defaultdict(list)
    for l in b.split('\n')[1:]:
        if ': ' in l: k,v=l.split(': ',1); d[k].append(v)
    T[d['id'][0]]=d
nm=lambda k:T[k]['name'][0] if k in T and T[k]['name'] else k
V={k for k,d in T.items() if k.startswith('VBO:') and 'is_obsolete' not in d}; P={k:[x.split(' ')[0] for x in T[k]['is_a']] for k in T}
geo={k for k in V if any(r.startswith('VBO:0300020') for r in T[k]['relationship'])}; root={k for k in V if re.search(r' breed$',nm(k))}
def anc(k,s=None):
    s=set() if s is None else s
    for p in P.get(k,[]):
        if p not in s: s.add(p);anc(p,s)
    return s
A={k:anc(k) for k in V}; uniq=[k for k in V-root if (A[k]&root or any(a.startswith('NCBI') for a in A[k])) and not(k in geo and any(p in V-root for p in P[k]))]
kids=C.Counter(p for k in uniq if k not in geo for p in P[k])
suf=lambda k:(re.search(r'\(([^()]*(?:\([^()]*\))?[^()]*)\)$',nm(k)) or [0,'?'])[1]
def norm(s,full=False):
    s=re.sub(r'\([^()]*(?:\([^()]*\))?[^()]*\)\s*$','',s); s=s if full else s.split(',')[0]; s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower(); return re.sub(r'[^a-z0-9]+',' ',s).strip()
def cells(p):
    s=open(f'{S}/w_{p}.html',encoding='utf8').read().split('id="References"')[0]; c=lambda x:html.unescape(re.sub(r'<[^>]+>','',x)).strip().split('\n')[0]
    return [c(x) for x in re.findall(r'<li[^>]*>(.*?)</li>',s,re.S)],[c(x) for x in re.findall(r'<tr[^>]*>\s*<t[hd][^>]*>(.*?)</t[hd]>',s,re.S)]
KIND={'Chicken':'Chicken','Dog':'Dog','Sheep':'Sheep','Cattle':'Cattle','Horse':'Horse','Goat':'Goat','Pig':'Pig','Rabbit':'Rabbit','Cat':'Cat','Duck (domestic)':'Duck','Duck':'Duck','Duck(domestic) Muscovy duck':'Duck','Muscovy duck':'Duck','Goose (domestic)':'Goose','Ass':'Donkey','Buffalo':'Buffalo','Turkey':'Turkey','Dromedary':'Camel','Bactrian camel':'Camel','Dromedary Bactrian Camel':'Camel','Pigeon':'Pigeon','Guinea fowl':'Guinea fowl','Quail':'Quail','Guinea pig':'Guinea pig','Yak (domestic)':'Yak','Domestic yak':'Yak','Goldfish':'Goldfish'}
OTHM=['Deer','Alpaca','Llama','Vicuña','American Bison','Guanaco','Golden hamster']; OTHB=['Ostrich','Partridge','Pheasant','Emu','Cassowary','Nandu','Swallow','Zebra finch','Peacock']
KIND|={k:'Other mammals' for k in OTHM}|{k:'Other birds' for k in OTHB}
# UN living totals = reported minus extinct (FAO Third Report tables)
FAO={'Cattle':1439-174,'Sheep':1572-171,'Goat':779-25,'Pig':737-102,'Horse':944-105,'Donkey':189-3,'Buffalo':146-4,'Camel':108-2+17-1,'Yak':40,'Rabbit':355-9,'Guinea pig':18,'Chicken':1708-84,'Duck':329-29,'Goose':217-10,'Guinea fowl':61-2,'Pigeon':83,'Quail':53-5,'Turkey':127-7}
KG={'Cattle':500,'Sheep':55,'Goat':45,'Pig':150,'Horse':450,'Donkey':200,'Buffalo':450,'Camel':540,'Yak':300,'Rabbit':3.5,'Guinea pig':1,'Other mammals':90,'Dog':22,'Cat':4.5,'Chicken':2.5,'Duck':2.5,'Goose':5,'Guinea fowl':1.5,'Pigeon':.45,'Quail':.2,'Turkey':8,'Other birds':10,'Goldfish':.2}
fci={}
for f in glob.glob(S+'/grp_*')+[S+'/f_Default.aspx.html']:
    for a,n in re.findall(r'/nomenclature/([A-Z][^"/]*?)-(\d+)\.html',open(f,encoding='utf8',errors='ignore').read()): fci[int(n)]=a.replace('-',' ').title()
WILD='Meerkat,Bobcat,Asian Leopard Cat,Domestic Leopard Cat,Caracal,Fishing Cat,Genetta,Geoffroy\'s Cat,Jungle Cat,Rusty Spotted Cat,Serval,Scottish Wildcat,Experimental,Domestic Longhair,Domestic Shorthair,Munchkin (Munchk,Niebelung,Khaomanee'.split(',')
GROUP='African Wild Dog,Guard Dog,Cur,German Guard Dog,Asian Leopard Cat,Bobcat,Cattle Dog,Shepherd Dog,Hunting Dog,Gundog,Mountain Dog,Water Dog,Scenthound,Sighthound,Pointing Dog,Retriever,Setter,Spaniel,Water Spaniel,Bull Terrier Group,Hound,Terrier,Elkhound,Schnauzer,Eskimo Dog,Sled Dog,Livestock Guardian Dog,Sheepdog,Tabby,Bobtail,Coonhound,Mastiff,Bulldog Group,Pinscher,Spitz,Foxhound,Griffon'.split(',')
extinct={norm(x,True) for x in cells('List_of_extinct_dog_breeds')[1][1:]}|{norm(re.sub(r'\(extinct\)','',x)) for x in cells('List_of_cat_breeds')[1] if 'extinct' in x.lower()}
rows=[];drop=C.defaultdict(list);seen={};hasfci=set()
st=lambda k:next((x.split()[1][-3:] for x in T[k]['property_value'] if x.startswith('breed_recog')),'')
order=lambda k:({'002':0,'003':1}.get(st(k),2),k in geo,nm(k))
for k in sorted(uniq,key=order):
    kd=KIND.get(suf(k))
    if not kd: continue
    raw=repr(dict(T[k])); n=re.sub(r'\s*\([^()]*(?:\([^()]*\))?[^()]*\)$','',nm(k)); N=norm(nm(k)); s=st(k); fn=[int(x) for x in re.findall(r'fci\.be/[^"]*?-(\d+)\.html',raw) if int(x) in fci]
    if re.search(r'\bextinct\b',nm(k),re.I) or (kd in('Dog','Cat') and s not in('002','003') and not fn and N in extinct): drop[kd+': extinct'].append(n); continue
    if kd=='Cat' and n.replace('’',"'").strip('"') in WILD: drop['Cat: wild animals, not breeds, repeats'].append(n); continue
    if kd in('Dog','Cat'):
        if s not in('002','003') and not fn and any('ixed' in nm(p) or 'Random-Bred' in nm(p) for p in A[k]) or re.search(r'mixed|cross.?bred|cross breed|purebred cross|not listed|unknown|random',nm(k),re.I): drop[kd+': crosses and unlisted'].append(n); continue
        if s not in('002','003') and not fn and (n in GROUP): drop[kd+': group names and wild animals'].append(n); continue
        if (kd,N) in seen: drop[kd+': same name twice'].append(n); hasfci|=set(fn); continue
        seen[kd,N]=1
    new=set(fn)-hasfci; hasfci|=set(fn); rows.append([kd,n,'FCI' if new else 'registry' if s in('002','003') else 'UN list' if 'fao.org' in raw else 'named'])
for n in sorted(set(fci)-hasfci):
    rows=[r for r in rows if not(r[0]=='Dog' and norm(r[1])==norm(fci[n]))]; rows.append(['Dog',fci[n],'FCI'])
# fancy pigeons carry official European code numbers
li,_=cells('List_of_pigeon_breeds'); ee={}
for x in li:
    m=re.search(r'\(?=?\s*([A-Z]{1,4}(?:\([A-Z]\))?/\d{2,4})',x)
    if m: ee.setdefault(m[1],re.split(r'\s*[(\[]',x)[0].strip())
have={norm(r[1]) for r in rows if r[0]=='Pigeon'}; add=[v for v in ee.values() if norm(v) not in have]; rows+=[['Pigeon',v,'European code'] for v in add]
cnt=C.Counter(r[0] for r in rows); src=C.Counter((r[0],r[2]) for r in rows); led=[]
for kd,c in cnt.items():
    known=max(c,FAO.get(kd,0)); led.append(dict(kind=kd,named=c,un=FAO.get(kd),berths=known,unnamed=known-c,kg=KG[kd]))
led.sort(key=lambda r:-r['berths'])
out=dict(ledger=led,fci=dict(official=364,listed=len(fci),aboard=len(set(fci))),dogs={k[1]:v for k,v in src.items() if k[0]=='Dog'},cats={k[1]:v for k,v in src.items() if k[0]=='Cat'},pigeon_codes=len(ee),dropped={k:len(v) for k,v in drop.items()},named=len(rows),berths=sum(r['berths'] for r in led))
json.dump(out,open('data/breeds.json','w'),indent=1)
with open('breeds.csv','w',newline='') as f: w=csv.writer(f); w.writerow(['kind','name','confirmed_by']); w.writerows(sorted(rows,key=lambda r:(r[0],r[1].lower())))
if __name__=='__main__':
    print(json.dumps({k:v for k,v in out.items() if k!='ledger'})); [print(r) for r in led]; print({k:v[:9] for k,v in drop.items()}); print([x for x in drop['Dog: group names and wild animals']],len(add))
