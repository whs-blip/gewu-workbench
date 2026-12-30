"""Blender 5.0.1. Input coordinates in workshop mm. Only local assets."""
import bpy as b, sys, json, math, random, struct, os
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
root=Path(__file__).resolve().parent
os.chdir(root)
parts=json.loads(Path(sys.argv[-1]).read_text())
b.ops.wm.read_factory_settings(use_empty=True)
scene=b.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=.001
scene.unit_settings.length_unit='MILLIMETERS'
def chunks(lst,n):return list(zip(*[iter(lst)]*n))
verts=[]; faces=[]; objs={}
colors=dict(silver=(.63,.57,.43),walnut=(.33,.14,.062),heart=(.15,.05,.02),edge=(.041,.011,.005),brass=(.56,.28,.092),gold=(.89,.53,.183),green=(.023,.23,.18),ivory=(1,.93,.7),onyx=(.008,.007,.004),red=(.46,.032,.009))
colors.update(pcb=(.021,.15,.083),dark=(.018,.02,.028),trace=(.097,.39,.26),porcelain=(.72,.66,.51),socket=(.041,.035,.03),ochre=(.9,.43,.069),jade=(.026,.47,.39),blue=(.021,.065,.143),glass=(.04,.16,.195),copper=(.65,.24,.07))
colors.update(lime=(.82,.56,.276),nickel=(.56,.59,.6))
colors.update(stone=(.42,.4,.377),floor=(.215,.219,.219))
mats={}
for k,c in colors.items():
 m=b.data.materials.new(k);m.diffuse_color=(*c,1);m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Metallic'].default_value=.84 if k in ('gold','silver','brass','nickel') else .02;bs.inputs['Roughness'].default_value=.29 if k in ('gold','green','onyx') else .46
 mats[k]=m
for name,(p,uv,index) in parts.items():
 v=[(x,-z,y) for x,y,z in chunks(p,3)];f=chunks(index,3)
 faces.extend(chunks([x+len(verts) for x in index],3));verts.extend(v)
 mesh=b.data.meshes.new(name);mesh.from_pydata(v,[],f);mesh.update()
 uvs=chunks(uv,2);layer=mesh.uv_layers.new(name='Grain')
 for l in mesh.loops:layer.data[l.index].uv=uvs[l.vertex_index]
 ob=b.data.objects.new(name,mesh);scene.collection.objects.link(ob);objs[name]=ob
 mesh.materials.append(mats[name.split('_')[1]])
 for f in mesh.polygons:f.use_smooth=True
tree=BVHTree.FromPolygons(verts,faces,all_triangles=True)
# Diffuse transfer for a reference window. Average luminance keeps the
# runtime colour temperature independent from the neutral bounce bake.
rho=[]
for obj in objs.values():
 key=obj.data.materials[0].name
 r,g,bl=colors[key]
 Y=.2126*r+.7152*g+.0722*bl
 rho.extend([Y*(.16 if key in ('gold','silver','brass','copper') else .96)]*len(obj.data.polygons))
assert len(rho)==len(faces)
window=Vector((-.62,.32,.78)).normalized()
bounceCount=0
def bounce(hit,norm,idx):
 global bounceCount
 f=norm.dot(window)
 if f<=0. or tree.ray_cast(hit+norm*.039,window,220)[0] is not None:return 0.
 bounceCount+=1
 return rho[idx]*f

dirs=[Vector((math.cos(j*2.399963)*math.sqrt(1-z*z),math.sin(j*2.399963)*math.sqrt(1-z*z),z)) for j in range(24) for z in [(j+.5)/12-1]]
with open('vertex-ao.bin','wb') as fo:
 fo.write(b'FU01');fo.write(struct.pack('<I',len(verts)))
 for ob in objs.values():
  mesh=ob.data;col=mesh.color_attributes.new(name='Bounce',type='FLOAT_COLOR',domain='POINT')
  for v in mesh.vertices:
   n=v.normal;p=v.co+n*.055
   a=w=0.
   for d in dirs:
    dot=d.dot(n)
    if dot<.015:continue
    hit,normal,faceId,dist=tree.ray_cast(p,d,29)
    w+=dot
    if dist is None:a+=dot
    else:
     indirect=bounce(hit,normal,faceId) if normal.dot(d)<0 else 0.
     a+=dot*min(1.,.105+.32*(dist/29)+.78*indirect)
   v0=.24+.76*(a/max(w,.0001))
   col.data[v.index].color=(v0,v0,v0,1)
   x,y,z=v.co
   fo.write(struct.pack('<hhhB',round(x*100),round(z*100),round(-y*100),round(255*v0)))
print('Bake vertices, bounce rays:',len(verts),bounceCount)
scene['bounceRays']=bounceCount
scene['aoDirections']=len(dirs)
b.ops.export_scene.gltf(filepath=str(root/'gewumuseum.glb'),export_format='GLB',export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=16,export_draco_texcoord_quantization=14,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_yup=True)
def img(name):
 im=b.data.images.load(str(root/name),check_existing=True);im.pack();return im
for k in ['walnut','heart','brass','gold','stone','floor']:
 tree=mats[k].node_tree;bs=tree.nodes.get('Principled BSDF')
 def tex(name):
  u=tree.nodes.new('ShaderNodeTexImage');u.image=img(name);return u
 if k in ('floor','stone'):tree.links.new(tex(k+'.webp').outputs[0],bs.inputs['Base Color'])
 if k in ('walnut','heart'):
  mix=tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;mix.inputs[2].default_value=(.86,.62,.46,1) if k=='walnut' else (.32,.21,.15,1)
  tree.links.new(tex('diff.webp').outputs[0],mix.inputs[1]);tree.links.new(mix.outputs[0],bs.inputs['Base Color'])
  norm=tree.nodes.new('ShaderNodeNormalMap');n=tex('nor_gl.webp');n.image.colorspace_settings.name='Non-Color';tree.links.new(n.outputs[0],norm.inputs['Color']);tree.links.new(norm.outputs[0],bs.inputs['Normal'])
 r=tex('rough.webp');r.image.colorspace_settings.name='Non-Color';tree.links.new(r.outputs[0],bs.inputs['Roughness'])
p=mats['pcb'].node_tree
n=p.nodes.new('ShaderNodeTexImage');n.image=img('mask.webp');p.links.new(n.outputs[0],p.nodes.get('Principled BSDF').inputs['Base Color'])
scene.world=b.data.worlds.new('Window');scene.world.use_nodes=True;t=scene.world.node_tree;env=t.nodes.new('ShaderNodeTexEnvironment');env.image=img('room.hdr');t.links.new(env.outputs[0],t.nodes.get('Background').inputs[0])
b.ops.object.camera_add(location=(80,-526,286));cam=b.context.object;cam.rotation_euler=(Vector((94,0,41))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=71;scene.camera=cam
b.ops.object.light_add(type='AREA',location=(-58,-100,180));o=b.context.object;o.data.energy=300000;o.data.size=120;o.data.color=(1,.71,.45)
scene.render.engine='CYCLES';scene.cycles.samples=16
scene.render.resolution_x=1600;scene.render.resolution_y=1200
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(root/'gewumuseum.blend'))
