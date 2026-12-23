import * as THREE from 'three';
import {CharacterScene} from '/atelier/v10/src/scene.mjs';
import {gameAppearance} from '/atelier/v10/src/state.mjs';
import {rigAvatar} from './rig.js';
import {equipNPCCostume} from './npc-costumes.js';
import {decorate} from './gothic.js';
import {makeBubble, disposeBubble, bubbleOpacity} from './chat-bubble.js';
import {createQuests} from './quests.js';
import {loadProps} from './props.js';
import {loadAquilas} from './aquila.js';
import {createNPCs} from './npcs.js';
const VERSION='0.10';
let customAppearance; try {customAppearance=gameAppearance(JSON.parse(sessionStorage.getItem('hive.appearance.v1')||'null'));} catch {customAppearance=gameAppearance(null);}
if(sessionStorage.getItem('hive.appearance.v1')) document.getElementById('appearanceStatus').textContent='Твой образ из Atelier сохранён';
const $=id=>document.getElementById(id);
const world=await fetch(new URL('./world.json',import.meta.url),{cache:'no-cache'}).then(r=>r.json());
const scene=new THREE.Scene();
const quests=createQuests(scene,send);

scene.background=new THREE.Color(0x322b28);scene.fog=new THREE.FogExp2(0x473d35,.019);
const camera=new THREE.PerspectiveCamera(54,innerWidth/innerHeight,.1,180);
let renderer;
try {renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}
catch(e){$('joinError').textContent='Для игры нужен браузер с WebGL 2.';$('joinForm').querySelector('button').disabled=true;throw e;}
let resolution=Math.min(devicePixelRatio,1.0);renderer.setPixelRatio(resolution);renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
$('view').appendChild(renderer.domElement);
const npcs=createNPCs(scene,send,{renderer,CharacterScene,rigAvatar,gameAppearance});
scene.add(new THREE.HemisphereLight(0xc6c2b9,0x554237,2.15));
let sun=new THREE.DirectionalLight(0xf7d0a0,2.1);sun.position.set(-15,25,-20);scene.add(sun);
let rim=new THREE.DirectionalLight(0x78a4c0,1.65);rim.position.set(20,18,6);scene.add(rim);
const mat=(c,metal=.35)=>new THREE.MeshStandardMaterial({color:c,roughness:.72,metalness:metal});
const dark=mat(0x283039),side=mat(0x37414a),trim=mat(0x515c64),rust=mat(0x624b37);
const amber=new THREE.MeshStandardMaterial({color:0xc19d53,emissive:0xc19d53,emissiveIntensity:1.75,roughness:.8});
const teal=new THREE.MeshStandardMaterial({color:0x50becb,emissive:0x21768e,emissiveIntensity:2});
const floor=mat(0x313a3c,.1);
const boxGeo=new THREE.BoxGeometry(1,1,1);
function box(parent,m,x,y,z,w,h,d){
 const o=new THREE.Mesh(boxGeo,m);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
}
function loadEmblem(){
 return new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=new URL('./models/aquila.png',import.meta.url).href});
}
const [customProps,customAquilas,emblemImage]=await Promise.all([
 loadProps(scene,world).then(()=>true).catch(err=>{console.warn('Model pack unavailable',err);return false}),
 loadAquilas(scene).then(()=>true).catch(err=>{console.warn('Aquila pack unavailable',err);return false}),
 loadEmblem()
]);
 const environment=decorate(scene,world,box,mat,{dark,side,trim,rust,amber,teal},customProps,{customAquilas,emblemImage});
 $('view').dataset.aquilaPack=customAquilas?'blender':'fallback';
 $('view').dataset.aquilaPrint=emblemImage?'baked':'fallback';
 $('view').dataset.assetPack=customProps?'blender':'fallback';
 // Batch all reusable static geometries, including pipes and floor details.
 const groups=new Map();
 for(const object of [...scene.children]) if(object.isMesh&&!object.material.transparent){
  const key=object.geometry.uuid+':'+object.material.uuid;
  const list=groups.get(key)||[];list.push(object);groups.set(key,list);
 }
 for(const list of groups.values())if(list.length>1){
  const inst=new THREE.InstancedMesh(list[0].geometry,list[0].material,list.length);
  for(let i=0;i<list.length;i++){list[i].updateMatrix();inst.setMatrixAt(i,list[i].matrix);scene.remove(list[i]);}
  inst.instanceMatrix.needsUpdate=true;scene.add(inst);
 }
 const obstacles=[...world.buildings,...world.barriers,...(world.props||[])];
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;
 const shadowCtx=shadowCanvas.getContext('2d'),gradient=shadowCtx.createRadialGradient(32,32,1,32,32,32);
 gradient.addColorStop(0,'rgba(0,0,0,.65)');gradient.addColorStop(1,'rgba(0,0,0,0)');shadowCtx.fillStyle=gradient;shadowCtx.fillRect(0,0,64,64);
 const shadowTex=new THREE.CanvasTexture(shadowCanvas),shadowGeo=new THREE.PlaneGeometry(1.6,1.25);
 function district(p){return p.z<-21?'МАНУФАКТОРИУМ':p.z<-7?'ВОРОТА VII':p.z<18?'НИЖНИЙ РЫНОК':'ТРАНЗИТНЫЙ ЯРУС'}
