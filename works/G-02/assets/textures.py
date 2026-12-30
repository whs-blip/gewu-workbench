"""Original seamless tiles, deterministic with NumPy, SciPy and Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

out = Path(__file__).resolve().parent / 'textures'
out.mkdir(exist_ok=True)
rng = np.random.default_rng(6204)
N=768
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
# Fine sediment and larger continuous bands with chipped pockets.
grain=field(.35)
stain=field(31)
t=y+6.5*field(42,128)+1.3*field(17,72)+.38*field(4,12)
layer=sample(field(1.6,72)+.66*field(5,96),t,x)
pit=np.clip(.72*field(3)+.45*field(.77)+.65*field(11)-1.55,0,.85)
rind=.74*field(16)+.56*field(7)+.4*field(2.3)+.29*field(.85)
split=np.clip(1-18*np.abs(field(25)+.225*field(6)+.04*grain),0,1)
h=.66*rind+.16*layer-.81*pit-.5*split+.13*grain
pigment=np.clip(.872+.056*stain+.062*rind+.065*layer-.15*pit+.052*grain-.052*split,.25,1.)
save('chalk',h,tint(pigment+.039,[255,253,251]),np.clip(.935+.03*field(12)+.029*grain,.85,1))
h=1.42*rind+.85*layer+.25*field(35)-2.4*split+.095*grain
save('marl',h,tint(.818+.102*layer+.093*rind+.059*stain+.039*grain-.166*split,[255,251,242]),np.clip(.953+.063*grain,.815,1))
h=1.62*rind+.56*field(14)-2.2*split+.16*grain
save('limestone',h,tint(.745+.066*stain+.095*rind-.23*split+.063*grain,[247,249,255]),.92+.046*grain)
# Patina on the suspended pulleys and lateral tool marks.
scrape=field(.4,38)
h=.10*grain+.043*scrape-.32*pit+.062*field(4)
corrosion=np.clip(.42*stain+.334*field(8)+.277*field(3)+.27*field(.83)-.41,0,1)
tarnish=tint(.90+.082*field(6)+.065*grain+.053*scrape,[255,247,233])*(1-corrosion[...,None])+tint(.83+.16*grain,[88,250,243])*corrosion[...,None]
save('bronze',h,tarnish,np.clip(.72+.175*field(3)+.54*corrosion+.08*grain,.35,1))

# Dry bark ridges along U (the tangent on each tapered branch).
cambium=y+field(39,95)*9+.87*field(2,11)
ribs=sample(field(3,53)+.32*field(1,11),cambium,x)
rift=np.clip(.34-3.4*np.abs(ribs+.69),0,.4)
h=.47*ribs+.26*field(3,22)-1.4*rift+.085*grain
save('bark',h,tint(.831+.097*ribs+.042*grain-.38*rift,[255,242,229]),np.clip(.925+.035*grain,.65,1))
