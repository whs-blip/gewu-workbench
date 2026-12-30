"""Rebuild the tileable PBR maps. Run with Python 3, NumPy, SciPy and Pillow."""
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from PIL import Image

out = Path(__file__).resolve().parent / "textures"
out.mkdir(exist_ok=True)
rng = np.random.default_rng(8603)
F = np.float32
TAU = np.pi*2


def grain(width, height=None):
    shape = (width if height is None else height, width)
    tile = rng.standard_normal(shape, dtype=F)
    if shape != (size,size):
        tile = ndi.zoom(tile,(size/shape[0],size/shape[1]),order=3,mode="grid-wrap",grid_mode=True)
    return tile/tile.std()


def save(name, albedo, rough, height, scale):
    def write(kind, channels, quality):
        maps = np.stack(np.broadcast_arrays(*channels),axis=2)
        pixels = np.clip(maps*255+.5,0,255).astype(np.uint8)
        Image.fromarray(pixels).save(out / f"{name}-{kind}.webp",quality=quality,method=5)
    albedo = albedo if isinstance(albedo,list) else [albedo]*3
    write("color", albedo, 91)
    # G is relative roughness, scaled at runtime by the inspector's absolute setting.
    write("surface", [np.ones_like(rough),rough,1], 88)
    dx = (np.roll(height,1,1)-np.roll(height,-1,1))*scale
    dy = (np.roll(height,-1,0)-np.roll(height,1,0))*scale
    norm = .5 / np.sqrt(1+dx**2+dy**2)
    write("normal",[.5+dx*norm,.5+dy*norm,.5+norm],94)


def cracks(density):
    # Distance difference between the nearest two mineral nucleation sites.
    points = rng.random((density,2))
    tree = cKDTree(points,boxsize=1)
    xx = (x + .0035*grain(19)+.0007*grain(70)+.00018*grain(260))%1
    yy = (y + .004*grain(17)+.001*grain(60)+.00021*grain(260))%1
    edge = np.empty_like(x)
    for i in range(0,size,128):
        d,_ = tree.query(np.stack([xx[i:i+128], yy[i:i+128]],axis=2), k=2,workers=2)
        edge[i:i+128] = (d[...,1]-d[...,0])*size
    return np.exp(-edge**2/3.8)


size = 2048
y,x = np.mgrid[:size,:size].astype(F)/size
fine = np.clip(.5+.25*grain(8),0,1)*cracks(780)
network = cracks(148)+.62*fine
cloud = grain(9)*.017+grain(35)*.009
speck = np.maximum(0,grain(size)-2.0)
rings = grain(4,153)
ice = .943+cloud+.006*rings-.15*network-.048*speck
save("glaze",[ice-.026*network+cloud,ice,ice+.008*network],.95+.014*rings-.045*network,
     -.082*network + .035*grain(32) + .0018*grain(size) + .01*rings,.49)

size = 1024
y,x = np.mgrid[:size,:size].astype(F)/size
haze = grain(13)*.56+grain(31)*.34+grain(91)*.12
brush = grain(97,size)
corrosion = np.clip(haze-1,0,.9)
metal = .935+.04*haze+.024*brush
save("alloy",[metal-.42*corrosion,metal,metal+.12*corrosion],
     .897 + brush*.045+corrosion*.22,brush*.008+grain(23)*.04-.3*corrosion,.72)
granite = grain(size)
pits = np.maximum(0,grain(360)-1.6)
vein = grain(7)+.35*grain(22)+.12*grain(109)
base = .86+.044*grain(20)+.092*granite-.245*pits+.1*np.exp(-vein**2*180)
save("basalt",base,.901+.047*granite+.13*pits, -.103*pits+.032*granite+.03*vein,.84)
veins = np.sin(TAU*(32*x+.49*grain(9,4)+.25*grain(12,9)))
fiber = grain(307,17)
wood = .865+.062*veins+.084*grain(53,8)+.053*fiber
save("jujube",[wood,wood+.026*veins,wood+.038*veins],.846+.075*fiber,veins*.019+fiber*.023,.75)
