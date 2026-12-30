"""Bake near-field visibility on the four horizontal receivers in the default layouts."""
import pathlib,json,tempfile,subprocess,math
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
here=pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as directory:
    spec=pathlib.Path(directory)/'model.json'
    subprocess.run(['node',str(here/'source.mjs'),str(spec)],check=True)
    src=json.loads(spec.read_text())
rays=[]
for j in range(48):
    a=j*2.39996323
    r=math.sqrt((j+.5)/48)
    rays.append(Vector((r*math.cos(a),math.sqrt(1-r*r),r*math.sin(a))))
def bake(scene,x,y,z,w,h,nx,nz):
    verts=[];indices=[]
    for key,item in src['data'].items():
        label=key.split('__')[0]
        if label.endswith('Core') or (scene==1 and label in ['shelf','bench']):continue
        label={'head':'duck','diffuser':'lamp'}.get(label,label)
        vs=np.reshape(item['p'],(-1,3))+src['positions'][label][scene]
        ix=np.reshape(item['i'],(-1,3));selected=ix[np.max(vs[ix,1],axis=1)>y+.01]
        if not len(selected):continue
        indices.extend((selected+len(verts)).tolist());verts.extend(vs.tolist())
    tree=BVHTree.FromPolygons(verts,indices,all_triangles=True)
    raw=np.zeros((nz,nx))
    for j in range(nz):
        p=Vector((0,y+.22,z+(.5-(j+.5)/nz)*h))
        for i in range(nx):
            p.x=x+((i+.5)/nx-.5)*w
            total=0.
            for v in rays:
                d=tree.ray_cast(p,v,119)[-1]
                if d is not None:total+=(1-d/119)**1.6
            raw[j,i]=min(1,total*1.44/len(rays))
    # A separable tent filter smooths the discrete light samples.
    for k in [0,1]:
        e=np.pad(raw,((1,1),(0,0)) if k==0 else ((0,0),(1,1)),mode='edge')
        raw=(2*raw+e.take(range(raw.shape[k]),axis=k)+e.take(range(2,raw.shape[k]+2),axis=k))/4
    print('Receiver',nx,nz,raw.mean(),flush=True)
    return np.round(raw*255).astype('uint8').tobytes()
out=bytearray()
for layout in [(0,0,0,36,681,390,682,390),(0,-195,91,-30,243,219,330,290),(0,181,83,-39,266,210,356,280),(1,0,0,0,820,570,570,390)]:
    out+=bake(*layout)
(here/'receiver-ao.bin').write_bytes(out)
