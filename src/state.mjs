// Natural mode uses conservative weights; grotesque mode extrapolates the same
// authored targets. Stored slider positions survive switching between modes.
export const BODY_FIELDS = [
  {key: 'height', label: 'Рост', min: 158, max: 184, initial: 168, unit: 'см', ends: ['Ниже', 'Выше']},
  {key: 'weight', label: 'Телосложение', limit: .42, ends: ['Лёгкое', 'Плотное']},
  {key: 'muscle', label: 'Мышечность', limit: .5, ends: ['Мягче', 'Рельефнее']},
  {key: 'shoulders', label: 'Ширина плеч', limit: .32, ends: ['Уже', 'Шире']},
  {key: 'chest', label: 'Объём груди', limit: .3, ends: ['Меньше', 'Больше']},
  {key: 'waist', label: 'Талия', limit: .28, ends: ['Уже', 'Шире']},
  {key: 'hips', label: 'Ширина бёдер', limit: .32, ends: ['Уже', 'Шире']},
  {key: 'arms', label: 'Длина рук', limit: .24, ends: ['Короче', 'Длиннее']},
  {key: 'legs', label: 'Длина ног', limit: .23, ends: ['Короче', 'Длиннее']},
];
export const FACE_FIELDS = [
  {key: 'headWidth', label: 'Ширина лица', limit: .22},
  {key: 'headHeight', label: 'Высота лица', limit: .2},
  {key: 'cheeks', label: 'Скулы', limit: .35},
  {key: 'jaw', label: 'Ширина челюсти', limit: .3},
  {key: 'chin', label: 'Высота подбородка', limit: .25},
  {key: 'eyeSize', label: 'Размер глаз', limit: .2},
  {key: 'eyeDistance', label: 'Расстояние между глазами', limit: .2},
  {key: 'eyeTilt', label: 'Наклон глаз', limit: .22},
  {key: 'noseWidth', label: 'Ширина носа', limit: .32},
  {key: 'noseLength', label: 'Длина носа', limit: .28},
  {key: 'mouthWidth', label: 'Ширина рта', limit: .3},
  {key: 'lips', label: 'Полнота губ', limit: .35},
  {key: 'headDepth', label: 'Глубина головы', limit: .25},
  {key: 'headOffset', label: 'Положение головы', limit: .2, ends: ['Назад', 'Вперёд']},
  {key: 'headFat', label: 'Полнота лица', limit: .3},
  {key: 'foreheadSlope', label: 'Выступ лба', limit: .3, ends: ['Назад', 'Вперёд']},
  {key: 'foreheadHeight', label: 'Высота лба', limit: .25},
  {key: 'cheekHollow', label: 'Впалость щёк', limit: .3},
  {key: 'chinProjection', label: 'Выступ подбородка', limit: .3},
  {key: 'jawForward', label: 'Выступ челюсти', limit: .3},
  {key: 'eyeHeight', label: 'Положение глаз', limit: .22, ends: ['Ниже', 'Выше']},
  {key: 'browHeight', label: 'Высота бровей', limit: .25, ends: ['Ниже', 'Выше']},
  {key: 'browTilt', label: 'Наклон бровей', limit: .3},
  {key: 'noseDepth', label: 'Выступ носа', limit: .3},
  {key: 'noseHeight', label: 'Положение носа', limit: .24, ends: ['Ниже', 'Выше']},
  {key: 'noseBridge', label: 'Горбинка носа', limit: .35},
  {key: 'nostrilWidth', label: 'Ширина ноздрей', limit: .3},
  {key: 'noseTip', label: 'Кончик носа', limit: .3, ends: ['Ниже', 'Выше']},
  {key: 'mouthHeight', label: 'Положение рта', limit: .23, ends: ['Ниже', 'Выше']},
  {key: 'mouthDepth', label: 'Выступ рта', limit: .3},
  {key: 'upperLip', label: 'Верхняя губа', limit: .3},
  {key: 'lowerLip', label: 'Нижняя губа', limit: .3},
  {key: 'smile', label: 'Уголки рта', limit: .28, ends: ['Ниже', 'Выше']},
  {key: 'earSize', label: 'Размер ушей', limit: .3},
  {key: 'earAngle', label: 'Разворот ушей', limit: .3},
  {key: 'earPoint', label: 'Форма ушей', limit: .4, ends: ['Круглые', 'Острые']},
];
export const FACE_GROUPS = [
  {label: 'ГОЛОВА И ЧЕЛЮСТЬ', keys: ['headWidth', 'headHeight', 'headDepth', 'headOffset', 'headFat', 'foreheadSlope', 'foreheadHeight', 'cheeks', 'cheekHollow', 'jaw', 'chin', 'chinProjection', 'jawForward']},
  {label: 'ГЛАЗА И БРОВИ', keys: ['eyeSize', 'eyeDistance', 'eyeTilt', 'eyeHeight', 'browHeight', 'browTilt']},
  {label: 'НОС', keys: ['noseWidth', 'noseLength', 'noseDepth', 'noseHeight', 'noseBridge', 'nostrilWidth', 'noseTip']},
  {label: 'РОТ И ГУБЫ', keys: ['mouthWidth', 'lips', 'mouthHeight', 'mouthDepth', 'upperLip', 'lowerLip', 'smile']},
  {label: 'УШИ', keys: ['earSize', 'earAngle', 'earPoint']},
];
export const DEFORMATION_FIELD = {key: 'deformationStrength', label: 'Сила деформаций', min: 1, max: 6, initial: 4, unit: '×', ends: ['Мягче', 'Сильнее']};
export const FELINID_FIELDS = [
  {key:'felineEars',label:'Размер кошачьих ушей',min:55,max:115,initial:82,unit:'%'},
  {key:'felineMuzzle',label:'Звериные черты мордочки',min:0,max:80,initial:15,unit:'%'},
  {key:'tailLength',label:'Длина хвоста',min:65,max:130,initial:100,unit:'%'}
];
export const FELINE_EARS = [['pointed','Острые'],['rounded','Округлые']];
export const ALL_FIELDS = [...BODY_FIELDS, ...FACE_FIELDS, DEFORMATION_FIELD,...FELINID_FIELDS];
export const FACE_PRESETS = {
  longnose: {label: 'Длинноносый', values: {noseDepth: 100, noseLength: 70, noseWidth: -60, headWidth: -60, cheeks: 65, chinProjection: 65}},
  grin: {label: 'Широкая улыбка', values: {mouthWidth: 100, lips: 85, smile: 70, jaw: 80, cheeks: -50, eyeSize: 70, eyeDistance: 50}},
  elf: {label: 'Эльф', values: {earPoint: 100, earSize: 35, headHeight: 70, headWidth: -60, cheeks: 65, jaw: -65, chinProjection: 20, eyeTilt: 60, noseWidth: -30}},
};
const CLOTH_COLORS = [['Исходный', '#ffffff'], ['Графит', '#657075'], ['Синий', '#7095bd'], ['Оливковый', '#82977a'], ['Бордовый', '#ae696b'], ['Лиловый', '#9681aa']];
export const HAIRSTYLES = [['none', 'Без волос'], ['short01', 'Короткая'], ['bob01', 'Каре'], ['ponytail01', 'Хвост'],
  ['bob02', 'Короткое каре'], ['afro01', 'Кудри'], ['short02', 'Пикси'], ['short03', 'Ёжик'], ['short04', 'Зачёс'], ['braid01', 'Коса'], ['long01', 'Длинные']];
