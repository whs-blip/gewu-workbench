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
library=[]; batches={}; key='station'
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
    return finish(bm,min(b,w*.32,h*.32,d*.32),2 if key!='station' else 1)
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
def lamp(x,y,z,s=1):
    # suspended cage, porcelain cap, rolled guard ribs
    for h,r,d,m in [(.48,.09,.12,'steel'),(.365,.21,.13,'brass'),(.26,.275,.052,'steel'),(-.26,.202,.065,'brass'),(-.32,.135,.07,'steel')]:
        drum(m,x,y+h*s,z,r*s,d*s,'y')
    orb('flame',x,y,z,.169*s,1.54)
    for i in range(8):
        a=i*pi/4
        rod('steel',(x+.195*s*cos(a),y-.26*s,z+.195*s*sin(a)),(x+.22*s*cos(a),y+.26*s,z+.22*s*sin(a)),.013*s,6)
    for h in [-.127,.1]:ring('brass',x,y+h*s,z,.21*s,.011*s,'y',20)
def wheel(x,y,z,r):
    ring('red',x,y,z,r,.032)
    ring('brass',x,y,z,r*.79,.013)
    drum('steel',x,y,z,.096,.16)
    drum('brass',x,y,z+.09,.064,.047,n=6)
    for i in range(6):
        a=i*pi/3;rod('red',(x,y,z),(x+r*cos(a),y+r*sin(a),z),.022)
# Lock chambers, reliefs and deep parallel passageways
for x in (-6.1,0,6.1):
    for k,z in enumerate([-12.6,-16.4,-20.2,-24,-27.8]):
        arch(x,2.52,z,2.48,3.13,.92,'stone',25 if not k else 15)
        if not k:
            for R,h,m in [(2.47,.064,'brass'),(2.57,.095,'iron'),(3.07,.084,'steel'),(3.18,.048,'brass')]:
                arch(x,2.52,z+.5,R,R+h,.22,m,31)
            for i in range(19):
                a=(i+.5)*pi/19
                drum('steel',x+2.82*cos(a),2.52+2.82*sin(a),z+.49,.067,.12,n=8)
        if k<4:
            arch(x,2.52,z-1.9,2.67,3.07,3.88,'darkstone',14)
        for sign in [-1,1]:
            X=x+sign*2.52
            box('steel',X,1.07,z,.2,3,.88)
            box('brass',X,1.07,z+.49,.038,3,.095)
    for i in range(11):
        X=(i-5)*.55
        h=2.52+sqrt(max(0,3.115**2-X*X))
        box('stone',x+X,(8+h)/2,-12.95,.544,8-h,1.2)
    for i in range(15):drum('steel',x+(i-7)*.31,1.5,-27.4,.038,4,'y',8)
    # outer gate blade and reinforcing chevrons
    part('gate'+str(round(x/6.1)+1))
    for i in range(12):
        X=(i-5.5)*.4
        box('iron',X,2.92,0,.394,4.12,.18)
        box('steel',X,2.92,.12,.066,4.05,.12)
    for Y in [1,1.32,2.69,4.45,4.88]:
        box('steel',0,Y,.2,4.92,.14,.15)
        box('brass',0,Y+.04,.28,4.89,.024,.014)
        for i in range(12):drum('brass',(i-5.5)*.4,Y,.29,.038,.045,n=6)
    for s in [-1,1]:
        box('steel',s*1.14,1.99,.18,2.56,.14,.14,.016,(0,0,s*.51))
    drum('iron',0,2.05,.296,.694,.16,n=96)
    drum('bronze',0,2.05,.379,.65,.076,n=96)
    drum('sealbed',0,2.05,.424,.532,.073,n=112)
    ring('brass',0,2.05,.448,.526,.021,n=96)
    ring('gold',0,2.05,.461,.491,.005,n=112)
    ring('bronze',0,2.05,.463,.675,.011,n=96)
    ring('brass',0,2.05,.436,.565,.009,n=96)
    for k in range(8):
        ang=(k+.5)*pi/4
        X,Y=.618*cos(ang),2.05+.618*sin(ang)
        drum('iron',X,Y,.466,.043,.052,n=16)
        drum('gold',X,Y,.493,.032,.028,n=6)
        box('bronze',X,Y,.509,.043,.006,.003,.001,(0,0,ang+.43))
    # Champlevé tidal relief. The corresponding number of cabochons is set directly in the frame.
    for relief in json.loads((root/'tide-relief.json').read_text()).values():
        for mat,shape in relief.items():
            library.append(shape)
            place(mat,len(library)-1,(0,2.05,0))
    count=[2,1,3][round(x/6.1)+1]
    for index in range(count):
        ang=(index-(count-1)*.5)*.53
        X,Y=.35*sin(ang),2.05+.35*cos(ang)
        drum('recess',X,Y,.463,.081,.008,n=44)
        drum('bronze',X,Y,.47,.075,.025,n=42)
        ring('gold',X,Y,.488,.064,.01,n=48)
        ring('iron',X,Y,.491,.054,.005,n=44)
        place('jade',profile(((.052,.485),(.053,.495),(.0515,.504),(.047,.511),(.041,.517),(.031,.522),(.018,.525),(.007,.526)),48),(X,Y,0))
    for sign in [-1,1]:
        for j in range(2):
            ang=1.16+j*.119
            px=sign*.407*sin(ang);py=2.05+.407*cos(ang)
            box('gold',px,py,.469,.017,.024 if j==0 else .058,.013,.004,(0,0,sign*(-ang+.13)+pi/2))
    part('station')
