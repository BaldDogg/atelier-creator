import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildProps} from '../props.js';
const world=JSON.parse(fs.readFileSync(new URL('../world.json',import.meta.url),'utf8'));
const names=['cargo','generator','kiosk','reliquary'];
const models=Object.fromEntries(names.map(name=>[name,JSON.parse(fs.readFileSync(new URL(name+'.json',import.meta.url),'utf8'))]));
const root=buildProps(world,models);
assert.equal(root.children.length,8);
for(const mesh of root.children){
  const meshPos=mesh.geometry.attributes.position.array;
  assert.ok(meshPos.every(Number.isFinite));
  assert.ok(meshPos.every((v,i)=> i%3===1?v>=-1e-4&&v<=1.0001:Math.abs(v)<.501));
  assert.ok(mesh.geometry.boundingSphere.radius>0);
  assert.ok(mesh.geometry.index.count>0);
  assert.ok(mesh.count>0);
}
assert.equal(root.children.reduce((s,m)=>s+m.count,0),2*(world.props.length+4));
assert.ok(root.children.reduce((s,m)=>s+m.count*m.geometry.index.count/3,0)<60000);
assert.throws(()=>buildProps(world,{}));
console.log('Asset validation passed',root.children.map(m=>[m.name,m.count,m.geometry.index.count/3]));
