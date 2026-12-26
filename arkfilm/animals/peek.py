# blender -b --factory-startup -P peek.py -- outdir id... : textured workbench previews (glTF -Z.. views) + structure print
import bpy,sys,os,mathutils as M
A=sys.argv[sys.argv.index('--')+1:]; O=A[0]
for p in A[1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try: bpy.ops.import_scene.gltf(filepath=f'/root/bt/arkfilm/animals/dl/{p}/m.glb')
    except Exception as e: print('FAIL',p,str(e)[:200]); continue
    S=bpy.context.scene; ms=[o for o in S.objects if o.type=='MESH']; arm=[o for o in S.objects if o.type=='ARMATURE']
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); P=[]
    for o in ms:
        e=o.evaluated_get(dg); v=[o.matrix_world@x.co for x in e.data.vertices]; P+=v[::max(1,len(v)//3000)]
        if v: print('  ',p,o.name[:30],len(o.data.polygons),[m.name[:20] if m else None for m in o.data.materials][:4],[(round(min(q[i] for q in v),2),round(max(q[i] for q in v),2)) for i in range(3)],'attrs',[a.name for a in o.data.color_attributes],len(o.data.uv_layers))
    lo=M.Vector([min(q[i] for q in P) for i in range(3)]); hi=M.Vector([max(q[i] for q in P) for i in range(3)]); c=(lo+hi)/2; r=(hi-lo).length/2
    print('##',p,'meshes',len(ms),'arm',[(len(a.data.bones)) for a in arm],'act',[(a.name[:20],tuple(a.frame_range)) for a in bpy.data.actions][:4],'img',[(i.name[:22],i.size[0]) for i in bpy.data.images][:8],flush=True)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=r*1.9; cam.data.clip_end=r*20; cam.data.clip_start=r*.01
    S.render.engine='CYCLES'; S.cycles.samples=12; S.cycles.max_bounces=1; S.cycles.use_denoising=False; S.render.threads_mode='FIXED'; S.render.threads=2; S.render.resolution_x=400; S.render.resolution_y=400; S.render.image_settings.file_format='JPEG'; S.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.8,.8,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
    l=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); l.data.energy=2.5; l.rotation_euler=(.6,.3,.4); S.collection.objects.link(l)
    for n,d in (('f',(0,-1,.05)),('s',(1,0,.05)),('q',(.7,-.7,.35))):
        d=M.Vector(d).normalized(); cam.location=c+d*r*5; cam.rotation_euler=d.to_track_quat('Z','Y').to_euler(); S.render.filepath=f'{O}/{p}_{n}.jpg'; bpy.ops.render.render(write_still=True)
