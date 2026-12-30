"""Generate the gallery's shared CAD / Three.js contours. Python 3 + GEOS C >= 3.12.
Units: mm. Inputs are drawn about the origin in screen coordinates.
Run python assets/patterns.py to regenerate src/pattern-data.js.
"""
import ctypes as C
from ctypes.util import find_library
from math import pi, sin, cos, tau, hypot, dist, sqrt
from pathlib import Path
import random, json

lib=C.CDLL(find_library("geos_c"))
P,I,D=C.c_void_p,C.c_int,C.c_double
def bind(name,ret,*inputs):
    f=getattr(lib,name)
    f.restype=ret
    f.argtypes=inputs
    return f

bind("initGEOS",None,P,P)(None,None)
from_wkt=bind("GEOSGeomFromWKT",P,C.c_char_p)
as_json=bind("GEOSGeoJSONWriter_writeGeometry",P,P,P,I)
writer=bind("GEOSGeoJSONWriter_create",P)()
free=bind("GEOSFree",None,P)
destroy=bind("GEOSGeom_destroy",None,P)
buffer=bind("GEOSBufferWithStyle",P,P,D,I,I,I,D)
minus=bind("GEOSDifference",P,P,P)
precision=bind("GEOSGeom_setPrecision",P,P,D,I)
simplify=bind("GEOSTopologyPreserveSimplify",P,P,D)
valid=bind("GEOSisValid",C.c_byte,P)

def wkt(chain):
    return "("+",".join(f"{x:.5f} {y:.5f}" for x,y in chain)+")"
def geom(text):
    g=from_wkt(text.encode())
    if not g: raise ValueError(text[:200])
    return g
def shape(contour):
    return geom("POLYGON ("+wkt(contour+[contour[0]])+")")
def close(chain):
    return chain+[chain[0]]
def scale(chain,s):
    return [(x*s,y*s) for x,y in chain]
def move(chain,dx,dy):
    return [(x+dx,y+dy) for x,y in chain]
def rot(chain,t):
    c,s=cos(t),sin(t)
    return [(c*x-s*y,s*x+c*y) for x,y in chain]
def radial(r,n=48,start=0):
    return [(cos(t)*r,sin(t)*r) for t in (start+tau*i/n for i in range(n))]
def diamond(r):
    return radial(r,4)
def square(r):
    return [(-r,-r),(r,-r),(r,r),(-r,r)]
def flower(n,r,d,s=80,phase=0):
    return [((r+d*cos(n*t+phase))*cos(t),(r+d*cos(n*t+phase))*sin(t)) for t in (tau*i/s for i in range(s))]
def repeat(lines,n=4):
    return [rot(a,j*tau/n) for j in range(n) for a in lines]
def octagon(r,f=.41):
    a=r*f
    return [(-a,-r),(a,-r),(r,-a),(r,a),(a,r),(-a,r),(-r,a),(-r,-a)]
def crack():
    # Bisector clipping gives the fragments of a seeded, uneven ice field.
    rng=random.Random(863)
    points=[(i*187+rng.uniform(-69,69),j*179+rng.uniform(-72,72)) for i in range(-2,3) for j in range(-2,3)]
    out=[]
    for p in points:
        a=square(600)
        for q in points:
            if p==q:continue
            delta=lambda xy:sum((v-u)*(2*x-u-v) for u,v,x in zip(p,q,xy))
            edges=[]
            for u,v in zip(a,a[1:]+a[:1]):
                m,n=delta(u),delta(v)
                if m<=0:edges.append(u)
                if (m<0)!=(n<0):edges.append(tuple(x+(y-x)*m/(m-n) for x,y in zip(u,v)))
            a=edges
        out.append(close(a))
    return out

def as_polys(g):
    text=as_json(writer,g,0)
    data=json.loads(C.string_at(text));free(text)
    typ=data["type"]
    assert typ in ("Polygon","MultiPolygon"),typ
    return data["coordinates"] if typ=="MultiPolygon" else [data["coordinates"]]
def area(p):
    return sum(x*v-y*u for (x,y),(u,v) in zip(p,p[1:]+p[:1]))/2
def tidy(chain):
    return [[round(x+490,2),round(y+490,2)] for x,y in chain]
def cut(outline,lines,width):
    aperture=shape(scale(outline,.818))
    lattice=geom("MULTILINESTRING ("+",".join(wkt(l) for l in lines)+")")
    # Buffering all strokes together removes shared edges and repeated cuts.
    bars=buffer(lattice,width/2,4,2,2,2.5)
    result=minus(aperture,bars)
    clean=simplify(result,.67)
    grid=precision(clean,.01,0)
    assert valid(grid)
    cells=[]
    for polygon in as_polys(grid):
        points=polygon[0][:-1]
        if abs(area(points))<730:continue
        assert len(polygon)==1,"free-floating centre"
        cells.append(points)
    for a in (aperture,lattice,bars,result,clean,grid):destroy(a)
    cells.sort(key=lambda pts:(round(min(p[1] for p in pts),2),min(p[0] for p in pts)))
    loops=[tidy(outline)]+[tidy(p if area(p)<0 else p[::-1]) for p in cells]
    g=geom("POLYGON ("+",".join(wkt(close(a)) for a in loops)+")")
    assert valid(g)
    destroy(g)
    return loops

