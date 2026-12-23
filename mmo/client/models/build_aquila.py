"""Original Imperial heraldic double-headed eagle, hand-authored polygon relief.
Blender 4.x exports a quantized indexed mesh with weathered vertex colors and
optionally renders a transparent front-facing emblem from the very same sculpture.
No imported meshes or textures; independent original design."""
import bpy, math, sys, os, array, json, base64, gzip
from mathutils import Vector
from mathutils.noise import noise_vector
OUT=os.path.dirname(os.path.abspath(__file__))
P={
 'darkBronze':(0.20,0.109,0.036), 'blackBronze':(0.08,0.048,0.015),
 'bronze':(0.39,0.24,0.067),'gold':(0.62,0.40,0.105),
 'highlight':(0.83,0.63,0.23),'oxidized':(0.26,0.15,0.038),
 'black':(0.028,0.022,0.012),
}
M={}
def material(name):
 if name not in M:
  m=bpy.data.materials.new(name);m.diffuse_color=(*P[name],1);m.use_nodes=True
  bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*P[name],1)
  bs.inputs['Metallic'].default_value=.60 if name!='black' else .2
  bs.inputs['Roughness'].default_value=.44 if name in ('gold','highlight') else .61
  M[name]=m
 return M[name]
def finish(o,name,bevel=.012,smooth=False):
 o.data.materials.append(material(name))
 if smooth:
  for p in o.data.polygons:p.use_smooth=True
 if bevel:
  mod=o.modifiers.new('Cast and filed edges','BEVEL');mod.width=bevel;mod.segments=1
  mod=o.modifiers.new('Machined normal weights','WEIGHTED_NORMAL');mod.keep_sharp=True
 return o
def prism(outline,y,thick,name,bevel=.013):
 # relief profile viewed from +Y, X horizontal and Z vertical
 n=len(outline);v=[(x,y-thick/2,z) for x,z in outline]+[(x,y+thick/2,z) for x,z in outline]
 f=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 me=bpy.data.meshes.new('Casting');me.from_pydata(v,[],f);me.update()
 o=bpy.data.objects.new('Casting',me);bpy.context.collection.objects.link(o)
 import bmesh
 bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
 return finish(o,name,bevel)
def mirror(pts,s):return [(x*s,z) for x,z in pts]
def ell(loc,scale,name,segments=16,rings=8):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc)
 o=bpy.context.object;o.scale=scale;return finish(o,name,0,True)
def rod(a,b,r,name,n=8):
 a,b=Vector(a),Vector(b);d=b-a
 bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r,depth=d.length,location=(a+b)*.5)
 o=bpy.context.object;o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y')
 return finish(o,name,0,True)
def ring(loc,major,minor,name):
 bpy.ops.mesh.primitive_torus_add(major_segments=16,minor_segments=6,location=loc,rotation=(math.pi/2,0,0),major_radius=major,minor_radius=minor)
 return finish(bpy.context.object,name,0,True)
