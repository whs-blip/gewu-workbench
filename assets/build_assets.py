"""Ting Ci · original assembly. Blender 4.3/5, metric scene, no remote assets.
blender --background --factory-startup --python-exit-code 1 --python build_assets.py
Optional flags after -- : --renders DIR, --save FILE.blend, --no-draco
"""
import bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import pi, sin, cos, sqrt, hypot, dist, radians
from pathlib import Path
import argparse, json, sys, struct, hashlib, subprocess, os

args=argparse.ArgumentParser()
args.add_argument('--renders', type=Path)
args.add_argument('--save', type=Path)
args.add_argument('--no-draco', action='store_true')
opt=args.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
out=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1

# Inputs in millimetres, Y up. The bell, bezel, hanger, frame and base all
# share the same calibrated dimensions in Blender and the runtime reconstruction.
materials={
 'glaze':['glaze','9ecdbf',.22,0,.95,.088],
 'cabochon':['glaze','367873',.19,0,.8,.13],
 'bronze':['alloy','ae7843',.345,.85,0,0],
 'brass':['alloy','e9bc76',.25,.87,0,0],
 'stone':['basalt','465057',.675,.07,0,0],
 'wood':['jujube','cf7643',.425,0,.22,.28]}
nodes={}
def add(key,label,parent='Instrument',mat=None,at=(0,0,0)):
    nodes[key]=dict(label=label,parent=parent,mat=mat,at=list(at),shapes=[])
    return nodes[key]['shapes']

def ring(shapes,profile,at=(0,0,0),n=48,axis='y',closed=False,repeat=1):
    x,y,z=at
    rows=[]
    for r,h in profile:
        if axis=='y': rows.append([x,y+h,z,r,0,0,0,0,r])
        if axis=='x': rows.append([x+h,y,z,0,-r,0,0,0,r])
        if axis=='z': rows.append([x,y,z+h,r,0,0,0,-r,0])
    store(shapes,rows,n,closed,repeat)

def store(shapes,rows,n,closed=False,repeat=1):
    # Arclength UVs on a cylindrical chart. Texture seam is continuous around U.
    lengths=[0]
    for a,b in zip(rows,rows[1:]+[rows[0]]):
        ra=Vector(a[3:6]).length; rb=Vector(b[3:6]).length
        lengths.append(lengths[-1]+hypot(dist(a[:3],b[:3]),rb-ra))
    for i,row in enumerate(rows):
        row[:]=[round(v,6) for v in row]
        row.append(round(lengths[i]/lengths[-1 if closed else -2],7))
    shapes.append(dict(n=n,closed=closed,repeat=repeat,rows=rows))

def tor(shapes,r,h,w,x=0,z=0,axis='y',n=64,k=10):
    c={'x':(h,x,z),'y':(x,h,z),'z':(x,z,h)}[axis]
    ring(shapes,[(r+w*cos(2*pi*j/k),w*sin(2*pi*j/k)) for j in range(k)],c,n,axis,True)

def bead(shapes,c,r,scale=1,n=36,k=18,axis='y'):
    ring(shapes,[(r*sin(j*pi/k) if 0<j<k else 0,-r*scale*cos(j*pi/k)) for j in range(k+1)],c,n,axis)

def rod(shapes,x,y,z,r,h,b=.55,axis='y',n=40):
    b=min(b,r*.45,h*.35)
    ring(shapes,[(0,0),(r-b,0),(r-.29*b,.29*b),(r,b),(r,h-b),(r-.29*b,h-.29*b),(r-b,h),(0,h)],(x,y,z),n,axis)

