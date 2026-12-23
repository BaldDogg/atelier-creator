import fs from 'node:fs';
import * as THREE from 'three';
import {decorate} from './gothic.js';
import assert from 'node:assert/strict';
// Exercise every environment-building path with real Three geometry and a stub
// canvas context. Render/visual quality is tested separately in the browser.
const grad={addColorStop(){}};
const ctx=new Proxy({}, {get(o,k){if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;return o[k]||(()=>{});}});
globalThis.document={createElement(){return {width:0,height:0,getContext:()=>ctx}}};
const world=JSON.parse(fs.readFileSync(new URL('./world.json',import.meta.url)));
const scene=new THREE.Scene(),geo=new THREE.BoxGeometry(1,1,1);
const base=(c,m=.3)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:.72});
const box=(p,m,x,y,z,w,h,d)=>{let o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(w,h,d);p.add(o);return o};
const env=decorate(scene,world,box,base,{});
env.update(.016);env.update(.25);
let objects=0,finite=true;scene.traverse(o=>{objects++;o.updateMatrix();finite&&=o.matrix.elements.every(Number.isFinite)});
assert(finite);assert(objects>1000);assert(world.props.length===world.propTypes.length);
const keys=new Set();for(const o of scene.children)if(o.isMesh&&!o.material.transparent)keys.add(o.geometry.uuid+':'+o.material.uuid);
console.log({sceneObjects:objects,staticBatches:keys.size,props:world.props.length});
