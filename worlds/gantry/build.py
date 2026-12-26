"""GANTRY, an original hangar climber: a crouching service robot with four long climbing limbs on its back. It carries no weapons; every limb ends in a padded gripper.
Forward -X, up +Z, metres. Every section is built round its own upper joint, hanging down -Z. Right side (-Y) is modelled, the game mirrors it."""
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE+'/../kit')
from kit import *
SC[0] = .6; reset(); base_library(.8); rnd = random.Random(11); random.seed(11); V = Vector
k = dict(under=(.33, .33, .34), under_m=1, under_r=.36, grime=.95, bump=.45)
material('yel', (.66, .285, .010), .36, 0, chip=1.0, streak=.30, **k); material('yel2', (.50, .19, .006), .40, 0, chip=1.05, streak=.3, **k); material('bone', (.56, .52, .44), .42, 0, chip=.92, streak=.34, **{**k, 'under': (.15, .15, .15)})
material('ink', (.020, .022, .025), .38, .25, chip=.55, **k); material('arm', (.070, .076, .084), .40, .75, chip=.5, **k); material('arm2', (.17, .175, .185), .36, .85, chip=.4, **k)
material('gold', (.42, .24, .10), .34, 1, grime=.9); material('copper', (.50, .22, .09), .34, 1, grime=.9); material('blue', (.02, .16, .15), .3, .5, grime=.5); material('red2', (.40, .40, .39), .34, .9, chip=.3, **k)
material('stencil', (.022, .022, .024), .6, 0, grime=.4); material('stencilw', (.62, .60, .55), .6, 0, grime=.5); material('bore', (.02, .02, .022), .5, .6, grime=.5)
for n_, c_ in (('glow1', (.45, 1, .82)), ('glow2', (1, .42, .08)), ('glow3', (1, .12, .05))):
    b_ = bpy.data.materials[n_].node_tree.nodes['Principled BSDF']; b_.inputs['Emission Color'].default_value = (*c_, 1); b_.inputs['Emission Strength'].default_value = 5.
exec(open(HERE+'/../kit/armour.py').read())
ALT = ('yel2', 'arm'); BALT = ('arm', 'yel')
SEGS = dict(waist=[0, 0, 0], neck=[-.095, 0, .600], shoulder=[-.005, -.355, .455], mounts=[[.225, -.150, .470], [.235, -.125, .170]], hip=[.0, -.165, -.165], uarm=.43, farm=.43, thigh=.50, shin=.50, limbu=.92, limbl=1.90, sole=.115, palm=.10, claw=.22)
RAIL = lambda n, S, a, z0, z1, r, mat, h=.0, m=9: hose(n, [S.at(a, z0+(z1-z0)*i/(m-1), h)[0] for i in range(m)], r, mat, 4, 10)
exec(open(HERE+'/body.py').read())
exec(open(HERE+'/limbs.py').read())
PK = {}
for i, c in enumerate(('10_torso', '11_pelvis', '20_head', '30_uarm', '31_farm', '32_hand', '40_thigh', '41_shin', '42_foot', '50_limbu', '51_limbl', '52_claw')): PK[c] = (0, 6.*i-33, 40.); shift(c, PK[c])
for me in bpy.data.meshes:
    if me.users and me.polygons: me.shade_smooth(); me.set_sharp_from_angle(angle=rad(30))
json.dump(PK, open(HERE+'/park.json', 'w')); json.dump({'height': 1.75, 'joints': SEGS}, open(HERE+'/rig.json', 'w'), indent=1); save(HERE+'/out/gantry.blend')
