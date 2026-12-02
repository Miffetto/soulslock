import { steamRoute } from './steam.mjs';
import assets from 'soulslock:assets';

export default {
  async fetch(request, env) {
    try {
      const response = await steamRoute(request, env);
      if (response) return response;
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
      const path = new URL(request.url).pathname;
      const asset = assets.get(path === '/' ? '/index.html' : path);
      if (!asset) return new Response('Not found', { status: 404 });
      return new Response(request.method === 'HEAD' ? null : asset.body, {
        headers: {
          'Content-Type': asset.type,
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
          'Cache-Control': path === '/' || path === '/index.html' ? 'no-cache' : 'public, max-age=300',
        },
      });
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'Unexpected Soulslock error');
      return new Response('Service unavailable', { status: 503 });
    }
  },
};
