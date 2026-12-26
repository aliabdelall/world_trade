# Stage 2: pose fixes, low mesh, atlas bake (base colour + normal), rig attributes, raw GLB export. blender -b --factory-startup -P stage2.py -- name...
import bpy,bmesh,sys,os,math,json,numpy as np,mathutils as M
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from species import SP
import lib; from lib import ss,getv,setv
W='/root/bt/arkfilm/animals/work/'; RES=1024
def tailw(P,c):           # tail weight along base -> tip
    if not c.get('T'): return np.zeros(len(P))
    T,Et=np.array(c['T']),np.array(c['E']); d=Et-T; q=P[:,[0,2]]-T; L_=np.linalg.norm(d); t=(q@d)/(d@d); off=np.abs(q@np.array([-d[1],d[0]]))/L_
    return ss(.02,1,t)*(1-ss(*c.get('tr',(.13*L_+.02,.3*L_+.04)),off))*(np.abs(P[:,1]-c.get('ty',0))<c.get('tyw',max(.05,.12*L_)))*(P[:,0]<T[0]+.05*L_)
def edges(me): E=np.empty(len(me.edges)*2,'i'); me.edges.foreach_get('vertices',E); return E.reshape(-1,2)
def comps(E,sel):         # connected components of a vertex subset
    L=np.where(sel,np.arange(len(sel)),-1); E=E[sel[E[:,0]]&sel[E[:,1]]]
    while len(E):
        N=L.copy(); m=np.minimum(L[E[:,0]],L[E[:,1]]); np.minimum.at(N,E[:,0],m); np.minimum.at(N,E[:,1],m); N=np.where(sel,N[N],-1)
        if (N==L).all(): break
        L=N
    return L
def legs(P,E,c):          # -> list of dict(front, side, L, foot x/y, ground z, mask) ; legs are told apart by connectivity below the belly, by a y split above it
    out=[]; tw=tailw(P,c); F,B=c.get('F'),c['B']; x,y,z=P.T; fr=np.zeros(len(P),bool)
    if F: af=F[0]+(F[1]-F[0])*np.clip(z/F[2],0,1); ab=B[0]+(B[1]-B[0])*np.clip(z/B[2],0,1); fr=np.abs(x-af)<np.abs(x-ab)
    for f in (1,0):
        L=F if f else B
        if not L: continue
        cz=L[3]*c.get('sep',.72); sel=(fr==bool(f))&(z<cz)&(np.abs(x-L[0])<L[4]*c.get('reach',2.0))&(tw<.03); lab=comps(E,sel); k=[]
        for u in np.unique(lab[lab>=0]):
            m=lab==u; q=P[m]
            if q[:,2].min()<cz*.35 and np.ptp(q[:,2])>cz*.45: k.append((int(m.sum()),m,q[:,1].mean(),q[:,0].mean()))
        k.sort(key=lambda t:-t[0]); k=k[:2]
        if len(k)==2: k.sort(key=lambda t:-t[2]); foot=[k[0][1],k[1][1]]
        else: foot=[sel&(y>0),sel&(y<=0)]
        cen=[(P[m][:,0].mean(),P[m][:,1].mean()) for m in foot]; ym=(cen[0][1]+cen[1][1])/2; rest=(fr==bool(f))&(tw<.03)&~foot[0]&~foot[1]
        for i,s in enumerate((1,-1)):
            q=P[foot[i]]; z0=np.percentile(q[:,2],.4); g=q[q[:,2]<z0+.12*L[2]]; oth=cen[1-i]; near=(z>=cz)&(((y-ym*np.clip(1.3-z/L[2],0,1))*s)>=0)|(z<cz)&((x-cen[i][0])**2+(y-cen[i][1])**2<(x-oth[0])**2+(y-oth[1])**2)
            m=foot[i]|(rest&near); out.append(dict(f=f,s=s,L=L,x=float(g[:,0].mean()),y=float(g[:,1].mean()),z=float(z0),m=m,foot=foot[i],n=len(k)))
    return out
