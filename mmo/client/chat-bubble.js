import * as THREE from 'three';

// Deterministic word wrapping, including uninterrupted words and Unicode.
export function wrapSpeech(text,measure,maxWidth=410){
 const result=[];let line='';
 const flush=()=>{if(line){result.push(line);line=''}};
 for(const word of String(text).replace(/\s+/gu,' ').trim().split(' ')){
   if(!word)continue;
   if(measure(line?line+' '+word:word)<=maxWidth){line=line?line+' '+word:word;continue}
   flush();
   if(measure(word)<=maxWidth){line=word;continue}
   for(const ch of Array.from(word)){if(line&&measure(line+ch)>maxWidth)flush();line+=ch;}
 }
 flush();return result;
}
export function makeBubble(text,now=performance.now()){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const font='600 29px system-ui, sans-serif';ctx.font=font;
 const lines=wrapSpeech(text,s=>ctx.measureText(s).width);
 const width=Math.max(150,Math.min(460,Math.ceil(Math.max(0,...lines.map(s=>ctx.measureText(s).width)))+44));
 const height=lines.length*37+38;
 canvas.width=width;canvas.height=height;
 ctx.font=font;ctx.textBaseline='middle';ctx.textAlign='center';
 ctx.fillStyle='rgba(10,17,20,.96)';ctx.strokeStyle='#c4a277';ctx.lineWidth=2;
 // Draw a rounded plate and a short speech tail as one contour.
 const r=12,b=height-12,mid=width/2;
 ctx.beginPath();ctx.moveTo(r,2);ctx.lineTo(width-r,2);ctx.quadraticCurveTo(width-2,2,width-2,r);
 ctx.lineTo(width-2,b-r);ctx.quadraticCurveTo(width-2,b,width-r,b);ctx.lineTo(mid+13,b);
 ctx.lineTo(mid,height-2);ctx.lineTo(mid-13,b);ctx.lineTo(r,b);ctx.quadraticCurveTo(2,b,2,b-r);
 ctx.lineTo(2,r);ctx.quadraticCurveTo(2,2,r,2);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#f6ead1';lines.forEach((v,i)=>ctx.fillText(v,mid,21+i*37,width-34));
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,depthTest:true,toneMapped:false}));
 sprite.scale.set(Math.max(.9,width/170),height/170,1);sprite.renderOrder=10;
 return {sprite,until:now+Math.min(15000,Math.max(5000,3500+String(text).length*55))};
}
export function bubbleOpacity(bubble,now){return Math.max(0,Math.min(1,(bubble.until-now)/500))}
export function disposeBubble(bubble){bubble.sprite.removeFromParent();bubble.sprite.material.map.dispose();bubble.sprite.material.dispose()}
