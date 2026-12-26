# python3 -I info.py prefix... : full metadata
import json,sys,os
A='/root/bt/arkfilm/'; R={}
for f in('dl/animals.json','animals/wide.json'):
    if os.path.exists(A+f):
        for x in json.load(open(A+f)): R[x['uid']]=x
for p in sys.argv[1:]:
    for u,x in R.items():
        if u.startswith(p): print(u,'|',x['name'],'|',x['user'],x['un'],'|',x['lic'],x['faces'],'a',x['anim'],'l',x['likes'],'|',x['desc'].replace('\n',' ')[:300],'|',','.join(x['tags'])[:150]); print()