def legw(P,l,c):          # analytic weight of one leg, 0..1
    fx,hx,hz,cz,r=l['L']; x,y,z=P.T; t=np.clip(z/hz,0,1); ax=l['x']+(hx-fx+fx-l['x'])*ss(0,1,t); wz=1-ss(cz*.92,hz*1.12,z); d=np.abs(x-ax); lat=1-ss(r*.9,r*1.75,d)
    lo,hi=c.get('yin',(0.,.35*c['_hw'])); yy=ss(lo,hi,np.abs(y)); w=wz*lat*yy; w[l['foot']]=np.maximum(w,1-ss(cz*.7,cz*1.0,z))[l['foot']]
    k=1-ss(cz*.72,cz*1.0,z); w=np.maximum(w,k*(1-ss(r*1.1,r*1.5,d))*(yy>0)) if 'yin' not in c else w
    return w*l['m']*(1-ss(.02,.2,tailw(P,c)))
def pose_legs(P,c,E):     # move feet of each pair towards a common x (amount even), sit all soles on the ground
    Q=P.copy()
    for l in legs(P,E,c):
        L=l['L']; w=legw(P,l,c); x0,z0=l['x'],l['z']; dx=(L[0]-x0)*c.get('even',0); h=L[2]
        th=math.atan2(dx,h*.92); r=np.stack([P[:,0]-x0,P[:,2]-h],1); t=P[:,2]/h; fw=(1-ss(.05,.16,t))
        a=-th*fw*w; yk=-h*.9; X=r[:,0]*np.cos(a)-(r[:,1]-yk)*np.sin(a); Y=r[:,0]*np.sin(a)+(r[:,1]-yk)*np.cos(a)+yk
        Y=Y*(1+w*((1+z0/h)/math.cos(th)-1)); a=th*w; q=w>0; Q[q,0]=(X*np.cos(a)-Y*np.sin(a)+x0)[q]; Q[q,2]=(X*np.sin(a)+Y*np.cos(a)+h)[q]
    return Q
def hinge(P,h):
    px,pz=h['p']; d=np.array(h['d'],float); r=h['r']; t=(P[:,0]-px)*d[0]+(P[:,2]-pz)*d[1]; m=(P[:,2]>h.get('zmin',-9))&(np.abs(P[:,1])<h.get('ymax',9))
    a=math.radians(h['ang'])*ss(0,r,t)*m; x,z=P[:,0]-px,P[:,2]-pz; Q=P.copy(); Q[:,0]=px+x*np.cos(a)-z*np.sin(a); Q[:,2]=pz+x*np.sin(a)+z*np.cos(a); return Q
def fbm(P,s,seed=0,o=4):
    v=np.zeros(len(P)); a=1
    for k in range(o):
        q=P*s*2**k+seed*17.3; i=np.floor(q).astype(int); f=q-i; f=f*f*(3-2*f); r=0
        for c in np.ndindex(2,2,2):
            j=i+np.array(c); h=np.sin(j[:,0]*127.1+j[:,1]*311.7+j[:,2]*74.7+k*9.1)*43758.5453; h-=np.floor(h); r=r+h*np.prod(np.where(np.array(c),f,1-f),1)
        v+=a*(r-.5); a*=.5
    return v