def scroll(shapes,pts,w,z,n=12):
    # Catmull-Rom through the joinery marks. Parallel normals lie in the XY plane.
    p=[Vector(x) for x in pts]
    p=[2*p[0]-p[1]]+p+[2*p[-1]-p[-2]]
    line=[]
    for a,b,c,d in zip(p,p[1:],p[2:],p[3:]):
        for j in range(6):
            t=j/6
            line.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t))
    line.append(p[-2])
    rows=[]
    for i,(x,y) in enumerate(line):
        v=(line[min(len(line)-1,i+1)]-line[max(i-1,0)]).normalized()
        rows.append([x,y,z,w*v.y,-w*v.x,0,0,0,w])
    store(shapes, [rows[0][:3]+[0]*6]+rows+[rows[-1][:3]+[0]*6], n)

def bezier(p,n):
    a,b,c,d=[Vector(t) for t in p]
    return [tuple(a*(1-t)**3+b*3*t*(1-t)**2+c*3*t*t*(1-t)+d*t**3) for t in (j/n for j in range(1,n+1))]

add('Instrument','听瓷',None)
# Lathed continuous profile: inner crown → bore → rounded rim → outer shoulder.
bell=add('Bell','青釉悬钟',mat='glaze',at=(0,180,0))
curve=[(0,390),(23,390)]
curve+=bezier([(23,390),(87,389),(97,354),(103,308)],16)
curve+=bezier([(103,308),(110,251),(121,231),(146,207)],16)
curve+=[(147,204),(147,186),(147.6,181),(149,178.7),(151,177.4),(155,177.4),(157.4,177.6),(159,178.6),(160,180),(160,205),(159.2,206.4),(158,207),(155.4,207.1),(155,208),(155.4,209),(155.5,209.9),(154.9,211),(153.2,211.5),(151,212.1)]
curve+=bezier([(151,212.1),(130,231),(121,259),(116,285)],16)
curve+=bezier([(116,285),(110,316),(111,337),(98,361)],14)
curve+=bezier([(98,361),(85,386),(62,399),(29,400)],18)
curve+=[(0,400)]
# Incised double lines, narrow reeds and small relief beads below the shoulder.
for cy,ridge,w in [(228,1.8,1.4),(234,1.0,.85),(319,1.2,.9),(325,2.15,1.8),(332,1,.85),(358,1,.9)]:
    base=curve[:]
    for step in [-2,-1,-.6,0,.6,1,2]:
        h=cy+step*w
        i=next(i for i in range(1,len(curve)) if curve[i-1][1]<h<=curve[i][1])
        (ra,ya),(rb,yb)=next((u,v) for u,v in zip(base,base[1:]) if u[1]<h<=v[1])
        val=ra+(rb-ra)*(h-ya)/(yb-ya)+ridge*max(0,1-abs(step)**2)
        if abs(curve[i][1]-h)<.05:curve[i]=(val,h)
        else:curve.insert(i,(val,h))
    curve=[(r,h) for r,h in curve if h<cy-w or h>cy+w or any(abs(h-cy-k*w)<.0001 for k in [-1,-.6,0,.6,1])]
ring(bell,[(r,y-180) for r,y in curve],n=192)
# Glaze accents are applied outside the contact band, never across the impact strip.
edge=add('BellTrim','双弦嵌金','Bell','brass')
tor(edge,155.15,28.0,.36,n=192,k=8)
tor(edge,157,-2.24,.43,n=192,k=8)
cap=add('Crown','鎏金钟钮','Bell','bronze')
ring(cap,[(0,218),(35,218),(35.5,219),(35,220),(33,221),(27,221.5),(25,222.4),(24,224),(23,225),(20,225.5),(0,225.5)],n=80)
tor(cap,14,0,3.9,0,234,'z',68,16)
tor(edge,30,221.25,.62,n=80)
for i in range(12):
    a=i*pi/6
    bead(edge,(26*cos(a),222,26*sin(a)),1.35,.62,14,8)
