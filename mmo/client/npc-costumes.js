import * as THREE from 'three';

/**
 * Five original tailored modular costume kits for the *actual* Atelier adult
 * body. This module never creates a replacement body. Panels sample the
 * visible body and fitted wardrobe in rest pose; modeled hard pieces use
 * measured anatomical proportions. Meshes are baked by material and rig bone.
 * Units in authoring space are fractions of the character's stature.
 */
const FLOOR=.065,PI=Math.PI;
const color=(s)=>new THREE.Color(s);
const MATS={
 cloth:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:.015,side:THREE.DoubleSide}),
 leather:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.73,metalness:.025,side:THREE.DoubleSide}),
 metal:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.44,metalness:.50,side:THREE.DoubleSide}),
 lens:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.2,metalness:.37,emissive:0x173f32,emissiveIntensity:.23})
};
const SP=new THREE.SphereGeometry(1,14,9);
const CY=new THREE.CylinderGeometry(1,1,1,12);
const TR=new THREE.TorusGeometry(1,.17,7,18);
const vec=(p)=>new THREE.Vector3(...p);
const read=(o)=>{
 const a=o?.geometry?.attributes?.position;if(!a)return [];
 return Array.from({length:a.count},(_,i)=>[a.getX(i),a.getY(i),a.getZ(i)]);
};
const median=(s)=>s.length?s.slice().sort((a,b)=>a-b)[s.length>>1]:0;
function anatomy(model){
 const h=model.height||1.68;
 const meshes=[model.body,...Object.values(model.garments||{}).filter(g=>g.object.visible).map(g=>g.object)].filter(Boolean);
 const points=meshes.flatMap(read).map(([x,y,z])=>[x/h,(y-FLOOR)/h,z/h]);
 const bins=Array.from({length:72},()=>[]);for(const p of points)bins[Math.max(0,Math.min(71,Math.round(p[1]*71)))].push(p);
 const around=y=>{let i=Math.max(0,Math.min(71,Math.round(y*71)));return bins.slice(Math.max(0,i-1),Math.min(72,i+2)).flat()};
 function extent(y,cap=.175){
  const pp=around(y).filter(p=>Math.abs(p[0])<cap);
  const x=pp.map(p=>Math.abs(p[0])).sort((a,b)=>a-b);
  const zs=pp.map(p=>p[2]);
  return {w:x.length?x[Math.floor(x.length*.93)]:.118,front:zs.length?Math.max(...zs):.075,back:zs.length?Math.min(...zs):-.075};
 }
 function surface(x,y,side=1){
  const pp=around(y).filter(p=>Math.abs(p[0]-x)<.023);
  if(pp.length)return side>0?Math.max(...pp.map(p=>p[2])):Math.min(...pp.map(p=>p[2]));
  const e=extent(y);const q=Math.sqrt(Math.max(.10,1-(x/Math.max(e.w,.065))**2));
  return side>0?e.front*q:e.back*q;
 }
 const hi=extent(.54,.155),wa=extent(.62,.15),ch=extent(.73,.15),sh=extent(.80,.18),ne=extent(.84,.08);
 const width=(a,l,u)=>Math.max(l,Math.min(u,a));
 // Bound widths to sensible anatomical fitting ranges; exact shape follows surface samples.
 hi.w=width(hi.w,.087,.145);wa.w=width(wa.w,.067,.135);ch.w=width(ch.w,.082,.15);sh.w=width(sh.w,.10,.17);ne.w=width(ne.w,.034,.062);
 const hf=model.headFrame||{center:[0,h*.93,0],width:h*.10,height:h*.16,front:h*.07};
 const head={x:hf.center[0]/h,y:(hf.center[1]-FLOOR)/h,z:hf.center[2]/h,w:Math.max(.043,hf.width/h*.5),h:Math.max(.064,hf.height/h*.5),front:hf.front/h};
 const eyes=read(model.eyes).filter(p=>p.every(Number.isFinite));
 if(eyes.length){
  const ys=eyes.map(v=>(v[1]-FLOOR)/h),zs=eyes.map(v=>v[2]/h);
  head.ey=median(ys);head.ez=Math.max(...zs);
 }else{head.ey=head.y+.012;head.ez=head.front-.012}
 head.top=head.y+head.h;
 return {h,points,extent,surface,hi,wa,ch,sh,ne,head};
}
function kitBuilder(model){
 const f=anatomy(model),parts=new Map();
 function add(bone,kind,g,c,p=[0,0,0],scale=[1,1,1],q=null,wear=.10){
  const key=bone+'|'+kind;if(!parts.has(key))parts.set(key,[]);
  parts.get(key).push({g,c,p,scale,q:q||new THREE.Quaternion(),wear});
 }
 function sphere(b,k,c,x,y,z,sx,sy,sz){add(b,k,SP,c,[x,y,z],[sx,sy,sz])}
 function disc(b,k,c,x,y,z,r,depth,axis='z'){
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(axis==='x'?1:0,axis==='y'?1:0,axis==='z'?1:0));
  add(b,k,CY,c,[x,y,z],[r,depth,r],q)
 }
 function torus(b,k,c,x,y,z,r,thick=1,axis='z'){
  let q=new THREE.Quaternion();
  if(axis==='x')q.setFromAxisAngle(new THREE.Vector3(0,1,0),PI/2);
  if(axis==='y')q.setFromAxisAngle(new THREE.Vector3(1,0,0),PI/2);
  add(b,k,TR,c,[x,y,z],[r,r,r*thick],q)
 }
 function pipe(b,k,c,pts,r=.005){
  const curve=new THREE.CatmullRomCurve3(pts.map(vec));
  if(curve.getLength()<1e-5)return;
  add(b,k,new THREE.TubeGeometry(curve,Math.min(24,Math.max(3,pts.length*3)),r,6,false),c)
 }
 function sweep(b,k,c,a,d,r=.005){pipe(b,k,c,[a,d],r)}
 function sheet(b,k,c,rows,side=1,opts={}){
  // Kinematic fitted cloth/plate: [fractional height, left x, right x, gap].
  const n=opts.cols||12,pts=[],idx=[];const sag=opts.fold||0;
  for(let j=0;j<rows.length;j++){
   const [y,l,r,gap=.008]=rows[j];
   for(let i=0;i<=n;i++){
    const t=i/n,x=l+(r-l)*t;
    const z=f.surface(x,y,side)+side*(gap+sag*Math.sin(t*PI*7)*Math.sin(j/(rows.length-1||1)*PI));
    pts.push([x,y,z]);
    if(j&&i){let a=(j-1)*(n+1)+i-1;idx.push(a,a+1,a+n+2,a,a+n+2,a+n+1)}
   }
  }
  grid(b,k,c,pts,idx,opts.wear||.11);
  if(opts.trim){
   const edge=(u)=>rows.map(([y,l,r,gap=.008])=>{const x=l+(r-l)*u;return [x,y,f.surface(x,y,side)+side*(gap+.002)]});
   pipe(b,opts.trimKind||'leather',opts.trim,edge(0),opts.trimWidth||.0035);
   pipe(b,opts.trimKind||'leather',opts.trim,edge(1),opts.trimWidth||.0035);
  }
  return pts;
 }
 function grid(b,k,c,p,indices,wear=.12){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p.flat(),3));g.setIndex(indices);g.computeVertexNormals();add(b,k,g,c,undefined,undefined,null,wear)
 }
 function band(b,k,c,rings,start=0,end=2*PI,opts={}){
  // Contoured open or closed garment of stacked elliptical rings.
  const n=opts.sides||24,pts=[],idx=[],fold=opts.fold||0;
  for(let j=0;j<rings.length;j++){
   const [y,rx,rz,zc=0,xc=0]=rings[j];
   for(let i=0;i<=n;i++){
    const a=start+(end-start)*i/n;
    const u=1+fold*Math.sin(a*10+j*.45)*Math.sin((j+.5)/rings.length*PI*.72);
    pts.push([xc+rx*Math.sin(a)*u,y,zc+rz*Math.cos(a)*u]);
    if(j&&i){let q=(j-1)*(n+1)+i-1;idx.push(q,q+1,q+n+2,q,q+n+2,q+n+1)}
   }
  }
  grid(b,k,c,pts,idx,opts.wear||.12);
  if(opts.edge){
   for(const at of [0,n]){
    pipe(b,opts.edgeKind||'cloth',opts.edge,rings.map((_,j)=>pts[j*(n+1)+at]),opts.edgeR||.005);
   }
   for(const j of [0,rings.length-1])pipe(b,opts.edgeKind||'cloth',opts.edge,pts.slice(j*(n+1),j*(n+1)+n+1),opts.edgeR||.004);
  }
 }
 function profile(b,k,c,outline,z,depth=.009,bevel=.002){
  const s=new THREE.Shape();outline.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,steps:1,curveSegments:2});
  add(b,k,g,c,[0,0,z]);
 }
 function poly3(b,k,c,outline,side=1,gap=.013,depth=.008,bevel=.002){
  // Draped poly following the body, bevel uses gently bowed projected plate.
  profile(b,k,c,outline,0,depth,bevel);
  const key=b+'|'+k,part=parts.get(key).at(-1),p=part.g.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   p.setZ(i,f.surface(x,y,side)+side*(gap+z));
  }
  part.g.computeVertexNormals()
 }
 function box(b,k,c,x,y,z,w,h,d,bevel=.004,q=null){
  const s=new THREE.Shape();
  const U=w/2,V=h/2,B=Math.min(bevel,U*.6,V*.6);
  [[-U+B,-V],[U-B,-V],[U,-V+B],[U,V-B],[U-B,V],[-U+B,V],[-U,V-B],[-U,-V+B]].forEach(([a,t],i)=>i?s.lineTo(a,t):s.moveTo(a,t));s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:B>.00001,bevelSize:B*.6,bevelThickness:B*.6,bevelSegments:1,curveSegments:1,steps:1});g.translate(0,0,-d*.5);
  add(b,k,g,c,[x,y,z],[1,1,1],q)
 }
 function bodyPath(b,k,c,coords,side=1,gap=.013,r=.007){
  pipe(b,k,c,coords.map(([x,y])=>[x,y,f.surface(x,y,side)+side*gap]),r)
 }
 function button(x,y,c,side=1,r=.009,b='chest'){
  const z=f.surface(x,y,side)+side*.023;disc(b,'metal',c,x,y,z,r,.007);
  disc(b,'metal',0x34281a,x,y,z+side*.004,r*.45,.004)
 }
 function buckle(b,x,y,z,w=.043,h=.031,c=0xa98b4c){
  const a=[x-w/2,y-h/2,z],d=[x+w/2,y-h/2,z],e=[x+w/2,y+h/2,z],u=[x-w/2,y+h/2,z];
  pipe(b,'metal',c,[a,d,e,u,a],.0035);sweep(b,'metal',c,[x-w/2,y,z],[x+w/2,y,z],.0023)
 }
 function belt(c=0x493326,trim=0xa58d52,y=.57){
  const e=f.extent(y,.16),w=Math.max(.098,e.w),front=Math.max(.065,e.front),back=Math.min(-.043,e.back),zc=(front+back)*.5,depth=(front-back)*.5+.018;
  band('pelvis','leather',c,[[y-.022,w+.013,depth,zc],[y+.022,w+.013,depth,zc]],0,2*PI,{edge:trim,edgeKind:'leather',edgeR:.002,fold:.00});
  buckle('pelvis',0,y,zc+depth+.009,.05,.033,trim)
 }
 function pouch(b,x,y,z,w=.058,h=.085,d=.045,c=0x59402c){
  box(b,'leather',c,x,y,z,w,h,d,.007);
  box(b,'leather',new THREE.Color(c).multiplyScalar(1.23).getHex(),x,y+h*.32,z+d*.52,w*.99,h*.35,.011,.003);
  box(b,'leather',0x33271d,x,y-h*.09,z+d*.57,w*.19,h*.50,.009,.002);
  disc(b,'metal',0xb3945c,x,y+h*.12,z+d*.64,.006,.008);
  for(const s of [-1,1])pipe(b,'cloth',0x988264,[[x+s*w*.42,y-h*.40,z+d*.59],[x+s*w*.42,y+h*.37,z+d*.59]],.0015);
 }
 function strap(from,to,w=.022,c=0x483329,b='chest',gap=.021){
  const [a,y1]=from,[x2,y2]=to,dx=x2-a,dy=y2-y1,len=Math.hypot(dx,dy),ux=-dy/len*w*.5,uy=dx/len*w*.5;
  const rows=[];for(let i=0;i<=9;i++){let t=i/9,x=a+dx*t,y=y1+dy*t;rows.push([y,x-ux,x+ux,gap])}
  sheet(b,'leather',c,rows,1,{cols:3,trim:0x9b7c55,trimWidth:.0013});return rows
 }
 function coat(lower=.24,c=0x303f48,trim=0x6f2527){
  // Open front and rear with deep folds; wider hem clears both idle legs.
  const w=Math.max(f.hi.w,.125),d=Math.max(.077,(f.hi.front-f.hi.back)*.5),zc=(f.hi.front+f.hi.back)*.5;
  const r=[[.585,w+.021,d+.014,zc],[.53,w+.026,d+.026,zc],[.44,w+.046,d+.042,zc-.006],
  [Math.max(lower+.075,.34),w+.061,d+.056,zc-.006],[lower,w+.075,d+.060,zc-.01]];
  band('pelvis','cloth',c,r,.22,PI-.075,{edge:trim,edgeR:.004,fold:.085,sides:22});
  band('pelvis','cloth',c,r,PI+.075,2*PI-.22,{edge:trim,edgeR:.004,fold:.085,sides:22})
 }
 function badge(b,x,y,z,r=.028,c=0xcda95e){
  // Detailed small heraldic plate, wings set separately around central crest.
  for(const s of [-1,1])for(let i=0;i<5;i++){
   const xx=x+s*r*(.4+i*.13),yy=y+r*(.29-i*.1);
   profile(b,'metal',c,[[xx-s*r*.16,yy+r*.19],[xx+s*r*.18,yy+r*.18],[xx+s*r*.10,yy-r*.22],[xx-s*r*.12,yy-r*.29]],z,.003,.001)
  }
  disc(b,'metal',c,x,y-.003,z+.003,r*.27,.006)
 }
 function neckBand(c,trim,y=.835){
  const n=f.ne,rx=Math.max(.040,n.w+.009),rz=Math.max(.043,(n.front-n.back)*.5+.01),zc=(n.front+n.back)*.5;
  band('chest','cloth',c,[[y-.045,rx*1.35,rz*1.32,zc],[y-.015,rx*1.14,rz*1.12,zc],[y+.018,rx,rz,zc]],.25,2*PI-.25,{edge:trim,edgeR:.0035,fold:.04,sides:20})
 }
 function cap(c,trim=0x8e3231,badgeColor=0xcba65c){
  const H=f.head,rx=H.w+.015,rz=Math.max(.043,(H.front-H.z))+.015;
  // Tailored officer's peaked cap: brim, band and sloped crown.
  const y=H.top-.034;
  band('chest','cloth',c,[[y-.012,rx*.93,rz*.94,H.z,H.x],[y+.010,rx*1.12,rz*1.13,H.z,H.x],[y+.039,rx*.83,rz*.90,H.z-.005,H.x],[y+.044,.003,.003,H.z-.005,H.x]],0,2*PI,{edge:trim,edgeR:.0025,sides:30,fold:.018});
  band('chest','leather',trim,[[y-.018,rx*.96,rz*.94,H.z,H.x],[y-.004,rx*.98,rz*.99,H.z,H.x]],0,2*PI,{sides:26});
  sphere('chest','leather',0x211c1a,H.x,y-.018,H.front+.012,rx*.98,.007,rz*.66);
  badge('chest',H.x,y+.006,H.front+.019,.025,badgeColor)
 }
 function hood(c,trim=0x877054){
  const H=f.head,rx=H.w+.020,rz=Math.max(.048,H.front-H.z)+.020,y=H.y;
  // Flowing folded cloth around open face, wider shoulders and confined crown.
  const r=[[y-H.h-.055,rx*1.48,rz*1.42,H.z-.015,H.x],[y-H.h*.52,rx*1.09,rz*1.10,H.z-.005,H.x],[y+H.h*.10,rx*1.10,rz*1.05,H.z-.004,H.x],[y+H.h*.73,rx*.96,rz*.91,H.z-.006,H.x],[y+H.h+.015,rx*.44,rz*.42,H.z-.013,H.x],[y+H.h+.029,.005,.006,H.z-.016,H.x]];
  band('chest','cloth',c,r,.62,2*PI-.62,{edge:trim,edgeR:.004,fold:.055,sides:34})
  // Attached cowl and folded mantle on top of shoulders.
  const e=f.sh,zc=(e.front+e.back)*.5;
  band('chest','cloth',c,[[.745,e.w+.021,.095,zc],[.790,e.w*.85+.015,.090,zc],[.83,f.ne.w+.012,.063,zc]],.32,2*PI-.32,{edge:trim,edgeR:.0035,fold:.08,sides:24})
 }
 function goggles(c=0x514637,lens=0x447771,above=0){
  const H=f.head,y=H.ey+above,r=Math.min(.021,H.w*.37),xoff=H.w*.52,z=Math.max(H.ez,H.front-.012)+.011;
  // Leather head strap wraps measured head width/depth.
  band('chest','leather',0x34271d,[[y-.013,H.w+.009,(H.front-H.z)+.010,H.z,H.x],[y+.013,H.w+.010,(H.front-H.z)+.012,H.z,H.x]],0,2*PI,{sides:26});
  for(const s of [-1,1]){
   const x=H.x+s*xoff;sphere('chest','leather',c,x,y,z-.001,r*1.23,r*1.18,.014);
   disc('chest','metal',0xb29b66,x,y,z+.014,r*.92,.012);
   disc('chest','lens',lens,x,y,z+.022,r*.72,.006);
   torus('chest','metal',0x655844,x,y,z+.022,r*.77,.8);
   for(const addY of [-.012,.012])disc('chest','metal',0xaa925a,x+s*r*.9,y+addY,z+.010,.0024,.004)
  }
  pipe('chest','metal',0x8c7850,[[H.x-xoff*.46,y+.003,z+.012],[H.x,y+.009,z+.012],[H.x+xoff*.46,y+.003,z+.012]],.0033)
 }
 function helmet(c,trim=0x718078){
  const H=f.head,rx=H.w+.016,rz=Math.max(.045,H.front-H.z)+.016,y=H.y;
  band('chest','metal',c,[[y+.007,rx,rz,H.z,H.x],[y+H.h*.56,rx*1.04,rz*1.02,H.z,H.x],[y+H.h*.96,rx*.74,rz*.75,H.z-.007,H.x],[y+H.h+.021,.009,.009,H.z-.008,H.x]],0,2*PI,{edge:trim,edgeKind:'metal',edgeR:.003,sides:28,fold:0});
  let z=H.front+.015;
  profile('chest','metal',trim,[[H.x-rx*.88,y+.013],[H.x-rx*.61,y+.036],[H.x+rx*.61,y+.036],[H.x+rx*.88,y+.013],[H.x+rx*.65,y],[H.x-rx*.65,y]],z,.011,.003);
  for(const s of [-1,1]){
   box('chest','metal',c,H.x+s*rx*.91,y-.016,H.z+.012,.023,.066,.059,.006);
   disc('chest','metal',trim,H.x+s*(rx+.008),y-.005,H.z+.01,.015,.006,'x')
  }
  badge('chest',H.x,y+H.h*.56,H.front+.015,.020,trim)
 }
 function pauldron(s,c,edge=0x7d8170,rank=false){
  const b='upper'+s,w=Math.max(.105,Math.min(.147,f.sh.w)),x=s*(w+.010),y=.795,front=f.surface(s*w,.785,1),back=f.surface(s*w,.785,-1),zc=(front+back)*.5,d=Math.max(.058,(front-back)*.66);
  if(rank){
   const ringOut=[[y-.005,.054,d*.95,zc,x],[y+.014,.049,d*.90,zc,x],[y+.027,.027,d*.69,zc,x],[y+.031,.002,.003,zc,x]];
   band(b,'metal',c,ringOut,0,2*PI,{edge,edgeKind:'metal',edgeR:.003,sides:18});
   for(let i=0;i<7;i++){const a=PI*.17+i*PI*.11,xx=x+Math.sin(a)*.045*s,zz=zc+Math.cos(a)*d*.92;pipe(b,'metal',edge,[[xx,y+.003,zz],[xx,y-.027,zz]],.0022)}
  }else{
   // cast layered shoulder armor, domed plates over limb rather than box armor.
   for(let i=0;i<3;i++){
    const dx=x+s*i*.017,dy=y-i*.026;
    band(b,'metal',c,[[dy-.022,.062-i*.006,d+(.006-i*.003),zc,dx],[dy+.010,.061-i*.005,d+.006,zc,dx],[dy+.036,.038-i*.002,d*.72,zc,dx],[dy+.043,.002,.005,zc,dx]],0,2*PI,{edge,edgeKind:'metal',edgeR:.003,sides:22});
   }
   badge(b,x,y+.002,zc+d+.013,.024,edge)
  }
 }
 function legGuard(s,c,edge){
  const x=s*.074,y=.285,z=f.surface(x,y)+.016,b='shin'+s;
  profile(b,'metal',c,[[x-.041,y+.027],[x-.027,y+.061],[x+.027,y+.061],[x+.041,y+.027],[x+.028,y-.052],[x-.028,y-.052]],z,.016,.004);
  profile(b,'metal',edge,[[x-.030,y+.022],[x-.021,y+.044],[x+.021,y+.044],[x+.030,y+.022],[x+.018,y+.006],[x-.018,y+.006]],z+.016,.005,.003)
 }
 function finish(){
  const made=[],group=model.character;group.updateWorldMatrix(true,true);
  for(const [key,list] of parts){
   const [boneName,kind]=key.split('|'),p=[],n=[],c=[],idx=[],matrix=new THREE.Matrix4(),normalMatrix=new THREE.Matrix3(),v=new THREE.Vector3(),nv=new THREE.Vector3();
   let offset=0;
   for(const it of list){
    const g=it.g,pos=g.attributes.position,norm=g.attributes.normal,C=color(it.c);
    matrix.compose(vec(it.p),it.q,vec(it.scale));normalMatrix.getNormalMatrix(matrix);
    for(let i=0;i<pos.count;i++){
     v.fromBufferAttribute(pos,i).applyMatrix4(matrix);nv.fromBufferAttribute(norm,i).applyNormalMatrix(normalMatrix);
     // Subtle deterministic wear with fine/scaled mottling.
     const gr=(Math.sin(v.x*131+v.y*83+v.z*167)+Math.cos(v.x*67-v.y*109+v.z*91))*.5;
     const shade=1+gr*it.wear*.70;
     p.push(v.x*f.h,v.y*f.h+FLOOR,v.z*f.h);n.push(nv.x,nv.y,nv.z);
     c.push(Math.max(0,C.r*shade),Math.max(0,C.g*shade),Math.max(0,C.b*shade));
    }
    if(g.index){for(let i=0;i<g.index.count;i++)idx.push(offset+g.index.getX(i));}else for(let i=0;i<pos.count;i++)idx.push(offset+i);
    offset+=pos.count;
    if(g!==SP&&g!==CY&&g!==TR)g.dispose();
   }
   const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geom.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));geom.setAttribute('color',new THREE.Float32BufferAttribute(c,3));geom.setIndex(idx);geom.computeBoundingSphere();
   const mesh=new THREE.Mesh(geom,MATS[kind]);mesh.name='Atelier wardrobe kit: '+key;group.add(mesh);
   const bone=group.getObjectByName(boneName);if(bone?.isBone){mesh.updateWorldMatrix(true,false);bone.attach(mesh)}
   made.push(mesh)
  }
  return {meshes:made,dispose(){for(const m of made){m.removeFromParent();m.geometry.dispose()}made.length=0}}
 }
 return {f,add,sphere,disc,torus,pipe,sweep,sheet,band,profile,poly3,box,bodyPath,button,buckle,belt,pouch,strap,coat,badge,neckBand,cap,hood,goggles,helmet,pauldron,legGuard,finish}
}
function prefect(K){
 const {f,coat,neckBand,cap,pauldron,poly3,bodyPath,button,disc,profile,sheet,strap,belt,badge,pipe}=K;
 const navy=0x263345,red=0x84302e,gold=0xd6ac61,edge=0x4a5260;
 coat(.265,navy,red);neckBand(red,gold);belt(0x282123,gold,.565);cap(navy,red,gold);
 for(const s of [-1,1]){
  pauldron(s,0xb38a45,gold,true);
  // Cut-and-sewn double-breasted lapels, burgundy facing and brass piping.
  poly3('chest','cloth',navy,[[s*.026,.592],[s*(f.wa.w-.01),.61],[s*f.ch.w,.735],[s*f.sh.w*.78,.794],[s*.036,.813],[s*.018,.729]],1,.013,.008,.003);
  poly3('chest','cloth',red,[[s*.028,.805],[s*.089,.773],[s*.060,.705],[s*.026,.737]],1,.028,.006,.0028);
  bodyPath('chest','cloth',gold,[[s*.03,.803],[s*.089,.772],[s*.06,.707]],1,.044,.0024);
  for(let i=0;i<4;i++)button(s*.049,.635+i*.036,gold,1,.0075);
 }
 // Medal bar: coloured ribbons, three individually modeled orders.
 const z=f.surface(.077,.745)+.033;
 for(let i=0;i<3;i++){
  const x=.063+i*.019,y=.752,c=[red,0x446a81,0xd1bb93][i];
  profile('chest','cloth',c,[[x-.008,y+.015],[x+.007,y+.015],[x+.007,y-.009],[x,y-.016],[x-.008,y-.009]],z,.004,.001);
  disc('chest','metal',gold,x,y-.019,z+.006,.009,.007)
 }
 badge('chest',-.069,.751,f.surface(-.069,.751)+.034,.029,gold);
 for(let i=0;i<3;i++)pipe('upper1','metal',gold,[[f.sh.w+.024,.795-i*.004,.02],[f.sh.w-.035,.766-i*.003,f.surface(.105,.766)+.040],[.061,.748-i*.013,f.surface(.061,.748)+.026]],.0024)
}
function merchant(K){
 const {f,neckBand,band,coat,belt,pouch,strap,bodyPath,sheet,box,buckle,pipe,button}=K;
 const ochre=0x765844,teal=0x426b65,leather=0x524033,trim=0xa48e71;
 coat(.36,0x635345,trim);belt(leather,0xc0a164,.553);neckBand(teal,0x90a293,.83);
 const n=f.ne,zc=(n.front+n.back)*.5;
 // Three wrap layers, sewn pleated scarf, loose end crossing chest.
 for(let i=0;i<3;i++)band('chest','cloth',i%2?0x527a73:teal,[[.786+i*.021,n.w*1.54+.014,.075,zc],[.812+i*.013,n.w*1.42+.009,.068,zc]],0,2*PI,{edge:0x8b9b80,edgeR:.002,fold:.10,sides:23});
 sheet('chest','cloth',teal,[[.785,-.014,.055,.024],[.753,.015,.079,.036],[.712,.035,.092,.032],[.664,.025,.073,.028]],1,{trim:0x98a996,trimWidth:.003,fold:.004});
 for(let j=0;j<4;j++)bodyPath('chest','cloth',0xb4b5a0,[[.031+j*.010,.685],[.029+j*.010,.665]],1,.032,.0017);
 strap([-.109,.783],[.10,.59],.026,leather,'chest',.039);
 buckle('chest',-.041,.722,f.surface(-.041,.722)+.054,.031,.034,0xb99563);
 for(const s of [-1,1]){
  const x=s*Math.max(f.hi.w,.12)*.85,z=f.surface(x,.514)+.038;
  pouch('pelvis',x,.50,z,.066,.09,.056,s===1?0x67452e:0x504438);
 }
 pouch('pelvis',f.hi.w*.86,.438,-.04,.10,.15,.082,ochre);
 for(let i=0;i<3;i++)button(-.04,.65+i*.036,0xc3aa73,1,.006);
}
function guard(K){
 const {f,poly3,sheet,bodyPath,belt,badge,pouch,pauldron,helmet,button,legGuard,band,box}=K;
 const iron=0x3c545b,edge=0x87938b,light=0xb3ba9d;
 belt(0x282e2b,edge,.548);helmet(iron,edge);
 for(const s of [-1,1]){
  pauldron(s,iron,edge,false);legGuard(s,iron,edge);
  const x=s*f.hi.w*.72;pouch('pelvis',x,.515,f.surface(x,.515)+.033,.061,.079,.035,0x414f42);
 }
 // Individual fitted breast plates with raised seams and layered abdomen armor.
 const w=f.ch.w*.91;
 poly3('chest','metal',iron,[[-w,.76],[-w*.65,.785],[w*.65,.785],[w,.76],[w*.95,.685],[w*.61,.645],[-w*.61,.645],[-w*.95,.685]],1,.033,.014,.004);
 poly3('chest','metal',edge,[[-w*.78,.764],[0,.777],[w*.78,.764],[w*.67,.742],[0,.753],[-w*.67,.742]],1,.051,.003,.002);
 for(let i=0;i<4;i++){
  let y=.642-i*.024,ww=f.wa.w*(1-i*.035);
  poly3('chest','metal',i%2?0x4a6263:iron,[[-ww,y+.019],[-ww*.88,y+.025],[ww*.88,y+.025],[ww,y+.019],[ww*.78,y-.010],[0,y-.017],[-ww*.78,y-.010]],1,.023,.011,.003);
  bodyPath('chest','metal',edge,[[-ww*.75,y+.015],[0,y+.016],[ww*.75,y+.015]],1,.035,.0018)
 }
 badge('chest',0,.722,f.surface(0,.722)+.057,.040,light);
 for(const s of [-1,1])for(const y of [.752,.694,.620])button(s*w*.82,y,light,1,.0045);
 // Back armor plate and detachable utility harness.
 sheet('chest','metal',iron,[[.606,-f.wa.w*.8,f.wa.w*.8,.02],[.68,-w,w,.02],[.752,-w*.82,w*.82,.027],[.784,-w*.62,w*.62,.018]],-1,{trim:edge,trimKind:'metal',trimWidth:.0035,cols:10});
}
function enginseer(K){
 const {f,hood,coat,belt,poly3,sweep,pipe,torus,disc,sphere,box,badge,pouch,band,sheet,strap,bodyPath}=K;
 const red=0x732723,deep=0x4e1b1a,gold=0xb5a070,dark=0x303637,brass=0xb19154;
 coat(.095,red,gold);hood(red,gold);belt(0x352826,brass,.58);
 // Outer, split chest tabard with heavy folds and cog reliquary.
 sheet('chest','cloth',deep,[[.805,-.068,.068,.028],[.745,-.093,.093,.028],[.66,-.074,.074,.025],[.595,-.062,.062,.025]],1,{trim:gold,trimWidth:.0038,fold:.006});
 sheet('pelvis','cloth',deep,[[.578,-.064,.064,.034],[.46,-.080,.08,.066],[.31,-.097,.097,.083],[.16,-.117,.117,.090]],1,{trim:gold,trimWidth:.0038,fold:.012});
 badge('chest',0,.705,f.surface(0,.705)+.052,.035,brass);
 // Measured head respirator; metal scalloped contour with central grille
 // and twin filters, cables tied into backpack.
 const H=f.head,mouthY=H.ey-H.h*.64,z=H.front+.019,w=H.w*.94;
 sphere('chest','metal',dark,H.x,mouthY,z,w,.040,.026);
 const points=[[H.x-.031,mouthY+.014],[H.x+.031,mouthY+.014],[H.x+.026,mouthY-.016],[H.x,mouthY-.024],[H.x-.026,mouthY-.016]];
 K.profile('chest','metal',0x686b66,points,z+.023,.009,.003);
 for(let i=0;i<4;i++)box('chest','metal',0x1d2425,H.x-.017+i*.011,mouthY-.002,z+.035,.005,.019,.004,.001)
 for(const s of [-1,1]){
  const xx=H.x+s*w*.88;
  disc('chest','metal',brass,xx,mouthY+.001,z+.008,.017,.024);
  torus('chest','metal',dark,xx,mouthY+.001,z+.025,.015);
  disc('chest','metal',0x949087,xx,mouthY+.001,z+.032,.010,.004);
  pipe('chest','leather',0x181e1f,[[xx,mouthY-.01,z],[H.x+s*(H.w+.024),mouthY-.035,z-.04],[s*.095,.80,-.055],[s*.108,.735,-.131]],.008)
 }
 // Machine backpack, separate pressurized cylinders with caps, vents,
 // dial and bundled flexible conduit, all behind actual body.
 const b=f.extent(.72),back=Math.min(-.072,b.back)-.042;
 box('chest','metal',dark,0,.714,back,.162,.178,.085,.014);
 box('chest','metal',0x58615e,0,.721,back-.050,.124,.141,.029,.008);
 for(const s of [-1,1]){
  const x=s*.083;
  sphere('chest','metal',dark,x,.714,back,.035,.079,.034);
  for(const y of [.66,.77])disc('chest','metal',brass,x,y,back,.037,.021,'y');
  sphere('chest','metal',0x69716a,x,.788,back,.024,.021,.024);
  pipe('chest','metal',brass,[[x,.775,back],[x+s*.018,.820,back-.007],[x+s*.037,.812,back+.052],[x+s*.012,.754,back+.084]],.006);
 }
 for(let i=0;i<5;i++)box('chest','metal',0x232925,0,.668+i*.025,back-.068,.087,.009,.012,.002);
 for(const s of [-1,1]){
  strap([s*.085,.786],[s*.055,.635],.017,0x48352a,'chest',.038);
  pouch('pelvis',s*f.hi.w*.85,.534,f.surface(s*f.hi.w*.85,.534)+.039,.053,.085,.042,0x4f3c2b)
 }
}
function worker(K){
 const {f,sheet,strap,belt,pouch,buckle,bodyPath,box,goggles,poly3,disc,legGuard}=K;
 const canvas=0x74674b,leather=0x6b4730,edge=0xb29769,dark=0x353c3b;
 goggles(0x6f5741,0x678276,.036);belt(0x51402c,0xa18b57,.55);
 // Sculpted dark leather work apron, broad lower panel, raised seams and front pockets.
 const w=Math.max(.10,f.ch.w*.86);
 sheet('chest','leather',leather,[[.765,-w*.56,w*.56,.021],[.724,-w*.80,w*.80,.022],[.675,-w,w,.024],[.61,-f.wa.w*.86,f.wa.w*.86,.026],[.555,-f.hi.w*.86,f.hi.w*.86,.028]],1,{trim:edge,trimWidth:.0027,fold:.0035});
 sheet('pelvis','leather',leather,[[.555,-f.hi.w*.86,f.hi.w*.86,.034],[.485,-f.hi.w*.99,f.hi.w*.99,.044],[.405,-f.hi.w,f.hi.w,.058],[.34,-f.hi.w*1.05,f.hi.w*1.05,.072]],1,{trim:edge,trimWidth:.0034,fold:.009});
 for(const s of [-1,1]){
  strap([s*.073,.782],[s*.048,.705],.023,canvas,'chest',.036);
  let z=f.surface(s*.052,.719)+.052;buckle('chest',s*.052,.719,z,.024,.028,0xb5ab87);
  pouch('pelvis',s*f.hi.w*.92,.505,f.surface(s*f.hi.w*.92,.505)+.043,.061,.088,.048,dark)
 }
 // Sewn tool pockets with contrasting welt/rivets rather than flat texture badges.
 for(const x of [-.045,.045]){
  const z=f.surface(x,.641)+.037;
  box('chest','leather',0x7b583b,x,.641,z,.071,.074,.013,.004);
  box('chest','leather',edge,x,.673,z+.011,.066,.010,.005,.002);
  for(const s of [-1,1])disc('chest','metal',0xab9f7e,x+s*.026,.668,z+.012,.004,.004)
 }
 for(const s of [-1,1])legGuard(s,0x434b47,0x84806b);
 bodyPath('chest','cloth',edge,[[-.045,.747],[0,.735],[.045,.747]],1,.039,.0018);
}
const styles={prefect,merchant,guard,enginseer,worker};
export function equipNPCCostume(model,style,_rig){
 if(!model?.character||!model.height||!styles[style])return {meshes:[],dispose(){}};
 const K=kitBuilder(model);styles[style](K);return K.finish()
}
