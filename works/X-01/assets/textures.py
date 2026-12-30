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
save('mask',[30,89,72],grain(.44)*5+grain(7)*2.4+grain((.6,32))*2.2)
save('lime',[233,191,131],grain((.67,13))*6+grain((4,150))*7+grain(.7)*3)
save('nickel',[183,183,177],grain((.6,28))*8+grain(6)*2)
# cast-in-place formwork, four ties per panel with a shallow recessed lip
x,y=np.meshgrid(np.arange(n),np.arange(n))
d=np.hypot((x%256)-128,(y%512)-256)
v=grain(.52)*6+grain(3)*4+grain(13)*4+grain(62)*4+grain((54,1))*2
v+=np.where(((x%512)<2)|((y%1024)<2),-48,0)
v+=np.where(d<6,-69,np.where(d<9,12*np.sin(y/5)-9,0))
v+=np.where(grain(.85)>2.45,-30,0)
save('stone',[164,160,152],v)
save('cast',[176]*3,v*.44)
chips=grain(1)*8+grain(.4)*9+grain(3)*6
for j in [1.3,2.3,4.]:
 field=grain(j)
 chips+=np.where(field>1.6,41,np.where(field<-1.63,-32,0))
save('floor',[103,103,100],chips*.46+grain(35)*3)
save('polish',[136]*3,chips*.31)
