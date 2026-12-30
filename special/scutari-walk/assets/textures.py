"""Seamless masonry, stone, salt bloom and hand-burnished metal."""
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
    im.save(root/(name+'-'+k+'.webp'),quality=93,method=5)
for name,c,metal in [('brick',[172,79,46],0),('stone',[136,132,121],0),('iron',[61,59,56],.88),('brass',[197,139,69],.86),('glass',[207,222,236],.1)]:
    grain=field(620)
    s=field(6)*.45+field(19)*.27+field(54)*.24+field(137)*.25+grain*.15
    streak=field(6,109)
    scratch=(field(441,6)>2.03).astype('f')
    wet=np.clip(.45+.27*field(4)+.14*streak+.26*s,0,1)
    pock=np.clip((field(210)+.51*grain-1.51)*.88,0,1)
    oxide=np.clip((s*.76+.11*streak+grain*.10+.15*field(94)-.47)*3,0,1)
    glass=name=='glass'
    if name=='brick': oxide*=.84
    if glass:oxide*=.15
    if name=='stone':oxide*=.48
    color=np.array(c)/255*(1+(.38*s+.08*streak+.066*grain+.12*scratch-.48*pock)[:,:,None]*(.12 if glass else 1))
    surface={'brass':[.135,.34,.29],'iron':[.42,.196,.1],'brick':[.71,.59,.45],'stone':[.17,.15,.117],'glass':[.61,.61,.61]}[name]
    save('albedo',(color*(1-oxide[:,:,None])+oxide[:,:,None]*surface)*(1-.19*wet[:,:,None]))
    h=(s+.19*streak+.15*grain-.16*scratch-.63*pock)*(.85 if name=='brick' else .41 if name=='stone' else .08 if glass else .22)
    u,v=[(np.roll(h,1,i)-np.roll(h,-1,i)) for i in (1,0)]
    n=np.stack([u,-v,np.ones_like(v)],-1)
    save('normal',.5+.5*n/np.linalg.norm(n,axis=2)[:,:,None])
    base={'stone':.54,'brick':.85,'iron':.61,'brass':.43,'glass':.23}[name]
    save('roughness',np.clip(base-wet*.31+.15*oxide+.06*grain,.14,1))
    save('metallic',metal*(1-oxide*.83))
    save('patina-weather',np.stack([oxide,wet,np.clip(.8+.24*s,0,1)],2))
