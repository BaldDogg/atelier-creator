import * as THREE from 'three';
import {CharacterScene} from '/atelier/src/scene.mjs';
import {gameAppearance} from '/atelier/src/state.mjs';
import {rigAvatar} from './rig.js';
import {decorate} from './gothic.js';
const VERSION='0.3';
let customAppearance; try {customAppearance=gameAppearance(JSON.parse(sessionStorage.getItem('hive.appearance.v1')||'null'));} catch {customAppearance=gameAppearance(null);}
if(sessionStorage.getItem('hive.appearance.v1')) document.getElementById('appearanceStatus').textContent='Твой образ из Atelier сохранён';
const $=id=>document.getElementById(id);
const world=await fetch('/assets/world.json').then(r=>r.json());
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x121b25);scene.fog=new THREE.FogExp2(0x1b2530,.021);
const camera=new THREE.PerspectiveCamera(54,innerWidth/innerHeight,.1,180);
let renderer;
try {renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}
catch(e){$('joinError').textContent='Для игры нужен браузер с WebGL 2.';$('joinForm').querySelector('button').disabled=true;throw e;}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
$('view').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xb9cbdc,0x35322a,2.0));
let sun=new THREE.DirectionalLight(0xf0dda0,1.75);sun.position.set(-15,25,-20);scene.add(sun);
let rim=new THREE.DirectionalLight(0x558ac9,1.25);rim.position.set(20,18,6);scene.add(rim);
const mat=(c,metal=.35)=>new THREE.MeshStandardMaterial({color:c,roughness:.72,metalness:metal});
const dark=mat(0x283039),side=mat(0x37414a),trim=mat(0x515c64),rust=mat(0x624b37);
const amber=new THREE.MeshStandardMaterial({color:0xc19d53,emissive:0xc19d53,emissiveIntensity:1.75,roughness:.8});
const teal=new THREE.MeshStandardMaterial({color:0x50becb,emissive:0x21768e,emissiveIntensity:2});
const floor=mat(0x313a3c,.1);
const boxGeo=new THREE.BoxGeometry(1,1,1);
function box(parent,m,x,y,z,w,h,d){
 const o=new THREE.Mesh(boxGeo,m);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
}
box(scene,floor,0,-.28,0,world.size,.5,world.size);
const seams=new THREE.GridHelper(world.size,43,0x4e5455,0x353d40);seams.position.y=.006;scene.add(seams);
for(let z=-38;z<=38;z+=2.5){box(scene,rust,-3.8,.015,z,.12,.02,1);box(scene,rust,3.8,.015,z,.12,.02,1)}
for(const [x,z,w,d,h] of world.buildings){
 box(scene,dark,x,h/2,z,w,h,d);
 box(scene,trim,x,.6,z,w+.45,1.2,d+.45);
 box(scene,side,x,h-.75,z,w+.65,1.45,d+.65);
 for(let i=0;i<Math.floor(w/2.5);i++){let xx=x-w/2+1.15+i*2.5;
   box(scene,trim,xx,h/2,z+d/2+.06,.42,h,.25);
   box(scene,trim,xx,h/2,z-d/2-.06,.42,h,.25);
   for(let y=2.3;y<h-2;y+=3.8){
     box(scene,(i+Math.round(y))%3?dark:amber,xx+.65,y,z+d/2+.12,.7,1.15,.18);
     box(scene,(i+Math.round(y))%2?dark:teal,xx+.65,y,z-d/2-.12,.7,1.15,.18);
   }
 }
 for(let y=4;y<h-1;y+=5){box(scene,side,x,y,z,w+.27,.22,d+.27)}
 box(scene,dark,x,h+1.3,z,w*.6,2.7,d*.6);
 box(scene,amber,x,h+2.7,z,.3,.2,.3);
}
for(const [x,z,w,d,h] of world.barriers){
 box(scene,side,x,h/2,z,w,h,d);box(scene,trim,x,h,z,w+.2,.22,d+.2);
 let n=Math.max(2,Math.floor(Math.max(w,d)));
 for(let j=0;j<n;j++){let v=((j+.5)/n-.5);box(scene,amber,x+(w>d?v*w:0),h+.12,z+(d>=w?v*d:0),.12,.04,.12)}
}
for(const [x,z] of world.terminals){
 box(scene,trim,x,.6,z,.6,1.2,.6);box(scene,teal,x,1.25,z,.55,.3,.45);
}
for(let z of [-35,-19,-2,18,35])for(let x of [-10.2,10.2]){
 box(scene,side,x,2.65,z,.22,5.3,.22);box(scene,trim,x,4.87,z,1.1,.22,.35);
 box(scene,amber,x,4.68,z,.82,.16,.28);
}
for(let i=0;i<4;i++){let x=i%2?-44:44,z=i<2?0:-0; box(scene,dark,x,4,z,1,8,86)}
for(let z of [-44,44])box(scene,dark,0,4,z,86,8,1);
decorate(scene,world,box,mat,{dark,side,trim,rust,amber,teal});
 // Batch static block geometry into shared material instances. Dynamic avatars stay separate.
 const groups=new Map();
 for(const object of [...scene.children]) if(object.isMesh && object.geometry===boxGeo){
  const list=groups.get(object.material)||[];list.push(object);groups.set(object.material,list);
 }
 for(const [material,list] of groups){const inst=new THREE.InstancedMesh(boxGeo,material,list.length);
  for(let i=0;i<list.length;i++){list[i].updateMatrix();inst.setMatrixAt(i,list[i].matrix);scene.remove(list[i]);}
  inst.instanceMatrix.needsUpdate=true; scene.add(inst);
 }
