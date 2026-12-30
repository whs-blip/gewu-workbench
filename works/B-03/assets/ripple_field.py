"""Offline synthesis. python -m pip install numpy scipy pillow"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
D=Path(__file__).resolve().parent
rng=np.random.default_rng(230507)
def texture():
    # Spectral ripples, with shorter longitudinal waves than transverse waves.
    n=1024
    def band(a,b):
        m=rng.standard_normal((n,n))
        m=gaussian_filter(m,(a,b),mode='wrap')
        return (m-m.mean())/m.std()
    h=band(22,56)+.53*band(7,18)+.16*band(2.5,6)+.038*band(.85,2.3)+.009*band(.26,.72)
    z,x=np.gradient(h)
    d=band(30,41)*.58+band(10,12)*.32+band(5,5)*.23+band(2,2)*.15+band(.6,.6)*.12
    rng2=band(.45,1.1)
    data=np.stack([x/x.std(),z/z.std(),d,rng2],axis=2)
    Image.fromarray(np.clip(128+data*43,0,255).astype('uint8')).save(D/'ripples.png')
if __name__=='__main__': texture()
