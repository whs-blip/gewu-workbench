"""Rebuild the B-03 Blender source, vertex AO and compressed glTF using only local inputs."""
from pathlib import Path
from tempfile import TemporaryDirectory
from math import sqrt,cos,sin,pi,radians
import argparse,hashlib,os,json,subprocess,sys,struct,time
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

parser=argparse.ArgumentParser()
parser.add_argument('--no-draco',action='store_true',help='inspect an uncompressed build')
parser.add_argument('--renders',type=Path)
opt=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
root=Path(__file__).resolve().parent
def log(*msg):print('B03',*msg,flush=True)
start=time.monotonic()
with TemporaryDirectory() as work:
    cmd=['node','--no-warnings','--experimental-loader',str(root/'resolver.mjs'),str(root/'geometry.mjs'),work]
    subprocess.run(cmd,cwd=root,check=True)
    spec=json.loads((Path(work)/'parts.json').read_text())
    raw=(Path(work)/'parts.bin').read_bytes()
mats=spec['materials']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1.
slots={}
for key,card in mats.items():
    m=bpy.data.materials.new(key)
    m.use_nodes=True
    m.use_backface_culling=not card['both']
    color=card['color']+[card['opacity']]
    m.diffuse_color=color
    s=m.node_tree.nodes.get('Principled BSDF').inputs
    for name,val in [('Base Color',color),('Roughness',card['roughness']),('Metallic',card['metalness']),
                     ('Emission Color',card['emissive']+[1.]),('Emission Strength',card['strength']),('Alpha',card['opacity'])]:
        s[name].default_value=val
    slots[key]=m

def array(d,k,stride,count=None,dt='<f4'):
    count=d['count'] if count is None else count
    a=np.frombuffer(raw,dtype=dt,count=count*stride,offset=d[k]).reshape(-1,stride)
    if not np.isfinite(a).all():raise ValueError((d['name'],k))
    return a
def rotate(v):return v[:,[0,2,1]]*np.array([1,-1,1],dtype=np.float32)
def link(obj):scene.collection.objects.link(obj);return obj
groups={}
parts=[]
allpos=[];alltri=[]
count=0
for d in spec['entries']:
    layer=d['layer']
    if layer not in groups:groups[layer]=link(bpy.data.objects.new(layer,None))
    p=rotate(array(d,'p',3))
    offset={'Reef':(.1,-1.38,0.),'Lantern':(-2.39,-.12,.72)}.get(layer,(0.,0.,0.))
    groups[layer].location=offset
    n=rotate(array(d,'n',3))
    f=array(d,'index',3,d['triangles'],'<u4')
    uv=array(d,'uv',2)
    rgb=array(d,'color',3) if d['color'] is not None else np.ones_like(n)
    assert f.max()<len(p) and np.all(rgb>=0),d['name']
    area=np.linalg.norm(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),axis=1)*.5
    valid=area>1e-12
    if not valid.all():
        log('remove zero-area source triangles',d['name'],int((~valid).sum()))
        f=f[valid]
    normalLength=np.linalg.norm(n,axis=1)
    n[normalLength<.1]=[0.,0.,1.]
    n/=np.linalg.norm(n,axis=1)[:,None]
    mesh=bpy.data.meshes.new(d['name'])
    mesh.from_pydata(p.tolist(),[],f.tolist())
    if mesh.validate(verbose=False):raise RuntimeError('invalid topology '+d['name'])
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',np.ones(len(f),dtype=bool))
    mesh.normals_split_custom_set_from_vertices(n.tolist())
    mesh.uv_layers.new(name='UVMap').data.foreach_set('uv',uv[f].ravel())
    mesh.materials.append(slots[d['material']])
    obj=link(bpy.data.objects.new(d['name'],mesh))
    obj.parent=groups[layer]
    p=p+np.array(offset,np.float32)
    allpos.append(p)
    alltri.append(f+count)
    count+=d['count']
    parts.append((obj,p,n,rgb,f))
bpy.context.view_layer.update()
points=np.vstack(allpos);faces=np.vstack(alltri)
log('geometry',len(points),len(faces),'time',time.monotonic()-start)
assert len(groups)==4
tree=BVHTree.FromPolygons(points.tolist(),faces.tolist(),all_triangles=True)
rays=12
coords=[]
for i in range(rays):
    t=(i+.5)/rays
    a=i*pi*(3-sqrt(5))
    coords.append(Vector((sqrt(t)*cos(a),sqrt(t)*sin(a),sqrt(1-t))))
