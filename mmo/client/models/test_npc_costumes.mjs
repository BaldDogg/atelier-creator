import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {equipNPCCostume} from '../npc-costumes.js';
// Pass sampled points from the real Atelier rest body if available.
// Additional fallback anatomically proportioned point sections exercise fitting
// without depending on original asset files in a minimal source checkout.
const defaultHeight=1.81;
let h=defaultHeight;
let points=[],fixtures=null;
if(process.argv[2]){const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));if(Array.isArray(data))points=data;else fixtures=data;}
if(!points.length&&!fixtures)for(let i=0;i<80;i++){
 const y=i/79,a=y>.84?[.059,.063]:y>.77?[.119,.055]:y>.63?[.114,.073]:y>.52?[.092,.062]:y>.42?[.100,.075]:[.073,.052];
 for(let j=0;j<24;j++){const t=j/24*Math.PI*2;points.push([Math.sin(t)*a[0]*h,y*h+.065,Math.cos(t)*a[1]*h]);}
}
function makeMesh(p){let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p.flat(),3));return new THREE.Mesh(g);}
const counts={};
for(const style of ['prefect','merchant','guard','enginseer','worker']){
 const fixture=fixtures?.[style];h=fixture?.height||defaultHeight;const body=fixture?.body||points;
 const headPoints=body.filter(p=>p[1]>.84*h+.065),min=headPoints.reduce((a,p)=>a.map((v,i)=>Math.min(v,p[i])),[Infinity,Infinity,Infinity]),max=headPoints.reduce((a,p)=>a.map((v,i)=>Math.max(v,p[i])),[-Infinity,-Infinity,-Infinity]);
 const frame=fixture?.headFrame||{center:min.map((v,i)=>(v+max[i])/2),width:max[0]-min[0],height:max[1]-min[1],front:max[2]};
 const garments=Object.fromEntries(Object.entries(fixture?.garments||{}).map(([name,p])=>[name,{object:makeMesh(p)}]));
 const model={height:h,character:new THREE.Group(),body:makeMesh(body),headFrame:frame,garments};
 model.character.position.y=-.065;
 for(const [name,y] of [['pelvis',.51],['chest',.68],['upper-1',.79],['upper1',.79],['shin-1',.27],['shin1',.27],['forearm-1',.63],['forearm1',.63]]){
  const bone=new THREE.Bone();bone.name=name;bone.position.y=y*h;model.character.add(bone);
 }
 model.character.add(model.body);
 const kit=equipNPCCostume(model,style),meshes=kit.meshes;
 assert.ok(meshes.length>=3,style);
 let tris=0,minY=Infinity,maxY=-Infinity;
 model.character.updateWorldMatrix(true,true);
 for(const m of meshes){
  assert.ok(m.parent.isBone,style);
  const p=m.geometry.attributes.position,n=m.geometry.attributes.normal;
  assert.ok(p.count>3&&n.count===p.count,style);
  assert.ok(p.array.every(Number.isFinite)&&n.array.every(Number.isFinite),style);
  tris+=m.geometry.index.count/3;
  for(let i=0;i<p.count;i++){
   const v=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
   assert.ok(Math.abs(v.x)<.7&&Math.abs(v.z)<.65,style+' unreasonable bounds: '+v.toArray());
   minY=Math.min(minY,v.y);maxY=Math.max(maxY,v.y);
  }
 }
 assert.ok(minY>=-.025&&maxY<2.10,style+' y '+minY+' '+maxY);
 assert.ok(tris<30000,style+' triangles '+tris);
 counts[style]={draws:meshes.length,tris,minY:+minY.toFixed(3),maxY:+maxY.toFixed(3)};
 kit.dispose();assert.equal(kit.meshes.length,0);
}
console.log('Costume fitting tests passed',counts);
