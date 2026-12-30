"""Original seamless tiles, deterministic with NumPy, SciPy and Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

out = Path(__file__).resolve().parent / 'textures'
out.mkdir(exist_ok=True)
rng = np.random.default_rng(307)
N=512
y,x=np.mgrid[:N,:N]
def field(y=1,x=None):
    p=rng.standard_normal((N,N))
    if y: p=gaussian_filter(p,(y,x or y),mode='wrap')
    return p/max(np.std(p),1e-6)
def sample(p,yy,xx):
    return map_coordinates(p,[yy,xx],mode='grid-wrap',order=1)
def save(name,H,albedo,roughness):
    def webp(tag,img,lossless=False):
        I=Image.fromarray(np.clip(np.rint(img),0,255).astype('uint8'))
        I.save(out/(name+'-'+tag+'.webp'),quality=94,method=5,lossless=lossless)
    webp('color',albedo)
    d=lambda j:(np.roll(H,-1,j)-np.roll(H,1,j))*.5
    n=np.stack([-d(1),d(0),np.ones_like(H)],axis=-1)
    n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1.e-8)
    webp('normal',127.5+127.5*n,True)
    webp('surface',np.stack([np.ones_like(H)*255,255*roughness,np.ones_like(H)*255],axis=2))
def tint(v,rgb):
    return np.clip(v,0.,1.3)[...,None]*np.asarray(rgb)
def ridge(p,scale=1):return np.maximum(p-scale,0.)
# Board-long fibres with warped latewood and tarred notches.
t=y+5*field(33,56)+1.6*field(8,42)+.35*field(1,10)
streak=sample(field(.52,38),t,x)
pore=sample(field(1.7,37),t,x)
scar=ridge(-streak,1.45)+ridge(-pore,1.8)
fibre=.6*streak+.35*pore+.4*sample(field(.39,5),t,x)
c=.80+.095*field(22)+.10*fibre-.26*scar+.03*field(0)
save('cedar',.35*fibre-.68*scar+.28*pore+.055*field(0),tint(c,[255,241,222]),.69+.05*field(5)+.06*streak-.08*field(20))
stalk=field(.76,14)
p=field(.45,3)
save('reed',.44*stalk+.2*p,tint(.80+.12*stalk+.1*p+.04*field(6),[255,246,225]),.85+.04*field(3)+.05*p)
vein=np.maximum(.8-np.abs(field(14)+field(5)*.25+field(1)*.14)*9,0)
g=field(22)*2+field(7)*1.3+field(2)*.5+field(.6)*.18+vein*.8
save('slate',g,tint(.67+.074*g+.17*vein+.036*field(0),[234,248,255]),.72+.08*field(12)+.04*g)
p=field(1.1)
save('powder',p*.21+field(6)*.45+.11*field(.4),tint(.958+.023*p+.04*field(0),[245,250,255]),.87+.06*field(2))
h=.23*np.sin(np.pi*.5*x)*np.sin(np.pi*.5*y)+.09*field(.4)
save('cloth',h+field(4)*.27,tint(.79+.12*h+.07*field(9)+.03*field(0),[244,250,255]),.86+.03*field(.5))
h=.10*field(2,.4)+.05*field(0)
save('rice',h,tint(.87+.08*field(11)+h,[255,248,228]),.88+.04*field(3))
