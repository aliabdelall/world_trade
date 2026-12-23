"""blender -b --factory-startup -P wreck.py -> out/wreck.blend. The bow of a lost steamer, and rocks. Bow points to +X, keel on z=0."""
import bpy, bmesh, sys, os, math, random
from mathutils import Vector, Matrix, noise
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import *
import kit
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
for c in list(bpy.data.collections): bpy.data.collections.remove(c)
random.seed(3)
def rust(name, a, b_, c, sc=1.):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); tc = N.new('ShaderNodeTexCoord')
    def nz(s, scale=(1, 1, 1), d=9, r=.65):
        mp = N.new('ShaderNodeMapping'); L.new(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = scale
        n = N.new('ShaderNodeTexNoise'); L.new(mp.outputs[0], n.inputs['Vector']); n.inputs['Scale'].default_value = s*sc; n.inputs['Detail'].default_value = d; n.inputs['Roughness'].default_value = r; return n.outputs[0]
    def ramp(v, stops):
        r = N.new('ShaderNodeValToRGB'); L.new(v, r.inputs[0]); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for k, (p, col) in zip(e, stops): k.position = p; k.color = (*col, 1)
        return r.outputs[0]
    def mix(f, x, y, mode='MIX', fac=1):
        n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode
        if f is None: n.inputs[0].default_value = fac
        else: L.new(f, n.inputs[0])
        L.new(x, n.inputs[6]); L.new(y, n.inputs[7]); return n.outputs[2]
    base = ramp(nz(1.6), [(.25, c), (.45, b_), (.62, a), (.8, tuple(min(1, 1.5*q) for q in a))])
    st = ramp(nz(2.4, (3.5, 3.5, .16)), [(.38, (.25, .22, .2)), (.62, (1.25, 1.1, 1))])
    col = mix(None, base, st, 'MULTIPLY')
    pale = ramp(nz(5.5), [(.60, (0, 0, 0)), (.70, (1, 1, 1))]); pc = N.new('ShaderNodeRGB'); pc.outputs[0].default_value = (.20, .21, .16, 1)
    col = mix(pale, col, pc.outputs[0]); L.new(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .82; b.inputs['Metallic'].default_value = .0
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .9; bp.inputs['Distance'].default_value = .035; L.new(nz(7, d=12, r=.7), bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
rust('rust', (.20, .072, .022), (.09, .032, .013), (.03, .016, .011)); rust('rust2', (.13, .06, .028), (.06, .03, .017), (.02, .013, .010), 1.7); rust('rock', (.13, .125, .11), (.075, .072, .065), (.03, .03, .028), .9)
LEN, HT = 15., 6.6
def sheer(u): return HT-1.1*(1-(1-u)**2)                       # deck line falls aft of the stem
def half(u, v):                                                  # u 0 stem .. 1 aft, v 0 keel .. 1 deck
    full = 2.9*(1-math.exp(-3.1*u)); flare = v**(.55+1.5*(1-u)**3); return full*flare*(.88+.12*v)+.03
def P(u, v, s):
    rake = 1.5*(1-u)**5*v**1.2-1.0*(1-u)**8*(1-v)**2; x = -u*LEN+rake; z = sheer(u)*v
    y = s*half(u, v); d = .10*noise.noise(Vector((x*.9, y*.5+7*s, z*.9)))+.05*noise.noise(Vector((x*3, 9*s, z*3)))
    return Vector((x, y+s*d*min(1, u*8), z))
section('w10_shell'); NU, NV = 190, 70
for s in (1, -1):
    bm = bmesh.new(); g = [[bm.verts.new(P(i/NU, j/NV, s)) for j in range(NV+1)] for i in range(NU+1)]
    for i in range(NU):
        for j in range(NV):
            u, v = (i+.5)/NU, (j+.5)/NV; q = Vector((u*15, v*6.6, s*4.3))
            h = noise.fractal(q*.42, 1, 2.1, 4)+.35*noise.noise(q*3.1); lim = .62-.42*max(0, u-.32)/.68-.10*(v > .8)
            if u > .93+.10*noise.noise(q*.8): continue           # broken off aft, ragged
            if h > lim and u > .06: continue                     # plates rusted through
            bm.faces.new((g[i][j], g[i+1][j], g[i+1][j+1], g[i][j+1]))
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    o = from_bm(f'shell{s}', bm, 'rust'); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .035
    # overlapping strakes: raised seams with rivet rows
    for j in (9, 19, 29, 39, 49, 59):
        pts = [P(i/60*.9+.004, j/NV, s) for i in range(61)]; ok = [p for p in pts]
        bm = bmesh.new(); prev = None
        for i, p in enumerate(ok):
            q = Vector((i/60*.9*15, j/NV*6.6, s*4.3)); solid = noise.fractal(q*.42, 1, 2.1, 4)+.35*noise.noise(q*3.1) < .5-.42*max(0, i/60*.9-.32)/.68
            row = [bm.verts.new(p+Vector((0, s*dy, dz))) for dy, dz in ((0, -.05), (.03, -.045), (.03, .045), (0, .05))]
            if prev and solid:
                for a in range(3): bm.faces.new((prev[a], row[a], row[a+1], prev[a+1]))
            prev = row
        from_bm(f'strake{s}{j}', bm, 'rust2')
        bolts(f'riv{s}{j}', [(P(i/150*.88+.01, (j+dj)/NV, s)+Vector((0, s*.028, 0)), (0, s, 0)) for i in range(0, 150, 2) for dj in (-.33, .33)], .017, 'rust2', 'rivet')
hose('stem', [P(0, v, 1)*Vector((1, 0, 1)) if False else Vector((P(0, v/10, 1).x+.05, 0, P(0, v/10, 1).z)) for v in range(0, 11)], .10, 'rust2', 4, 5)
section('w20_bones')
for i in range(1, 25):          # frames, seen through the holes and bare at the break
    u = i/25*.99
    for s in (1, -1):
        top = 1 if u < .8 else random.uniform(.35, .95); hose(f'rib{i}{s}', [P(u, v/8*top, s)*Vector((1, .965, 1)) for v in range(0, 9)], .05, 'rust2', 3, 3)
    if u < .86: cyl(f'beam{i}', P(u, .965, 1)*Vector((1, .97, 1)), P(u, .965, -1)*Vector((1, .97, 1)), .05, 'rust2', 6, 0)
bm = bmesh.new()                # deck planks, many gone
for i in range(70):
    u = .02+i/70*.8
    for k in range(-14, 15):
        y = k*.2
        if abs(y) > half(u, .97)-.1 or noise.noise(Vector((i*.16, k*.21, 2)))+.4*noise.noise(Vector((i*.7, k*.9, 5))) > .16: continue
        bm_box(bm, (.17, .185, .05), Matrix.Translation(Vector((-u*LEN+.3, y, sheer(u)*.985+random.uniform(-.01, .01)))) @ Rx(random.uniform(-2, 2)))
from_bm('planks', bm, 'rust2')
for s in (1, -1):               # bulwark rail, stanchions, bent and broken
    last = None
    for i in range(24):
        u = .005+i/24*.8; p = P(u, 1, s); lean = Vector((random.uniform(-.08, .08), s*random.uniform(-.05, .2), 1.0*random.uniform(.92, 1)))
        if random.random() < .16: last = None; continue
        cyl(f'st{s}{i}', p, p+lean, .022, 'rust2', 7, 0)
        if last:
            for f in (1, .55): cyl(f'rl{s}{i}{f}', last[0]+last[1]*f, p+lean*f, .018, 'rust2', 6, 0)
        last = (p, lean)
for x, y in ((-2.2, .55), (-2.2, -.55), (-3.4, 1.1), (-3.4, -1.1)): lathe(f'bol{x}{y}', [(0, 0), (0, .16), (.1, .14), (.42, .13), (.46, .19), (.52, .19), (.55, 0)], 'rust', 20, T(x, y, 6.15) @ Ry(-90))
lathe('caps', [(0, 0), (0, .45), (.12, .42), (.2, .27), (.65, .24), (.75, .38), (.92, .40), (1.0, .3), (1.02, 0)], 'rust', 28, T(-4.6, 0, 6.0) @ Ry(-90))
hose('mast', [(-8.2, 0, 1), (-8.1, .1, 6), (-7.6, .4, 9.2), (-7.2, .7, 10.4)], .17, 'rust', 6, 6); hose('boom', [(-8.1, .1, 6.8), (-5, 2.2, 6.9), (-2.8, 3.7, 6.2)], .085, 'rust2', 5, 5)
for a, b in (((-7.25, .65, 10.2), (-.2, 0, 6.6)), ((-7.4, .55, 9.8), (-9.5, -2.6, 5.4)), ((-7.4, .55, 9.8), (-9.5, 2.6, 5.4)), ((-7.5, .5, 9.5), (-3.0, 3.55, 6.25))):
    a, b = Vector(a), Vector(b); hose(f'stay{b.x}{b.y}', [a.lerp(b, t)-Vector((0, 0, 1.5*t*(1-t)*(1 if b.x > -3 else .5))) for t in (0, .25, .5, .75, 1)], .018, 'rust2', 6, 3)
def chain(n, pts, r):
    cu = [Vector(p) for p in pts]; out = []; step = r*4.3
    for a, b in zip(cu, cu[1:]):
        k = max(1, int((b-a).length/step)); out += [(a.lerp(b, i/k), (b-a).normalized()) for i in range(k)]
    bm = bmesh.new()
    for i, (p, d) in enumerate(out):
        M = Matrix.Translation(p) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4() @ Rx(90*(i % 2)+8*random.uniform(-1, 1)); vs = []
        for k in range(12):
            t = 2*math.pi*k/12; c = Vector((r*2.7*math.cos(t), r*1.6*math.sin(t), 0)); nn = Vector((math.cos(t), math.sin(t), 0)).normalized()
            vs.append([bm.verts.new(M @ (c+r*(nn*math.cos(q*1.2566)+Vector((0, 0, 1))*math.sin(q*1.2566)))) for q in range(5)])
        for k in range(12):
            for q in range(5): bm.faces.new((vs[k][q], vs[(k+1) % 12][q], vs[(k+1) % 12][(q+1) % 5], vs[k][(q+1) % 5]))
    from_bm(n, bm, 'rust')
hw = P(.075, .74, -1); chain('chain', [hw+Vector((0, .1, 0)), hw+Vector((.1, -.25, -.4)), (.0, -1.15, 2.6), (.3, -1.3, 1.0), (.9, -1.7, .15), (2.2, -2.5, .08), (3.6, -2.4, .1), (4.8, -3.3, .06)], .042)
for s in (1, -1): p = P(.075, .74, s); lathe(f'hawse{s}', [(.05*math.cos(t*.785), .24+.05*math.sin(t*.785)) for t in range(8)], 'rust2', 24, Matrix.Translation(p+Vector((0, s*.03, 0))) @ Rz(90*s-0), closed=True)
p = P(.075, .74, 1)              # the port anchor still hangs
cyl('an_s', p+Vector((0, .15, .1)), p+Vector((.1, .32, -1.7)), .07, 'rust', 10, .01); hose('an_f', [p+Vector((-.75, .45, -1.05)), p+Vector((-.45, .38, -1.65)), p+Vector((.1, .32, -1.85)), p+Vector((.65, .38, -1.6)), p+Vector((.92, .45, -1.0))], .085, 'rust', 6, 5)
bm = bmesh.new()                # rusticles hang from every edge
for n_ in range(420):
    u, v, s = random.uniform(.0, .85)**1.2, random.uniform(.25, 1), random.choice((1, -1)); L_ = random.uniform(.12, .75)**1.4; p = P(u, v, s)+Vector((0, s*.05, 0)); bm_cyl(bm, random.uniform(.015, .04), L_, 5, Matrix.Translation(p) @ aim((random.uniform(-.06, .06), 0, -1)), .003)
from_bm('rusticles', bm, 'rust')
for n_ in range(26):            # torn plates and pipes lying about
    x, y = random.uniform(-17, 4), random.choice((1, -1))*random.uniform(3.2, 7.5); M = T(x, y, random.uniform(-.05, .15)) @ Rz(random.uniform(0, 360)) @ Rx(random.uniform(-25, 25)) @ Ry(random.uniform(-18, 18))
    if n_ % 3: 
        k = random.uniform(.4, 1.3); plate(f'deb{n_}', [(k*random.uniform(.5, 1)*math.cos(rad(t)), k*.8*random.uniform(.5, 1)*math.sin(rad(t))) for t in range(0, 360, 30)], [], .03, 'rust', M, .004)
    else: hose(f'debp{n_}', [M @ Vector((q, .12*math.sin(q*2), 0)) for q in (-1.2, -.4, .4, 1.2)], .05, 'rust2', 4, 4)
for q in range(3):
    section(f'r{q}0_rock'); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
    for v in bm.verts:
        d = v.co.normalized()+Vector((q*9, 0, 0)); c = noise.cell(d*1.6) if False else 0; h = noise.ridged_multi_fractal(d*1.3, 1, 2.1, 5, 1, 2)
        v.co = v.co*(.62+.22*h+.07*noise.noise(d*7)); v.co.z *= .62
    from_bm(f'rock{q}', bm, 'rock')
    for o in kit._col[0].objects: o.data.transform(T(0, 40+6*q, 0))
os.makedirs(HERE+'/out', exist_ok=True)
dg = bpy.context.evaluated_depsgraph_get()
for c in bpy.context.scene.collection.children: print('[report]', c.name, len(c.objects), sum(sum(len(p.vertices)-2 for p in o.evaluated_get(dg).to_mesh().polygons) for o in c.objects))
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/out/wreck.blend')
