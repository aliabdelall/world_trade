"""blender -b out/gulper.blend -P preview.py -- out.png view [samples] : assembled machine under plain light (the reference the web version is judged against)"""
import bpy, sys, os, math, json
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import T, Rx, Ry, Rz, at, polar
A = sys.argv[sys.argv.index('--')+1:]; out, view = A[0], A[1]; sam = int(A[2]) if len(A) > 2 else 24
PJ = json.load(open(HERE+'/parts.json')); PARK = PJ['park']; sc = bpy.context.scene
def inst(name, M, s=1):
    e = bpy.data.objects.new('i', None); e.instance_type = 'COLLECTION'; e.instance_collection = bpy.data.collections[name]; sc.collection.objects.link(e)
    e.matrix_world = M @ Matrix.Scale(s, 4) @ T(0, -PARK[name], 0)
for k in range(12): inst('60_petal', at(-.955, 1.228, 15+30*k) @ Ry(-float(os.environ.get('PHI', 28))))
p = Vector(PJ['arm']['base'])
for s, a in zip(PJ['arm']['scales'], (98, 122, 150, 178, 212)):
    inst('62_joint', T(*p) @ Ry(-a), s); inst('61_link', T(*p) @ Ry(-a), s); p = p+Vector((math.cos(math.radians(a)), 0, math.sin(math.radians(a))))*.5*s
inst('62_joint', T(*p), .7); inst('63_lamp', T(*p) @ T(-.04, 0, 0))
th = PJ['thruster']
for s in (1, -1): M = T(th['side_at'][0], s*th['side_at'][1], 0); inst('64_nozzle', M); inst('65_prop', M)
M = T(*th['rear_at']); inst('64_nozzle', M, th['rear_scale']); inst('65_prop', M, th['rear_scale'])
for s in (1, -1): inst('63_lamp', T(-.86, s*.38, -1.27) @ Ry(-18), .72)
for k in range(9): inst('67_blade', Rx(40*k) @ T(-.915, 0, .205))
for lc in bpy.context.view_layer.layer_collection.children:
    if lc.name in PARK: lc.exclude = False
for c, y in PARK.items():
    for o in bpy.data.collections[c].objects: pass
V = {'hero': ((-4.6, -3.6, .75), (.15, 0, .15), 40), 'face': ((-3.6, -.5, .15), (-1, 0, 0), 55), 'eye': ((-2.0, -.45, .2), (-1, 0, 0), 50), 'side': ((.6, -6.5, .6), (.6, 0, .1), 40), 'rear': ((5.2, -2.8, .9), (1.6, -.3, 0), 45), 'deck': ((-1.3, -2.4, 2.6), (.5, 0, 1.2), 40), 'arm': ((-2.4, -2.8, 2.5), (-1.2, 0, 2.3), 45), 'macro': ((-1.55, -1.1, .55), (-1.0, -.62, .35), 60)}[view]
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); cam.location = V[0]; cam.rotation_euler = (Vector(V[1])-Vector(V[0])).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = V[2]; sc.camera = cam
def area(p, t, e, s, c):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = s; l.color = c; o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = p; o.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler()
area((-3, -3, 6), (0, 0, 0), 650, 3, (1, .97, .92)); area((3, 4, 4), (0, 0, 0), 600, 3, (.6, .8, 1)); area((-5, 1, -1), (-1, 0, 0), 160, 3, (.7, .85, 1)); area((1, -6, 1), (0, 0, 0), 220, 3, (.8, .9, 1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.02, .03, .04, 1)
sc.render.engine = 'CYCLES'; sc.cycles.samples = sam; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4
sc.render.resolution_x, sc.render.resolution_y = 1100, 680; sc.render.filepath = os.path.abspath(out); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.render.render(write_still=True)
