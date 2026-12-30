"""Reduce the workshop master strokes to manifold relief sections.
Run with CPython, svgpathtools and shapely >= 2.1 before the Blender build.
Coordinates in the SVG are normalized separately for each impression.
"""
from pathlib import Path
import json,math,xml.etree.ElementTree as ET
from svgpathtools import parse_path
import shapely as sh
root=Path(__file__).resolve().parent
tree=ET.parse(root/'tide-relief.svg')
all_shapes={}
for key in ['bronze','current']:
    ink=[]
    for shape in tree.find(".//*[@id='%s']"%key):
        loop=[]
        for seg in parse_path(shape.attrib['d']):
            div=max(3,math.ceil(seg.length()/12))
            for i in range(div):
                p=seg.point(i/div)
                loop.append((p.real, p.imag))
        ink.append(sh.Polygon(loop).buffer(0))
    art=sh.union_all(ink).buffer(2.3,quad_segs=3).buffer(-3.3,quad_segs=3).simplify(.93)
    outer=art.buffer(5.6,quad_segs=2).simplify(.66)
    step=art.buffer(1.15,quad_segs=2).simplify(.4)
    head=art.buffer(-4.75,quad_segs=2).simplify(.47)
    hair=art.buffer(-6.4,quad_segs=2).simplify(.54)
    prof={}
    shift=500
    scale=.000991
    def xyz(x,y,z):
        return (round((x-500)*scale,6),round((shift-y)*scale,6),round(z+(.009 if key=='current' else 0),6))
    def face(name,*vs):
        vv,tt,cache=prof.setdefault(name,([],[],{}));indices=[]
        for v in vs:
            if v not in cache: cache[v]=len(vv);vv.append(v)
            indices.append(cache[v])
        if len(set(indices))==len(vs):tt.append(indices)
    def extrude(r,z0,z1,mat):
        for poly in sh.get_parts(r):
            if poly.is_empty or poly.area<1:continue
            poly=sh.orient_polygons(poly,exterior_cw=True)
            for rr in (poly.exterior,*poly.interiors):
                line=list(rr.coords)
                for a,b in zip(line,line[1:]):
                    face(mat,xyz(*a,z0),xyz(*b,z0),xyz(*b,z1),xyz(*a,z1))
    def layer(ext,inter,z0,z1,name):
        edge=ext if inter is None else ext.difference(inter)
        boundary=ext.boundary
        for tri in sh.get_parts(sh.constrained_delaunay_triangles(edge)):
            coords=list(sh.orient_polygons(tri,exterior_cw=True).exterior.coords)[:3]
            verts=[]
            for a,b in coords:
                z=z0 if inter is None or boundary.distance(sh.Point(a,b))<.0001 else z1
                verts.append(xyz(a,b,z))
            face(name,*verts)
    if key=='current':
        extrude(step,.469,.491,'verdigris')
        layer(step,None,.491,.491,'verdigris')
        all_shapes[key]={name:[verts,faces] for name,(verts,faces,cache) in prof.items()}
        continue
    # Dark inset, bright machined arris and the softer burnished face.
    extrude(outer,.457,.461,'recess')
    layer(outer,step,.461,.462,'recess')
    extrude(step,.461,.478,'bronze')
    layer(step,head,.478,.485,'edgegold')
    layer(head,hair,.485,.4857,'edgegold')
    layer(hair,None,.4857,.4857,'tidegold')
    all_shapes[key]={name:[verts,faces] for name,(verts,faces,cache) in prof.items()}
    print(key,art.area,len(prof['tidegold'][0]))
(root/'tide-relief.json').write_text(json.dumps(all_shapes,separators=(',',':')))
