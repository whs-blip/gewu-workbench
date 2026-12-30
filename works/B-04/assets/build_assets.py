"""Rebuild the B-04 R2 Blender source, vertex AO and compressed glTF using only local inputs."""
from pathlib import Path
from tempfile import TemporaryDirectory
from math import sqrt,cos,sin,pi,radians
import argparse,hashlib,os,json,subprocess,sys,struct,time
import bpy
import numpy as np
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree

parser=argparse.ArgumentParser()
parser.add_argument('--no-draco',action='store_true',help='inspect an uncompressed build')
parser.add_argument('--renders',type=Path)
opt=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
root=Path(__file__).resolve().parent
def log(*msg):print('B04',*msg,flush=True)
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
# Conjugate each local transform through the same axis change as the vertices.
C=np.array([[1.,0,0,0],[0,0,-1.,0],[0,1.,0,0],[0,0,0,1.]],dtype=np.float32)
def convert(matrix):return C@np.array(matrix,np.float32).reshape(4,4).T@C.T
table={a['name']:a for a in spec['nodes']}
layers=[n['name'] for n in spec['nodes'] if not n['parent']]
groups={}
def pose(obj):
    info=table[obj.name]
    if info['parent']:obj.parent=groups[info['parent']]
    obj.matrix_basis=Matrix(convert(info['matrix']).tolist())
for info in spec['nodes']:
    if not info['mesh']:
        g=link(bpy.data.objects.new(info['name'],None))
        g.empty_display_size=.16
        groups[g.name]=g;pose(g)
parts=[]
allpos=[];alltri=[]
count=0
for d in spec['entries']:
    layer=d['layer']
    p=rotate(array(d,'p',3))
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
    pose(obj)
    world=convert(table[obj.name]['world'])
    p=p@world[:3,:3].T+world[:3,3]
    n=n@np.linalg.inv(world[:3,:3])
    n/=np.linalg.norm(n,axis=1)[:,None]
    allpos.append(p)
    alltri.append(f+count)
    count+=d['count']
    parts.append((obj,p,n,rgb,f))
bpy.context.view_layer.update()
points=np.vstack(allpos);faces=np.vstack(alltri)
log('geometry',len(points),len(faces),'time',time.monotonic()-start)
assert set(layers)=={'Foundation','WindowWall','Portico','Tracery'}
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
        occlusion=.47 if obj.name=='Moss' else .73
        ao.append(round(255*(1.-occlusion*loss/rays)))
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
glb=root/'lattice_corridor.glb'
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
    compressor=Path(os.environ.get('CORRIDOR_COMPRESSOR',root/'compress.mjs')).resolve()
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
# Keep a live editable Geometry Nodes array per type in the native file.
# The same parts.js matrices are recreated by the browser, not included twice in the GLB.

