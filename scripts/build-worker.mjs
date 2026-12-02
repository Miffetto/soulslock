import { build } from 'esbuild';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('../public/', import.meta.url);
const mime = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
]);
const assets = [];
for (const file of await readdir(root, { withFileTypes: true })) {
  if (!file.isFile()) continue;
  const type = mime.get(extname(file.name));
  if (type) assets.push([`/${file.name}`, { type, body: await readFile(new URL(file.name, root), 'utf8') }]);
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
        contents: `export default new Map(${JSON.stringify(assets)});`,
        loader: 'js',
      }));
    },
  }],
});
