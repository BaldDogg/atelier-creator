#!/usr/bin/env python3
"""Convert the CC0/CC-BY MakeHuman assets used by the Felinid lineage.
Usage: python tools/prepare_felinids.py downloads
Source authors and licenses are also included in the running game's credits.
"""
import json,sys,zipfile,hashlib
from pathlib import Path
from prepare_assets import ROOT,obj,fitting,write_json,texture
D=Path(sys.argv[1]);AS=ROOT/'assets'
HASHES={'animal01':'03cdf572f3dce0b57fde0add54c12e8523e0cfd811c2ab0752cb7a324cd14bed','animal02':'d4876a876c4754f4252b30fd540131707ed784c327ad83e2ff0fcdc1488ec86e','bodyparts03':'4361079ac034f85732473cac6065f06535801332dc18bbebb8b690f1161336b8','system_eye_materials02':'239e6565e56011da6298953a110e5cdca231ab98d96fda49616096df33112d11'}
def archive(name):
 p=D/(name+'.zip');assert hashlib.sha256(p.read_bytes()).hexdigest()==HASHES[name],name;return zipfile.ZipFile(p)
a=archive('animal01');b=archive('animal02');c=archive('bodyparts03');e=archive('system_eye_materials02')
def target(z,path):
 return [v for line in z.read(path).decode().splitlines() if (f:=line.split()) and len(f)==4 and f[0].isdigit() for v in (int(f[0]),*[float(x) for x in f[1:]])]
point=target(a,'targets/animal/titleknown_catgirl_ears.target')
rounded=target(b,'targets/animal/jaldmic_feline_ears_v2.target')
muzzle=target(b,'targets/animal/jaldmic_furry_mouth_feline_v4.target')
body=json.loads((AS/'female.json').read_text())['vertices']
mask={}
for t in (point,rounded):
 for i,dx,dy,dz in zip(t[::4],t[1::4],t[2::4],t[3::4]):
  x,y,z=body[i]
  if abs(x)>.55 and y>4.3:
   # The expanded pinna is furred; the subtle deformation around the
   # cheeks is deliberately excluded. Inner ear shading remains visible.
   w=max(0,min(1,(abs(dy)+abs(dx)*.45-.09)/.72))
   if w>0:mask[i]=max(mask.get(i,0),w)
write_json(AS/'felinid-morphs.json',{'pointed':point,'rounded':rounded,'muzzle':muzzle,'earFur':[[i,w] for i,w in sorted(mask.items())], 'sources':[{'author':'titleknown','asset':'catgirl ears','license':'CC0'},{'author':'JALdMIC','asset':'feline ears v2 / feline mouth v4','license':'CC-BY'}]})
p='clothes/elvs_cat_tail_as_clothes_1/'
desc=c.read(p+'elvs_cat_tail_as_clothes_1.mhclo').decode();mesh=obj(c.read(p+'cat_tail_1b.obj').decode())
fit=fitting(desc);assert len(fit['rows'])==len(mesh['vertices']);del mesh['vertices'];mesh['fit']=fit
mesh['source']={'author':'Elvaerwyn','asset':'Cat tail as clothes 1','license':'CC-BY'}
write_json(AS/'felinid-tail.json',mesh)
texture(c.read(p+'white_fur_texture2.png'),AS/'felinid-tail.webp',1024)
texture(c.read(p+'white_fur_normals.png'),AS/'felinid-tail-normal.webp',1024)
texture(e.read('eyes/materials/nyloseth_yellow_cat_eyes/yellowcateyes.png'),AS/'eyes-felinid.webp',512)
print('feline targets',len(point)//4,len(rounded)//4,len(muzzle)//4,'tail',len(mesh['indices'])//3)