counts={}
def assembly(d):
    name=d['name']
    count=d['n']
    counts[name]=count
    p=rotate(array(d,'p',3))
    uv=array(d,'uv',2)
    tris=array(d,'index',3,d['triangles'],'<u4')
    master=bpy.data.meshes.new('Master_'+name)
    master.from_pydata(p.tolist(),[],tris.tolist())
    if master.validate():raise RuntimeError('mesh '+name)
    master.update()
    master.uv_layers.new(name='UVMap').data.foreach_set('uv',uv[tris].ravel())
    source=link(bpy.data.objects.new(master.name,master))
    source.hide_render=True
    source.hide_set(True)
    material=bpy.data.materials.new('PBR_'+name)
    material.use_nodes=True
    material.diffuse_color=d['rgb']+[1.]
    master.materials.append(material)
    graph=material.node_tree
    linknode=graph.links.new
    bsdf=graph.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value=.73
    def shader(kind,x,y):
        n=graph.nodes.new('ShaderNode'+kind)
        n.location=(x,y)
        return n
    def op(mode,src,value,x):
        n=shader('Math',x,-550)
        n.operation=mode
        linknode(src,n.inputs[0])
        if isinstance(value,(float,int)):n.inputs[1].default_value=value
        elif value is not None:linknode(value,n.inputs[1])
        return n.outputs[0]
    tint=shader('Attribute',-1030,470)
    tint.attribute_name='HallTint'
    tint.attribute_type='INSTANCER'
    color=shader('MixRGB',-680,490)
    color.blend_type='MULTIPLY'
    color.inputs[0].default_value=1.
    color.inputs[1].default_value=d['rgb']+[1.]
    linknode(tint.outputs['Color'],color.inputs[2])
    base=color.outputs[0]
    if name in {'barrel','end','pan','rafter','brick'}:
        texture='oak' if name=='rafter' else 'blue'
        def slot(field,y):
            n=shader('TexImage',-1070,y)
            n.image=bpy.data.images[texture+'-'+field+'.webp']
            return n.outputs['Color']
        multiply=shader('MixRGB',-290,470)
        multiply.blend_type='MULTIPLY'
        multiply.inputs[0].default_value=1.
        linknode(base,multiply.inputs[1])
        linknode(slot('color',190),multiply.inputs[2])
        base=multiply.outputs[0]
        channels=shader('SeparateColor',-665,-90)
        linknode(slot('surface',-100),channels.inputs[0])
        linknode(channels.outputs[1],bsdf.inputs['Roughness'])
        norm=shader('NormalMap',-680,-300)
        norm.inputs['Strength'].default_value=.59
        linknode(slot('normal',-397),norm.inputs['Color'])
        linknode(norm.outputs[0],bsdf.inputs['Normal'])
    if name=='leaf':
        uvIn=shader('TexCoord',-1740,-280)
        xy=shader('SeparateXYZ',-1510,-280)
        linknode(uvIn.outputs['UV'],xy.inputs[0])
        angle=op('MULTIPLY',xy.outputs[0],pi,-1290)
        halfwidth=op('MULTIPLY',op('SINE',angle,None,-1070),.44,-860)
        delta=op('SUBTRACT',xy.outputs[1],.5,-590)
        height=op('ABSOLUTE',delta,None,-400)
        alpha=op('LESS_THAN',height,halfwidth,-210)
        linknode(alpha,bsdf.inputs['Alpha'])
    linknode(base,bsdf.inputs['Base Color'])
    # Matrix columns are converted by C M inv(C), including nonuniform scale and handedness.
    transforms=array(d,'matrix',16,count)
    positions=np.empty((count,3),'f')
    rotations=np.empty_like(positions)
    sizes=np.empty_like(positions)
    for i,M in enumerate(transforms):
        loc,q,scale=Matrix(convert(M).tolist()).decompose()
        positions[i]=loc
        rotations[i]=q.to_euler('XYZ')
        sizes[i]=scale
    mesh=bpy.data.meshes.new('Layout_'+name)
    mesh.from_pydata(positions.tolist(),[],[])
    mesh.update()
    for key,data in [('HallRotation',rotations),('HallScale',sizes),('HallTint',array(d,'tints',3,count))]:
        mesh.attributes.new(key,'FLOAT_VECTOR','POINT').data.foreach_set('vector',data.ravel())
    obj=link(bpy.data.objects.new(mesh.name,mesh))
    obj['instance_count']=count
    tree=bpy.data.node_groups.new('Array_'+name,'GeometryNodeTree')
    tree.interface.new_socket(name='Geometry',in_out='INPUT',socket_type='NodeSocketGeometry')
    tree.interface.new_socket(name='Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    def node(kind,x,y):
        n=tree.nodes.new(kind)
        n.location=(x,y)
        return n
    inp=node('NodeGroupInput',-575,260)
    out=node('NodeGroupOutput',290,260)
    data=node('GeometryNodeObjectInfo',-550,130)
    data.inputs['Object'].default_value=source
    arrange=node('GeometryNodeInstanceOnPoints',0,260)
    tree.links.new(inp.outputs[0],arrange.inputs['Points'])
    tree.links.new(data.outputs['Geometry'],arrange.inputs['Instance'])
    for i,field in enumerate(['Rotation','Scale']):
        value=node('GeometryNodeInputNamedAttribute',-315,-90-i*194)
        value.data_type='FLOAT_VECTOR'
        value.inputs['Name'].default_value='Hall'+field
        tree.links.new(value.outputs['Attribute'],arrange.inputs[field])
    tree.links.new(arrange.outputs['Instances'],out.inputs[0])
    modifier=obj.modifiers.new('Instance_'+name,'NODES')
    modifier.node_group=tree
for d in spec['lots']:assembly(d)
log('instance points',counts,sum(counts.values()))
scene.world=bpy.data.worlds.new('Slate')
scene.world.color=(.011,.011,.014)
scene.view_settings.view_transform='AgX'
scene.render.resolution_x=1600;scene.render.resolution_y=900;scene.render.resolution_percentage=100
scene.render.engine='CYCLES';scene.cycles.samples=28;scene.cycles.use_denoising=False
def aim(obj,position,target=(0.,0.,1.45)):
    obj.location=position
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
sun=bpy.data.lights.new('Sun 3800 K','SUN')
sun.color=(1.,.688,.399)
sun.energy=6.5;sun.angle=radians(.64)
aim(link(bpy.data.objects.new(sun.name,sun)),(-sin(radians(32))*cos(radians(30)),cos(radians(32))*cos(radians(30)),sin(radians(30))), (0.,0.,0.))
for idx,(where,power,size,col,target) in enumerate([
    ((6,-4,7),860,8,(.53,.693,1.),(0.,0.,.32)),
    ((-4,-5,2.78),535,9,(.89,.876,.755),(0.,0.,1.41)),
    ((4,4,6),339,4,(1.,.83,.57),(0.,0.,1.65))]):
    lamp=bpy.data.lights.new('Studio_%d'%idx,'AREA')
    lamp.energy=power;lamp.size=size;lamp.color=col
    aim(link(bpy.data.objects.new(lamp.name,lamp)),where,target)
camdata=bpy.data.cameras.new('StudyLens');camdata.sensor_fit='VERTICAL'
camera=link(bpy.data.objects.new('StudyCamera',camdata));scene.camera=camera
camdata.lens=camdata.sensor_height*.5/np.tan(radians(13))
aim(camera,(9,-19.6,7.1),(0,0,1.35))
bpy.ops.file.pack_all()
blend=root/'lattice_corridor.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True,relative_remap=True)
def stamp(path):
    return dict(path=path.relative_to(root).as_posix(),bytes=path.stat().st_size,sha256=hashlib.sha256(path.read_bytes()).hexdigest())
manifest=dict(scene='LatticeCorridor',authoring='Blender '+bpy.app.version_string,unit='m',up='Y',
              width=14.4,depth=5.2,height=4.8,layers=layers,triangles=len(faces),vertices=len(points),
              ao=dict(format='u8 linear, one value per original vertex',samples=rays,radius=radius),
              draco=compressed,meshes=lookup,tiles=sorted(set(t['tile'] for t in mats.values() if t['tile'])),
              defaultInstances=counts,files=[stamp(f) for f in [blend,glb,root/'vertex-ao.bin',*sorted((root/'textures').glob('*.webp'))]])
(root/'asset-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
log('complete',len(faces),'triangles',round(time.monotonic()-start,1),'s')
if opt.renders:
    opt.renders.mkdir(parents=True,exist_ok=True)
    scene.cycles.samples=4
    for name,where,target in [
        ('gallery',(9.,-19.6,7.1),(0.,0.,1.35)),('front',(0.,-21.,3.85),(0.,0.,1.42)),
        ('roof',(1.,-1.37,21.),(0.,0.,1.45)),('window',(-2.77,-3.46,1.55),(-2.8,0.,1.4))]:
        aim(camera,where,target)
        scene.render.filepath=str(opt.renders.resolve()/(name+'.png'))
        bpy.ops.render.render(write_still=True)
