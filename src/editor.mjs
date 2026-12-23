import {CharacterScene} from './scene.mjs';
import {gameAppearance, BODY_FIELDS, FACE_FIELDS, FACE_GROUPS, FACE_PRESETS, ALL_FIELDS, DEFORMATION_FIELD, TATTOO_FIELDS, TATTOOS, TATTOO_PLACES, HAIRSTYLES, ROBOT_OPTIONS, COLORS, DEFAULTS, WARDROBE, OUTFITS, BODY_TYPES, KITS, FELINID_FIELDS,FELINE_EARS, initialState, setParameter, resetSection, applyPreset, applyFacePreset, applyOutfit, randomize} from './state.mjs';
import {assetUrl} from './assets.mjs';
import {AppearanceHistory} from './history.mjs';

const gameMode = location.pathname.startsWith("/atelier/") && new URLSearchParams(location.search).get("game") === "1";
const state = initialState();
if(gameMode) {try {Object.assign(state,gameAppearance(JSON.parse(sessionStorage.getItem("hive.appearance.v1") || "null")));} catch {}}
const history = new AppearanceHistory(state);
let scene;
let ready = false;
let section = 'body';
let exporting = false;
const $ = id => document.getElementById(id);
const status = text => { $('status').textContent = text; };
const TITLES = {body: 'ПРОПОРЦИИ ТЕЛА', face: 'ЧЕРТЫ ЛИЦА', style: 'ПРИЧЁСКИ И ЦВЕТА', tattoo: 'ТАТУИРОВКИ', wardrobe: 'ОДЕЖДА И ОБУВЬ'};

