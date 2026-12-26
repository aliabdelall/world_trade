# Scan Objaverse metadata shards (deleted after reading) for animal words / trusted uploaders. Usage: python3 -I meta_wide.py out.json lo hi
import json,gzip,sys,os,subprocess,re,concurrent.futures as cf
P=json.load(gzip.open('/root/bt/arkfilm/dl/paths.gz')); S=sorted({p.split('/')[1] for p in P.values()}); lo,hi=int(sys.argv[2]),int(sys.argv[3])
W=re.compile(r'\b(elephant|loxodonta|giraffe|horse|equus|cow|bull|cattle|ox|lion|lioness|zebra|rhino|rhinoceros|camel|dromedary|bear|deer|antelope|stag|goat|sheep|ram|tiger|pig|boar|wolf|dog|hippo|hippopotamus|ostrich|stork|crane|crocodile|alligator|tortoise|gull|seagull|eagle|dove|pigeon|heron|moose|elk|bison|buffalo|donkey|llama|alpaca|kangaroo|leopard|cheetah|taxidermy|gazelle|impala|kudu|oryx|ibex|swan|goose|falcon|hawk|vulture|albatross|wildlife)\b',re.I)
U=re.compile(r'darwin|malopol|noe.?3d|auckland|ffish|bluemesh|museum|digitallife|digital life',re.I)
T='/root/bt/arkfilm/animals/work/'
def g(s):
    f=T+f'm_{s}.gz'; subprocess.run(['curl','-sL','-m','90','-o',f,f'https://huggingface.co/datasets/allenai/objaverse/resolve/main/metadata/{s}.json.gz'])
    try: m=json.load(gzip.open(f))
    except Exception: return s,[]
    finally:
        if os.path.exists(f): os.remove(f)
    o=[]
    for u,x in m.items():
        if x['license'] not in('by','cc0') or u not in P: continue
        t=x['name']+' '+' '.join(k['name'] for k in x['tags']); un=x['user']['displayName']+' '+x['user']['username']
        if W.search(t) or (U.search(un) and re.search(r'taxid|mammal|bird|animal|aves',t+(x['description'] or ''),re.I)):
            o.append(dict(uid=u,cat='w',name=x['name'],lic=x['license'],user=x['user']['displayName'],un=x['user']['username'],faces=x['faceCount'],anim=x['animationCount'],likes=x['likeCount'],desc=(x['description'] or '')[:400],tags=[k['name'] for k in x['tags']],thumb=sorted(x['thumbnails']['images'],key=lambda i:abs(i['width']-300))[0]['url'],path=P[u]))
    return s,o
R=[];bad=0
with cf.ThreadPoolExecutor(4) as e:
    for s,o in e.map(g,S[lo:hi]):
        R+=o; bad+=not o
json.dump(R,open(sys.argv[1],'w')); print(len(S),len(R),'empty',bad)
