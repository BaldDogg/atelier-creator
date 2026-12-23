"""Original game-ready Gothic landmark kit, authored in Blender.
Front is author -Y, converted to Three +Z. Indexed quantized vertices carry
linear material tint, real normals and projected/signed UVs. No external art.
Run: blender -b -t 3 -P build_landmarks.py
Optional preview: LANDMARK_PREVIEW=/tmp/landmarks.png blender -b -t 4 -P ...
"""
import bpy, math, mathutils, array, base64, json, os, sys, gzip
from mathutils import Vector
from mathutils.noise import noise_vector
from math import sin, cos, pi
OUT=os.path.dirname(os.path.abspath(__file__))
P={
 'stone':(.165,.173,.16),'ash':(.082,.087,.081),'steel':(.135,.16,.17),
 'edge':(.39,.405,.36),'iron':(.073,.094,.1),'black':(.026,.029,.028),
 'red':(.29,.057,.032),'brass':(.61,.39,.116),'gold':(.77,.59,.22),
 'copper':(.45,.19,.075),'darkCopper':(.20,.075,.026),'teal':(.074,.21,.205),
 'bone':(.62,.54,.39),'ochre':(.72,.49,.11),'cyan':(.10,.74,.56),
 'warm':(1.0,.38,.07),'white':(.82,.77,.48)
}
GLOW={'cyan','warm','white'}
M={}
def reset():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(key):
 if key not in M:
  m=bpy.data.materials.new('landmark_'+key);m.diffuse_color=(*P[key],1);M[key]=m
 return M[key]
def finish(o,key,bevel=0,smooth=False):
 o.data.materials.append(mat(key))
 if smooth:
  for p in o.data.polygons:p.use_smooth=True
 if bevel:
  mod=o.modifiers.new('Cast and machined chamfers','BEVEL');mod.width=bevel;mod.segments=1
  mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');mod.keep_sharp=True
 return o
def cube(pos,d,key,bevel=.015,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object;o.scale=d;o.rotation_euler=rot
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(o,key,bevel)
def ell(pos,s,key,n=16,rings=8):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=rings,location=pos);o=bpy.context.object;o.scale=s
 return finish(o,key,smooth=True)
def cylinder(pos,r,d,key,n=12,rot=(0,0,0),r2=None,smooth=True):
 bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=d,location=pos,rotation=rot)
 return finish(bpy.context.object,key,smooth=smooth)
def rod(a,b,r,key,n=8):
 a,b=Vector(a),Vector(b);v=b-a;o=cylinder((a+b)*.5,r,v.length,key,n);o.rotation_mode='QUATERNION';o.rotation_quaternion=v.to_track_quat('Z','Y');return o
def ribbon(points,r,key):
 cu=bpy.data.curves.new('Forged conduit','CURVE');cu.dimensions='3D';cu.resolution_u=1;cu.bevel_depth=r;cu.bevel_resolution=1
 sp=cu.splines.new('POLY');sp.points.add(len(points)-1)
 for v,p in zip(sp.points,points):v.co=(*p,1)
 o=bpy.data.objects.new('Forged conduit',cu);bpy.context.collection.objects.link(o);o.data.materials.append(mat(key));return o
def prism(outline,y,thick,key,bevel=0):
 n=len(outline);v=[(x,y-thick/2,z) for x,z in outline]+[(x,y+thick/2,z) for x,z in outline]
 f=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 me=bpy.data.meshes.new('Forged relief');me.from_pydata(v,[],f);me.update()
 o=bpy.data.objects.new('Forged relief',me);bpy.context.collection.objects.link(o)
 # Blender's recalc is required for concave polygon extrusion.
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
 return finish(o,key,bevel)
