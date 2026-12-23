import * as THREE from 'three';
/* Original Blender-cast double-headed heraldry; vertex-patina metal and
 * real modeled relief, not a canvas glyph or wireframe V. */
const placements=[
  // Suspended directly below the market sign: in default eye-level view.
  {x:0,y:4.03,z:.79,w:3.60,depth:.39},
  // Forge checkpoint's upper cornice.
  {x:0,y:13.93,z:-18.05,w:4.70,depth:.51},
  // Smaller low reliefs on the faces of the existing market barriers.
  {x:-7,y:.65,z:4.61,w:.99,depth:.09},
  {x:7,y:.65,z:4.61,w:.99,depth:.09},
  // Checkpoint pillar medallions, between reliquaries and tall banners.
  {x:-5.7,y:2.34,z:-17.81,w:.80,depth:.10},
  {x:5.7,y:2.34,z:-17.81,w:.80,depth:.10}
];
function b64(text){
  if(typeof text!=='string')throw new Error('Bad aquila data');
  const raw=atob(text),b=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);
  return b;
}
export async function decodeAquila(packed){
  if(packed?.encoding!=='gzip-base64')throw new Error('Unsupported aquila format');
  const stream=new Blob([b64(packed.mesh)]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}
export function buildAquilas(data){
  const qpos=new Int16Array(b64(data.p).buffer),normal=new Int8Array(b64(data.n).buffer),
  color=b64(data.c),indices=new Uint16Array(b64(data.i).buffer);
  if(!qpos.length||qpos.length%3||normal.length!==qpos.length||color.length!==qpos.length||indices.length!==data.triangles*3||data.size?.length!==3||!data.size.every(n=>n>0&&Number.isFinite(n)))throw new Error('Invalid aquila geometry');
  const pos=new Float32Array(qpos.length);for(let i=0;i<pos.length;i++)pos[i]=qpos[i]/30000;
  for(let i=0;i<indices.length;i++)if(indices[i]>=pos.length/3)throw new Error('Invalid aquila index');
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geom.setAttribute('normal',new THREE.BufferAttribute(normal,3,true));
  geom.setAttribute('color',new THREE.BufferAttribute(color,3,true));
  geom.setIndex(new THREE.BufferAttribute(indices,1));geom.computeBoundingSphere();
  const mat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.40,roughness:.52});
  const inst=new THREE.InstancedMesh(geom,mat,placements.length);inst.name='Cast double-headed aquila';
  const rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
  placements.forEach(({x,y,z,w,depth},i)=>{
    const h=w*data.size[1]/data.size[0];
    inst.setMatrixAt(i,new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),rotation,new THREE.Vector3(w,h,depth)));
  });
  inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();
  const group=new THREE.Group();group.name='Original imperial heraldry';group.add(inst);return group;
}
export async function loadAquilas(scene){
  const res=await fetch(new URL('./models/aquila.json',import.meta.url));
  if(!res.ok)throw new Error('Aquila unavailable: '+res.status);
  const data=await decodeAquila(await res.json());
  const group=buildAquilas(data);scene.add(group);return group;
}
// Transparent orthographic render of the very same baked sculpture. Await
// once, then use drawImage(icon,...) for signs and banners.
export async function loadAquilaIcon(){
  const icon=new Image();icon.src=new URL('./models/aquila.png',import.meta.url).href;await icon.decode();return icon;
}
