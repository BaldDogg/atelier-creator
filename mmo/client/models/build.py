"""Original modular hive props built with Blender; deterministic, game-ready mesh export.
Coordinates are authored X/right, Y/depth, Z/up; exported X/right,Y/up,Z/front.
No imported meshes or textures; geometry and wear are generated in this source."""
import bpy, math, mathutils, array, base64, json, os, sys
from mathutils import Vector
from mathutils.noise import noise_vector
from math import sin, cos, pi
OUT=os.path.dirname(os.path.abspath(__file__))
PALETTE={
 'gunmetal':(0.13,0.17,0.18), 'edge':(0.35,0.39,0.37), 'black':(0.035,0.040,0.042),
 'copper':(0.30,0.135,0.055), 'brass':(0.43,0.29,0.10), 'rust':(0.34,0.12,0.045),
 'ochre':(0.64,0.40,0.075), 'teal':(0.08,0.20,0.185), 'red':(0.28,0.07,0.055),
 'bone':(0.57,0.47,0.34), 'cloth':(0.26,0.065,0.046), 'panel':(0.18,0.25,0.23),
 'glow':(0.22,0.85,0.72), 'warm':(1.0,0.44,0.09)
}
M={}
def reset():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name):
 if name not in M:
  m=bpy.data.materials.new(name);m.diffuse_color=(*PALETTE[name],1);M[name]=m
 return M[name]
def finish(o,name,smooth=False,bevel=0):
 o.data.materials.append(mat(name))
 if smooth:
  for p in o.data.polygons:p.use_smooth=True
 if bevel:
  mod=o.modifiers.new('Machined edges','BEVEL');mod.width=bevel;mod.segments=1
  mod=o.modifiers.new('Corner weighted normals','WEIGHTED_NORMAL');mod.keep_sharp=True
 return o
def cube(loc,dim,name,bevel=.02,rot=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.scale=dim;o.rotation_euler[2]=rot
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(o,name,bevel=bevel)
def cyl(loc,r,depth,name,n=12,rot=(0,0,0),r2=None, smooth=True):
 bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=depth,location=loc,rotation=rot)
 return finish(bpy.context.object,name,smooth=smooth)
def ell(loc,scale,name,segments=16,rings=8):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc)
 o=bpy.context.object;o.scale=scale
 return finish(o,name,smooth=True)
def bar(a,b,r,name,n=8):
 a,b=Vector(a),Vector(b);d=b-a
 o=cyl((a+b)*.5,r,d.length,name,n)
 o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y')
 return o
def cable(points,r,name):
 cu=bpy.data.curves.new('Conduit','CURVE');cu.dimensions='3D';cu.resolution_u=1;cu.bevel_depth=r;cu.bevel_resolution=1
 sp=cu.splines.new('POLY');sp.points.add(len(points)-1)
 for p,co in zip(sp.points,points):p.co=(*co,1)
 o=bpy.data.objects.new('Conduit',cu);bpy.context.collection.objects.link(o);o.data.materials.append(mat(name));return o
def prism(outline,y,thick,name,bevel=0):
 # outline coordinates in front-facing X,Z plane, front +Y
 n=len(outline);v=[(x,y-thick/2,z) for x,z in outline]+[(x,y+thick/2,z) for x,z in outline]
 f=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 me=bpy.data.meshes.new('Embossed profile');me.from_pydata(v,[],f);me.update()
 o=bpy.data.objects.new('Embossed profile',me);bpy.context.collection.objects.link(o)
 # Correct face normals, including concave outlines.
 bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
 return finish(o,name,bevel=bevel)
def rivets(xvals,zvals,y,r=.028):
 for x in xvals:
  for z in zvals:cyl((x,y,z),r,.035,'edge',n=6,rot=(pi/2,0,0),smooth=False)
def torus(loc,major,minor,name,rot=(0,0,0),segments=18):
 bpy.ops.mesh.primitive_torus_add(major_segments=segments,minor_segments=6,location=loc,rotation=rot,major_radius=major,minor_radius=minor)
 return finish(bpy.context.object,name,smooth=True)
def arch_profile(cx,cz,w,h):
 return [(cx-w/2,cz),(cx+w/2,cz),(cx+w/2,cz+h*.62),(cx+w*.32,cz+h*.82),(cx,cz+h),(cx-w*.32,cz+h*.82),(cx-w/2,cz+h*.62)]
