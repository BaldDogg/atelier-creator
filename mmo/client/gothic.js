import * as THREE from 'three';
export function decorate(scene,world,box,mat,mats){
 const iron=mat(0x23252b,.65),brass=mat(0x846438,.6),stone=mat(0x49474a,.2),red=mat(0x5b1820,.08);
 const ember=new THREE.MeshStandardMaterial({color:0xe98e36,emissive:0xff7c26,emissiveIntensity:2});
 const glass=new THREE.MeshStandardMaterial({color:0x9b442f,emissive:0x7e2717,emissiveIntensity:1.55});
 const dark=mat(0x171b23,.35);
 function bar(a,b,width,depth,material){
   const pa=new THREE.Vector3(...a),pb=new THREE.Vector3(...b),dir=pb.clone().sub(pa),p=pa.clone().add(pb).multiplyScalar(.5);
   const v=box(scene,material,p.x,p.y,p.z,width,dir.length(),depth);
   v.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());return v;
 }
 function arch(x,z,span,base,apex,metal=brass){
   const half=span/2;
   for(const sign of [-1,1]){
     let last=[x+sign*half,base,z];
     for(let i=1;i<=9;i++){
       let t=i/9, pt=[x+sign*half*(1-t*t),base+(apex-base)*t,z];bar(last,pt,.29,.45,metal);last=pt;
     }
   }
 }
 function pointedWindow(x,y,z,w,h,sign){
   const sh=new THREE.Shape();sh.moveTo(-w/2,-h/2);sh.lineTo(w/2,-h/2);sh.lineTo(w/2,h*.2);sh.quadraticCurveTo(w*.44,h*.36,0,h/2);sh.quadraticCurveTo(-w*.44,h*.36,-w/2,h*.2);sh.lineTo(-w/2,-h/2);
   const panel=new THREE.Mesh(new THREE.ShapeGeometry(sh),glass);panel.position.set(x,y,z);if(sign<0)panel.rotation.y=Math.PI;scene.add(panel);
   box(scene,brass,x,y-h*.09,z+sign*.035,.075,h*.83,.09);
   box(scene,brass,x,y-h*.13,z+sign*.04,w,.08,.08);
 }
 const finial=new THREE.ConeGeometry(.52,3.8,4);
 for(const [x,z,w,d,h] of world.buildings){
   const face=z+d/2+.24;
   for(const sx of [-1,1]){
     const px=x+sx*(w/2-.55);
     box(scene,stone,px,h*.47,face,.78,h*.94,.85);
     const m=new THREE.Mesh(finial,brass);m.position.set(px,h+1.9,face);m.rotation.y=Math.PI/4;scene.add(m);
   }
   for(let j=0;j<Math.max(1,Math.floor(w/4));j++){
     const px=x+(j-(Math.max(1,Math.floor(w/4))-1)/2)*3.2;
     pointedWindow(px,Math.min(h*.60,10.5),face+.43,1.35,4.2,1);
   }
 }
 // Imperial-inspired precinct gate, high overhead bridges and illuminated ribs.
 for(const x of [-5.7,5.7]){
   box(scene,stone,x,4.1,-19,1.55,8.2,1.6);box(scene,iron,x,1.1,-19,2.1,2.2,2);
   box(scene,brass,x,7.85,-19,1.82,.4,1.7);
   const spire=new THREE.Mesh(new THREE.ConeGeometry(.64,4,4),brass);spire.position.set(x,10.3,-19);scene.add(spire);
 }
 arch(0,-19,11.4,5.1,11.8);arch(0,-19.35,10.5,5.5,11.3,stone);
 box(scene,iron,0,10.6,-21,12.5,.75,1.2);
 for(let z of [-17,23]){box(scene,iron,0,12.6,z,34,1.4,3);
   for(let x=-15;x<=15;x+=2.5)bar([x,11.9,z-1.6],[x+2.5,13.3,z-1.6],.16,.16,brass);
 }
 // Handmade heraldry: burgundy banners with stylized winged skulls.
 const cv=document.createElement('canvas');cv.width=256;cv.height=512;let c=cv.getContext('2d');
 c.fillStyle='#511219';c.fillRect(0,0,256,512);c.strokeStyle='#bc934a';c.lineWidth=7;c.strokeRect(12,12,232,488);
 c.fillStyle='#c2a15f';for(const sign of [-1,1]){for(let j=0;j<6;j++){c.beginPath();c.moveTo(128+sign*13,165+j*9);c.lineTo(128+sign*(111-j*10),115+j*15);c.lineTo(128+sign*(80-j*6),210+j*4);c.lineTo(128+sign*15,217+j*6);c.closePath();c.fill();}}
 c.fillStyle='#e3d2a3';c.beginPath();c.ellipse(128,190,43,51,0,0,Math.PI*2);c.fill();c.fillRect(103,206,50,45);c.fillStyle='#2c1517';c.beginPath();c.ellipse(110,187,12,14,0,0,Math.PI*2);c.ellipse(146,187,12,14,0,0,Math.PI*2);c.fill();c.beginPath();c.moveTo(128,202);c.lineTo(120,215);c.lineTo(136,215);c.closePath();c.fill();for(let x=112;x<=144;x+=8)c.fillRect(x,230,3,18);
 c.fillStyle='#d5bc7b';c.font='bold 22px serif';c.textAlign='center';c.fillText('DEBITUM',128,316);c.fillText('ET FERRUM',128,348);c.font='14px serif';c.fillText('SECTOR · I',128,405);
 const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
 const cloth=new THREE.MeshStandardMaterial({map:tex,color:0xffffff,roughness:.95,side:THREE.DoubleSide});
 for(const x of [-5.7,5.7]){const banner=new THREE.Mesh(new THREE.PlaneGeometry(1.16,3.3),cloth);banner.position.set(x,4.7,-18.05);scene.add(banner);box(scene,brass,x,6.42,-18.03,1.45,.09,.13);}
 for(const x of [-17.5,17.5]){const banner=new THREE.Mesh(new THREE.PlaneGeometry(2.15,5.1),cloth);banner.position.set(x,7,-4);scene.add(banner);box(scene,brass,x,9.6,-3.95,2.7,.1,.15);}
 for(const x of [-4.3,4.3]){
   box(scene,iron,x,.55,-13,.55,1.1,.55);box(scene,brass,x,1.1,-13,.8,.24,.8);
   const flame=new THREE.Mesh(new THREE.ConeGeometry(.27,.75,7),ember);flame.position.set(x,1.57,-13);scene.add(flame);
   const light=new THREE.PointLight(0xff842e,14,13,2);light.position.set(x,1.7,-13);scene.add(light);
 }
 // Industrial pipes across the front of the side buildings.
 const pipeGeo=new THREE.CylinderGeometry(.28,.28,24,10);
 for(const x of [-12.7,12.7]){const pipe=new THREE.Mesh(pipeGeo,iron);pipe.rotation.x=Math.PI/2;pipe.position.set(x,6.2,-4);scene.add(pipe);for(let z=-15;z<8;z+=3)box(scene,brass,x,6.2,z,.68,.68,.2)}
}