# Suspension loop in the perpendicular plane. The inner tangency at y=424.1.
add('Frame','黄铜云架')
hanger=add('Hook','悬环与轴座','Frame','brass')
tor(hanger,13.5,0,3.25,434.35,0,'x',60,14)
rod(hanger,0,438,0,9,11)
rod(hanger,0,443,0,13,5)
beam=add('Beam','横梁与端头','Frame','bronze')
rod(beam,-303,456,0,11.2,606,1.1,'x',64)
bezel=add('BeamTrim','金箍与铆钉','Frame','brass')
jade=add('Inlays','嵌翠','Frame','cabochon')
for side in [-1,1]:
    for x,r,w in [(220,12.5,5),(228,11.8,2),(250,13.2,7),(295,12.6,3),(1.5,11.7,1),(14,12.3,3),(19,11.75,1)]:
        rod(bezel,x*side-w/2,456,0,r,w,.5,'x')
    bead(bezel,(side*303,456,0),10,.68,32,14,'x')
    bead(jade,(side*308,456,0),5,.49,24,12,'x')
    x=side*274
    code='West' if side<0 else 'East'
    col=add(code,'左支座' if side<0 else '右支座','Frame','bronze',(x,40,0))
    ring(col,[(0,0),(31,0),(32,.9),(32,4),(31,5),(27,6),(26,8),(26,10),(25,12),(21,14),
              (19,16),(17,19),(16,22),(16,29),(14,32),(12.5,36),(11,54),(10,90),(9.5,156),
              (9.5,247),(10,320),(11.5,367),(13,379),(14,382),(14,386),(13,390),(13,394),
              (16,397),(17,400),(17,427),(16,429),(13,430.5),(13,432),(11.5,433),(10,434),(9,435),(0,435)],n=56)
    coltrim=add(code+'Trim','承足与柱饰',code,'brass')
    for h,r,w in [(4,31,.85),(9,26,1),(25,16,1),(29,15.9,1.2),(43,12.2,.92),(49,11.7,.53),(365,11.6,.83),(371,12.1,.59),(383,14.1,.9),(390,13.5,.69),(399,16.8,1),(428,16.7,.9)]:
        tor(coltrim,r,h,w,n=44,k=8)
    bead(coltrim,(0,435,0),8,.625,36,14)
    for direction in [-1,1]:
        tor(coltrim,8,direction*16,1,0,416,'z',36,12)
        bead(jade,(x,456,direction*16.5),7,.47,36,12,'z')
    # Pierced ruyi brackets lock the uprights to the turned crossbar.
    girder=add(code+'Arch','如意镂空撑',code,'bronze')
    def brace(s,points,w,z=0):
        scroll(s,[(a*side-274*side,b-40) for a,b in points],w,z)
    brace(girder,[(274,350),(269,373),(258,402),(240,424),(215,438),(188,445),(162,447)],5)
    brace(coltrim,[(274,366),(267,393),(257,411),(239,429),(217,441),(189,448)],1.33,4.3)
    brace(girder,[(268,419),(257,430),(242,440),(236,449)],3.1)
    brace(girder,[(265,398),(254,378),(242,372),(230,375),(224,386),(227,395),(235,399),(242,396),(243,389),(238,385)],3.3)
    bead(bezel,(side*238,385,0),5.1,1,24,12)
    brace(coltrim,[(260,405),(253,387),(241,372)],1.21,2.2)
    brace(girder,[(260,402),(240,410),(225,408),(210,413),(200,425),(202,435),(209,440)],3.06)
    bead(bezel,(side*222,418,0),3.95,1,24,12)
    brace(coltrim,[(222,410),(222,418),(221,430)],1.7)
    for h in [55,361]:
        rod(coltrim,0,h,0,11.25 if h==55 else 11.55,2.1,.4)
    for a in range(4):
        t=(a+.5)*pi/2
        bead(coltrim,(28*cos(t),5.1,28*sin(t)),1.9,.82,16,10)