def aquila(x,y,z,scale):
 # Layered ornamental pair of eagles; sculpted, beveled metal feathers.
 for s in (-1,1):
  for i in range(6):
   pts=[(x+s*scale*a,z+scale*b) for a,b in [(0.08,-.09-i*.04),(.92-i*.085,.42-i*.09),(.85-i*.09,.16-i*.07),(.21,-.19-i*.035)]]
   prism(pts,y,.035*scale,'brass',.006*scale)
  prism([(x+s*scale*a,z+scale*b) for a,b in [(0,.02),(.12,.43),(.23,.52),(.36,.43),(.48,.33),(.29,.32),(.19,.28),(.15,.02)]],y,.045*scale,'brass',.006*scale)
 prism([(x+scale*a,z+scale*b) for a,b in [(-.12,.1),(.12,.1),(.19,-.22),(0,-.4),(-.19,-.22)]],y+.016,.05*scale,'brass',.008*scale)
def skull(cx,cy,cz,s=.28):
 # Real round cranium with carved eye sockets, nasal notch, cheekbones and teeth.
 body=ell((cx,cy,cz+.10*s),(.68*s,.48*s,.79*s),'bone',24,12)
 bpy.context.view_layer.objects.active=body;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 for side in (-1,1):
  socket=ell((cx+side*.27*s,cy+.38*s,cz+.04*s),(.23*s,.33*s,.23*s),'black',12,6)
  bpy.context.view_layer.objects.active=socket;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
  bo=body.modifiers.new('Hollow orbit','BOOLEAN');bo.operation='DIFFERENCE';bo.object=socket
  bpy.context.view_layer.objects.active=body
  try:bpy.ops.object.modifier_apply(modifier=bo.name)
  finally:bpy.data.objects.remove(socket,do_unlink=True)
  ell((cx+side*.29*s,cy+.21*s,cz+.02*s),(.15*s,.12*s,.13*s),'black',10,6)
  ell((cx+side*.40*s,cy+.23*s,cz-.16*s),(.25*s,.23*s,.17*s),'bone',12,6)
 cube((cx,cy+.23*s,cz-.34*s),(.61*s,.37*s,.33*s),'bone',.035*s)
 prism([(cx-.07*s,cz-.18*s),(cx+.07*s,cz-.18*s),(cx,cz+.03*s)],cy+.458*s,.012*s,'black')
 for i in range(6):
  x=cx+(i-2.5)*.084*s
  cube((x,cy+.43*s,cz-.43*s),(.072*s,.095*s,.16*s),'bone',.008*s)
def crate():
 cube((0,0,.15),(1.72,1.30,.3),'black',.07)
 cube((0,0,.72),(1.68,1.25,1.16),'teal',.09)
 cube((0,0,1.31),(1.76,1.34,.16),'gunmetal',.05)
 # machined octagonal reinforcement caps and recessed panel
 for x in (-.79,.79):
  for y in (-.57,.57):
   cyl((x,y,.69),.096,1.08,'edge',8,smooth=False)
   cube((x,y,.20),(.24,.24,.20),'gunmetal',.035)
   cube((x,y,1.20),(.24,.24,.22),'gunmetal',.035)
 for y in (-.646,.646):
  cube((0,y,.72),(1.28,.07,.87),'black',.036)
  cube((0,y+(.055 if y>0 else -.055),.73),(1.16,.045,.73),'panel',.035)
  for z in (.39,1.07):
   cube((0,y+(.085 if y>0 else -.085),z),(1.2,.045,.11),'edge',.017)
  for x in (-.48,.48):
   cube((x,y+(.105 if y>0 else -.105),.73),(.11,.06,.65),'gunmetal',.02)
   bar((x-.095,y*1.17,.82),(x+.095,y*1.17,.82),.035,'brass',8)
   bar((x-.095,y*1.17,.82),(x-.095,y*1.07,.82),.03,'brass',8)
   bar((x+.095,y*1.17,.82),(x+.095,y*1.07,.82),.03,'brass',8)
  for s in range(-4,5):
   x=s*.127
   if y>0:
    prism([(x-.04,.36),(x+.035,.36),(x+.12,.49),(x+.045,.49)],y+.10,.018,'ochre')
  if y>0:
   aquila(0,y+.10,.88,.40);rivets([-.59,.59],[.43,1.04],y+.12,.022)
 # latch, warning indicator and grooved lid
 for x in (-.42,.42):
  cube((x,.65,1.15),(.18,.13,.23),'gunmetal',.025)
  cube((x,.74,1.13),(.10,.024,.10),'brass',.01)
 for x in (-.5,0,.5):cube((x,0,1.42),(.18,.91,.055),'edge',.016)
 cube((.62,.686,.95),(.10,.055,.10),'warm',.012)
