"""Blender procedural source. All design dimensions are metres in the runtime Y-up frame."""
import bpy,bmesh,json,random,os
from math import *
from mathutils import Vector as V, Matrix as M, Euler
from mathutils.bvhtree import BVHTree
from pathlib import Path
from functools import lru_cache
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
random.seed(819)
library=[]; batches={}; key='bay'
def part(s):
    global key
    key=s
def place(material,shape,p,rotation=(0,0,0)):
    m=rotation if isinstance(rotation,M) else Euler(rotation).to_matrix()
    batches.setdefault(key+'__'+material,[]).append((shape,tuple(p),tuple(a for row in m for a in row)))
def finish(bm,b=0,segments=1):
    if b:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=b,segments=segments,affect='EDGES',profile=.5,clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.verts.index_update()
    library.append(([tuple(v.co) for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces]))
    bm.free()
    return len(library)-1
@lru_cache(None)
def block(w,h,d,b):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=V((w,h,d)),verts=list(bm.verts))
    return finish(bm,min(b,w*.32,h*.32,d*.32),2 if key in ('frame','dial','optical') else 1)
def box(m,x,y,z,w,h,d,b=.018,r=(0,0,0)):
    place(m,block(w,h,d,b),(x,y,z),r)
@lru_cache(None)
def profile(nodes,n,closed=False):
    bm=bmesh.new(); rings=[]
    for rad,z in nodes:
        rings.append([bm.verts.new((rad*cos(t*tau/n),rad*sin(t*tau/n),z)) for t in range(n)])
    for a,c in zip(rings,rings[1:]+(rings[:1] if closed else [])):
        for i in range(n):bm.faces.new((a[i-1],a[i],c[i],c[i-1]))
    if not closed:
        bm.faces.new(rings[0][::-1]);bm.faces.new(rings[-1])
    return finish(bm)
def drum(m,x,y,z,r,d,axis='z',n=24):
    b=min(.012,r*.18,d*.22)
    rot={'z':(0,0,0),'y':(-pi/2,0,0),'x':(0,pi/2,0)}[axis] if isinstance(axis,str) else axis
    place(m,profile(((r-b,-d/2),(r,-d/2+b),(r,d/2-b),(r-b,d/2)),n),(x,y,z),rot)
def rod(m,a,b,r,n=10):
    p,q=V(a),V(b);d=q-p
    drum(m,*((p+q)/2),r,d.length,d.to_track_quat('Z','Y').to_matrix(),n)
def ring(m,x,y,z,r,t,axis='z',n=36):
    rot={'z':(0,0,0),'y':(-pi/2,0,0),'x':(0,pi/2,0)}[axis] if isinstance(axis,str) else axis
    place(m,profile(tuple((r+t*cos(i*pi/4),t*sin(i*pi/4)) for i in range(8)),n,True),(x,y,z),rot)
def orb(m,x,y,z,r,h=1):
    place(m,profile(tuple((r*cos(i*pi/14),h*r*sin(i*pi/14)) for i in range(-6,7)),24),(x,y,z))
def bolts(x,y,z,r,n=8,size=.019,m='brass'):
    for i in range(n):
        a=i*tau/n
        drum(m,x+r*cos(a),y+r*sin(a),z,size,size*1.25,n=6)
@lru_cache(None)
def wedge(r,R,d,span,b):
    bm=bmesh.new(); v=[]
    for z in (-d/2,d/2):
        for a,s in [(-span,r),(span,r),(span,R),(-span,R)]:
            v.append(bm.verts.new((s*cos(a),s*sin(a),z)))
    for face in [(0,1,2,3),(7,6,5,4)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]:
        bm.faces.new([v[j] for j in face])
    return finish(bm,b)
