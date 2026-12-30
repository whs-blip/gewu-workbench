"""Make tightly packed RGBA texture arrays from the editable exhibition images."""
import os
from pathlib import Path
from PIL import Image
os.chdir(Path(__file__).resolve().parent)
for i in range(21):
    file = Path('../art') / ('type.png' if i==20 else 'ART%d.png'%i)
    with Image.open(file) as im:
        assert im.size == (568,812), file
        Path('tex%d.bin'%i).write_bytes(im.convert('RGBA').tobytes())