def tank():
 cube((0,0,.12),(1.54,1.52,.24),'black',.08)
 for x in (-.56,.56):
  for y in (-.52,.52):cube((x,y,.27),(.29,.29,.26),'edge',.035)
 cyl((0,0,1.25),.57,1.92,'red',20,r2=.52)
 ell((0,0,2.2),(.52,.52,.33),'rust',20,8)
 cyl((0,0,2.48),.17,.25,'gunmetal',12)
 for z in (.31,.59,1.32,2.03):cyl((0,0,z),.61,.12,'gunmetal',20)
 for a in range(0,360,45):
  r=math.radians(a);x,y=.57*sin(r),.57*cos(r)
  bar((x,y,.5),(x*.95,y*.95,2.02),.034,'edge',8)
 # bronze pipe with crook, side gauge and pressure wheel
 points=[(-.39,.42,.3),(-.61,.49,.38),(-.69,.55,.72),(-.69,.55,1.75),(-.57,.50,2.08),(-.36,.42,2.25)]
 cable(points,.063,'copper')
 for z in (.63,1.44,1.79):cyl((-.69,.55,z),.095,.11,'gunmetal',10)
 cyl((0,.63,1.62),.19,.10,'edge',16,rot=(pi/2,0,0))
 cyl((0,.70,1.62),.145,.04,'bone',16,rot=(pi/2,0,0))
 bar((-.04,.731,1.61),(.085,.731,1.70),.022,'black',6)
 for i in range(9):
  a=-pi*.7+pi*1.4*i/8
  bar((sin(a)*.116,.733,1.62+cos(a)*.116),(sin(a)*.133,.733,1.62+cos(a)*.133),.008,'black',5)
 torus((.42,.63,.92),.204,.037,'brass',rot=(pi/2,0,0))
 for i in range(5):
  a=i*2*pi/5;bar((.42,.63,.92),(.42+.2*sin(a),.63,.92+.2*cos(a)),.026,'brass')
 cyl((.42,.63,.92),.063,.09,'gunmetal',10,rot=(pi/2,0,0))
 prism(arch_profile(0,.68,.43,.58),.574,.052,'black',.012)
 aquila(0,.62,1.00,.21)
 for x in (-.16,.16):cube((x,.635,.77),(.065,.065,.065),'glow',.01)
 # raised guard rails and ribbed heat sinks
 for side in (-1,1):
  x=side*.73
  path=[(x,-.55,.18),(x,-.55,2.05),(x,-.34,2.52),(x,.34,2.52),(x,.55,2.05),(x,.55,.18)]
  cable(path,.045,'gunmetal')
 for z in (.8,1,1.2,1.4,1.6,1.8):
  cube((.31,-.54,z),(.35,.16,.095),'edge',.014)
def stall():
 # Covered market vendor: open-front counter with ornate Gothic ribs, sloped canopy and supplies.
 cube((0,0,.10),(1.95,1.65,.20),'black',.045)
 cube((0,-.18,.52),(1.82,1.0,.73),'gunmetal',.07)
 cube((0,.31,.95),(1.88,.75,.16),'edge',.035)
 cube((0,-.67,1.35),(1.85,.13,1.45),'teal',.025)
 for side in (-1,1):
  x=side*.86
  bar((x,.65,.16),(x,.65,2.2),.055,'edge')
  bar((x,-.62,.16),(x,-.62,2.2),.06,'edge')
  bar((x,.65,2.11),(x,-.62,2.11),.055,'brass')
  prism(arch_profile(x*.87,1.28,.25,.78),.65,.07,'brass',.007)
  for z in (.25,.49,.73):cube((x,-.05,z),(.12,1.14,.11),'edge',.025)
 # curved segmented sheets of cladding; roof peaks with pipes.
 for i in range(9):
  x=-.89+i*.22
  pts=[(x,-.74,2.12),(x,-.31,2.38),(x,.30,2.31),(x,.83,2.06)]
  for a,b in zip(pts,pts[1:]):
   p=(Vector(a)+Vector(b))*.5;vec=Vector(b)-Vector(a)
   o=cube(p,(.235,vec.length+.06,.055),'red' if i%2 else 'rust',.012)
   o.rotation_euler[0]=math.atan2(vec.z,vec.y)
 for i in range(4):bar((-.98,-.64+i*.44,2.14),(.98,-.64+i*.44,2.14),.035,'edge')
 # metal shelves with actual supplies rather than empty boxes.
 for z in (1.16,1.62):cube((0,-.39,z),(1.62,.45,.08),'edge',.02)
 for i in range(5):
  x=(i-2)*.24
  cyl((x,-.39,1.30),.081,.19,'bronze' if 'bronze' in PALETTE else 'copper',10)
  cyl((x,-.39,1.41),.055,.04,'brass',10)
  cube((x,-.43,1.80),(.17,.18,.27),'teal',.025)
 for i in range(3):
  x=(i-1)*.43
  cube((x,.20,1.04),(.31,.28,.14),'black',.02)
  for j in range(4):cube((x-.09+j*.06,.20,1.12),(.04,.15,.025),'bone',.005)
 # ornate front facade and relief
 prism(arch_profile(0,.21,1.26,.62),.36,.07,'red',.018)
 aquila(0,.43,.52,.48)
 bar((-.89,.71,2.10),(.89,.71,2.10),.038,'brass')
 cube((0,.57,1.94),(1.37,.11,.14),'black',.02)
 for x in (-.53,.53):cube((x,.63,1.94),(.23,.035,.065),'glow',.008)
 for x in (-.7,.7):
  cable([(x,.70,2.05),(x,.72,1.91),(x,.72,1.78)],.017,'copper')
  cyl((x,.72,1.72),.065,.13,'brass',8)
  cyl((x,.72,1.64),.043,.08,'warm',8)
