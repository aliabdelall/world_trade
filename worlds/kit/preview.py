"""blender -b X.blend -P preview.py -- out.png samples W H lens  px,py,pz tx,ty,tz [hide,cols]  [inst: json list of [collection, matrix rows, park]]"""
import bpy, sys, os, json
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--')+1:]; sc = bpy.context.scene; P = Vector(map(float, A[5].split(','))); Q = Vector(map(float, A[6].split(',')))
for c in (A[7].split(',') if len(A) > 7 and A[7] else []): bpy.data.collections[c].hide_render = True
if len(A) > 8:
    for col, m in json.load(open(A[8])): e = bpy.data.objects.new('i', None); e.instance_type = 'COLLECTION'; e.instance_collection = bpy.data.collections[col]; sc.collection.objects.link(e); e.matrix_world = Matrix(m)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); cam.location = P; cam.rotation_euler = (Q-P).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = float(A[4]); sc.camera = cam; D = (P-Q).length
def area(o, e, s, c):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e*D*D; l.size = s*D; l.color = c; b = bpy.data.objects.new('a', l); sc.collection.objects.link(b); b.location = Q+Vector(o)*D; b.rotation_euler = (-Vector(o)).to_track_quat('-Z', 'Y').to_euler()
area((-.6, -.8, 1.1), 28, .6, (1, .97, .92)); area((.8, .8, .7), 22, .6, (.7, .85, 1)); area((-1, .4, -.4), 6, .8, (.8, .9, 1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.09, .1, .12, 1)
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(A[1]); sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4; sc.render.resolution_x, sc.render.resolution_y = int(A[2]), int(A[3]); sc.render.filepath = os.path.abspath(A[0]); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.render.render(write_still=True)
