# Stage 1: import, freeze pose, join, orient to +X (Blender Z up), real scale, feet at 0, cut plinths. Saves work/<name>_1.blend + gridded views.
# blender -b --factory-startup -P stage1.py -- name...
import bpy,sys,re,math,numpy as np,mathutils as M,os,json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from species import SP
import lib
W='/root/bt/arkfilm/animals/work/'
for name in sys.argv[sys.argv.index('--')+1:]:
    c=SP[name]; bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'/root/bt/arkfilm/animals/dl/{c["src"]}/m.glb')
    S=bpy.context.scene
    for a in S.objects:
        if a.type=='ARMATURE' and c.get('rest'): a.data.pose_position='REST'
    if 'frame' in c: S.frame_set(c['frame'])
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    ms=[o for o in S.objects if o.type=='MESH' and not re.search(c.get('drop','^Icosphere')+'|^Icosphere',o.name)]
    if 'keep' in c: ms=[o for o in ms if re.search(c['keep'],o.name)]
    new=[]
    for o in ms:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); me.transform(o.matrix_world)
        if o.matrix_world.determinant()<0: me.flip_normals()
        if me.uv_layers:
            k=min(c.get('uvlayer',0),len(me.uv_layers)-1); me.uv_layers.active_index=k; me.uv_layers[k].name='src'; me.uv_layers[k].active_render=True
        n=bpy.data.objects.new('p',me); new.append(n)
    for o in list(S.objects): bpy.data.objects.remove(o,do_unlink=True)
    for n in new: S.collection.objects.link(n); n.select_set(True)
    bpy.context.view_layer.objects.active=new[0]
    if len(new)>1: bpy.ops.object.join()
    o=bpy.context.object; o.name=name; me=o.data
    R=M.Matrix.Rotation(math.radians(c['rot']),4,'Z')
    if 'tilt' in c: R=M.Matrix.Rotation(math.radians(c['tilt']),4,'Y')@R
    if 'rolld' in c: R=M.Matrix.Rotation(math.radians(c['rolld']),4,'X')@R
    me.transform(R); P=lib.getv(me); lib.weld(o,c.get('weld0',3e-6)*float((P.max(0)-P.min(0)).max()))
    if c.get('main'): lib.keep_tall(o)
    if c.get('biggest'): lib.keep_big(o,c['biggest'])
    P=lib.getv(me); n=P.max(0)-P.min(0)
    s=c['size']/n[{'L':0,'W':1,'H':2}[c.get('by','H')]] if 'scale' not in c else c['scale']
    P=(P-[(P[:,0].min()+P[:,0].max())/2,(P[:,1].min()+P[:,1].max())/2,P[:,2].min()])*s
    lib.setv(me,P)
    if 'cut' in c:   # delete everything below a height / within a box: list of (axis lo hi) boxes
        for b in c['cut']: lib.delbox(o,b)
    P=lib.getv(me); print('##',name,len(me.polygons),'lo',P.min(0).round(3),'hi',P.max(0).round(3),[m.name for m in me.materials],flush=True)
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=W+name+'_1.blend',compress=True)
    lib.views(o,W+name+'_1',grid=True)
