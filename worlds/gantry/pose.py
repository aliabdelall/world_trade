"""Places the parked sections in a pose for Blender stills. python3 pose.py out.json"""
import json, math, sys, os
H = os.path.dirname(os.path.abspath(__file__)); J = json.load(open(H+'/rig.json'))['joints']; PK = json.load(open(H+'/park.json'))
import numpy as np
A = lambda *v: np.array(v, float); n = lambda v: v/np.linalg.norm(v)
def M4(R, p): m = np.eye(4); m[:3, :3] = R; m[:3, 3] = p; return m
def Ry(d): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def Rz(d): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def Rx(d): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def frame(a, b, f): z = n(a-b); x = -n(f-z*f.dot(z)); return M4(np.stack([x, np.cross(z, x), z], 1), a)
def ik(r, t, la, lb, pole):
    d = t-r; D = min(np.linalg.norm(d), la+lb-.004); d = n(d); c = (la*la+D*D-lb*lb)/(2*la*D); p = n(pole-d*pole.dot(d)); return r+la*(d*c+p*math.sqrt(max(0, 1-c*c))), r+d*D
def solve(P):
    L = []; F = np.diag([1., -1, 1, 1])
    def add(k, m, s=1):
        q = M4(np.eye(3), -A(*PK.get(k, (0, 0, 0)))); L.append([k, ((F if s < 0 else np.eye(4)) @ m @ q).tolist()])
    To = M4(Ry(-P['bend']) @ Rx(P.get('roll', 0)), A(*P['waist'])); Pe = M4(Ry(-P['pbend']), A(*P['waist'])); add('10_torso', To); add('11_pelvis', Pe)
    add('20_head', M4(Rz(P['yaw']) @ Ry(-P['look']) @ Rx(P.get('tilt', 0)), (To @ np.append(A(*J['neck']), 1))[:3]))
    at = lambda M, v, s: ((F if s < 0 else np.eye(4)) @ M @ (F if s < 0 else np.eye(4)) @ np.append(A(*v), 1))[:3]     # joint in the side's own mirrored space
    for s, k in ((1, 'R'), (-1, 'L')):
        h = P['hand'+k]; r = at(To, J['shoulder'], s); e, w = ik(r, A(*h['at'])+A(0, 0, J['palm']), J['uarm'], J['farm'], A(*h.get('pole', (.8, -.7, .3)))); f = -n(A(*h.get('pole', (.8, -.7, .3))))
        add('30_uarm', frame(r, e, f), s); add('31_farm', frame(e, w, f), s); add('32_hand', M4(Rz(h.get('yaw', 0)) @ Ry(h.get('pitch', 0)), w), s)
        h = P['foot'+k]; r = at(Pe, J['hip'], s); e, w = ik(r, A(*h['at'])+A(0, 0, J['sole']), J['thigh'], J['shin'], A(*h.get('pole', (-1, -.5, .4)))); f = A(*h.get('pole', (-1, -.5, .4))); add('40_thigh', frame(r, e, f), s); add('41_shin', frame(e, w, f), s); add('42_foot', M4(Rz(h.get('yaw', 0)) @ Ry(h.get('pitch', 0)), w), s)
        for i in range(2):
            h = P['limb'+k][i]; r = at(To, J['mounts'][i], s); t = A(*h['at']); u = n(A(*h.get('up', (0, 0, 1)))); p = A(*h['pole']); e, w = ik(r, t+u*J['claw'], J['limbu'], J['limbl'], p); add('50_limbu', frame(r, e, p), s); add('51_limbl', frame(e, w, p), s); z = u; x = n(A(1, 0, 0)-z*z[0]); add('52_claw', M4(np.stack([x, np.cross(z, x), z], 1), w), s)
    return L
CROUCH = dict(waist=(.12, 0, .74), bend=50, pbend=22, yaw=-6, look=8, tilt=-6,
    handR=dict(at=(-.86, -.52, 0), yaw=14, pole=(.7, -1, .5)), handL=dict(at=(-.62, -.66, .34), yaw=-10, pitch=-62, pole=(.6, -1, .3)),
    footR=dict(at=(-.42, -.40, 0), yaw=14, pole=(-1, -.7, .6)), footL=dict(at=(.46, -.30, .10), pitch=-58, pole=(-1, -.5, -.3)),
    limbR=[dict(at=(-.75, -1.42, 0), pole=(-.1, -.5, 1)), dict(at=(1.05, -1.15, 0), pole=(.5, -.5, 1))], limbL=[dict(at=(-.62, -1.50, 0), pole=(-.1, -.5, 1)), dict(at=(1.15, -1.05, 0), pole=(.5, -.5, 1))])
if __name__ == '__main__': json.dump(solve(CROUCH), open(sys.argv[1], 'w'))
