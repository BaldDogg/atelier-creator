import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';
import {RoomEnvironment} from './vendor/RoomEnvironment.js';
import {assetUrl, readJson} from './assets.mjs';
import {GARMENTS, WARDROBE, HAIRSTYLES, bodyMaterialGroups, selectedGarments, socksCovered, deformSource, fitAttachment} from './state.mjs';
import {paintTattooAtlas, installTattooShader} from './tattoos.mjs';
import {cachedPromise, avatarResources} from './world-avatar-assets.mjs';

// World characters are immutable after joining.  Share immutable source
// JSON and textures per renderer while every avatar keeps its own fitted
// geometry, material uniforms, bones and tattoo atlas.
const worldJsonCache = new Map();
const worldTextures = new WeakMap();
function sharedTexture(renderer, name, loader) {
  let cache = worldTextures.get(renderer);
  if (!cache) { cache = new Map(); worldTextures.set(renderer, cache); }
  return cachedPromise(cache, name, async () => {
    const t = await loader.loadAsync(assetUrl(name + '.webp'));
    t.colorSpace = /-(normal|rough|metal|ao)$/.test(name) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  });
}
const PODIUM_TOP = .065;
const HAIR = HAIRSTYLES.map(([key]) => key).filter(key => key !== 'none');
const LIGHTS = {
  studio: {key: '#fff0d5', fill: '#b8d9ce', rim: '#d5ca9d', intensity: 3.2, background: '#151d18'},
  warm: {key: '#ffce96', fill: '#c7b3a4', rim: '#ffd991', intensity: 3.4, background: '#211b15'},
  cool: {key: '#c7dfff', fill: '#b5c9ec', rim: '#93d5e6', intensity: 3.5, background: '#131c23'},
};

