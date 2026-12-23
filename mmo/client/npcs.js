import * as THREE from 'three';
import {NPC_APPEARANCES,npcAppearance,NPCLoadQueue} from './npc-appearance.js';
import {equipNPCCostume} from './npc-costumes.js';

/**
 * NPCs are actual Character Atelier figures, fitted clothes and the same rig
 * as players. Custom fitted costume layers are additional to the editor clothes.
 * The only placeholder is a small neutral ground marker while loading.
 */
function label(n){
 const c=document.createElement('canvas');c.width=512;c.height=100;
 const g=c.getContext('2d');g.fillStyle='rgba(12,18,22,.86)';g.fillRect(6,5,500,90);g.strokeStyle='#8c7654';g.lineWidth=3;g.strokeRect(7,6,498,88);
 g.textAlign='center';g.textBaseline='middle';g.fillStyle='#eddbb6';g.font='600 28px system-ui';g.fillText(n.name,256,32,475);
 g.fillStyle='#a4c4a4';g.font='21px system-ui';g.fillText(n.role,256,68,470);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));s.position.set(n.id==='prefect'?.40:0,(NPC_APPEARANCES[n.style]?.height||168)/100+.39,0);s.scale.set(1.62,.316,1);return s;
}
const floorGeo=new THREE.CircleGeometry(.33,20);
const floorMat=new THREE.MeshBasicMaterial({color:0x1c1510,transparent:true,opacity:.36,depthWrite:false});
const loadingGeo=new THREE.RingGeometry(.24,.33,24);
const loadingMat=new THREE.MeshBasicMaterial({color:0xaaa79c,transparent:true,opacity:.65,depthWrite:false,side:THREE.DoubleSide});
const failedMat=new THREE.MeshBasicMaterial({color:0xae765b,transparent:true,opacity:.65,depthWrite:false,side:THREE.DoubleSide});

