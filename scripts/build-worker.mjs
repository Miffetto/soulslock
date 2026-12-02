import { build } from 'esbuild';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('../public/', import.meta.url);
const mime = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.webp', 'image/webp'],
]);
const assets = [];
for (const file of await readdir(root, { withFileTypes: true })) {
  if (!file.isFile()) continue;
  const type = mime.get(extname(file.name));
  if (!type) continue;
  const image = type === 'image/webp';
  const body = await readFile(new URL(file.name, root), image ? 'base64' : 'utf8');
  assets.push([`/${file.name}`, { type, body }]);
}
await mkdir('dist/server', { recursive: true });
await build({
  entryPoints: ['server/worker.mjs'],
  outfile: 'dist/server/index.js',
  bundle: true,
  format: 'esm',
  target: 'es2022',
  plugins: [{
    name: 'soulslock-assets',
    setup(plugin) {
      plugin.onResolve({ filter: /^soulslock:assets$/ }, args => ({ path: args.path, namespace: 'soulslock' }));
      plugin.onLoad({ filter: /.*/, namespace: 'soulslock' }, () => ({
        contents: `const assets = new Map(${JSON.stringify(assets)});
for (const asset of assets.values()) {
  if (asset.type === 'image/webp') asset.body = Uint8Array.from(atob(asset.body), byte => byte.charCodeAt(0));
}
export default assets;`,
        loader: 'js',
      }));
    },
  }],
});
