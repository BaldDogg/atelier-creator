#!/usr/bin/env python3
"""Import full authored MakeHuman hm08 clothing assets under CC0.
Use source archive directory containing suits01.zip, suits02.zip, system-assets.zip.
No fabricated jacket shells: preserve mesh topology, garment UVs and authored fitting.
"""
import base64,gzip,hashlib,io,json,sys,zipfile
from pathlib import Path
import numpy as np
from PIL import Image,ImageEnhance
from prepare_assets import ROOT,obj,fitting,hidden_vertices,texture,write_json,fitted_vertices,mesh_components
DIR=Path(sys.argv[1]);AS=ROOT/'assets'
PACKS={
 'suits01':('suits01.zip','2b1d8676f3863b188e9eea98c1d8f234543d54c440e791d92b819f8ee1861f19'),
 'suits02':('suits02.zip','437f4d7ab92b698c1fb1047e7d62b22c11f195b2473e936118661dc8e6b7eb7a'),
 'system':('system-assets.zip','b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107')}
packs={}
for k,(filename,digest) in PACKS.items():
 path=DIR/filename;assert hashlib.sha256(path.read_bytes()).hexdigest()==digest,k;packs[k]=zipfile.ZipFile(path)
SPECS=[
 ('hiveOfficerMale','suits01','toigo_male_double-breasted_suit','Margaret Toigo','officer'),
 ('hiveOfficerFemale','suits01','toigo_female_double-breasted_suit','Margaret Toigo','officer'),
 ('hiveGuardBase','suits02','matcreator_mc-skinsuit_2022','MatCreator','undersuit'),
 ('hiveGuard','suits02','matcreator_mc-scifi-armor_jupiter7','MatCreator','guard'),
 ('hiveHood','suits02','donitz_monk_robe_hood','Donitz','robe'),
 ('hiveHoodDown','suits02','donitz_monk_robe_hood_down','Donitz','robe'),
 ('hiveRobe','suits02','donitz_monk_robe','Donitz','robe'),
 ('hiveTrader','suits02','rehmanpolanski_viking_tunic','Rehman Polanski','merchant'),
 ('hiveWorker','system','male_worksuit01','MakeHuman system','worker')]
def recolor(contents,mode):
 im=Image.open(io.BytesIO(contents)).convert('RGB');im.thumbnail((1536,1536),Image.Resampling.LANCZOS)
 a=np.array(im,dtype=np.float32)/255.;gray=(a[:,:,0]*.299+a[:,:,1]*.587+a[:,:,2]*.114)
 rgb=a.copy()
 if mode=='officer':
  # Keep actual cloth shading and white shirt. Convert green/cream shirt to
  # neutral linen, and cool patterned wool to dark blue-black officer cloth.
  dark=gray<.52;rgb[dark]=np.stack([gray[dark]*.40,gray[dark]*.49,gray[dark]*.70],axis=-1)
  bright=~dark;rgb[bright]=np.stack([gray[bright]*1.01,gray[bright]*.98,gray[bright]*.91],axis=-1)
  # Recolor button island in original male/female atlas using matching region
  # on the very upper right. Preserve beveled ring and recesses.
  H,W=gray.shape;yy,xx=np.mgrid[0:H,0:W];button=((xx/W-.895)**2+(yy/H-.12)**2)<.065**2
  mask=button&(gray>.04)&(gray<.55);rgb[mask]=np.stack([gray[mask]*2.05,gray[mask]*1.62,gray[mask]*.8],axis=-1)
 elif mode=='guard':
  # Steel plates retain cast scratches, darken broad bright areas into olive
  # gunmetal while retaining bright edges and brown leather straps.
  metal=(np.max(a,axis=2)-np.min(a,axis=2)<.17)&(gray>.08)
  rgb[metal]=np.stack([gray[metal]*.42,gray[metal]*.53,gray[metal]*.44],axis=-1)
 elif mode=='robe':
  cloth=(a[:,:,0]<.65)&(gray>.035)
  rgb[cloth]=np.stack([gray[cloth]*1.65,gray[cloth]*.49,gray[cloth]*.41],axis=-1)
 elif mode=='merchant':
  rgb=a*np.array([.78,.74,.62])
 elif mode=='undersuit':
  rgb=a*np.array([.72,.77,.71])
 elif mode=='worker':
  # Desaturate blue denim into weathered industrial grey-green, keep shirt.
  blue=(a[:,:,2]>a[:,:,0]*1.18)&(a[:,:,2]>a[:,:,1]*1.07)
  rgb[blue]=np.stack([gray[blue]*.43,gray[blue]*.53,gray[blue]*.48],axis=-1)
  white=(~blue)&(gray>.48);rgb[white]=np.stack([gray[white]*.52,gray[white]*.49,gray[white]*.41],axis=-1)
 return Image.fromarray((np.clip(rgb,0,1)*255).astype('uint8'),'RGB')