def mix(a,b,t): return a+(np.array(b)-a)*t[:,None]
def paint(P,Nr,kind,c,L):  # procedural coat, linear-ish sRGB values
    x,y,z=P.T; n=fbm(P,9); f=fbm(P*np.array([.35,1,1]),60,3,3); C=np.zeros((len(P),3)); H=P[:,2].max(); up=Nr[:,2]
    if kind=='deer':
        C[:]=(.44,.27,.15); C=mix(C,(.30,.18,.10),ss(1.08,1.25,z+n*.12)*(x<.35)); belly=ss(.12,.62,-up+n*.25)*(z>.6)*(z<1.0)*(x<.35); C=mix(C,(.72,.60,.46),belly*.85)
        C=mix(C,(.36,.24,.15),1-ss(.35,.75,z+n*.1)); C=mix(C,(.07,.055,.05),1-ss(.05,.085,z)); rump=ss(.86,.95,-x)*ss(.9,1.02,z)*(z<1.25); C=mix(C,(.80,.70,.55),rump*.8)
        C=mix(C,(.30,.21,.15),ss(.8,.95,x)*.6); C=mix(C,(.05,.04,.04),ss(1.0,1.03,x)*(z>1.55)); ant=(L==1); C[ant]=np.array((.33,.25,.17))+ (n[ant]*.12)[:,None]; tip=ss(1.85,2.08,z)*ant; C=mix(C,(.68,.6,.48),tip); C[L==2]=(.03,.02,.02); throat=ss(.35,.75,x)*(z>1.0)*(z<1.5)*ss(.1,.6,Nr[:,0]-up*.4); C=mix(C,(.55,.42,.29),throat*.7)
    if kind=='wolf':
        n=n*.5; C[:]=(.45,.40,.34); sad=ss(.58,.76,z+n*.16)*ss(-.3,.6,up); C=mix(C,(.20,.18,.165),sad*.9); C=mix(C,(.68,.63,.55),ss(-.15,.6,-up+n*.3)*(z>.36)*.85); C=mix(C,(.62,.54,.44),(1-ss(.28,.52,z+n*.1))*.85)
        C=mix(C,(.50,.40,.29),ss(.52,.60,x)*ss(.74,.80,z)*.7); C=mix(C,(.76,.72,.65),ss(.62,.70,x)*(1-ss(.69,.735,z))*.9); C=mix(C,(.045,.04,.04),ss(.826,.834,x)*(z>.68)); C=mix(C,(.13,.12,.11),ss(.72,.82,-x)*.8)
        e=((x-.70)**2/.014**2+(np.abs(y)-.045)**2/.02**2+(z-.838)**2/.009**2); C=mix(C,(.10,.07,.04),(e<1)*.9); C=C*(1+f*.7)[:,None]
    if kind=='tiger':
        C[:]=(.66,.38,.16); C=mix(C,(.74,.47,.23),ss(.75,.45,z)*0+(1-ss(.35,.62,z+n*.08))*.6); wh=ss(.0,.6,-up+n*.25)*(z>.28); C=mix(C,(.84,.79,.70),wh); C=mix(C,(.83,.76,.65),(1-ss(.08,.36,z+n*.1))*.35)
        C=mix(C,(.86,.81,.72),ss(.72,.8,x)*(1-ss(.70,.79,z+n*.06)))
        g=fbm(P,4,1,2); g2=fbm(P,14,2,2); u=x*50+4.5*g+1.4*np.sin(np.abs(y)*16+z*9); s=np.sin(u); th=.50+.75*g2+.35*(1-ss(.42,.62,z))+.25*ss(.85,1.0,z+0*x)*0
        th=th+.35*np.exp(-((x-.18)/.16)**2)                                  # shoulders carry few stripes
        leg=1-ss(.32,.46,z); s=s*(1-leg)+np.sin(z*62+3*n+x*8)*leg; th=th+leg*(.18+.35*(x>0)); head=ss(.58,.68,x); s=s*(1-head)+np.sin(z*85+np.abs(y)*50+2*n)*head; th=th+head*.35
        C=mix(C,(.05,.04,.035),ss(th-.12,th+.12,s)*.96); C=mix(C,(.32,.15,.12),ss(1.02,1.03,x)*(z>.75)); C=C*(1+f*.4)[:,None]
    return np.clip(C,0,1)**2.2
