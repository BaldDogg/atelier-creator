import * as THREE from 'three';
import {COSTUME_MATERIALS as MATS,costumeMaterial} from './npc-materials.js';

/**
 * Five original tailored modular costume kits for the *actual* Atelier adult
 * body. This module never creates a replacement body. Panels sample the
 * visible body and fitted wardrobe in rest pose; modeled hard pieces use
 * measured anatomical proportions. Meshes are baked by material and rig bone.
 * Units in authoring space are fractions of the character's stature.
 */
const FLOOR=.065,PI=Math.PI;
const color=(s)=>new THREE.Color(s);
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
 const surfCache=new Map();
 function rawSurface(x,y,side){
  const pp=around(y).filter(p=>Math.abs(p[0]-x)<.032);
  if(pp.length){
   // A conservative, continuous upper envelope of nearby body/garment
   // vertices. Distance penalties soften hard jumps between sparse rows.
   let hit=-Infinity;
   for(const p of pp)hit=Math.max(hit,p[2]*side-Math.abs(p[0]-x)*.48-Math.abs(p[1]-y)*.38);
   return side*hit;
  }
  const e=extent(y);const q=Math.sqrt(Math.max(.10,1-(x/Math.max(e.w,.065))**2));
  return side>0?e.front*q:e.back*q;
 }
 function surface(x,y,side=1){
  const key=[Math.round(x*700),Math.round(y*700),side].join('/');
  if(!surfCache.has(key)){
   const v=rawSurface(x,y,side),avg=(rawSurface(x-.006,y,side)+rawSurface(x+.006,y,side)+rawSurface(x,y-.006,side)+rawSurface(x,y+.006,side))/4;
   surfCache.set(key,v*.65+avg*.35+side*.0025);
  }
  return surfCache.get(key);
 }
 const hi=extent(.54,.155),wa=extent(.62,.15),ch=extent(.73,.15),sh=extent(.80,.18),ne=extent(.84,.08);
 const width=(a,l,u)=>Math.max(l,Math.min(u,a));
 // Bound widths to sensible anatomical fitting ranges; exact shape follows surface samples.
 hi.w=width(hi.w,.087,.158);wa.w=width(wa.w,.067,.148);ch.w=width(ch.w,.082,.165);sh.w=width(sh.w,.10,.183);ne.w=width(ne.w,.034,.074);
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
    const x=xc+rx*Math.sin(a)*u,cs=Math.cos(a);let z=zc+rz*cs*u;
    if(opts.fit&&Math.abs(cs)>.36){
      const side=cs>0?1:-1,target=f.surface(x,y,side)+side*(opts.clearance||.012)*Math.abs(cs);
      z=side>0?Math.max(z,target):Math.min(z,target);
    }
    pts.push([x,y,z]);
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
 function jacket(c,trim,kind='cloth',open=.16){
  // Continuous individually fitted torso shell, asymmetrical saddle seams,
  // sculpted shoulder slope and a real waist hem. The editor garment stays
  // under the opening; no naked skin or cube underneath.
  const ys=[.555,.58,.608,.635,.665,.695,.725,.754,.78,.802,.821,.836];
  const r=ys.map((y,i)=>{
   const cap=y>.818?.087:y>.777?.186:y<.63?.153:.164;
   const e=f.extent(y,cap);
   const maxw=y>.820?Math.max(f.ne.w*1.35,.055):y>.785?Math.max(f.sh.w,.12):y<.615?Math.max(f.hi.w,f.wa.w):Math.max(f.ch.w,.126);
   const w=Math.min(Math.max(e.w+.016,y>.82?.050:.090),maxw+.017),
         front=Math.max(.046,e.front),back=Math.min(-.036,e.back),zc=(front+back)*.5;
   return [y,w,(front-back)*.5+.013,zc]
  });
  // An open front line reveals the tailored base underlayer; both sides and
  // back are continuously wrapped, not front-only floating polygon patches.
  band('chest',kind,c,r,open,2*PI-open,{edge:trim,edgeKind:kind,edgeR:.0028,fold:.028,sides:42,fit:true,clearance:.017});
  for(const s of [-1,1]){
   const seam=r.slice(1,-2).map(([y,w,d,z])=>[s*w*.84,y,z+d*.52]);
   pipe('chest',kind,trim,seam,.0018);
  }
 }
 function sleeveCuff(s,c,edge,rolled=false){
  // Fit a closed cuff across real arm cross-sections along its sloping
  // rest-pose axis, instead of assuming the arm points straight down.
  const maxX=f.points.reduce((m,p)=>p[1]>.46?Math.max(m,Math.abs(p[0])):m,0),x=(rolled?.69:.845)*maxX;
  const near=f.points.filter(p=>Math.sign(p[0])===s&&Math.abs(Math.abs(p[0])-x)<.018&&p[1]>.49&&p[1]<.81);
  if(near.length<4)return;
  const ys=near.map(p=>p[1]),zs=near.map(p=>p[2]),y=median(ys),z=median(zs),ry=Math.min(rolled?.035:.028,Math.max(.015,(Math.max(...ys)-Math.min(...ys))*.37)),rz=Math.min(rolled?.035:.030,Math.max(.014,(Math.max(...zs)-Math.min(...zs))*.48));
  const a=[s*(x-.018),y+.012,z],b=[s*(x+.006),y-.006,z],dir=vec(b).sub(vec(a)).normalize();
  const axis=new THREE.Vector3(-dir.y,dir.x,0).normalize(),depth=new THREE.Vector3(0,0,1);
  const pts=[],idx=[],n=24;for(let j=0;j<3;j++){
   const C=vec(a).lerp(vec(b),j*.5),q=j===1?1.06:1;
   for(let i=0;i<=n;i++){const t=2*PI*i/n,p=C.clone().addScaledVector(axis,Math.sin(t)*(ry+.0038)*q).addScaledVector(depth,Math.cos(t)*(rz+.0038)*q);pts.push(p.toArray());
    if(j&&i){let k=(j-1)*(n+1)+i-1;idx.push(k,k+1,k+n+2,k,k+n+2,k+n+1)}
   }
  }
  const bone='forearm'+s;grid(bone,'cloth',c,pts,idx,.15);
  for(const j of [0,2])pipe(bone,'cloth',edge,pts.slice(j*(n+1),j*(n+1)+n+1),.0025);
  const zz=z+rz+.010;disc(bone,'metal',0xbd974e,s*x,y,zz,.005,.006)
 }
 function coat(lower=.24,c=0x303f48,trim=0x6f2527){
  // Open front and rear with deep folds; wider hem clears both idle legs.
  const w=Math.max(f.hi.w,.125),d=Math.max(.077,(f.hi.front-f.hi.back)*.5),zc=(f.hi.front+f.hi.back)*.5;
  const height=.585-lower;
  const r=Array.from({length:10},(_,i)=>{const t=i/9;return [.585-height*t,w+.020+.058*Math.pow(t,.83),d+.016+.048*Math.pow(t,.91),zc-.011*t]});

  band('pelvis','cloth',c,r,.19,PI-.062,{edge:trim,edgeR:.0035,fold:.075,sides:28});
  band('pelvis','cloth',c,r,PI+.062,2*PI-.19,{edge:trim,edgeR:.0035,fold:.075,sides:28});
  // Satin facing strip and stitched central seam on each greatcoat panel.
  for(const s of [-1,1]){
   const sub=r.map(([y,w,d,z])=>[y,w+.0015,d+.0025,z]);
   band('pelvis','cloth',trim,sub,s>0?.19:2*PI-.30,s>0?.30:2*PI-.19,{sides:4,fold:.075});
   for(const a of [s*.69,s*1.55])pipe('pelvis','cloth',new THREE.Color(c).multiplyScalar(1.45).getHex(),r.map(([y,w,d,z])=>[w*Math.sin(a),y,z+d*Math.cos(a)+Math.cos(a)*.003]),.0015);
  }
 }
 function badge(b,x,y,z,r=.028,c=0xcda95e){
  // Cast double-headed heraldry: spread segmented wings, opposed hooked
  // beaks, central breast shield and tail. Scale is a true physical badge.
  const cast=(P,dz,depth,metal,bevel=.020)=>profile(b,'metal',metal,P.map(([a,t])=>[x+a*r,y+t*r]),z+dz*r,depth*r,bevel*r);
  for(const s of [-1,1]){
   const M=P=>P.map(([a,t])=>[s*a,t]);
   cast(M([[.12,.25],[.93,.36],[1.40,.33],[1.40,.21],[1.16,.02],[.93,-.20],[.59,-.34],[.24,-.26]]),0,.085,0x443721,.022);
   for(let i=0;i<6;i++){
    const a=1.38-i*.187,top=.29-i*.012,bot=.10-i*.071;
    cast(M([[a-.19,top],[a,top],[a-.024,bot],[a-.12,bot-.11],[a-.22,bot-.075]]),.083,.065,c,.013);
   }
   cast(M([[.17,.25],[.35,.42],[.61,.39],[1.39,.33],[1.29,.22],[.72,.18],[.32,.08]]),.13,.052,c,.018);
   cast(M([[.05,.08],[.10,.40],[.19,.58],[.37,.60],[.52,.53],[.58,.42],[.51,.36],[.47,.45],[.33,.43],[.25,.25],[.30,.09]]),.09,.095,c,.016);
   cast(M([[.24,.49],[.42,.51],[.48,.46],[.34,.45]]),.18,.03,0x584324,.010);
  }
  cast([[-.20,.14],[0,.24],[.20,.14],[.22,-.12],[0,-.37],[-.22,-.12]],.14,.11,0x5c4829,.020);
  cast([[-.13,.08],[.13,.08],[.14,-.12],[0,-.26],[-.14,-.12]],.24,.06,c,.013);
  for(let i=-1;i<=1;i++)cast([[i*.08-.055,-.28],[i*.08+.055,-.28],[i*.14+.055,-.48],[i*.14,-.57],[i*.14-.055,-.48]],.07,.08,c,.012)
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
  // Leave the actual human eyes and expression visible below the brow;
  // helmet sides wrap the ears and the padded lower jaw guards.
  const brow=Math.max(H.ey+.024,y+.025),top=H.top+.021;
  band('chest','metal',c,[[brow,rx,rz,H.z,H.x],[brow+(top-brow)*.42,rx*1.04,rz*1.02,H.z,H.x],[brow+(top-brow)*.76,rx*.74,rz*.75,H.z-.007,H.x],[top,.009,.009,H.z-.008,H.x]],0,2*PI,{edge:trim,edgeKind:'metal',edgeR:.003,sides:30,fold:0});
  let z=H.front+.015;
  profile('chest','metal',trim,[[H.x-rx*.88,brow+.002],[H.x-rx*.61,brow+.025],[H.x+rx*.61,brow+.025],[H.x+rx*.88,brow+.002],[H.x+rx*.65,brow-.010],[H.x-rx*.65,brow-.010]],z,.011,.003);
  for(const s of [-1,1]){
   box('chest','metal',c,H.x+s*rx*.91,y-.016,H.z+.012,.023,.066,.059,.006);
   disc('chest','metal',trim,H.x+s*(rx+.008),y-.005,H.z+.01,.015,.006,'x')
  }
  badge('chest',H.x,brow+(top-brow)*.46,H.front+.015,.020,trim)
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
 function armArmor(s,c,edge){
  // Sculpted articulated forearm shell follows measured sleeve profile.
  const maxX=f.points.reduce((m,p)=>p[1]>.46?Math.max(m,Math.abs(p[0])):m,0);
  const xA=maxX*.63,xB=maxX*.835,n=22,rings=[],pts=[],idx=[];
  for(let i=0;i<5;i++){
   const x=xA+(xB-xA)*i/4,P=f.points.filter(p=>Math.sign(p[0])===s&&Math.abs(Math.abs(p[0])-x)<.019&&p[1]>.49&&p[1]<.81);
   if(P.length<4)return;
   const ys=P.map(p=>p[1]),zs=P.map(p=>p[2]),y=median(ys),z=median(zs);
   const ry=Math.min(.042,Math.max(.022,(Math.max(...ys)-Math.min(...ys))*.36)),rz=Math.min(.043,Math.max(.019,(Math.max(...zs)-Math.min(...zs))*.48));
   rings.push([s*x,y,z,ry+.007,rz+.007])
  }
  const b='forearm'+s;
  for(let j=0;j<rings.length;j++){
   const [x,y,z,ry,rz]=rings[j],q=j===0||j===4?.94:1.04;
   const prev=rings[Math.max(0,j-1)],next=rings[Math.min(rings.length-1,j+1)],d=vec(next.slice(0,3)).sub(vec(prev.slice(0,3))).normalize();
   const axis=new THREE.Vector3(-d.y,d.x,0).normalize(),depth=new THREE.Vector3(0,0,1);
   for(let i=0;i<=n;i++){
    const t=-2.04+4.08*i/n,P=vec([x,y,z]).addScaledVector(axis,Math.sin(t)*ry*q).addScaledVector(depth,Math.cos(t)*rz*q);
    pts.push(P.toArray());if(j&&i){let k=(j-1)*(n+1)+i-1;idx.push(k,k+1,k+n+2,k,k+n+2,k+n+1)}
   }
  }
  grid(b,'metal',c,pts,idx,.18);
  for(const j of [0,2,4])pipe(b,'metal',edge,pts.slice(j*(n+1),j*(n+1)+n+1),.0025);
  for(const i of [0,n])pipe(b,'metal',edge,rings.map((_,j)=>pts[j*(n+1)+i]),.0028);
  const mid=rings[2];badge(b,mid[0],mid[1],mid[2]+mid[4]+.007,.016,edge)
 }
 function legGuard(s,c,edge,full=false){
  const x=s*.074,y=.285,z=f.surface(x,y)+.016,b='shin'+s;
  // Rounded layered kneecap casting with beveled rim and raised dome, not a flat hexagon.
  const outline=[[x-.041,y+.024],[x-.034,y+.048],[x-.018,y+.057],[x+.018,y+.057],[x+.034,y+.048],[x+.041,y+.024],[x+.037,y-.020],[x+.024,y-.046],[x,y-.054],[x-.024,y-.046],[x-.037,y-.020]];
  profile(b,'metal',edge,outline,z,.007,.004);
  sphere(b,'metal',c,x,y+.002,z+.011,.036,.047,.021);
  const ridge=[[x-.026,y+.023],[x-.017,y+.036],[x+.017,y+.036],[x+.026,y+.023],[x+.019,y+.010],[x-.019,y+.010]];
  profile(b,'metal',edge,ridge,z+.029,.004,.002);
  for(const a of [-1,1])for(const yy of [-.023,.024])disc(b,'metal',0x9b947e,x+a*.029,y+yy,z+.022,.0037,.005);
  if(full){
   // Matching cast shin armor with contoured side edges and layered lames.
   for(let i=0;i<3;i++){
    const yy=.225-i*.045,zz=f.surface(x,yy)+.014,w=.033-i*.003;
    const P=[[x-w,yy+.018],[x-w*.72,yy+.025],[x+w*.72,yy+.025],[x+w,yy+.018],[x+w*.85,yy-.021],[x,yy-.032],[x-w*.85,yy-.021]];
    profile(b,'metal',c,P,zz,.009,.003);
    profile(b,'metal',edge,[[x-w*.72,yy+.014],[x+w*.72,yy+.014],[x+w*.52,yy+.006],[x-w*.52,yy+.006]],zz+.010,.004,.0015)
   }
  }
 }
 function finish(){
  const made=[],group=model.character;group.updateWorldMatrix(true,true);
  for(const [key,list] of parts){
   const [boneName,kind]=key.split('|'),p=[],n=[],c=[],uv=[],idx=[],matrix=new THREE.Matrix4(),normalMatrix=new THREE.Matrix3(),v=new THREE.Vector3(),nv=new THREE.Vector3();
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
     // Body-space UV with consistent metric scale for weave and leather grain.
     const faceZ=Math.abs(nv.z)>=Math.abs(nv.x);uv.push((faceZ?v.x:v.z)*9,v.y*9);
     c.push(Math.max(0,C.r*shade),Math.max(0,C.g*shade),Math.max(0,C.b*shade));
    }
    if(g.index){for(let i=0;i<g.index.count;i++)idx.push(offset+g.index.getX(i));}else for(let i=0;i<pos.count;i++)idx.push(offset+i);
    offset+=pos.count;
    if(g!==SP&&g!==CY&&g!==TR)g.dispose();
   }
   const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geom.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));geom.setAttribute('color',new THREE.Float32BufferAttribute(c,3));geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geom.setIndex(idx);geom.computeBoundingSphere();
   const mesh=new THREE.Mesh(geom,MATS[kind]);mesh.name='Atelier wardrobe kit: '+key;group.add(mesh);
   const bone=group.getObjectByName(boneName);if(bone?.isBone){mesh.updateWorldMatrix(true,false);bone.attach(mesh)}
   made.push(mesh)
  }
  return {meshes:made,dispose(){for(const m of made){m.removeFromParent();m.geometry.dispose()}made.length=0}}
 }
 return {f,add,sphere,disc,torus,pipe,sweep,sheet,band,profile,poly3,box,bodyPath,button,buckle,belt,pouch,strap,jacket,sleeveCuff,coat,badge,neckBand,cap,hood,goggles,helmet,pauldron,armArmor,legGuard,finish}
}
function prefect(K){
 const {f,coat,neckBand,cap,pauldron,poly3,bodyPath,button,disc,profile,sheet,strap,belt,badge,pipe}=K;
 const navy=0x162435,red=0x5e191e,gold=0xb18a43,edge=0x444c57;
 K.jacket(navy,0x443b3c,'cloth',.15);coat(.265,navy,red);neckBand(red,gold);belt(0x282123,gold,.565);cap(navy,red,gold);
 for(const s of [-1,1]){
  pauldron(s,0x92703c,gold,true);K.sleeveCuff(s,red,gold);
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
 K.jacket(0x635345,0x9d8b72,'cloth',.27);coat(.36,0x635345,trim);for(const s of [-1,1])K.sleeveCuff(s,0x635345,trim);belt(leather,0xc0a164,.553);neckBand(teal,0x90a293,.83);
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
 const iron=0x25383a,edge=0x58675d,light=0x978e68;
 K.jacket(0x28312e,0x505c52,'leather',.08);belt(0x282e2b,edge,.548);helmet(iron,edge);
 for(const s of [-1,1]){
  pauldron(s,iron,edge,false);legGuard(s,iron,edge,true);K.armArmor(s,iron,edge);
  const x=s*f.hi.w*.72;pouch('pelvis',x,.515,f.surface(x,.515)+.033,.061,.079,.035,0x414f42);
 }
 // Individual fitted breast plates with raised seams and layered abdomen armor.
 const w=f.ch.w*.91;
 sheet('chest','metal',iron,[[.645,-w*.61,w*.61,.044],[.659,-w*.77,w*.77,.046],[.685,-w*.95,w*.95,.047],[.713,-w,w,.046],[.74,-w,w,.044],[.762,-w,w,.044],[.785,-w*.65,w*.65,.037]],1,{trim:edge,trimKind:'metal',trimWidth:.0038,cols:24});
 // Secondary center ridge and reinforcing seams (curved fitted surfaces).
 for(const s of [-1,1])bodyPath('chest','metal',0x6b7b76,[[s*w*.24,.773],[s*w*.37,.740],[s*w*.42,.708],[s*w*.31,.674]],1,.055,.0028);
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
 const red=0x5f171a,deep=0x3d1014,gold=0x9e8653,dark=0x262b2c,brass=0x99713b;
 K.jacket(red,gold,'cloth',.11);coat(.095,red,gold);for(const s of [-1,1])K.sleeveCuff(s,deep,gold);hood(red,gold);belt(0x352826,brass,.58);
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
 K.jacket(0x6d654b,0x9b8b65,'cloth',.21);for(const s of [-1,1])K.sleeveCuff(s,0x58543f,edge,true);goggles(0x6f5741,0x678276,.036);belt(0x51402c,0xa18b57,.55);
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
const roleMaterials={
 prefect:{upper:0x162435,lower:0x18202d,boots:0x211e21,sleeve:0x162435,glove:0x302724,gloves:false},
 merchant:{upper:0x796149,lower:0x4c4940,boots:0x473326,sleeve:0x635345,gloves:false},
 guard:{upper:0x25322b,lower:0x303e34,boots:0x272d2c,sleeve:0x33443a,glove:0x242b2a,gloves:true},
 enginseer:{upper:0x5f171a,lower:0x3d1014,boots:0x282021,sleeve:0x5f171a,glove:0x2c3531,gloves:true},
 worker:{upper:0x71664e,lower:0x535445,boots:0x3c3028,sleeve:0x71664e,glove:0x574532,gloves:true,rolled:true}
};
/** Upgrade the whole underlying Atelier wardrobe with matched physically
 * based cloth and leather materials. Mesh geometry and original fit stay
 * intact; original clothing can be restored independently. */
function uniforms(model,style){
 const cfg=roleMaterials[style],changed=[],materials=[];
 for(const [name,item] of Object.entries(model.garments||{})){
  if(!item.object.visible)continue;
  const actual=model.character.children.find(o=>o.isMesh&&o.geometry===item.object.geometry);
  if(!actual)continue;
  const boots=name.toLowerCase().includes('shoe')||name==='boots',lower=name.includes('Bottom'),kind=boots?'leather':'cloth';
  const color=boots?cfg.boots:lower?cfg.lower:cfg.upper,micro=costumeMaterial(kind,{vertexColors:false,color});
  const original=actual.material,m=original && !Array.isArray(original)?original.clone():micro;
  if(m!==micro){
   // Preserve the original authored CC0 garment atlas/normal/occlusion;
   // kit colours and physically varying roughness complement rather than
   // erasing stitching and pocket imagery from the actual garment assets.
   m.color.setHex(color);m.map=m.map||micro.map;
   if(!m.normalMap){m.normalMap=micro.normalMap;m.normalScale.copy(micro.normalScale)}
   m.roughnessMap=micro.roughnessMap;m.roughness=1;
   micro.dispose();
  }
  m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1;
  changed.push([actual,actual.material]);materials.push(m);actual.material=m;
 }
 return ()=>{for(const [mesh,mat] of changed)mesh.material=mat;for(const m of materials)m.dispose()}
}
/**
 * Actual skinned fabric sleeves and leather gloves: cut from the morphed
 * body's full triangle topology, subdivided only where required. The same
 * bone indices/weights and bind matrices as the original Atelier mesh are
 * copied; these pieces bend with both male and female NPCs/players rather
 * than floating over static arms.
 */
function articulatedWear(model,role){
 const cfg=roleMaterials[role],group=model.character,source=group.children.find(o=>o.isMesh&&o.geometry===model.body?.geometry);
 if(!source)return [];
 const g=source.geometry,p=g.attributes.position,skinIndex=g.attributes.skinIndex,skinWeight=g.attributes.skinWeight;
 if(!p)return [];const rigged=source.isSkinnedMesh&&skinIndex&&skinWeight;
 const h=model.height,allIndex=model.data?.indices||g.index?.array;
 if(!allIndex||allIndex.length<3)return [];
 const cloneNorm=g.clone();
 cloneNorm.setIndex(Array.from(allIndex));cloneNorm.computeVertexNormals();const normals=cloneNorm.attributes.normal;
 let maxX=0;for(let i=0;i<p.count;i++){if((p.getY(i)-FLOOR)/h>.47)maxX=Math.max(maxX,Math.abs(p.getX(i))/h)}
 const result=[],sleeveEnd=(cfg.rolled?.70:.86)*maxX,handStart=.835*maxX;
 const visibleTop=Object.entries(model.garments||{}).find(([name,item])=>name.endsWith('Top')&&item.object.visible)?.[1]?.object;
 const topPos=visibleTop?.geometry?.attributes?.position;
 let topReach=0;
 if(topPos)for(let i=0;i<topPos.count;i++){const y=(topPos.getY(i)-FLOOR)/h;if(y>.47&&y<.85)topReach=Math.max(topReach,Math.abs(topPos.getX(i))/h)}
 // CC0 male and classic female outfits already have genuine long sleeves.
 // Keep their woven atlas, geometry and folds intact rather than building
 // a second surface and producing clipping. Extend only short-sleeve tops.
 const doSleeve=topReach<sleeveEnd-.019, sleeveStart=Math.max(.115,topReach-.008);
 const boneNames=rigged?source.skeleton.bones.map(b=>b.name):[],bonesArm=boneNames.map(n=>/^(upper|forearm|hand)/.test(n));
 const vx=new Float32Array(p.count),vy=new Float32Array(p.count),aw=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){
  vx[i]=Math.abs(p.getX(i))/h;vy[i]=(p.getY(i)-FLOOR)/h;
  if(rigged)for(let j=0;j<4;j++){const id=skinIndex.array[i*4+j];if(bonesArm[id])aw[i]+=skinWeight.array[i*4+j]}else aw[i]=vx[i]>.12&&vy[i]>.495&&vy[i]<.835?1:0;
 }
 for(const glove of [...(doSleeve?[false]:[]),...(cfg.gloves?[true]:[])]){
  const pos=[],n=[],uv=[],ids=[],weights=[],indices=[],seen=new Map(),vv=new THREE.Vector3();
  for(let i=0;i+2<allIndex.length;i+=3){
   const t=[allIndex[i],allIndex[i+1],allIndex[i+2]],xx=(vx[t[0]]+vx[t[1]]+vx[t[2]])/3,yy=(vy[t[0]]+vy[t[1]]+vy[t[2]])/3,ww=(aw[t[0]]+aw[t[1]]+aw[t[2]])/3;
   const ok=glove?xx>=handStart&&yy>.47&&yy<.70&&ww>.65:xx>sleeveStart&&xx<sleeveEnd&&yy>.493&&yy<.833&&ww>.22;
   if(!ok)continue;
   for(const src of t){
    if(!seen.has(src)){
     seen.set(src,pos.length/3);
     vv.fromBufferAttribute(normals,src);
     if(vv.lengthSq()<1e-8)vv.set(0,0,p.getZ(src)>=0?1:-1);else vv.normalize();
     const x=p.getX(src),y=p.getY(src),z=p.getZ(src),xxn=vx[src];
     const offset=(glove?.0028:(.0059+.0020*Math.sin(x/h*110+y/h*80))*(xxn<sleeveEnd*.86?1.28:.72))*h;
     pos.push(x+vv.x*offset,y+vv.y*offset,z+vv.z*offset);n.push(vv.x,vv.y,vv.z);
     uv.push((x/h+z/h*.67)*9,(y-FLOOR)/h*9);
     if(rigged)for(let q=0;q<4;q++){ids.push(skinIndex.array[src*4+q]);weights.push(skinWeight.array[src*4+q])}
    }
    indices.push(seen.get(src));
   }
  }
  if(!indices.length)continue;
  const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));out.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));out.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  if(rigged){out.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));out.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4))}out.setIndex(indices);out.computeBoundingSphere();
  const material=costumeMaterial(glove?'leather':'cloth',{vertexColors:false,color:glove?cfg.glove:cfg.sleeve});
  const m=rigged?new THREE.SkinnedMesh(out,material):new THREE.Mesh(out,material);m.name=glove?'Atelier kit: articulated gloves':'Atelier kit: tailored articulated sleeves';
  m.position.copy(source.position);m.rotation.copy(source.rotation);m.scale.copy(source.scale);
  group.add(m);m.updateWorldMatrix(true,false);if(rigged){m.bind(source.skeleton,source.bindMatrix);m.bindMode=source.bindMode}m.frustumCulled=false;result.push(m);
 }
 cloneNorm.dispose();return result;
}
export function equipNPCCostume(model,style,_rig){
 if(!model?.character||!model.height||!styles[style])return {meshes:[],dispose(){}};
 const K=kitBuilder(model);styles[style](K);
 const base=K.finish(),restore=uniforms(model,style),wear=articulatedWear(model,style);
 return {meshes:base.meshes.concat(wear),dispose(){base.dispose();restore();for(const m of wear){m.removeFromParent();m.geometry.dispose();m.material.dispose()}wear.length=0;this.meshes.length=0}}
}
