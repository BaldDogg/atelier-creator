import {test} from 'node:test';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BODY_FIELDS, FACE_FIELDS, FACE_GROUPS, FACE_PRESETS, DEFAULTS, GARMENTS, OUTFITS, HAIRSTYLES, ROBOT_OPTIONS, TATTOOS, initialState, setParameter, resetSection, applyPreset, applyFacePreset, applyOutfit, randomize, macroWeights, deformSource, fitAttachment, bodyMaterialGroups, socksCovered} from '../src/state.mjs';
import {AppearanceHistory} from '../src/history.mjs';

const assets = new URL('../src/assets/', import.meta.url);
const read = async name => {const d=JSON.parse(await readFile(new URL(name + '.json', assets), 'utf8'));return d.gzip?JSON.parse(gunzipSync(Buffer.from(d.gzip,'base64'))):d;};
const data = await read('female');
const base = deformSource(data, initialState());
const garments = Object.fromEntries(await Promise.all(Object.keys(GARMENTS).map(async name => [name, await read(name)])));
function difference(a, b) { return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0); }
function bounds(source, refs) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const id of refs) for (let axis = 0; axis < 3; axis++) {
    lo[axis] = Math.min(lo[axis], source[id * 3 + axis]);
    hi[axis] = Math.max(hi[axis], source[id * 3 + axis]);
  }
  return hi.map((x, i) => x - lo[i]);
}

test('shipping mesh contains only body triangles and valid original vertex/UV references', () => {
  assert.equal(data.source, 'a8bc2d54ff0ac92e78ff71431b1023eda42bf482');
  assert.equal(data.vertices.length, 19158);
  assert.equal(data.refs.length * 2, data.uv.length);
  assert.ok(data.indices.length > 60000);
  assert.equal(data.indices.length % 3, 0);
  assert.ok(data.indices.every(i => Number.isInteger(i) && i >= 0 && i < data.refs.length));
  assert.ok(data.refs.every(i => Number.isInteger(i) && i >= 0 && i < data.vertices.length));
  for (const pair of Object.values(data.targets)) for (const target of pair) {
    assert.equal(target.length % 4, 0);
    for (let i = 0; i < target.length; i += 4) assert.ok(target[i] >= 0 && target[i] < data.vertices.length);
  }
});
for (const field of [...BODY_FIELDS, ...FACE_FIELDS].filter(f => f.key !== 'height')) {
  test(`${field.key}: both ends modify real geometry and stay finite`, () => {
    for (const value of [-100, 100]) {
      const state = {...initialState(), [field.key]: value};
      const source = deformSource(data, state);
      assert.ok(source.every(Number.isFinite));
      assert.ok(difference(source, base) > .01, `${field.key} ${value} has no effect`);
      assert.ok(bounds(source, data.refs).every(size => size > 0 && size < 22));
    }
  });
}
test('weight and muscle interpolate all four authored combinations', () => {
  for (const value of [-.5, 0, .5]) assert.equal(macroWeights(value).reduce((a, b) => a + b), 1);
  const both = deformSource(data, {...initialState(), muscle: 100, weight: 100});
  const muscle = deformSource(data, {...initialState(), muscle: 100});
  const weight = deformSource(data, {...initialState(), weight: 100});
  assert.ok(difference(both, muscle) > .1);
  assert.ok(difference(both, weight) > .1);
  assert.ok(difference(both, base) > .1);
});
for (const name of ['eyes', ...HAIRSTYLES.filter(([key]) => key !== 'none').map(([key]) => key)]) {
  test(`${name}: fitting remains attached under body and face changes`, async () => {
    const attachment = name === 'eyes' ? data.eyes : await read(name);
    const before = new Float32Array(attachment.fit.rows.length * 3);
    const after = new Float32Array(before.length);
    fitAttachment(attachment.fit, base, before);
    const changed = deformSource(data, {...initialState(), headWidth: 100, headHeight: -100, eyeSize: 100, shoulders: 100, legs: -100});
    fitAttachment(attachment.fit, changed, after);
    assert.ok(after.every(Number.isFinite));
    assert.ok(difference(before, after) > .001);
    assert.ok(attachment.refs.every(i => i >= 0 && i < attachment.fit.rows.length));
    const originalBounds = bounds(before, attachment.refs);
    assert.ok(bounds(after, attachment.refs).every((size, axis) => size > 0 && size < originalBounds[axis] * 1.5));
    for (const row of attachment.fit.rows) {
      assert.ok(row.slice(0, 3).every(i => i >= 0 && i < data.vertices.length));
      assert.ok(Math.abs(row[3] + row[4] + row[5] - 1) < .001);
    }
  });
}
test('robot mode retains human face parameters without applying human facial morphs', () => {
  const state = {...initialState(), headWidth: 100, noseLength: -80};
  const human = deformSource(data, state);
  setParameter(state, 'head', 'robot');
  assert.equal(difference(deformSource(data, state), base), 0);
  assert.equal(state.noseLength, -80);
  setParameter(state, 'head', 'human');
  assert.equal(difference(deformSource(data, state), human), 0);
});
test('section resets and body presets preserve unrelated customization', () => {
  const state = {...initialState(), jaw: 50, height: 180, hair: '#363331', head: 'robot', metalType: 'ceramic'};
  resetSection(state, 'face');
  assert.equal(state.metalType, DEFAULTS.metalType);
  assert.equal(state.jaw, 50);
  assert.equal(state.height, 180);
  applyPreset(state, 'athletic');
  assert.equal(state.height, 174);
  assert.equal(state.hair, '#363331');
  assert.equal(state.jaw, 50);
  resetSection(state, 'body');
  assert.equal(state.height, DEFAULTS.height);
  assert.equal(state.head, 'robot');
});
test('invalid input is rejected and ranges clamp at the public control boundary', () => {
  const state = initialState();
  assert.equal(setParameter(state, 'height', NaN), false);
  assert.equal(setParameter(state, 'head', 'unknown'), false);
  assert.equal(setParameter(state, 'skin', 'url(external)'), false);
  setParameter(state, 'height', 999);
  setParameter(state, 'jaw', -999);
  assert.equal(state.height, 184);
  assert.equal(state.jaw, -100);
});
test('100 random characters remain valid with all attachments', async () => {
  const hairs = await Promise.all(['short01', 'bob01', 'ponytail01'].map(read));
  let seed = 47;
  const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 100; i++) {
    const state = initialState();
    randomize(state, random);
    const source = deformSource(data, state);
    assert.ok(source.every(Number.isFinite));
    for (const a of [data.eyes, ...hairs]) {
      const fitted = fitAttachment(a.fit, source, new Float32Array(a.fit.rows.length * 3));
      assert.ok(fitted.every(Number.isFinite));
    }
  }
});

