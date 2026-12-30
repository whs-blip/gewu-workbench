"""Periodically warped, crossing joint systems for a metre of schistose granite."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

root = Path(__file__).resolve().parent
rng = np.random.default_rng(20260412)
size = 512
y, x = np.mgrid[:size, :size] / size


def field(radius=0):
    a = rng.standard_normal((size, size))
    if radius:
        a = gaussian_filter(a, radius, mode='wrap')
    return a / a.std()


def joint(a, b, width):
    phase = a*x + b*y + .057*field(28) + .035*field(8) + .014*field(2) + .005*field(0)
    gap = np.abs((phase + .5) % 1. - .5)
    deep = np.exp(-(gap / width)**1.2)
    inner = np.exp(-(gap / (width*.28))**1.5)
    face = np.clip(((phase+.5) % 1. - .5) * 14, -1, 1) * np.exp(-gap*12.)
    strength = np.clip(.558+.38*field(45)+.12*field(12), 0, 1)
    return deep*strength, inner*strength, face*strength


u, v, w = joint(3, -8, .064)
r, s, t = joint(4, 3, .05)
a, b, c = joint(9, -19, .036)
crevice = u + .77*r + .31*a
inner = v + .82*s + .44*b
edge = w + .81*t + .33*c
grain = field(.75)*.46 + field(1.8)*.41 + field(4)*.35 + field(11)*.49 + field(27)*.41
veins = np.maximum(.53 - np.abs(field(11)+.27*field(3))*4., 0)
grain += .84 * veins
height = .69*grain - 4.7*crevice - 1.65*inner - .83*edge
pigment = .693 + .084*grain + .075*field() - .39*crevice - .25*inner + .147*edge + .16*veins
roughness = .76 + .04*grain + .14*crevice + .032*field()


def store(key, array):
    image = Image.fromarray(np.clip(np.rint(array), 0, 255).astype('uint8'))
    image.save(root/('shore-granite-'+key+'.webp'), quality=95, method=4, lossless=key=='normal')


def slope(axis):
    return .5*(np.roll(height, -1, axis)-np.roll(height, 1, axis))


normal = np.stack((-slope(1), slope(0), np.ones_like(y)), axis=2)
normal /= np.linalg.norm(normal, axis=2, keepdims=True)
store('color', pigment[:, :, None]*[234, 241, 244])
store('normal', 127.5+127.5*normal)
store('surface', np.stack((np.ones_like(y), roughness, np.ones_like(y)), axis=2)*255.)
