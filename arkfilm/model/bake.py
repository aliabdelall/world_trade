"""blender -b out/<x>.blend -P bake.py -- raw.glb ship|parts [samples]  bakes ambient occlusion into vertex alpha, exports glTF."""
import bpy, sys, numpy as np, time
a = sys.argv[sys.argv.index('--')+1:]; out, kind = a[0], a[1]; spp = int(a[2]) if len(a) > 2 else 24
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.cycles.use_denoising = False
w = bpy.data.worlds.new('w'); s.world = w; w.light_settings.distance = 4. if kind == 'ship' else 2.2
obs = [o for o in s.collection.objects if o.type == 'MESH']; extra = []
grp = {}
for o in obs: grp.setdefault(o.name.split('_')[0] if kind == 'parts' else 'all', []).append(o)
def bake(o):
    me = o.data; c = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c; me.attributes.active_color_name = 'AO'
    for q in bpy.data.objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    n = len(me.vertices); ao = np.empty(n*4, np.float32); me.color_attributes['AO'].data.foreach_get('color', ao); t = np.empty(n*4, np.float32); me.color_attributes['Tint'].data.foreach_get('color', t); t = t.reshape(-1, 4); t[:, 3] = np.clip(ao.reshape(-1, 4)[:, 0], 0, 1); me.color_attributes.remove(me.color_attributes['AO'])
    for old in ('Tint',): me.color_attributes.remove(me.color_attributes[old])
    f = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); f.data.foreach_set('color', t.ravel()); me.color_attributes.active_color = f; me.color_attributes.render_color_index = 0
T = time.time()
for g, L in grp.items():
    for o in obs: o.hide_render = o not in L
    if kind == 'parts' and g != 'quay':
        for o in L:
            if o.name.endswith('_hay'): continue
            for d in (-5, 5): c = bpy.data.objects.new('tmp', o.data); c.location = (d, 0, 0); s.collection.objects.link(c); extra.append(c)
        if g != 'skin': bpy.ops.mesh.primitive_plane_add(size=40, location=(2.5, 0, (5.486 if g == 'hold' else 2.743)-.1)); extra.append(bpy.context.object)
    for o in L: bake(o)
    for c in extra: bpy.data.objects.remove(c)
    extra.clear(); print(g, round(time.time()-T), 's', flush=True)
for o in obs: o.hide_render = False; o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_attributes=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_image_format='NONE', export_materials='EXPORT', export_animations=False)
