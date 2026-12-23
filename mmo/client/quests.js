import * as THREE from 'three';

/**
 * Local quest presentation. All progress, reward and distance checks are owned
 * by server quests.py. This module owns only the active marker and journal UI.
 */
export function createQuests(scene, send) {
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
 const root=el('aside','quest-hud');root.id='questHud';root.hidden=true;root.setAttribute('aria-label','Журнал поручений');
 const top=el('div','quest-top');
 const kicker=el('small','quest-kicker','▰  ПОРУЧЕНИЯ · СЕКТОР VII');
 const journalButton=el('button','quest-journal-button','Журнал');journalButton.type='button';journalButton.setAttribute('aria-expanded','false');
 top.append(kicker,journalButton);
 const balance=el('div','quest-balance');
 const title=el('h2','quest-title');
 const detail=el('p','quest-detail');
 const location=el('div','quest-distance');
 const action=el('button','quest-action');action.type='button';action.disabled=true;
 const message=el('p','quest-notice');message.setAttribute('aria-live','polite');
 const journal=el('section','quest-journal');journal.hidden=true;
 root.append(top,balance,title,detail,location,action,message,journal);
 document.body.append(root);

 const group=new THREE.Group();group.visible=false;scene.add(group);
 const ringMat=new THREE.MeshBasicMaterial({color:0xe9c361,transparent:true,opacity:.85,depthWrite:false,side:THREE.DoubleSide});
 const ring=new THREE.Mesh(new THREE.RingGeometry(.70,.81,32),ringMat);ring.rotation.x=-Math.PI/2;ring.position.y=.065;group.add(ring);
 const coreMat=new THREE.MeshBasicMaterial({color:0xeac36b,transparent:true,opacity:.13,depthWrite:false,side:THREE.DoubleSide});
 const core=new THREE.Mesh(new THREE.CircleGeometry(.7,32),coreMat);core.rotation.x=-Math.PI/2;core.position.y=.067;group.add(core);
 const markerCanvas=document.createElement('canvas');markerCanvas.width=512;markerCanvas.height=128;
 const ctx=markerCanvas.getContext('2d');
 const tex=new THREE.CanvasTexture(markerCanvas);tex.colorSpace=THREE.SRGBColorSpace;
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));
 sprite.position.y=2.15;sprite.scale.set(3.2,.8,1);sprite.renderOrder=10;group.add(sprite);
 let state=null, currentPosition=null, distance=Infinity, allowed=false, sentAt=0, pulse=0, nextDraw=0, noticeUntil=0, expanded=false;
 function drawMarker(target){
   ctx.clearRect(0,0,512,128);
   ctx.fillStyle='rgba(20,20,20,.89)';ctx.fillRect(6,7,500,78);
   ctx.strokeStyle='#d3b373';ctx.lineWidth=3;ctx.strokeRect(7,8,498,76);
   ctx.fillStyle='#d9bb75';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 27px system-ui';ctx.fillText('◆  '+target.name,256,47,475);
   ctx.beginPath();ctx.moveTo(238,85);ctx.lineTo(274,85);ctx.lineTo(256,116);ctx.closePath();ctx.fill();tex.needsUpdate=true;
 }
 function drawJournal(){
   journal.replaceChildren();
   if(!state)return;
   for(const q of state.journal){
     const item=el('article','quest-entry '+q.status);
     const badge=el('small','',q.status==='done'?'ВЫПОЛНЕНО':q.status==='active'?'АКТИВНО':'ЗАКРЫТО');
     const heading=el('h3','',q.title);
     const desc=el('p','',q.description);
     const list=el('ul','');
     for(const s of q.steps)list.append(el('li',s.status,(s.status==='done'?'✓ ':s.status==='active'?'▸ ':'· ')+s.detail));
     item.append(badge,heading,desc,list,el('div','quest-reward','Награда: '+q.credits+' кр. · '+q.xp+' опыта'));
     journal.append(item);
   }
 }
 function toggle(){expanded=!expanded;journal.hidden=!expanded;journalButton.setAttribute('aria-expanded',String(expanded));if(expanded)drawJournal()}
 journalButton.addEventListener('click',toggle);
 function interact(){
   if(!state?.target||!allowed||performance.now()-sentAt<350)return;
   sentAt=performance.now();send({type:'quest',target:state.target.id});
 }
 action.addEventListener('click',interact);
 window.addEventListener('keydown',e=>{
   if(root.hidden||e.repeat||['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)||document.activeElement?.isContentEditable)return;
   if(e.code==='KeyF'&&allowed){e.preventDefault();interact()}
   if(e.code==='KeyJ'){e.preventDefault();toggle()}
 });
 function receive(packet){
   if(!packet||packet.type!=='quest')return;
   state=packet;root.hidden=false;
   balance.textContent='◈ '+packet.credits+' кр.   /   '+packet.xp+' опыта   /   '+packet.completed+' / '+packet.total;
   const q=packet.journal.find(q=>q.status==='active');
   title.textContent=q?.title||'Сектор стабилизирован';
   detail.textContent=packet.target?.detail||'Все поручения выполнены. Свободно исследуйте улей.';
   message.textContent=packet.message||'';message.classList.toggle('error',packet.ok===false);noticeUntil=performance.now()+8000;
   distance=Infinity;allowed=false;action.disabled=true;sentAt=0;
   const target=packet.target;
   group.visible=!!target;
   if(target){
     location.textContent=target.name;
     action.hidden=false;action.textContent='F · '+target.action;
     group.position.set(target.x,0,target.z);drawMarker(target);
   }else{location.textContent=''; action.hidden=true}
   if(expanded)drawJournal();
   if(currentPosition)update(currentPosition,0);
 }
 function update(position,dt,camera){
   currentPosition=position;
   if(root.hidden||!state)return;
   const now=performance.now();
   if(noticeUntil&&now>noticeUntil){message.textContent='';noticeUntil=0}
   const target=state.target;if(!target)return;
   pulse+=dt*2.7;
   sprite.position.y=2.24+Math.sin(pulse)*.12;ringMat.opacity=.72+Math.sin(pulse)*.2;
   let dx=target.x-position.x,dz=target.z-position.z;
   distance=Math.hypot(dx,dz);
   allowed=distance<=target.range-.05&&position.y<.3;
   action.disabled=!allowed;action.classList.toggle('in-range',allowed);
   if(now>=nextDraw){
     nextDraw=now+120;
     let direction='';
     if(camera&&distance>target.range){
       const f=new THREE.Vector3();camera.getWorldDirection(f);
       const dot=f.x*dx+f.z*dz, cross=f.x*dz-f.z*dx;
       direction=Math.abs(dot)>Math.abs(cross)?(dot>0?'↑ ':'↓ '):(cross>0?'→ ':'← ');
     }
     location.textContent=allowed?'◆ '+target.name+' · в радиусе действия':direction+target.name+' · '+Math.ceil(distance)+' м';
   }
 }
 function reset(){root.hidden=true;journal.hidden=true;expanded=false;journalButton.setAttribute('aria-expanded','false');group.visible=false;state=null;currentPosition=null;distance=Infinity;allowed=false}
 return {receive,update,reset};
}
