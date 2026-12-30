"""Seeded material synthesis. python3 -m pip install numpy pillow scipy"""
import pathlib,numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image
root=pathlib.Path(__file__).parent
rng=np.random.default_rng(1301)
N=1024
v,u=np.mgrid[0:N,0:N]/N
def noise(x,y,xx=u,yy=v):
    return map_coordinates(rng.normal(size=(y,x)),[yy*y,xx*x],order=3,mode='grid-wrap')
def save(a,file):
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(root/(file+'.webp'),quality=94,method=5)
def normal(g,amt,file):
    a,b=np.gradient(g); n=np.stack([-b*amt,-a*amt,np.ones_like(g)],2)
    save((n/np.linalg.norm(n,axis=2)[:,:,None]+1)*127.5,file)
warp=v+.027*noise(3,4)+.004*noise(7,10)+.001*noise(9,36)
bands=noise(4,25,u,warp)*.55+noise(5,72,u,warp)*.31+noise(23,235,u,warp)*.23
grain=np.sin(warp*339.292+noise(3,12)*1.8)
pore=np.clip(noise(88,516,u,warp)-1.1,0,2)
age=np.maximum(0,noise(9,8)+.46*noise(35,40)-.6)
l=bands*17+grain*4-19*pore+4*noise(503,500)+age*6
save(np.stack([u*0+255,145+14*bands+23*pore-21*age,u*0],2),'patina')
f=noise(390,550)*6+noise(73,71)*3+noise(6,12)*3
save(np.stack([248+f,219+f,174+f],2),'paper')
# Secondary silk thread normals. Primary pigments are supplied in atelier.webp.
weave=np.sin(2*np.pi*v*323)*13+np.cos(2*np.pi*u*241)*7+f
normal(weave,.031,'silk-weave')
