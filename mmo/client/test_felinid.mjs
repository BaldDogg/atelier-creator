import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deformSource,fitAttachment,gameAppearance,selectedGarments,DEFAULTS} from '../../src/state.mjs';
import {avatarResources} from '../../src/world-avatar-assets.mjs';
import {npcAppearance} from './npc-appearance.js';
import {GARMENTS} from '../../src/state.mjs';
const json=n=>JSON.parse(readFileSync(new URL('../../src/assets/'+n+'.json',import.meta.url)));
const mesh=json('female');mesh.male=json('male-morphs');mesh.felinid=json('felinid-morphs');const tail=json('felinid-tail');
for(const bodyType of ['female','male']){
 const human=gameAppearance({bodyType,head:'human'}),f=gameAppearance({bodyType,head:'felinid',felineEarType:'pointed',felineMuzzle:20,tailLength:115});
 assert.equal(f.head,'felinid');assert.equal(f.bodyType,bodyType);
 const norm=deformSource(mesh,human), pointed=deformSource(mesh,f),rounded=deformSource(mesh,{...f,felineEarType:'rounded'});
 assert(pointed.every(Number.isFinite)&&rounded.every(Number.isFinite));
 assert.notDeepEqual(pointed,norm);assert.notDeepEqual(rounded,pointed);assert.deepEqual(deformSource(mesh,human),norm);
 for(const state of [f,{...f,felineEars:55,felineMuzzle:0},{...f,felineEarType:'rounded',felineEars:115,felineMuzzle:80}]){
  const source=deformSource(mesh,state),fit=fitAttachment(tail.fit,source,new Float32Array(tail.fit.rows.length*3));
  assert(fit.every(Number.isFinite));assert(fit.length===tail.fit.rows.length*3);assert(Math.min(...fit)<-1);
 }
 const resources=avatarResources(f,[],GARMENTS,true);assert(resources.textures.includes('eyes-felinid')&&resources.textures.includes('felinid-tail'));
 assert(!avatarResources(human,[],GARMENTS,true).textures.includes('felinid-tail'));
}
let npc=npcAppearance('felinid',gameAppearance);assert(npc.head==='felinid'&&npc.kit==='merchant'&&selectedGarments(npc).includes('hiveTrader'));
assert.equal(gameAppearance({head:'unknown'}).head,DEFAULTS.head);
console.log('PASS actual authored pointed/rounded ear and muzzle targets, two body types, tail fitting, selected feline assets and NPC validation');