for x in [-9.15,-3.05,3.05,9.15]:
    for i in range(7):
        box('stone',x,-.46+i*.46,-12.48,1.03,.451,1.64,.036)
    for y,w in [(0,1.3),(.25,1.2),(2.25,1.22),(2.45,1.37),(2.59,1.29)]:
        box('darkstone',x,y,-12.4,w,.17,1.95,.028)
    for i in range(4):
        box('darkstone',x,1.12,-14.6-i*3.85,.95,3.05,3.81)
    for s in [-1,1]:
        drum('steel',x+s*.37,1.15,-11.63,.083,2.18,'y',12)
        for y in [.45,1.99]:drum('brass',x+s*.37,y,-11.63,.115,.13,'y',12)
    rod('steel',(x,3.2,-11.96),(x,3.2,-11.08),.06)
    rod('steel',(x,3.2,-11.08),(x,2.94,-11.08),.05)
    lamp(x,2.46,-11.08,.93)
    wheel(x,1.26,-11.45,.33)
    drum('steel',x,5.8,-11.98,.125,5,'y',12)
    for j in range(8):drum('brass',x,3.6+j*.6,-11.98,.15,.055,'y',10)
# promenade, recessed drains, overhead galleries and flanking walls
for i in range(19):
    for j in range(7):
        box('stone',(i-9)*1.15+(j%2)*.57,-.145,.56+j*.77,1.14,.29,.76,.018)
for i in range(-45,46):
    box('iron',i*.235,-.012,.245,.17,.035,.185,.004)
for z in [.14,.35]:box('brass',0,-.01,z,21,.04,.025)
for s in [-1,1]:
    for z in [-10.8,-8.5,-6.2,-3.9,-1.6,.7,3]:
        for j in range(8):box('darkstone',s*10.65,.15+j*.9,z,.76,.89,2.29)
        box('steel',s*10,3.6,z,.45,8,.31)
    for j in range(3):
        x=s*(8.78+.44*j)
        drum('steel',x,2.9+j*.58,-4.85,.205,15)
        for i in range(7):drum('brass',x,2.9+j*.58,-11+i*2.16,.244,.093,n=12)
    for z in [-8.6,-4.2,.05,4.4]:
        box('darkstone',s*8.84,3.95,z,.85,8,.98)
        arch(0,2,z,8.49,9.21,.8,'darkstone',23) if s>0 else None
        lamp(s*8,2.5,z)
        rod('steel',(s*8,2.97,z),(s*8,7,z),.053)
    for i in range(9):
        x=s*(1.32+1.09*i)
        drum('steel',x,.5,.177,.048,1,'y',12)
        for y,r in [(.08,.086),(.55,.062),(.98,.072)]:drum('brass',x,y,.177,r,.114,'y',12)
        orb('steel',x,1.053,.177,.074)
    for y in [.47,.94]:
        rod('iron',(s*1.29,y,.177),(s*10.2,y,.177),.04)
    for j in range(11):
        box('darkstone',s*3.19,-.24+j*.51,-2.37,.81,.501,1.02,.03)
    for y in [.02,.15,3.13,3.27,4.32]:
        box('stone',s*3.19,y,-2.37,1,.13,1.2)
    drum('steel',s*2.78,1.9,-1.85,.11,4.7,'y')
    for y in [.43,1.2,2.9,3.45]:
        drum('brass',s*2.78,y,-1.85,.139,.092,'y')
    wheel(s*2.78,1.11,-1.61,.39)
    rod('steel',(s*3,3.26,-1.92),(s*2.27,3.26,-1.92),.041)
    rod('brass',(s*2.27,3.27,-1.92),(s*2.27,2.8,-1.92),.018)
    for j in range(5):ring('steel',s*2.27,3.22-j*.081,-1.92,.055,.011,'x' if j%2 else 'z',12)
    part('cage'); 
    if s==1:lamp(0,0,0,.79)
    part('station')