def arch(x,y,z,r,R,d,m='stone',n=23):
    for i in range(n):
        a=(i+.5)*pi/n
        place(m,wedge(r-(.06 if i==n//2 else 0),R,d,.5*pi/n-.002,.014),(x,y,z+random.uniform(-.012,.012)),(0,0,a))

# A five metre module, looking along -Z. Relieved mortar and recessed windows.
part('bay')
R=random.Random(1858)
def brick():return R.choices(['brick','ember','pale','fired'],[48,18,15,19])[0]
def vous(m,x,y,z,r,Rd,d,num,start=0,length=pi,side=False,edge=.009):
    da=length/num
    for i in range(num):
        a=start+da*(i+.5)
        k=wedge(r,Rd,d,da*.5-.003/r,edge)
        rot=Euler((0,0,a)).to_matrix()
        if side:rot=M.Rotation(pi/2,3,'Y')@rot
        place(m or brick(),k,(x,y,z),rot)
for side in [-1,1]:
    x=side*3.47
    for j in range(26):
        y=.069+j*.138
        for p,q in ([(0,5)] if y<1.03 else [(0,1.22),(3.64,5)]):
            box('mortar',x+side*.079,y,-(p+q)*.5,.17,.14,q-p,.002)
            u=p
            while u<q-.01:
                d=.372 if u>p or j%2 else .186
                if u+d>q-.115:d=q-u
                box(brick(),x+side*R.uniform(-.003,.007),y,-u-d*.5,.24,.126,d-.013,.009)
                u+=d
    # A deep dressed-stone reveal, edge moulding, patterned iron glazing bars.
    for z in [-1.26,-3.6]:
        for j in range(10):
            box('ashlar',x,1.14+j*.267,z,.58,.261,.191,.009)
        box('iron',side*3.554,2.26,z,.111,2.57,.114)
    for y,w,h in [(.87,.48,.19),(1,.78,.102),(1.09,.53,.05),(3.46,.694,.119),(3.58,.75,.153)]:
        box('ashlar',x,y,-2.43,w,h,2.81,.016)
    box('sky' if side==1 else 'frost',side*3.773,2.259,-2.43,.04,2.29,2.36)
    for j in range(9):
        z=-1.31-.28*j
        box('iron',side*3.56,2.27,z,.095,2.45,.046 if j%4 else .082,.009)
    for j in range(7):box('iron',side*3.53,1.125+.38*j,-2.43,.097,.035 if j%3 else .062,2.27,.007)
    for j in range(4):box('iron',side*3.39,3.07+j*.1,-2.43,.28,.031,2.285,.009,(0,0,side*.22))
    for j in range(3):
        box('ledger',side*(3.31-.04*j),.11+j*.171,-2.5,.22,.166,5,.013)
    box('ashlar',side*3.21,.54,-2.5,.27,.078,5,.014)
    # Compound pier, layered capitals and square abaci
    for j in range(22):
        y=.088+j*.157
        for u in [-1,1]:
            box(brick(),side*3.15,y,-4.57+u*.155,.66,.147,.297,.009)
    for y,w,d,h,m in [(.18,.91,.94,.36,'ledger'),(.41,.99,1,.116,'ashlar'),(.54,.87,.87,.153,'ledger'),(.64,.9,.8,.064,'ashlar'),(3.01,.79,.82,.074,'ashlar'),(3.13,.892,.84,.148,'ledger'),(3.25,.985,.88,.105,'ashlar'),(3.337,1.07,1.02,.079,'ashlar')]:
        box(m,side*3.13,y,-4.57,w,h,d,.018)
    # Cast fluted shafts either side of each impost, tied rails
    for z in [-4.8,-4.34]:
        drum('marble',side*2.813,1.835,z,.102,2.32,'y',12)
        for y in [.693,.764,2.907,2.97]:drum('brass',side*2.813,y,z,.122,.046,'y',14)
    for h in [.68,.96]:
        drum('brass' if h>.9 else 'iron',side*2.677,h,-2.5,.025,5)
    for z in [-.66,-2.34,-3.89]:
        drum('iron',side*2.677,.5,z,.041,1.02,'y',10)
        for y in [.09,.67,.97]:drum('brass',side*2.677,y,z,.061,.079,'y',12)
    # Drain, grate and bronze metre ticks
    box('black',side*2.05,-.017,-2.5,.26,.05,5)
    for x1 in [1.902,2.197]:box('iron',side*x1,.006,-2.5,.049,.021,5,.004)
    for j in range(64):box('iron',side*2.05,.008,-(j+.5)*5/64,.26,.019,.039,.004)
    for j in range(50):
        d=.193 if not j%10 else .106 if not j%5 else .048
        box('brass',side*(1.84-d*.5),.011,-(j+.5)/10,d,.009,.023 if not j%10 else .009,.002)
    box('brass',side*1.844,.011,-2.5,.015,.01,5,.002)
# Barrel vault individual courses, voussoirs and transverse archivolts
vous('mortar',0,3.39,-2.5,3.464,3.609,5,38,edge=.002)
for j in range(13):
    place('mortar',wedge(3.61,3.7,5.005,pi/26+.0002,.0001),(0,3.39,-2.5),(0,0,(j+.5)*pi/13))
for j in range(11):vous(None,0,3.39,-(j+.5)*5/11,3.365,3.498,5/11-.012,39,edge=.008)
for r,Rd,d,mat,n in [(2.68,2.754,.78,'ashlar',31),(2.755,3.054,.717,None,45),(3.057,3.143,.796,'ashlar',39),(3.147,3.425,.633,None,51)]:
    vous(mat,0,3.37,-4.57,r,Rd,d,n)
place('ashlar',wedge(2.53,3.39,.896,.059,.022),(0,3.37,-4.57),(0,0,pi/2))
for j in range(7):
    for i in range(10):
        x=(i-4.5)*.688
        box(R.choice(['stone','stone','slate','marble']),x,-.071-R.random()*.004,-(j+.5)*5/7,.677,.143,5/7-.01,.009)
for x in [-.70,.7]:
    box('brass',x,.008,-2.5,.013,.009,5,.002)
for side in [-1,1]:
    # Glass lanthorn, copper stem and heat crown on every impost
    x=side*2.842
    rod('iron',(x,2.69,-4.29),(x,2.69,-3.8),.021)
    rod('brass',(x,2.28,-4.27),(x,2.69,-3.8),.019)
    for y,r,d,m in [(2.31,.105,.045,'brass'),(2.53,.081,.39,'flame'),(2.73,.115,.065,'iron'),(2.78,.075,.054,'brass'),(2.829,.042,.055,'iron')]:
        drum(m,x,y,-3.80,r,d,'y',12)
    for u in range(6):
        a=u*tau/6
        drum('iron',x+.092*cos(a),2.52,-3.80+.092*sin(a),.007,.369,'y',7)
# shutters for the first twelve arches
part('shade')
for side in [-1,1]:
    for k in range(9):
        box('iron',3.44*side,1.2+.241*k,-2.43,.22,.119,2.21,.009,(0,0,.44*side))
# Circular brass rose suspension. Origin at optical needle, dial centred 0.51 metres above.
part('dial')
for r,t,m in [(1.398,.042,'iron'),(1.336,.012,'brass'),(1.407,.01,'brass'),(1.237,.006,'brass')]:
    ring(m,0,.51,0,r,t,n=96)
for i in range(96):
    a=tau*i/96
    box('brass',1.305*cos(a),.51+1.305*sin(a),.004,.127 if i%8==0 else .052,.009,.011,.002,(0,0,a))
    if not i%8:drum('brass',1.397*cos(a),.51+1.397*sin(a),.047,.026,.04,n=8)
for x in [-.61,.61]:
    rod('iron',(x,1.76,0),(x,5.07,0),.018)
    for j in range(3):drum('brass',x,1.815+j*.083,0,.048,.056,'y',12)
# Incised outer rim and inner rotating pointers
for rad in [.49,.948]:
    ring('brass',0,0,-.038,rad,.0027,n=72)
for j in range(6):
    a=j*pi/3
    rod('brass',(.123*cos(a),.123*sin(a),-.043),(.94*cos(a),.94*sin(a),-.043),.003,6)
for y in [.51,-.473]:
    rod('iron',(-.064,y,0),(.064,y,0),.012)
rod('brass',(0,.003,-.021),(0,-.88,-.021),.013)
for z,r,d,m in [(.06,.059,.104,'iron'),(.139,.046,.061,'brass'),(.18,.018,.046,'gold')]:
    drum(m,0,0,z,r,d)
bolts(0,0,.184,.032,8,.005)
# Milled continuous optical blank. Front face starts at radius zero, half angle 15 degrees.
part('optical')
def fan(r,depth,n):
    bm=bmesh.new(); layers=[]
    for z in (-depth/2,depth/2):
        v=[bm.verts.new((0,0,z))]
        for i in range(n+1):
            a=radians(75+30*i/n)
            v.append(bm.verts.new((r*cos(a),r*sin(a),z)))
        for i in range(1,n+1):bm.faces.new([v[0],v[i],v[i+1]])
        layers.append(v)
    a,b=layers
    for i in range(len(a)):
        j=(i+1)%len(a);bm.faces.new([a[i],b[i],b[j],a[j]])
    return finish(bm)
place('glass',fan(1,.036,64),(0,0,0))
part('lip')
vous('gold',0,0,0,.991,1,.048,24,radians(75),radians(30),edge=.0005)
for s in (-1,1):rod('gold',(0,0,.019),(s*sin(pi/12),cos(pi/12),.019),.0038,6)
part('frame')
# Foundry plate with taper, hung from two clevis rods
for z,w,h,d,m in [(0,1.947,1.238,.085,'iron'),(.043,1.90,1.186,.029,'brass'),(.067,1.86,1.14,.027,'black')]:
    box(m,0,0,z,w,h,d,.021)
for s in [-1,1]:
    x=s*.729
    rod('iron',(x,.667,0),(x,4.63,0),.018)
    ring('brass',x,.662,.005,.085,.018)
    for j in range(5):drum('brass',x,.795+j*.051,0,.04,.017,'y',10)
    for u in [-1,1]:
        drum('brass',s*.898,u*.54,.091,.027,.04,n=8)
        box('iron',s*.898,u*.54,.115,.028,.005,.004,.001,(0,0,s*pi/4))
part('sill')
box('brass',0,.014,0,5.48,.029,.66,.009)
for z in [-.282,.282]:box('iron',0,.031,z,5.44,.011,.017,.003)
for side in [-1,1]:
    for i in range(16):drum('iron',side*(1.21+.097*i),.034,0,.013,.012,'y',6)
part('entry')
box('iron',0,0,0,1.72,1.02,.082,.019)
box('brass',0,0,.046,1.669,.972,.03,.013)
for s in [-1,1]:
    drum('iron',s*.636,-.762,0,.033,.986,'y')
    drum('brass',s*.636,-.966,0,.051,.23,'y')
part('end')
box('ledger',0,3.31,-.1,7,6.9,.2)
for r,m in [(1.8,'iron'),(1.59,'brass'),(1.51,'sky')]:drum(m,0,3.8,.25-r*.11,r,.1,n=64)
for i in range(16):
    a=i*tau/16
    rod('iron',(0,3.8,.18),(1.55*cos(a),3.8+1.55*sin(a),.18),.021)
for r in [.32,.78,1.24]:ring('iron',0,3.8,.18,r,.028,n=56)
# Assemble in Blender and cast eight stratified hemisphere rays per vertex.
def compact(o):
    if isinstance(o,(tuple,list)):return [compact(x) for x in o]
    if isinstance(o,dict):return {k:compact(v) for k,v in o.items()}
    return round(o,6) if isinstance(o,float) else o
(root/'patterns.json').write_text(json.dumps(compact(dict(profiles=library,parts=batches)),separators=(',',':')))
color=dict(stone='837d72',ledger='524d4a',ashlar='b89d7a',marble='736860',slate='55514c',brick='b75c36',pale='bd764b',fired='8c4228',ember='923625',brass='be8944',gold='f5c575',glass='285b96',black='1c201e',mortar='716351',iron='322d29',sky='fffdea',frost='82949a',flame='f6c078')
materials={}
for name,h in color.items():
    mat=bpy.data.materials.new(name);mat.diffuse_color=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    mat.metallic=float(name in ['brass','iron','gold']);mat.roughness=.34
    materials[name]=mat
objects={};bv={}
for name,items in batches.items():
    P=[];F=[]
    for idx,p,flat in items:
        v,f=library[idx];m=M([flat[:3],flat[3:6],flat[6:]])
        start=len(P)
        for point in v:
            x,y,z=m@V(point)+V(p);P.append((x,-z,y))
        F.extend([a+start for a in t] for t in f)
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(P,[],F);mesh.update()
    mesh.set_sharp_from_angle(angle=radians(27))
    for f in mesh.polygons:f.use_smooth=True
    ob=bpy.data.objects.new(name,mesh);scene.collection.objects.link(ob)
    parent,mat=name.split('__')
    ob.data.materials.append(materials[mat])
    objects[name]=ob
    B,T=bv.setdefault(parent,([],[]));base=len(B);B.extend(P);T.extend([i+base for i in f] for f in F)
    uv=mesh.uv_layers.new(name='engraving');freq=1.93 if parent in ['dial','frame','optical'] else .646
    for f in mesh.polygons:
        j=max(range(3),key=lambda i:abs(f.normal[i]))
        for i in f.loop_indices:
            v=mesh.vertices[mesh.loops[i].vertex_index].co
            uv.data[i].uv=(v[(j+1)%3]*freq,v[(j+2)%3]*freq)
for parent,(P,F) in bv.items():
    tree=BVHTree.FromPolygons(P,F,epsilon=.00001)
    span=1.7 if parent=='bay' else .23
    for name,ob in objects.items():
        if not name.startswith(parent+'__'):continue
        mesh=ob.data
        ao=mesh.color_attributes.new(name='ambient',type='FLOAT_COLOR',domain='POINT')
        mesh.color_attributes.active_color=ao
        ray=[V((cos(i*2.399)*sqrt(1-((i+.5)/8)**2),sin(i*2.399)*sqrt(1-((i+.5)/8)**2),(i+.5)/8)) for i in range(8)]
        for v in mesh.vertices:
            n=v.normal;o=v.co+n*.0015;rot=n.to_track_quat('Z','Y')
            a=1
            for d in ray:
                dist=tree.ray_cast(o,rot@d,span)[3]
                if dist is not None:a-=.101*(1-dist/span)
            ao.data[v.index].color=(a,a,a,1)
    print(parent,len(P),flush=True)
# Preserve pivots as authored, arrange a second, non-exported inspection collection after export.
bpy.ops.export_scene.gltf(filepath=str(root/'raw.glb'),export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',export_animations=False,export_cameras=False,export_lights=False)
# Linked bays in the editable .blend. The runtime uses the same transforms.
rows=json.loads((root/'../../..'/'labs/lie-factor/nightingale-1858.json').read_text())
for name,ob in objects.items():
    k=name.split('__')[0]
    for i,row in enumerate(rows):
        if k=='shade' and i>=12:continue
        if k in ('entry','sill','end') and i:continue
        copies=3 if k in ('optical','lip') else 1
        for j in range(copies):
            a=ob if not i and not j else ob.copy()
            if a!=ob:scene.collection.objects.link(a)
            p={'frame':(1.65,4.04,2.14),'sill':(0,60,0),'entry':(-2,1.26,1.14),'end':(0,120.03,0),'dial':(-1.49,4,1.677)}.get(k,(0,0,0))
            if copies==3:
                rate=row[['Disease.rate','Wounds.rate','Other.rate'][j]]
                a.scale=(.057*sqrt(rate),1,.057*sqrt(rate))
                a.rotation_euler.y=radians([-8,25,-41][j])
                p=(-1.49,3.93,1.677)
            a.location=(p[0],p[1]+i*5,p[2])
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Corridor.blend'),compress=True)