# The mallet hangs on a double fork, with a visible axle, independently of the crossbar.
fork=add('Pivot','钟槌吊耳','Frame','bronze',(190,370,0))
for z in (-9.5,9.5):
    rod(fork,0,0,z,3.75,83)
    for h in (15,60,69):
        rod(fork,0,h,z,4.6,3.5)
    rod(fork,0,0,z-3,8.6,6,.7,'z')
rod(fork,0,0,-15,3,30,.5,'z')
for z in (-14,14):bead(bezel,(190,370,z),4.05,.5,24,12,'z')
add('Mallet','木槌组件','Instrument',None,(190,370,0))
stem=add('Shaft','枣木槌柄','Mallet','wood')
ring(stem,[(0,-165),(5,-165),(5.2,-163),(4.95,-159),(4,-145),(3.3,-108),(3.1,-51),(3.4,-20),(4,-10),(4,-3),(0,-3)],n=40)
fittings=add('Sleeve','槌轴与套箍','Mallet','brass')
rod(fittings,0,0,-6.3,7,12.6,.7,'z')
rod(fittings,0,-12,0,4.85,10)
rod(fittings,0,-164,0,6.2,7)
for y in (-153,-149):tor(fittings,4.5,y,.71,n=32,k=8)
head=add('Head','枣木球头','Mallet','wood',(0,-180,0))
bead(head,(0,0,0),18,n=64,k=36)
# Polished basalt with stepped foot, a narrow metal fillet and recessed concentric grooves.
base=add('Plinth','玄武岩石座',mat='stone')
ring(base,[(0,0),(291,0),(294,.7),(295.5,2),(296,4),(296,7),(298,9),(316,10),
           (318,11),(319.5,12.5),(320,14),(320,18),(319,19),(318.7,20),(318.7,22),
           (319.5,23),(320,24),(320,32),(319.75,34),(318.5,36.5),(316.2,38.6),(313.5,39.65),
           (312,40),(253,40),(251.8,39.4),(250.7,39.4),(249.5,40),(0,40)],n=160)
lip=add('PlinthTrim','石座嵌线与刻度','Plinth','brass')
tor(lip,318.90,21,1.02,n=156)
tor(lip,296.45,6.8,.89,n=156)
tor(lip,251.16,39.60,.46,n=156,k=8)
tor(lip,307,39.85,.56,n=156,k=8)
for i in range(72):
    a=2*pi*i/72
    r=302 if i%6 else 299
    if abs(cos(a)*r)>250 and abs(sin(a)*r)<38:continue
    bead(lip,(r*cos(a),39.85,r*sin(a)),1.8 if i%6==0 else .68,.45,12,6)


# Reconstruct surface grids in Blender and retain one welded vertex at each pole.
# UV discontinuities live on face corners, so the mesh stays watertight.
def convert(p):
    return (p[0]*.001,-p[2]*.001,p[1]*.001)

def build(key,shapes):
    positions=[]; faces=[]; coords=[]
    for shape in shapes:
        rows,n=shape['rows'],shape['n']
        indices=[]
        for row in rows:
            loop=[]
            pole=not any(row[3:9])
            for i in range(1 if pole else n):
                a=2*pi*i/n
                pos=[row[j]+row[j+3]*sin(a)+row[j+6]*cos(a) for j in range(3)]
                loop.append(len(positions))
                positions.append(convert(pos))
            indices.append(loop*n if pole else loop)
        for j in range(len(rows) if shape['closed'] else len(rows)-1):
            k=(j+1)%len(rows)
            v0=rows[j][9]; v1=rows[k][9] if k else 1
            for i in range(n):
                u0=i/n;u1=(i+1)/n
                a,b=indices[j][i],indices[j][(i+1)%n]
                c,d=indices[k][(i+1)%n],indices[k][i]
                if a!=b:
                    faces.append((a,b,c));coords.extend(((u0,v0),(u1,v0),(u1,v1)))
                if c!=d:
                    faces.append((c,d,a));coords.extend(((u1,v1),(u0,v1),(u0,v0)))
    data=bpy.data.meshes.new(key)
    data.from_pydata(positions,[],faces)
    data.update()
    assert not data.validate(),key
    bm=bmesh.new()
    bm.from_mesh(data)
    defects=sum(not e.is_manifold or not e.is_contiguous for e in bm.edges)
    assert not defects and bm.calc_volume(signed=True)>0,(key,defects)
    assert min(f.calc_area() for f in bm.faces)>1e-12,key
    bm.free()
    data.shade_smooth()
    layer=data.uv_layers.new(name='Chart')
    for uv,(u,v) in zip(layer.data,coords):
        uv.uv=(u,1-v)
    return data