for name,pack,asset,author,mode in SPECS:
 z=packs[pack];prefix=f'clothes/{asset}/';clo=next(k for k in z.namelist() if k.startswith(prefix) and k.endswith('.mhclo'))
 desc=z.read(clo).decode();assert 'hm08' in desc and ('CC0' in desc or pack=='system')
 def field(text,key):return next(l.strip().split(maxsplit=1)[1].strip() for l in text.splitlines() if l.strip().startswith(key+' '))
 mesh=obj(z.read(prefix+field(desc,'obj_file')).decode());fit=fitting(desc);assert len(fit['rows'])==len(mesh['vertices'])
 if mode=='officer':
  # Extend the actual jacket's continuous lower panels into an officer tunic.
  # Work in the authored fit, not a second primitive shell. Alter only the
  # torso's lower hem; original lapels, cuffs, buttons and trousers stay.
  base=np.array(json.loads((AS/'female.json').read_text())['vertices'])
  if name.endswith('Male'):
   delta=np.array(json.loads((AS/'male-morphs.json').read_text())['baseDelta']).reshape(-1,4)
   base[delta[:,0].astype(int)]+=delta[:,1:]
  coords=np.array(fitted_vertices(fit,base))
  _,groups=mesh_components(mesh)
  jacket=next(ids for ids in groups.values() if len(ids)==1694)
  hem=min(coords[i,1] for i in jacket)
  scales=[abs(base[a,k]-base[b,k])/r for k,(a,b,r) in enumerate(fit['scales'][axis] for axis in 'xyz')]
  for i in jacket:
   x,y,zp=coords[i]
   t=max(0,min(1,(hem+1.35-y)/1.35))
   if t and abs(x)<3:
    fit['rows'][i][7]-=.9*t**1.25/scales[1]
    fit['rows'][i][6]+=.085*t*(1 if x>=0 else -1)/scales[0]
    fit['rows'][i][8]+=.07*t*(1 if zp>=0 else -1)/scales[2]
 del mesh['vertices'];mesh.update(fit=fit,bodyMask=hidden_vertices(desc),source={'author':author,'asset':asset,'pack':pack,'license':'CC0'})
 dest=AS/(name+'.json');write_json(dest,mesh);raw=dest.read_bytes()
 dest.write_text(json.dumps({'gzip':base64.b64encode(gzip.compress(raw,compresslevel=9,mtime=0)).decode()},separators=(',',':'))+'\n')
 material=z.read(prefix+field(desc,'material')).decode();images={}
 for mapkey,suffix in [('diffuseTexture',''),('normalmapTexture','-normal'),('roughnessmapTexture','-rough'),('metallicmapTexture','-metal')]:
  try: fn=field(material,mapkey)
  except StopIteration: continue
  if name in ('hiveHood','hiveHoodDown'): continue
  data=z.read(prefix+fn)
  if mapkey=='diffuseTexture':recolor(data,mode).save(AS/(name+'.webp'),'WEBP',quality=92)
  else:texture(data,AS/(name+suffix+'.webp'),1024)
  images[suffix]=fn
 print(name,len(mesh['indices'])//3,'tris',len(mesh['bodyMask']),'mask',dest.stat().st_size,images)
