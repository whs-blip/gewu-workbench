"""Generate paper, metal patina and char PBR fields from noise at fixed seed."""
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter
from pathlib import Path
import os
os.chdir(Path(__file__).parent)
n=1024
rng=np.random.default_rng(1402)
def grain(s):
 g=gaussian_filter(rng.normal(size=(n,n)),s,mode='wrap')
 return g/g.std()
def save(name,c,v,w=0):
 a=np.clip(c+v[:,:,None]+w,0,255).astype('uint8')
 Image.fromarray(a).save(name+'.webp',quality=91)
noise=grain(.4);paper=grain(14)*3+noise*7+grain((.43,6))*3+grain(4)*2
save('paper',[232,212,174],paper)
p=np.clip(grain(23)*.5+grain(5)*.33+grain(1)*.19-.6,0,1)[:,:,None]
save('oxide',[234,192,127],noise*10+grain((.5,22))*6+grain(12)*13,p*[-185.,-81.,-23.])
save('char',[69,35,22],grain((.4,16))*7+noise*12)