def stepped(profile,key,n=8,pos=(0,0,0)):
 # Real connected octagonal buttress with sloped transition faces.
 verts=[];faces=[]
 for z,xr,yr in profile:
  for j in range(n):
   a=2*pi*j/n+pi/n;verts.append((pos[0]+xr*cos(a),pos[1]+yr*sin(a),pos[2]+z))
 for k in range(len(profile)-1):
  for j in range(n):faces.append((k*n+j,k*n+(j+1)%n,(k+1)*n+(j+1)%n,(k+1)*n+j))
 faces.append(tuple(range(n-1,-1,-1)));faces.append(tuple(range((len(profile)-1)*n,len(profile)*n)))
 me=bpy.data.meshes.new('Octagonal cast');me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new('Octagonal cast',me);bpy.context.collection.objects.link(o)
 return finish(o,key)
def lancet(x,z,w,h):
 return [(x-w/2,z),(x+w/2,z),(x+w/2,z+.60*h),(x+w*.31,z+.84*h),(x,z+h),(x-w*.31,z+.84*h),(x-w/2,z+.60*h)]
def rosette(x,y,z,r,side,key='brass'):
 cylinder((x,y,z),r,.034,key,12,rot=(pi/2,0,0))
 for j in range(6):
  a=j*pi/3;ell((x+sin(a)*r*.66,y+side*.025,z+cos(a)*r*.66),(r*.34,.021,r*.34),'gold',8,5)
 ell((x,y+side*.039,z),(r*.36,.028,r*.36),'red',10,6)
def bolt(x,y,z,r=.035,side=-1,key='edge'):
 cylinder((x,y,z),r,.035,key,6,rot=(pi/2,0,0),smooth=False)
def eye_skull(x,y,z,size,side=-1):
 # Sculpted cast iron skull—layered raised cranium, cheek ridge, sockets, nasal notch and jaw.
 ell((x,y,z+.04*size),(.69*size,.29*size,.75*size),'bone',18,10)
 for s in (-1,1):
  ell((x+s*.28*size,y+side*.262*size,z+.03*size),(.23*size,.07*size,.21*size),'black',12,6)
  ell((x+s*.42*size,y+side*.15*size,z-.12*size),(.20*size,.16*size,.13*size),'bronze' if 'bronze' in P else 'brass',12,6)
 prism([(x-.087*size,z-.20*size),(x+.087*size,z-.20*size),(x,z+.016*size)],y+side*.29*size,.014*size,'black')
 cube((x,y+side*.12*size,z-.37*size),(.49*size,.20*size,.20*size),'bone',.042*size)
 for j in range(5):cube((x+(j-2)*.092*size,y+side*.29*size,z-.39*size),(.072*size,.065*size,.13*size),'bone',.009*size)