export function createNPCs(scene,send,{renderer,CharacterScene,rigAvatar,gameAppearance}={}){
 if(!renderer||!CharacterScene||!rigAvatar||!gameAppearance)throw new Error('NPCs require the shared Atelier renderer, class, appearance validator and rig');
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
 const root=el('div','npc-hud');root.id='npcHud';root.hidden=true;
 const trigger=el('button','npc-trigger');trigger.type='button';
 const panel=el('section','npc-panel');panel.hidden=true;panel.setAttribute('aria-label','Разговор с жителем');
 const top=el('div','npc-top'),name=el('h2','npc-name'),close=el('button','npc-close','×');close.type='button';close.setAttribute('aria-label','Закрыть диалог');
 top.append(name,close);
 const role=el('small','npc-role'),text=el('p','npc-message');text.setAttribute('aria-live','polite');
 const choices=el('div','npc-choices');
 panel.append(top,role,text,choices);
 root.append(trigger,panel);document.body.append(root);
 const models=new Map();let range=2.8,position=null,current=null,active=null,time=0,rosterSignature='';
 function diagnostics(){
   const values=[...models.values()];
   root.dataset.modelCount=String(values.filter(n=>n.loadStatus==='ready').length);
   root.dataset.costumeCount=String(values.filter(n=>n.loadStatus==='ready'&&n.costumeEquipped).length);
   root.dataset.npcCount=String(values.length);
   root.dataset.failedCount=String(values.filter(n=>n.loadStatus==='failed').length);
   root.dataset.loadingCount=String(values.filter(n=>n.loadStatus==='loading').length);
   root.dataset.loadedIds=values.filter(n=>n.loadStatus==='ready').map(n=>n.id).join(',');
   root.dataset.costumeIds=values.filter(n=>n.loadStatus==='ready'&&n.costumeEquipped).map(n=>n.id).join(',');
 }
 diagnostics();
 function start(n){
   n.loading.material=loadingMat;n.loading.visible=true;n.costumeEquipped=false;
   const model=new CharacterScene(null,null,{renderer,parent:n.pivot});
   model.character.visible=false;
   let disposed=false,rig=null,costume=null;
   const handle={
     ready:null,
     dispose(){
       if(disposed)return;disposed=true;
       try{costume?.dispose?.()}catch(error){console.warn('NPC costume dispose',error)}
       try{rig?.dispose?.()}finally{model.dispose()}
       if(n.model===model){n.model=null;n.rig=null;n.costumeEquipped=false}
     }
   };
   handle.ready=(async()=>{
     await model.load(npcAppearance(n.style,gameAppearance));
     if(disposed||model.disposed)return;
     // This is the exact animation and mesh pipeline used by player avatars.
     rig=rigAvatar(model);
     costume=await Promise.resolve(equipNPCCostume(model,model.currentState.kit,rig));
     if(disposed||model.disposed){costume?.dispose?.();return}
     n.model=model;n.rig=rig;n.costumeEquipped=!!costume;
     n.chest=model.character.getObjectByName('chest');
     n.arms=[model.character.getObjectByName('upper-1'),model.character.getObjectByName('upper1')];
     n.title.position.y=model.height+.40;
     rig.update(0,'idle',0);
     model.character.visible=true;
   })();
   diagnostics();
   return handle;
 }
 const loader=new NPCLoadQueue({start,loadRadius:36,onReady:n=>{
   n.loading.visible=false;diagnostics();
 },onError:(n,error)=>{
   console.warn('NPC Atelier load failed for '+n.id,error);
   n.loading.material=n.loadStatus==='failed'?failedMat:loadingMat;n.loading.visible=true;n.model=null;n.rig=null;n.costumeEquipped=false;
   diagnostics();
 }});
 function closePanel(){active=null;panel.hidden=true;choices.replaceChildren();if(current)trigger.hidden=false;else root.hidden=true;if(document.activeElement&&root.contains(document.activeElement))document.activeElement.blur()}
 close.addEventListener('click',closePanel);
 function interact(){if(current){active=current.id;send({type:'npc',id:current.id});}}
 trigger.addEventListener('click',interact);
 window.addEventListener('keydown',e=>{
   if(e.repeat||root.hidden||['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)||document.activeElement?.isContentEditable)return;
   if(e.code==='Escape'&&!panel.hidden){e.preventDefault();closePanel()}
   if(e.code==='KeyR'&&current){e.preventDefault();if(!panel.hidden)closePanel();else interact()}
 });
 function clearModels(){
   // Cancel load ownership before detaching scene anchors; stale async work
   // may finish but cannot add a second model or revive a removed NPC.
   loader.reset();
   for(const o of models.values()){
     scene.remove(o.group);o.group.traverse(m=>{if(m.isSprite){m.material.map.dispose();m.material.dispose()}});
   }
   models.clear();rosterSignature='';diagnostics();
 }
 function build(n,index){
   const group=new THREE.Group(),pivot=new THREE.Group(),floor=new THREE.Mesh(floorGeo,floorMat);
   floor.rotation.x=-Math.PI/2;floor.position.y=.045;
   const loading=new THREE.Mesh(loadingGeo,loadingMat);loading.rotation.x=-Math.PI/2;loading.position.y=.048;
   group.position.set(n.x,0,n.z);pivot.rotation.y=n.yaw;const title=label(n);title.visible=false;
   group.add(floor,pivot,title,loading);scene.add(group);
   models.set(n.id,{...n,group,pivot,title,loading,model:null,rig:null,costumeEquipped:false,phase:index*1.12,arms:[],chest:null});
 }
 function receive(packet){
   if(packet.type==='npcs'){
     if(!Array.isArray(packet.npcs))return;
     const signature=JSON.stringify(packet.npcs);range=packet.range||2.8;
     // Duplicate roster updates should not unload or reconstruct characters.
     if(rosterSignature===signature)return;
     clearModels();rosterSignature=signature;packet.npcs.forEach(build);
     loader.replace([...models.values()]);loader.update(position||{x:0,z:8});diagnostics();return;
   }
   if(packet.type!=='npc-dialogue')return;
   if(!packet.ok){
      if(!root.hidden){panel.hidden=false;trigger.hidden=true;name.textContent='Разговор';role.textContent='';text.textContent=packet.message;choices.replaceChildren()}
      return;
   }
   if(packet.id!==active||!current||current.id!==active)return;
   root.hidden=false;trigger.hidden=true;panel.hidden=false;name.textContent=packet.name;role.textContent=packet.role;text.textContent=packet.message;choices.replaceChildren();
   for(const choice of packet.choices){
     const b=el('button','npc-choice',choice.label);b.type='button';b.addEventListener('click',()=>send({type:'npc',id:packet.id,choice:choice.id}));choices.append(b);
   }
 }
 function update(p,dt){
   position=p;time+=dt;let best=null,bestDist=range;
   loader.update(p);
   for(const n of models.values()){
     const dx=p.x-n.x,dz=p.z-n.z,d=Math.hypot(dx,dz),phase=time+n.phase;
     n.group.visible=d<48;n.title.visible=d<12;
     if(d<48&&n.rig&&n.loadStatus==='ready'){
       const desired=d<6?Math.atan2(dx,dz):n.yaw,delta=Math.atan2(Math.sin(desired-n.pivot.rotation.y),Math.cos(desired-n.pivot.rotation.y));
       n.pivot.rotation.y+=delta*(1-Math.exp(-dt*3));
       n.rig.update(dt,'idle',0);
       // Animate the rig bones rather than scaling or floating the model.
       // Reset rotations each frame via rig.update before adding subtle breath.
       if(n.chest){n.chest.rotation.x+=Math.sin(phase*1.6)*.012;n.chest.rotation.z=Math.sin(phase*.73)*.014}
       n.arms.forEach((a,i)=>{if(a)a.rotation.x+=Math.sin(phase*1.4+i*Math.PI)*.028});
     }
     if(d<=bestDist&&p.y<.3){best=n;bestDist=d}
   }
   current=best;
   if(active&&(!current||current.id!==active))closePanel();
   if(panel.hidden){
     root.hidden=!current;trigger.hidden=!current;
     if(current){const value='R · Поговорить — '+current.name;if(trigger.textContent!==value)trigger.textContent=value}
   }
 }
 function reset(){clearModels();position=null;current=null;active=null;panel.hidden=true;root.hidden=true;choices.replaceChildren()}
 return {receive,update,reset};
}
