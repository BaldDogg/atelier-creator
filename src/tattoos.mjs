// Paint through the neutral mesh into its UV atlas. The result follows every
// morph automatically and is sampled only by skin, never by clothing meshes.
const ZONES = {
  face: {x: .53, y: 6.45, width: .62, height: .95, back: false},
  shoulder: {x: 2.6, y: 3.8, width: 1.25, height: 1.5, back: false},
  forearm: {x: 3.9, y: 1.8, width: 1.1, height: 1.6, back: false},
  chest: {x: 0, y: 4.1, width: 1.75, height: 1, back: false},
  back: {x: 0, y: 3.5, width: 2.25, height: 2.6, back: true},
};

function drawPattern(canvas, kind) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = ctx.fillStyle = '#fff';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const line = points => {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  };
  if (kind === 'bolt') {
    ctx.beginPath();
    [[143, 16], [55, 142], [112, 142], [91, 240], [205, 108], [145, 108]].forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.fill();
  } else if (kind === 'runes') {
    line([[112, 25], [112, 92]]); line([[112, 30], [153, 52], [112, 73]]);
    line([[80, 119], [128, 99], [176, 119]]); line([[128, 103], [128, 161]]);
    line([[102, 184], [149, 221], [102, 238], [102, 184], [149, 168]]);
  } else if (kind === 'circuit') {
    for (let i = 0; i < 4; i++) {
      const x = 55 + i * 48;
      line([[x, 35], [x, 90 + i * 15], [x - 25, 115 + i * 15], [x - 25, 210]]);
      ctx.beginPath(); ctx.arc(x, 25, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x - 25, 220, 7, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (kind === 'stripes') {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(35, 60 + i * 55); ctx.lineTo(220, 35 + i * 55);
      ctx.lineTo(194, 65 + i * 55); ctx.lineTo(62, 84 + i * 55); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'stars') {
    for (const [x, y, radius] of [[128, 75, 48], [69, 175, 29], [189, 190, 22]]) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const r = i % 2 ? radius * .42 : radius;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    }
  }
}

export function paintTattooAtlas(data, state, canvas) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (state.tattoo === 'none') return;
  const zone = ZONES[state.tattooPlace];
  if (!zone) return;
  const pattern = document.createElement('canvas');
  pattern.width = pattern.height = 256;
  drawPattern(pattern, state.tattoo);
  const size = state.tattooSize / 100;
  const toPattern = v => [(v[0] - zone.x) / (zone.width * size) * 256 + 128,
    128 - (v[1] - zone.y) / (zone.height * size) * 256];
  for (let i = 0; i < data.indices.length; i += 3) {
    const ids = data.indices.slice(i, i + 3);
    const v = ids.map(id => data.vertices[data.refs[id]]);
    const normalZ = (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0]);
    if (zone.back ? normalZ >= 0 : normalZ <= 0) continue;
    const p = v.map(toPattern);
    if (p.every(([x]) => x < 0) || p.every(([x]) => x > 256)
      || p.every(([, y]) => y < 0) || p.every(([, y]) => y > 256)) continue;
    const q = ids.map(id => [data.uv[id * 2] * canvas.width, (1 - data.uv[id * 2 + 1]) * canvas.height]);
    const dx1 = p[1][0] - p[0][0], dy1 = p[1][1] - p[0][1];
    const dx2 = p[2][0] - p[0][0], dy2 = p[2][1] - p[0][1];
    const det = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(det) < .00001) continue;
    const ux1 = q[1][0] - q[0][0], ux2 = q[2][0] - q[0][0];
    const vy1 = q[1][1] - q[0][1], vy2 = q[2][1] - q[0][1];
    const a = (ux1 * dy2 - ux2 * dy1) / det, c = (dx1 * ux2 - dx2 * ux1) / det;
    const b = (vy1 * dy2 - vy2 * dy1) / det, d = (dx1 * vy2 - dx2 * vy1) / det;
    const center = [q.reduce((sum, v) => sum + v[0], 0) / 3, q.reduce((sum, v) => sum + v[1], 0) / 3];
    const clip = q.map(v => {
      const dx = v[0] - center[0], dy = v[1] - center[1];
      const length = Math.hypot(dx, dy) || 1;
      return [v[0] + dx / length * 2, v[1] + dy / length * 2];
    });
    ctx.save();
    ctx.beginPath(); ctx.moveTo(...clip[0]); ctx.lineTo(...clip[1]); ctx.lineTo(...clip[2]); ctx.closePath(); ctx.clip();
    ctx.setTransform(a, b, c, d, q[0][0] - a * p[0][0] - c * p[0][1], q[0][1] - b * p[0][0] - d * p[0][1]);
    ctx.drawImage(pattern, 0, 0);
    ctx.restore();
  }
}

export function installTattooShader(shader, uniforms, skinMask = '1.0') {
  Object.assign(shader.uniforms, uniforms);
  shader.fragmentShader = 'uniform sampler2D tattooMap; uniform vec3 tattooInk; uniform float tattooStrength;\n' + shader.fragmentShader;
  // Run after the material's own map/tint fragment so ink keeps its chosen color.
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float inkMask = texture2D(tattooMap, vMapUv).a * tattooStrength * ${skinMask};
    diffuseColor.rgb = mix(diffuseColor.rgb, tattooInk, inkMask);
  `);
}