def emit_mats(o,c):       # turn every material into an emission of its base colour
    for m in o.data.materials:
        if not m.node_tree: m.use_nodes=True
        nt=m.node_tree; b=next((x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'),None) or nt.nodes.new('ShaderNodeBsdfPrincipled'); out=next(x for x in nt.nodes if x.type=='OUTPUT_MATERIAL'); e=nt.nodes.new('ShaderNodeEmission'); e.name='EM'; i=b.inputs['Base Color']
        src=i.links[0].from_socket if i.links else None
        if src is None: e.inputs[0].default_value=i.default_value
        for bx in c.get('patch',[]):
            (x0,x1),(z0,z1),col=bx; g=nt.nodes.new('ShaderNodeNewGeometry'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'],sp.inputs[0]); f=None
            for ax,a0,a1 in (('X',x0,x1),('Z',z0,z1)):
                for a,s in ((a0,1),(a1,-1)):
                    q=nt.nodes.new('ShaderNodeMath'); q.operation='SUBTRACT'; q.inputs[1].default_value=a+c['_dx' if ax=='X' else '_dz']; nt.links.new(sp.outputs[ax],q.inputs[0]); k=nt.nodes.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.use_clamp=True; k.inputs[1].default_value=s*60; nt.links.new(q.outputs[0],k.inputs[0])
                    if f is None: f=k
                    else: p=nt.nodes.new('ShaderNodeMath'); p.operation='MULTIPLY'; nt.links.new(f.outputs[0],p.inputs[0]); nt.links.new(k.outputs[0],p.inputs[1]); f=p
            mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; nt.links.new(f.outputs[0],mx.inputs['Factor']); nt.links.new(src,mx.inputs[6]); mx.inputs[7].default_value=(*[v**2.2 for v in col],1); src=mx.outputs[2]
        for (ex,ez,er,col) in c.get('eyes',[]):
            g=nt.nodes.new('ShaderNodeNewGeometry'); vm=nt.nodes.new('ShaderNodeVectorMath'); vm.operation='MULTIPLY'; vm.inputs[1].default_value=(1,0,1); nt.links.new(g.outputs['Position'],vm.inputs[0]); vd=nt.nodes.new('ShaderNodeVectorMath'); vd.operation='DISTANCE'; vd.inputs[1].default_value=(ex+c['_dx'],0,ez+c['_dz']); nt.links.new(vm.outputs[0],vd.inputs[0])
            mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=er*.8; mr.inputs[2].default_value=er; mr.inputs[3].default_value=1; mr.inputs[4].default_value=0; nt.links.new(vd.outputs['Value'],mr.inputs[0]); mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; nt.links.new(mr.outputs[0],mx.inputs['Factor'])
            if src: nt.links.new(src,mx.inputs[6])
            else: mx.inputs[6].default_value=i.default_value
            mx.inputs[7].default_value=(*[v**2.2 for v in col],1); src=mx.outputs[2]
        if o.data.color_attributes.get('paint'):
            a=nt.nodes.new('ShaderNodeVertexColor'); a.layer_name='paint'; src=a.outputs[0]
        if src: nt.links.new(src,e.inputs[0])
        m['b']=b.name; nt.links.new(e.outputs[0],out.inputs[0])
def main(name):
    c=SP[name]; bpy.ops.wm.open_mainfile(filepath=W+name+'_1.blend'); S=bpy.context.scene
    for x in list(S.objects):
        if x.name!=name: bpy.data.objects.remove(x,do_unlink=True)
    o=S.objects[name]; me=o.data; bpy.context.view_layer.objects.active=o; o.select_set(True)
    if c.get('predec') and len(me.polygons)>c['predec']:
        d=o.modifiers.new('d','DECIMATE'); d.ratio=c['predec']/len(me.polygons); bpy.ops.object.modifier_apply(modifier='d'); me=o.data
    if 'cutz' in c:
        bm=bmesh.new(); bm.from_mesh(me); r=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,c['cutz']),plane_no=(0,0,1),clear_inner=True); bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary and all(abs(v.co.z-c['cutz'])<1e-4 for v in e.verts)],sides=0); bm.to_mesh(me); bm.free(); lib.keep_big(o,c.get('big',.02))
        P=getv(me); P[:,2]-=c['zero']; setv(me,P)
    for b in c.get('dele',[]):
        lib.delbox(o,[(i,*r) for i,r in enumerate(b)]); lib.keep_big(o,.02); me=o.data
    if 'mirror' in c:     # keep one half, mirror it
        bm=bmesh.new(); bm.from_mesh(me); s=c['mirror']; bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,.0,0),plane_no=(0,-s,0),clear_outer=True); bm.to_mesh(me); bm.free()
        q=o.modifiers.new('m','MIRROR'); q.use_axis=(False,True,False); q.use_clip=True; q.merge_threshold=.004; bpy.ops.object.modifier_apply(modifier='m'); me=o.data
    if 'mirleg' in c:     # replace one raised leg by the mirror image of its standing partner
        k=c['mirleg']; s=k.get('side',1); x0,x1=k['x']; ym=k.get('y',0); P=getv(me); m=(P[:,0]>x0)&(P[:,0]<x1)&(P[:,2]<k['z'])&(P[:,1]*-s>0)
        dup=o.copy(); dup.data=me.copy(); S.collection.objects.link(dup); bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in np.nonzero(m)[0]],context='VERTS'); bm.to_mesh(me); bm.free()
        keep=(P[:,0]>x0)&(P[:,0]<x1)&(P[:,2]<k['z']*1.06)&(P[:,1]*s>0); bm=bmesh.new(); bm.from_mesh(dup.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in np.nonzero(~keep)[0]],context='VERTS'); bm.to_mesh(dup.data); bm.free()
        dup.data.transform(M.Matrix.Diagonal((1,-1,1,1))); dup.data.flip_normals(); dup.select_set(True); bpy.ops.object.join(); me=o.data
    P=getv(me); c['_hw']=float(np.percentile(np.abs(P[:,1]),97)); 
    for h in c.get('hinge',[]): P=hinge(P,h)
    if 'yaw' in c:
        k=c['yaw']; a=math.radians(k['ang'])*ss(k['x'][0],k['x'][1],P[:,0]); x,y=P[:,0]-k['p'][0],P[:,1]-k['p'][1]; P[:,0]=k['p'][0]+x*np.cos(a)-y*np.sin(a); P[:,1]=k['p'][1]+x*np.sin(a)+y*np.cos(a)
    if not c.get('fly'): P=pose_legs(P,c,edges(o.data))
    else: P=flypose(name,P,o,c)
    setv(me,P)
    # final frame: body middle at x=0
    if not c.get('fly'): dx=-(c['F'][0]+c['B'][0])/2 if c.get('F') else -(P[:,0].min()+P[:,0].max())/2; dy=0; dz=-np.percentile(P[:,2],.01)+c.get('dz',0)
    else: dx,dy,dz=-(P[:,0].min()+P[:,0].max())/2,0,-c['wing']['zc']
    P+=[dx,dy,dz]; setv(me,P); c['_dx'],c['_dz']=float(dx),float(dz)
    me.shade_smooth()
    if c.get('paint'):
        Nr=np.empty(len(me.vertices)*3,'f'); me.vertex_normals.foreach_get('vector',Nr); Q=P-[dx,dy,dz]; L=np.zeros(len(P),int); mi=np.empty(len(me.polygons),'i'); me.polygons.foreach_get('material_index',mi); names=[m.name for m in me.materials]
        if c['paint']=='deer':
            lv=np.empty(len(me.loops),'i'); me.loops.foreach_get('vertex_index',lv); lm=np.repeat(mi,[p.loop_total for p in me.polygons]); L[lv[lm==names.index('Skin_ZSphere1_2')]]=1; L[lv[lm==names.index('Sphere_2__1')]]=2
        C=paint(Q,Nr.reshape(-1,3),c['paint'],c,L); a=me.color_attributes.new('paint','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype('f').ravel())
    S['rig']=json.dumps({k:c[k] for k in('_dx','_dz','_hw')}|{'zc':c.get('wing',{}).get('zc')})
    # low mesh
    low=o.copy(); low.data=me.copy(); low.name='low'; S.collection.objects.link(low); o.select_set(False); low.select_set(True); bpy.context.view_layer.objects.active=low
    mode=c['mode']
    if mode=='vox':
        low.data.materials.clear(); fan_fill(low); q=low.modifiers.new('r','REMESH'); q.mode='VOXEL'; q.voxel_size=c['vox']; bpy.ops.object.modifier_apply(modifier='r')
    if mode=='hair':      # hair strands become solid clumps by voxel remesh, body kept
        mi=np.empty(len(low.data.polygons),'i'); low.data.polygons.foreach_get('material_index',mi); hair=low.copy(); hair.data=low.data.copy(); S.collection.objects.link(hair); r=[m.name for m in low.data.materials].index('Root')
        for ob,kill in ((low,mi==r),(hair,mi!=r)):
            bm=bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.faces[i] for i in np.nonzero(kill)[0]],context='FACES'); bm.to_mesh(ob.data); bm.free()
        bpy.ops.object.select_all(action='DESELECT'); hair.select_set(True); bpy.context.view_layer.objects.active=hair; Ph=getv(hair.data); n=np.empty(len(Ph)*3,'f'); hair.data.vertex_normals.foreach_get('vector',n); setv(hair.data,Ph+n.reshape(-1,3)*c['vox']*.45)
        q=hair.modifiers.new('r','REMESH'); q.mode='VOXEL'; q.voxel_size=c['vox']; bpy.ops.object.modifier_apply(modifier='r'); lib.keep_big(hair,.02); q=hair.modifiers.new('s','SMOOTH'); q.factor=.5; q.iterations=5; bpy.ops.object.modifier_apply(modifier='s'); nh=len(hair.data.polygons)*2; q=hair.modifiers.new('d','DECIMATE'); q.ratio=min(1,9000/nh); bpy.ops.object.modifier_apply(modifier='d')
        print('hair tris',len(hair.data.polygons)); q=low.modifiers.new('d','DECIMATE'); bpy.context.view_layer.objects.active=low; nb=sum(p.loop_total-2 for p in low.data.polygons); q.ratio=min(1,(c['tris'][0]-9000)/nb); bpy.ops.object.modifier_apply(modifier='d'); low.select_set(True); bpy.ops.object.join()
    if c.get('feet'): # gull: only the very dense feet get decimated hard
        dec_group(low,c['feet'])
    tri(low); n=len(low.data.polygons)
    if n>c['tris'][0]*1.02: q=low.modifiers.new('d','DECIMATE'); q.ratio=c['tris'][0]/n; bpy.ops.object.modifier_apply(modifier='d')
    low.data.shade_smooth(); lib.keep_big(low,.01) if mode=='vox' else 0; print('##',name,'low tris',len(low.data.polygons),flush=True)
    # atlas uv
    if mode in('vox','hair') or c.get('smart') or not low.data.uv_layers:
        for u in list(low.data.uv_layers): low.data.uv_layers.remove(u)
        low.data.uv_layers.new(name='atlas'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(72),island_margin=.004,area_weight=.6); bpy.ops.object.mode_set(mode='OBJECT')
    else:
        a=low.data.uv_layers.active; at=low.data.uv_layers.new(name='atlas'); low.data.uv_layers.active=at; at.active_render=True
        for u in list(low.data.uv_layers):
            if u.name!='atlas': low.data.uv_layers.remove(u)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.004,rotate=True,shape_method='CONCAVE' if len(low.data.polygons)<9000 else 'CONVEX'); bpy.ops.object.mode_set(mode='OBJECT')
    # bake
    low.data.materials.clear(); mt=bpy.data.materials.new('m'); mt.use_nodes=True; low.data.materials.append(mt); low.data.polygons.foreach_set('material_index',np.zeros(len(low.data.polygons),'i'))
    im={k:bpy.data.images.new(k,RES,RES,alpha=False,float_buffer=False) for k in('base','normal','alpha')}; im['normal'].colorspace_settings.name='Non-Color'; im['alpha'].colorspace_settings.name='Non-Color'; tn=mt.node_tree.nodes.new('ShaderNodeTexImage'); mt.node_tree.nodes.active=tn
    S.render.engine='CYCLES'; S.cycles.samples=4; S.render.threads_mode='FIXED'; S.render.threads=2; S.view_settings.view_transform='Standard'; b=S.render.bake; b.use_selected_to_active=True; b.margin=24; b.margin_type='EXTEND'
    H=float(np.ptp(getv(low.data)[:,0])); b.cage_extrusion=c.get('ext',.006)*H; b.max_ray_distance=c.get('ext',.006)*H*2.5
    if name in('gull','eagle'): b.cage_extrusion=.0006; b.max_ray_distance=.002
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active=low
    if c.get('normal'): tn.image=im['normal']; S.cycles.samples=2; bpy.ops.object.bake(type='NORMAL')
    emit_mats(o,c); tn.image=im['base']; bpy.ops.object.bake(type='EMIT')
    def px(i): a=np.empty(RES*RES*4,'f'); i.pixels.foreach_get(a); return a.reshape(RES,RES,4)
    A=px(im['base'])[...,:3]; g=c.get('grade',{}); 
    if g: l=A@np.array([.3,.59,.11]); A=l[...,None]+(A-l[...,None])*g.get('sat',1); A=np.clip(A*g.get('gain',1)*np.array(g.get('tint',(1,1,1))),0,1)
    al=None
    if c.get('alpha'):
        for m in o.data.materials:
            nt=m.node_tree; bb=nt.nodes[m['b']]; i=bb.inputs['Alpha']; e=nt.nodes['EM']
            for l in list(e.inputs[0].links): nt.links.remove(l)
            if i.links: nt.links.new(i.links[0].from_socket,e.inputs[0])
            else: e.inputs[0].default_value=(1,1,1,1)
        tn.image=im['alpha']; bpy.ops.object.bake(type='EMIT'); al=px(im['alpha'])[...,0]
    import struct
    np.save(W+name+'_base.npy',(np.dstack([A,al if al is not None else np.ones(A.shape[:2])])[::-1]*255+.5).astype('u1'))
    if c.get('normal'): np.save(W+name+'_normal.npy',(px(im['normal'])[::-1,:,:3]*255+.5).astype('u1'))
    bpy.ops.wm.save_as_mainfile(filepath=W+name+'_2.blend',compress=True)
