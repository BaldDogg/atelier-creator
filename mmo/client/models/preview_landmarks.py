"""Offline material/geometry render from the exact game mesh buffers.
Run: LANDMARK_PREVIEW=/tmp/landmarks.png blender -b -t 4 -P preview_landmarks.py
The preview does not edit or publish the game."""
import bpy, math, mathutils, array, json, base64, gzip, os, sys
from mathutils import Vector
from pathlib import Path
out=Path(__file__).parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def dec(fmt,data):
 ar=array.array(fmt);ar.frombytes(base64.b64decode(data))
 if sys.byteorder!='little':ar.byteswap()
 return ar
def load(name):
 d=json.loads((out/(name+'.json')).read_text());return json.loads(gzip.decompress(base64.b64decode(d['data'])))
def material(glow=False):
 m=bpy.data.materials.new('landmark preview glow' if glow else 'landmark textured surfaces');m.use_nodes=True
 n=m.node_tree.nodes;l=m.node_tree.links;bs=n.get('Principled BSDF');vc=n.new('ShaderNodeVertexColor');vc.layer_name='Tint'
 if glow:l.new(vc.outputs['Color'],bs.inputs['Base Color']);l.new(vc.outputs['Color'],bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=1.5
 else:
  albedo=n.new('ShaderNodeTexImage');albedo.image=bpy.data.images.load(os.environ.get('LANDMARK_ALBEDO',str(out/'landmark-albedo.webp')),check_existing=True)
  mix=n.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;l.new(vc.outputs['Color'],mix.inputs[1]);l.new(albedo.outputs['Color'],mix.inputs[2]);l.new(mix.outputs['Color'],bs.inputs['Base Color'])
  normal=n.new('ShaderNodeTexImage');normal.image=bpy.data.images.load(os.environ.get('LANDMARK_NORMAL',str(out/'landmark-normal.webp')),check_existing=True);normal.image.colorspace_settings.name='Non-Color'
  nm=n.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.75;l.new(normal.outputs['Color'],nm.inputs['Color']);l.new(nm.outputs['Normal'],bs.inputs['Normal'])
  rough=n.new('ShaderNodeTexImage');rough.image=bpy.data.images.load(os.environ.get('LANDMARK_ROUGH',str(out/'landmark-rough.webp')),check_existing=True);rough.image.colorspace_settings.name='Non-Color';l.new(rough.outputs['Color'],bs.inputs['Roughness']);bs.inputs['Metallic'].default_value=.27
 if os.environ.get('LANDMARK_SIMPLE')=='1' and not glow:
  for input_name in ['Base Color','Normal','Roughness']:
   for link in list(bs.inputs[input_name].links):l.remove(link)
  l.new(vc.outputs['Color'],bs.inputs['Base Color']);bs.inputs['Roughness'].default_value=.8
 return m
materials=[material(),material(True)]
def place(name,offset,scale):
 for part in load(name)['groups']:
  p,n,c,u,i=[dec(fmt,part[k]) for fmt,k in [('h','p'),('b','n'),('B','c'),('h','u'),('H','i')]]
  verts=[((p[j]/30000)*scale[0]+offset[0],-(p[j+2]/30000)*scale[2]-offset[2],(p[j+1]/30000)*scale[1]+offset[1]) for j in range(0,len(p),3)]
  mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],[tuple(i[j:j+3]) for j in range(0,len(i),3)]);mesh.update();mesh.materials.append(materials[int(part['glow'])])
  # Normals can reallocate Blender's corner attributes, so finalize them
  # before creating and filling the new UV/color layers.
  for face in mesh.polygons:face.use_smooth=True
  mesh.normals_split_custom_set_from_vertices([(n[j]/127,-n[j+2]/127,n[j+1]/127) for j in range(0,len(n),3)])
  layer=mesh.uv_layers.new(name='SurfaceUV');colors=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='CORNER')
  # Reacquire by name after the color attribute allocation invalidates earlier
  # Blender RNA mesh pointers.
  layer=mesh.uv_layers.get('SurfaceUV');colors=mesh.color_attributes.get('Tint')
  uv_data=[];color_data=[]
  for l in mesh.loops:
   k=l.vertex_index;uv_data.extend((u[2*k]/1024,u[2*k+1]/1024))
   color_data.extend((c[3*k]/255,c[3*k+1]/255,c[3*k+2]/255,1))
  layer.data.foreach_set('uv',uv_data);colors.data.foreach_set('color',color_data)
  if os.environ.get('LANDMARK_DEBUG')=='1':print(name,'actual color',list(mesh.color_attributes['Tint'].data[0].color),color_data[:4],flush=True)
  o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
for x in (-7,7):place('landmark-pier',(x,0,0),(1.24,6.65,1.28))
place('landmark-arch',(0,5.48,0),(14.4,4.35,1.45))
for x in (-4.2,4.2):place('landmark-vox',(x,0,4.0),(.82,1.54,.75))
def plain(name,color,rough=.8):
 m=bpy.data.materials.new(name);m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=rough;return m
bpy.ops.mesh.primitive_plane_add(size=75);bpy.context.object.data.materials.append(plain('weathered street',(.09,.10,.10)))
# Background keeps the presentation legible and gives the silhouettes contrast.
for side in (-1,1):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(side*13,1.5,7));o=bpy.context.object;o.scale=(8,12,14);o.data.materials.append(plain('industrial backdrop',(.045,.054,.052)))
def light(name,typ,loc,power,color,size=4,target=(0,0,3.8)):
 d=bpy.data.lights.new(name,typ);d.energy=power;d.color=color
 if typ=='AREA':d.shape='DISK';d.size=size
 o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
light('golden key','AREA',(-5,-9,10),2000,(1,.72,.41),9)
light('cool fill','AREA',(8,-7,7),1800,(.42,.70,1),8)
light('back light','AREA',(0,5,11),2100,(.7,.53,.30),7)
light('console highlights','AREA',(1,-8,3),650,(1,.82,.59),5,(0,-4,1))
scene=bpy.context.scene
scene.world.color=(.09,.10,.12)
c=bpy.data.cameras.new('Hero camera');cam=bpy.data.objects.new('Hero camera',c);bpy.context.collection.objects.link(cam);cam.location=(7.8,-19.3,7.2);cam.rotation_euler=(Vector((0,-.8,4.5))-cam.location).to_track_quat('-Z','Y').to_euler();c.lens=37;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=int(os.environ.get('LANDMARK_SAMPLES','24'));scene.cycles.use_denoising=False
scene.render.resolution_x=1000;scene.render.resolution_y=720;scene.render.resolution_percentage=100
scene.render.filepath=os.environ.get('LANDMARK_PREVIEW','/tmp/landmarks.png');scene.view_settings.view_transform='AgX';
if os.environ.get('LANDMARK_DEBUG')!='1':bpy.ops.render.render(write_still=True)
print('PREVIEW',scene.render.filepath)
