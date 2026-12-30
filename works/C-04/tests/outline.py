"""Independent XML and SVG audit. Tessellate each arc with at most 0.003 mm sagitta."""
from pathlib import Path
import math,json,sys
import xml.etree.ElementTree as ET
from svgpathtools import parse_path,Arc,Line
def run(p):
 root=ET.parse(p).getroot()
 W,H=map(float,root.attrib['viewBox'].split()[2:])
 assert root.get('width')==f'{int(W)}mm' and root.get('height')==f'{int(H)}mm'
 cuts,blue,outs,ins={},{},[],[]
 for g in root.findall('{*}g'):
  laser=g.get('stroke')=='#ff0000'
  for e in g:
   k=e.get('id'); curve=parse_path(e.get('d'))
   if laser:
    assert curve.isclosed()
    cuts[k]=curve
    (outs if g.get('id')=='cut-outside' else ins).append(k)
   else:blue[k]=curve
 def flatten(c):
  v=[c[0].start]
  for a in c:
   m=1 if isinstance(a,Line)else max(10,math.ceil(abs(a.delta)*math.pi/180/math.sqrt(.024/a.radius.real)))if isinstance(a,Arc)else 100
   for i in range(1,m+1):
    z=a.point(i/m)
    if abs(z-v[-1])>1e-7:v.append(z)
  if c.isclosed():v[-1]=v[0]
  return v
 def cross(a,b):return a.real*b.imag-a.imag*b.real
 def contains(poly,z):
  return sum(1 for a,b in zip(poly,poly[1:]) if ((a.imag>z.imag)!=(b.imag>z.imag)) and a.real+(z.imag-a.imag)*(b.real-a.real)/(b.imag-a.imag)>z.real)%2
 seg=[];contour={}
 for k,c in cuts.items():
  path=contour[k]=flatten(c)
  for i,(a,b) in enumerate(zip(path,path[1:])):
   assert min(a.real,a.imag,W-a.real,H-a.imag)>0
   seg.append((min(a.real,b.real),max(a.real,b.real),min(a.imag,b.imag),max(a.imag,b.imag),k,i,a,b))
 collisions=[];active=[]
 for line in sorted(seg,key=lambda a:a[0]):
  x,X,y,Y,k,i,a,b=line
  active=[u for u in active if u[1]>=x-1e-6]
  for _,xx,m,M,h,j,c,d in active:
   if m>Y or M<y or (h==k and (abs(i-j)==1 or abs(i-j)==len(contour[k])-2)):continue
   if cross(b-a,c-a)*cross(b-a,d-a)<=0 and cross(d-c,b-c)*cross(d-c,a-c)<=0:collisions.append([k,h])
  active.append(line)
 assert not collisions,collisions[:8]
 for k,c in contour.items():
  assert sum(contains(contour[j],c[0])for j in outs if j!=k)==int(k in ins),k
 for i in ins:
  assert not any(contains(contour[j],contour[i][0])for j in ins if i!=j),(i,[j for j in ins if j!=i and contains(contour[j],contour[i][0])])
 crossing=[]
 for k,c in blue.items():
  for curve in c.continuous_subpaths():
   flat=flatten(curve)
   for a,b in zip(flat,flat[1:]):
    for x,X,y,Y,h,_,u,v in seg:
     if x>max(a.real,b.real)or X<min(a.real,b.real)or y>max(a.imag,b.imag)or Y<min(a.imag,b.imag):continue
     if cross(b-a,u-a)*cross(b-a,v-a)<=0 and cross(v-u,a-u)*cross(v-u,b-u)<=0:crossing.append([k,h])
 assert not crossing,crossing[:6]
 return dict(file=p.name,stockMM=[W,H],cutLoops=len(cuts),outerParts=len(outs),holes=len(ins),intersections=len(collisions),engravingCrossings=len(crossing),checkedSegments=len(seg),flexSlots=sum(k.startswith('flex-')for k in cuts),combWidths=[round(a.radius.real*2,4) for a in cuts['comb'] if isinstance(a,Arc)and not a.sweep][::-1],mortises=[round(c.bbox()[1]-c.bbox()[0],5)for k,c in cuts.items() if k.startswith('mortise')])
if __name__=='__main__':
 files=list(map(Path,sys.argv[1:])) or sorted((Path(__file__).resolve().parents[1]/'cut').glob('*.svg'))
 print(json.dumps([run(p)for p in files],indent=2))