def pier():
 # Bases are octagonal rather than plain columns, with six chamfered rings and a tapered shaft.
 stepped([(0,.67,.67),(.14,.67,.67),(.22,.61,.62),(.34,.61,.62),(.43,.51,.51),(.56,.51,.51),(.63,.42,.45)],'iron')
 stepped([(.62,.44,.47),(1.17,.44,.47),(1.28,.37,.40),(4.62,.35,.40),(5.14,.42,.45),(5.45,.42,.45)],'stone')
 stepped([(5.40,.41,.42),(5.49,.54,.56),(5.62,.54,.56),(5.70,.47,.49),(5.80,.62,.62),(5.94,.62,.62),(6.1,.55,.55),(6.22,.55,.55)],'stone')
 for z in (.17,.39,1.22,5.48,5.83,6.14):
  stepped([(z-.027,.54 if z>5 else .50,.55 if z>5 else .53),(z+.027,.54 if z>5 else .50,.55 if z>5 else .53)],'brass')
 # Wide conical edge ribs, bent side conduits and true pointed arch tracery on opposite faces.
 for side in (-1,1):
  y=side*.39
  prism(lancet(0,1.38,.54,3.54),y,.045,'black',.014)
  prism(lancet(0,1.48,.455,3.37),y+side*.041,.052,'brass',.012)
  prism(lancet(0,1.56,.36,3.17),y+side*.079,.032,'red',.009)
  prism(lancet(0,2.52,.23,1.75),y+side*.102,.032,'black',.008)
  # Intricate vertical cast iron grille, glowing narrow votive slots deep behind it.
  for x in (-.068,0,.068):
   prism(lancet(x,2.64,.045,1.31 if x==0 else .97),y+side*.123,.014,'warm',.004)
  for z in (2.70,2.97,3.23,3.49,3.75):
   rod((-.117,y+side*.149,z),(.117,y+side*.149,z),.014,'iron',6)
  for x in (-.131,.131):
   rod((x,y+side*.144,2.57),(x,y+side*.144,4.14),.019,'brass',8)
  eye_skull(0,y+side*.139,2.04,.21,side)
  rosette(0,y+side*.115,4.53,.12,side)
  for x in (-.25,.25):
   for z in (1.42,1.72,2.3,4.26):bolt(x,y+side*.047,z,.024,side)
  # Lower panel with machined steel shutter and raised fine lines.
  prism(lancet(0,.66,.63,.54),side*.456,.045,'iron',.016)
  for z in (.73,.84,.95):cube((0,side*.488,z),(.42,.035,.045),'edge',.007)
  for x in (-.22,.22):bolt(x,side*.517,.73,.027,side)
  # Fluted capitals, crenellated accents.
  for x in (-.29,.29):
   prism([(x-.064,5.10),(x+.064,5.10),(x+.09,5.57),(x-.09,5.57)],side*.37,.092,'stone',.011)
 for side in (-1,1):
  x=side*.353
  for y in (-.23,.23):
   rod((x*1.10,y,1.45),(x*.95,y,4.6),.065,'ash',8)
   rod((x*1.12,y,1.47),(x*.97,y,4.57),.019,'edge',6)
  points=[(side*.36,.15,.62),(side*.46,.15,.85),(side*.45,.17,1.28),(side*.432,.17,4.45),(side*.41,.18,4.86),(side*.30,.22,5.09)]
  ribbon(points,.033,'copper')
  for z in (1.35,2.33,3.31,4.29):
   cylinder((side*.435,.17,z),.056,.08,'iron',8)
 # Finial castellated crown.
 for x in (-.31,.31):
  for y in (-.31,.31):
   stepped([(0,.12,.12),(.18,.12,.12),(.27,.073,.073),(.43,.006,.006)],'brass',8,(x,y,6.18))
def arc_points(half,rise,yshift,steps=24):
 return [(half*(1-(i/steps)**2),yshift+rise*i/steps) for i in range(steps+1)]
def arch_band(half,rise,start,width,y,dep,key,bevel=.018):
 # Offset strip perpendicular to curved path on each side; each side meets at the pointed crown.
 for sign in (-1,1):
  seq=arc_points(half,rise,start)
  outer=[];inner=[]
  for i,(x,z) in enumerate(seq):
   t=i/(len(seq)-1);v=Vector((-2*half*t,rise));v.normalize();n=(-v.y,v.x)
   outer.append((sign*(x-width*n[0]/2),z-width*n[1]/2));inner.append((sign*(x+width*n[0]/2),z+width*n[1]/2))
  prism(outer+list(reversed(inner)),y,dep,key,bevel)