def inset(pts,f=.81):
 c=(sum(p[0] for p in pts)/len(pts),sum(p[1] for p in pts)/len(pts))
 return [(c[0]+(x-c[0])*f,c[1]+(z-c[1])*f) for x,z in pts]
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
# Sculptural shoulder-to-wing backing with deep bronze edges. The spread
# horizontal upper wing and downward stepped feathers read at street distance.
for s in (-1,1):
 backing=[(.20,.39),(.42,.58),(2.66,.58),(2.69,.40),(2.49,.18),(2.20,-.08),(1.93,-.30),(1.58,-.50),(1.23,-.68),(.88,-.83),(.48,-.80),(.25,-.53)]
 prism(mirror(backing,s),0,.15,'blackBronze',.025)
 # Long primary feathers. The outer feather is near horizontal; inner
 # feathers point progressively downward. Distinct slots survive LOD.
 for i in range(9):
  x=2.61-i*.238
  top=.48-i*.013
  tipx=x-.015-i*.028
  tipz=.16-i*.103
  pts=[(x-.23,top+.035),(x+.005,top+.035),(tipx+.045,tipz+.05),(tipx-.075,tipz-.105),
       (tipx-.235,tipz-.12),(x-.29,top-.12)]
  prism(mirror(pts,s),.095+i*.005,.13,'bronze' if i%2 else 'gold',.018)
  # Faceted inlay with tapered embossed rib; leaves a blackened line between wings.
  prism(mirror(inset(pts,.72),s),.182+i*.005,.042,'gold' if i%2 else 'highlight',.009)
  finalx=(x+tipx)*.5-.1
  rod((s*(x-.14),.211+i*.005,top-.02),(s*(tipx-.09),.211+i*.005,tipz+.02),.014,'highlight',6)
 # Upper shoulder cap is a sweeping layered broad feather mantle, not a triangle.
 cap=[(.21,.30),(.41,.57),(.72,.72),(1.03,.69),(1.34,.66),(1.68,.64),(2.02,.62),(2.66,.58),(2.56,.43),(1.94,.39),(1.49,.30),(1.05,.17),(.65,.04),(.24,-.05)]
 prism(mirror(cap,s),.17,.14,'darkBronze',.025)
 for i in range(8):
  x=.37+i*.263;z=.57-max(0,i-1)*.025
  tip=.16+i*.037
  cover=[(x-.085,z-.02),(x+.14,z+.04),(x+.25,z-.065),(x+.19,z-.13),(x+.01,tip),(x-.09,tip+.065)]
  prism(mirror(cover,s),.25,.065,'gold' if i%2 else 'bronze',.013)
  rod((s*(x+.10),.305,z-.025),(s*(x+.055),.305,tip+.085),.012,'highlight',6)
 # clean upper wing highlight, long and almost perfectly horizontal.
 rod((s*.53,.263,.69),(s*2.59,.263,.58),.034,'highlight',10)
 # Opposed heads: individual curved neck, crowned avian head, prominent hooked beak.
 neck=[(.07,-.04),(.095,.38),(.13,.74),(.20,.95),(.36,1.055),(.57,1.05),(.68,.95),(.62,.85),(.44,.80),(.40,.66),(.48,.47),(.39,.21),(.31,.02)]
 prism(mirror(neck,s),.12,.25,'darkBronze',.025)
 neck2=[(.115,.12),(.153,.45),(.19,.75),(.28,.92),(.49,.97),(.58,.91),(.48,.864),(.37,.79),(.34,.61),(.39,.43),(.31,.21)]
 prism(mirror(neck2,s),.265,.13,'gold',.018)
 # Beaks extend outwards, curved hook separated from lower mandible.
 beak=[(.49,.94),(.69,1.015),(.82,.962),(.843,.867),(.78,.789),(.733,.794),(.741,.874),(.645,.864),(.51,.845)]
 prism(mirror(beak,s),.24,.17,'brass' if 'brass' in P else 'highlight',.013)
 prism(mirror([(.53,.87),(.65,.875),(.73,.864),(.76,.815),(.65,.825),(.56,.82)],s),.309,.065,'blackBronze',.006)
 # slanted brow, deep ocular recess, shining iris, layered neck plumage
 prism(mirror([(.29,.963),(.53,.977),(.643,.927),(.52,.886),(.39,.9),(.29,.91)],s),.341,.075,'highlight',.011)
 ell((s*.485,.388,.920),(.069,.025,.048),'black',12,6)
 ell((s*.514,.411,.923),(.014,.008,.014),'highlight',10,5)
 for j in range(3):
  z=.69-j*.15
  prism(mirror([(.17,z+.06),(.325,z+.12),(.38,z-.018),(.30,z-.12),(.205,z-.08)],s),.343,.062,'bronze' if j%2 else 'highlight',.01)
 # Head crest and gold rim, apart from the other head by a narrow notch.
 rod((s*.26,.31,1.025),(s*.55,.31,1.03),.023,'highlight',8)
# Tail is fan-plume cast metal below the body.
for i in range(-2,3):
 s=i*0.13
 pts=[(s*.45-.09,-.34),(s*.45+.09,-.34),(s*1.25+.095,-.92+abs(i)*.055),
      (s*1.38,-1.065+abs(i)*.077),(s*1.25-.095,-.92+abs(i)*.055)]
 prism(pts,.02,.165,'darkBronze',.019)
 prism(inset(pts,.78),.128,.074,'gold',.010)
 rod((s*.5,.176,-.42),(s*1.3,.176,-.915+abs(i)*.06),.016,'highlight',6)
# Body breast, layered heraldic shield and prominent keel. Keep clear of the two necks.
body=[(-.27,.45),(0,.57),(.27,.45),(.39,.11),(.34,-.32),(.22,-.56),(0,-.69),(-.22,-.56),(-.34,-.32),(-.39,.11)]
prism(body,.24,.28,'darkBronze',.03)
prism(inset(body,.86),.411,.10,'gold',.02)
shield=[(-.19,.28),(0,.35),(.19,.28),(.225,.04),(.185,-.23),(0,-.48),(-.185,-.23),(-.225,.04)]
prism(shield,.486,.10,'blackBronze',.019)
prism(inset(shield,.78),.547,.054,'bronze',.013)
# Central skull-like heraldic device, deliberately stylized with sockets and jaw.
ell((0,.584,.075),(.106,.06,.134),'highlight',20,10)
for x in (-.044,.044):ell((x,.639,.081),(.032,.016,.034),'black',12,6)
prism([(-.018,.027),(.018,.027),(0,.065)], 0.640,.012,'black',.001)
prism([(-.078,.020),(.078,.020),(.065,-.076),(-.065,-.076)],.615,.065,'highlight',.008)
for x in (-.045,-.015,.015,.045): rod((x,.65,-.068),(x,.65,-.020),.004,'darkBronze',5)
# Segmented keel and riveted collar.
for z in (-.18,-.265,-.35):
 prism([(-.095,z+.03),(.095,z+.03),(.0,z-.045)],.589,.027,'gold',.005)
