import * as THREE from 'three';
/**
 * Original baked Blender geometry pack. Meshes are quantized, indexed,
 * mirrored into instances, and grouped by material (only two draws per
 * model type). Collision remains entirely in the shared world.json.
 */
const modelNames=['cargo','generator','kiosk','reliquary','landmark-pier','landmark-arch','landmark-vox'];
const landmarks=new Set(modelNames.slice(4));
export async function unpackModel(data){
  if(data?.format!=='gzip+json')return data;
  const compressed=new Blob([buffer(data.data)]);
  return JSON.parse(await new Response(compressed.stream().pipeThrough(new DecompressionStream('gzip'))).text());
}
const standard=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.22,roughness:.79});
const emissive=new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true,toneMapped:false});
function buffer(text){
  if(typeof text!=='string')throw new Error('Bad mesh data');
  const raw=atob(text),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes.buffer;
}
function geometry(data){
  const posQ=new Int16Array(buffer(data.p)),nor=new Int8Array(buffer(data.n)),color=new Uint8Array(buffer(data.c)),idx=new Uint16Array(buffer(data.i));
  if(!posQ.length||posQ.length%3||nor.length!==posQ.length||color.length!==posQ.length||idx.length!==data.triangles*3)throw new Error('Invalid mesh geometry');
  const pos=new Float32Array(posQ.length);for(let i=0;i<pos.length;i++)pos[i]=posQ[i]/30000;
  for(let i=0;i<idx.length;i++)if(idx[i]>=pos.length/3)throw new Error('Invalid mesh index');
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geom.setAttribute('normal',new THREE.BufferAttribute(nor,3,true));
  geom.setAttribute('color',new THREE.BufferAttribute(color,3,true));
  if(data.u){const uq=new Int16Array(buffer(data.u));if(uq.length!==posQ.length/3*2)throw new Error('Invalid mesh UV');const uv=new Float32Array(uq.length);for(let i=0;i<uq.length;i++)uv[i]=uq[i]/1024;geom.setAttribute('uv',new THREE.BufferAttribute(uv,2))}
  geom.setIndex(new THREE.BufferAttribute(idx,1));geom.computeBoundingSphere();
  return geom;
}
function transform(x,y,z,w,h,d,angle){
  const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),angle);
  const turned=Math.abs(Math.sin(angle))>.7;
  return new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(turned?d:w,h,turned?w:d));
}
export function buildProps(world,models,textures=null){
  const groups=Object.fromEntries(modelNames.map(name=>[name,[]]));
  const landmarkMaterial=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.27,roughness:.80,map:textures?.[0]||null,normalMap:textures?.[1]||null,roughnessMap:textures?.[2]||null,normalScale:new THREE.Vector2(.75,.75)});
  const names={crate:'cargo',tank:'generator',stall:'kiosk'};
  for(const [i,[x,z,w,d,h]] of (world.props||[]).entries()){
    const kind=names[world.propTypes[i]];
    if(!kind)throw new Error('Unknown world prop '+world.propTypes[i]);
    groups[kind].push(transform(x,0,z,w*.98,h*.98,d*.98,x<0?-Math.PI/2:Math.PI/2));
  }
  // Existing portal pillars: thin wall reliefs mounted within the pillar face allowance.
  for(const x of [-7,7])groups.reliquary.push(transform(x,1.14,.67,.91,.94,.18,Math.PI));
  for(const x of [-5.7,5.7])groups.reliquary.push(transform(x,.7,-17.84,1.14,1.36,.22,Math.PI));
  // Landmark piers stay inside the existing barrier footprints. Both arches
  // start above 5.35m and are non-blocking overhead architecture.
  for(const x of [-7,7])groups['landmark-pier'].push(transform(x,0,0,1.24,6.65,1.28,0));
  for(const x of [-5.7,5.7])groups['landmark-pier'].push(transform(x,0,-19,2.08,8.2,1.93,0));
  groups['landmark-arch'].push(transform(0,5.48,0,14.4,4.35,1.45,0));
  groups['landmark-arch'].push(transform(0,6.35,-19,12.4,6.35,1.72,0));
  for(const [x,z] of world.terminals)groups['landmark-vox'].push(transform(x,0,z,.82,1.54,.75,0));
  const result=new THREE.Group();result.name='Original hive meshes · vaulted checkpoint kit';
  try {
    for(const name of modelNames){
      const model=models[name],matrices=groups[name];
      if(!model||!Array.isArray(model.groups)||!model.groups.length)throw new Error('Missing model '+name);
      for(const part of model.groups){
        const g=geometry(part),m=new THREE.InstancedMesh(g,part.glow?emissive:landmarks.has(name)?landmarkMaterial:standard,matrices.length);
        m.name=name+(part.glow?' lights':' body');
        matrices.forEach((v,i)=>m.setMatrixAt(i,v));m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();
        result.add(m);
      }
    }
  } catch(e){result.traverse(o=>{if(o.isMesh)o.geometry.dispose()});landmarkMaterial.dispose();throw e}
  return result;
}
export async function loadProps(scene,world){
  // Fetch and build fully before adding: if one file fails, caller may safely keep the old props.
  const entries=await Promise.all(modelNames.map(async name=>{
    const r=await fetch(new URL('./models/'+name+'.json',import.meta.url));
    if(!r.ok)throw new Error('Cannot load '+name+': '+r.status);
    return [name,await unpackModel(await r.json())];
  }));
  let textures=null;
  try {const loader=new THREE.TextureLoader();textures=await Promise.all(['albedo','normal','rough'].map(async(name,i)=>{const t=await loader.loadAsync(new URL('./models/landmark-'+name+'.webp',import.meta.url).href);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=i===0?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=4;return t}));}
  catch(error){console.warn('Landmark surface textures unavailable; vertex colors retained',error)}
  const root=buildProps(world,Object.fromEntries(entries),textures);scene.add(root);return root;
}