def fan_fill(o):          # watertight for the voxel remesh: every open boundary loop gets a fan to its centroid
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[e for e in bm.edges if e.is_wire],context='EDGES')
    for _ in range(3):
        left={e for e in bm.edges if e.is_boundary}
        if not left: break
        while left:
            st=[left.pop()]; comp=[st[0]]
            while st:
                e=st.pop()
                for v in e.verts:
                    for x in v.link_edges:
                        if x in left: left.discard(x); st.append(x); comp.append(x)
            vs={v for e in comp for v in e.verts}; q=bm.verts.new(sum((v.co for v in vs),M.Vector())/len(vs))
            for e in comp: bm.faces.new((e.verts[0],e.verts[1],q))
    print('open edges left',sum(e.is_boundary for e in bm.edges)); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
def tri(o): bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
def dec_group(o,n):
    names=[m.name for m in o.data.materials]; k=names.index('feet1'); mi=np.empty(len(o.data.polygons),'i'); o.data.polygons.foreach_get('material_index',mi); g=o.vertex_groups.new(name='g'); vs=set()
    for p,i in zip(o.data.polygons,mi):
        if i==k: vs.update(p.vertices)
    g.add(list(vs),1,'REPLACE'); tot=len(mi); nf=int((mi==k).sum()); q=o.modifiers.new('f','DECIMATE'); q.vertex_group='g'; q.ratio=(tot-nf+n)/tot; bpy.ops.object.modifier_apply(modifier='f'); print('feet',nf,'->',len(o.data.polygons)-(tot-nf))
