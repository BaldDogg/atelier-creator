import * as THREE from 'three';

/* Five authored stylized, fully clothed humanoids. Each body is baked into
   vertex-colored geometry: torso, head, two articulated arms and no runtime
   Atelier fetches. The server owns position and dialogue. */
const MAT=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.20,roughness:.82});
const SPH=new THREE.SphereGeometry(1,14,9);
const CYL=new THREE.CylinderGeometry(1,1,1,12);
const TAPER=new THREE.CylinderGeometry(.78,1,1,12);
const TUBE=new THREE.TorusGeometry(1,.17,6,16);
const DISC=new THREE.CylinderGeometry(1,1,1,20);
const BLOCK=new THREE.BoxGeometry(1,1,1);
const cached=new WeakMap();
function part(parts,g,c,pos,scale,rot=[0,0,0]){
 parts.push({g,c,pos,scale,rot});
}
const ell=(a,c,x,y,z,sx,sy,sz)=>part(a,SPH,c,[x,y,z],[sx,sy,sz]);
const cyl=(a,c,x,y,z,sx,sy,sz,rot=[0,0,0])=>part(a,CYL,c,[x,y,z],[sx,sy,sz],rot);
const tap=(a,c,x,y,z,sx,sy,sz,rot=[0,0,0])=>part(a,TAPER,c,[x,y,z],[sx,sy,sz],rot);
const ring=(a,c,x,y,z,sx,sy,sz,rot=[Math.PI/2,0,0])=>part(a,TUBE,c,[x,y,z],[sx,sy,sz],rot);
const block=(a,c,x,y,z,sx,sy,sz,rot=[0,0,0])=>part(a,BLOCK,c,[x,y,z],[sx,sy,sz],rot);
function profile(a,c,points,x,y,z,sx=1,sz=1){
 const g=new THREE.LatheGeometry(points.map(([r,y])=>new THREE.Vector2(r,y)),16);
 part(a,g,c,[x,y,z],[sx,1,sz]);
}
function segment(a,c,p1,p2,rx,rz){
 const from=new THREE.Vector3(...p1),to=new THREE.Vector3(...p2),d=to.clone().sub(from);
 const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
 const e=new THREE.Euler().setFromQuaternion(q);
 cyl(a,c,...from.add(to).multiplyScalar(.5).toArray(),rx,d.length(),rz,[e.x,e.y,e.z]);
}
function bake(parts){
 const p=[],n=[],c=[],matrix=new THREE.Matrix4(),normalMatrix=new THREE.Matrix3(),v=new THREE.Vector3(),nv=new THREE.Vector3();
 for(const it of parts){
  let g=cached.get(it.g);if(!g){g=it.g.index?it.g.toNonIndexed():it.g;cached.set(it.g,g)}
  const pos=g.attributes.position,norm=g.attributes.normal,color=new THREE.Color(it.c);
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(...it.rot));
  matrix.compose(new THREE.Vector3(...it.pos),q,new THREE.Vector3(...it.scale));
  normalMatrix.getNormalMatrix(matrix);
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(matrix);nv.fromBufferAttribute(norm,i).applyNormalMatrix(normalMatrix);
   p.push(v.x,v.y,v.z);n.push(nv.x,nv.y,nv.z);c.push(color.r,color.g,color.b);
  }
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));geo.computeBoundingSphere();
 return new THREE.Mesh(geo,MAT);
}
const palettes={
 prefect:{cloth:0x26303d,trim:0x9f2528,skin:0xb79a80,armor:0x775946,boot:0x171b22,metal:0xd9b263,headgear:0x151d27},
 merchant:{cloth:0x7e5432,trim:0x426563,skin:0xb68b6f,armor:0x65483c,boot:0x282728,metal:0xb18a4d,headgear:0x58645e},
 guard:{cloth:0x565e44,trim:0x6e735c,skin:0x9c7658,armor:0x43525b,boot:0x252a29,metal:0x828579,headgear:0x374850},
 enginseer:{cloth:0x7b2225,trim:0xc2b59b,skin:0x9f8c72,armor:0x44484b,boot:0x252829,metal:0xbb9a60,headgear:0x832c29},
 worker:{cloth:0x766e4d,trim:0xc1903c,skin:0x976f53,armor:0x3e4646,boot:0x2a2a27,metal:0xa3a59b,headgear:0xb28b3c}
};
function makeHumanoid(style){
 const P=palettes[style]||palettes.worker,body=[],legs=[],head=[],arms=[];
 const robe=style==='enginseer',overcoat=style==='prefect'||style==='merchant';
 // Contoured boots and segmented trousers. Soles touch y=0.
 for(const s of [-1,1]){
  ell(legs,P.boot,s*.125,.079,.065,.114,.079,.225);
  ell(legs,0x141719,s*.125,.033,.071,.121,.032,.222);
  tap(legs,P.boot,s*.125,.26,0,.098,.28,.112);
  ring(legs,P.armor,s*.125,.365,0,.091,.092,.057);
  ell(legs,P.cloth,s*.125,.55,0,.123,.27,.12);
  ell(legs,style==='guard'?P.armor:P.cloth,s*.125,.46,.075,.105,.115,.07);
 }
 ell(body,P.cloth,0,.84,0,.24,.20,.153);
 // An octagonal tailor-shaped jacket, tapered waist, rounded shoulders and lapels.
 profile(body,P.cloth,[[.13,.77],[.224,.81],[.205,.99],[.245,1.14],[.279,1.33],[.239,1.43],[.105,1.5],[.008,1.51]],0,0,0,1,.67);
 for(const s of [-1,1])ell(body,P.cloth,s*.22,1.35,0,.13,.115,.13);
 if(robe||overcoat){
   profile(body,P.cloth,[[.27,robe?.13:.48],[.28,robe?.14:.51],[.23,.67],[.218,.91]],0,0,-.015,1,.76);
   // Flowing fabric folds and a colored facing down the open coat.
   for(const s of [-1,1])segment(body,P.trim,[s*.057,.9,.155],[s*.105,robe?.19:.51,.19],.029,.025);
   for(let j=0;j<4;j++)ell(body,P.cloth,(j-1.5)*.12,.52,-.126,.04,.30,.058);
 }
 cyl(body,P.boot,0,.955,0,.221,.095,.154);
 block(body,P.metal,0,.96,.157,.104,.065,.024);
 ell(body,P.armor,-.175,.93,.108,.069,.083,.05);
 ell(body,P.armor,.175,.94,.108,.069,.083,.05);
 cyl(body,P.skin,0,1.495,0,.082,.14,.08);
 ring(body,P.trim,0,1.475,0,.099,.085,.033);
 if(style==='prefect'){
   for(const s of [-1,1]){
     ell(body,P.metal,s*.272,1.39,.005,.14,.045,.147);
     for(let i=0;i<4;i++)block(body,P.metal,s*(.22+i*.035),1.348,.11,.015,.057,.024);
     segment(body,P.trim,[s*.065,1.47,.10],[s*.145,1.13,.164],.032,.023);
   }
   for(let i=0;i<5;i++)ell(body,P.metal,0,1.08+i*.065,.165,.018,.018,.013);
   block(body,0xd7d1b3,.14,1.20,.17,.073,.035,.02);
   block(body,P.trim,-.14,1.20,.17,.075,.045,.015);
 }else if(style==='guard'){
   ell(body,P.armor,0,1.24,.105,.228,.239,.11);
   ell(body,P.armor,.0,1.19,-.13,.22,.21,.08);
   for(const s of [-1,1]){
     ell(body,P.armor,s*.27,1.37,0,.145,.12,.17);
     ell(body,P.metal,s*.265,1.38,.14,.067,.031,.019);
     block(body,P.armor,s*.14,.96,.169,.10,.10,.066);
   }
   // Chest insignia and stacked vest pouches
   for(let i=0;i<3;i++)ell(body,P.metal,(i-1)*.056,1.29,.214,.025,.026,.015);
 }else if(style==='enginseer'){
   // Cowl, devotional medallion and backpack with components; no weapons.
   ell(body,P.trim,0,1.385,.08,.23,.09,.13);
   ell(body,P.metal,0,1.21,.17,.08,.08,.025);
   ring(body,P.armor,0,1.21,.194,.053,.053,.04,[0,0,0]);
   ell(body,P.armor,0,1.20,-.192,.21,.27,.15);
   for(const s of [-1,1]){
     cyl(body,P.armor,s*.18,1.28,-.234,.069,.31,.069);cyl(body,P.metal,s*.18,1.445,-.234,.074,.035,.074);
     segment(body,P.armor,[s*.175,.94,-.20],[s*.28,1.1,.07],.033,.033);
   }
 }else if(style==='worker'){
   profile(body,P.armor,[[.22,.72],[.218,.95],[.20,1.31],[.128,1.39]],0,0,.054,1,.6);
   for(const s of [-1,1])segment(body,P.trim,[s*.15,1.45,.078],[s*.13,1.08,.17],.026,.018);
   ell(body,P.trim,.02,1.13,.19,.075,.036,.012);
 }else if(style==='merchant'){
   ell(body,P.trim,0,1.38,.085,.228,.07,.155);
   segment(body,P.armor,[-.17,1.44,.14],[.15,.94,.17],.037,.028);
   ell(body,P.armor,.20,.98,-.055,.097,.17,.15);
   for(let i=0;i<3;i++)ell(body,P.metal,.04+i*.041,1.18,.18,.015,.024,.014);
 }
 // A rounded sculpted head with cheeks, jaw, nose, eyes and ears.
 ell(head,P.skin,0,.105,.005,.105,.137,.101);
 ell(head,P.skin,0,.026,.024,.081,.066,.074);
 for(const s of [-1,1]){ell(head,P.skin,s*.102,.083,0,.024,.048,.025);ell(head,P.skin,s*.052,.071,.074,.048,.055,.034)}
 const optics=robe||style==='guard';
 if(!optics){
   ell(head,P.skin,0,.087,.109,.024,.042,.030);
   ell(head,0x67463b,0,.016,.093,.036,.009,.009);
   for(const s of [-1,1]){ell(head,0xd8cabb,s*.043,.125,.095,.022,.010,.008);ell(head,0x242326,s*.043,.125,.102,.008,.008,.004);ell(head,0x3c2b26,s*.043,.149,.095,.026,.007,.008)}
 }else{
   ell(head,P.armor,0,.052,.095,.094,.084,.063);
   ell(head,0x191f21,0,.05,.148,.046,.039,.020);
   for(const s of [-1,1]) {
     ell(head,0x161b1f,s*.051,.133,.096,.041,.034,.031);
     ell(head,robe?0x5bcaa5:0xb9cbb9,s*.051,.133,.121,.025,.021,.010);
     segment(head,P.armor,[s*.064,.029,.125],[s*.094,-.033,.018],.022,.022);
   }
 }
 // Role silhouettes: peaked hat, knit hood, combat helmet, cowl, miner helmet.
 if(style==='prefect'){
   ell(head,P.headgear,0,.211,-.014,.133,.062,.117);
   cyl(head,P.headgear,0,.191,0,.121,.051,.110);
   cyl(head,P.trim,0,.169,0,.127,.021,.106);
   ell(head,P.headgear,0,.161,.099,.120,.013,.079);
   ell(head,P.metal,0,.194,.107,.026,.028,.011);
 }else if(style==='merchant'){
   ell(head,P.headgear,0,.145,-.038,.12,.168,.113);
   ring(head,P.headgear,0,.100,.071,.105,.142,.08,[0,0,0]);
   cyl(head,P.trim,0,-.019,0,.12,.073,.111);
   for(const s of [-1,1]){ell(head,P.armor,s*.054,.183,.09,.035,.025,.019);ell(head,0x5f9a91,s*.054,.186,.105,.024,.015,.009)}
 }else if(style==='guard'){
   ell(head,P.headgear,0,.175,-.012,.133,.112,.12);
   ell(head,P.armor,0,.174,.059,.128,.025,.082);
   for(const s of [-1,1])ell(head,P.metal,s*.115,.105,-.011,.033,.081,.061);
 }else if(robe){
   ell(head,P.headgear,0,.162,-.045,.159,.195,.139);
   ring(head,P.headgear,0,.118,.074,.133,.169,.10,[0,0,0]);
   ring(head,P.trim,0,.118,.089,.129,.162,.055,[0,0,0]);
   tap(head,P.headgear,0,.294,-.032,.107,.085,.103);
   for(const s of [-1,1])ell(head,P.metal,s*.10,.056,.073,.025,.05,.028);
 }else{
   ell(head,P.headgear,0,.19,-.014,.134,.072,.118);
   cyl(head,P.headgear,0,.167,0,.146,.021,.127);
   ell(head,P.armor,0,.185,.111,.049,.036,.032);
   ell(head,0xeac467,0,.185,.138,.027,.022,.012);
 }
 // Arms have rounded cloth shoulders, segmented sleeves, distinct cuffs/hands.
 for(const s of [-1,1]){
   const a=[];
   ell(a,style==='guard'?P.armor:P.cloth,0,-.04,0,.105,.13,.103);
   tap(a,P.cloth,s*.021,-.177,0,.082,.24,.077,[0,0,s*.055]);
   ell(a,P.cloth,s*.025,-.29,0,.077,.075,.076);
   tap(a,(robe||style==='guard')?P.armor:P.cloth,s*.026,-.383,.012,.068,.19,.065);
   ring(a,P.trim,s*.026,-.462,.011,.061,.061,.029);
   ell(a,robe||style==='guard'?P.armor:P.skin,s*.026,-.516,.02,.055,.080,.045);
   ell(a,robe||style==='guard'?P.armor:P.skin,-s*.014,-.505,.05,.027,.047,.03);
   if(style==='guard'||robe)ell(a,P.armor,s*.032,-.34,.052,.072,.118,.043);
   const pivot=new THREE.Group();pivot.position.set(s*.295,1.36,0);pivot.rotation.z=s*.055;pivot.add(bake(a));arms.push(pivot);
 }
 const model=new THREE.Group(),upper=new THREE.Group(),headPivot=new THREE.Group();
 model.add(bake(legs));upper.add(bake(body));headPivot.position.set(0,1.50,0);headPivot.add(bake(head));upper.add(headPivot,...arms);model.add(upper);
 return {model,upper,head:headPivot,arms};
}

