from pathlib import Path
import os,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
os.chdir(Path(__file__).parent)
n=1536
rng=np.random.default_rng(1540)
def noise(r):
 a=gaussian_filter(rng.normal(size=(n,n)).astype('float32'),r,mode='wrap')
 return a/a.std()
grain=noise(.42);fine=noise(1.3);patch=noise(41);cloud=noise(8)
verdigris=np.clip((.54*patch+.32*cloud+.22*fine+.14*grain-.21)*1.04,0,1)
v=10.2*grain+5.6*fine+5.5*cloud+6*patch
def write(f,c):Image.fromarray(np.clip(c,0,255).astype('uint8')).save(f+'.webp',quality=91)
write('bronze',[81,81,67]+verdigris[:,:,None]*[-15.,5.,4.]+v[:,:,None])
rough=np.clip(145+70*verdigris+v,50,252)
write('pitting',rough)
