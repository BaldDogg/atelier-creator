import * as THREE from 'three';

// Lower hive: a deterministic, modular environment, shared by every client.
// All street-level obstacles are declared in world.json so server collision agrees.
export function decorate(scene,world,box,mat,mats,customProps=false,{customAquilas=false,emblemImage=null}={}){
 let seed=716903;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const pick=a=>a[Math.floor(rnd()*a.length)];
 const tex=(w,h,draw,repeat=1)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);return t};
 const noise=(c,w,h,n=2200)=>{for(let i=0;i<n;i++){c.fillStyle=rnd()>.52?'rgba(234,216,190,.035)':'rgba(0,0,0,.10)';c.fillRect(rnd()*w,rnd()*h,1+rnd()*13,1+rnd()*4)}};
 const grime=(c,w,h)=>{for(let i=0;i<36;i++){let x=rnd()*w,y=rnd()*h,l=10+rnd()*h*.38,g=c.createLinearGradient(x,y,x,y+l);g.addColorStop(0,'rgba(76,38,19,.40)');g.addColorStop(1,'rgba(34,22,18,0)');c.fillStyle=g;c.fillRect(x,y,1+rnd()*22,l)}};
 const steelTex=tex(512,512,(c,w,h)=>{c.fillStyle='#414346';c.fillRect(0,0,w,h);for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=256){c.fillStyle=pick(['#3d4040','#494747','#4d4843','#3d4146']);c.fillRect(x+4,y+4,248,120);c.strokeStyle='#20262a';c.lineWidth=7;c.strokeRect(x+3,y+3,250,122);c.strokeStyle='#69635a';c.lineWidth=2;c.strokeRect(x+8,y+8,240,112);for(const dx of [16,240])for(const dy of [16,112]){c.fillStyle='#1c2021';c.beginPath();c.arc(x+dx,y+dy,4.5,0,Math.PI*2);c.fill();c.fillStyle='#969086';c.fillRect(x+dx-2,y+dy-2,3,2)}}noise(c,w,h);grime(c,w,h)});
 const concreteTex=tex(512,512,(c,w,h)=>{c.fillStyle='#6b6660';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=128){c.fillStyle='#393837';c.fillRect(0,y,w,4);for(let x=(y%256?0:-128);x<w;x+=256){c.fillStyle='#3c3936';c.fillRect(x,y,3,128)} } noise(c,w,h,5200);grime(c,w,h);for(let j=0;j<20;j++){c.beginPath();let x=rnd()*w,y=rnd()*h;c.moveTo(x,y);for(let k=0;k<6;k++){x+=rnd()*28-14;y+=rnd()*17;c.lineTo(x,y)}c.strokeStyle='#292826';c.lineWidth=1;c.stroke()}});
 const floorTex=tex(512,512,(c,w,h)=>{c.fillStyle='#46413c';c.fillRect(0,0,w,h);for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=128){c.fillStyle=pick(['#494640','#504a42','#3e423f','#454846']);c.fillRect(x+2,y+2,124,124);c.strokeStyle='#242728';c.lineWidth=2;c.strokeRect(x+1,y+1,126,126);c.strokeStyle='#66645a';c.strokeRect(x+4,y+4,120,120);for(const dx of [9,119])for(const dy of [9,119]){c.fillStyle='#222526';c.fillRect(x+dx,y+dy,3,3)}}noise(c,w,h,5200);grime(c,w,h)},13);
 const hazardTex=tex(256,128,(c,w,h)=>{c.fillStyle='#292625';c.fillRect(0,0,w,h);c.fillStyle='#af8840';for(let i=-128;i<300;i+=64){c.beginPath();c.moveTo(i,0);c.lineTo(i+28,0);c.lineTo(i+156,128);c.lineTo(i+128,128);c.fill()}noise(c,w,h,700)});
 const grateTex=tex(256,256,(c,w,h)=>{c.fillStyle='#252b2a';c.fillRect(0,0,w,h);c.fillStyle='#686663';for(let y=0;y<256;y+=16)c.fillRect(0,y,256,5);for(let x=0;x<256;x+=64)c.fillRect(x,0,5,256);noise(c,w,h,500)},2);
 const std=(color,map,metalness=.2,roughness=.91)=>new THREE.MeshStandardMaterial({color,map,metalness,roughness});
 const iron=std(0xffffff,steelTex,.3),concrete=std(0xc2b7a5,concreteTex,.06),slate=std(0x89928d,steelTex,.30),rust=std(0xa58a74,steelTex,.24),black=mat(0x202426,.28),trim=mat(0x72716a,.48),brass=mat(0xa38348,.40),red=mat(0x733231,.24),copper=mat(0x825c40,.4),hazard=std(0xf1dfb5,hazardTex,.1),grate=std(0xacaaa4,grateTex,.4);
 const glow=(color,intensity=2)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.65});
 const orange=glow(0xf6a24e,2),cyan=glow(0x49b8ba,1.65),blood=glow(0xc74e3f,1.35),white=glow(0xe4cba0,1.25);
 const stone=mat(0x605c55,.08);
 const cylinder=new THREE.CylinderGeometry(.5,.5,1,10), sphere=new THREE.SphereGeometry(.5,10,6), cone=new THREE.ConeGeometry(.5,1,6), plane=new THREE.PlaneGeometry(1,1);
 function mesh(g,m,x,y,z,sx=1,sy=1,sz=1){let o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);scene.add(o);return o}
 function rod(a,b,d,m,g=cylinder){let A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A),n=A.clone().add(B).multiplyScalar(.5);let o=mesh(g,m,n.x,n.y,n.z,d,v.length(),d);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return o}
 function beam(a,b,w,m){let A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A),n=A.clone().add(B).multiplyScalar(.5);let o=box(scene,m,n.x,n.y,n.z,w,v.length(),w);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return o}
 const B=(m,x,y,z,w,h,d)=>box(scene,m,x,y,z,w,h,d);
 function panel(m,x,y,z,w,h,rot=0){let o=mesh(plane,m,x,y,z,w,h,1);o.rotation.y=rot;return o}
 function floorPanel(m,x,z,w,d,y=.026){let o=mesh(plane,m,x,y,z,w,d,1);o.rotation.x=-Math.PI/2;return o}
 const signCache=new Map();
 function aquila(c,x,y,s,col='#c5a26c'){
   // The emblem is a front render of the same high-detail Blender relief.
   if(emblemImage){const w=205*s,h=w*emblemImage.height/emblemImage.width;c.drawImage(emblemImage,x-w/2,y-h/2,w,h);return;}
   c.save();c.translate(x,y);c.scale(s,s);c.fillStyle=col;
   for(const side of [-1,1]){
     c.save();c.scale(side,1);for(let j=0;j<8;j++){const a=16+j*3,b=100-j*7;c.beginPath();c.moveTo(11, -15+j*6);c.lineTo(b,-50+j*10);c.lineTo(b-8,-21+j*8);c.lineTo(17,18+j*4);c.closePath();c.fill()}
     c.beginPath();c.moveTo(5,2);c.lineTo(4,-32);c.lineTo(16,-43);c.lineTo(30,-43);c.lineTo(39,-34);c.lineTo(26,-29);c.lineTo(16,-32);c.lineTo(14,3);c.closePath();c.fill();
     c.fillStyle='#382d24';c.fillRect(25,-39,3,3);c.restore();
   }
   c.fillStyle=col;c.beginPath();c.moveTo(-12,-1);c.lineTo(12,-1);c.lineTo(20,35);c.lineTo(0,60);c.lineTo(-20,35);c.closePath();c.fill();
   c.strokeStyle='#71583c';c.lineWidth=2;c.beginPath();c.moveTo(-9,11);c.lineTo(9,11);c.moveTo(-13,19);c.lineTo(13,19);c.moveTo(-11,27);c.lineTo(11,27);c.stroke();c.restore();
 }
 function sign(title,sub,kind='iron'){
  const key=[title,sub,kind].join('|');if(signCache.has(key))return signCache.get(key);
  const t=tex(1024,256,(c,w,h)=>{
   c.fillStyle=kind==='red'?'#682c25':kind==='neon'?'#122728':kind==='gold'?'#46392d':'#292e30';c.fillRect(0,0,w,h);
   c.strokeStyle=kind==='neon'?'#499e9a':'#a18c60';c.lineWidth=5;c.strokeRect(8,8,w-16,h-16);c.strokeStyle='#171d1d';c.lineWidth=2;c.strokeRect(18,18,w-36,h-36);
   aquila(c,120,120,.82,kind==='neon'?'#abdfd7':'#dbc087');
   c.textAlign='left';c.fillStyle=kind==='neon'?'#b8f5e3':'#e7d6ad';c.font='bold 66px sans-serif';c.fillText(title,232,111,752);
   c.fillStyle=kind==='neon'?'#89b7b0':'#b5a27f';c.font='bold 30px monospace';c.fillText(sub,235,167,740);c.fillStyle='#8c7655';c.fillRect(236,186,738,3);
   noise(c,w,h,1500);grime(c,w,h);for(const x of [20,w-24])for(const y of [20,h-24]){c.fillStyle='#131818';c.fillRect(x,y,7,7)}
  });
  const m=std(0xffffff,t,0,.86);if(kind==='neon'){m.emissiveMap=t;m.emissive.set(0x58b2a7);m.emissiveIntensity=.9}signCache.set(key,m);return m
 }
 function plaque(title,sub,x,y,z,w,h,rot=0,kind='iron'){
  const c=Math.cos(rot),s=Math.sin(rot);const q=B(kind==='red'?red:black,x,y,z,w+.14,h+.14,.12);q.rotation.y=rot;
  panel(sign(title,sub,kind),x+s*.065,y,z+c*.065,w,h,rot);
 }
 const posterTex=tex(512,768,(c,w,h)=>{
  c.fillStyle='#7d2827';c.fillRect(0,0,w,h);c.fillStyle='#c9a77c';c.fillRect(24,24,w-48,h-48);c.fillStyle='#322b28';c.fillRect(35,35,w-70,h-70);
  c.fillStyle='#a13e31';for(let i=0;i<12;i++){let a=i*Math.PI/6;c.beginPath();c.moveTo(256,284);c.arc(256,284,400,a,a+.17);c.closePath();c.fill()}
  aquila(c,256,245,2.1,'#e3c88d');c.textAlign='center';c.fillStyle='#e3c88d';c.font='bold 47px serif';c.fillText('ИМПЕРАТОР',256,463,420);c.fillText('ЗАЩИЩАЕТ',256,521,420);c.font='bold 27px sans-serif';c.fillText('ТРУД — ТВОЙ ДОЛГ',256,607,400);c.font='18px monospace';c.fillText('MUNITORUM / 817.M41',256,669);noise(c,w,h,3200);grime(c,w,h);
 });
 const poster=std(0xffffff,posterTex,0,1);
 const clothTex=tex(384,768,(c,w,h)=>{c.fillStyle='#5e2026';c.fillRect(0,0,w,h);c.strokeStyle='#b29558';c.lineWidth=5;c.strokeRect(12,12,w-24,h-24);for(let i=0;i<w;i+=4){c.fillStyle='rgba(0,0,0,.07)';c.fillRect(i,0,1,h)}aquila(c,192,257,1.55,'#c7a975');c.fillStyle='#c9b181';c.textAlign='center';c.font='bold 35px serif';c.fillText('IMPERIUM',192,445);c.font='bold 28px serif';c.fillText('FIDE ET FERRO',192,495);c.font='25px monospace';c.fillText('M X L I',192,660);noise(c,w,h,1000);grime(c,w,h)});
 const cloth=std(0xffffff,clothTex,.02,.98);cloth.side=THREE.DoubleSide;
 function banner(x,y,z,w,h,rot=0){panel(cloth,x,y,z,w,h,rot);const o=B(brass,x,y+h/2+.06,z,w+.24,.12,.17);o.rotation.y=rot}
 // Full paved, weathered street. Directional stencils and recessed service channels.
 B(std(0xffffff,floorTex,.1),0,-.27,0,world.size,.5,world.size);
 const longHazard=hazard.clone();longHazard.map=hazardTex.clone();longHazard.map.repeat.set(1,48);longHazard.map.needsUpdate=true;
 const longGrate=grate.clone();longGrate.map=grateTex.clone();longGrate.map.repeat.set(1,65);longGrate.map.needsUpdate=true;
 for(const x of [-4.3,4.3]){floorPanel(longHazard,x,0,.35,78);floorPanel(longGrate,x+(x>0?.5:-.5),0,.46,78,.033)}
 for(let z=-36;z<=36;z+=8){for(const x of [-8.7,8.7]){floorPanel(grate,x,z,1.9,1.25);B(trim,x,.055,z,2,.07,.07)}}
 for(let z=-31;z<=36;z+=9){for(let dx of [-1,1]){floorPanel(hazard,dx*5.8,z,.8,2.3,.037)}}
 function stencil(label,x,z,w,d,rot=0){const t=tex(1024,256,(c,W,H)=>{c.clearRect(0,0,W,H);c.font='bold 93px monospace';c.textAlign='center';c.fillStyle='#c9b990';c.fillText(label,W/2,135,950);c.fillStyle='#bd9c5f';c.fillRect(55,160,914,5);for(let i=0;i<2200;i++)c.clearRect(rnd()*W,rnd()*H,rnd()*8,rnd()*4)});const m=new THREE.MeshStandardMaterial({map:t,transparent:true,opacity:.8,depthWrite:false,roughness:1});const o=floorPanel(m,x,z,w,d,.031);o.rotation.z=rot}
 stencil('TRANSIT  //  07',0,13,7.5,1.8);stencil('MERCATUS',0,-2,7,1.8);stencil('MANUFACTORUM',0,-26,8,2.1);
 // Architecture: face-local coordinates keep relief, signs and doors correct on each side.
 const names=['RELIQUARIUM','HAB · 17','PRAEFECTUS','FORGE 09','STATION III','MERCATUS','SUMP MARKET','HAB · 24','TRANSITUM','HAB · 08','MECHANICUS','PUMP 06','GATE VII','GATE VII'];
 function face(x,z,w,d,rot){
   const s=Math.sin(rot),c=Math.cos(rot),span=rot%Math.PI===0?w:d,dep=(rot%Math.PI===0?d:w)/2;
   return {span,xyz:(u,y,v=.01)=>[x+c*u+s*(dep+v),y,z-s*u+c*(dep+v)],rot};
 }
 function brickFace(f,h,index,primary){
  const at=(m,u,y,v,w,hh,d)=>{let o=B(m,...f.xyz(u,y,v),w,hh,d);o.rotation.y=f.rot;return o};
  at(concrete,0,1.05,.10,f.span,2.1,.20);
  at(iron,0,h*.53,.11,f.span,h-2.2,.19);
  for(let y=3.0;y<h-.5;y+=3.8){at(trim,0,y,.19,f.span+.12,.17,.27);at(black,0,y-.22,.16,f.span,.13,.24)}
  for(const u of [-f.span/2+.35,f.span/2-.35]){
   at(stone,u,h/2,.27,.54,h,.46);
   at(brass,u,h-.23,.39,.66,.45,.54);
  }
  const bays=Math.max(1,Math.floor(f.span/2.5)),bw=f.span/bays;
  for(let j=0;j<bays;j++){
   const u=(j+.5)*bw-f.span/2;
   at(black,u,1.29,.21,bw*.78,2.4,.15);
   const shutter=(primary&&j===Math.floor(bays/2))?rust:slate;
   at(shutter,u,1.3,.32,bw*.66,2.06,.16);
   at(trim,u,2.5,.4,bw*.83,.14,.23);
   for(let l=0;l<7;l++)at(black,u,.49+l*.28,.42,bw*.62,.045,.06);
   if(primary){at(hazard,u,.23,.46,bw*.72,.21,.10);}
   for(let y=4.2;y<h-1;y+=3.8){
     at(black,u,y,.25,bw*.66,1.9,.27);at(stone,u,y-.95,.40,bw*.79,.12,.32);
     const lit=(j+Math.floor(y)+index)%5;
     at(lit===0?cyan:lit===1?orange:slate,u,y,.40,bw*.43,1.28,.07);
     at(black,u,y,.45,.06,1.36,.1);at(black,u,y+.14,.46,bw*.45,.09,.08);
     if(lit>=2)for(let k=-2;k<=2;k++)at(trim,u+k*bw*.075,y,.47,.045,1.18,.05);
   }
   if(j<bays-1)at(stone,u+bw/2,h*.50,.29,.26,h*.96,.34);
  }
  if(primary){
   let [px,py,pz]=f.xyz(0,3.15,.56);plaque(names[index]||'HABITAT','SECT. 07  //  '+String(index+1).padStart(3,'0'),px,py,pz,Math.min(f.span-.8,7.1),1.4,f.rot,index===4||index===5||index===6?'neon':'iron');
   let p=f.xyz(-f.span*.34,1.6,.46);panel(poster,...p,Math.min(1.25,bw*.66),1.84,f.rot);
   for(const u of [-f.span*.33,f.span*.33]){let t=f.xyz(u,3.65,.55);at(black,u,3.7,.45,.55,.3,.4);at(orange,u,3.6,.64,.42,.12,.18)}
   for(let y=7.6;y<h-2;y+=7.6){at(rust,0,y,.53,f.span-.8,.29,.78);for(let u=-f.span/2+.5;u<f.span/2-.4;u+=1.2)at(black,u,y+.44,.91,.08,.82,.08);at(trim,0,y+.87,.91,f.span-.8,.08,.08)}
  }
 }
 for(const [i,[x,z,w,d,h]] of world.buildings.entries()){
  B(concrete,x,h/2,z,w,h,d);B(stone,x,.3,z,w+.34,.6,d+.34);B(trim,x,h-.18,z,w+.48,.38,d+.48);
  for(const rot of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   const primary=rot===0|| (x<0&&rot===Math.PI/2)||(x>0&&rot===-Math.PI/2);
   brickFace(face(x,z,w,d,rot),h,i,primary);
  }
  B(iron,x,h+1.6,z,w*.64,3.3,d*.7);
  for(let j=-1;j<=1;j++){let xx=x+j*w*.24;mesh(cylinder,rust,xx,h+3.4,z,d*.14,3.2,d*.14);mesh(cylinder,black,xx,h+5.0,z,d*.19,.28,d*.19);mesh(cone,black,xx,h+5.65,z,d*.2,1.2,d*.2)}
  B(black,x,h+3.5,z,w*.45,.45,d*.45);
  for(const s of [-1,1]){B(stone,x+s*(w/2-.45),h+.75,z+d/2-.45,.85,1.5,.85);mesh(cone,brass,x+s*(w/2-.45),h+2.35,z+d/2-.45,.95,2.3,.95);}
 }
 // Enclosing silhouette, additional stacks and massive struts beyond playing field.
 for(let i=0;i<28;i++){const side=i%4,r=55+rnd()*24,q=-65+rnd()*130,x=side<2?(side===0?-r:r):q,z=side>=2?(side===2?-r:r):q,h=27+rnd()*54,w=7+rnd()*12,d=9+rnd()*12;B(pick([concrete,iron,slate]),x,h/2,z,w,h,d);B(black,x,h+.65,z,w*1.12,1.3,d*1.12);mesh(cone,black,x,h+5,z,w*.6,10,d*.6);for(let y=7;y<h-3;y+=8)B(black,x,y,z,w+.3,.3,d+.3)}
 for(const x of [-43.5,43.5])B(iron,x,5,0,1,10,86);
 for(const z of [-43.5,43.5])B(iron,0,5,z,86,10,1);
 // High-level overhead rail/truss and hanging industrial pipes, not unreachable fake stairs.
 function gantry(z,y,wide=32){
  B(iron,0,y,z,wide,.85,3.2);B(trim,0,y+.65,z,wide,.18,3.4);
  for(const side of [-1,1]){
   const zz=z+side*1.7;B(black,0,y+1.7,zz,wide,.18,.13);B(brass,0,y+.6,zz,wide,.15,.13);
   for(let x=-wide/2+.3;x<wide/2-.2;x+=2.1){beam([x,y+.6,zz],[x+2.1,y+1.7,zz],.12,black);B(black,x,y+1.12,zz,.12,1.15,.12)}
  }
  for(let x=-wide/2+2;x<wide/2-1;x+=5)B(orange,x,y-.48,z,1.4,.12,.28);
 }
 gantry(20,9.5,34);gantry(-3,12.6,34);gantry(-30,13.3,29);
 function pipe(a,b,d,m=copper){rod(a,b,d,m);const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),delta=B.clone().sub(A),n=Math.ceil(delta.length()/3.2);for(let i=0;i<=n;i++){let p=A.clone().lerp(B,i/n),v=delta.clone().normalize().multiplyScalar(.12);rod(p.clone().sub(v).toArray(),p.clone().add(v).toArray(),d*1.19,black)}}
 for(const side of [-1,1]){
  const x=side*11.1;
  for(const [y,d] of [[5.5,.65],[6.35,.35],[7.1,.28]])pipe([x,y,-35],[x,y,36],d,y===5.5?rust:copper);
  for(let z of [-31,-12,9,29]){pipe([x,.2,z],[x,5.5,z],.55,iron);pipe([x,5.5,z],[side*17,5.5,z],.55,iron);mesh(sphere,copper,x,5.5,z,.73,.73,.73)}
 }
 for(let z of [-13,27]){pipe([-17,10.6,z],[17,10.6,z],.53,copper);pipe([-17,11.4,z+.55],[17,11.4,z+.55],.35,iron)}
 // Sagging cable bundles add silhouette and visual depth.
 for(let z of [-10,5,32])for(let k=0;k<3;k++){
  const pts=Array.from({length:13},(_,i)=>{let t=i/12;return new THREE.Vector3(-15+30*t,11.4+k*.35-3.1*Math.sin(t*Math.PI),z+k*.18)});
  const curve=new THREE.CatmullRomCurve3(pts),g=new THREE.TubeGeometry(curve,22,.045,5,false);scene.add(new THREE.Mesh(g,black));
 }
 // A monumental gothic checkpoint, double-headed aquila and portcullis ribs.
 // Baked hero landmarks supply their own buttresses, tracery and arches.
 if(!customProps)for(const x of [-5.7,5.7]){
  B(stone,x,4.1,-19,2.1,8.2,2);
  B(iron,x,1.25,-19,2.3,2.5,2.2);B(brass,x,7.95,-19,2.25,.25,2.2);
  for(const s of [-1,1]){B(trim,x+s*.65,5,-18,.22,6,.30);B(black,x+s*.89,3.6,-18,.15,4.8,.22)}
  mesh(cone,brass,x,10.4,-19,1.25,4.2,1.25);banner(x,4.8,-17.85,1.55,4.3);
 }
 function arch(z,span,y,apex,w,m){for(const s of [-1,1]){let last=[s*span/2,y,z];for(let i=1;i<=16;i++){const t=i/16,pt=[s*span/2*(1-t*t),y+(apex-y)*t,z];beam(last,pt,w,m);last=pt}}}
 if(!customProps){
  for(const [z,span,y,apex,w,m] of [[-19,11.4,6.1,12.5,.50,stone],[-18.60,10.9,6.3,12.3,.20,brass],[-19.55,11.1,6.3,12.0,.38,black]])arch(z,span,y,apex,w,m);
  B(iron,0,12.8,-19,12.5,1.25,1.65);plaque('PORTA VII','ADEPTUS  //  MANUFACTORUM',0,11.5,-17.90,7.7,1.8,0,'gold');
  for(const x of [-4.2,4.2]){B(black,x,1.5,-19.2,.32,3,.34);B(orange,x,2.96,-18.95,.36,.25,.23)}
 }else{
  plaque('PORTA VII','ADEPTUS  //  MANUFACTORUM',0,8.3,-17.99,7.1,1.55,0,'gold');
  for(const x of [-3.15,3.15]){rod([x,9.0,-18.08],[x,10.6,-18.6],.05,brass);banner(x>0?5.7:-5.7,4.5,-20.06,1.25,3.4,Math.PI)}
 }
 // Aquila relief: beveled, extruded double-headed eagle (rather than a flat logo).
 function eagle(x,y,z,scale,rot=0){
  const group=new THREE.Group();group.position.set(x,y,z);group.rotation.y=rot;group.scale.setScalar(scale);scene.add(group);
  const shape=(pts)=>{const s=new THREE.Shape();pts.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));s.closePath();const m=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.07,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.02,bevelThickness:.02}),brass);group.add(m)};
  for(const s of [-1,1]){for(let i=0;i<8;i++){let tip=1.80-i*.125;shape([[s*.16,.16-i*.07],[s*tip,.68-i*.15],[s*(tip-.10),.28-i*.10],[s*.27,-.28-i*.045]])}
   shape([[s*.02,.12],[s*.05,.75],[s*.27,.92],[s*.52,.91],[s*.69,.75],[s*.44,.65],[s*.25,.73],[s*.19,.07]]);
  }
  shape([[-.20,.12],[.20,.12],[.35,-.61],[0,-.96],[-.35,-.61]]);
 }
 if(!customAquilas)eagle(0,13.95,-18.15,1.25);
 // The near-market entrance establishes an unmistakable street-scale focal point.
 if(!customProps)for(const x of [-7,7]){
  B(stone,x,3.2,0,.92,6.4,1.15);B(black,x,1.52,0,1.24,2.7,1.2);
  B(brass,x,6.25,0,1.25,.25,1.25);B(trim,x,5.95,0,1.37,.14,1.35);
  banner(x,4.04,.64,1.06,2.92);B(orange,x,2.4,.78,.36,.25,.16);
 }
 if(!customProps){B(iron,0,6.19,0,15,.55,1.15);B(brass,0,6.5,.57,15,.11,.14)}
 else {for(const x of [-3.65,3.65]){rod([x,6.31,.64],[x,8.1,.55],.045,brass);rod([x,6.31,-.64],[x,8.1,-.55],.045,brass)}rod([0,7.15,.28],[0,9.25,0],.075,iron);for(const x of [-7,7])banner(x,4.3,-.74,1.0,2.8,Math.PI)}
 plaque('MERCATUS VII','NECROMUNDA  //  IMPERIAL TITHE',0,5.51,.64,8.5,1.65,0,'gold');
 plaque('TRANSITUM','HABITAT  //  ПРОХОД',0,5.51,-.64,8.5,1.65,Math.PI,'iron');
 if(!customAquilas)eagle(0,7.5,.65,.90);
 // Ground props are solid; their exact footprints come from world.json.
 for(const [i,[x,z,w,d,h]] of world.barriers.entries()){
  if(z===-19)continue;
  B(i%2?rust:iron,x,h/2,z,w,h,d);
  B(hazard,x,h-.15,z,w+.08,.28,d+.08);B(black,x,.1,z,w+.14,.2,d+.14);
  for(const s of [-1,1]){B(trim,x+s*(w/2-.1),h/2,z,.2,h,.16);B(trim,x,h/2,z+s*(d/2-.02),w*.94,.12,.08)}
  if(w>2){for(let u=-w/2+.45;u<w/2;u+=.8)B(black,x+u,h*.5,z+d/2+.024,.08,h*.75,.07)}
 }
 if(!customProps)for(const [i,[x,z,w,d,h]] of (world.props||[]).entries()){
   const type=world.propTypes[i];B(black,x,.13,z,w,.26,d);
   if(type==='tank'){
     const r=Math.min(w,d)*.82;mesh(cylinder,iron,x,h*.49,z,r,h*.82,r);mesh(sphere,rust,x,h*.91,z,r,.57,r);mesh(cylinder,black,x,.3,z,r*1.1,.2,r*1.1);for(let y=.4;y<h-.3;y+=.8)mesh(cylinder,trim,x,y,z,r*1.07,.13,r*1.07);
     B(hazard,x,h*.5,z+r/2+.035,r*.7,.4,.05);B(orange,x,h*.7,z+r/2+.07,.11,.18,.1);
   }else if(type==='stall'){
     B(rust,x,h-.11,z,w,.22,d);B(iron,x,.55,z,w*.93,1.1,d*.92);B(hazard,x,1.07,z+d*.46,w*.93,.24,.14);
     for(const sx of [-1,1])for(const sz of [-1,1])B(trim,x+sx*(w/2-.13),h/2,z+sz*(d/2-.13),.18,h,.18);
     plaque(i%2?'RATIONS':'PROMETHIUM','TRADE / 07',x,h-.37,z+d/2+.04,w-.14,.8,0,i%2?'neon':'red');B(cyan,x,h-.28,z-d*.27,w*.7,.13,.1);
    }else{
     B(slate,x,h/2,z,w*.97,h,d*.96);B(hazard,x,h-.19,z,w*.98,.25,d*.98);
     for(const xx of [-1,1]){B(black,x+xx*(w/2-.18),h/2,z,.24,h+.06,d);for(const zz of [-1,1])B(trim,x+xx*(w/2-.18),h*.5,z+zz*(d/2+.02),.23,h+.03,.09)}
     for(let q=-w/2+.3;q<w/2-.1;q+=.4)B(black,x+q,h*.52,z+d/2+.015,.045,h*.55,.08);
     plaque('MUNITORUM','LOT-'+(817+i),x,h*.55,z+d/2+.065,w*.8,.47);
    }
 }
 if(!customProps)for(const [x,z] of world.terminals){B(black,x,.55,z,.7,1.1,.65);B(trim,x,1.04,z,.83,.15,.75);B(cyan,x,1.22,z+.03,.67,.31,.52);B(black,x,1.21,z+.28,.5,.18,.04)}
 // District signboards and devotional iconography at eye level.
 for(const [x,y,z,rot,title,sub,kind] of [
  [-10.7,4.4,11,Math.PI/2,'MERCATUS','НИЖНИЙ РЫНОК','neon'],
  [10.7,4.4,11,-Math.PI/2,'SUMP MARKET','РАЦИОНЫ / ТОПЛИВО','neon'],
  [0,8.9,21.7,0,'TRANSIT-07','HABITAT / ВЫХОД','gold'],
  [0,9.0,18.3,Math.PI,'TRANSIT-07','PORTA VII  ↑','gold'],
  [0,12.2,-28.3,0,'FORGE DISTRICT','МАНУФАКТОРИУМ','red']
 ])plaque(title,sub,x,y,z,6.8,1.65,rot,kind);
 // Lamps provide a deliberately warm/cool contrast instead of uniform blue darkness.
 const lights=[[-7.9,4.6,8,0xffa756],[7.9,4.6,8,0x4dd7c1],[-7.8,4.6,-10,0x68c4bc],[7.8,4.6,-10,0xff9f50],[-3.9,3.6,-18,0xff9b54],[3.9,3.6,-18,0xff9b54],[0,9.0,20,0xffad59],[0,12,-30,0xff794a]];
 for(let i=0;i<lights.length;i++){const [x,y,z,c]=lights[i];const m=i%2?cyan:orange;B(black,x,y+.04,z,.75,.22,.33);B(m,x,y-.08,z,.64,.10,.26);}
 // Low-cost emissive light puddles and contact shade give the paved street depth.
 const pool=tex(128,128,(c,w,h)=>{let g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'rgba(255,255,255,.62)');g.addColorStop(.38,'rgba(255,255,255,.29)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h)});
 for(const [x,y,z,c] of lights){floorPanel(new THREE.MeshBasicMaterial({map:pool,color:c,transparent:true,opacity:.26,depthWrite:false,blending:THREE.AdditiveBlending}),x,z,8,8,.045)}
 const shade=new THREE.MeshBasicMaterial({map:pool,color:0x100b09,transparent:true,opacity:.58,depthWrite:false});
 for(const [x,z,w,d] of [...world.barriers,...(world.props||[])])floorPanel(shade,x,z,w+1.4,d+1.4,.04);
 // Ambient steam sprites: restrained, animated, seeded so the environment remains stable.
 const vapor=tex(128,128,(c,w,h)=>{let g=c.createRadialGradient(64,64,5,64,64,60);g.addColorStop(0,'rgba(190,181,164,.32)');g.addColorStop(.5,'rgba(174,167,149,.17)');g.addColorStop(1,'rgba(170,170,170,0)');c.fillStyle=g;c.fillRect(0,0,w,h)});
 const steam=[];for(const [x,z] of [[-10.2,6],[10.2,-9],[-10.3,-29],[10.8,30]])for(let i=0;i<5;i++){let o=new THREE.Sprite(new THREE.SpriteMaterial({map:vapor,transparent:true,depthWrite:false,opacity:.7}));scene.add(o);steam.push({o,x,z,p:i/5,drift:(rnd()-.5)*.8})}
 const activeLights=Array.from({length:3},()=>{const l=new THREE.PointLight(0xffa756,47,19,2);scene.add(l);return l});
 function lightAt(p){const nearest=lights.slice().sort((a,b)=>(a[0]-p.x)**2+(a[2]-p.z)**2-((b[0]-p.x)**2+(b[2]-p.z)**2)).slice(0,3);
  for(let i=0;i<3;i++){const [x,y,z,c]=nearest[i];activeLights[i].position.set(x,y-.22,z);activeLights[i].color.setHex(c)}
 }
 lightAt({x:0,z:8});
 return {update(dt,p){if(p)lightAt(p);for(const a of steam){a.p=(a.p+dt*.19)%1;const p=a.p;a.o.position.set(a.x+a.drift*p,p*3.1+.1,a.z+.5*p);a.o.scale.setScalar(.6+p*2.5);a.o.material.opacity=.8*Math.sin(p*Math.PI)}}};
}
