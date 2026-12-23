import * as THREE from 'three';
const smooth=(a,b,x)=>{const t=THREE.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const clamp=THREE.MathUtils.clamp;
// Runtime rig for the original morphed MakeHuman model. Positions are metres,
// and all fitted clothes use the same spatial skin-weight field.
export function rigAvatar(model){
  const h=model.height||1.68, group=model.character, bones=[];
  function bone(name,parent,x,y,z=0){const b=new THREE.Bone();b.name=name;b.position.set(x*h,y*h,z*h);parent.add(b);bones.push(b);return b}
  const pelvis=bone('pelvis',group,0,.51,0),chest=bone('chest',pelvis,0,.17,0);
  const legs=[],arms=[];
  for(const sign of [-1,1]){
    const thigh=bone('thigh'+sign,pelvis,sign*.074,0,0);
    const shin=bone('shin'+sign,thigh,0,-.235,0);
    const foot=bone('foot'+sign,shin,0,-.225,0);
    legs.push({thigh,shin,foot});
    const upper=bone('upper'+sign,chest,sign*.122,.112,0);
    const lower=bone('forearm'+sign,upper,sign*.117,-.147,0);
    const hand=bone('hand'+sign,lower,sign*.077,-.108,0);
    arms.push({upper,lower,hand});
  }
  group.updateWorldMatrix(true,true);
  const skeleton=new THREE.Skeleton(bones);
  function indicesFor(x,y){
    x=x/h;y=y/h;const i=x<0?0:1,ax=Math.abs(x);
    const parts=new Map(),add=(b,v)=>{if(v>1e-6)parts.set(b,(parts.get(b)||0)+v)};
    const leg=1-smooth(.435,.555,y),arm=smooth(.105,.205,ax)*smooth(.49,.555,y)*(1-smooth(.81,.87,y));
    const a=arm*(1-leg),t=1-leg-a,side=smooth(.005,.04,ax);
    for(let n=0;n<2;n++){
      const l=legs[n],w=leg*(n===i?.5+.5*side:.5-.5*side);
      const thigh=smooth(.215,.32,y),foot=1-smooth(.035,.105,y);
      add(l.thigh,w*thigh); add(l.shin,w*(1-thigh)*(1-foot)); add(l.foot,w*(1-thigh)*foot);
    }
    const ar=arms[i],fore=smooth(.188,.265,ax),hand=smooth(.286,.34,ax);
    add(ar.upper,a*(1-fore));add(ar.lower,a*fore*(1-hand));add(ar.hand,a*fore*hand);
    const upper=smooth(.52,.72,y);add(pelvis,t*(1-upper));add(chest,t*upper);
    let list=[...parts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4);
    let total=list.reduce((s,v)=>s+v[1],0)||1;
    while(list.length<4)list.push([pelvis,0]);
    return [list.map(([b])=>bones.indexOf(b)),list.map(([,w])=>w/total)];
  }
  // Body, eyes, hair, and fitted clothes are direct children; hidden assets
  // are not rendered. Rigid robot head is attached to the chest bone.
  for(const old of [...group.children]){
    if(old===model.robot){chest.attach(old);continue;}
    if(old===model.felineTail){pelvis.attach(old);continue;}
    if(!old.isMesh||!old.visible)continue;
    const g=old.geometry,pos=g.getAttribute('position');
    const ids=new Uint16Array(pos.count*4),weights=new Float32Array(pos.count*4);
    for(let i=0;i<pos.count;i++){
      const [a,b]=indicesFor(pos.getX(i),pos.getY(i)-.065);ids.set(a,i*4);weights.set(b,i*4);
    }
    g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));
    g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    const mesh=new THREE.SkinnedMesh(g,old.material);
    mesh.name=old.name;mesh.position.copy(old.position);mesh.rotation.copy(old.rotation);mesh.scale.copy(old.scale);
    mesh.castShadow=old.castShadow;mesh.receiveShadow=old.receiveShadow;mesh.frustumCulled=false;
    old.removeFromParent();group.add(mesh);mesh.updateWorldMatrix(true,false);mesh.bind(skeleton,mesh.matrixWorld);
  }
  let phase=0,blend=0, kneel=0,air=0;
  return {
    update(dt,pose,travel){
      model.animateFelineTail?.(dt,pose);
      const f=1-Math.exp(-dt*11), targetK=pose==='kneel'?1:0,targetA=pose==='jump'?1:0;
      kneel+=(targetK-kneel)*f;air+=(targetA-air)*f;
      const run=pose==='run',moving=pose==='run'||pose==='walk';
      blend+=(moving?1-blend:-blend)*f;
      phase+=dt*(run?12:8.5);
      const sw=Math.sin(phase)*(run?.72:.48)*blend*(1-kneel)*(1-air);
      const kf=kneel,af=air*(1-kneel);
      pelvis.position.y=h*(.51-.255*kf+.007*Math.abs(Math.sin(phase))*blend*(1-kf));
      chest.rotation.x=.12*kf-.08*af;
      legs[0].thigh.rotation.x=sw*(1-kf)-1.4*kf-.35*af;
      legs[1].thigh.rotation.x=-sw*(1-kf)+.10*kf+.24*af;
      legs[0].shin.rotation.x=Math.max(0,-sw)*.9+1.40*kf+.70*af;
      legs[1].shin.rotation.x=Math.max(0,sw)*.9+1.5*kf+.72*af;
      legs[0].foot.rotation.x=-.10*kf-.18*af;
      legs[1].foot.rotation.x=-.15*kf-.12*af;
      for(let i=0;i<2;i++){
        const s=i===0?-1:1,arm=arms[i];
        arm.upper.rotation.z=-s*.48*(1-af);
        arm.upper.rotation.x=-s*sw*.7-.25*kf-.45*af;
        arm.lower.rotation.x=-.12-.45*kf-.48*af;
      }
    },
    dispose(){skeleton.dispose();}
  }
}