def designs():
    yield radial(473,80),crack(),23
    arms=[[(0,-91),(0,-411)],[(149,-149),(320,-320)]]
    petals=[close(flower(4,174,40,64,pi)),close(flower(4,78,12,40))]
    yield flower(4,415,57),petals+repeat(arms),24
    square_nest=[close(square(n)) for n in (115,239,327)]
    links=[[(115,0),(237,0)],[(237,149),(328,149)],[(237,-149),(328,-149)],[(0,327),(0,450)]]
    yield octagon(465,.78),square_nest+repeat(links)+[close(diamond(110))],23
    scroll=[]
    # Continuous staggered fret. A shared middle stroke changes direction at alternate bays.
    for i in range(-3,3):
        for j in range(-3,3):
            step=217
            arm=49 if (i+j)%2 else -49
            line=[(0,0),(64,0),(64,arm),(150,arm),(150,0),(step,0)]
            for pair in (line,rot(line,pi/2)):
                scroll.append(move(pair,i*step,j*step))
    yield octagon(465,.58),scroll,21
    grid=[]
    for y in range(-780,781,260):
        grid+=[[(-520,y-520),(520,y+520)],[(-520,y+520),(520,y-520)]]
    ornaments=[close(move(flower(4,62,12,24),x,y)) for x in (-260,0,260) for y in (-260,0,260)]
    yield radial(472,80),grid+ornaments,21
    honey=[]
    for i in range(-3,4):
        for j in range(-3,4):
            honey.append(close(move(radial(112,6),i*168,(j+(i%2)*.5)*sqrt(3)*112)))
    yield radial(474,6),honey,22
    stepped=[close(square(77))]
    for i in range(1,5):
        r=77+88*i
        stair=[(0,r)]
        for j in range(i):
            for k in [(77+88*j,r-88*j),(77+88*j,r-88*(j+1))]:stair.append(k)
        stair.extend([(r,77),(r,0)])
        stepped+=repeat([stair])
    yield octagon(466,.84),stepped,23
    cash=[close(square(82)),close(radial(213,56)),close(radial(293,60))]
    cash+=repeat([[(82,82),(153,153)], [(0,-212),(0,-402)],[(129,262),(178,380)]])
    yield radial(473,84),cash,28
    clouds=[]
    for x,y in [(0,0),(303,0),(-303,0),(-151.5,202),(151.5,202),(-151.5,-202),(151.5,-202),(0,404),(0,-404)]:
        spiral=[]
        for i in range(29):
            t=i*1.65*pi/28
            r=65-i*1.75
            spiral.append((70+r*cos(t),r*sin(t)))
        arch=[(62*cos(t),-67-62*sin(t)) for t in [j*pi/16 for j in range(17)]]
        left=[(-a,b) for a,b in spiral]
        stroke=spiral[::-1]+[(126,-49),(93,-69),(62,-67)]+arch[1:]+[(-93,-69),(-126,-49)]+left
        clouds.extend([move(stroke,x,y),move([(-136,0),(-120,44),(0,106),(120,44),(136,0)],x,y)])
    clouds+= [[(-460,j),(460,j)] for j in (-202,0,202)]
    yield flower(4,438,31,80,pi),clouds,19
    star=[close(octagon(115)),close(octagon(295))]
    star+=repeat([[(115,0),(180,0),(180,73),(235,73),(235,0),(402,0)]],8)
    star+=[close(radial(81,8))]
    star+=repeat([[(81,0),(117,0)]],8)
    yield octagon(463),star,24
    plum=[close(radial(60,32)),close(flower(5,194,44,90,pi/2))]
    plum+=repeat([[(0,-60),(0,-426)],[(90,-122),(228,-296)]],5)
    yield flower(5,406,67,100,pi/2),plum,22
    pair=[close(move(diamond(216),x,0)) for x in (-114,114)]
    pair+=[close(move(diamond(111),x,0)) for x in (-114,114)]
    pair+=[[(0,99),(0,246)],[(0,-99),(0,-246)],[(-330,0),(-410,0)],[(330,0),(410,0)]]
    for k in (-1,1):
        pair.append([(-396,0),(-114,k*292),(0,k*246),(114,k*292),(396,0)])
        for x in (-114,114):pair.append([(x,k*211),(x,k*373)])
    yield [(x,y*.79) for x,y in octagon(466,.55)],pair,21

if __name__=="__main__":
    data=[]
    for i,(outer,strokes,w) in enumerate(designs(),1):
        paths=cut(outer,strokes,w)
        assert all(0<=x<=980 and 0<=y<=980 for poly in paths for x,y in poly)
        print(i,len(paths),"paths",sum(map(len,paths)),"corners")
        data.append(paths)
    out=Path(__file__).resolve().parents[1]/"src/pattern-data.js"
    out.write_text("// Generated by assets/patterns.py. Millimetres.\nexport default [\n"+",\n".join(json.dumps(obj,separators=(",",":")) for obj in data)+"\n];\n",encoding="utf-8")