function range(field) {
  const min = field.min ?? -100, max = field.max ?? 100;
  const value = state[field.key];
  const ends = field.ends ?? ['Меньше', 'Больше'];
  return `<div class="atelier__field"><div class="atelier__field-heading"><label for="control-${field.key}">${field.label}</label><output for="control-${field.key}" id="value-${field.key}">${value}${field.unit ? ' ' + field.unit : ''}</output></div><input class="atelier__range" id="control-${field.key}" type="range" min="${min}" max="${max}" step="1" value="${value}" data-parameter="${field.key}" style="--fill:${(value - min) / (max - min) * 100}%" /><div class="atelier__range-ends" aria-hidden="true"><span>${ends[0]}</span><span>${ends[1]}</span></div></div>`;
}
function title(text) { return `<h3 class="atelier__group-title">${text}</h3>`; }
function palette(key, label) {
  return `<span class="atelier__color-label" id="label-${key}">${label}</span><div class="atelier__swatches" role="group" aria-labelledby="label-${key}">${COLORS[key].map(([name, color]) => `<button type="button" class="atelier__swatch" style="--swatch:${color}" data-parameter="${key}" data-value="${color}" aria-label="${label}: ${name}" title="${name}" aria-pressed="${state[key] === color}"></button>`).join('')}</div>`;
}
function choices(key, label, items) {
  return `<span class="atelier__color-label" id="label-${key}">${label}</span><div class="atelier__choice-grid" role="group" aria-labelledby="label-${key}">${items.map(([value, name]) => `<button type="button" class="atelier__choice" data-parameter="${key}" data-value="${value}" aria-pressed="${state[key] === value}">${name}</button>`).join('')}</div>`;
}
function robotControls() {
  return title('СИНТЕТИЧЕСКОЕ ЛИЦО') + '<p class="atelier__panel-note">Механическая оболочка, утопленный визор и световые акценты. Человеческие черты сохранены — к ним можно вернуться.</p>'
    + Object.entries(ROBOT_OPTIONS).map(([key, option]) => choices(key, option.label, option.items)).join('')
    + title('МАТЕРИАЛЫ')
    + choices('metalType', 'Покрытие', [['titanium', 'Полированный титан'], ['brushed', 'Матовый металл'], ['ceramic', 'Керамика']])
    + palette('metal', 'Цвет оболочки') + palette('glow', 'Свечение визора');
}
function hairChoices() {
  return '<div class="atelier__hair-grid" role="group" aria-label="Причёска">' + HAIRSTYLES.map(([key, name]) =>
    `<button type="button" class="atelier__hair-choice" data-parameter="hairstyle" data-value="${key}" aria-pressed="${state.hairstyle === key}">${key === 'none'
      ? '<span class="atelier__hair-empty" aria-hidden="true">◎</span>' : `<img src="${assetUrl(key + '-preview.webp')}" alt="" width="70" height="70" />`}<span>${name}</span></button>`).join('') + '</div>';
}
function renderTattoo() {
  $('panel-tattoo').innerHTML = title('РИСУНОК') + choices('tattoo', 'Татуировка', TATTOOS)
    + (state.tattoo === 'none' ? '<p class="atelier__panel-note">Выберите рисунок, затем место и цвет. Одежда закрывает татуировки на теле.</p>'
      : choices('tattooPlace', 'Расположение', TATTOO_PLACES) + palette('tattooColor', 'Цвет чернил')
        + TATTOO_FIELDS.map(range).join('')
        + (state.head === 'robot' && state.tattooPlace === 'face' ? '<p class="atelier__panel-note">Для татуировки на лице выберите человеческую голову. Для синтетика доступны татуировки на теле.</p>' : ''));
  for (const control of $('panel-tattoo').querySelectorAll('input, button')) control.disabled = !ready || exporting;
}
function renderWardrobe() {
  const colorLabels = {top: 'Цвет верха', bottom: 'Цвет низа', footwear: 'Цвет обуви'};
  $('panel-wardrobe').innerHTML = title('ГОТОВЫЕ КОМПЛЕКТЫ')
    + '<div class="atelier__choice-grid" role="group" aria-label="Готовые комплекты">'
    + Object.entries(OUTFITS).map(([key, outfit]) => `<button type="button" class="atelier__choice" data-outfit="${key}" aria-pressed="${state.kit === 'none' && Object.keys(WARDROBE).every(slot => outfit[slot] === state[slot])}">${outfit.label}</button>`).join('') + '</div>'
    + (gameMode ? title('СНАРЯЖЕНИЕ УЛЬЯ') + choices('kit','Комплект',KITS) : '')
    + Object.entries(WARDROBE).map(([key, slot]) => title(slot.label.toUpperCase()) + choices(key, slot.label, slot.items)
      + (state[key] !== 'none' ? palette(slot.color, colorLabels[key]) : '')).join('');
  for (const button of $('panel-wardrobe').querySelectorAll('button')) button.disabled = !ready || exporting;
}
function renderPanels() {
  $('deformation-controls').innerHTML = choices('deformationMode', 'Диапазон пластики', [['natural', 'Естественный'], ['extreme', 'Гротеск']])
    + (state.deformationMode === 'extreme' ? range(DEFORMATION_FIELD) + '<p class="atelier__deformation-note">Свободная пластика лица и тела. В крайних значениях формы могут пересекаться.</p>' : '');
  $('panel-body').innerHTML = title('СИЛУЭТ') + choices('bodyType','Тип тела',BODY_TYPES) + BODY_FIELDS.slice(0, 3).map(range).join('')
    + title('ПРОПОРЦИИ') + BODY_FIELDS.slice(3).map(range).join('') + (state.head==='felinid'?title('ХВОСТ')+range(FELINID_FIELDS[2]):'');
  $('panel-face').innerHTML = state.head === 'robot' ? robotControls()
    : (state.head==='felinid'?title('ФЕЛИНИД')+choices('felineEarType','Форма ушей',FELINE_EARS)+FELINID_FIELDS.slice(0,2).map(range).join(''):'') + (state.deformationMode === 'extreme' ? title('ГРОТЕСКНЫЕ ОБРАЗЫ')
      + '<div class="atelier__choice-grid" role="group" aria-label="Гротескные образы">'
      + Object.entries(FACE_PRESETS).map(([key, preset]) => `<button type="button" class="atelier__choice" data-face-preset="${key}">${preset.label}</button>`).join('') + '</div>' : '')
      + FACE_GROUPS.map(group => title(group.label) + group.keys.map(key => range(FACE_FIELDS.find(f => f.key === key))).join('')).join('');
  $('panel-style').innerHTML = state.head !== 'robot' ? title('ПРИЧЁСКИ') + hairChoices() + palette('hair', 'Цвет волос')
    + title('КОЖА И ГЛАЗА') + palette('skin', 'Оттенок кожи') + palette('eyes', 'Цвет глаз')
    : title('КОЖА') + palette('skin', 'Оттенок кожи') + '<p class="atelier__panel-note">Форма, глаза и модули головы настраиваются в разделе «Лицо». Причёски доступны для человеческого образа.</p>';
  renderTattoo();
  renderWardrobe();
  for (const input of $('panels').querySelectorAll('input, button')) input.disabled = !ready || exporting;
}
function setEnabled(enabled) {
  for (const control of document.querySelectorAll('.atelier button, .atelier input')) {
    if (control.id !== 'retry') control.disabled = !enabled;
  }
  syncHistoryButtons();
}
function syncHistoryButtons() {
  $('undo').disabled = !ready || exporting || !history.canUndo;
  $('redo').disabled = !ready || exporting || !history.canRedo;
}
function changed(rangeKey = null) {
  history.record(state, rangeKey);
  syncHistoryButtons();
  scene.schedule(state);
}
function restoreHistory(direction) {
  if (!ready || exporting) return;
  const snapshot = direction === 'undo' ? history.undo() : history.redo();
  if (!snapshot) return;
  Object.assign(state, snapshot);
  syncHead();
  renderPanels();
  clearPreset();
  for (const light of document.querySelectorAll('[data-light]')) light.setAttribute('aria-pressed', String(light.dataset.light === state.light));
  syncHistoryButtons();
  scene.schedule(state);
  status(direction === 'undo' ? 'Изменение отменено' : 'Изменение повторено');
}
function clearPreset() {
  for (const button of document.querySelectorAll('[data-preset]')) button.setAttribute('aria-pressed', 'false');
}
function syncHead() {
  const robot = state.head === 'robot';
  for (const button of document.querySelectorAll('[data-head]')) button.setAttribute('aria-pressed', String(button.dataset.head === state.head));
  $('character-kind').textContent = robot ? 'SYNTHETIC · 02' : state.head==='felinid'?'FELINID · 03':'HUMAN · 01';
  $('lineage-description').textContent = robot ? 'Живая форма. Синтетическое сознание.' : state.head==='felinid'?'Адаптированный абхуман. Кошачьи уши, глаза и хвост.':'Живая пластика. Неповторимые черты.';
}
function selectTab(name, focus = false) {
  section = name;
  for (const tab of document.querySelectorAll('[data-tab]')) {
    const selected = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) tab.focus();
    $('panel-' + tab.dataset.tab).hidden = !selected;
  }
  $('section-count').textContent = TITLES[name];
  $('panels').scrollTop = 0;
  if (ready && !exporting && (name === 'face' || name === 'body' || name === 'wardrobe')) scene.view(name === 'face' ? 'face' : 'body');
}
function showFailure(error, noWebGL = false) {
  ready = false;
  document.body.dataset.ready = 'false';
  setEnabled(false);
  $('loading').hidden = false;
  document.querySelector('.atelier__spinner').hidden = true;
  $('loading-title').textContent = noWebGL ? '3D-сцена недоступна' : 'Не удалось загрузить образ';
  $('loading-message').textContent = noWebGL
    ? 'Не удалось создать WebGL-сцену. Включите аппаратное ускорение или откройте страницу в браузере с поддержкой WebGL 2.'
    : 'Проверьте доступность локальных ассетов и повторите загрузку. ' + (error.message ?? 'Ошибка чтения файлов.');
  $('retry').hidden = false;
  status('Сцена недоступна');
  scene?.dispose();
}
async function start() {
  if (scene) scene.dispose();
  ready = false;
  setEnabled(false);
  $('loading').hidden = false;
  document.querySelector('.atelier__spinner').hidden = false;
  $('loading-title').textContent = 'Пробуждаем ваш образ';
  $('loading-message').textContent = 'Загрузка геометрии и материалов…';
  $('retry').hidden = true;
  status('Подготовка сцены');
  try {
    scene = new CharacterScene($('scene'), () => showFailure(new Error('Потеряно соединение с графическим процессором.')));
  } catch (error) {
    showFailure(error, true);
    return;
  }
  const loadingScene = scene;
  try {
    if(gameMode) {const {equipNPCCostume}=await import('/assets/v10/npc-costumes.js'); loadingScene.costumeFactory=(model,kit)=>equipNPCCostume(model,kit);}
    await loadingScene.load(state);
    if (loadingScene.disposed || scene !== loadingScene) return;
    ready = true;
    document.body.dataset.ready = 'true';
    $('loading').hidden = true;
    setEnabled(true);
    status('Все изменения видны сразу');
  } catch (error) {
    if (scene === loadingScene) showFailure(error);
  }
}

