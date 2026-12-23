import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {buildProps,unpackModel} from '../props.js';
const world=JSON.parse(fs.readFileSync(new URL('../world.json',import.meta.url),'utf8'));
const names=['cargo','generator','kiosk','reliquary','landmark-pier','landmark-arch','landmark-vox'];
const models=Object.fromEntries(await Promise.all(names.map(async name=>[name,await unpackModel(JSON.parse(fs.readFileSync(new URL(name+'.json',import.meta.url),'utf8')))])));
const root=buildProps(world,models);
assert.equal(root.children.length,13);
const matrix=new THREE.Matrix4();
for(const mesh of root.children){
  const meshPos=mesh.geometry.attributes.position.array;
  assert.ok(meshPos.every(Number.isFinite));
  assert.ok(meshPos.every((v,i)=>i%3===1?v>=-1e-4&&v<=1.0001:Math.abs(v)<.501));
  assert.ok(mesh.geometry.boundingSphere.radius>0);
  assert.ok(mesh.geometry.index.count>0);
  assert.ok(mesh.count>0);
  if(mesh.name.startsWith('landmark-')){
    assert.ok(mesh.geometry.attributes.uv.array.every(Number.isFinite));
    assert.equal(mesh.geometry.attributes.uv.count,mesh.geometry.attributes.position.count);
    mesh.geometry.computeBoundingBox();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);const bounds=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
      if(mesh.name.startsWith('landmark-arch'))assert(bounds.min.y>=5.45,'overhead arch cannot block walkable route');
      if(mesh.name.startsWith('landmark-pier')){
        const center=bounds.getCenter(new THREE.Vector3()),footprint=world.barriers.find(([x,z])=>Math.abs(center.x-x)<.2&&Math.abs(center.z-z)<.2);
        assert(footprint);const [x,z,w,d]=footprint;
        assert(bounds.min.x>=x-w/2-.001&&bounds.max.x<=x+w/2+.001);
        assert(bounds.min.z>=z-d/2-.001&&bounds.max.z<=z+d/2+.001);
      }
    }
  }
}
assert.equal(root.children.reduce((s,m)=>s+m.count,0),46);
const triangles=root.children.reduce((s,m)=>s+m.count*m.geometry.index.count/3,0);
assert(triangles<145000,triangles+' triangles above prop budget');
assert.throws(()=>buildProps(world,{}));
console.log('Asset validation passed',root.children.map(m=>[m.name,m.count,m.geometry.index.count/3]),'combined instanced triangles',triangles);
