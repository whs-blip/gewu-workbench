"""北汀 · original tern study. Blender 4.3, geometry in metres, no remote inputs.
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
Optional: -- --save tern.blend
The browser also sweeps these very sections for its procedural path and flock LOD.
"""
import bpy, bmesh, os, sys, json, struct, subprocess, argparse
from math import sin,cos,pi,sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
args=argparse.ArgumentParser()
args.add_argument('--save',type=Path)
opt=args.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
out=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
objects={};parts={}
def rgb(h):
    return [((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]
def lerp(a,b,q):
    return [v+(w-v)*q for v,w in zip(a,b)]
def shade(h,d):
    return [min(1,v*d) for v in h]
def part(name,parent,at):
    parts[name]=dict(parent=parent,at=at,paths=[])
    return parts[name]['paths']

# A series of elliptical profiles. Two colours per ring let the keel fade into
# its shadow without an extra material. The first and last rings collapse to poles.
def sweep(dst,n,rows,detail=0):
    data=[]
    for ctr,u,v,tint in rows:
        a,b=tint if isinstance(tint,tuple) else (tint,tint)
        data.append([round(e,6) for e in (*ctr,*u,*v,*a,*b)])
    dst.append(dict(n=n,rows=data,detail=detail))
ice=rgb('f7faf6'); pearl=rgb('e4edf0'); ash=rgb('abbfce'); lead=rgb('72879a'); ink=rgb('172232')
body=part('Keel','',[0,0,0])
head=part('Crown','Keel',[0,.032,-.18])
tail=part('Rudder','Keel',[0,-.005,.18])
def keel(dst,rows,n=20,detail=0):
    sweep(dst,n,[([0,y,z],[w,0,0],[0,h,0],t) for z,y,w,h,t in rows],detail)
keel(body,[(-.244,.034,0,0,pearl),(-.213,.031,.047,.045,pearl),(-.173,.024,.062,.057,pearl),
    (-.123,.005,.077,.071,(ice,pearl)),(-.078,0,.085,.081,(pearl,ash)),(-.017,-.005,.089,.087,(pearl,lead)),
    (.062,-.008,.084,.08,(pearl,ash)),(.119,-.008,.069,.061,(ice,ash)),(.189,-.012,.047,.036,(pearl,ice)),
    (.222,-.014,.036,.022,pearl),(.275,-.016,0,0,ash)],28)
# Head and crown are tangent below the eyes, with narrow white crescents on the nape.
keel(head,[(-.142,.019,0,0,ice),(-.127,.023,.029,.029,ice),(-.115,.024,.044,.045,ice),
    (-.09,.023,.055,.052,pearl),(-.054,.022,.058,.057,ice),(-.019,.017,.053,.052,pearl),
    (.013,.011,.047,.045,pearl),(.052,.005,0,0,pearl)],24)
keel(head,[(-.144,.029,0,0,ink),(-.126,.039,.031,.02,ink),(-.11,.043,.048,.033,ink),
    (-.085,.046,.057,.038,ink),(-.054,.049,.058,.036,ink),(-.03,.05,.055,.032,ink),
    (.009,.047,.043,.023,ink),(.032,.044,.024,.009,ink),(.046,.038,0,0,lead)],24)
# Slight overbite, red bill darkening at the tip, separate lower mandible.
red=rgb('e54019'); gold=rgb('ff7944')
keel(head,[(-.256,.001,0,0,ink),(-.239,.009,.003,.003,ink),(-.22,.013,.006,.006,(red,gold)),
           (-.151,.021,.015,.013,(red,gold)),(-.126,.02,.018,.017,red),(-.106,.018,0,0,red)],14)
keel(head,[(-.248,.001,0,0,ink),(-.215,.004,.005,.003,red),(-.16,.003,.011,.006,red),
           (-.128,.002,.015,.006,red),(-.11,.002,0,0,red)],10,1)
def ocular(x,y,z,r,d,h,n,tint):
    sweep(head,n,[([x,y+r*sin(a),z],[d*cos(a),0,0] if i not in [0,h] else [0]*3,
                   [0,0,r*cos(a)] if i not in [0,h] else [0]*3,tint) for i in range(h+1) for a in [(i/h-.5)*pi]],1)
# Cambered feathers. The shaft profile narrows before the end and the rear
# vanes fan out unequally. Detail=1 grooms the hero only.
def feather(dst,a,b,r,h,base,end,bend=.012,detail=0):
    axis=Vector(b)-Vector(a)
    side=Vector((-axis.z,0,axis.x)).normalized()
    profiles=[(0,0),(.19,.82),(.48,1),(.82,.85),(.95,.53),(1,0)]
    rows=[]
    for t,f in profiles:
        p=Vector(lerp(a,b,t))
        p.y+=bend*sin(pi*t)
        p+=side*(r*.14*sin(pi*t))
        c=lerp(base,end,t*t)
        rows.append((p,side*r*f,[0,h*f,0],(shade(c,.87),c)))
    sweep(dst,8,rows,detail)
for sign,name in [(-1,'Port'),(1,'Starboard')]:
    ocular(.053*sign,.034,-.086,.012,.007,8,16,rgb('8d6c4e'))
    ocular(.055*sign,.034,-.086,.0095,.006,7,14,rgb('051322'))
    ocular(.0607*sign,.038,-.089,.002,.0018,4,8,ice)
    # Tucked feet. Split streamers are longest at the outside of the fork.
    feather(body,[.025*sign,-.048,.140],[.041*sign,-.044,.255],.007,.005,red,rgb('732517'),-.009,1)
    for j in range(6):
        q=j/5
        feather(tail, [(.004+.023*q)*sign,0,-.025],
                [(.013+.123*q)*sign,.006-.026*q,.152+.211*q**3],.024+.005*(1-q),
                .006,ash,ice,.014+.022*q)
    a=part(name+'Humerus','Keel',[sign*.059,.042,0])
    b=part(name+'Wrist',name+'Humerus',[sign*.32,.083,-.08])
    c=part(name+'Primaries',name+'Wrist',[sign*.53,.078,-.055])
    # Leading edge is a connected lenticular foil in three overlapping volumes.
    def spar(part,rows):
        sweep(part,14,[([sign*x,y,z],[0,h,0],[0,0,r],(hi,lo)) for x,y,z,h,r,hi,lo in rows])
    spar(a,[(.024,.034,0,0,0,lead,ash),(.056,.04,.004,.036,.107,pearl,ash),(.158,.069,-.025,.037,.116,pearl,ash),
            (.269,.083,-.062,.027,.113,pearl,ash),(.325,.082,-.084,.02,.106,pearl,ash),(.358,.081,-.09,0,0,ash,ash)])
    spar(b,[(.271,.082,-.068,0,0,pearl,ash),(.305,.083,-.086,.022,.096,ice,ash),
            (.36,.083,-.09,.024,.112,ice,ash),(.409,.082,-.083,.022,.11,ice,ash),
            (.485,.079,-.055,.019,.105,pearl,ash),(.535,.076,-.04,.016,.085,ash,lead),(.56,.073,-.02,0,0,ash,lead)])
    spar(c,[(.468,.078,-.049,0,0,pearl,ash),(.511,.079,-.038,.017,.095,ash,lead),
            (.578,.071,-.016,.015,.083,ash,lead),(.663,.055,.026,.012,.066,ash,lead),
            (.727,.039,.066,.007,.05,lead,ink),(.81,.016,.113,0,0,ink,ink)])
    # Secondary flight feathers, dorsal coverts and scalloped pale tips.
    for j in range(18):
        q=j/17
        x=.061+.421*q
        y=.042+.040*sin(q*pi*.71)
        z=-.097*sin(q*pi*.9)
        p=a if j<10 else b
        feather(p,[sign*x,y,z],[sign*(x+.052+.014*q),y-.043,.172-.055*sin(q*pi*.79)],
                .0245,.005,lead,ice,.013)
        feather(p,[sign*x,y+.034-.011*q,z-.018],[sign*(x+.05),y+.009,.116-.047*sin(q*pi*.79)],
                .024,.005,ash,lead,.019,1)
        if j<16:
            feather(p,[sign*x,y+.035-.012*q,z-.076],[sign*(x+.042),y+.031-.009*q,.076-.046*sin(q*pi*.79)],
                .023,.005,ash,pearl,.026-.009*q,1)
    # Swept primary fan, dark outer flight feathers edged in pearl.
    for j in range(10):
        q=j/9
        x=.478+.091*q
        z=.018-.089*q
        end=[sign*(.56+.345*q),.038-.057*q,.17+.068*sin(pi*q*.9)]
        feather(c,[sign*x,.077,z],end,.028-.012*q,.006,ash,shade(lead,1.65-1.56*q),.016)
        tip=[end[0]-.01*sign,end[1]+.003,end[2]-.01]
        feather(c,[sign*x,.081,z-.004],tip,.003,.002,ash,shade(pearl,1-.64*q),.017,1)
        if j<8:
            feather(c,[sign*x,.089,z-.02],lerp([sign*x,.1,z],end,.59),.023,.004,ash,lead,.017,1)

# Crown and rudder profiles were drawn around their own joints. Put all sections
# into the same bind space before computing local vertex positions.
for local in ['Crown','Rudder']:
    for path in parts[local]['paths']:
        for row in path['rows']:
            for k,v in enumerate(parts[local]['at']):row[k]=round(row[k]+v,6)
def coord(v):return (v[0],-v[2],v[1])
def make(name,entry):
    xyz=[];tints=[];tri=[]
    for path in entry['paths']:
        n=path['n']; rings=[];start=len(tri)
        for i,row in enumerate(path['rows']):
            pole=i in (0,len(path['rows'])-1)
            ring=[]
            for j in range(1 if pole else n):
                d=j*2*pi/n
                p=[row[k]+row[k+3]*sin(d)+row[k+6]*cos(d)-entry['at'][k] for k in range(3)]
                ring.append(len(xyz));xyz.append(coord(p))
                tints.append(lerp(row[9:12],row[12:15],.5+.5*cos(d)))
            rings.append(ring*n if pole else ring)
        for i,(prev,nxt) in enumerate(zip(rings,rings[1:])):
            for j in range(n):
                k=(j+1)%n
                if prev[j]!=prev[k]:tri.append((prev[j],prev[k],nxt[k]))
                if nxt[j]!=nxt[k]:tri.append((nxt[j],prev[j],nxt[k]))
        vol=sum(Vector(xyz[a]).dot(Vector(xyz[b]).cross(Vector(xyz[c]))) for a,b,c in tri[start:])
        assert abs(vol)>1e-12,(name,vol)
        path['mirror']=vol<0
        if vol<0:tri[start:]=[(b,a,c) for a,b,c in tri[start:]]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(xyz,[],tri); mesh.update()
    assert not mesh.validate(),name
    bm=bmesh.new(); bm.from_mesh(mesh)
    assert all(e.is_manifold and e.is_contiguous for e in bm.edges),name
    assert min(t.calc_area() for t in bm.faces)>1e-12 and bm.calc_volume(signed=True)>0,name
    bm.free();mesh.shade_smooth()
    layer=mesh.uv_layers.new(name='RainVeins')
    for l in mesh.loops:
        p=mesh.vertices[l.vertex_index].co
        layer.data[l.index].uv=(p.x*3+p.z*1.6,p.y*3+p.z*1.3)
    colors=mesh.color_attributes.new(name='Plumage',type='FLOAT_COLOR',domain='POINT')
    mesh.color_attributes.active_color=colors
    for i,tint in enumerate(tints):colors.data[i].color=tint+[1]
    return mesh

mat=bpy.data.materials.new('Silver mantle')
mat.use_nodes=True
mat.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.69
for name,entry in parts.items():
    obj=bpy.data.objects.new(name,make(name,entry))
    scene.collection.objects.link(obj)
    parent=entry['parent']
    obj.parent=objects.get(parent)
    obj.location=Vector(coord(entry['at']))-(Vector(coord(parts[parent]['at'])) if parent else Vector())
    obj.data.materials.append(mat)
    objects[name]=obj
bpy.context.view_layer.update()
points=[];faces=[]
for o in objects.values():
    shift=len(points); points.extend(o.matrix_world@v.co for v in o.data.vertices)
    faces.extend(tuple(k+shift for k in p.vertices) for p in o.data.polygons)
tree=BVHTree.FromPolygons(points,faces,all_triangles=True)
samples=[]
for k in range(12):
    t=k*pi*(3-sqrt(5));r=sqrt((k+.5)/12)
    samples.append(Vector((r*cos(t),r*sin(t),sqrt(1-r*r))))
for name,o in objects.items():
    colors=o.data.color_attributes.active_color
    parts[name]['ao']=[]
    for vertex in o.data.vertices:
        n=vertex.normal;rot=Vector((0,0,1)).rotation_difference(n)
        p=o.matrix_world@vertex.co+n*.00015
        covered=0
        for axis in samples:
            d=tree.ray_cast(p,rot@axis,.024)[3]
            if d is not None:covered+=1-d/.024
        f=1-.73*covered/len(samples)
        parts[name]['ao'].append(round(f*255))
        attr=colors.data[vertex.index]
        attr.color=[c*f for c in attr.color[:3]]+[1]
(out/'tern-sections.json').write_text(json.dumps(parts,separators=(',',':')),encoding='utf8')

# Generate a fine, repeating diagonal feather grain in tangent space.
size=128
for kind in ['normal','roughness']:
    image=bpy.data.images.new(kind,width=size,height=size,alpha=False,float_buffer=True)
    image.colorspace_settings.name='Non-Color'
    pixels=[]
    scene.view_settings.view_transform='Raw'
    scene.render.image_settings.file_format='WEBP';scene.render.image_settings.quality=100
    for y in range(size):
        for x in range(size):
            a=x*2*pi/size;b=y*2*pi/size
            d=sin(13*a+39*b+1.5*sin(2*a+4*b))*.62+sin(17*a+48*b)*.38
            pixels.extend([.5+.048*d,.5+.125*d,1-.017*d*d,1] if kind=='normal' else [.88+.1*d]*3+[1])
    image.pixels.foreach_set(pixels)
    image.save_render(str(out/('wing-'+kind+'.webp')),scene=scene)
glb=out/'tern.glb'
cfg=dict(filepath=str(glb),export_format='GLB',export_yup=True,export_texcoords=True,export_normals=True,
         export_animations=False,export_extras=True,export_cameras=False,export_lights=False)
keys=bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
if 'export_vertex_color' in keys:cfg.update(export_vertex_color='ACTIVE')
if 'export_all_vertex_colors' in keys:cfg.update(export_all_vertex_colors=True)
if 'export_draco_mesh_compression_enable' in keys:
    cfg.update(export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,
               export_draco_position_quantization=16,export_draco_normal_quantization=12,export_draco_texcoord_quantization=14)
bpy.ops.export_scene.gltf(**cfg)
def metadata():
    raw=glb.read_bytes()
    return json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
if 'KHR_draco_mesh_compression' not in metadata().get('extensionsUsed',[]):
    tool=os.getenv('TERN_COMPRESSOR')
    if tool:subprocess.run(['node',tool,str(glb)],check=True)
    else:print('Blender lacks Draco. Wrote uncompressed, browser-compatible GLB.')
raw=metadata()
assert len(raw['meshes'])==len(parts)
for mesh in raw['meshes']:assert 'COLOR_0' in mesh['primitives'][0]['attributes']
print('tern:',len(points),'vertices,',len(faces),'triangles,',glb.stat().st_size,'bytes',raw.get('extensionsUsed',[]))

# A self-contained, editable rest rig. The GLB already carries the same AO and
# albedo as COLOR_0. The runtime shares the WebP maps with the procedural mesh.
if opt.save:
    scene.view_settings.view_transform='AgX'
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    shader=nodes.get('Principled BSDF')
    tint=nodes.new('ShaderNodeVertexColor')
    tint.location=(-460,380);tint.layer_name='Plumage'
    link(tint.outputs['Color'],shader.inputs['Base Color'])
    for kind,loc in [('normal',-280),('roughness',120)]:
        node=nodes.new('ShaderNodeTexImage')
        node.image=bpy.data.images.load(str(out/('wing-'+kind+'.webp')),check_existing=True)
        node.location=(-780,loc);node.image.colorspace_settings.name='Non-Color'
        if kind=='normal':
            bump=nodes.new('ShaderNodeNormalMap');bump.location=(-390,loc)
            bump.inputs['Strength'].default_value=.42
            link(node.outputs['Color'],bump.inputs['Color'])
            link(bump.outputs['Normal'],shader.inputs['Normal'])
        else:
            factor=nodes.new('ShaderNodeMath');factor.operation='MULTIPLY'
            factor.location=(-390,loc);factor.inputs[1].default_value=.76
            link(node.outputs['Color'],factor.inputs[0])
            link(factor.outputs[0],shader.inputs['Roughness'])
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.region_3d.view_distance=2.4
            space.shading.color_type='VERTEX'
            space.overlay.show_overlays=False
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(opt.save.resolve()),compress=True)
