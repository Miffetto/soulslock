import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { steamRoute } from '../server/steam.mjs';

const port = Number(process.env.PORT ?? 4173);
const local = `http://127.0.0.1:${port}`;
const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/heroes.html', ['heroes.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/data.mjs', ['data.mjs', 'text/javascript']],
  ['/view.mjs', ['view.mjs', 'text/javascript']],
  ['/players.mjs', ['players.mjs', 'text/javascript']],
  ['/player-data.mjs', ['player-data.mjs', 'text/javascript']],
  ['/player-id.mjs', ['player-id.mjs', 'text/javascript']],
  ['/i18n.mjs', ['i18n.mjs', 'text/javascript']],
  ['/site.mjs', ['site.mjs', 'text/javascript']],
  ['/manhattan-noir.webp', ['manhattan-noir.webp', 'image/webp']],
]);
const publicRoot = new URL('../public/', import.meta.url);
const server = createServer(async (request, response) => {
  try {
    const url = new URL(local);
    const [path, ...search] = (request.url ?? '/').split('?');
    url.pathname = path;
    url.search = search.join('?');
    const route = await steamRoute(new Request(url, { method: request.method, headers: request.headers }), {
      APP_ORIGIN: process.env.APP_ORIGIN ?? local,
      SESSION_SECRET: process.env.SESSION_SECRET,
    });
    if (route) {
      const headers = Object.fromEntries(route.headers);
      if (route.headers.has('Set-Cookie')) headers['set-cookie'] = route.headers.getSetCookie();
      response.writeHead(route.status, headers);
      response.end(route.body ? Buffer.from(await route.arrayBuffer()) : undefined);
      return;
    }
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const file = files.get(request.url?.split('?')[0]);
  if (!file) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL(file[0], publicRoot));
    response.writeHead(200, {
      'Content-Type': file[1].startsWith('text/') ? `${file[1]}; charset=utf-8` : file[1],
      'Content-Length': body.length,
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
  }
});
server.on('error', error => {
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log(`Soulslock · http://127.0.0.1:${server.address().port}/`);
});
