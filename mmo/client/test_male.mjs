import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULTS,deformSource,fitAttachment,gameAppearance,bodyMaterialGroups,GARMENTS,applyOutfit,selectedGarments} from '../../src/state.mjs';
import {avatarResources} from '../../src/world-avatar-assets.mjs';
import {NPC_APPEARANCES} from './npc-appearance.js';
const json=name=>{const d=JSON.parse(readFileSync(new URL('../../src/assets/'+name+'.json',import.meta.url)));return d.gzip?JSON.parse(gunzipSync(Buffer.from(d.gzip,'base64'))):d;};
const mesh=json('female');mesh.male=json('male-morphs');mesh.felinid=json('felinid-morphs');
const female=deformSource(mesh,DEFAULTS), maleState=gameAppearance({bodyType:'male',height:178,kit:'guard'}), male=deformSource(mesh,maleState);
assert.equal(maleState.bodyType,'male');assert.equal(maleState.kit,'guard');
assert.equal(gameAppearance({bodyType:'invalid'}).bodyType,'female');
assert(male.every(Number.isFinite));
let count=0;for(let i=0;i<male.length;i+=3)if(Math.hypot(male[i]-female[i],male[i+1]-female[i+1],male[i+2]-female[i+2])>.03)count++;
assert(count>8000,'full base must differ, not face-only');
assert.deepEqual(deformSource(mesh,DEFAULTS),female,'switching male -> female must not mutate source');
for(const [role,preset] of Object.entries(NPC_APPEARANCES)){
 const state=gameAppearance({...preset,kit:preset.kit||role}), source=deformSource(mesh,state),garments={};
 for(const name of selectedGarments(state)){
  if(!GARMENTS[name])continue;
  const g=json(name);garments[name]=g;
  const fit=fitAttachment(g.fit,source,new Float32Array(g.fit.rows.length*3));
  assert(fit.every(Number.isFinite),role+' '+name);
 }
 assert(bodyMaterialGroups(mesh,state,garments).flat().length>0);
 const resources=avatarResources(state,[],GARMENTS,true);
 if(state.bodyType==='male')assert(resources.textures.includes('skin-male')&&!resources.textures.includes('skin'));
}
for(const key of ['weight','muscle','chest','shoulders','hips','jaw','noseWidth','arms','legs']){
 for(const v of [-100,100]){const source=deformSource(mesh,{...maleState,[key]:v});assert(source.every(Number.isFinite));assert(source.some((n,i)=>n!==male[i]),key);}
}
applyOutfit(maleState,'nude');assert.equal(maleState.kit,'none');assert.equal(maleState.bodyType,'male');assert.equal(maleState.top,'none');
console.log('PASS actual CC0 male base; '+count+' vertices differ; male-specific muscle/weight/chest controls, fitting, textures, NPC morphs and outfit reset');