function label(n){
 const c=document.createElement('canvas');c.width=512;c.height=100;
 const g=c.getContext('2d');g.fillStyle='rgba(12,18,22,.86)';g.fillRect(6,5,500,90);g.strokeStyle='#8c7654';g.lineWidth=3;g.strokeRect(7,6,498,88);
 g.textAlign='center';g.textBaseline='middle';g.fillStyle='#eddbb6';g.font='600 28px system-ui';g.fillText(n.name,256,32,475);
 g.fillStyle='#a4c4a4';g.font='21px system-ui';g.fillText(n.role,256,68,470);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));s.position.set(n.id==='prefect'?.40:0,2.01,0);s.scale.set(1.62,.316,1);return s;
}
const floorGeo=new THREE.CircleGeometry(.33,20);
const floorMat=new THREE.MeshBasicMaterial({color:0x1c1510,transparent:true,opacity:.36,depthWrite:false});
export function createNPCs(scene,send){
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
 const models=new Map();let range=2.8,position=null,current=null,active=null,time=0;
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
   for(const o of models.values()){
      scene.remove(o.group);o.group.traverse(m=>{if(m.isMesh&&m.geometry!==floorGeo)m.geometry.dispose();if(m.isSprite){m.material.map.dispose();m.material.dispose()}});
   }models.clear();
 }
 function build(n,index){
   const parts=makeHumanoid(n.style),group=new THREE.Group(),floor=new THREE.Mesh(floorGeo,floorMat);
   floor.rotation.x=-Math.PI/2;floor.position.y=.045;
   group.position.set(n.x,0,n.z);parts.model.rotation.y=n.yaw;const title=label(n);
   group.add(floor,parts.model,title);scene.add(group);
   models.set(n.id,{...n,...parts,group,title,phase:index*1.12});
 }
 function receive(packet){
   if(packet.type==='npcs'){
     clearModels();range=packet.range||2.8;
     packet.npcs.forEach(build);return;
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
   for(const n of models.values()){
     const dx=p.x-n.x,dz=p.z-n.z,d=Math.hypot(dx,dz),phase=time+n.phase;
     n.title.visible=d<12;
     if(d<48){
       const desired=d<6?Math.atan2(dx,dz):n.yaw,delta=Math.atan2(Math.sin(desired-n.model.rotation.y),Math.cos(desired-n.model.rotation.y));
       n.model.rotation.y+=delta*(1-Math.exp(-dt*3));n.upper.position.y=Math.sin(phase*1.9)*.009;
       n.head.rotation.y=Math.sin(phase*.7)*.14;n.head.rotation.x=Math.sin(phase*.95)*.025;
       n.arms.forEach((a,i)=>{a.rotation.x=Math.sin(phase*1.2+i*Math.PI)*.035;a.rotation.z=(i===0?-.055:.055)+Math.cos(phase+i)*.012});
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

// Testable pure model construction helper, independent of DOM.
export {makeHumanoid};
