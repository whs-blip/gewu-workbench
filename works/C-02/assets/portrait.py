"""Blender 5.0.1. Render an independent side view, in mm, or export static PBR GLBs."""
import bpy as b
import math,sys,os
from pathlib import Path
from mathutils import Vector
src=Path(__file__).resolve().parent
os.chdir(src)
mode,out,w,samples=sys.argv[-4:]
bronze='bronze' in mode;scene=b.context.scene
for o in list(b.data.objects):
 if o.name.startswith(('wing','cap')) or o.type!='MESH':b.data.objects.remove(o,do_unlink=True)
def image(f,linear=False):
 im=b.data.images.load(str(src/(f+'.webp')),check_existing=True)
 if linear:im.colorspace_settings.name='Non-Color'
 return im
def newmat(k):
 m=b.data.materials.new('Fu_'+k)
 m.use_nodes=True;tree=m.node_tree;P=tree.nodes.get('Principled BSDF')
 def tex(k,lin=False):
  node=tree.nodes.new('ShaderNodeTexImage');node.image=image(k,lin);return node
 def val(k,v):P.inputs[k].default_value=v
 def link(q,n):tree.links.new(q.outputs[0],P.inputs[n])
 val('Roughness',.39)
 if k in ['heart','walnut','edge']:
  if bronze:
   link(tex('bronze'),'Base Color');val('Metallic',.66);val('Roughness',.54)
   if not mode.endswith('glb'):
    bump=tree.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.24;bump.inputs['Distance'].default_value=.16;tree.links.new(tex('pitting',True).outputs[0],bump.inputs['Height']);link(bump,'Normal')
  else:
   link(tex('wood-toned' if k=='walnut' else 'wood-dark' if k=='heart' else 'char'),'Base Color')
   val('Coat Weight',.16);val('Coat Roughness',.39)
   norm=tree.nodes.new('ShaderNodeNormalMap');norm.inputs['Strength'].default_value=.79
   tree.links.new(tex('nor_gl',True).outputs[0],norm.inputs['Color']);link(norm,'Normal')
 else:
  colors={'gold':(.88,.54,.18),'brass':(.33,.21,.092),'silver':(.75,.715,.61),'onyx':(.008,.006,.004)}
  if bronze:colors.update({'brass':(.131,.115,.072),'silver':(.31,.30,.275),'gold':(.42,.314,.138)})
  val('Base Color',(*colors[k],1))
  val('Metallic',.88 if k!='onyx' else .15);val('Roughness',.32 if k in ['gold','silver'] else .465)
 return m
m={}
for ob in b.data.objects:
 if ob.type!='MESH':continue
 k=ob.name.split('_')[1]
 if k not in m:m[k]=newmat(k)
 ob.data.materials.clear();ob.data.materials.append(m[k])
 if mode.endswith('glb'):
  ob.data.transform(__import__('mathutils').Matrix.Scale(.001,4))
  while len(ob.data.color_attributes):ob.data.color_attributes.remove(ob.data.color_attributes[0])
if mode.endswith('glb'):
 scene.unit_settings.scale_length=1
 b.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_image_format='JPEG',export_jpeg_quality=89,export_vertex_color='NONE',export_draco_mesh_compression_enable=False)
else:
 b.ops.object.camera_add();cam=b.context.object;scene.camera=cam
 yaw=.3047;pitch=.188;S=2.791
 D=Vector((-math.sin(yaw)*math.cos(pitch),-math.cos(yaw)*math.cos(pitch),math.sin(pitch)))
 q=(-D).to_track_quat('-Z','Y');cam.rotation_euler=q.to_euler()
 focus= q@Vector((4/S,165/S,0))
 cam.location=focus+D*414;cam.data.clip_end=4800;cam.data.type='ORTHO';cam.data.ortho_scale=600/S
 b.ops.mesh.primitive_plane_add(size=7000,location=(0,0,-.08))
 floor=b.context.object;floor.data.materials.append(b.data.materials.new('Ground'))
 mat=floor.data.materials[0];mat.use_nodes=True
 p=mat.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.457,.459,.464,1);p.inputs['Roughness'].default_value=.99
 def light(pos,tgt,energy,sz,col,stretch=1):
  b.ops.object.light_add(type='AREA',location=pos);o=b.context.object
  o.data.shape='RECTANGLE';o.data.size=sz;o.data.size_y=sz*stretch;o.data.energy=energy;o.data.color=col
  o.rotation_euler=(Vector(tgt)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
 light((-107,-87,239),(0,0,16),590000,137,(1,.931,.79))
 light((39,117,209),(5,0,82),265000,132,(1,.946,.837),.43)
 light((116,-116,77),(0,0,33),108000,58,(.86,.93,1),1.96)
 light((-116,-186,54),(0,0,48),37000,50,(.93,.97,1),2.7)
 scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.24
 scene.render.engine='CYCLES';scene.cycles.samples=int(samples);scene.cycles.use_denoising=True;scene.cycles.max_bounces=4
 scene.view_settings.view_transform='AgX'
 scene.view_settings.look='AgX - Medium High Contrast'
 scene.render.resolution_x=int(w);scene.render.resolution_y=int(w)*3//4;scene.render.resolution_percentage=100
 scene.render.image_settings.file_format='PNG';scene.render.filepath=out
 b.ops.render.render(write_still=True)