for y,z in [(6.02,-11.41),(6.39,-11.45),(5.92,-4.45)]:
    drum('steel',0,y,z,.148,20,'x')
    for i in range(-9,10):drum('brass',i,y,z,.185,.088,'x',12)
for i in range(19):
    box('darkstone',(i-9)*1.15,2.86,5.9,1.144,6,.9)
    if i%4==1:
        lamp((i-9)*1.15,2.67,4.95,.9);box('iron',(i-9)*1.15,3.17,5.17,.14,.15,.83)
    if i%4==3:wheel((i-9)*1.15,1.6,5.33,.6)
box('darkstone',0,9,0,22,.55,20)
# Suspension and annunciator
for x in [-2.02,2.02]:
    rod('steel',(x,4.7,-11.8),(x,8.9,-11.8),.035)
    for y in [5.28,5.4,5.52]:drum('brass',x,y,-11.8,.059,.067,'y')
    ring('brass',x,5.11,-11.8,.127,.04)
box('steel',0,4.55,-11.8,5.07,1.122,.29,.066)
for y in [4.02,5.08]:
    box('brass',0,y,-11.63,5.14,.067,.072)
    for i in range(-7,8):drum('iron',i*.34,y,-11.58,.021,.032,n=6)
for s in [-1,1]:
    box('brass',s*2.45,4.55,-11.625,.115,1.05,.077)
    for y in [4.22,4.55,4.88]:drum('steel',s*2.45,y,-11.58,.041,.054,n=6)
# Bourdon gauge and red beacon
part('gauge')
drum('steel',0,0,0,.318,.175,n=56)
ring('brass',0,0,.094,.28,.038,n=48)
bolts(0,0,.128,.292,10,.015,'iron')
drum('brass',0,-.48,0,.057,.49,'y')
box('steel',0,0,-.25,.19,.19,.41)
drum('steel',0,.356,0,.118,.104,'y')
part('siren');orb('ruby',0,.105,0,.092,1.36);box('brass',0,.113,-.07,.136,.18,.07)
part('needle');box('red',.084,0,0,.253,.012,.013,.005);drum('brass',0,0,.012,.023,.018)
# Cast lever pedestal and pawl ratchet
part('pedestal')
for y,w,d,m in [(.07,.49,.53,'iron'),(.15,.42,.44,'brass'),(.54,.37,.41,'steel'),(.945,.435,.45,'iron'),(.99,.389,.411,'brass')]:
    box(m,0,y,0,w,.78 if y==.54 else .064,d)
for i in range(9):
    box('iron',0,.385+i*.046,.214,.28,.028,.034,.009)
for s in [-1,1]:
    box('steel',.132*s,1.054,0,.077,.223,.411)
    drum('brass',.164*s,1.135,0,.126,.087,'x')
    drum('steel',.218*s,1.135,0,.066,.042,'x',6)
    for y in [.29,.86,1.07]:drum('brass',s*.131,y,.223,.021,.03,n=6)
part('lever')
drum('iron',0,0,0,.172,.15,'x')
for i in range(24):
    a=tau*i/24
    box('brass',0,.182*cos(a),.182*sin(a),.148,.034,.024,.004,(a,0,0))