def arch():
 # Tall ribbed voussoir gate, without filling the walk-through opening.
 arch_band(6.6,4.08,.22,.69,0,1.10,'ash',.035)
 arch_band(6.6,4.08,.22,.53,-.57,.14,'stone',.018)
 arch_band(6.6,4.08,.22,.53,.57,.14,'stone',.018)
 for y in (-.70,.70):
  arch_band(6.8,4.24,.20,.14,y,.092,'brass',.012)
  arch_band(6.24,3.72,.24,.125,y,.082,'steel',.010)
  # Individual cast brass wedges, rivets, sharp-pointed ornamental tracery.
  for s in (-1,1):
   for j in range(12):
    t=(j+.43)/12;u=(j+.97)/12
    a=(s*6.6*(1-t*t),.22+4.08*t);b=(s*6.6*(1-u*u),.22+4.08*u)
    v=Vector((b[0]-a[0],b[1]-a[1]));v.normalize();n=Vector((-v.y,v.x))*.235
    prism([(a[0]+n.x,a[1]+n.y),(b[0]+n.x,b[1]+n.y),(b[0]-n.x,b[1]-n.y),(a[0]-n.x,a[1]-n.y)],y,.086,'steel' if j%2 else 'stone',.009)
    mid=((a[0]+b[0])/2,(a[1]+b[1])/2);bolt(mid[0],y+math.copysign(.07,y),mid[1],.046,math.copysign(1,y))
   for j in range(1,5):
    t=j/5;x=s*(6.6*(1-t*t));z=.22+4.08*t
    rosette(x,y+math.copysign(.065,y),z,.115,math.copysign(1,y))
  prism(lancet(0,3.59,.66,.94),y+.025*math.copysign(1,y),.16,'brass',.019)
  eye_skull(0,y+.142*math.copysign(1,y),3.97,.23,math.copysign(1,y))
 # Corner suspension receptacles and cables are above head clearance.
 for side in (-1,1):
  x=side*6.58
  stepped([(0,.315,.51),(.12,.315,.51),(.34,.23,.46),(.46,.19,.38)],'iron',8,(x,0,0))
  for y in (-.55,.55):
   bolt(x,y,.10,.065,math.copysign(1,y));bolt(x,y+.045*math.copysign(1,y),.31,.053,math.copysign(1,y))
  for y in (-.31,.31):
   pts=[]
   for j in range(13):
    t=j/12;pts.append((side*(6.65*(1-t*t)),y,.15+3.93*t))
   ribbon(pts,.048,'copper')
def terminal():
 # Pedestal support, screen shell, articulated mechanical keypad, braided conduits.
 stepped([(0,.41,.35),(.11,.41,.35),(.18,.34,.30),(.25,.30,.27),(.86,.25,.23),(.94,.31,.29)],'iron')
 stepped([(.17,.335,.30),(.24,.335,.30),(.29,.29,.26)],'ochre')
 prism(lancet(0,.31,.43,.48),-.235,.045,'black',.015)
 for z in (.38,.46,.54,.62):
  cube((0,-.268,z),(.31,.045,.038),'edge',.008)
 for s in (-1,1):
  x=s*.20
  ribbon([(x,.21,.22),(s*.31,.22,.45),(s*.32,.24,.82),(s*.23,.21,.99)],.036,'copper')
  for z in (.35,.69,.83):cylinder((s*.31,.22,z),.051,.045,'iron',8)
 rot=(math.radians(22),0,0)
 cube((0,-.015,1.065),(.82,.65,.26),'steel',.048,rot)
 # screen in back raised at readable slope toward near side
 cube((0,.158,1.245),(.79,.165,.49),'iron',.038,(math.radians(-18),0,0))
 prism(lancet(0,1.12,.60,.34),.046,.043,'brass',.013)
 cube((0,.007,1.245),(.53,.052,.25),'black',.021,(math.radians(-6),0,0))
 cube((0,-.027,1.245),(.45,.012,.19),'teal',.013,(math.radians(-6),0,0))
 # Individually projected luminous lines, little icon and red-orange status dots.
 for i in range(4):cube((-.05,-.036,1.31-i*.036),(.25-i*.026,.008,.01),'cyan',.001)
 for i in range(3):cube((.173,-.036,1.28-i*.035),(.028,.008,.017),'warm' if i==0 else 'cyan',.003)
 for row in range(3):
  for col in range(6):
   cube((-.22+col*.068,-.21+row*.046,1.167+row*.019),(.049,.031,.023),'bone' if col%3 else 'edge',.006,rot)
 for x in (-.29,.29):cylinder((x,-.19,1.194),.056,.026,'red' if x<0 else 'warm',12,rot=(.35,0,0))
 eye_skull(0,-.339,.87,.10)
 for s in (-1,1):
  bolt(s*.29,-.25,1.064,.026)
  cube((s*.34,.05,1.26),(.055,.185,.31),'edge',.009)
  for z in (1.18,1.26,1.34):cube((s*.375,.05,z),(.016,.11,.025),'black',.003)
 rod((.30,.26,1.38),(.30,.26,1.56),.021,'edge')
 ell((.30,.26,1.59),(.042,.042,.042),'warm',10,6)
