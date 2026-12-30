"""Tileable stone, zinc, bronze, wood and enamel. All fields in linear data except base colour."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image
root=Path(__file__).resolve().parent/'pbr'
root.mkdir(exist_ok=True)
rng=np.random.default_rng(4107)
N=1024
y,x=np.mgrid[0:N,0:N]/N
def field(a,b=None):
    b=b or a
    return map_coordinates(rng.normal(size=(a,b)),[a*y,b*x],mode='grid-wrap',order=3).astype('f')
def save(k,v):
    im=Image.fromarray(np.clip(v*255,0,255).astype('uint8'))
    im.save(root/(name+'-'+k+'.webp'),quality=91,method=5)
for name,c,metal in [('stone',[98,112,112],0),('steel',[69,82,87],.94),('bronze',[194,136,72],.97),('timber',[138,85,44],0)]:
    rock=name=='stone'
    grain=field(550)
    s=field(7)*.52+field(19)*.38+field(55)*.27+field(144)*.26+grain*.15
    streak=field(6,133) if name!='timber' else field(210,8)
    scratch=(field(500,11)>1.99).astype('f')
    wet=np.clip(.52+.29*field(5)+.13*streak+.22*s,0,1)
    oxide=np.clip((s*.69+.24*streak+grain*.09-.45)*2,0,1)
    if rock: oxide*=.44
    color=np.array(c)/255*(1+(.26*s+.084*streak+.04*grain+.23*scratch)[:,:,None])
    surface=[.12,.34,.3] if name=='bronze' else [.38,.185,.082] if metal else [.15,.19,.135]
    save('albedo',(color*(1-oxide[:,:,None])+oxide[:,:,None]*surface)*(1-.22*wet[:,:,None]))
    h=(s+.24*streak+.09*grain-.28*scratch)*(.85 if rock else .23)
    u,v=[(np.roll(h,1,i)-np.roll(h,-1,i)) for i in (1,0)]
    n=np.stack([u,-v,np.ones_like(v)],-1)
    save('normal',.5+.5*n/np.linalg.norm(n,axis=2)[:,:,None])
    save('roughness',np.clip((.68 if rock else .47)-wet*.35+.18*oxide+.07*grain,.13,1))
    save('metallic',metal*(1-oxide*.83))
    save('patina-weather',np.stack([oxide,wet,np.clip(.8+.24*s,0,1)],2))