function geometry(data) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data.refs.length * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
  g.setIndex(data.indices);
  return g;
}
function metal(color, roughness = .3) {
  return new THREE.MeshStandardMaterial({color, metalness: .8, roughness});
}
function mesh(g, m, parent, position = [0, 0, 0], scale = [1, 1, 1]) {
  const object = new THREE.Mesh(g, m);
  object.position.set(...position);
  object.scale.set(...scale);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

export class CharacterScene {
  constructor(mount, onContextLost, world = null) {
    // World avatars reuse the game renderer; no stage, camera or extra WebGL context.
    if (world) {
      this.worldAvatar = true; this.disposed = false; this.renderer = world.renderer;
      this.character = new THREE.Group(); world.parent.add(this.character);
      this.character.position.y = -PODIUM_TOP;
      return;
    }
    this.mount = mount;
    this.disposed = false;
    this.renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.mount.append(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-label', '3D-персонаж. Стрелки — поворот, плюс и минус — масштаб, Shift и стрелки — перемещение.');
    this.renderer.domElement.setAttribute('role', 'img');
    this.renderer.domElement.tabIndex = 0;
    this.contextLost = event => { event.preventDefault(); onContextLost(); };
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLost);
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#172019', .095);
    this.camera = new THREE.PerspectiveCamera(30, 1, .01, 40);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = .09;
    this.controls.minDistance = .32;
    this.controls.maxDistance = 7;
    this.controls.minPolarAngle = .15;
    this.controls.maxPolarAngle = Math.PI * .75;
    this.controls.target.set(0, .9, 0);
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.controls.addEventListener('start', () => { this.viewMode = null; });
    this.keyboard = event => this.handleKey(event);
    this.renderer.domElement.addEventListener('keydown', this.keyboard);
    const room = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.environment = pmrem.fromScene(room, .04);
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = .48;
    room.dispose();
    pmrem.dispose();
    this.ambient = new THREE.HemisphereLight('#dddcca', '#283b30', 1.3);
    this.scene.add(this.ambient);
    this.keyLight = new THREE.DirectionalLight('#fff0d5', 3.2);
    this.keyLight.position.set(-2, 3, 3);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.left = -1.4;
    this.keyLight.shadow.camera.right = 1.4;
    this.keyLight.shadow.camera.top = 2.3;
    this.keyLight.shadow.camera.bottom = -.6;
    this.keyLight.shadow.normalBias = .008;
    this.keyLight.shadow.bias = -.0002;
    this.scene.add(this.keyLight);
    this.fillLight = new THREE.DirectionalLight('#b8d9ce', 1.25);
    this.fillLight.position.set(2, 1.6, 2);
    this.scene.add(this.fillLight);
    this.rimLight = new THREE.DirectionalLight('#d5ca9d', 3.5);
    this.rimLight.position.set(.6, 2, -2);
    this.scene.add(this.rimLight);
    this.character = new THREE.Group();
    this.scene.add(this.character);
    this.makeStage();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(mount);
    this.resize();
    this.dirty = true;
    this.tick = () => {
      if (this.disposed) return;
      this.frame = requestAnimationFrame(this.tick);
      this.controls.update();
      if (this.pendingState && this.data) {
        const pending = this.pendingState;
        this.pendingState = null;
        this.apply(pending);
      }
      if (this.dirty) {
        this.renderer.render(this.scene, this.camera);
        this.dirty = false;
      }
    };
    this.tick();
  }

  makeStage() {
    const stone = new THREE.MeshStandardMaterial({color: '#252d24', roughness: .65, metalness: .25});
    mesh(new THREE.CylinderGeometry(.49, .52, .05, 96), stone, this.scene, [0, .025, 0]);
    mesh(new THREE.CylinderGeometry(.46, .49, .015, 96), stone, this.scene, [0, .0575, 0]);
    const ring = mesh(new THREE.TorusGeometry(.483, .0018, 8, 128), metal('#9f895a'), this.scene, [0, .053, 0]);
    ring.rotation.x = Math.PI / 2;
    const inner = mesh(new THREE.TorusGeometry(.445, .0008, 6, 128), metal('#7b6e4c'), this.scene, [0, .066, 0]);
    inner.rotation.x = Math.PI / 2;
    const floor = mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({opacity: .24}), this.scene, [0, -.001, 0]);
    floor.rotation.x = -Math.PI / 2;
    floor.castShadow = false;
    const dust = new Float32Array(110 * 3);
    let seed = 470;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < dust.length; i += 3) {
      dust[i] = (rand() - .5) * 3;
      dust[i + 1] = rand() * 2.6;
      dust[i + 2] = -rand() * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(dust, 3));
    this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({color: '#b7a779', size: .004, transparent: true, opacity: .28, depthWrite: false})));
  }

  async load(state) {
    const loader = new THREE.TextureLoader();
    // In the editor all options stay available. In the world, each character
    // has a fixed appearance and only its chosen attachments need to exist.
    const {hairNames,garmentNames,meshNames,textures}=avatarResources(state,HAIR,GARMENTS,this.worldAvatar);
    const json = name => this.worldAvatar ? cachedPromise(worldJsonCache, name, () => readJson(name)) : readJson(name);
    this.loadedTextures = [];
    // Shared world textures are immutable and stay alive for the lifetime of
    // the common renderer. Editor-owned textures are disposed individually.
    const loadMale = !this.worldAvatar || state.bodyType==='male';
    const loadFeline = !this.worldAvatar || state.head==='felinid';
    const results = await Promise.allSettled([
      json('female'), loadMale ? json('male-morphs') : Promise.resolve(null), loadFeline ? json('felinid-morphs') : Promise.resolve(null),loadFeline ? json('felinid-tail') : Promise.resolve(null), ...meshNames.map(json),
      ...textures.map(async name => {
        if (this.worldAvatar) return sharedTexture(this.renderer, name, loader);
        const t = await loader.loadAsync(assetUrl(name + '.webp'));
        this.loadedTextures.push(t);
        if (this.disposed) { t.dispose(); return t; }
        t.colorSpace = /-(normal|rough|metal|ao)$/.test(name) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        return t;
      }),
    ]);
    const failure = results.find(r => r.status === 'rejected');
    if (failure) throw failure.reason;
    if (this.disposed) return;
    const values = results.map(r => r.value);
    this.data = {...values[0],male:values[1],felinid:values[2]};
    this.tailData=values[3];
    const meshData = Object.fromEntries(meshNames.map((name, i) => [name, values[i + 4]]));
    this.hairData = Object.fromEntries(hairNames.map(name => [name, meshData[name]]));
    this.garmentData = Object.fromEntries(garmentNames.map(name => [name, meshData[name]]));
    this.textures = Object.fromEntries(textures.map((name, i) => [name, values[4 + meshNames.length + i]]));
    this.source = new Float32Array(this.data.vertices.length * 3);
    this.tattooCanvas = document.createElement('canvas');
    this.tattooCanvas.width = this.tattooCanvas.height = this.worldAvatar && state.tattoo === 'none' ? 8 : 2048;
    this.tattooTexture = new THREE.CanvasTexture(this.tattooCanvas);
    this.loadedTextures.push(this.tattooTexture);
    this.tattooUniforms = {tattooMap: {value: this.tattooTexture}, tattooInk: {value: new THREE.Color(state.tattooColor)}, tattooStrength: {value: 0}};
    this.skinMaterial = new THREE.MeshStandardMaterial({map: this.textures[state.bodyType==='male'?'skin-male':'skin'], roughness: .57, metalness: 0, envMapIntensity: .48});
    this.earFurUniforms={felineActive:{value:0},furTint:{value:new THREE.Color(state.hair)}};
    this.skinMaterial.onBeforeCompile = shader => {installTattooShader(shader,this.tattooUniforms);this.installEarFur(shader);};
    this.skinTint = {value: new THREE.Color(state.skin)};
    this.suitTints = {top: {value: new THREE.Color(state.topColor)}, bottom: {value: new THREE.Color(state.bottomColor)}};
    const bodyGeometry = geometry(this.data);
    bodyGeometry.setAttribute('bodySkinMask', new THREE.Float32BufferAttribute(this.data.refs.map(id => {
      const [x, y] = this.data.vertices[id];
      return Math.max(THREE.MathUtils.smoothstep(y, 5.15, 5.7), THREE.MathUtils.smoothstep(Math.abs(x), 3.9, 4.25),
        1 - THREE.MathUtils.smoothstep(y, -7.85, -7.45));
    }), 1));
    const earMask=new Map(this.data.felinid?.earFur||[]);
    bodyGeometry.setAttribute('felineEarMask',new THREE.Float32BufferAttribute(this.data.refs.map(id=>earMask.get(id)||0),1));
    this.body = mesh(bodyGeometry, [this.skinMaterial, this.makeSuitMaterial('top'), this.makeSuitMaterial('bottom')], this.character);
    this.body.name = 'MakeHuman adult avatar';
    this.body.frustumCulled = false;
    this.eyeTint = {value: new THREE.Color(state.eyes)};
    // The atlas also contains a transparent corneal shell. Discard it here;
    // treating its transparent texels as opaque produces black eyes.
    this.eyeMaterial = new THREE.MeshStandardMaterial({map: this.textures[state.head==='felinid'?'eyes-felinid':'eyes'], alphaTest: .2, roughness: .2, metalness: .04});
    this.eyeMaterial.onBeforeCompile = shader => {
      shader.uniforms.irisTint = this.eyeTint;
      shader.fragmentShader = 'uniform vec3 irisTint;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float luminance = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        float irisMask = 1.0 - smoothstep(0.22, 0.65, luminance);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(luminance) * irisTint * 2.5, irisMask);
      `);
    };
    this.eyes = mesh(geometry(this.data.eyes), this.eyeMaterial, this.character);
    this.eyes.frustumCulled = false;
    this.eyePositions = new Float32Array(this.data.eyes.fit.rows.length * 3);
    this.hairs = {};
    for (const name of hairNames) {
      const material = new THREE.MeshStandardMaterial({map: this.textures[name], roughness: .64, side: THREE.DoubleSide, alphaTest: .45, envMapIntensity: .5});
      const object = mesh(geometry(this.hairData[name]), material, this.character);
      object.frustumCulled = false;
      this.hairs[name] = {object, positions: new Float32Array(this.hairData[name].fit.rows.length * 3)};
    }
    this.garments = {};
    for (const name of garmentNames) {
      const garment = GARMENTS[name];
      const data = this.garmentData[name];
      const material = new THREE.MeshStandardMaterial({map: this.textures[garment.texture],
        normalMap: garment.normal ? this.textures[garment.normal] : null, aoMap: garment.ao ? this.textures[garment.ao] : null, aoMapIntensity:.85, roughnessMap:garment.rough?this.textures[garment.rough]:null, metalnessMap:garment.metal?this.textures[garment.metal]:null,
        normalScale: new THREE.Vector2(.55, .55), roughness: garment.roughness ?? .85, metalness: garment.metalness ?? .02,
        side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1});
      const object = mesh(geometry(data), material, this.character);
      object.name = name;
      object.frustumCulled = false;
      this.garments[name] = {object, positions: new Float32Array(data.fit.rows.length * 3)};
    }
    if(this.tailData){
      this.felineTail=new THREE.Group();this.felineTail.name='Felinid tail';this.character.add(this.felineTail);
      this.tailMesh=mesh(geometry(this.tailData),new THREE.MeshStandardMaterial({map:this.textures['felinid-tail'],normalMap:this.textures['felinid-tail-normal'],normalScale:new THREE.Vector2(.65,.65),roughness:.88}),this.felineTail);
      this.tailMesh.frustumCulled=false;this.tailPositions=new Float32Array(this.tailData.fit.rows.length*3);
    }
    if (!this.worldAvatar || state.head === 'robot') this.makeRobot();
    else this.robot = new THREE.Group();
    this.apply(state);
    if (this.worldAvatar) return;
    this.view('body');
    await this.renderer.compileAsync(this.scene, this.camera);
    this.dirty = true;
  }

  makeSuitMaterial(slot) {
    const material = new THREE.MeshStandardMaterial({map: this.textures.suit ?? this.textures['suit-male'], roughness: .55, metalness: .25, envMapIntensity: .65});
    material.onBeforeCompile = shader => {
      shader.uniforms.skinTint = this.skinTint;
      shader.uniforms.clothTint = this.suitTints[slot];
      shader.vertexShader = 'attribute float bodySkinMask; varying float vBodySkinMask;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBodySkinMask = bodySkinMask;');
      shader.fragmentShader = 'uniform vec3 skinTint; uniform vec3 clothTint; varying float vBodySkinMask;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        diffuseColor.rgb *= mix(clothTint, skinTint, vBodySkinMask);
      `);
      installTattooShader(shader, this.tattooUniforms, 'vBodySkinMask');this.installEarFur(shader);
    };
    return material;
  }

  installEarFur(shader){
    Object.assign(shader.uniforms,this.earFurUniforms);
    shader.vertexShader='attribute float felineEarMask; varying float vFelineEar;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFelineEar=felineEarMask;');
    shader.fragmentShader='uniform float felineActive; uniform vec3 furTint; varying float vFelineEar;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float hairDetail=0.88+0.12*sin(vMapUv.x*1250.0+sin(vMapUv.y*420.0)*2.0);
      float furMask=felineActive*smoothstep(0.06,0.82,vFelineEar)*0.82;
      diffuseColor.rgb=mix(diffuseColor.rgb,furTint*(0.66+0.34*hairDetail),furMask);
    `);
  }
  updateFelineTail(state){
    if(!this.felineTail)return;
    const feline=state.head==='felinid';this.felineTail.visible=feline;
    if(!feline)return;
    fitAttachment(this.tailData.fit,this.source,this.tailPositions);
    this.updateMesh(this.tailMesh,this.tailData,this.tailPositions);
    const pos=this.tailMesh.geometry.attributes.position;
    const arr=pos.array;let rootY=-Infinity,rootZ=-Infinity;
    for(let i=0;i<pos.count;i++){rootY=Math.max(rootY,pos.getY(i));rootZ=Math.max(rootZ,pos.getZ(i));}
    let far=0;for(let i=0;i<pos.count;i++)far=Math.max(far,Math.hypot(rootY-pos.getY(i),rootZ-pos.getZ(i)));
    const length=state.tailLength/100;
    this.tailRest=new Float32Array(arr.length);this.tailFlex=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),t=Math.min(1,Math.hypot(rootY-y,rootZ-z)/Math.max(.01,far));
      const l=1+(length-1)*t;
      this.tailRest.set([x*l+.11*t*t,rootY+(y-rootY)*l+.035*t*t,rootZ+(z-rootZ)*l],i*3);
      this.tailFlex[i]=t;
    }
    arr.set(this.tailRest);pos.needsUpdate=true;this.tailMesh.geometry.computeVertexNormals();
    this.tailMesh.material.color.set(state.hair);
  }
  animateFelineTail(dt,pose='idle'){
    if(!this.tailRest||!this.felineTail?.visible)return;
    this.tailPhase=(this.tailPhase||0)+dt*(pose==='run'?5.2:pose==='walk'?3.2:1.75);
    const p=this.tailMesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const t=this.tailFlex[i],f=t*t,k=pose==='run'?.095:.052;
      p.setXYZ(i,this.tailRest[i*3]+Math.sin(this.tailPhase-3.4*t)*k*f,
        this.tailRest[i*3+1]+(pose==='kneel'?.29:pose==='jump'?.12:.025)*f,
        this.tailRest[i*3+2]+Math.cos(this.tailPhase-2.1*t)*.024*f);
    }
    p.needsUpdate=true;this.tailMesh.geometry.computeVertexNormals();
  }

  makeRobot() {
    this.robot = new THREE.Group();
    this.character.add(this.robot);
    this.robotMetal = metal('#a4b1b3', .27);
    this.robotDark = metal('#1b292b', .24);
    this.robotGlow = new THREE.MeshStandardMaterial({color: '#a4e8df', emissive: '#a4e8df', emissiveIntensity: 3, roughness: .2});
    const group = () => { const g = new THREE.Group(); this.robot.add(g); return g; };
    this.robotVariants = {
      robotShape: {
        oval: mesh(new THREE.SphereGeometry(1, 48, 36), this.robotMetal, this.robot, [0, .142, .008], [.099, .126, .09]),
        angular: mesh(new THREE.DodecahedronGeometry(.14), this.robotMetal, this.robot, [0, .142, .008], [.78, .95, .7]),
        round: mesh(new THREE.SphereGeometry(1, 48, 36), this.robotMetal, this.robot, [0, .142, .008], [.112, .112, .084]),
      },
      robotEyes: {slits: group(), round: group(), visor: group()},
      robotEars: {rings: group(), antennas: group(), horns: group(), none: group()},
      robotMouth: {vents: group(), grille: group(), smooth: group()},
    };
    mesh(new THREE.SphereGeometry(1, 40, 24), this.robotDark, this.robot, [0, .148, .067], [.094, .048, .045]);
    // Separate metal brow and jaw plates frame the recessed visor.
    const brow = mesh(new THREE.TorusGeometry(.079, .006, 8, 40, Math.PI), this.robotMetal, this.robot, [0, .15, .09], [1.15, .72, .5]);
    brow.rotation.z = 0;
    mesh(new THREE.SphereGeometry(1, 32, 20), this.robotMetal, this.robot, [0, .064, .039], [.071, .044, .065]);
    mesh(new THREE.BoxGeometry(.13, .012, .006), this.robotGlow, this.robotVariants.robotEyes.visor, [0, .151, .11]);
    for (const side of [-1, 1]) {
      mesh(new THREE.BoxGeometry(.042, .006, .004), this.robotGlow, this.robotVariants.robotEyes.slits, [side * .041, .151, .108]);
      mesh(new THREE.SphereGeometry(.012, 24, 16), this.robotGlow, this.robotVariants.robotEyes.round, [side * .039, .151, .109], [1, 1, .4]);
      mesh(new THREE.TorusGeometry(.016, .003, 8, 32), this.robotMetal, this.robotVariants.robotEyes.round, [side * .039, .151, .109]);
      const axle = mesh(new THREE.CylinderGeometry(.012, .012, .024, 20), this.robotDark, this.robotVariants.robotEars.rings, [side * .105, .137, .004]);
      axle.rotation.z = Math.PI / 2;
      const ear = mesh(new THREE.CylinderGeometry(.025, .025, .024, 28), this.robotDark, this.robotVariants.robotEars.rings, [side * .118, .137, .004]);
      ear.rotation.z = Math.PI / 2;
      const ring = mesh(new THREE.TorusGeometry(.017, .002, 8, 32), this.robotGlow, this.robotVariants.robotEars.rings, [side * .131, .137, .004]);
      ring.rotation.y = Math.PI / 2;
      mesh(new THREE.CylinderGeometry(.003, .004, .13, 12), this.robotMetal, this.robotVariants.robotEars.antennas, [side * .083, .235, 0]);
      mesh(new THREE.SphereGeometry(.008, 16, 12), this.robotGlow, this.robotVariants.robotEars.antennas, [side * .083, .3, 0]);
      const horn = mesh(new THREE.ConeGeometry(.017, .072, 20), this.robotMetal, this.robotVariants.robotEars.horns, [side * .077, .245, 0]);
      horn.rotation.z = -side * .4;
      const cheek = mesh(new THREE.BoxGeometry(.014, .058, .022), this.robotMetal, this.robot, [side * .073, .089, .071]);
      cheek.rotation.z = -side * .25;
    }
    mesh(new THREE.CylinderGeometry(.045, .052, .045, 32), this.robotDark, this.robot, [0, .019, 0]);
    // An overlapping rigid collar conceals the triangulated neck cut from all
    // angles, including the lowest row of vertices after proportion changes.
    mesh(new THREE.CylinderGeometry(.085, .108, .1, 48), this.robotDark, this.robot, [0, -.035, 0]);
    mesh(new THREE.TorusGeometry(.103, .003, 8, 48), this.robotMetal, this.robot, [0, -.065, 0]).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(.047, .002, 8, 48), this.robotGlow, this.robot, [0, .006, 0]).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(.025 - i * .004, .002, .003), this.robotDark, this.robotVariants.robotMouth.vents, [0, .062 - i * .007, .104]);
    for (let x = -2; x <= 2; x++) for (let y = 0; y < 3; y++) {
      mesh(new THREE.BoxGeometry(.005, .003, .004), this.robotDark, this.robotVariants.robotMouth.grille, [x * .009, .065 - y * .007, .105]);
    }
  }

  updateMesh(object, data, source) {
    const positions = object.geometry.attributes.position;
    for (let i = 0; i < data.refs.length; i++) {
      const id = data.refs[i] * 3;
      let y = (source[id + 1] - this.floor) * this.scale + PODIUM_TOP;
      // Collapse the final intersecting triangle row onto the collar plane.
      // Dropping triangles alone leaves a sawtooth silhouette around the neck.
      if (object === this.body && this.currentState.head === 'robot') y = Math.min(y, this.neckCut);
      positions.setXYZ(i, source[id] * this.scale, y, source[id + 2] * this.scale);
    }
    positions.needsUpdate = true;
    object.geometry.computeVertexNormals();
    // UV seams duplicate vertices: share normals across those duplicates.
    const normals = object.geometry.attributes.normal;
    const sums = new Float32Array(source.length);
    for (let i = 0; i < data.refs.length; i++) {
      const id = data.refs[i] * 3;
      sums[id] += normals.getX(i);
      sums[id + 1] += normals.getY(i);
      sums[id + 2] += normals.getZ(i);
    }
    for (let i = 0; i < data.refs.length; i++) {
      const id = data.refs[i] * 3;
      const norm = Math.hypot(sums[id], sums[id + 1], sums[id + 2]) || 1;
      normals.setXYZ(i, sums[id] / norm, sums[id + 1] / norm, sums[id + 2] / norm);
    }
    normals.needsUpdate = true;
    object.geometry.computeBoundingSphere();
  }

  updateBodyGroups(state) {
    const key = [state.bodyType, state.kit,state.head, state.top, state.bottom, state.footwear].join(':');
    if (this.lastWardrobe === key) return;
    this.lastWardrobe = key;
    for (const [name, garment] of Object.entries(GARMENTS)) {
      if (garment.slot !== 'footwear' || !this.garments[name]) continue;
      const data = this.garmentData[name];
      this.garments[name].object.geometry.setIndex(socksCovered(state) ? data.withoutSocksIndices : data.indices);
    }
    const selected = bodyMaterialGroups(this.data, state, this.garmentData);
    this.body.geometry.setIndex(selected.flat());
    this.body.geometry.clearGroups();
    let offset = 0;
    selected.forEach((indices, material) => {
      this.body.geometry.addGroup(offset, indices.length, material);
      offset += indices.length;
    });
  }

  schedule(state) { this.pendingState = {...state}; }

  apply(state) {
    this.costumePreview?.dispose(); this.costumePreview=null;
    this.pendingState = null;
    this.currentState = {...state};
    const robot = state.head === 'robot';
    deformSource(this.data, state, this.source);
    this.skinMaterial.map=this.textures[state.bodyType==='male'?'skin-male':'skin'];
    for (const material of this.body.material.slice(1)) material.map=this.textures[state.bodyType==='male'?'suit-male':'suit'];
    this.floor = Infinity;
    let top = -Infinity;
    for (const id of this.data.refs) {
      this.floor = Math.min(this.floor, this.source[id * 3 + 1]);
      if(state.head!=='felinid'||Math.abs(this.data.vertices[id][0])<.66) top = Math.max(top, this.source[id * 3 + 1]);
    }
    this.scale = state.height / 100 / (top - this.floor);
    const worn = new Set(selectedGarments(state));
    for (const [name, garment] of Object.entries(GARMENTS)) {
      const item = this.garments[name];
      if (!item) continue;
      item.object.visible = worn.has(name);
      item.object.material.color.set(garment.slot==='kit'?'#ffffff':state.kit&&state.kit!=='none'?(garment.slot==='footwear'?'#292b2a':state.kit==='merchant'&&garment.slot==='bottom'?'#565347':state[WARDROBE[garment.slot].color]):state[WARDROBE[garment.slot].color]);
      if (!item.object.visible) continue;
      fitAttachment(this.garmentData[name].fit, this.source, item.positions);
      if (garment.slot === 'footwear') {
        for (const id of this.garmentData[name].refs) this.floor = Math.min(this.floor, item.positions[id * 3 + 1]);
      }
    }
    this.headSourceIds ??= [...new Set(this.data.refs)].filter(id => this.data.vertices[id][1] > 5.3);
    const headMin = [Infinity, Infinity, Infinity], headMax = [-Infinity, -Infinity, -Infinity];
    let bodyLeft = Infinity, bodyRight = -Infinity;
    for (const id of this.data.refs) {
      bodyLeft = Math.min(bodyLeft, this.source[id * 3]);
      bodyRight = Math.max(bodyRight, this.source[id * 3]);
    }
    for (const id of this.headSourceIds) for (let axis = 0; axis < 3; axis++) {
      headMin[axis] = Math.min(headMin[axis], this.source[id * 3 + axis]);
      headMax[axis] = Math.max(headMax[axis], this.source[id * 3 + axis]);
    }
    const previousWidth = this.bodyWidth;
    this.bodyWidth = (bodyRight - bodyLeft) * this.scale;
    this.headFrame = {
      center: [(headMin[0] + headMax[0]) * this.scale / 2, ((headMin[1] + headMax[1]) / 2 - this.floor) * this.scale + PODIUM_TOP, (headMin[2] + headMax[2]) * this.scale / 2],
      width: (headMax[0] - headMin[0]) * this.scale,
      height: (headMax[1] - headMin[1]) * this.scale,
      front: headMax[2] * this.scale,
    };
    const previousHeight = this.height;
    this.height = state.height / 100;
    if (robot) {
      for (const [key, variants] of Object.entries(this.robotVariants)) {
        for (const [name, object] of Object.entries(variants)) object.visible = state[key] === name;
      }
      this.neckIds ??= this.data.refs.filter(id => {
        const v = this.data.vertices[id];
        return v[1] > 5.12 && v[1] < 5.37 && Math.abs(v[0]) < .55;
      });
      this.neckCenter = [0, 0, 0];
      for (const id of this.neckIds) for (let a = 0; a < 3; a++) this.neckCenter[a] += this.source[id * 3 + a] / this.neckIds.length;
      this.neckCut = (this.neckCenter[1] - this.floor) * this.scale + PODIUM_TOP;
    }
    this.updateBodyGroups(state);
    this.updateMesh(this.body, this.data, this.source);
    this.skinTint.value.set(state.skin);
    const tattooKey = [state.tattoo, state.tattooPlace, state.tattooSize].join(':');
    if (this.lastTattoo !== tattooKey) {
      if (!this.worldAvatar || state.tattoo !== 'none') paintTattooAtlas(this.data, state, this.tattooCanvas);
      this.tattooTexture.needsUpdate = true;
      this.lastTattoo = tattooKey;
    }
    this.tattooUniforms.tattooInk.value.set(state.tattooColor);
    this.tattooUniforms.tattooStrength.value = state.tattoo === 'none' ? 0 : state.tattooOpacity / 100;
    this.skinMaterial.color.set(state.skin);this.earFurUniforms.felineActive.value=state.head==='felinid'?1:0;this.earFurUniforms.furTint.value.set(state.hair);
    this.suitTints.top.value.set(state.kit==='guard'?'#48544c':state.topColor);
    this.suitTints.bottom.value.set(state.kit==='guard'?'#48544c':state.bottomColor);
    for (const [name, item] of Object.entries(this.garments)) {
      if (item.object.visible) this.updateMesh(item.object, this.garmentData[name], item.positions);
    }
    this.eyeTint.value.set(state.eyes);this.eyeMaterial.map=this.textures[state.head==='felinid'?'eyes-felinid':'eyes'];
    this.eyes.visible = !robot;
    fitAttachment(this.data.eyes.fit, this.source, this.eyePositions);
    this.updateMesh(this.eyes, this.data.eyes, this.eyePositions);
    // Hair uses the same scalp/body morphs but not the elongated ear pinnae.
    // Otherwise ear targets pull sideburns into long ribbons across the ears.
    const hairSource=state.head==='felinid'?deformSource(this.data,{...state,head:'human'}):this.source;
    for (const [name, {object, positions}] of Object.entries(this.hairs)) {
      object.visible = !robot && (state.kit!=='enginseer'||state.head==='felinid') && name === state.hairstyle;
      object.material.color.set(state.hair);
      if (object.visible) {
        fitAttachment(this.hairData[name].fit, hairSource, positions);
        this.updateMesh(object, this.hairData[name], positions);
      }
    }
    this.updateFelineTail(state);
    this.robot.visible = robot;
    if (robot) {
      // The collar follows the authored neck cut and the current stature.
      const center = this.neckCenter;
      this.robot.position.set(center[0] * this.scale, (center[1] - this.floor) * this.scale + PODIUM_TOP - .012, center[2] * this.scale);
      this.robot.scale.setScalar(this.height / 1.68);
      this.robotMetal.color.set(state.metal);
      this.robotMetal.metalness = state.metalType === 'ceramic' ? .05 : .85;
      this.robotMetal.roughness = state.metalType === 'brushed' ? .54 : state.metalType === 'ceramic' ? .23 : .27;
      this.robotGlow.color.set(state.glow);
      this.robotGlow.emissive.set(state.glow);
    }
    if (this.worldAvatar) return;
    if(this.costumeFactory && state.kit!=='none') this.costumePreview=this.costumeFactory(this,state.kit);
    const light = LIGHTS[state.light];
    this.keyLight.color.set(light.key);
    this.keyLight.intensity = light.intensity;
    this.fillLight.color.set(light.fill);
    this.rimLight.color.set(light.rim);
    this.scene.fog.color.set(light.background);
    this.mount.style.background = `radial-gradient(ellipse at 50% 40%, ${light.background}, transparent 72%)`;
    if (this.viewMode === 'body' && (previousHeight !== this.height || previousWidth !== this.bodyWidth)) this.view('body');
    if (this.viewMode === 'face') this.view('face');
    this.dirty = true;
  }

  view(name) {
    this.viewMode = name === 'reset' ? 'body' : name;
    const height = this.height ?? 1.68;
    if (name === 'face') {
      const frame = this.headFrame;
      if (frame) {
        const distance = Math.max(frame.height, frame.width / this.camera.aspect) / (2 * Math.tan(Math.PI / 12)) * 1.25;
        this.controls.maxDistance = Math.max(7, distance * 1.5);
        this.controls.target.set(...frame.center);
        this.camera.position.set(frame.center[0] + .025, frame.center[1] + .015, frame.front + distance);
      }
    } else if (name === 'front') {
      const distance = this.camera.position.distanceTo(this.controls.target);
      this.camera.position.copy(this.controls.target).add(new THREE.Vector3(0, .03, distance));
    } else if (name === 'side') {
      const distance = this.camera.position.distanceTo(this.controls.target);
      this.camera.position.copy(this.controls.target).add(new THREE.Vector3(distance, .03, 0));
    } else if (name === 'back') {
      const distance = this.camera.position.distanceTo(this.controls.target);
      this.camera.position.copy(this.controls.target).add(new THREE.Vector3(0, .03, -distance));
    } else {
      this.controls.target.set(0, height * .51 + PODIUM_TOP, .025);
      // Fit both the full stature and outstretched arms on narrow viewports.
      const distance = Math.max(height * Math.max(2.35, 1.3 / this.camera.aspect), (this.bodyWidth ?? 1) * .62 / (Math.tan(Math.PI / 12) * this.camera.aspect));
      this.controls.maxDistance = Math.max(7, distance * 1.5);
      this.camera.position.set(.18, height * .61 + PODIUM_TOP, distance);
    }
    this.controls.update();
    this.dirty = true;
  }

  handleKey(event) {
    const direction = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const spherical = new THREE.Spherical().setFromVector3(direction);
    let handled = true;
    if (event.shiftKey && event.key.startsWith('Arrow')) {
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0).multiplyScalar(.025);
      const offset = event.key === 'ArrowLeft' ? right.negate()
        : event.key === 'ArrowRight' ? right : new THREE.Vector3(0, event.key === 'ArrowUp' ? .025 : -.025, 0);
      this.camera.position.add(offset);
      this.controls.target.add(offset);
    } else {
      if (event.key === 'ArrowLeft') spherical.theta -= .08;
      else if (event.key === 'ArrowRight') spherical.theta += .08;
      else if (event.key === 'ArrowUp') spherical.phi -= .06;
      else if (event.key === 'ArrowDown') spherical.phi += .06;
      else if (event.key === '+' || event.key === '=') spherical.radius *= .9;
      else if (event.key === '-') spherical.radius *= 1.1;
      else if (event.key === 'Home') this.view('reset');
      else handled = false;
      if (handled && event.key !== 'Home') {
        spherical.radius = THREE.MathUtils.clamp(spherical.radius, this.controls.minDistance, this.controls.maxDistance);
        spherical.phi = THREE.MathUtils.clamp(spherical.phi, this.controls.minPolarAngle, this.controls.maxPolarAngle);
        this.camera.position.copy(this.controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
      }
    }
    if (handled) {
      if (event.key !== 'Home') this.viewMode = null;
      event.preventDefault(); this.controls.update(); this.dirty = true;
    }
  }

  resize() {
    const {width, height} = this.mount.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (this.viewMode === 'body') this.view('body');
    this.dirty = true;
  }

  async png() {
    if (this.pendingState) { this.apply(this.pendingState); this.pendingState = null; }
    const renderer = this.renderer;
    const size = renderer.getSize(new THREE.Vector2());
    const pixelRatio = renderer.getPixelRatio();
    const background = this.scene.background;
    const width = 2048;
    const height = Math.round(width * size.y / size.x);
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      this.scene.background = new THREE.Color(LIGHTS[this.currentState.light].background);
      renderer.render(this.scene, this.camera);
      return await new Promise((resolve, reject) => renderer.domElement.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('Браузер не создал PNG. Повторите попытку.'));
      }, 'image/png'));
    } finally {
      this.scene.background = background;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(size.x, size.y, false);
      this.dirty = true;
    }
  }

  dispose() {
    this.costumePreview?.dispose(); this.costumePreview=null;
    if (this.disposed) return;
    this.disposed = true;
    if (this.worldAvatar) {
      this.character.removeFromParent();
      const geometries = new Set(), materials = new Set();
      this.character.traverse(o => { if (o.geometry) geometries.add(o.geometry); if (o.material) for (const m of [o.material].flat()) materials.add(m); });
      for (const g of geometries) g.dispose(); for (const m of materials) m.dispose();
      for (const t of this.loadedTextures ?? []) t.dispose();
      return;
    }
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    this.renderer.domElement.removeEventListener('keydown', this.keyboard);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLost);
    const geometries = new Set(), materials = new Set();
    this.scene.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) for (const material of [object.material].flat()) materials.add(material);
    });
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of this.loadedTextures ?? []) t.dispose();
    this.environment.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

