import assert from 'node:assert/strict';
import {gameAppearance,selectedGarments} from '../../src/state.mjs';
import {NPC_APPEARANCES,npcAppearance,NPCLoadQueue} from './npc-appearance.js';

const styles=['prefect','merchant','guard','enginseer','felinid','worker'];
assert.deepEqual(Object.keys(NPC_APPEARANCES),styles);
const edited=styles.map(name=>npcAppearance(name,gameAppearance));
for(let i=0;i<styles.length;i++){
 const preset=NPC_APPEARANCES[styles[i]],appearance=edited[i];
 assert(appearance.top!=='none'&&appearance.bottom!=='none'&&appearance.footwear!=='none');
 assert(selectedGarments(appearance).length>=2);
 for(const [key,value] of Object.entries(preset))assert.equal(appearance[key],value,styles[i]+' '+key+' ignored by validator');
}
assert.equal(edited[3].head,'robot');assert.equal(edited[4].head,'felinid');assert.equal(edited[4].kit,'merchant');
assert.equal(new Set(edited.map(s=>JSON.stringify([s.head,s.height,s.skin,s.top,s.bottom,s.hair]))).size,6);
const changed=npcAppearance('prefect',gameAppearance);changed.top='none';
assert.notEqual(npcAppearance('prefect',gameAppearance).top,'none');
console.log('PASS six individually validated Atelier presets; actual garments and footwear');
let time=0,jobs=[],disposed=0,live=0,maxLive=0,results=[];
const q=new NPCLoadQueue({
 clock:()=>time,
 start(n){
   let resolve,reject,isDisposed=false,done=false;
   const ready=new Promise((res,rej)=>{resolve=res;reject=rej});
   live++;maxLive=Math.max(maxLive,live);
   const finish=err=>{if(!done){done=true;live--;if(err)reject(err);else resolve()}};
   jobs.push({n,finish});
   return {ready,dispose(){if(!isDisposed){isDisposed=true;disposed++}}}
 },
 onReady:n=>results.push(n.id+':ready'),
 onError:n=>results.push(n.id+':'+n.loadStatus)
});
async function settle(error){const promise=q.active;jobs.at(-1).finish(error);await promise;await Promise.resolve()}
const near={id:'near',x:1,z:1},mid={id:'mid',x:8,z:8},far={id:'far',x:0,z:-45};
q.replace([mid,far,near]);
q.update({x:0,z:0});assert.equal(jobs.at(-1).n.id,'near');
q.update({x:0,z:0});assert.equal(jobs.length,1);await settle();
q.update({x:0,z:0});assert.equal(jobs.at(-1).n.id,'mid');await settle(new Error('temporary fetch failure'));
q.update({x:0,z:0});assert.equal(jobs.length,2,'far NPC must be deferred');
time=2500;q.update({x:0,z:0});assert.equal(jobs.at(-1).n.id,'mid');await settle();
q.update({x:0,z:-15});assert.equal(jobs.at(-1).n.id,'far');await settle();
assert.deepEqual(results,['near:ready','mid:retry','mid:ready','far:ready']);
assert.equal(maxLive,1);
q.reset();assert.equal(disposed,4,'all successful handles and failed attempt disposed once');

const old={id:'old',x:0,z:0};q.replace([old]);q.update({x:0,z:0});
assert.equal(jobs.at(-1).n.id,'old');q.reset();
const fresh={id:'fresh',x:0,z:0};q.replace([fresh]);q.update({x:0,z:0});
assert.equal(jobs.at(-1).n.id,'old','no concurrent stale and fresh model loads');
await settle();
assert(!results.includes('old:ready'),'stale result after reset cannot revive old character');
q.update({x:0,z:0});assert.equal(jobs.at(-1).n.id,'fresh');await settle();
assert.equal(fresh.loadStatus,'ready');assert.equal(maxLive,1);
q.reset();
console.log('PASS progressive loading, distance defer, retry, reset/dispose and reconnect isolation');
