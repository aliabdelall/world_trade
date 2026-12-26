# python3 -I grid.py dir out.png cols cell suffixes id...
import sys,os
from PIL import Image,ImageDraw
d,o,C,s,sf=sys.argv[1:6]; C=int(C); s=int(s); sf=sf.split(','); ids=sys.argv[6:]; n=len(ids)*len(sf); S=Image.new('RGB',(C*s,-(-n//C)*s),'white'); D=ImageDraw.Draw(S)
for i in range(n):
    f=f'{d}/{ids[i//len(sf)]}{sf[i%len(sf)]}.jpg'
    if os.path.exists(f): S.paste(Image.open(f).convert('RGB').resize((s,s)),(i%C*s,i//C*s))
    D.text((i%C*s+3,i//C*s+3),ids[i//len(sf)],fill='red')
S.save(o)
