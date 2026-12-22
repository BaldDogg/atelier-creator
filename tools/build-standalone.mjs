// Build the editor as a self-contained HTML file using this project's esbuild.
import {build} from 'esbuild';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const root = path.join(project, 'src');
const output = path.resolve(process.argv[2] ?? path.join(project, 'dist'));
const assets = {models: {}, images: {}};
for (const name of (await readdir(path.join(root, 'assets'))).sort()) {
  const bytes = await readFile(path.join(root, 'assets', name));
  if (name.endsWith('.json') && name !== 'sources.json') assets.models[name.slice(0, -5)] = JSON.parse(bytes);
  if (name.endsWith('.webp')) assets.images[name] = 'data:image/webp;base64,' + bytes.toString('base64');
}
const result = await build({
  entryPoints: [path.join(root, 'editor.mjs')], bundle: true, write: false,
  format: 'iife', target: 'es2022', minify: true, legalComments: 'inline',
  // Only used by the non-embedded development branch of the asset loader.
  define: {'import.meta.url': JSON.stringify('file:///atelier-standalone.mjs')},
  plugins: [{name: 'local-three', setup(builder) {
    builder.onResolve({filter: /^three$/}, () => ({path: path.join(root, 'vendor/three.module.js')}));
  }}],
});
const licenses = 'Three.js — MIT\n\n' + await readFile(path.join(root, 'vendor/LICENSE-three.txt'), 'utf8')
  + '\n\nMakeHuman graphical assets — CC0\n\n' + await readFile(path.join(root, 'assets/LICENSE-CC0.txt'), 'utf8');
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let html = await readFile(path.join(project, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet"[^>]*>/, `<style>${await readFile(path.join(root, 'editor.css'), 'utf8')}</style>`)
  .replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '')
  .replace('href="./index.html"', 'href="#"')
  .replace(/<script type="module">[\s\S]*?<\/script>/, () =>
    `<script id="atelier-assets" type="application/json">${json(assets)}</script>\n`
    + `<script id="atelier-licenses" type="application/json">${json(licenses)}</script>\n`
    + `<script>globalThis.__ATELIER_ASSETS__=JSON.parse(document.getElementById('atelier-assets').textContent);\n${script}</script>`);
await mkdir(output, {recursive: true});
await writeFile(path.join(output, 'index.html'), html);
await writeFile(path.join(output, '.nojekyll'), '');
await writeFile(path.join(output, 'LICENSES.txt'), licenses);
await writeFile(path.join(output, 'README.txt'), [
  'ATELIER — 3D character editor', '',
  'Open index.html in a modern browser with WebGL 2. No server or internet is needed.',
  'To share the editor, send only index.html; all models, images, code and licenses are embedded.',
  'For GitHub Pages, upload index.html and .nojekyll to the root of the publishing branch.',
  'In repository Settings > Pages, select Deploy from a branch and that branch / (root).',
  'This package contains only the independent character demo and licensed graphical assets.',
  'An adult character is clothed initially; undressing is an explicit wardrobe option.',
  'For exaggerated faces, choose Grotesque above the tabs and adjust strength from 1x to 6x.',
  'The Face tab has 36 controls and three grotesque presets. Undo/redo: Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z.',
  '',
].join('\n'));
console.log(`Standalone HTML: ${path.join(output, 'index.html')} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MiB)`);
