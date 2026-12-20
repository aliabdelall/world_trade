"""Measure the MHR body properly: segment vertices by dominant skin weight, then take
anthropometric measurements per segment. MHR space: cm, y-up, facing +z, A-pose."""
import numpy as np, json
A="/root/Humanoit/PrivateAssets/Models/Momentum/assets/"
m=np.load(A+"lod3.npz"); r=np.load(A+"rig.npz")
BASE=m["base_shape"].astype(np.float64); SV=m["shape_vectors"].astype(np.float64)
SI=m["skin_indices"]; SW=m["skin_weights"].astype(np.float64)
NAMES=[str(n) for n in r["joint_names"]]
IBP=r["inverse_bind_pose"]
def qrot(q,v):
    x,y,z,w=q; u=np.array([x,y,z]); return v+2*np.cross(u,np.cross(u,v)+w*v)
J=np.array([-qrot(np.r_[-b[3:6],b[6]],b[:3])/b[7] for b in IBP])
NI={n:i for i,n in enumerate(NAMES)}

# dominant joint per vertex, with twist/finger joints folded onto their parent limb
def fold(n):
    n=n.replace("_twist0_proc","").replace("_twist1_proc","").replace("_twist2_proc","")
    n=n.replace("_twist3_proc","").replace("_twist4_proc","").replace("_twist","")
    for f in ("pinky","ring","middle","index","thumb"):
        if f in n: return n[:2]+"wrist"
    if n in ("c_jaw","c_teeth","c_jaw_null","c_head_null","c_tongue0","c_tongue1","c_tongue2",
             "c_tongue3","c_tongue4","r_eye","l_eye","r_eye_null","l_eye_null"): return "c_head"
    if n in ("l_talocrural","l_subtalar","l_transversetarsal","l_ball"): return "l_foot"
    if n in ("r_talocrural","r_subtalar","r_transversetarsal","r_ball"): return "r_foot"
    if n.endswith("_null"): n=n[:-5]
    return n
FOLDED=np.array([fold(n) for n in NAMES])
dom=FOLDED[SI[np.arange(len(SI)),SW.argmax(1)]]
SEG={s:np.where(dom==s)[0] for s in np.unique(dom)}

TORSO=np.concatenate([SEG[s] for s in ("root","c_spine0","c_spine1","c_spine2","c_spine3") if s in SEG])
SHO  =np.concatenate([SEG[s] for s in ("l_clavicle","r_clavicle") if s in SEG])
HEAD =np.concatenate([SEG[s] for s in ("c_head",) if s in SEG])
UPARM=SEG.get("l_uparm",np.array([],int)); UPLEG=SEG.get("l_upleg",np.array([],int))
# bideltoid breadth: deltoid-to-deltoid, the standard shoulder measure (~48 cm for men).
# shoulder_br below measures only the clavicle band and is blind to the deltoids.
BIDELT=np.concatenate([SEG[s] for s in ("l_clavicle","r_clavicle","l_uparm","r_uparm","c_spine3") if s in SEG])

def ext(V,idx,ax,y0,y1):
    s=V[idx]; s=s[(s[:,1]>=y0)&(s[:,1]<=y1)]
    return np.nan if len(s)<6 else s[:,ax].max()-s[:,ax].min()
def hull2d(P):
    """Andrew monotone chain; returns hull perimeter. Stable with as few as 5 points."""
    P=sorted(map(tuple,P))
    if len(P)<3: return 0.0
    def half(pts):
        h=[]
        for p in pts:
            while len(h)>=2 and (h[-1][0]-h[-2][0])*(p[1]-h[-2][1])-(h[-1][1]-h[-2][1])*(p[0]-h[-2][0])<=0: h.pop()
            h.append(p)
        return h
    H=half(P)[:-1]+half(P[::-1])[:-1]
    import math
    return sum(math.dist(H[i],H[(i+1)%len(H)]) for i in range(len(H)))

