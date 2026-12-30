"""Original seamless tiles, deterministic with NumPy, SciPy and Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

out = Path(__file__).resolve().parent / 'textures'
out.mkdir(exist_ok=True)
rng = np.random.default_rng(2404)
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
# The five neutral tiles are multiplied by the per-piece colour in linear light.
grain=field(.27)
stain=field(37)
rind=.45*field(19)+.44*field(5)+.33*field(2.6)+.17*field(.92)
fissure=np.clip(1-np.abs(field(29)+.11*field(5)+.03*grain)*24.,0,1)
pit=np.clip(.51*field(2.5)+.38*field(.9)+.45*field(11)-1.12,0,.93)
h=.55*rind-.64*pit-.25*fissure+.125*grain
save('blue',h,tint(.9+.023*stain+.067*rind-.18*pit+.035*grain-.046*fissure,[248,252,255]),np.clip(.942+.036*rind+.038*grain,.74,1))
# Long grain with scattered knots and compression marks. Local X follows the trunk.
t=y+7.4*field(43,94)+1.3*field(17,72)+.38*field(4,12)
r=np.zeros_like(t)
for n in range(5):
    y0,x0=rng.random(2)*N
    dx=(x-x0+N/2)%N-N/2
    dy=(y-y0+N/2)%N-N/2
    q=np.hypot(.33*dx,dy)
    t+=dy*np.exp(-q*q/2600)*1.48
    r+=np.exp(-q*q/490)*(.79+.33*np.sin(.98*q))
layer=sample(field(1.52,126)+.54*field(4,96)+.34*field(.5,29),t,x)
split=np.clip(sample(field(.77,112),t,x)-2.25,0,1)
v=np.clip(.848+.056*stain+.035*rind+.071*layer-.21*r+.029*grain-.17*split,.36,1.)
save('oak',.19*rind+.38*layer-.26*r-.56*split+.06*grain,tint(v,[255,249,239]),np.clip(.912+.032*layer+.025*grain,.7,1))
# Calcium-rich lime plaster. Slightly darker drips and hairline drying fissures.
rain=np.clip(.27*field(98,3.8)+.6*field(85,21)+.34*field(21,1.6)+.12*grain-.6,0,1)
v=.955+.019*rind+.024*stain+.023*grain-.082*pit-.042*fissure-.068*rain
save('lime',.38*rind+.14*field(.9)+.066*grain-.43*pit-.18*fissure,tint(v,[255,254,248]),.95+.027*grain)
h=.92*rind+.33*field(14)-1.26*pit-.96*fissure+.123*grain
save('stone',h,tint(.869+.065*rind+.041*stain-.10*pit-.14*fissure+.038*grain,[253,252,249]),.92+.047*grain)
lamina=sample(field(2.4,90)+.76*field(15,118),y+1.66*field(33,116)+.38*field(6),x)
save('earth',.37*lamina+.7*rind+.19*grain-.86*pit,tint(.819+.074*rind+.071*lamina-.175*pit+.05*grain,[255,246,234]),.95+.041*grain)
