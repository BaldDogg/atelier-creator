import * as THREE from 'three';

/* Original seamless PBR micro-surface maps. In contrast with solid-colour
 * primitives, each material has authored albedo, tangent-space normal and
 * roughness textures: woven twill with warp/weft fibres, pitted oily leather,
 * and oxidised blackened steel with directional machining/scratches.
 * Generated pixel assets are deterministic, small, and work offline. */
const N=256,TAU=Math.PI*2;
const wrap=n=>(n+N)%N;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function hash(x,y){
 let h=Math.imul(x+57,374761393)+Math.imul(y+101,668265263);
 h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;
}
function noise(x,y,period=8){
 const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sm=t=>t*t*(3-2*t);
 const u=sm(fx),v=sm(fy),h=(a,b)=>hash(((a%period)+period)%period,((b%period)+period)%period);
 return (h(ix,iy)*(1-u)+h(ix+1,iy)*u)*(1-v)+(h(ix,iy+1)*(1-u)+h(ix+1,iy+1)*u)*v;
}
function field(x,y,cycles){return noise(x/N*cycles,y/N*cycles,cycles)}
function bytes(){return new Uint8Array(N*N*4)}
function grey(out,i,v){v=Math.round(clamp(v,0,255));out[i]=out[i+1]=out[i+2]=v;out[i+3]=255}
function tex(out,srgb=false){
 const t=new THREE.DataTexture(out,N,N,THREE.RGBAFormat,THREE.UnsignedByteType);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;
 t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.needsUpdate=true;return t
}
function make(kind){
 const albedo=bytes(),rough=bytes(),normal=bytes(),height=new Float32Array(N*N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=y*N+x,j=i*4,u=x/N,v=y/N,jitter=hash(x,y),low=field(x,y,4),mid=field(x,y,16),micro=field(x,y,64);
  let brightness=180,roughness=.7,bump=0;
  if(kind==='cloth'){
   // Diagonally balanced twill: alternating warp/weft thread raised at each crossover.
   const a=Math.sin(TAU*(u*46+v*2)),b=Math.sin(TAU*(v*46-u*2));
   const cross=(Math.sin(TAU*(u*23+v*23))>0?a:b);
   const thread=.56*cross+.24*a+.20*b;
   const fleck=(jitter-.5)*.11;
   bump=.17*thread+.08*micro+.05*mid;
   brightness=224+18*thread-16*(.65-low)+fleck*70+6*(mid-.5);
   roughness=.87+.075*(1-micro)+.025*thread;
  }else if(kind==='leather'){
   // Leather grain (pores at crossings of irregular cellular wrinkles), worn creases.
   const wr=Math.sin((u*38+field(x,y,8)*2.1)*TAU)*Math.sin((v*27+field(x+51,y+11,8)*2.1)*TAU);
   const pore=Math.pow(Math.max(0,wr),6);const mottled=.52*mid+.32*low+.16*micro;
   bump=.16*micro-.14*pore+.06*wr;
   brightness=211+25*(mottled-.5)-10*pore+5*(jitter-.5);
   roughness=.69+.19*(1-mottled)+.04*pore;
  }else{
   // Old cast/burnished metal: oxide bloom, long fine tool lines and hairline scratches.
   const grain=field(x*.20+field(x,y,8)*4,y,64);
   const scratchA=Math.pow(Math.max(0,Math.sin(TAU*(u*3+v*61+field(x,y,4)*2))),21);
   const scratchB=Math.pow(Math.max(0,Math.sin(TAU*(u*49-v*8+field(x,y,8)*1.5))),26);
   const ox=Math.max(0,mid*.72+low*.28-.55);
   bump=(grain-.5)*.08-.035*(scratchA+scratchB)-.09*ox;
   brightness=202+25*(grain-.5)-80*ox+21*scratchA+12*scratchB;
   roughness=.45+.34*ox+.17*micro;
  }
  height[i]=bump;
  grey(albedo,j,brightness);grey(rough,j,roughness*255);
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=(y*N+x)*4,dX=(height[y*N+wrap(x+1)]-height[y*N+wrap(x-1)])*.7,dY=(height[wrap(y+1)*N+x]-height[wrap(y-1)*N+x])*.7,l=Math.hypot(dX,dY,1);
  normal[i]=Math.round(128-dX/l*127);normal[i+1]=Math.round(128-dY/l*127);normal[i+2]=Math.round(128+127/l);normal[i+3]=255;
 }
 return {map:tex(albedo,true),normalMap:tex(normal),roughnessMap:tex(rough)}
}
const maps={cloth:make('cloth'),leather:make('leather'),metal:make('metal')};
export function costumeMaterial(kind,{vertexColors=true,color=0xffffff,side=THREE.DoubleSide}={}){
 if(kind==='lens')return new THREE.MeshStandardMaterial({color,vertexColors,roughness:.18,metalness:.48,emissive:0x173f32,emissiveIntensity:.23,side});
 const metalness=kind==='metal'?.52:kind==='leather'?.055:.015;
 return new THREE.MeshStandardMaterial({color,vertexColors,metalness,roughness:1,side,
    ...maps[kind],normalScale:new THREE.Vector2(kind==='cloth'?.43:kind==='leather'?.70:.47,kind==='cloth'?.43:kind==='leather'?.70:.47)});
}
export const COSTUME_MATERIALS=Object.fromEntries(['cloth','leather','metal','lens'].map(k=>[k,costumeMaterial(k)]));