ao=bytearray()
lookup={}
up=Vector((0,0,1))
radius=.23
for obj,p,n,rgb,f in parts:
    mesh=obj.data
    record=dict(start=len(ao),count=len(p),triangles=len(f),layer=obj.parent.name,material=mesh.materials[0].name)
    lookup[obj.name]=record
    for xyz,axis in zip(p.tolist(),n.tolist()):
        normal=Vector(axis)
        origin=Vector(xyz)+normal*.00046
        spin=up.rotation_difference(normal)
        loss=0.
        for v in coords:
            distance=tree.ray_cast(origin,spin@v,radius)[3]
            if distance is not None:loss+=(1.-distance/radius)**1.4
        ao.append(round(255*(1.-.79*loss/rays)))
    factor=np.frombuffer(ao,dtype='uint8',offset=record['start']).astype(np.float32)/255.
    color=np.ones((len(p),4),np.float32)
    color[:,:3]=np.clip(rgb*factor[:,None],0.,1.)
    attr=mesh.color_attributes.new(name='BakedShade',type='FLOAT_COLOR',domain='POINT')
    mesh.color_attributes.active_color=attr
    attr.data.foreach_set('color',color.ravel())
    log(obj.name,len(p),round(time.monotonic()-start,1))
(root/'vertex-ao.bin').write_bytes(ao)
del tree

# glTF coordinates are converted by Blender. Preserve linear colour, UV seams
# and primitive names. Inject already compressed maps to avoid a second transcode.
glb=root/'river_boat.glb'
kwargs=dict(filepath=str(glb),export_format='GLB',export_yup=True,export_tangents=True,export_animations=False,
            export_cameras=False,export_lights=False,export_apply=False)
props=bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
if 'export_vertex_color' in props:kwargs.update(export_vertex_color='ACTIVE')
if 'export_active_vertex_color_when_no_material' in props:kwargs.update(export_active_vertex_color_when_no_material=True)
if 'export_all_vertex_colors' in props:kwargs.update(export_all_vertex_colors=True)
if not opt.no_draco and 'export_draco_mesh_compression_enable' in props:
    kwargs.update(export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,
                  export_draco_position_quantization=16,export_draco_normal_quantization=12,
                  export_draco_texcoord_quantization=14)
bpy.ops.export_scene.gltf(**kwargs)
def read_glb():
    content=glb.read_bytes()
    jsize=struct.unpack_from('<I',content,12)[0]
    return json.loads(content[20:20+jsize]),bytearray(content[28+jsize:])
doc,buf=read_glb()
doc['textures']=[];doc['images']=[]
for collection in ('extensionsUsed','extensionsRequired'):
    if 'EXT_texture_webp' not in doc.setdefault(collection,[]):doc[collection].append('EXT_texture_webp')
tracks={}
def index_of(key):
    if key not in tracks:
        b=(root/'textures'/(key+'.webp')).read_bytes()
        view=dict(buffer=0,byteOffset=len(buf),byteLength=len(b))
        doc['bufferViews'].append(view)
        buf.extend(b);buf.extend(b'\0'*(-len(buf)%4))
        doc['images'].append(dict(name=key,bufferView=len(doc['bufferViews'])-1,mimeType='image/webp'))
        tracks[key]=len(doc['textures'])
        doc['textures'].append(dict(extensions={'EXT_texture_webp':dict(source=len(doc['images'])-1)}))
    return {'index':tracks[key]}
for record in doc['materials']:
    k=record['name'];card=mats[k];tile=card['tile']
    record['doubleSided']=card['both']
    if card['opacity']!=1:record['alphaMode']='BLEND'
    pbr=dict(baseColorFactor=card['color']+[card['opacity']],roughnessFactor=card['roughness'],metallicFactor=card['metalness'])
    if tile:
        pbr.update(baseColorTexture=index_of(tile+'-color'),metallicRoughnessTexture=index_of(tile+'-surface'))
        record['normalTexture']=dict(**index_of(tile+'-normal'),scale=card['normal'])
    record['pbrMetallicRoughness']=pbr
doc['buffers'][0]['byteLength']=len(buf)
s=json.dumps(doc,separators=(',',':')).encode()
s+=b' '*(-len(s)%4)
glb.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(s)+len(buf),len(s),b'JSON')+s+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
if not opt.no_draco and 'KHR_draco_mesh_compression' not in doc['extensionsUsed']:
    compressor=Path(os.environ.get('BOAT_COMPRESSOR',root/'compress.mjs')).resolve()
    subprocess.run(['node',str(compressor),str(glb)],check=True)
doc,buf=read_glb()
compressed='KHR_draco_mesh_compression' in doc.get('extensionsUsed',[])
for m in doc['meshes']:
    for prim in m['primitives']:
        assert set(['POSITION','NORMAL','COLOR_0','TEXCOORD_0'])<=set(prim['attributes']),m['name']
        if not opt.no_draco:assert 'KHR_draco_mesh_compression' in prim['extensions'],m['name']
assert set(lookup.keys())<=set(n['name'] for n in doc['nodes'])
log('glb',glb.stat().st_size,compressed)