def girth(V,idx,a,b,frac=0.5,hw=2.5):
    """perimeter of a limb cross-section cut PERPENDICULAR to the bone axis a->b"""
    s=V[idx]
    if len(s)<8: return np.nan
    u=b-a; L=np.linalg.norm(u); u=u/L
    t=(s-a)@u
    sel=s[np.abs(t-frac*L)<hw]
    if len(sel)<5: return np.nan
    ref=np.array([0,0,1.0]) if abs(u[2])<0.9 else np.array([1.0,0,0])
    e1=np.cross(u,ref); e1/=np.linalg.norm(e1); e2=np.cross(u,e1)
    q=np.stack([(sel-a)@e1,(sel-a)@e2],1)
    return hull2d(q)

ysp3=J[NI["c_spine3"],1]; ysp1=J[NI["c_spine1"],1]; yroot=J[NI["root"],1]
KEYS=["stature","head_h","heads","shoulder_br","chest_br","chest_dp","waist_br","waist_dp",
      "hip_br","uparm_g","thigh_g","forearm_g","calf_g","neck_g","bideltoid","V_ratio"]
def measure(V):
    o={}
    o["stature"]=V[:,1].max()-V[:,1].min()
    o["head_h"]=V[HEAD][:,1].max()-V[HEAD][:,1].min()
    o["heads"]=o["stature"]/o["head_h"]
    o["shoulder_br"]=ext(V,SHO,0,ysp3-4,ysp3+6)
    o["chest_br"]=ext(V,np.concatenate([TORSO,SHO]),0,ysp3-6,ysp3-1)  # pecs live on the clavicle segment
    o["chest_dp"]=ext(V,TORSO,2,ysp3-6,ysp3-1)
    o["waist_br"]=ext(V,TORSO,0,ysp1-2,ysp1+2)
    o["waist_dp"]=ext(V,TORSO,2,ysp1-2,ysp1+2)
    o["hip_br"]=ext(V,TORSO,0,yroot-2,yroot+3)
    o["uparm_g"]=girth(V,UPARM,J[NI["l_uparm"]],J[NI["l_lowarm"]])
    o["thigh_g"]=girth(V,UPLEG,J[NI["l_upleg"]],J[NI["l_lowleg"]])
    o["forearm_g"]=girth(V,SEG["l_lowarm"],J[NI["l_lowarm"]],J[NI["l_wrist"]],0.35)
    o["calf_g"]=girth(V,SEG["l_lowleg"],J[NI["l_lowleg"]],J[NI["l_foot"]],0.35)
    o["neck_g"]=girth(V,SEG["c_spine3"],J[NI["c_spine3"]],J[NI["c_head"]],0.95,1.2)
    yua=J[NI["l_uparm"],1]
    o["bideltoid"]=ext(V,BIDELT,0,yua-3.5,yua+3.5)
    o["V_ratio"]=o["bideltoid"]/o["waist_br"]
    return o
if __name__=="__main__":
    print("segments:",", ".join(f"{k}:{len(v)}" for k,v in sorted(SEG.items()) if len(v)>60))
    b=measure(BASE)
    print("\nBASE MHR male (cm):")
    for k in KEYS: print(f"  {k:12s} {b[k]:8.2f}")
    D={}
    for i in range(len(SV)):
        mi=measure(BASE+SV[i]); D[i]={k:mi[k]-b[k] for k in KEYS}
    json.dump({"base":b,"delta":{str(i):v for i,v in D.items()}},open("anthro.json","w"))
    def top(k,n=5):
        s=sorted(D.items(),key=lambda t:-abs(t[1][k]))[:n]
        return "  ".join(f"#{i}:{d[k]:+6.2f}" for i,d in s)
    print("\nTop shape-vector drivers (coefficient +1, change in cm):")
    for k in ["stature","shoulder_br","chest_dp","waist_br","uparm_g","thigh_g","forearm_g","calf_g","neck_g","bideltoid","V_ratio"]:
        print(f"  {k:12s} {top(k)}")