drum('brass',0,.26,0,.029,.47,'y')
for y in [.19,.224,.42,.45]:drum('steel',0,y,0,.045,.025,'y')
orb('ruby',0,.516,0,.078)
ring('brass',0,.51,0,.078,.005,'y')
# Resonator. Origin lies near the wrist, axis points to -Z.
part('body')
drum('iron',0,0,-.24,.096,.54,n=48)
box('steel',0,-.07,-.183,.187,.138,.424,.023)
box('timber',0,-.166,-.075,.119,.237,.136,.031,(-.24,0,0))
for i in range(6):box('brass',0,-.123-i*.022,-.084+i*.005,.122,.006,.139,.003,(-.24,0,0))
for z,r,d,m in [(-.52,.072,.113,'steel'),(-.48,.087,.032,'brass'),(-.29,.104,.034,'brass'),(-.048,.112,.054,'bronze'),(-.007,.109,.038,'steel'),(.015,.101,.014,'brass'),(.025,.093,.019,'iron')]:
    drum(m,0,0,z,r,d,n=48)
bolts(0,0,.038,.084,14,.005)
for s in [-1,1]:
    box('brass',.085*s,0,-.139,.039,.126,.212,.011)
    for i in range(8):box('iron',.105*s,.01,-.218+.018*i,.005,.086,.009,.002,(-.18,0,0))
    for y in [-.053,.053]:rod('brass',(s*.09,y,-.29),(s*.09,y,-.48),.009)
    for j in range(3):drum('steel',s*.075,-.083,-.082-.061*j,.013,.045,'x',6)
box('brass',0,.012,.036,.155,.084,.014,.011)
box('iron',0,.012,.044,.145,.071,.007,.004)
for i in range(5):box('aqua',-.032+.016*i,-.05,.04,.01,.009,.004,.001)
for z in [-.27,-.073]:
    drum('brass',-.118,.035,z,.03,.037)
    box('steel',-.092,.035,z,.064,.034,.03)
drum('glass',-.118,.035,-.172,.025,.178)
for y in [.017,.054]:rod('brass',(-.138,y,-.07),(-.138,y,-.27),.003)
for i in range(5):ring('brass',-.118,.035,-.11-.032*i,.025,.002,n=18)
part('cell')
drum('aqua',-.118,.035,-.172,.021,.162)
part('slide')
box('steel',0,.086,-.157,.123,.056,.241,.01)
for i in range(11):box('brass',0,.114,-.22+i*.016,.111,.005,.004,.001)
box('iron',0,.128,-.052,.083,.041,.028,.009)
for s in [-1,1]:box('aqua',s*.024,.134,-.036,.011,.014,.005,.002)
part('resonator')
ring('brass',0,0,0,.112,.014,n=48)
ring('aqua',0,0,.009,.112,.004,n=48)
for i in range(12):
    a=i*pi/6
    box('steel',.113*cos(a),.113*sin(a),0,.045,.019,.043,.005,(0,0,a))
    drum('brass',.122*cos(a),.122*sin(a),.023,.006,.008,n=6)
part('gyro')
ring('brass',0,0,0,.385,.042);ring('aqua',0,0,0,.427,.006)
for i in range(8):
    a=i*pi/4
    box('iron',.37*cos(a),.37*sin(a),0,.11,.068,.116,.013,(0,0,a))
    drum('brass',.37*cos(a),.37*sin(a),.063,.024,.026,n=6)
