"""Original seamless grime/normal/roughness texture for the landmark kit.
No external assets used. Run with Python 3 + Pillow and NumPy."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path
out=Path(__file__).parent
N=512
rng=np.random.default_rng(41372)
def tiled_noise(grid):
    a=rng.random((grid,grid))
    # Wrap interpolation on both axes at every octave.
    x=np.arange(N)*grid/N;i=x.astype(int);t=x-i;t=t*t*(3-2*t)
    yi=i[:,None];xi=i[None,:];ty=t[:,None];tx=t[None,:]
    return (a[yi,xi]*(1-ty)*(1-tx)+a[(yi+1)%grid,xi]*ty*(1-tx)+a[yi,(xi+1)%grid]*(1-ty)*tx+a[(yi+1)%grid,(xi+1)%grid]*ty*tx)
low=tiled_noise(7);mid=tiled_noise(23);fine=tiled_noise(87);grain=rng.random((N,N))
# scratches, pitting and weather streaks carved in a smooth periodic base
scratch=Image.new('L',(N,N));d=ImageDraw.Draw(scratch)
for i in range(220):
    x,y=rng.integers(0,N,size=2);length=int(rng.integers(5,52));dx=int(rng.integers(-2,3));v=int(rng.integers(35,180))
    for ox in (-N,0,N):
      for oy in (-N,0,N):d.line((x+ox,y+oy,x+dx+ox,y+length+oy),fill=v,width=1)
scratch=np.asarray(scratch.filter(ImageFilter.GaussianBlur(.4)))/255
pits=np.maximum(fine-.74,0)*2+rng.random((N,N))*.08
grime=np.clip((.46-low)*.8+(mid-.48)*.24+scratch*.22+pits*.22,0,.7)
# Neutral tint preserves the mesh's material colors, but warm oxidation shows in cavities.
tone=np.clip(244-100*grime+12*(grain-.5),155,252)
albedo=np.stack((tone,np.clip(tone-8*grime,0,255),np.clip(tone-18*grime,0,255)),axis=-1).astype('uint8')
height=.13*mid+.075*fine+.017*grain-.08*scratch-.055*pits
dx=np.roll(height,-1,1)-np.roll(height,1,1);dy=np.roll(height,-1,0)-np.roll(height,1,0)
normal=np.stack((-dx*2.7,dy*2.7,np.ones_like(dx)),axis=-1);normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
normal=(normal*.5+.5)*255
rough=np.clip((.69+.22*grime-.16*mid)*255,0,255).astype('uint8')
Image.fromarray(albedo).save(out/'landmark-albedo.webp',quality=78,method=6)
Image.fromarray(normal.astype('uint8')).save(out/'landmark-normal.webp',quality=86,method=6)
Image.fromarray(rough,'L').convert('RGB').save(out/'landmark-rough.webp',quality=76,method=6)
