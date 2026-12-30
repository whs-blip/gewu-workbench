"""Sponge city. Build the original periodic WebP PBR maps with Python, NumPy, SciPy and Pillow."""
from pathlib import Path
from time import perf_counter
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from PIL import Image

out=Path(__file__).resolve().parent/'textures'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(2702)
F=np.float32
T=2*np.pi
def setup(n):
    global size,x,y
    size=n
    y,x=np.mgrid[:n,:n].astype(F)/n

def grain(nx,ny=None):
    ny=ny or nx
    g=rng.standard_normal((ny,nx),dtype=F)
    if (nx,ny)!=(size,size):
        g=ndi.zoom(g,(size/ny,size/nx),order=3,mode='grid-wrap',grid_mode=True)
    return g/np.maximum(g.std(),.00001)

def fields(n,u=None,v=None):
    u=x if u is None else u
    v=y if v is None else v
    tree=cKDTree(rng.random((n,2)),boxsize=1.)
    first,delta,tone=[np.empty_like(x) for _ in range(3)]
    vals=rng.uniform(-1,1,n)
    for j in range(0,size,96):
        r=slice(j,j+96)
        coords=np.stack([u[r],v[r]],axis=-1).astype(np.float64)%1
        d,i=tree.query(coords,k=2,workers=2)
        first[r]=d[...,0]*np.sqrt(n)
        delta[r]=(d[...,1]-d[...,0])*np.sqrt(n)
        tone[r]=vals[i[...,0]]
    return first,delta,tone

def save(name,color,rough,height,strength,metal=1):
    def emit(kind,channels,quality):
        packet=np.stack(np.broadcast_arrays(*channels),axis=-1)
        rgb=np.clip(packet*255+.5,0,255).astype(np.uint8)
        Image.fromarray(rgb).save(out/(name+'-'+kind+'.webp'),quality=quality,method=4)
    emit('color',color if isinstance(color,list) else [color]*3,87)
    emit('surface',[np.ones_like(x),rough,metal],83)
    dx=(np.roll(height,1,1)-np.roll(height,-1,1))*strength
    dy=(np.roll(height,-1,0)-np.roll(height,1,0))*strength
    f=.5/np.sqrt(1+dx*dx+dy*dy)
    emit('normal',[.5+dx*f,.5+dy*f,.5+f],91)
    print(name,size,'elapsed %.2f s'%(perf_counter()-start),flush=True)

def sat(v):return np.clip(v,0,1)
def blur(v,w):return ndi.gaussian_filter(v,w,mode='wrap')
start=perf_counter()
setup(1024)
# Shale: intersect two joint families with a folded cleavage plane.
fracture=grain(5)*.012+grain(26)*.002+grain(129)*.001
v=y+fracture+.015*np.cos(T*(x-y))
# Oblique, tightly spaced planar cleavage through blockier joints.
d,delta,tone=fields(44,x+v,x+2*v)
breaks=np.exp(-delta/.04)
side=(2*y+x+fracture*1.7)*6
shelves=side-np.floor(side)
step=.15*shelves-.28*sat(1-12*shelves)
flakes=grain(61)*.022+grain(8,164)*.018+grain(411)*.026+grain(size)*.025
h=blur(.27*tone+.18*sat(delta*5)-breaks*.29+step,.8)+flakes+.065*grain(13)
col=.722+.22*tone-.46*breaks+.94*step+.67*flakes+grain(30)*.038+grain(size)*.062
oxide=sat(grain(12,49)-1.35)*.13
save('shale',[col+oxide,col+.42*oxide,col],.85+.12*grain(28)-.14*tone,h,3.4)

# Wet road. Small angular grains and interrupted cracks under a low roughness film.
fine=grain(size)
stones=grain(412)*.47+grain(127)*.29+grain(627)*.15
cracks=fields(17,x+.004*grain(38)+.01*grain(11),y+.003*grain(27))[1]
joints=np.exp(-cracks/.006)*sat(grain(15)*.55+.42)
salt=sat(stones*2-1.5)
a=.76+.09*stones+fine*.10+grain(9)*.039+salt*.17-.33*joints
h=stones*.23+grain(70)*.016+fine*.036-.36*joints
save('asphalt',[a*.95,a*.99,a],.77+.089*stones+.11*grain(9)+.16*joints,h,.69)

