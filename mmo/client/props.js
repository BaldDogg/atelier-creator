import * as THREE from 'three';
/**
 * Original baked Blender geometry pack. Meshes are quantized, indexed,
 * mirrored into instances, and grouped by material (only two draws per
 * model type). Collision remains entirely in the shared world.json.
 */
const modelNames=['cargo','generator','kiosk','reliquary'];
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
  geom.setIndex(new THREE.BufferAttribute(idx,1));geom.computeBoundingSphere();
  return geom;
}
function transform(x,y,z,w,h,d,angle){
  const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),angle);
  const turned=Math.abs(Math.sin(angle))>.7;
  return new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(turned?d:w,h,turned?w:d));
}
export function buildProps(world,models){
  const groups={cargo:[],generator:[],kiosk:[],reliquary:[]};
  const names={crate:'cargo',tank:'generator',stall:'kiosk'};
  for(const [i,[x,z,w,d,h]] of (world.props||[]).entries()){
    const kind=names[world.propTypes[i]];
    if(!kind)throw new Error('Unknown world prop '+world.propTypes[i]);
    groups[kind].push(transform(x,0,z,w*.98,h*.98,d*.98,x<0?-Math.PI/2:Math.PI/2));
  }
  // Existing portal pillars: thin wall reliefs mounted within the pillar face allowance.
  for(const x of [-7,7])groups.reliquary.push(transform(x,1.14,.67,.91,.94,.18,Math.PI));
  for(const x of [-5.7,5.7])groups.reliquary.push(transform(x,.7,-17.84,1.14,1.36,.22,Math.PI));
  const result=new THREE.Group();result.name='Original hive meshes';
  try {
    for(const name of modelNames){
      const model=models[name],matrices=groups[name];
      if(!model||!Array.isArray(model.groups)||!model.groups.length)throw new Error('Missing model '+name);
      for(const part of model.groups){
        const g=geometry(part),m=new THREE.InstancedMesh(g,part.glow?emissive:standard,matrices.length);
        m.name=name+(part.glow?' lights':' body');
        matrices.forEach((v,i)=>m.setMatrixAt(i,v));m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();
        result.add(m);
      }
    }
  } catch(e){result.traverse(o=>{if(o.isMesh)o.geometry.dispose()});throw e}
  return result;
}
export async function loadProps(scene,world){
  // Fetch and build fully before adding: if one file fails, caller may safely keep the old props.
  const entries=await Promise.all(modelNames.map(async name=>{
    const r=await fetch(new URL('./models/'+name+'.json',import.meta.url));
    if(!r.ok)throw new Error('Cannot load '+name+': '+r.status);
    return [name,await r.json()];
  }));
  const root=buildProps(world,Object.fromEntries(entries));scene.add(root);return root;
}