for x,z in [(-.30,.12),(.30,.12),(-.25,-.23),(.25,-.23),(-.18,.36),(.18,.36)]:
 ell((x,.473,z),(.032,.016,.032),'highlight',10,5)
def enc(fmt,data):
 ar=array.array(fmt,data)
 if sys.byteorder!='little':ar.byteswap()
 return base64.b64encode(ar.tobytes()).decode()
def export():
 bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get()
 lo=[float('inf')]*3;hi=[float('-inf')]*3;raw=[]
 for o in bpy.context.scene.objects:
  if o.type!='MESH':continue
  ev=o.evaluated_get(dg);me=ev.to_mesh();me.calc_loop_triangles()
  mw=ev.matrix_world;nm=mw.to_3x3().inverted_safe().transposed()
  for t in me.loop_triangles:
   vals=[];name=me.materials[t.material_index].name
   for i in t.loops:
    loop=me.loops[i];v=mw@me.vertices[loop.vertex_index].co;n=(nm@me.corner_normals[i].vector).normalized()
    p=(v.x,v.z,-v.y);normal=(n.x,n.z,-n.y)
    # Patina modulates the metal on multiple spatial scales, without external textures.
    f=1+.22*noise_vector(v*17)[0]+.10*noise_vector(v*46)[1]
    c=tuple(round(255*min(1,max(0,q*f))) for q in P[name])
    for j in range(3):lo[j]=min(lo[j],p[j]);hi[j]=max(hi[j],p[j])
    vals.append((p,normal,c))
   raw.append(vals)
  ev.to_mesh_clear()
 center=[(hi[i]+lo[i])*.5 for i in range(3)];dims=[hi[i]-lo[i] for i in range(3)]
 pos=[];nor=[];col=[];idx=[];seen={}
 for tri in raw:
  for p,n,c in tri:
   pp=tuple(round((p[i]-center[i])/dims[i]*30000) for i in range(3));nn=tuple(round(x*127) for x in n)
   key=pp+nn+c
   if key not in seen:
    seen[key]=len(pos)//3;pos.extend(pp);nor.extend(nn);col.extend(c)
   idx.append(seen[key])
 assert max(idx)<65536
 result={'size':[round(x,4) for x in dims], 'p':enc('h',pos),'n':enc('b',nor),'c':enc('B',col),'i':enc('H',idx),'triangles':len(idx)//3}
 with open(os.path.join(OUT,'aquila.json'),'w') as f:json.dump({'encoding':'gzip-base64','mesh':base64.b64encode(gzip.compress(json.dumps(result,separators=(',',':')).encode(),compresslevel=9,mtime=0)).decode()},f,separators=(',',':'))
 print('EXPORTED AQUILA',len(raw),len(pos)//3,result['size'])
 return lo,hi
lo,hi=export()
if '--render' in sys.argv:
 # Same actual geometry: transparent orthographic illustration for banners and signage.
 scene=bpy.context.scene
 scene.render.engine='CYCLES';scene.cycles.samples=18;scene.cycles.use_denoising=False
 scene.render.resolution_x=768;scene.render.resolution_y=368;scene.render.resolution_percentage=100
 scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=True
 scene.render.filepath=os.path.join(OUT,'aquila.png')
 scene.world=bpy.data.worlds.new('Studio');scene.world.use_nodes=True
 scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.24,.20,.16,1)
 scene.world.node_tree.nodes['Background'].inputs[1].default_value=.45
 camloc=(0,8,0.0);bpy.ops.object.camera_add(location=camloc)
 cam=bpy.context.object;cam.rotation_euler=(Vector((0,.20,0))-cam.location).to_track_quat('-Z','Y').to_euler()
 cam.data.type='ORTHO';cam.data.ortho_scale=5.75;scene.camera=cam
 for loc,power,color,size in [((-3.5,4,4),950,(1,.80,.52),4),((3.5,4,2),700,(1,.91,.72),3),((0,3,-3),420,(.60,.67,.85),3)]:
  bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.color=color;l.data.shape='DISK';l.data.size=size
  l.rotation_euler=(Vector((0,0,0))-l.location).to_track_quat('-Z','Y').to_euler()
 scene.view_settings.view_transform='AgX'; bpy.ops.render.render(write_still=True)
