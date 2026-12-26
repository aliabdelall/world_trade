# python3 -I fetch.py prefix... : download GLBs, each to its own folder
import json,sys,os,subprocess,concurrent.futures as cf
A='/root/bt/arkfilm/'; R={x['uid']:x for f in('dl/animals.json','animals/wide.json') for x in json.load(open(A+f))}
def g(p):
    for u,x in R.items():
        if u.startswith(p):
            d=A+'animals/dl/'+p; os.makedirs(d,exist_ok=True); f=d+'/m.glb'
            if not os.path.exists(f): subprocess.run(['curl','-sL','-m','100','-o',f,'https://huggingface.co/datasets/allenai/objaverse/resolve/main/'+x['path']])
            return p,x['name'],os.path.getsize(f)//1024
    return p,'?',0
with cf.ThreadPoolExecutor(6) as e:
    for r in e.map(g,sys.argv[1:]): print(*r)