# Authoring shader graph. The shipped blend packs each local texture once.
for key,m in slots.items():
    card=mats[key]
    tile=card['tile']
    graph=m.node_tree
    shader=graph.nodes.get('Principled BSDF')
    def node(kind,x,y):
        nd=graph.nodes.new('ShaderNode'+kind)
        nd.location=(x,y)
        return nd
    def sample(name,y):
        image=bpy.data.images.load(str(root/'textures'/(tile+'-'+name+'.webp')),check_existing=True)
        if name!='color':image.colorspace_settings.name='Non-Color'
        tex=node('TexImage',-1240,y)
        tex.image=image
        return tex.outputs['Color']
    def feed(src,dst):graph.links.new(src,dst)
    def product(src,factor,x,y):
        m=node('Math',x,y);m.operation='MULTIPLY';m.inputs[1].default_value=factor
        feed(src,m.inputs[0]);return m.outputs[0]
    shade=node('VertexColor',-910,730)
    shade.layer_name='BakedShade'
    multiply=node('MixRGB',-655,665)
    multiply.blend_type='MULTIPLY';multiply.inputs[0].default_value=1.
    multiply.inputs[1].default_value=card['color']+[1.]
    feed(shade.outputs['Color'],multiply.inputs[2])
    base=multiply.outputs[0]
    if tile:
        pigment=node('MixRGB',-350,575)
        pigment.inputs[0].default_value=1.;pigment.blend_type='MULTIPLY'
        feed(base,pigment.inputs[1]);feed(sample('color',480),pigment.inputs[2])
        base=pigment.outputs[0]
        sep=node('SeparateColor',-925,145);feed(sample('surface',145),sep.inputs[0])
        feed(product(sep.outputs[1],card['roughness'],-680,85),shader.inputs['Roughness'])
        feed(product(sep.outputs[2],card['metalness'],-440,-55),shader.inputs['Metallic'])
        norm=node('NormalMap',-695,-230);norm.inputs['Strength'].default_value=card['normal']
        feed(sample('normal',-230),norm.inputs['Color'])
        feed(norm.outputs['Normal'],shader.inputs['Normal'])
    feed(base,shader.inputs['Base Color'])
scene.world=bpy.data.worlds.new('Mist')
scene.world.color=(.048,.094,.116)
scene.view_settings.view_transform='AgX'
scene.render.resolution_x=1280;scene.render.resolution_y=680;scene.render.resolution_percentage=100
scene.render.engine='CYCLES';scene.cycles.samples=28;scene.cycles.use_denoising=False
def aim(obj,position,target=(-.35,-.25,.44)):
    obj.location=position
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
for idx,(where,power,size,col) in enumerate([
    ((-3,-4,6),380,4,(.86,.94,1.)),((3,2,4),480,4,(.48,.7,1.)),
    ((2,-5,0),45,4,(.70,.84,1.)),((-2.206,-.19,.38),2.25,.23,(1.,.54,.175))]):
    lamp=bpy.data.lights.new('Studio_%d'%idx,'AREA')
    lamp.energy=power;lamp.size=size;lamp.color=col
    aim(link(bpy.data.objects.new(lamp.name,lamp)),where,(-1.93,-.26,.31) if idx==3 else (0,0,.36))
camdata=bpy.data.cameras.new('StudyLens');camdata.sensor_fit='VERTICAL'
camera=link(bpy.data.objects.new('StudyCamera',camdata));scene.camera=camera
camdata.angle=radians(26)
aim(camera,(-.21,-8.97,2.48))
bpy.ops.file.pack_all()
blend=root/'river_boat.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True,relative_remap=True)
def stamp(path):
    return dict(path=path.relative_to(root).as_posix(),bytes=path.stat().st_size,sha256=hashlib.sha256(path.read_bytes()).hexdigest())
manifest=dict(scene='RiverBoat',authoring='Blender '+bpy.app.version_string,unit='m',up='Y',
              length=4.60,beam=1.08,layers=list(groups),triangles=len(faces),vertices=len(points),
              ao=dict(format='u8 linear, one value per original vertex',samples=rays,radius=radius),
              draco=compressed,meshes=lookup,tiles=sorted(set(t['tile'] for t in mats.values() if t['tile'])),
              files=[stamp(f) for f in [blend,glb,root/'vertex-ao.bin',*sorted((root/'textures').glob('*.webp'))]])
(root/'asset-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
log('complete',len(faces),'triangles',round(time.monotonic()-start,1),'s')
if opt.renders:
    opt.renders.mkdir(parents=True,exist_ok=True)
    scene.cycles.samples=4
    for name,where,target in [
        ('side',(-.23,-7.17,1.66),(-.35,0,.44)),('back',(.02,7.17,1.66),(-.35,0,.44)),
        ('top',(-.35,-.001,7.3),(-.35,0,.44)),('lamp',(-3.24,-.86,.46),(-2.39,-.12,.38)),
        ('angler',(-1.62,-2.76,1.64),(-.36,0,.667)),('reef',(.02,-2.57,.54),(.13,-1.38,.12))]:
        aim(camera,where,target)
        scene.render.filepath=str(opt.renders.resolve()/(name+'.png'))
        bpy.ops.render.render(write_still=True)
