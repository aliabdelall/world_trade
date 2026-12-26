# Stage 3: LODs + _RIG/_BODY/_WING attributes, written as npz for pack.mjs. blender -b --factory-startup -P stage3.py -- name...
import bpy,sys,os,math,json,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from species import SP
import lib,stage2 as s2; from lib import ss,getv
W=s2.W; G=9.81
def smooth(w,E,n,it):
    d=np.bincount(E.ravel(),minlength=n).astype(float); d[d==0]=1
    for _ in range(it): a=np.zeros(n); np.add.at(a,E[:,0],w[E[:,1]]); np.add.at(a,E[:,1],w[E[:,0]]); w=.5*w+.5*a/d
    return w
def shift(c,j):
    dx,dz=j['_dx'],j['_dz']; c['_hw']=j['_hw']
    for k in('F','B'):
        if c.get(k): L=list(c[k]); L[0]+=dx; L[1]+=dx; L[2]+=dz; L[3]+=dz; c[k]=L
    for k in('N','H','T','E'):
        if c.get(k): c[k]=[c[k][0]+dx,c[k][1]+dz]
for name in sys.argv[sys.argv.index('--')+1:]:
    bpy.ops.wm.open_mainfile(filepath=W+name+'_2.blend'); S=bpy.context.scene; low=S.objects['low']; c=SP[name]; j=json.loads(S['rig']); shift(c,j); info={}
    for x in list(S.objects):
        if x!=low: bpy.data.objects.remove(x,do_unlink=True)
    bpy.context.view_layer.objects.active=low; low.select_set(True)
    for lod in 'hl':
        if lod=='l':
            n=len(low.data.polygons); r=c['tris'][1]/n
            if r<1: q=low.modifiers.new('d','DECIMATE'); q.ratio=r; bpy.ops.object.modifier_apply(modifier='d'); low.data.shade_smooth()
        me=low.data; P=getv(me); n=len(P); E=np.empty(len(me.edges)*2,'i'); me.edges.foreach_get('vertices',E); E=E.reshape(-1,2); N=np.empty(n*3,'f'); me.vertex_normals.foreach_get('vector',N); N=N.reshape(-1,3)
        it={'h':8,'l':3}[lod]; A={}
        if not c.get('fly'):
            R=np.zeros((n,4)); LG=s2.legs(P,E,c); Rw=np.zeros(n); tw=np.zeros(n)
            if lod=='h': fx={(l['f'],l['s']):l['x'] for l in LG}; info['feet']={f"{l['f']}{l['s']}":(round(l['x'],3),round(l['y'],3),round(l['z'],4),l['n']) for l in LG}
            for l in LG:
                w=s2.legw(P,l,c); w=np.where(l['foot'],w,smooth(w,E,n,it))*l['m']; ph=(.25 if l['f'] else 0)+(0 if l['s']>0 else .5); m=w>.004; R[m]=np.c_[w[m],np.full(m.sum(),ph),np.full(m.sum(),fx[(l['f'],l['s'])]),np.full(m.sum(),l['L'][2])]
            Nn,Hh=np.array(c['N']),np.array(c['H']); d=Hh-Nn; t=((P[:,[0,2]]-Nn)@d)/(d@d); hw=smooth(ss(0,1,t)*(1-R[:,0]),E,n,it)
            if c.get('T'):
                tw=s2.tailw(P,c)
                if name=='alligator': T,Et=np.array(c['T']),np.array(c['E']); tw=ss(0,1,((P[:,[0,2]]-T)@(Et-T))/((Et-T)@(Et-T)))
                tw=smooth(tw,E,n,2)
            A['rig']=R
            A['body']=np.c_[hw,tw]
        else:
            w=c['wing']; sp=np.abs(P[:,1]).max(); a=np.clip((np.abs(P[:,1])-w['r'])/(sp-w['r']),0,1)
            feet=(np.abs(P[:,1])<w['r']*1.6); a=np.where(feet&(np.abs(P[:,1])<w['r']),0,a); A['wing']=a*np.sign(P[:,1])*-1   # +z in glTF is -y here
            info['wing']=[w['r'],0.0,float(sp)]
        lv=np.empty(len(me.loops),'i'); me.loops.foreach_get('vertex_index',lv); uv=np.empty(len(me.loops)*2,'f'); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); key=np.c_[lv,np.round(uv*32768).astype(int)]; u,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=lv[ix]
        gl=lambda a:np.c_[a[:,0],a[:,2],-a[:,1]]
        np.savez(W+f'{name}_{lod}.npz',pos=gl(P)[vi],nor=gl(N)[vi],uv=np.clip(np.c_[uv[ix,0],1-uv[ix,1]],0,1),idx=inv.reshape(-1),**{k:v[vi] for k,v in A.items()})
        for k,a in np.load(W+f'{name}_{lod}.npz').items(): (a.astype('<u4') if k=='idx' else a.astype('<f4')).tofile(W+f'{name}_{lod}.{k}.bin')
        info['tris_'+lod]=len(me.polygons)
        if lod=='h': info['size']=[float(x) for x in np.ptp(P,axis=0)]; info['min']=[float(x) for x in P.min(0)]
    if not c.get('fly'):
        hs=[L[2] for L in(c.get('F'),c['B']) if L]; h=sum(hs)/len(hs); th=c.get('th',.29); St=h*math.tan(th); v=c.get('speed',.36*math.sqrt(G*h)); D=c.get('duty',.64)
        info['rig']=dict(step=St,duty=D,freq=v*D/(2*St),head=c['N'],tail=c.get('T') or [c['B'][0]-.3,c['B'][2]],hip=h,nod=c.get('nod',.045),sway=c.get('sway',.12),shoulder=0); info['speed']=v; info['stride']=2*St/D
    info['rough']=c.get('rough',.88); info['alpha']=bool(c.get('alpha')); info['normal']=bool(c.get('normal')); json.dump(info,open(W+name+'.json','w')); print('##',name,json.dumps(info),flush=True)