export const ROBOT_OPTIONS = {
  robotShape: {label: 'Форма головы', items: [['oval', 'Овальная'], ['angular', 'Гранёная'], ['round', 'Круглая']]},
  robotEyes: {label: 'Глаза робота', items: [['slits', 'Прорези'], ['round', 'Линзы'], ['visor', 'Световой визор']]},
  robotEars: {label: 'Боковые модули', items: [['rings', 'Кольца'], ['antennas', 'Антенны'], ['horns', 'Рожки'], ['none', 'Без модулей']]},
  robotMouth: {label: 'Нижняя панель', items: [['vents', 'Вентиляция'], ['grille', 'Решётка'], ['smooth', 'Гладкая']]},
};
export const TATTOOS = [['none', 'Без татуировок'], ['bolt', 'Молния'], ['runes', 'Руны'], ['circuit', 'Киберсхема'], ['stripes', 'Полосы'], ['stars', 'Звёзды']];
export const TATTOO_PLACES = [['face', 'Лицо'], ['shoulder', 'Плечо'], ['forearm', 'Предплечье'], ['chest', 'Грудь'], ['back', 'Спина']];
export const TATTOO_FIELDS = [
  {key: 'tattooSize', label: 'Размер рисунка', min: 60, max: 140, initial: 100, unit: '%'},
  {key: 'tattooOpacity', label: 'Насыщенность чернил', min: 20, max: 100, initial: 85, unit: '%'},
];
export const COLORS = {
  tattooColor: [['Графит', '#17201e'], ['Кобальт', '#254c88'], ['Бордовый', '#733d48'], ['Бирюзовый', '#286e68'], ['Золотой', '#98723b']],
  topColor: CLOTH_COLORS, bottomColor: CLOTH_COLORS, footwearColor: CLOTH_COLORS,
  skin: [['Фарфор', '#fff5eb'], ['Светлый', '#eed7c1'], ['Золотистый', '#dbb18c'], ['Оливковый', '#ba9b77'], ['Смуглый', '#997354'], ['Тёмный', '#64432f']],
  eyes: [['Ледяной', '#accad6'], ['Серый', '#b4b8b1'], ['Зелёный', '#88ad7d'], ['Янтарный', '#d4b66b'], ['Карий', '#9c7551'], ['Голубой', '#82b3e0']],
  hair: [['Обсидиан', '#363331'], ['Каштан', '#96724e'], ['Медный', '#d08a4c'], ['Пепельный', '#b7aea0'], ['Светлый', '#f0d5a0'], ['Серебро', '#ede8dc']],
  metal: [['Титан', '#a4b1b3'], ['Обсидиан', '#323e42'], ['Золото', '#c6a367'], ['Медь', '#b77f63'], ['Керамика', '#e4e1d5']],
  glow: [['Ледяной', '#a4e8df'], ['Янтарный', '#ffd286'], ['Синий', '#83b4ff'], ['Лиловый', '#d7a0ff'], ['Алый', '#ff7d6e']],
};
export const DEFAULTS = Object.freeze({
  ...Object.fromEntries([...ALL_FIELDS, ...TATTOO_FIELDS].map(f => [f.key, f.initial ?? 0])),
  bodyType: 'female', kit: 'none', deformationMode: 'natural',
  robotShape: 'oval', robotEyes: 'slits', robotEars: 'rings', robotMouth: 'vents',
  tattoo: 'none', tattooPlace: 'face', tattooColor: '#17201e',
  felineEarType:'pointed', head: 'human', skin: '#fff5eb', eyes: '#88ad7d', hair: '#96724e', hairstyle: 'ponytail01',
  metal: '#a4b1b3', glow: '#a4e8df', metalType: 'titanium', light: 'studio',
  top: 'suit', bottom: 'suit', footwear: 'none', topColor: '#ffffff', bottomColor: '#ffffff', footwearColor: '#ffffff',
});
export const WARDROBE = {
  top: {label: 'Верх', color: 'topColor', items: [['suit', 'Боди-костюм'], ['casualTop', 'Футболка'], ['sportTop', 'Спортивный топ'], ['classicTop', 'Блузка'], ['maleCasualTop', 'Футболка II'], ['maleCoatTop', 'Куртка'], ['maleFormalTop', 'Пиджак'], ['none', 'Без верха']]},
  bottom: {label: 'Низ', color: 'bottomColor', items: [['suit', 'Легинсы костюма'], ['casualBottom', 'Джинсы'], ['sportBottom', 'Спортивные брюки'], ['classicBottom', 'Юбка'], ['maleCasualBottom', 'Джинсы II'], ['maleCoatBottom', 'Рабочие джинсы'], ['maleFormalBottom', 'Костюмные брюки'], ['none', 'Без низа']]},
  footwear: {label: 'Обувь', color: 'footwearColor', items: [['none', 'Без обуви'], ['leatherShoes', 'Туфли'], ['boots', 'Ботинки']]},
};
export const BODY_TYPES = [['female', 'Женское'], ['male', 'Мужское']];
export const KITS = [['none','Без снаряжения'],['prefect','Префект'],['merchant','Торговец'],['guard','Страж'],['enginseer','Техноадепт'],['worker','Рабочий']];
export const GARMENTS = {
  hiveOfficerMale: {slot:'kit',texture:'hiveOfficerMale',normal:'hiveOfficerMale-normal'},
  hiveOfficerFemale: {slot:'kit',texture:'hiveOfficerFemale',normal:'hiveOfficerFemale-normal'},
  hiveGuardBase: {slot:'kit',texture:'hiveGuardBase',normal:'hiveGuardBase-normal',rough:'hiveGuardBase-rough',metal:'hiveGuardBase-metal',roughness:1,metalness:.8},
  hiveGuard: {slot:'kit',texture:'hiveGuard',metalness:.43,roughness:.55},
  hiveHood: {slot:'kit',texture:'hiveRobe',normal:'hiveRobe-normal'},
  hiveHoodDown: {slot:'kit',texture:'hiveRobe',normal:'hiveRobe-normal'},
  hiveRobe: {slot:'kit',texture:'hiveRobe',normal:'hiveRobe-normal'},
  hiveTrader: {slot:'kit',texture:'hiveTrader'},
  hiveWorker: {slot:'kit',texture:'hiveWorker',normal:'hiveWorker-normal'},
  maleCasualTop: {slot:'top', texture:'maleCasual', normal:'maleCasual-normal', ao:'maleCasual-ao'},
  maleCasualBottom: {slot:'bottom', texture:'maleCasual', normal:'maleCasual-normal', ao:'maleCasual-ao', coversSocks:true},
  maleCoatTop: {slot:'top', texture:'maleCoat', normal:'maleCoat-normal', ao:'maleCoat-ao'},
  maleCoatBottom: {slot:'bottom', texture:'maleCoat', normal:'maleCoat-normal', ao:'maleCoat-ao', coversSocks:true},
  maleFormalTop: {slot:'top', texture:'maleFormal'},
  maleFormalBottom: {slot:'bottom', texture:'maleFormal', coversSocks:true},
  casualTop: {slot: 'top', texture: 'casual', normal: 'casual-normal'},
  casualBottom: {slot: 'bottom', texture: 'casual', normal: 'casual-normal', coversSocks: true},
  sportTop: {slot: 'top', texture: 'sport', normal: 'sport-normal'},
  sportBottom: {slot: 'bottom', texture: 'sport', normal: 'sport-normal', coversSocks: true},
  classicTop: {slot: 'top', texture: 'classic', normal: 'classic-normal'},
  classicBottom: {slot: 'bottom', texture: 'classic', normal: 'classic-normal'},
  leatherShoes: {slot: 'footwear', texture: 'leatherShoes'},
  boots: {slot: 'footwear', texture: 'boots'},
};
export const OUTFITS = {
  suit: {label: 'Костюм', top: 'suit', bottom: 'suit', footwear: 'none'},
  casual: {label: 'Повседневный', top: 'casualTop', bottom: 'casualBottom', footwear: 'boots'},
  sport: {label: 'Спортивный', top: 'sportTop', bottom: 'sportBottom', footwear: 'boots'},
  classic: {label: 'Классический', top: 'classicTop', bottom: 'classicBottom', footwear: 'leatherShoes'},
  maleCasual: {label:'Футболка и джинсы', top:'maleCasualTop',bottom:'maleCasualBottom',footwear:'boots'},
  maleCoat: {label:'Куртка и джинсы', top:'maleCoatTop',bottom:'maleCoatBottom',footwear:'boots'},
  maleFormal: {label:'Строгий костюм', top:'maleFormalTop',bottom:'maleFormalBottom',footwear:'leatherShoes'},
  nude: {label: 'Без одежды', top: 'none', bottom: 'none', footwear: 'none'},
};
export function applyOutfit(state, name) {
  if (!Object.hasOwn(OUTFITS, name)) return false;
  for (const slot of Object.keys(WARDROBE)) state[slot] = OUTFITS[name][slot];
  state.kit = 'none';
  return true;
}
// A role is a complete, authored clothing ensemble, not additional virtual
// clothes floating over the existing garment. The normal wardrobe stays
// untouched when a player deselects a kit.
export function selectedGarments(state) {
  let names;
  const shoes=state.footwear==='none'?'boots':state.footwear;
  switch(state.kit){
    case 'prefect': names=[state.bodyType==='male'?'hiveOfficerMale':'hiveOfficerFemale','leatherShoes'];break;
    case 'guard': names=['hiveGuardBase','hiveGuard'];break;
    case 'enginseer': names=['hiveRobe',state.head!=='human'?'hiveHoodDown':'hiveHood',shoes];break;
    case 'worker': names=['hiveWorker',shoes];break;
    case 'merchant': names=['hiveTrader',state.bodyType==='male'?'maleCoatBottom':'casualBottom',shoes];break;
    default: names=Object.keys(WARDROBE).map(slot=>state[slot]);
  }
  return names.filter(name=>Object.hasOwn(GARMENTS,name));
}
export function socksCovered(state) {
  return state.kit!=='none' && !!state.kit || state.bottom === 'suit' || !!GARMENTS[state.bottom]?.coversSocks;
}
export function bodyMaterialGroups(data, state, garments) {
  const hidden = new Set(selectedGarments(state).flatMap(name => GARMENTS[name].slot === 'footwear' && socksCovered(state)
    ? garments[name].withoutSocksMask : garments[name].bodyMask));
  const groups = [[], [], []]; // Skin, textured suit top, textured suit bottom.
  for (let i = 0; i < data.indices.length; i += 3) {
    const face = data.indices.slice(i, i + 3);
    const sourceIds = face.map(id => data.refs[id]);
    if (sourceIds.every(id => hidden.has(id))) continue;
    const y = sourceIds.reduce((sum, id) => sum + data.vertices[id][1], 0) / 3;
    if (state.head === 'robot' && y > 5.25) continue;
    const plain=!state.kit||state.kit==='none';
    const group = y > .8 ? ((plain&&state.top==='suit')?1:0) : ((plain&&state.bottom==='suit')?2:0);
    groups[group].push(...face);
  }
  return groups;
}
export const PRESETS = {
  balanced: {},
  athletic: {height: 174, weight: 12, muscle: 65, shoulders: 35, waist: -15, hips: -8, legs: 12},
  slender: {height: 172, weight: -45, muscle: -12, shoulders: -20, waist: -28, hips: -12, legs: 32},
};
export function initialState() { return {...DEFAULTS}; }
export function applyFacePreset(state, name) {
  if (!Object.hasOwn(FACE_PRESETS, name)) return false;
  for (const field of FACE_FIELDS) state[field.key] = DEFAULTS[field.key];
  Object.assign(state, FACE_PRESETS[name].values, {head: state.head==='felinid'?'felinid':'human', deformationMode: 'extreme', deformationStrength: 6});
  return true;
}
export function setParameter(state, key, value) {
  const field = [...ALL_FIELDS, ...TATTOO_FIELDS].find(f => f.key === key);
  if (field) {
    if (!Number.isFinite(Number(value))) return false;
    state[key] = Math.max(field.min ?? -100, Math.min(field.max ?? 100, Number(value)));
    return true;
  }
  const options = {
    bodyType: BODY_TYPES.map(([key])=>key), kit: KITS.map(([key])=>key),
    deformationMode: ['natural', 'extreme'],
    ...Object.fromEntries(Object.entries(WARDROBE).map(([key, slot]) => [key, slot.items.map(([value]) => value)])),
    ...Object.fromEntries(Object.entries(ROBOT_OPTIONS).map(([key, option]) => [key, option.items.map(([value]) => value)])),
    tattoo: TATTOOS.map(([key]) => key), tattooPlace: TATTOO_PLACES.map(([key]) => key),
    head: ['human', 'robot','felinid'], felineEarType:FELINE_EARS.map(([k])=>k), hairstyle: HAIRSTYLES.map(([key]) => key),
    metalType: ['titanium', 'ceramic', 'brushed'], light: ['studio', 'warm', 'cool'],
  };
  if (Object.hasOwn(options, key) && options[key].includes(value)
    || Object.hasOwn(COLORS, key) && COLORS[key].some(([, color]) => color === value)) {
    state[key] = value;
    return true;
  }
  return false;
}
export function resetSection(state, section) {
  const keys = section === 'body' ? [...BODY_FIELDS.map(f => f.key),'tailLength']
    : section === 'face' ? (state.head === 'robot' ? ['metal', 'glow', 'metalType', ...Object.keys(ROBOT_OPTIONS)] : [...FACE_FIELDS.map(f => f.key),'felineEars','felineMuzzle','felineEarType'])
    : section === 'tattoo' ? ['tattoo', 'tattooPlace', 'tattooColor', ...TATTOO_FIELDS.map(f => f.key)]
    : section === 'wardrobe' ? ['kit','top', 'bottom', 'footwear', 'topColor', 'bottomColor', 'footwearColor']
    : ['skin', 'eyes', 'hair', 'hairstyle', 'metal', 'glow', 'metalType'];
  for (const key of keys) state[key] = DEFAULTS[key];
}
export function applyPreset(state, name) {
  if (!Object.hasOwn(PRESETS, name)) return;
  for (const field of BODY_FIELDS) state[field.key] = DEFAULTS[field.key];
  Object.assign(state, PRESETS[name]);
}
export function randomize(state, random = Math.random) {
  for (const f of [...BODY_FIELDS, ...FACE_FIELDS]) {
    state[f.key] = f.key === 'height' ? 162 + Math.round(random() * 16) : Math.round((random() - .5) * 100);
  }
  for (const key of ['skin', 'eyes', 'hair', 'metal', 'glow']) {
    state[key] = COLORS[key][Math.floor(random() * COLORS[key].length)][1];
  }
  state.hairstyle = HAIRSTYLES[Math.floor(random() * HAIRSTYLES.length)][0];
  if (state.head === 'robot') {
    for (const [key, option] of Object.entries(ROBOT_OPTIONS)) state[key] = option.items[Math.floor(random() * option.items.length)][0];
  }
}
export function deformationScale(state) { return state.deformationMode === 'extreme' ? state.deformationStrength : 1; }
export function sliderWeight(field, state) { return state[field.key] / 100 * field.limit * deformationScale(state); }
export function macroWeights(value) {
  value = Math.max(-1, Math.min(1, value));
  return [Math.max(0, -value), 1 - Math.abs(value), Math.max(0, value)];
}
export function addSparse(vertices, deltas, weight) {
  if (!weight) return;
  for (let i = 0; i < deltas.length; i += 4) {
    const offset = deltas[i] * 3;
    vertices[offset] += deltas[i + 1] * weight;
    vertices[offset + 1] += deltas[i + 2] * weight;
    vertices[offset + 2] += deltas[i + 3] * weight;
  }
}
export function deformSource(data, state, destination = new Float32Array(data.vertices.length * 3)) {
  for (let i = 0; i < data.vertices.length; i++) destination.set(data.vertices[i], i * 3);
  const male = state.bodyType === 'male';
  if (male && !data.male) throw new Error('Missing adult male morphology');
  if (male) addSparse(destination,data.male.baseDelta,1);
  const macroTargets = male ? data.male.macroTargets : data.macroTargets;
  const names = ['min', 'average', 'max'];
  const muscle = sliderWeight(BODY_FIELDS.find(f => f.key === 'muscle'), state);
  const weight = sliderWeight(BODY_FIELDS.find(f => f.key === 'weight'), state);
  const muscles = macroWeights(muscle);
  const weights = macroWeights(weight);
  names.forEach((m, i) => names.forEach((w, j) => {
    addSparse(destination, macroTargets[`${m}muscle-${w}weight`], muscles[i] * weights[j]);
  }));
  // Beyond the authored grid, extrapolate each axis linearly. This avoids
  // multiplying negative interpolation weights into explosive cross terms.
  if (Math.abs(muscle) > 1) addSparse(destination, macroTargets[`${muscle < 0 ? 'min' : 'max'}muscle-averageweight`], Math.abs(muscle) - 1);
  if (Math.abs(weight) > 1) addSparse(destination, macroTargets[`averagemuscle-${weight < 0 ? 'min' : 'max'}weight`], Math.abs(weight) - 1);
  for (const f of [...BODY_FIELDS, ...(state.head !== 'robot' ? FACE_FIELDS : [])]) {
    const targets = male && f.key === 'chest' ? data.male.chestTargets : data.targets[f.key];
    if (!targets) continue;
    const weight = sliderWeight(f, state);
    addSparse(destination, targets[weight < 0 ? 0 : 1], Math.abs(weight));
  }
  if(state.head==='felinid'){
    if(!data.felinid)throw new Error('Missing felinid morphology');
    addSparse(destination,data.felinid[state.felineEarType]||data.felinid.pointed,state.felineEars/100);
    addSparse(destination,data.felinid.muzzle,state.felineMuzzle/100);
  }
  return destination;
}
// MakeHuman attachment records use three base vertices, barycentric weights and
// an authored offset, scaled by distances between designated landmark pairs.
export function fitAttachment(fit, source, destination) {
  const scales = ['x', 'y', 'z'].map((axis, i) => {
    const record = fit.scales[axis];
    return record ? Math.abs(source[record[0] * 3 + i] - source[record[1] * 3 + i]) / record[2] : 1;
  });
  for (let i = 0; i < fit.rows.length; i++) {
    const r = fit.rows[i];
    for (let axis = 0; axis < 3; axis++) {
      destination[i * 3 + axis] = source[r[0] * 3 + axis] * r[3]
        + source[r[1] * 3 + axis] * r[4] + source[r[2] * 3 + axis] * r[5]
        + r[6 + axis] * scales[axis];
    }
  }
  return destination;
}


// Keep the editor’s validated appearance, including each wardrobe slot.
export function gameAppearance(input) {
  const state = initialState();
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    for (const key of Object.keys(DEFAULTS)) if (Object.hasOwn(input,key) && (typeof input[key] === 'number' || typeof input[key] === 'string')) setParameter(state,key,input[key]);
  }
  return state;
}
