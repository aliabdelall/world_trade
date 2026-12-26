# python3 -I grid2.py prefix_dir out cols w h suffixes names...
import sys,os
from PIL import Image,ImageDraw
d,o,C,w,h,sf=sys.argv[1:7]; C,w,h=int(C),int(w),int(h); sf=sf.split(','); ids=sys.argv[7:]; F=[(i,s) for i in ids for s in sf]; S=Image.new('RGB',(C*w,-(-len(F)//C)*h),'white'); D=ImageDraw.Draw(S)
for k,(i,s) in enumerate(F):
    f=f'{d}/{i}{s}'; f=f if os.path.exists(f) else f+'.jpg'
    if os.path.exists(f): S.paste(Image.open(f).convert('RGB').resize((w,h)),(k%C*w,k//C*h))
    D.text((k%C*w+4,k//C*h+4),i,fill='blue')
S.save(o)