def flypose(name,P,o,c):
    x,y,z=P.T
    if name=='crane':     # upright display pose -> flight: body tipped forward, neck out in front, legs trailing
        a=-math.radians(68); px,pz=.05,.85; X=px+(x-px)*math.cos(a)-(z-pz)*math.sin(a); Z=pz+(x-px)*math.sin(a)+(z-pz)*math.cos(a); Q=np.c_[X,y,Z]
        ok=np.abs(y)<.16; hd=(z>1.33)&(x>.05); n=ss(1.36,1.52,z)*ok; hx,hz=[float(v) for v in (Q[(z>1.44)&(z<1.5)&ok][:,0].mean(),Q[(z>1.44)&(z<1.5)&ok][:,2].mean())]; b=math.radians(66)*n; xx,zz=Q[:,0]-hx,Q[:,2]-hz; Q[:,0]=hx+xx*np.cos(b)-zz*np.sin(b); Q[:,2]=hz+xx*np.sin(b)+zz*np.cos(b)
        c['wing']['zc']=pz; return Q
    if name=='gull':      # flatten raised wings, tuck feet
        Q=P.copy(); r=.05; hz=.33; ay=np.abs(y); b=-math.radians(24)*ss(.04,.14,ay)*(z>.2); yy,zz=ay-r,z-hz; Q[:,1]=np.sign(y)*(r+yy*np.cos(b)-zz*np.sin(b)); Q[:,2]=hz+yy*np.sin(b)+zz*np.cos(b)
        mi=np.empty(len(o.data.polygons),'i'); o.data.polygons.foreach_get('material_index',mi); k=[m.name for m in o.data.materials].index('feet1'); f=np.zeros(len(P),bool); lv=np.empty(len(o.data.loops),'i'); o.data.loops.foreach_get('vertex_index',lv); f[lv[np.repeat(mi==k,[p.loop_total for p in o.data.polygons])]]=1
        a=-math.radians(62); px,pz=-.02,.175; X=px+(x-px)*math.cos(a)-(z-pz)*math.sin(a); Z=pz+(x-px)*math.sin(a)+(z-pz)*math.cos(a); Q[f,0]=X[f]; Q[f,2]=Z[f]
        a=-math.radians(14); xx,zz=Q[:,0],Q[:,2]-hz; Q=np.c_[xx*math.cos(a)-zz*math.sin(a),Q[:,1],hz+xx*math.sin(a)+zz*math.cos(a)]
        c['wing']['zc']=hz; return Q
    c['wing']['zc']=.22; return P
if __name__=='__main__':
    for n in sys.argv[sys.argv.index('--')+1:]: main(n)