part('heart');orb('flame',0,0,0,.155);ring('brass',0,0,0,.195,.014)
part('mist');orb('glass',0,0,0,.482)
part('raft')
for i in range(4):
    y=.19*(i%2)-.122;z=.21*(i//2)-.118
    drum('timber',0,y,z,.119,1.19+.13*sin(i*3),'x',14)
    for s in (-1,1):drum('brass',s*.56,y,z,.128,.055,'x',14)
part('hoop')
for x in [-.39,0,.39]:
    box('iron',x,0,0,.096,.508,.522,.032)
    for y in [-.18,0,.18]:drum('brass',x,y,.27,.024,.03,n=6)
part('buoy')
for y,r,h,m in [(-.26,.354,.22,'iron'),(-.16,.366,.055,'brass'),(-.1,.25,.1,'red'),(0,.194,.11,'steel'),(.27,.06,.49,'brass'),(.56,.081,.092,'steel')]:
    drum(m,0,y,0,r,h,'y')
for i in range(5):drum('porcelain',0,.088+.086*i,0,.137-i*.008,.06,'y')
ring('aqua',0,0,0,.347,.013,'y')
part('anchor')
for i in range(6):
    a=i*pi/3
    box('brass',.162*cos(a),.162*sin(a),0,.206,.06,.066,.01,(0,0,a))
    box('iron',.256*cos(a),.256*sin(a),0,.064,.126,.09,.01,(0,0,a))
ring('flame',0,0,0,.148,.021);drum('steel',0,0,0,.091,.132)
part('beacon')
for y,r,d,m in [(-.07,.251,.159,'iron'),(.017,.258,.035,'brass'),(.17,.136,.29,'aqua'),(.34,.164,.075,'brass'),(.406,.075,.066,'steel')]:
    drum(m,0,y,0,r,d,'y')
for i in range(6):ring('brass',0,.063+i*.044,0,.14,.009,'y')
for i in range(3):
    a=i*tau/3;rod('iron',(.145*cos(a),0,.145*sin(a)),(.145*cos(a),.34,.145*sin(a)),.019)
exec(compile((root/'revision.py').read_text(),'revision.py','exec'))
# Assemble in Blender and cast eight stratified hemisphere rays per vertex.
def compact(o):
    if isinstance(o,(tuple,list)):return [compact(x) for x in o]
    if isinstance(o,dict):return {k:compact(v) for k,v in o.items()}
    return round(o,6) if isinstance(o,float) else o
(root/'patterns.json').write_text(json.dumps(compact(dict(profiles=library,parts=batches)),separators=(',',':')))
color=dict(stone='677776',darkstone='384546',steel='404c53',brass='cf924d',bronze='995d2b',iron='212c34',timber='8b492b',red='a72d1e',flame='ffb33b',glass='25d6da',porcelain='e6ecdc',aqua='3aeccc',ruby='ff3218')
color.update(gold='deb572',copper='b95b2a',enamel='174045',ivory='d8d0a7',leather='48352d',silver='879598')
color.update(jade='4dddc6',verdigris='19988d',tidegold='e9bd6e',edgegold='ffe199',recess='151611',sealbed='0e3532')
materials={}
for name,h in color.items():
    mat=bpy.data.materials.new(name);mat.diffuse_color=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    mat.metallic=float(name in ['brass','bronze','iron','red','steel','tidegold','edgegold']);mat.roughness=.34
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
    uv=mesh.uv_layers.new(name='engraving');freq=3.6 if parent in ['body','slide','lever','resonator'] else (2.1 if mat in ('sealbed','tidegold','edgegold') else .74)
    for f in mesh.polygons:
        j=max(range(3),key=lambda i:abs(f.normal[i]))
        for i in f.loop_indices:
            v=mesh.vertices[mesh.loops[i].vertex_index].co
            uv.data[i].uv=(v[(j+1)%3]*freq,v[(j+2)%3]*freq)
for parent,(P,F) in bv.items():
    tree=BVHTree.FromPolygons(P,F,epsilon=.00001)
    span=1.7 if parent=='station' else .23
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
locations={'gate0':(-6.1,12.5,0),'gate1':(0,12.5,0),'gate2':(6.1,12.5,0),'gauge':(2.36,1.54,1.92),'siren':(2.36,1.54,2.32),'needle':(2.36,1.42,1.92),'lever':(.78,0,1.135),'pedestal':(.78,0,0),'cage':(2.27,1.92,2.42),'raft':(-3,6,.4),'hoop':(-3,6,.4),'buoy':(3,6,.4),'heart':(0,5,.45),'gyro':(0,5,.45),'mist':(0,5,.45),'anchor':(-2,4,.3),'beacon':(2,4,.3),'resonator':(0,.35,1.18)}
for name,o in objects.items():o.location=locations.get(name.split('__')[0],(0,0,1.18) if not name.startswith('station') else (0,0,0))
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Guanlan.blend'),compress=True)
