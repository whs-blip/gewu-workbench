"""Rebuild the procedural sky panorama, asphalt normal and wetness. NumPy + Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT=Path(__file__).resolve().parent
rng=np.random.default_rng(484)
def field(w,h,sw,sh):
 v=rng.standard_normal((sh,sw)).astype('f')
 return np.asarray(Image.fromarray(v).resize((w,h),Image.Resampling.BICUBIC))
def store(name,image,quality=95):
 image.save(ROOT/(name+'.webp'),quality=quality,method=5)
def sky():
 w,h=4096,1024
 u,v=np.meshgrid(np.arange(w,dtype='f'),np.arange(h,dtype='f')); v=805-v
 # Cylinder subtends 2*pi, 652 texels per radian, zero on the northern horizon.
 r=np.hypot(u-2157,v-194)
 clouds=sum(field(w,h,36*2**i,21*2**i)*.65**i for i in range(7))
 a=np.clip(v/450,0,1)**.62
 arr=(1-a[...,None])*[94,147,173]+a[...,None]*[6,17,38]
 arr+=np.exp(-(r/166)**1.3)[...,None]*[120,95,73]
 arr+=np.exp(-(r/40)**1.5)[...,None]*[55,55,50]
 arr+=np.exp(-((v-34)/65)**2)[...,None]*[33,18,10]
 arr*=np.where(r<28,1,.86+.18*np.tanh(clouds))[...,None]
 arr[r<28]=np.array([253,250,227])+np.minimum(0,clouds[r<28,None])*6
 arr+=np.clip((-.5-clouds)*.25,0,1)[...,None]*[10,20,27]
 a0=arr[:,0].copy()
 for i in range(80):arr[:,-1-i]=arr[:,-1-i]*i/80+a0*(1-i/80)
 im=Image.fromarray(arr.clip(0,255).astype('B'));d=ImageDraw.Draw(im)
 for i in range(5300):
  x=int(rng.random()*w); y=int(rng.random()*720)
  if r[y,x]<55 or clouds[y,x]<-.45:continue
  val=int(100+155*rng.random());d.point((x,y),(val,val,min(255,val+20)))
  if val>249:d.line((x-1,y,x+1,y),'#c9e1e6')
 for k in range(3):
  level=(field(w,1,42+k*10,1)*20+field(w,1,158,1)*4+field(w,1,732,1)*1.5)[0]
  for x in range(w):
   y=int(min(807,755+k*23+level[x]+np.cos(x*.019)*10))
   d.line((x,y,x,h),['#507790','#36556b','#263e55'][k])
   if k==2 and rng.random()<.22:
    d.point((x,int(rng.uniform(max(795,y),814))),rng.choice(['#ffc389','#86c1cf','#f99960']))
 store('north',im)
def road():
 n=1024
 def noise(freq):return field(n,n,freq,freq)
 base=noise(n)
 f=sum(noise(4*2**i)*.73**i for i in range(8))
 g=np.gradient(.12*base+noise(128)*.12+f*.3)
 puddle=np.clip(f*.38+.63+base*.1,0,1)
 wet=np.stack([127+g[1]*170,127+g[0]*170,puddle*184+68],2)
 store('shore',Image.fromarray(wet.clip(0,255).astype('B')),99)
 shade=(54+10*f+base*14)*(.63+.4*puddle)
 store('tar',Image.fromarray((shade[:,:,None]*[.68,.83,.9]).clip(0,255).astype('B')))
 normal=np.stack([127+g[1]*88,127-g[0]*88,250-12*np.abs(base)],2)
 store('tar-normal',Image.fromarray(normal.clip(0,255).astype('B')))
 store('tar-rough',Image.fromarray((224-147*puddle+base*10).clip(0,255).astype('B')))
if __name__=='__main__':sky();road()
