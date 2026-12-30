"""Blender 5: build metric source from the exact same procedural solids as the web fallback."""
import bpy, os, pathlib, subprocess, tempfile, json, math, struct, hashlib
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
root=pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as d:
    src=pathlib.Path(d)/'data.json'
    subprocess.run(['node',str(root/'source.mjs'),str(src)],check=True)
    spec=json.loads(src.read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
mats={}
for name,(rgb,r,*etc) in spec['surfaces'].items():
    m=bpy.data.materials.new(name);m.use_nodes=True
    c=tuple(((rgb>>k & 255)/255)**2.2 for k in (16,8,0))+(1,)
    m.diffuse_color=c
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=c;bs.inputs['Roughness'].default_value=r;bs.inputs['Metallic'].default_value=etc[0] if etc else 0
    mats[name]=m
def conv(v):return [(a/1000,-c/1000,b/1000) for a,b,c in zip(v[::3],v[1::3],v[2::3])]
groups={};batches=[]
for key,a in spec['data'].items():
    p,ma=key.split('__');family='duck' if p=='head' else 'lamp' if p=='diffuser' else p
    loc=spec['positions'][family.replace('Core','')][0]
    v=conv(a['p']);faces=[tuple(a['i'][k:k+3]) for k in range(0,len(a['i']),3)]
    me=bpy.data.meshes.new(key); me.from_pydata(v,[],faces);me.update()
    ob=bpy.data.objects.new(key,me);scene.collection.objects.link(ob);ob.location=conv(loc)[0]
    ob.data.materials.append(mats[ma])
    uv=me.uv_layers.new(name='UVMap')
    idx=np.array(a['i'],dtype='int32')
    uv.data.foreach_set('uv',np.array(a['u'],dtype='float32').reshape(-1,2)[idx].ravel())
    normals=np.array(a['n']).reshape(-1,3)[:,[0,2,1]]*[1,-1,1]
    me.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
    me.normals_split_custom_set_from_vertices(normals.tolist())
    vs,fs=groups.setdefault(family,([],[]));off=len(vs)
    fs.extend([(x+off,y+off,z+off) for x,y,z in faces]);vs.extend(v)
    batches.append((key,me,idx,v,normals,family))
trees={k:BVHTree.FromPolygons(v,f,all_triangles=True) for k,(v,f) in groups.items()}
# Diffuse transfer sampled at vertices. A warm ceiling and a dark floor bound the room.
dirs=[Vector((math.cos(i*2.399963)*math.sqrt(1-(1-(i+.5)/10)**2),math.sin(i*2.399963)*math.sqrt(1-(1-(i+.5)/10)**2),1-(i+.5)/10)) for i in range(20)]
raw=bytearray(); spans={};cache={}
for name,me,idx,v,normals,fam in batches:
    color=me.color_attributes.new(name='Baked',domain='POINT',type='FLOAT_COLOR')
    ao=[];start=len(raw)
    for pt,nv in zip(v,normals):
        sig=(fam,tuple(round(j*8000) for j in pt),tuple(round(j*16) for j in nv))
        if sig not in cache:
            n=Vector(nv);p=Vector(pt)+n*.00022
            visible=0; total=0; irradiance=0
            for w in dirs:
                a=w.dot(n)
                if a<=0:continue
                h=trees[fam].ray_cast(p,w,.046)[3]
                access=1.0 if h is None else min(1,h/.046)
                total+=a;visible+=a*access;irradiance+=a*(access*(.55+.45*w.z)+.15*(1-access))
            cache[sig]=(visible/max(total,.01),irradiance/max(total,.01))
        ambient,bounce=cache[sig]
        raw.append(round(ambient*255))
        k=.34+.42*ambient+.24*bounce
        ao.extend([k,k*.986,k*.957,1])
    color.data.foreach_set('color',np.array(ao,dtype='float32'))
    me.color_attributes.active_color=color
    spans[name]=[start,len(v)]
(root/'vertex-ao.bin').write_bytes(raw)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'five.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'five.glb'),export_format='GLB',export_yup=True,export_texcoords=True,export_normals=True,export_vertex_color='ACTIVE',export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=15,export_draco_normal_quantization=10,export_draco_texcoord_quantization=14)
binary=(root/'five.glb').read_bytes()
data=json.loads(binary[20:20+struct.unpack_from('<I',binary,12)[0]])
assert all('KHR_draco_mesh_compression' in p['extensions'] and 'COLOR_0' in p['attributes'] for m in data['meshes'] for p in m['primitives'])
manifest={'authoring':bpy.app.version_string,'unit':'m','codec':'KHR_draco_mesh_compression','meshes':len(data['meshes']),'triangleCount':sum(len(a['i'])//3 for a in spec['data'].values()),'ao':'R8 procedural vertices before Draco reordering. COLOR_0 includes ambient and diffuse transfer','aoSpans':spans,'samples':20,'textureSeed':1301}
manifest['files']={p.name:{'size':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}for p in root.iterdir() if p.suffix in ('.bin','.webp','.glb','.blend','.wav')}
(root/'asset-manifest.json').write_text(json.dumps(manifest,indent=2))
print('BUILT',manifest['meshes'])
