/** Author-edited Atelier presets, one fully fitted ensemble per NPC. The
 *  game's ordinary gameAppearance validator produces each full state. */
export const NPC_APPEARANCES=Object.freeze({
 prefect:Object.freeze({
   bodyType:'male',head:'human',height:181,weight:8,muscle:26,shoulders:28,chest:-30,waist:-7,hips:-27,
   headWidth:24,headHeight:12,jaw:30,chin:24,cheeks:28,cheekHollow:30,
   noseLength:30,noseBridge:29,eyeSize:-17,eyeTilt:-14,browHeight:-22,lips:-28,smile:-28,
   skin:'#eed7c1',eyes:'#b4b8b1',hair:'#ede8dc',hairstyle:'short01',
   top:'maleFormalTop',bottom:'maleFormalBottom',footwear:'boots',
   topColor:'#657075',bottomColor:'#657075',footwearColor:'#657075'
 }),
 merchant:Object.freeze({
   head:'human',height:164,weight:30,muscle:8,shoulders:-8,chest:18,waist:22,hips:30,
   headWidth:5,headFat:18,headHeight:-16,cheeks:29,jaw:-12,chinProjection:20,
   noseWidth:12,noseDepth:20,noseTip:25,eyeSize:20,browTilt:12,lips:28,smile:22,
   skin:'#ba9b77',eyes:'#d4b66b',hair:'#d08a4c',hairstyle:'bob01',
   top:'classicTop',bottom:'casualBottom',footwear:'leatherShoes',
   topColor:'#ae696b',bottomColor:'#82977a',footwearColor:'#657075'
 }),
 guard:Object.freeze({
   bodyType:'male',head:'human',height:183,weight:12,muscle:30,shoulders:30,chest:-30,waist:-14,hips:-22,
   headWidth:18,headHeight:10,jaw:30,chin:30,cheeks:17,noseWidth:24,noseDepth:9,
   eyeSize:-15,eyeDistance:-10,browHeight:-27,lips:-24,smile:-22,
   skin:'#997354',eyes:'#9c7551',hair:'#363331',hairstyle:'short01',
   tattoo:'stripes',tattooPlace:'face',tattooSize:65,tattooOpacity:72,tattooColor:'#17201e',
   top:'maleCoatTop',bottom:'maleCoatBottom',footwear:'boots',
   topColor:'#657075',bottomColor:'#82977a',footwearColor:'#657075'
 }),
 enginseer:Object.freeze({
   bodyType:'male',head:'robot',height:176,weight:-27,muscle:-9,shoulders:13,chest:-30,waist:-23,hips:-23,
   skin:'#ba9b77',hairstyle:'none',robotShape:'angular',robotEyes:'round',robotEars:'rings',
   robotMouth:'grille',metal:'#323e42',glow:'#ff7d6e',metalType:'brushed',
   top:'maleCoatTop',bottom:'maleCoatBottom',footwear:'boots',
   topColor:'#ae696b',bottomColor:'#657075',footwearColor:'#657075'
 }),
 felinid:Object.freeze({
   head:'felinid',bodyType:'female',height:166,weight:-12,muscle:18,shoulders:-9,hips:5,
   headWidth:-12,cheeks:20,jaw:-12,noseWidth:-12,noseTip:15,eyeSize:17,eyeTilt:20,
   felineEarType:'pointed',felineEars:88,felineMuzzle:18,tailLength:112,
   skin:'#dbb18c',eyes:'#d4b66b',hair:'#d08a4c',hairstyle:'short04',
   top:'casualTop',bottom:'casualBottom',footwear:'boots',kit:'merchant',
   topColor:'#82977a',bottomColor:'#657075',footwearColor:'#657075'
 }),
 worker:Object.freeze({
   bodyType:'male',head:'human',height:169,weight:20,muscle:30,shoulders:26,chest:-27,waist:13,hips:-15,
   headWidth:-11,headHeight:-14,jaw:22,chinProjection:8,cheekHollow:30,foreheadSlope:-21,
   noseLength:-11,noseWidth:26,noseTip:-13,eyeSize:-12,eyeHeight:-10,browTilt:-15,lips:-10,smile:-12,
   skin:'#64432f',eyes:'#9c7551',hair:'#363331',hairstyle:'short01',
   top:'maleCoatTop',bottom:'maleCoatBottom',footwear:'boots',
   topColor:'#82977a',bottomColor:'#657075',footwearColor:'#657075'
 })
});
export function npcAppearance(style,normalize){
 if(typeof normalize!=='function')throw new Error('NPCs require the Atelier appearance validator');
 const preset=NPC_APPEARANCES[style]||NPC_APPEARANCES.worker;
 const result=normalize({...preset,kit:preset.kit||(Object.hasOwn(NPC_APPEARANCES,style)?style:'worker')});
 // Clothing is mandatory for these particular NPCs, even when player clothing
 // is optional. Reject rather than rendering an unintended undressed model.
 if(result.top==='none'||result.bottom==='none'||result.footwear==='none')throw new Error('Invalid NPC wardrobe preset');
 return result;
}

/** One asynchronous CharacterScene load at a time, nearest pending first.
 * start(record) returns an idempotent disposable handle {ready,dispose}.
 * A reset during a load invalidates its generation and immediately disposes
 * the handle; the old promise still owns the single slot until it settles. */
export class NPCLoadQueue{
 constructor({start,onReady=()=>{},onError=()=>{},clock=()=>performance.now(),loadRadius=36}){
   this.start=start;this.onReady=onReady;this.onError=onError;this.clock=clock;this.loadRadius=loadRadius;
   this.records=[];this.generation=0;this.active=null;this.position={x:0,z:8};
 }
 replace(records){
   this.reset();
   this.records=records;
   for(const n of records)Object.assign(n,{loadStatus:'queued',tries:0,retryAt:0,handle:null});
 }
 update(position){
   if(position)this.position={x:position.x,z:position.z};
   if(this.active)return;
   const now=this.clock(),p=this.position;
   const candidates=this.records.filter(n=>Math.hypot(n.x-p.x,n.z-p.z)<=this.loadRadius&&(n.loadStatus==='queued'||n.loadStatus==='retry'&&now>=n.retryAt));
   candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
   const n=candidates[0];if(!n)return;
   const generation=this.generation;
   n.loadStatus='loading';n.tries++;
   const promise=(async()=>{
     try{
       const handle=this.start(n);
       n.handle=handle;
       await handle.ready;
       if(this.generation!==generation){handle.dispose();return}
       n.loadStatus='ready';this.onReady(n,handle);
     }catch(error){
       n.handle?.dispose();n.handle=null;
       if(this.generation!==generation)return;
       n.loadStatus=n.tries<2?'retry':'failed';n.retryAt=this.clock()+2400;
       this.onError(n,error);
     }
   })();
   this.active=promise;
   promise.finally(()=>{if(this.active===promise)this.active=null});
 }
 reset(){
   this.generation++;
   for(const n of this.records)n.handle?.dispose();
   this.records=[];
   // Do not clear active here: a stale in-flight request must finish first.
 }
}