function label(text){
 const c=document.createElement('canvas');c.width=320;c.height=64;const g=c.getContext('2d');
 g.fillStyle='rgba(9,15,20,.85)';g.fillRect(0,7,320,49);g.font='600 25px system-ui';g.fillStyle='#efe4c8';g.textAlign='center';g.textBaseline='middle';g.fillText(text,160,32,305);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const p=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:true,depthWrite:false,transparent:true}));p.scale.set(1.45,.29,1);p.position.y=2.05;return p;
}
const palette={amber:0xb68b49,crimson:0x913439,steel:0x607a8d,jade:0x477970};
function createAvatar(p){
 const group=new THREE.Group(),body=new THREE.Group();group.add(body);
 // A neutral loading marker, never a fake low-poly player model.
 const marker=new THREE.Mesh(new THREE.RingGeometry(.27,.34,40),new THREE.MeshBasicMaterial({color:0xc9ac73,transparent:true,opacity:.8,side:THREE.DoubleSide}));
 marker.rotation.x=-Math.PI/2;marker.position.y=.065;body.add(marker);
 const limbs=[];
 const name=label(p.name);group.add(name);group.position.set(p.x,0,p.z);scene.add(group);
 const shadow=new THREE.Mesh(shadowGeo,new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.set(p.x,.052,p.z);scene.add(shadow);
 const a={shadow,group,body,limbs,x:p.x,z:p.z,y:p.y||0,pose:p.pose||'idle',yaw:p.yaw,phase:0,model:null,atelier:null,rig:null,label:name,bubble:null,removed:false};
 const bodyPivot=new THREE.Group();group.add(bodyPivot);
 const model=new CharacterScene(null, null, {renderer,parent:bodyPivot});a.model=model;
 model.character.visible=false;
 model.load(gameAppearance(p.appearance)).then(()=>{
   if(a.removed){model.dispose();return;}
   a.rig=rigAvatar(model);if(model.currentState.kit!=='none')a.costume=equipNPCCostume(model,model.currentState.kit,a.rig);model.character.visible=true;body.visible=false;a.atelier=bodyPivot;a.label.position.y=model.height+.3;
   $('view').dataset.playerModels=String([...avatars.values()].filter(v=>v.atelier).length);
 }).catch(error=>{console.warn('Atelier avatar load',error.message);model.dispose();body.visible=true;if(!a.removed)addMessage('Система','Модель '+p.name+' не загрузилась.');});
 return a;
}
function release(a){if(a.bubble)disposeBubble(a.bubble);a.bubble=null;a.removed=true;a.costume?.dispose();a.rig?.dispose();a.model?.dispose();a.body.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});scene.remove(a.group);scene.remove(a.shadow);a.shadow.material.dispose();a.group.traverse(o=>{if(o.isSprite){o.material.map?.dispose();o.material.dispose();}});}
const avatars=new Map(),pendingSpeech=new Map();let me=null, ws=null, connected=false, camAngle=Math.PI,camPitch=.09,camDistance=7.1, ready=false;
const keys=new Set();const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyQ','KeyE','ShiftLeft','ShiftRight']);
const focusText=()=>['INPUT','TEXTAREA'].includes(document.activeElement?.tagName);
window.addEventListener('keydown',e=>{if(connected&&e.code==='Enter'&&!focusText()){e.preventDefault();$('chatInput').focus();keys.clear();return;}if(!focusText()&&connected&&!e.repeat&&(e.code==='Space'||e.code==='KeyK')){e.preventDefault();send({type:'action',action:e.code==='Space'?'jump':'kneel'});return;}if(!focusText()&&movement.has(e.code)){keys.add(e.code);e.preventDefault();}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear()});
document.querySelectorAll('.touch button').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(b.dataset.action){send({type:'action',action:b.dataset.action});return;}keys.add(b.dataset.key)});['pointerup','pointercancel','lostpointercapture'].forEach(ev=>b.addEventListener(ev,()=>keys.delete(b.dataset.key)))});
const view=renderer.domElement;
view.style.touchAction='none';view.tabIndex=0;
let dragging=null;
view.addEventListener('pointerdown',e=>{if(!connected||!(e.button===0||e.button===2||e.pointerType==='touch'))return;view.focus();view.setPointerCapture(e.pointerId);dragging={id:e.pointerId,x:e.clientX,y:e.clientY};});
view.addEventListener('pointermove',e=>{if(!dragging||dragging.id!==e.pointerId)return;camAngle-=(e.clientX-dragging.x)*.006;camPitch=THREE.MathUtils.clamp(camPitch+(e.clientY-dragging.y)*.005,-.20,1.15);dragging.x=e.clientX;dragging.y=e.clientY;});
for(const event of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(event,e=>{if(dragging?.id===e.pointerId)dragging=null;});
view.addEventListener('contextmenu',e=>e.preventDefault());
view.addEventListener('wheel',e=>{if(!connected)return;e.preventDefault();camDistance=THREE.MathUtils.clamp(camDistance+e.deltaY*.008,2.8,12);},{passive:false});
function addMessage(name,text){let p=document.createElement('p'), b=document.createElement('b');b.textContent=name+': ';p.append(b,document.createTextNode(text));$('messages').append(p);while($('messages').children.length>80)$('messages').firstChild.remove();$('messages').scrollTop=$('messages').scrollHeight}
function showSpeech(id,text){
 const a=avatars.get(id);if(!a){pendingSpeech.set(id,{text,received:performance.now()});return}
 if(a.bubble)disposeBubble(a.bubble);
 a.bubble=makeBubble(text);a.group.add(a.bubble.sprite);
 a.bubble.sprite.position.y=a.label.position.y+.20+a.bubble.sprite.scale.y/2;
}
function setStatus(s){$('status').textContent=s;}
function setChat(on){$('chatInput').disabled=!on;$('chatForm').querySelector('button').disabled=!on}
function send(d){if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(d))}
$('joinForm').addEventListener('submit',e=>{
 e.preventDefault();if(ws&&ws.readyState<2)return;$('joinError').textContent='';setStatus('УСТАНОВЛЕНИЕ СВЯЗИ');const data=new FormData(e.target);
 ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/ws');
 ws.addEventListener('open',()=>send({type:'join',name:$('name').value,color:'amber',appearance:customAppearance,accessCode:$('accessCode').value}));
 ws.addEventListener('message',e=>{const d=JSON.parse(e.data);
   if(d.type==='denied'){$('joinError').textContent=d.message;ws.close();return;}
   if(d.type==='welcome'){me=d.id;connected=true;ready=false;$('join').hidden=true;setChat(true);setStatus('СВЯЗЬ УСТАНОВЛЕНА');$('name').blur();}
   if(d.type==='state'){
      const seen=new Set(d.players.map(p=>p.id));
      for(const [id,p] of pendingSpeech)if(performance.now()-p.received>3000)pendingSpeech.delete(id);
      for(const [id,a] of avatars)if(!seen.has(id)){release(a);avatars.delete(id)}
      for(const p of d.players){let a=avatars.get(p.id);if(!a){a=createAvatar(p);avatars.set(p.id,a);const pending=pendingSpeech.get(p.id);if(pending){pendingSpeech.delete(p.id);if(performance.now()-pending.received<3000)showSpeech(p.id,pending.text)}}a.x=p.x;a.z=p.z;a.y=p.y||0;a.pose=p.pose||'idle';a.yaw=p.yaw}
      $('online').textContent='На связи: '+d.players.length;ready=true;
   }
   if(d.type==='quest')quests.receive(d);
   if(d.type==='npcs'||d.type==='npc-dialogue')npcs.receive(d);
   if(d.type==='chat'){addMessage(d.name,d.text);if(typeof d.id==='string'&&typeof d.text==='string')showSpeech(d.id,d.text)}
 });
 ws.addEventListener('close',()=>{connected=false;ready=false;keys.clear();setChat(false);setStatus('НЕТ СВЯЗИ');$('join').hidden=false;if(!$('joinError').textContent)$('joinError').textContent='Связь прервана. Можно войти снова.';for(const a of avatars.values())release(a);avatars.clear();pendingSpeech.clear();quests.reset();npcs.reset();});
 ws.addEventListener('error',()=>{$('joinError').textContent='Не удалось подключиться к серверу.'});
});
$('chatForm').addEventListener('submit',e=>{e.preventDefault();let t=$('chatInput').value.trim();if(t){send({type:'chat',text:t});$('chatInput').value='';$('chatInput').blur();}});
const fwd=()=>[Math.sin(camAngle),Math.cos(camAngle)];
function axis(){
 if(focusText())return [0,0];
 const a=(+keys.has('KeyW')||+keys.has('ArrowUp'))-(+keys.has('KeyS')||+keys.has('ArrowDown'));
 const b=(+keys.has('KeyD')||+keys.has('ArrowRight'))-(+keys.has('KeyA')||+keys.has('ArrowLeft'));
 const [x,z]=fwd(),dx=x*a-z*b,dz=z*a+x*b,n=Math.max(1,Math.hypot(dx,dz));return [dx/n,dz/n];
}
setInterval(()=>{if(connected){const [dx,dz]=axis();send({type:'move',dx,dz,run:keys.has('ShiftLeft')||keys.has('ShiftRight')})}},50);
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);needsRender=true});
let last=performance.now(),needsRender=true,slow=0,samples=0;
camera.position.set(0,2.4,15);camera.lookAt(0,1.65,8);
function frame(t){
 requestAnimationFrame(frame);const elapsed=(t-last)/1000;let dt=Math.min(.10,elapsed);last=t;
 // Pause the expensive scene while the login overlay is open. If a browser
 // struggles with the 3D view, lower only render resolution, not the HUD.
 if(!connected&&!needsRender)return;
 if(connected){samples++;if(elapsed>.060)slow++;if(samples>=12){if(slow>7&&resolution>.50){resolution=Math.max(.50,resolution-.15);renderer.setPixelRatio(resolution)}samples=slow=0}}
 environment.update(dt,avatars.get(me)?.group.position);needsRender=false;
 if(connected){if(keys.has('KeyQ'))camAngle+=dt*1.7;if(keys.has('KeyE'))camAngle-=dt*1.7;}
 for(const a of avatars.values()){
    const pos=a.group.position,dist=Math.hypot(a.x-pos.x,a.z-pos.z);
    const k=1-Math.exp(-dt*13);pos.x+=(a.x-pos.x)*k;pos.z+=(a.z-pos.z)*k;pos.y+=(a.y-pos.y)*k;
    a.shadow.position.set(pos.x,.052,pos.z);a.shadow.material.opacity=Math.max(.15,1-pos.y*.65);
    let yaw=a.body.rotation.y,dy=Math.atan2(Math.sin(a.yaw-yaw),Math.cos(a.yaw-yaw));a.body.rotation.y+=dy*k;
    if(a.atelier){a.atelier.rotation.y=a.body.rotation.y;a.rig?.update(dt,a.pose,dist);}
    const labelY=(a.model?.height||1.75)+.3-(a.pose==='kneel'?.55:0);a.label.position.y+=(labelY-a.label.position.y)*k;
    if(a.bubble){
      const opacity=bubbleOpacity(a.bubble,t);
      if(opacity<=0){disposeBubble(a.bubble);a.bubble=null;}
      else {a.bubble.sprite.material.opacity=opacity;a.bubble.sprite.position.y=a.label.position.y+.18+a.bubble.sprite.scale.y/2;}
    }
    if(!a.atelier)a.body.position.y+=( (a.pose==='kneel'?-0.46:0)-a.body.position.y)*k;
    a.phase+=dt*10;const sway=dist>.035?Math.sin(a.phase)*.42:0;
    a.limbs.forEach((v,i)=>{v.arm.rotation.x=(i===0?1:-1)*sway;v.leg.rotation.x=(i===0?-1:1)*sway;});
 }
 const a=avatars.get(me);if(a&&ready){
  const [x,z]=fwd(),p=a.group.position;
  quests.update(p,dt,camera);npcs.update(p,dt,camera);
  const target=new THREE.Vector3(p.x,p.y+(a.pose==='kneel'?1.2:1.65),p.z);
  const desired=new THREE.Vector3(-x*Math.cos(camPitch)*camDistance,Math.sin(camPitch)*camDistance,-z*Math.cos(camPitch)*camDistance);
  let frac=1;
  for(let i=1;i<=36;i++){
    const s=i/36,xx=target.x+desired.x*s,zz=target.z+desired.z*s,yy=target.y+desired.y*s;
    if(obstacles.some(([bx,bz,w,d,h])=>Math.abs(xx-bx)<w/2+.3&&Math.abs(zz-bz)<d/2+.3&&yy<h+.3)){frac=Math.max(.15,(i-1)/36);break;}
  }
  const dest=target.clone().addScaledVector(desired,frac);
  camera.position.lerp(dest,1-Math.exp(-dt*10));camera.lookAt(target);
  $('location').textContent='СЕКТОР 007  │  '+district(p);
  $('view').dataset.playerModels=String([...avatars.values()].filter(v=>v.atelier).length);
  $('poseStatus').textContent={idle:'СТОИТ',walk:'ШАГ',run:'БЕГ',jump:'ПРЫЖОК',kneel:'НА КОЛЕНЕ'}[a.pose]||'СТОИТ';
 }
 renderer.render(scene,camera);
}
requestAnimationFrame(frame);
$('joinForm').querySelector('button[type=submit]').disabled=false;
$('status').textContent='ОЖИДАНИЕ ПОДКЛЮЧЕНИЯ';