for (const [name, garment] of Object.entries(garments)) {
  test(`${name}: complete fitting, UVs and body masks survive all body slider limits`, () => {
    assert.equal(garment.uv.length, garment.refs.length * 2);
    assert.ok(garment.fit.rows.length > Math.max(...garment.refs));
    assert.ok(garment.indices.every(i => i >= 0 && i < garment.refs.length));
    if(GARMENTS[name].slot!=='kit')assert.ok(garment.bodyMask.length > 0);
    assert.ok(garment.bodyMask.every(i => Number.isInteger(i) && i >= 0 && i < data.vertices.length));
    for (const field of BODY_FIELDS.filter(f => f.key !== 'height')) {
      for (const value of [-100, 100]) {
        const source = deformSource(data, {...initialState(), [field.key]: value});
        const fitted = fitAttachment(garment.fit, source, new Float32Array(garment.fit.rows.length * 3));
        assert.ok(fitted.every(Number.isFinite), `${field.key} ${value}`);
        assert.ok(bounds(fitted, garment.refs).every(size => size > .05 && size < 18));
      }
    }
  });
}
test('wardrobe is covered initially; explicit nudity restores every original body triangle', () => {
  const state = initialState();
  assert.equal(state.top, 'suit');
  assert.equal(state.bottom, 'suit');
  const covered = bodyMaterialGroups(data, state, garments);
  assert.equal(covered[0].length, 0);
  assert.equal(covered.flat().length, data.indices.length);
  applyOutfit(state, 'casual');
  const clothed = bodyMaterialGroups(data, state, garments);
  assert.ok(clothed.flat().length < data.indices.length, 'covered body must be masked beneath meshes');
  applyOutfit(state, 'nude');
  const nude = bodyMaterialGroups(data, state, garments);
  assert.deepEqual(nude[0], data.indices);
  assert.equal(nude[1].length + nude[2].length, 0);
  applyOutfit(state, 'suit');
  assert.deepEqual(bodyMaterialGroups(data, state, garments), covered);
});
test('outfit changes and independent pieces retain anatomy, head and colors', () => {
  const state = {...initialState(), hips: 80, jaw: -40, head: 'robot', topColor: '#ae696b'};
  for (const name of Object.keys(OUTFITS)) {
    assert.equal(applyOutfit(state, name), true);
    assert.equal(state.hips, 80);
    assert.equal(state.jaw, -40);
    assert.equal(state.head, 'robot');
    assert.equal(state.topColor, '#ae696b');
    assert.ok(bodyMaterialGroups(data, state, garments).flat().length > 2000);
  }
  setParameter(state, 'top', 'sportTop');
  setParameter(state, 'bottom', 'classicBottom');
  setParameter(state, 'footwear', 'boots');
  assert.equal(state.top, 'sportTop');
  assert.equal(state.bottom, 'classicBottom');
  assert.equal(setParameter(state, 'top', 'boots'), false);
  assert.equal(applyOutfit(state, 'unknown'), false);
});
test('wardrobe reset restores coverage and colors without resetting face/body', () => {
  const state = {...initialState(), weight: -40, noseWidth: 50};
  applyOutfit(state, 'nude');
  setParameter(state, 'topColor', '#9681aa');
  resetSection(state, 'wardrobe');
  assert.equal(state.top, 'suit');
  assert.equal(state.bottom, 'suit');
  assert.equal(state.topColor, '#ffffff');
  assert.equal(state.weight, -40);
  assert.equal(state.noseWidth, 50);
  applyOutfit(state, 'classic');
  resetSection(state, 'style');
  assert.equal(state.top, 'classicTop');
  assert.equal(state.bottom, 'classicBottom');
});
test('randomization never removes clothing or changes a chosen outfit', () => {
  for (const name of Object.keys(OUTFITS)) {
    const state = initialState();
    applyOutfit(state, name);
    const before = [state.top, state.bottom, state.footwear, state.topColor, state.bottomColor, state.footwearColor];
    for (let i = 0; i < 10; i++) {
      randomize(state);
      assert.deepEqual([state.top, state.bottom, state.footwear, state.topColor, state.bottomColor, state.footwearColor], before);
    }
  }
});
test('long bottoms hide separate sock meshes with matching body masks, skirts retain socks', () => {
  const state = initialState();
  assert.equal(socksCovered(state), true);
  applyOutfit(state, 'casual');
  assert.equal(socksCovered(state), true);
  applyOutfit(state, 'classic');
  assert.equal(socksCovered(state), false);
  for (const name of ['leatherShoes', 'boots']) {
    const item = garments[name];
    assert.ok(item.withoutSocksIndices.length > 0 && item.withoutSocksIndices.length < item.indices.length);
    assert.ok(item.withoutSocksIndices.every(i => i >= 0 && i < item.refs.length));
    assert.ok(item.withoutSocksMask.length > 0 && item.withoutSocksMask.length < item.bodyMask.length);
    const original = new Set(item.bodyMask);
    assert.ok(item.withoutSocksMask.every(i => original.has(i)));
  }
});
test('robot modules and tattoos validate independently and reset in their own sections', () => {
  const state = {...initialState(), hairstyle: 'braid01', jaw: 40, top: 'casualTop'};
  setParameter(state, 'head', 'robot');
  for (const [key, option] of Object.entries(ROBOT_OPTIONS)) {
    for (const [value] of option.items) assert.equal(setParameter(state, key, value), true);
    assert.equal(setParameter(state, key, 'unknown'), false);
  }
  for (const [value] of TATTOOS) assert.equal(setParameter(state, 'tattoo', value), true);
  setParameter(state, 'tattooSize', 999);
  setParameter(state, 'tattooOpacity', -999);
  assert.equal(state.tattooSize, 140); assert.equal(state.tattooOpacity, 20);
  resetSection(state, 'face');
  for (const key of Object.keys(ROBOT_OPTIONS)) assert.equal(state[key], DEFAULTS[key]);
  assert.equal(state.jaw, 40); assert.equal(state.tattoo, 'stars');
  resetSection(state, 'tattoo');
  assert.equal(state.tattoo, 'none'); assert.equal(state.tattooSize, 100);
  assert.equal(state.hairstyle, 'braid01'); assert.equal(state.top, 'casualTop');
  setParameter(state, 'head', 'human');
  assert.equal(state.hairstyle, 'braid01'); assert.equal(state.jaw, 40);
});
test('all 36 face controls belong to exactly one group and have two authored targets', () => {
  const grouped = FACE_GROUPS.flatMap(g => g.keys);
  assert.equal(grouped.length, 36);
  assert.equal(new Set(grouped).size, grouped.length);
  assert.deepEqual([...grouped].sort(), FACE_FIELDS.map(f => f.key).sort());
  for (const key of grouped) assert.equal(data.targets[key].length, 2);
});
test('grotesque amplification is linear for facial morphs and natural mode preserves slider positions', () => {
  const naturalState = {...initialState(), noseDepth: 100};
  const natural = deformSource(data, naturalState);
  const extremeState = {...naturalState, deformationMode: 'extreme', deformationStrength: 6};
  const extreme = deformSource(data, extremeState);
  const ratio = difference(extreme, base) / difference(natural, base);
  assert.ok(Math.abs(ratio - 6) < .001);
  setParameter(extremeState, 'deformationMode', 'natural');
  assert.equal(extremeState.noseDepth, 100);
  assert.equal(difference(deformSource(data, extremeState), natural), 0);
  setParameter(extremeState, 'deformationStrength', 999);
  assert.equal(extremeState.deformationStrength, 6);
});
test('grotesque macro extrapolation keeps the base interpolation weights convex', () => {
  for (const value of [-3, -1, 0, 1, 3]) {
    const weights = macroWeights(value);
    assert.ok(weights.every(w => w >= 0 && w <= 1));
    assert.equal(weights.reduce((sum, w) => sum + w, 0), 1);
  }
  const authored = deformSource(data, {...initialState(), muscle: 100, weight: 100, deformationMode: 'extreme', deformationStrength: 2});
  const extrapolated = deformSource(data, {...initialState(), muscle: 100, weight: 100, deformationMode: 'extreme', deformationStrength: 6});
  assert.ok(extrapolated.every(Number.isFinite));
  assert.ok(difference(extrapolated, authored) > 1);
});
test('all grotesque slider extremes and combinations keep geometry and attachments finite', async () => {
  const hairs = await Promise.all(HAIRSTYLES.filter(([key]) => key !== 'none').map(([key]) => read(key)));
  const attachments = [data.eyes, ...hairs, ...Object.values(garments)];
  const cases = [];
  for (const field of [...BODY_FIELDS, ...FACE_FIELDS].filter(f => f.key !== 'height')) {
    for (const value of [-100, 100]) cases.push({...initialState(), deformationMode: 'extreme', deformationStrength: 6, [field.key]: value});
  }
  for (const value of [-100, 100]) cases.push({...initialState(), deformationMode: 'extreme', deformationStrength: 6,
    ...Object.fromEntries([...BODY_FIELDS, ...FACE_FIELDS].filter(f => f.key !== 'height').map(f => [f.key, value]))});
  for (const state of cases) {
    const source = deformSource(data, state);
    assert.ok(source.every(Number.isFinite));
    assert.ok(bounds(source, data.refs).every(size => size > 0 && size < 100));
    for (const attachment of attachments) {
      const positions = fitAttachment(attachment.fit, source, new Float32Array(attachment.fit.rows.length * 3));
      assert.ok(positions.every(Number.isFinite));
    }
  }
});
test('grotesque face presets retain clothing, hair, tattoos and body parameters', () => {
  for (const name of Object.keys(FACE_PRESETS)) {
    const state = {...initialState(), hips: 45, top: 'casualTop', tattoo: 'bolt', hairstyle: 'long01'};
    assert.equal(applyFacePreset(state, name), true);
    assert.equal(state.deformationMode, 'extreme'); assert.equal(state.deformationStrength, 6);
    assert.equal(state.top, 'casualTop'); assert.equal(state.tattoo, 'bolt');
    assert.equal(state.hairstyle, 'long01'); assert.equal(state.hips, 45);
    assert.ok(difference(deformSource(data, state), base) > 1);
  }
});
test('appearance history coalesces a slider drag and supports undo/redo snapshots', () => {
  const initial = initialState(), state = {...initial};
  const history = new AppearanceHistory(initial);
  for (const value of [10, 30, 80]) { state.noseDepth = value; history.record(state, 'noseDepth'); }
  history.endRange();
  assert.equal(history.entries.length, 2);
  assert.deepEqual(history.undo(), initial);
  assert.equal(history.canUndo, false);
  const redo = history.redo();
  assert.equal(redo.noseDepth, 80);
  redo.noseDepth = 0;
  assert.equal(history.entries[history.position].noseDepth, 80, 'returned snapshots must not mutate history');
  state.noseDepth = 95; history.record(state, 'noseDepth'); history.endRange();
  assert.equal(history.entries.length, 3);
  assert.equal(history.undo().noseDepth, 80);
});
test('appearance history invalidates redo after a new change and bounds memory', () => {
  const history = new AppearanceHistory({value: 0}, 4);
  history.record({value: 1}); history.record({value: 2});
  history.undo(); history.record({value: 3});
  assert.equal(history.canRedo, false);
  assert.equal(history.redo(), null);
  for (let value = 4; value < 20; value++) history.record({value});
  assert.equal(history.entries.length, 4);
  assert.equal(history.entries[history.position].value, 19);
});