def enc(fmt,data):
 ar=array.array(fmt,data)
 if sys.byteorder!='little':ar.byteswap()
 return base64.b64encode(ar.tobytes()).decode()
def export(name):
 dg=bpy.context.evaluated_depsgraph_get();bpy.context.view_layer.update()
 raw=[];lo=[float('inf')]*3;hi=[float('-inf')]*3
 for o in bpy.context.scene.objects:
  if o.type not in ('MESH','CURVE'):continue
  ev=o.evaluated_get(dg);me=ev.to_mesh();me.calc_loop_triangles();mw=ev.matrix_world;nm=mw.to_3x3().inverted_safe().transposed()
  for t in me.loop_triangles:
   vals=[];mn=me.materials[t.material_index].name.removeprefix('landmark_');gl=mn in GLOW
   f=(nm@t.normal).normalized();axis=max(range(3),key=lambda j:abs(f[j]))
   for i in t.loops:
    loop=me.loops[i];v=mw@me.vertices[loop.vertex_index].co;n=(nm@me.corner_normals[i].vector).normalized()
    p=(v.x,v.z,-v.y);no=(n.x,n.z,-n.y)
    # Planar mapping at actual authored metres gives consistent texel density.
    uv=(v.y*1.1,v.z*1.2) if axis==0 else (v.x*1.1,v.z*1.2) if axis==1 else (v.x*1.1,v.y*1.1)
    fwear=1+.22*noise_vector(v*3.2)[0]+.13*noise_vector(v*15)[1]
    if gl:fwear=1
    # Copper oxidation and patina tinted at each geometric vertex.
    oxide=max(0,noise_vector(v*6)[0])*.045 if mn in ('brass','copper','gold') else 0
    base=P[mn];c=tuple(round(255*min(1,max(0,base[j]*fwear+(oxide if j==1 else 0)))) for j in range(3))
    for j in range(3):lo[j]=min(lo[j],p[j]);hi[j]=max(hi[j],p[j])
    vals.append((p,no,c,uv))
   raw.append((gl,vals))
  ev.to_mesh_clear()
 center=[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2];dims=[hi[i]-lo[i] for i in range(3)]
 result={'format':2,'size':[round(x,4) for x in dims],'groups':[]}
 for glow in (False,True):
  pos=[];nor=[];col=[];uvs=[];idx=[];seen={}
  for gl,vs in raw:
   if gl!=glow:continue
   for p,n,c,uv in vs:
    pp=tuple(round((p[i]-center[i])/dims[i]*30000) for i in range(3));nn=tuple(round(x*127) for x in n);uv=tuple(round(x*1024) for x in uv)
    key=pp+nn+c+uv
    if key not in seen:
     seen[key]=len(pos)//3;pos.extend(pp);nor.extend(nn);col.extend(c);uvs.extend(uv)
    idx.append(seen[key])
  if not idx:continue
  assert max(idx)<65536
  result['groups'].append({'glow':glow,'p':enc('h',pos),'n':enc('b',nor),'c':enc('B',col),'u':enc('h',uvs),'i':enc('H',idx),'triangles':len(idx)//3})
 raw_json=json.dumps(result,separators=(',',':')).encode();packed=base64.b64encode(gzip.compress(raw_json,compresslevel=9,mtime=0)).decode()
 with open(os.path.join(OUT,name+'.json'),'w') as f:json.dump({'format':'gzip+json','data':packed},f,separators=(',',':'))
 print('EXPORTED',name,len(raw),dims,[len(x['p']) for x in result['groups']],flush=True)
 return result
for name,fn in [('landmark-pier',pier),('landmark-arch',arch),('landmark-vox',terminal)]:
 reset();fn();export(name)
