"""Generate the repeatable 6 m underwater optical field for the B-03 river bed."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

n=768
rng=np.random.default_rng(9845616)
def band(w):
 a=gaussian_filter(rng.standard_normal((n,n)), w,mode='wrap')
 return (a-a.mean())/a.std()
x,y=np.meshgrid(np.arange(n)/n,np.arange(n)/n)
# Two periodic perturbation fields move the projected beam on the riverbed.
r=band(24)*.65+band(11)*.36+band(5)*.21
g=band(29)*.64+band(10)*.35+band(5)*.19
px=(x+.014*r+.006*band(9)+.001*band(3))%1
py=(y+.016*g+.004*band(10)+.001*band(3))%1
sites=np.stack([np.arange(10),np.arange(10)])
gridx,gridy=np.meshgrid(sites[0],sites[1])
sites=np.column_stack([gridx.ravel(),gridy.ravel()])*.1
vor=cKDTree((sites+.033*rng.standard_normal((100,2)))%1., boxsize=1)
a,b=vor.query(np.stack([px,py],axis=-1),k=2)[0].transpose(2,0,1)
d=np.maximum(0,b-a)
line=(.58*np.exp(-d*390)+.34*np.exp(-d*80)+.16*np.exp(-d*33))
line*=np.clip(.56+.4*band(36)+.12*band(10),.11,1.26)
grain=band(12)*.33+band(5)*.31+band(2)*.43+band(.8)*.45+band(.2)*.31
field=np.stack([.5+r*.19,.5+g*.19,line,.5+grain*.22],axis=2)
Image.fromarray(np.clip(255*field,0,255).astype('uint8')).save(Path(__file__).with_name('bed_field.png'))