function label(text){
 const c=document.createElement('canvas');c.width=320;c.height=64;const g=c.getContext('2d');
 g.fillStyle='rgba(9,15,20,.85)';g.fillRect(0,7,320,49);g.font='600 25px system-ui';g.fillStyle='#efe4c8';g.textAlign='center';g.textBaseline='middle';g.fillText(text,160,32,305);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const p=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));p.scale.set(1.65,.33,1);p.position.y=2.05;return p;
}
const palette={amber:0xb68b49,crimson:0x913439,steel:0x607a8d,jade:0x477970};
function createAvatar(p){
 const group=new THREE.Group(),body=new THREE.Group(), armor=mat(palette[p.color]??palette.amber);group.add(body);
 box(body,armor,0,1.2,0,.62,.65,.36);box(body,dark,0,.77,0,.49,.21,.33);
 box(body,trim,0,1.52,0,.34,.13,.33);box(body,armor,0,1.79,0,.43,.46,.39);
 box(body,teal,0,1.83,.205,.28,.09,.04);box(body,dark,0,1.21,-.28,.45,.56,.2);
 const limbs=[];
 for(let s of [-1,1]){
  const arm=new THREE.Group();arm.position.set(s*.43,1.44,0);arm.add(new THREE.Mesh(boxGeo,armor));arm.children[0].scale.set(.28,.29,.45);box(arm,dark,0,-.39,0,.20,.63,.24);body.add(arm);
  const leg=new THREE.Group();leg.position.set(s*.17,.76,0);box(leg,armor,0,-.29,0,.24,.56,.28);box(leg,dark,0,-.64,.055,.27,.25,.42);body.add(leg);limbs.push({arm,leg});
 }
 const name=label(p.name);group.add(name);group.position.set(p.x,0,p.z);scene.add(group);
 const a={group,body,limbs,x:p.x,z:p.z,y:p.y||0,pose:p.pose||'idle',yaw:p.yaw,phase:0,model:null,atelier:null,rig:null,label:name,removed:false};
 const bodyPivot=new THREE.Group();group.add(bodyPivot);
 const model=new CharacterScene(null, null, {renderer,parent:bodyPivot});a.model=model;
 model.character.visible=false;
 model.load(gameAppearance(p.appearance)).then(()=>{
   if(a.removed){model.dispose();return;}
   a.rig=rigAvatar(model);model.character.visible=true;body.visible=false;a.atelier=bodyPivot;a.label.position.y=model.height+.3;
 }).catch(error=>{console.warn('Atelier avatar load',error.message);model.dispose();body.visible=true;if(!a.removed)addMessage('Система','Модель '+p.name+' не загрузилась; временный аватар.');});
 return a;
}
function release(a){a.removed=true;a.rig?.dispose();a.model?.dispose();scene.remove(a.group);a.group.traverse(o=>{if(o.isSprite){o.material.map?.dispose();o.material.dispose();}});}
const avatars=new Map();let me=null, ws=null, connected=false, camAngle=Math.PI,camPitch=.32,camDistance=6.4, ready=false;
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
view.addEventListener('pointermove',e=>{if(!dragging||dragging.id!==e.pointerId)return;camAngle-=(e.clientX-dragging.x)*.006;camPitch=THREE.MathUtils.clamp(camPitch+(e.clientY-dragging.y)*.005,.06,1.15);dragging.x=e.clientX;dragging.y=e.clientY;});
for(const event of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(event,e=>{if(dragging?.id===e.pointerId)dragging=null;});
view.addEventListener('contextmenu',e=>e.preventDefault());
view.addEventListener('wheel',e=>{if(!connected)return;e.preventDefault();camDistance=THREE.MathUtils.clamp(camDistance+e.deltaY*.008,2.8,12);},{passive:false});
function addMessage(name,text){let p=document.createElement('p'), b=document.createElement('b');b.textContent=name+': ';p.append(b,document.createTextNode(text));$('messages').append(p);while($('messages').children.length>80)$('messages').firstChild.remove();$('messages').scrollTop=$('messages').scrollHeight}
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
      for(const [id,a] of avatars)if(!seen.has(id)){release(a);avatars.delete(id)}
      for(const p of d.players){let a=avatars.get(p.id);if(!a){a=createAvatar(p);avatars.set(p.id,a)}a.x=p.x;a.z=p.z;a.y=p.y||0;a.pose=p.pose||'idle';a.yaw=p.yaw}
      $('online').textContent='На связи: '+d.players.length;ready=true;
   }
   if(d.type==='chat')addMessage(d.name,d.text);
 });
 ws.addEventListener('close',()=>{connected=false;ready=false;keys.clear();setChat(false);setStatus('НЕТ СВЯЗИ');$('join').hidden=false;if(!$('joinError').textContent)$('joinError').textContent='Связь прервана. Можно войти снова.';for(const a of avatars.values())release(a);avatars.clear();});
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
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
let last=performance.now();
camera.position.set(0,10,19);camera.lookAt(0,1,-7);
function frame(t){
 requestAnimationFrame(frame);let dt=Math.min(.05,(t-last)/1000);last=t;
 if(connected){if(keys.has('KeyQ'))camAngle+=dt*1.7;if(keys.has('KeyE'))camAngle-=dt*1.7;}
 for(const a of avatars.values()){
    const pos=a.group.position,dist=Math.hypot(a.x-pos.x,a.z-pos.z);
    const k=1-Math.exp(-dt*13);pos.x+=(a.x-pos.x)*k;pos.z+=(a.z-pos.z)*k;pos.y+=(a.y-pos.y)*k;
    let yaw=a.body.rotation.y,dy=Math.atan2(Math.sin(a.yaw-yaw),Math.cos(a.yaw-yaw));a.body.rotation.y+=dy*k;
    if(a.atelier){a.atelier.rotation.y=a.body.rotation.y;a.rig?.update(dt,a.pose,dist);}
    const labelY=(a.model?.height||1.75)+.3-(a.pose==='kneel'?.55:0);a.label.position.y+=(labelY-a.label.position.y)*k;
    if(!a.atelier)a.body.position.y+=( (a.pose==='kneel'?-0.46:0)-a.body.position.y)*k;
    a.phase+=dt*10;const sway=dist>.035?Math.sin(a.phase)*.42:0;
    a.limbs.forEach((v,i)=>{v.arm.rotation.x=(i===0?1:-1)*sway;v.leg.rotation.x=(i===0?-1:1)*sway;});
 }
 const a=avatars.get(me);if(a&&ready){
  const [x,z]=fwd(),p=a.group.position;
  const target=new THREE.Vector3(p.x,p.y+(a.pose==='kneel'?1.0:1.4),p.z);
  const desired=new THREE.Vector3(-x*Math.cos(camPitch)*camDistance,Math.sin(camPitch)*camDistance,-z*Math.cos(camPitch)*camDistance);
  let frac=1;
  for(let i=1;i<=36;i++){
    const s=i/36,xx=target.x+desired.x*s,zz=target.z+desired.z*s,yy=target.y+desired.y*s;
    if(world.buildings.concat(world.barriers).some(([bx,bz,w,d,h])=>Math.abs(xx-bx)<w/2+.3&&Math.abs(zz-bz)<d/2+.3&&yy<h+.3)){frac=Math.max(.15,(i-1)/36);break;}
  }
  const dest=target.clone().addScaledVector(desired,frac);
  camera.position.lerp(dest,1-Math.exp(-dt*10));camera.lookAt(target);
  $('poseStatus').textContent={idle:'СТОИТ',walk:'ШАГ',run:'БЕГ',jump:'ПРЫЖОК',kneel:'НА КОЛЕНЕ'}[a.pose]||'СТОИТ';
 }
 renderer.render(scene,camera);
}
requestAnimationFrame(frame);