def relief():
 # Devotional devotional panel: carved pointed arch with sculptural skull and wings.
 prism(arch_profile(0,0,1.04,1.30),.02,.08,'black',.025)
 prism(arch_profile(0,.055,.94,1.20),.08,.055,'brass',.015)
 prism(arch_profile(0,.11,.79,1.05),.13,.052,'red',.015)
 aquila(0,.19,.53,.42);skull(0,.27,.68,.38)
 for x in (-.39,.39):
  bar((x,.20,.16),(x,.20,.69),.039,'edge',8)
  torus((x,.21,.23),.055,.014,'brass',rot=(pi/2,0,0),segments=10)
  cyl((x,.24,.16),.037,.13,'warm',8)
 for x in (-.42,.42):rivets([x],[.12,.77],.18,.025)
 cube((0,.195,.065),(.46,.13,.09),'brass',.015)
def enc(fmt,data):
 ar=array.array(fmt,data)
 if sys.byteorder!='little': ar.byteswap()
 return base64.b64encode(ar.tobytes()).decode()
def export(name):
 dg=bpy.context.evaluated_depsgraph_get();bpy.context.view_layer.update()
 raw=[];lo=[float('inf')]*3;hi=[float('-inf')]*3
 for o in bpy.context.scene.objects:
  if o.type not in ('MESH','CURVE'):continue
  ev=o.evaluated_get(dg);me=ev.to_mesh();me.calc_loop_triangles()
  mw=ev.matrix_world;nm=mw.to_3x3().inverted_safe().transposed()
  mats=me.materials
  for t in me.loop_triangles:
   vals=[]; mn=mats[t.material_index].name if len(mats) else 'gunmetal'; gl=mn in ('warm','glow')
   for i in t.loops:
    loop=me.loops[i];v=mw@me.vertices[loop.vertex_index].co;n=(nm@me.corner_normals[i].vector).normalized()
    p=(v.x,v.z,-v.y); no=(n.x,n.z,-n.y)
    # 3D deterministic vertex patina, scratches and oxidized copper variation.
    base=PALETTE[mn];k=1+.22*noise_vector(v*11)[0]+.10*noise_vector(v*29)[1] if not gl else 1
    hue=(.04*max(0,noise_vector(v*5)[0]),.014,0) if mn not in ('bone','warm','glow','black') else (0,0,0)
    color=tuple(min(255,max(0,round(255*(base[j]*k+hue[j])))) for j in range(3))
    for j in range(3):lo[j]=min(lo[j],p[j]);hi[j]=max(hi[j],p[j])
    vals.append((p,no,color))
   raw.append((gl,vals))
  ev.to_mesh_clear()
 center=[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2];dims=[hi[i]-lo[i] for i in range(3)]
 result={'size':[round(x,4) for x in dims],'groups':[]}
 for glow in (False,True):
  pos=[];nor=[];col=[];idx=[];seen={}
  for gl,vs in raw:
   if gl!=glow:continue
   for p,n,c in vs:
    pp=tuple(round((p[i]-center[i])/dims[i]*30000) for i in range(3));nn=tuple(round(x*127) for x in n)
    key=pp+nn+c
    if key not in seen:
     seen[key]=len(pos)//3;pos.extend(pp);nor.extend(nn);col.extend(c)
    idx.append(seen[key])
  if not idx:continue
  assert max(idx)<65536
  result['groups'].append({'glow':glow,'p':enc('h',pos),'n':enc('b',nor),'c':enc('B',col),'i':enc('H',idx),'triangles':len(idx)//3})
 with open(os.path.join(OUT,name+'.json'),'w') as f:json.dump(result,f,separators=(',',':'))
 print('EXPORTED',name,len(raw),dims,[len(x['p']) for x in result['groups']])
for n,fn in [('cargo',crate),('generator',tank),('kiosk',stall),('reliquary',relief)]:
 reset();fn();export(n)