def linear(color):
    return [((int(color[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]+[1.0]

def material(key):
    tex,tint,rough,metal,coat,coatrough=materials[key]
    mat=bpy.data.materials.new(key)
    mat.diffuse_color=linear(tint)
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    for name,value in [('Base Color',linear(tint)),('Roughness',rough),('Metallic',metal),
                       ('Coat Weight',coat),('Coat Roughness',coatrough)]:
        shader.inputs[name].default_value=value
    return mat

mats={key:material(key) for key in materials}
objects={}
for key,entry in nodes.items():
    obj=bpy.data.objects.new(key,build(key,entry['shapes']) if entry['shapes'] else None)
    scene.collection.objects.link(obj)
    obj.parent=objects.get(entry['parent'])
    obj.location=convert(entry['at'])
    obj['label']=entry['label']
    objects[key]=obj
    if obj.data:
        obj.data.materials.append(mats[entry['mat']])

bpy.context.view_layer.update()

# Bake cosine-weighted vertex AO in assembled coordinates. Keep the raw values for
# the pure JS path. No light, camera or texture colour is multiplied into this pass.
vertices=[];faces=[]
for obj in objects.values():
    if obj.data:
        offset=len(vertices)
        vertices.extend(obj.matrix_world@v.co for v in obj.data.vertices)
        faces.extend(tuple(offset+i for i in f.vertices) for f in obj.data.polygons)
# Check calibrated envelope before quantization. Catch misplaced rings and fittings.
assert min(p.z for p in vertices)>=-1e-6
assert abs(max(p.z for p in vertices)-.48)<1e-6
assert max(hypot(p.x,p.y) for p in vertices)<=.320001
tree=BVHTree.FromPolygons(vertices,faces,all_triangles=True)
directions=[]
for i in range(14):
    u=(i+.5)/14
    a=i*pi*(3-sqrt(5))
    directions.append(Vector((sqrt(u)*cos(a),sqrt(u)*sin(a),sqrt(1-u))))
ao=bytearray()
for key,obj in objects.items():
    if not obj.data: continue
    mesh=obj.data
    nodes[key]['aoStart']=len(ao)
    shade=mesh.color_attributes.new(name='Occlusion',type='FLOAT_COLOR',domain='POINT')
    mesh.color_attributes.active_color=shade
    for v in mesh.vertices:
        no=v.normal
        p=obj.matrix_world@v.co+no*.00012
        spin=Vector((0,0,1)).rotation_difference(no)
        loss=0
        for direction in directions:
            hit=tree.ray_cast(p,spin@direction,.045)[3]
            if hit is not None:
                loss+=1-hit/.045
        scalar=round(255*(1-.77*loss/len(directions)))
        ao.append(scalar)
        shade.data[v.index].color=[scalar/255]*3+[1]
    print('AO',key,len(mesh.vertices),len(mesh.polygons),flush=True)

(out/'vertex-ao.bin').write_bytes(ao)
(out/'instrument.json').write_text(json.dumps(dict(nodes=nodes,materials=materials),ensure_ascii=False,separators=(',',':')),encoding='utf-8')

# Blender 4.3 exports a metallic / roughness base. Inject the original WebPs
# without a second lossy transcode and keep the clearcoat layer on glazed pieces.
glb=out/'bell.glb'
kwargs=dict(filepath=str(glb),export_format='GLB',export_yup=True,export_tangents=True,export_animations=False,
            export_extras=True,export_cameras=False,export_lights=False)
props=bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
if 'export_vertex_color' in props:kwargs.update(export_vertex_color='ACTIVE')
if 'export_active_vertex_color_when_no_material' in props:kwargs.update(export_active_vertex_color_when_no_material=True)
if 'export_all_vertex_colors' in props:kwargs.update(export_all_vertex_colors=True)
if not opt.no_draco and 'export_draco_mesh_compression_enable' in props:
    kwargs.update(export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,
                  export_draco_position_quantization=16,export_draco_normal_quantization=12,
                  export_draco_texcoord_quantization=14)
bpy.ops.export_scene.gltf(**kwargs)
raw=glb.read_bytes()
size=struct.unpack_from('<I',raw,12)[0]
g=json.loads(raw[20:20+size])
buf=bytearray(raw[28+size:])
g['images']=[];g['textures']=[]
for collection in ('extensionsUsed','extensionsRequired'):
    if 'EXT_texture_webp' not in g.setdefault(collection,[]):g[collection].append('EXT_texture_webp')
if 'KHR_materials_clearcoat' not in g['extensionsUsed']:g['extensionsUsed'].append('KHR_materials_clearcoat')
records={}
def texture(name):
    if name not in records:
        image=(out/'textures'/(name+'.webp')).read_bytes()
        view=dict(buffer=0,byteOffset=len(buf),byteLength=len(image))
        buf.extend(image);buf.extend(b'\0'*(-len(buf)%4))
        g['images'].append(dict(name=name,bufferView=len(g['bufferViews']),mimeType='image/webp'))
        g['bufferViews'].append(view)
        records[name]=len(g['textures'])
        g['textures'].append(dict(extensions={'EXT_texture_webp':dict(source=len(g['images'])-1)}))
    return dict(index=records[name])
for m in g['materials']:
    tex,c,rough,metal,coat,cr=materials[m['name']]
    m['pbrMetallicRoughness']=dict(baseColorFactor=linear(c),roughnessFactor=rough,metallicFactor=metal,
                                    baseColorTexture=texture(tex+'-color'),metallicRoughnessTexture=texture(tex+'-surface'))
    m['normalTexture']=texture(tex+'-normal')
    if coat:
        m.setdefault('extensions',{})['KHR_materials_clearcoat']=dict(clearcoatFactor=coat,clearcoatRoughnessFactor=cr)
g['buffers'][0]['byteLength']=len(buf)
txt=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode()
txt+=b' '*(-len(txt)%4)
glb.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(txt)+len(buf),len(txt),b'JSON')+txt+
                struct.pack('<I4s',len(buf),b'BIN\0')+buf)
compressed='KHR_draco_mesh_compression' in g['extensionsUsed']
compressor=os.environ.get('BELL_COMPRESSOR')
if compressor and not compressed and not opt.no_draco:
    subprocess.run(['node',compressor,str(glb)],check=True)
    compressed=True
if not compressed:
    print('Draco not bundled with this Blender. Exported ready-to-load, uncompressed geometry.')
def stamp(p):
    data=p.read_bytes()
    return dict(path=p.relative_to(out).as_posix(),bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
manifest=dict(scene='Instrument',authoring='Blender '+bpy.app.version_string,
              unit='m',profileUnit='mm',up='Y',seed=8603,triangles=len(faces),
              ao='14 BVH rays per vertex, radius 45 mm, linear COLOR_0',draco=compressed,
              files=[stamp(p) for p in [glb,out/'instrument.json',out/'vertex-ao.bin',*sorted((out/'textures').glob('*.webp'))]])
(out/'asset-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
print(glb,len(faces),'triangles;',len(vertices),'welded vertices;',glb.stat().st_size,'bytes')


# For optional .blend and orthographic preflight, reproduce the GLB sampling graph.
if opt.renders or opt.save:
    for key,mat in mats.items():
        tex,c,rough,metal,coat,cr=materials[key]
        graph=mat.node_tree
        shader=graph.nodes.get('Principled BSDF')
        def sample(kind,y):
            img=bpy.data.images.load(str(out/'textures'/f'{tex}-{kind}.webp'),check_existing=True)
            if kind!='color':img.colorspace_settings.name='Non-Color'
            node=graph.nodes.new('ShaderNodeTexImage')
            node.image=img
            node.location=(-900,y)
            return node.outputs['Color']
        def feed(node,pos,src):
            graph.links.new(src,node.inputs[pos])
        mix=graph.nodes.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
        mix.inputs[1].default_value=linear(c);mix.location=(-450,400)
        feed(mix,2,sample('color',520));feed(shader,'Base Color',mix.outputs[0])
        split=graph.nodes.new('ShaderNodeSeparateColor');split.location=(-530,60)
        feed(split,0,sample('surface',120))
        factor=graph.nodes.new('ShaderNodeMath');factor.operation='MULTIPLY'
        factor.location=(-320,75);factor.inputs[1].default_value=rough
        feed(factor,0,split.outputs[1]);feed(shader,'Roughness',factor.outputs[0])
        normal=graph.nodes.new('ShaderNodeNormalMap');normal.location=(-475,-250)
        feed(normal,'Color',sample('normal',-270));feed(shader,'Normal',normal.outputs[0])
    if opt.save:
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(opt.save.resolve()))

if opt.renders:
    opt.renders.mkdir(exist_ok=True,parents=True)
    # Cycles CPU is deterministic on hosts without a display. EEVEE is available via env.
    scene.render.engine=os.getenv('BELL_RENDERER','CYCLES')
    if scene.render.engine=='CYCLES':
        scene.cycles.samples=14
        scene.cycles.max_bounces=4
        scene.cycles.use_denoising=False
    scene.render.resolution_x=780;scene.render.resolution_y=660
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Studio')
    scene.world.color=(.075,.095,.12)
    scene.view_settings.view_transform='AgX'
    def aim(obj,position):
        obj.location=position
        obj.rotation_euler=(Vector((0,0,.238))-obj.location).to_track_quat('-Z','Y').to_euler()
    for i,(position,power,rgb,width,height) in enumerate([
            ((-.44,-.57,.75),11,(1,.89,.74),.32,.72),
            ((.45,-.57,.53),5,(.72,.93,1),.11,.63),
            ((.3,.44,.82),14,(1,.77,.55),.58,.25),
            ((-.56,.38,.46),7,(.64,.86,1),.33,.48)]):
        light=bpy.data.lights.new(str(i),'AREA')
        light.energy=power;light.color=rgb;light.shape='RECTANGLE'
        light.size=width;light.size_y=height
        o=bpy.data.objects.new(str(i),light);scene.collection.objects.link(o)
        aim(o,position)
    bpy.ops.mesh.primitive_plane_add(size=50,location=(0,0,-.0002))
    floor=bpy.context.object
    mat=bpy.data.materials.new('Floor')
    mat.diffuse_color=(.025,.032,.04,1)
    floor.data.materials.append(mat)
    camera=bpy.data.cameras.new('Studio')
    scene.camera=bpy.data.objects.new('Studio',camera)
    scene.collection.objects.link(scene.camera)
    camera.type='ORTHO';camera.ortho_scale=.79
    for title,loc in [('hero',(.781,-1.468,.593)),('front',(0,-1.5,.24)),('side',(1.5,0,.24)),('back',(0,1.5,.24))]:
        aim(scene.camera,loc)
        scene.render.filepath=str(opt.renders.resolve()/(title+'.png'))
        bpy.ops.render.render(write_still=True)

