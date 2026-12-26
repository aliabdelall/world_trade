# contact sheet: python3 -I sheet.py out.png "regex" [min faces] [max n] [offset] ; reads animals.json + wide.json
import json,sys,os,re,subprocess,concurrent.futures as cf
from PIL import Image,ImageDraw
A='/root/bt/arkfilm/'; out,rx=sys.argv[1:3]; mf=int((sys.argv[3:]+[1500])[0]); n=int((sys.argv[4:]+[60])[0]); off=int((sys.argv[5:]+[0])[0])
R={}
for f in('dl/animals.json','animals/wide.json'):
    if os.path.exists(A+f):
        for x in json.load(open(A+f)): R[x['uid']]=x if x['uid'] not in R else {**x,'cat':R[x['uid']]['cat']}
bad=re.compile(r'cartoon|house|skeletal|weapon|sword|gun\b|tank\b|helmet|mask\b|ring\b|pendant|logo|mug|\btoy|voxel|minecraft|stylized|statue|gta|3dzip|sculpture|skull|skeleton|figurine|chibi|pokemon|balloon|roblox|blocky|origami|low.?poly|dinosaur|jurassic|hedgehog|sonic|hammer|relief|fossil|bust\b|bronze|marble|temple|teddy|plush',re.I); r=re.compile(rx,re.I)
def t(x): return x['name']+' '+' '.join(x['tags'])+' '+x['cat']+' @'+x['user']+' @'+x['un']
import collections
fc=collections.defaultdict(set)
for x in R.values(): fc[x['faces']].add(x['un'])
L=[x for x in R.values() if x['lic'] in('by','cc0') and x['faces']>=mf and r.search(x['name']) and not bad.search(t(x)+' '+x['desc'])]
NOT=re.compile(sys.argv[6],re.I) if len(sys.argv)>6 else None
L=[x for x in L if not(NOT and NOT.search(t(x)))]
L.sort(key=lambda x:-x['likes']); print(len(L)); L=[x for x in L if not(os.path.exists(A+'animals/thumbs/'+x['uid']+'.jpg') and os.path.getsize(A+'animals/thumbs/'+x['uid']+'.jpg')<300)] ; L=L[off:off+n]
def g(x):
    f=A+'animals/thumbs/'+x['uid']+'.jpg'
    if x['uid'] in os.environ.get('SKIP',''): return f
    if not os.path.exists(f): subprocess.run(['curl','-sL','-m','30','-o',f,x['thumb']])
    return f
with cf.ThreadPoolExecutor(8) as e: F=list(e.map(g,L))
C=10; w,h=190,125; H=-(-len(L)//C)
S=Image.new('RGB',(C*w,H*(h+14)),'white'); D=ImageDraw.Draw(S)
for i,(x,f) in enumerate(zip(L,F)):
    X,Y=i%C*w,i//C*(h+14)
    try: S.paste(Image.open(f).convert('RGB').resize((w-2,h)),(X,Y))
    except Exception: pass
    D.text((X+2,Y+h),f"{'DUP ' if len(fc[x['faces']])>1 and x['faces']>5000 else ''}{x['uid'][:5]} {x['faces']//1000}k a{x['anim']} {x['user'][:14]}",fill='black')
S.save(out)
