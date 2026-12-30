"""Add a separate, packed material-study studio to the source .blend. Keep the export in its metric space."""
import bpy, pathlib, math
from mathutils import Vector
root=pathlib.Path(__file__).resolve().parent
scene=bpy.context.scene
scene.name='C-01 · 五器木作'
assert 'duck__walnut' in bpy.data.objects
if 'R2 · 材料审看' in bpy.data.collections:
    raise RuntimeError('请从 build_assets.py 生成的干净文件开始')
group=bpy.data.collections.new('R2 · 材料审看')
scene.collection.children.link(group)
def place(ob):
    for col in list(ob.users_collection):col.objects.unlink(ob)
    group.objects.link(ob)
    return ob
def track(ob,target):ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
def light(name,loc,col,energy,size,target=(0,0,.1),kind='AREA'):
    data=bpy.data.lights.new(name,kind);ob=bpy.data.objects.new(name,data);group.objects.link(ob)
    ob.location=loc;data.energy=energy;data.color=col
    if kind=='AREA':data.shape='DISK';data.size=size;track(ob,target)
    else:data.shadow_soft_size=size
    return ob
def img(file,raw=False):
    i=bpy.data.images.load(str(root/file),check_existing=True)
    if raw:i.colorspace_settings.name='Non-Color'
    if not i.packed_file:i.pack()
    return i
def node(m,typ,x,y):
    n=m.node_tree.nodes.new('ShaderNode'+typ);n.location=(x,y);return n
def pbr(m,texture,rough=None,normal=None,tint=None,emissive=0,offset=None,scale=None,uv='UV'):
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF');bs.location=(120,220)
    link=m.node_tree.links.new
    u=node(m,'TexCoord',-1210,240).outputs[uv]
    if scale or offset:
        tr=node(m,'Mapping',-1000,250);link(u,tr.inputs[0])
        if scale:tr.inputs['Scale'].default_value=scale
        if offset:tr.inputs['Location'].default_value=offset
        u=tr.outputs[0]
    def tex(src,y,raw=False):
        a=node(m,'TexImage',-715,y);a.image=img(src,raw);link(u,a.inputs[0]);return a.outputs[0]
    c=tex(texture,440)
    if tint:
        mul=node(m,'MixRGB',-295,458);mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;mul.inputs[2].default_value=tint
        link(c,mul.inputs[1]);c=mul.outputs[0]
    link(c,bs.inputs['Base Color'])
    if rough:link(tex(rough,109,True),bs.inputs['Roughness'])
    if normal:
        n=node(m,'NormalMap',-306,-154);n.inputs['Strength'].default_value=.59;link(tex(normal,-207,True),n.inputs['Color']);link(n.outputs[0],bs.inputs['Normal'])
    if emissive:link(c,bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=emissive
for name in ['walnut','sable','honey','oak','ebony','wing']:
    mat=bpy.data.materials.get(name)
    if mat:pbr(mat,'wood.webp','rough.webp','grain.webp',tuple(v*.58 for v in mat.diffuse_color[:3])+(1,))
pbr(bpy.data.materials['fabric'],'atelier.webp',normal='silk-weave.webp',scale=(1,.498,1))
pbr(bpy.data.materials['paper'],'paper.webp',tint=(1.,.61,.26,1),emissive=3.6)
for ob in list(scene.objects):
    if 'Core__' in ob.name:ob.hide_render=True;ob.hide_set(True)
def plane(name,pos,w,h,mat,rot=0):
    bpy.ops.mesh.primitive_plane_add(size=1,location=pos,rotation=(rot,0,0))
    o=place(bpy.context.object);o.name=name;o.scale=(w,h,1);o.data.materials.append(mat);return o
board=bpy.data.materials.new('展台木面')
pbr(board,'wood.webp','rough.webp','grain.webp',(.14,.102,.078,1),scale=(4,4,1))
plane('桌面',(0,0,-.054),3,3,board)
back=bpy.data.materials.new('展墙')
pbr(back,'plaster.webp',tint=(.35,.26,.23,1))
plane('墙面',(0,.57,.34),3,1.4,back,math.pi/2)
paper=bpy.data.materials.new('影人')
pbr(paper,'atelier.webp',tint=(1,.57,.215,1),emissive=1.45,scale=(1,.496,1),offset=(0,.503,0))
plane('背投戏幕',(.171,-.004,.164),.192,.114,paper,math.pi/2)
fan=bpy.data.materials.new('泊舟扇面');pbr(fan,'fan.webp',scale=(.853,.845,1),offset=(.073,.077,0),uv='Generated')
bpy.ops.mesh.primitive_circle_add(vertices=128,radius=.101,fill_type='NGON',location=(-.191,.099,.180),rotation=(math.pi/2,0,0))
o=place(bpy.context.object);o.name='绢扇';o.data.materials.append(fan)
bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=.0595,depth=.001,location=(.053,-.15,.0215))
o=place(bpy.context.object);o.name='水面审色'
m=bpy.data.materials.new('水');m.use_nodes=True
bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(.064,.216,.184,1);bs.inputs['Roughness'].default_value=.105;bs.inputs['Metallic'].default_value=.37;o.data.materials.append(m)
# Two adjacent physical diffusers on the inspection surface, sampled visually in this still.
def emit(name,tint,strength):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=tuple(tint)+(1.,);p.inputs['Roughness'].default_value=.48
    p.inputs['Emission Color'].default_value=tuple(tint)+(1.,);p.inputs['Emission Strength'].default_value=strength
    return m
sil=emit('贴壳暗红',(.17,.006,.002),.54)
led=emit('贴壳亮点',(1.,.045,.009),6.5)
paperlight=emit('七毫米青样',(.023,.43,.41),1.9)
plane('对照窗',(.185,-.156,.0416),.070,.055,sil)
plane('匀光窗',(.259,-.156,.0416),.070,.055,paperlight)
for i in range(6):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=10,radius=.00365,location=(.155+.012*i,-.156,.0416))
    spot=place(bpy.context.object);spot.scale=(1,2.55,.16);spot.data.materials.append(led)
cold=emit('朱漆丝绦',(.31,.024,.007),.15)
plane('节气灯笺',(-.048,-.075,.138),.012,.103,cold,math.pi/2)
lamp=light('左上软光',(-.59,-.38,.65),(1,.86,.74),6,.5)
light('边光',(.32,.31,.455),(.88,.88,1),2.8,.4)
light('笼前余光',(-.022,-.102,.092),(1,.43,.11),.125,.048,kind='POINT')
scene.world=bpy.data.worlds.new('室内漫反射');scene.world.use_nodes=True
t=scene.world.node_tree;env=t.nodes.new('ShaderNodeTexEnvironment');env.location=(-490,170);env.image=img('interior.hdr')
t.links.new(env.outputs[0],t.nodes['Background'].inputs[0]);t.nodes['Background'].inputs[1].default_value=.10
cam=bpy.data.cameras.new('工作台全景');ob=bpy.data.objects.new('工作台全景',cam);group.objects.link(ob);scene.camera=ob
ob.location=(.129,-1.13,.481);track(ob,(0,-.04,.104));cam.lens=48;cam.clip_start=.001
scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=True
scene.render.resolution_x=3840;scene.render.resolution_y=2160;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'five.blend'),compress=True)
print('Packed',[(i.name,len(i.packed_files))for i in bpy.data.images if i.source=='FILE'])