document.querySelector('.atelier__settings').addEventListener('input', event => {
  const control = event.target;
  if (!ready || exporting || !control.matches('input[data-parameter]')) return;
  const key = control.dataset.parameter;
  if (!setParameter(state, key, control.value)) return;
  const field = [...ALL_FIELDS, ...TATTOO_FIELDS].find(f => f.key === key);
  $('value-' + key).textContent = state[key] + (field.unit ? ' ' + field.unit : '');
  control.style.setProperty('--fill', `${(state[key] - Number(control.min)) / (Number(control.max) - Number(control.min)) * 100}%`);
  clearPreset();
  changed(key);
});
document.querySelector('.atelier__settings').addEventListener('change', event => {
  if (event.target.matches('input[type="range"]')) history.endRange();
});
document.querySelector('.atelier__settings').addEventListener('click', event => {
  if (!ready || exporting) return;
  const facePreset = event.target.closest('button[data-face-preset]');
  if (facePreset) {
    applyFacePreset(state, facePreset.dataset.facePreset);
    syncHead(); renderPanels(); clearPreset();
    changed(); scene.view('face');
    status('Применён образ «' + FACE_PRESETS[facePreset.dataset.facePreset].label + '»');
    return;
  }
  const outfit = event.target.closest('button[data-outfit]');
  if (outfit) {
    applyOutfit(state, outfit.dataset.outfit);
    renderWardrobe();
    $('panel-wardrobe').querySelector(`[data-outfit="${outfit.dataset.outfit}"]`).focus({preventScroll: true});
    changed();
    status('Выбран комплект «' + OUTFITS[outfit.dataset.outfit].label + '»');
    return;
  }
  const control = event.target.closest('button[data-parameter]');
  if (!control) return;
  const {parameter, value} = control.dataset;
  if (!setParameter(state, parameter, value)) return;
  if(parameter==='bodyType'){
    if(value==='male'){if(state.height===168)state.height=178;if(state.hairstyle==='ponytail01') state.hairstyle='short01';}
    else if(state.height===178)state.height=168;
    renderPanels();changed();status(value==='male'?'Мужская анатомия MakeHuman':'Женская анатомия MakeHuman');return;
  }
  if(parameter==='kit'){
    if(value!=='none'){state.top=state.bodyType==='male'?'maleCoatTop':'casualTop';state.bottom=state.bodyType==='male'?'maleCoatBottom':'casualBottom';state.footwear='boots';}
    renderWardrobe();changed();status('Снаряжение изменено');return;
  }
  if (parameter === 'deformationMode') {
    renderPanels();
    $('deformation-controls').querySelector(`[data-value="${value}"]`).focus({preventScroll: true});
    changed();
    status(value === 'extreme' ? 'Гротеск: диапазон деформаций расширен' : 'Естественный диапазон восстановлен');
    return;
  }
  for (const choice of $('panels').querySelectorAll(`[data-parameter="${parameter}"]`)) choice.setAttribute('aria-pressed', String(choice.dataset.value === value));
  if (Object.hasOwn(WARDROBE, parameter)) {
    state.kit='none';
    renderWardrobe();
    $('panel-wardrobe').querySelector(`[data-parameter="${parameter}"][data-value="${value}"]`).focus({preventScroll: true});
  }
  if (parameter === 'tattoo' || parameter === 'tattooPlace') {
    renderTattoo();
    $('panel-tattoo').querySelector(`[data-parameter="${parameter}"][data-value="${value}"]`).focus({preventScroll: true});
    scene.view(state.tattooPlace === 'face' ? 'face' : 'body');
    if (state.tattooPlace === 'back') scene.view('back');
  }
  if (parameter === 'hairstyle' || Object.hasOwn(ROBOT_OPTIONS, parameter)) scene.view('face');
  changed();
});
for (const button of document.querySelectorAll('[data-head]')) {
  button.addEventListener('click', () => {
    if (!ready || exporting) return;
    setParameter(state, 'head', button.dataset.head);
    syncHead();
    renderPanels();
    changed();
    status(state.head === 'robot' ? 'Синтетическая голова · человеческие черты сохранены' : state.head==='felinid'?'Фелинид · параметры в разделе «Лицо» и «Тело»':'Человеческий образ восстановлен');
  });
}
for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    if (!ready || exporting) return;
    applyPreset(state, button.dataset.preset);
    clearPreset();
    button.setAttribute('aria-pressed', 'true');
    renderPanels();
    changed();
    status('Применён образ «' + button.children[1].firstChild.textContent + '»');
  });
}
for (const button of document.querySelectorAll('[data-tab]')) button.addEventListener('click', () => selectTab(button.dataset.tab));
document.querySelector('.atelier__tabs').addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const names = [...document.querySelectorAll('[data-tab]')].map(tab => tab.dataset.tab);
  const index = names.indexOf(section);
  selectTab(names[event.key === 'Home' ? 0 : event.key === 'End' ? names.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : names.length - 1)) % names.length], true);
});
for (const button of document.querySelectorAll('[data-view]')) button.addEventListener('click', () => {
  if (ready && !exporting) scene.view(button.dataset.view);
});
for (const button of document.querySelectorAll('[data-light]')) button.addEventListener('click', () => {
  if (!ready || exporting) return;
  setParameter(state, 'light', button.dataset.light);
  for (const other of document.querySelectorAll('[data-light]')) other.setAttribute('aria-pressed', String(other === button));
  changed();
});
$('reset-section').addEventListener('click', () => {
  if (!ready || exporting) return;
  resetSection(state, section);
  clearPreset();
  renderPanels();
  changed();
  status('Настройки раздела восстановлены');
});
$('reset-all').addEventListener('click', () => {
  if (!ready || exporting) return;
  Object.assign(state, DEFAULTS);
  syncHead();
  renderPanels();
  selectTab('body');
  clearPreset();
  document.querySelector('[data-preset="balanced"]').setAttribute('aria-pressed', 'true');
  for (const light of document.querySelectorAll('[data-light]')) light.setAttribute('aria-pressed', String(light.dataset.light === state.light));
  scene.apply(state);
  history.record(state);
  syncHistoryButtons();
  scene.view('reset');
  status('Начальный образ восстановлен');
});
$('randomize').addEventListener('click', () => {
  if (!ready || exporting) return;
  randomize(state);
  clearPreset();
  renderPanels();
  changed();
  status('Создан новый случайный образ');
});
$('export').addEventListener('click', async () => {
  if (!ready || exporting) return;
  exporting = true;
  setEnabled(false);
  scene.controls.enabled = false;
  status('Подготовка PNG…');
  try {
    const blob = await scene.png();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `atelier-${state.head}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    status('Образ сохранён в PNG');
  } catch (error) {
    status('Не удалось сохранить PNG. ' + error.message);
  } finally {
    exporting = false;
    if (ready) { setEnabled(true); scene.controls.enabled = true; }
  }
});
$('retry').addEventListener('click', start);
$('undo').addEventListener('click', () => restoreHistory('undo'));
$('redo').addEventListener('click', () => restoreHistory('redo'));
window.addEventListener('keydown', event => {
  if (!(event.ctrlKey || event.metaKey) || !['KeyZ', 'KeyY'].includes(event.code) || !ready || exporting) return;
  event.preventDefault();
  restoreHistory(event.code === 'KeyY' || event.shiftKey ? 'redo' : 'undo');
});
window.addEventListener('pagehide', () => scene?.dispose());
window.addEventListener('pageshow', event => { if (event.persisted) start(); });
if (gameMode) {
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'atelier__export'; button.id = 'enter-world';
  button.textContent = 'Применить образ и войти в Улей';
  button.disabled = true;
  button.style.cssText = 'position:fixed;bottom:16px;inset-inline:16px;margin:auto;width:min(420px,calc(100% - 32px));z-index:100;padding:12px;background:#ae9056;color:#111;box-shadow:0 6px 26px #000a;';
  document.querySelector('.atelier').append(button);
  button.addEventListener('click', () => {
    if (!ready || exporting) return;
    try {sessionStorage.setItem('hive.appearance.v1', JSON.stringify(gameAppearance(state))); location.assign('/');}
    catch (error) {status('Не удалось передать образ: ' + error.message);}
  });
  syncHead();
}
renderPanels();
setEnabled(false);
start();

