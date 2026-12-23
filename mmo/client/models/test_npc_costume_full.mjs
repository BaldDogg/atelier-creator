import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {deformSource,fitAttachment,gameAppearance,GARMENTS,selectedGarments,bodyMaterialGroups} from '../../../src/state.mjs';
import {NPC_APPEARANCES} from '../npc-appearance.js';
import {rigAvatar} from '../rig.js';
import {equipNPCCostume} from '../npc-costumes.js';
const read=n=>{const d=JSON.parse(fs.readFileSync(new URL('../../../src/assets/'+n+'.json',import.meta.url),'utf8'));return d.gzip?JSON.parse(gunzipSync(Buffer.from(d.gzip,'base64'))):d;};
const data=read('female');data.male=read('male-morphs');data.felinid=read('felinid-morphs');
const cached={};function meshData(n){return cached[n]??=(read(n))}
function geometry(d,source,scale,floor){
 const pos=new Float32Array(d.refs.length*3);
 for(let i=0;i<d.refs.length;i++){const j=d.refs[i]*3;pos.set([source[j]*scale,(source[j+1]-floor)*scale+.065,source[j+2]*scale],i*3)}
 const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.BufferAttribute(pos,3));geom.setAttribute('uv',new THREE.Float32BufferAttribute(d.uv,2));geom.setIndex(d.indices);geom.computeVertexNormals();
 return new THREE.Mesh(geom,new THREE.MeshStandardMaterial())
}
function modelFor(state){
 const source=deformSource(data,state);let floor=Infinity,top=-Infinity;
 for(const id of data.refs){floor=Math.min(floor,source[id*3+1]);top=Math.max(top,source[id*3+1])}
 const scale=state.height/100/(top-floor),garments={},raw={};
 for(const n of selectedGarments(state)){
  if(!GARMENTS[n])continue;
  const d=meshData(n),p=new Float32Array(d.fit.rows.length*3);fitAttachment(d.fit,source,p);
  raw[n]=[d,p];
  if(GARMENTS[n].slot==='footwear')for(const id of d.refs)floor=Math.min(floor,p[id*3+1]);
 }
 const hIds=[...new Set(data.refs)].filter(id=>data.vertices[id][1]>5.3),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const id of hIds)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],source[id*3+j]);hi[j]=Math.max(hi[j],source[id*3+j])}
 const model={data,character:new THREE.Group(),height:state.height/100,body:geometry(data,source,scale,floor),headFrame:{center:[(lo[0]+hi[0])*scale*.5,((lo[1]+hi[1])*.5-floor)*scale+.065,(lo[2]+hi[2])*scale*.5],width:(hi[0]-lo[0])*scale,height:(hi[1]-lo[1])*scale,front:hi[2]*scale},garments};
 const eyeP=new Float32Array(data.eyes.fit.rows.length*3);fitAttachment(data.eyes.fit,source,eyeP);model.eyes=geometry(data.eyes,eyeP,scale,floor);
 model.character.position.y=-.065;model.character.add(model.body,model.eyes);
 model.body.geometry.setIndex(bodyMaterialGroups(data,state,Object.fromEntries(Object.entries(raw).map(([k,[d]])=>[k,d]))).flat());
 for(const [n,[d,p]] of Object.entries(raw)){const object=geometry(d,p,scale,floor);garments[n]={object};model.character.add(object)}
 return model;
}
for(const [style,appearance] of Object.entries(NPC_APPEARANCES)){
 for(const type of ['female','male']){
  for(const rigged of [true,false]){
   const state=gameAppearance({...appearance,bodyType:type,kit:appearance.kit||style}),model=modelFor(state),rig=rigged?rigAvatar(model):null;
   const suit=equipNPCCostume(model,state.kit,rig);let tri=0,articulated=0;
   assert.ok(suit.meshes.length>0);
   assert.ok(Object.keys(model.garments).some(n=>n.startsWith('hive')));
   for(const g of Object.values(model.garments)){assert(g.object.geometry.attributes.position.array.every(Number.isFinite));}
   for(const m of suit.meshes){
    const g=m.geometry;tri+=g.index.count/3;
    assert.ok(g.attributes.position.array.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite));assert.ok(g.attributes.uv);
    if(m.name.includes('articulated')||m.name.includes('tailored articulated')){articulated++;assert.equal(m.isSkinnedMesh===true,rigged);}
   }
   assert.ok(tri<14000,'Accessory geometry should be restrained, not garment shells');
   if(rigged){rig.update(.1,'walk',.3);rig.update(.1,'kneel',0);model.character.updateWorldMatrix(true,true)}
   suit.dispose();assert.equal(suit.meshes.length,0);rig?.dispose();
   console.log(style,type,rigged?'rig':'preview',{tri,articulated})
  }
 }
}

assert.deepEqual(selectedGarments(gameAppearance({bodyType:'male',kit:'prefect'})),['hiveOfficerMale','leatherShoes']);
assert.deepEqual(selectedGarments(gameAppearance({bodyType:'female',kit:'prefect'})),['hiveOfficerFemale','leatherShoes']);
assert.deepEqual(selectedGarments(gameAppearance({kit:'guard'})),['hiveGuardBase','hiveGuard']);
console.log('PASS role meshes replace the ordinary wardrobe while keeping both body types and rig');