# Angular fractured aggregates and air cavities in porous concrete.
d,delta,tones=fields(1480,x+.002*grain(93),y+.003*grain(71))
pores=sat((.18+tones*.085-d)*19)
small=sat((grain(154)+grain(381)*.48-1.67)*1.8)
grit=grain(340)*.058+grain(size)*.049
h=-pores*.66-small*.19+tones*.057+grit+.04*grain(61)
a=.87+.045*tones-.51*pores-.28*small+1.4*grit+.034*grain(27)
save('pumice',[a,a*.99,a*.972],.81+grit+.15*pores,h,2.2)

# Clay, including conchoidal fracture, hairline drying fissures and small inclusions.
u=x+.012*grain(6)+.002*grain(32)+.001*grain(123)
v=y+.018*grain(7)+.003*grain(42)+.001*grain(159)
d,delta,tones=fields(105,u,v)
cracks=np.exp(-delta/.019)*sat(.35+.82*grain(12))
grits=sat((grain(185)+.35*grain(331)-1.56)*2)
coarse,_,pigments=fields(730,x+.004*grain(32),y+.001*grain(44))
lenses=sat((.148+.105*pigments-coarse)*15)
lumps=grain(26)*.052+grain(83)*.053+grain(208)*.073+grain(471)*.054+grain(size)*.035
h=lumps-.42*cracks+blur(tones*.09-.15*np.exp(-delta/.08)+lenses*.26,.85)+grits*.14
a=.766+.05*tones+lumps*.69-.44*cracks+grain(11)*.019+grain(size)*.036+grits*.105+lenses*(.07+pigments*.19)
save('clay',[a*1.03,a,a*.95],.82+grain(17)*.047+lumps*.13,h,2.26)

# Architectural formwork panels: vertical mineral runoff and scattered pinholes.
stains=.057*grain(13,5)+.021*grain(75,4)+.013*grain(280,16)
grit=grain(480)*.035+grain(size)*.04
holes=sat((grain(293)+.57*grain(92)-2.1)*1.4)
h=grit+stains*.85-holes*.34
a=.89+stains+grit-.29*holes
save('concrete',a,.8+grit+stains,h,1.3)

setup(512)
grain1=grain(size)
a=.84+.08*grain(8)+.036*grain(93)+.064*grain1
h=.15*grain(15)+.053*grain(107)+.071*grain1
save('gravel',[a,a*.99,a*.95],.76+.074*grain(7)+.051*grain1,h,1.22)
h=grain(12)*.16+grain(43)*.12+grain(165)*.073+grain(size)*.071
dust=sat(grain(62)-1.15)*.16
a=.77+.56*h+dust
save('wetSoil',[a,a*.97+dust*.1,a*.91],.73+.29*h,h,2.32)
spots=sat((.67*grain(7)+.35*grain(22)+.25*grain(92)-.78)*2)
grit=.053*grain(348)+.032*grain(8,260)+.029*grain(size)
a=.878+grit-.21*spots+.032*grain(13)
save('iron',[a+.14*spots,a,a-.08*spots],.78+spots*.18+grit,grit+.056*spots,.89,1-.29*spots)

# Leaf sheet and glass. Normals carry vein relief and the impact of water beads.
veins=grain(93,4)*.05+grain(40,8)*.04+grain(7,4)*.032
mid=np.exp(-((x-.5)*50)**2)
a=.82+veins+mid*.13+grain(323)*.023
save('leaf',[a*.985,a,a*.938],.77+veins,.3*veins+.34*mid,.84)
d,delta,tones=fields(680,x,y+.0012*grain(37))
drop=np.sqrt(sat(1-(d/(.109+tones*.069))**2))
streak=sat(grain(117,4)-1.7)*.016
save('glass',.98+streak-.12*drop,.63+.26*drop+streak,drop+.7*streak,1.83)
