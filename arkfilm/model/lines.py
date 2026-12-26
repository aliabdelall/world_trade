"""Hull lines. Principal dimensions come from ../../ark/data/sim.json (140 x 28 x 19.2 m, 5.5 m draught); the ends are drawn for looks."""
import math
L, B, D, T = 140., 28., 19.2, 5.5
def sheer(x): return 4.2*max(0, x/70)**2.6+5.2*max(0, -x/70)**2.4
def xb(f): return 58+12*min(1.1, max(0, f))**.62          # stem
def xs(f): return -(62+7.5*min(1.1, max(0, f))**.8)       # stern
def half(f):
    b = 14*(1-(1-f/.24)**2.6)**(1/2.6) if f < .24 else 14
    return b-(1.15*((f-.38)/.62)**1.8 if f > .38 else 0)
def plan(s, f):          # s -1..1 stern..bow, share of full half-breadth
    g = min(1, max(0, f))
    if s >= 0:
        u0 = .30+.24*g; u = max(0, (s-u0)/(1-u0)); return max(0, 1-u**(2.0+.5*g))**(.98-.22*g)
    u0 = .42+.28*g; u = max(0, (-s-u0)/(1-u0)); return max(0, 1-u**2.3)**(.9-.32*g)
def S(s, f, out=0.):     # surface point on the +y side
    x = s*(xb(f) if s >= 0 else -xs(f)); return (x, half(f)*plan(s, f)+out, f*D+sheer(x)*max(0, f)**1.6)
def s_of(x, f): return x/(xb(f) if x >= 0 else -xs(f))
def at(x, z):            # half-breadth at x and height z
    f = (z)/D
    for _ in range(12): f = (z-sheer(x)*max(0, f)**1.6)/D
    s = s_of(x, f); return half(f)*plan(max(-1, min(1, s)), f)
