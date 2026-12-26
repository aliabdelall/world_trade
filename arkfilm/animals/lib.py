import bpy,bmesh,numpy as np,mathutils as M,math
def getv(me): a=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',a); return a.reshape(-1,3).astype('d')
def setv(me,P): me.vertices.foreach_set('co',P.astype('f').ravel()); me.update()
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def weld(o,d):
    b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b,verts=b.verts,dist=d); b.to_mesh(o.data); b.free()
def delbox(o,b):
    P=getv(o.data); m=np.ones(len(P),bool)
    for ax,lo,hi in b: m&=(P[:,ax]>=lo)&(P[:,ax]<=hi)
    bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in np.nonzero(m)[0]],context='VERTS'); bm.to_mesh(o.data); bm.free()
def islands(me):
    n=len(me.vertices); E=np.empty(len(me.edges)*2,'i'); me.edges.foreach_get('vertices',E); E=E.reshape(-1,2); L=np.arange(n)
    while 1:
        N=L.copy(); m=np.minimum(L[E[:,0]],L[E[:,1]]); np.minimum.at(N,E[:,0],m); np.minimum.at(N,E[:,1],m); N=N[N]
        if (N==L).all(): return L
        L=N
def keep_big(o,frac):
    L=islands(o.data); u,c=np.unique(L,return_counts=True); bad=set(u[c<c.max()*frac]); bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if L[v.index] in bad],context='VERTS'); bm.to_mesh(o.data); bm.free()
def keep_tall(o):
    P=getv(o.data); L=islands(o.data); u=np.unique(L); h=[np.ptp(P[L==k][:,2]) for k in u]; k=u[int(np.argmax(h))]; bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if L[v.index]!=k],context='VERTS'); bm.to_mesh(o.data); bm.free()
def stage(res=(700,560),spp=10):
    S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=spp; S.cycles.max_bounces=2; S.cycles.use_denoising=False; S.render.threads_mode='FIXED'; S.render.threads=2
    S.render.resolution_x,S.render.resolution_y=res; S.render.image_settings.file_format='JPEG'; S.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.85,.85,.85,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
    l=bpy.data.objects.new('sun',bpy.data.lights.new('s','SUN')); l.data.energy=2.5; l.rotation_euler=(.7,.3,.4); S.collection.objects.link(l)
    cam=bpy.data.objects.new('cam',bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera=cam; cam.data.type='ORTHO'; cam.data.clip_end=1e4; return S,cam
def views(o,path,grid=False,dirs=(('s',(0,-1,0)),('f',(1,0,0)),('t',(0,0,1)),('q',(.7,-.7,.4)))):
    S,cam=stage(); P=getv(o.data); lo,hi=P.min(0),P.max(0); c=M.Vector((lo+hi)/2); L=float((hi-lo).max())
    if grid:
        st=.1 if L<1.2 else .25 if L<3 else .5; mt=bpy.data.materials.new('g'); mt.use_nodes=True; mt.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(1,0,0,1); mt.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1
        G=[]; r=L*.0012
        def bar(a,b):
            me=bpy.data.meshes.new('b'); bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bm.to_mesh(me); bm.free(); q=bpy.data.objects.new('b',me); q.location=(M.Vector(a)+M.Vector(b))/2; d=M.Vector(b)-M.Vector(a); q.scale=[max(abs(x),r) for x in d]; me.materials.append(mt); S.collection.objects.link(q); G.append(q)
            if abs(sum((abs(a[i]) for i in range(3) if a[i]==b[i]))%(st*4))<1e-6: q.scale=[max(abs(x),r*2.5) for x in d]
        y=float(lo[1])-.02*L
        k=math.floor(lo[0]/st)
        while k*st<=hi[0]+st: bar((k*st,y,0),(k*st,y,hi[2])); k+=1
        k=0
        while k*st<=hi[2]+st: bar((lo[0],y,k*st),(hi[0],y,k*st)); k+=1
        X=float(hi[0])+.02*L; k=math.floor(lo[1]/st)
        while k*st<=hi[1]+st: bar((X,k*st,0),(X,k*st,hi[2])); k+=1
    cam.data.ortho_scale=max(max(hi[0]-lo[0],hi[1]-lo[1])*1.06,(hi[2]-lo[2])*1.06*S.render.resolution_x/S.render.resolution_y)
    for n,d in dirs:
        d=M.Vector(d).normalized(); cam.location=c+d*L*5; cam.rotation_euler=d.to_track_quat('Z','Y').to_euler(); S.render.filepath=f'{path}_{n}.jpg'; bpy.ops.render.render(write_still=True)
