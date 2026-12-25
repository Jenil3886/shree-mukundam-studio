/* global self, caches, Response, URL, fetch, ASSET_LIST, BUILD_ID, OFFLINE */
const prefix = 'shree-studio-static-';
const version = prefix + BUILD_ID;
const allowed = new Set(ASSET_LIST);
const scope = new URL(self.registration.scope);

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== version)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'apply-update') event.waitUntil(self.skipWaiting());
});

async function staticFile(url) {
  const cache = await caches.open(version).catch(() => null);
  const cached = await cache?.match(url.href).catch(() => undefined);
  if (cached) return cached;
  const response = await fetch(url.href, {
    credentials: 'omit',
    redirect: 'error',
  });
  const type = response.headers.get('Content-Type') || '';
  const expected = url.pathname.endsWith('.js')
    ? /^(application|text)\/javascript\b/i
    : url.pathname.endsWith('.css')
      ? /^text\/css\b/i
      : /^font\/woff2\b/i;
  if (
    response.status === 200 &&
    expected.test(type) &&
    !/no-store|private/i.test(response.headers.get('Cache-Control') || '') &&
    !response.headers.has('Content-Disposition')
  ) {
    await cache?.put(url.href, response.clone()).catch(() => {});
  }
  return response;
}

function offline() {
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>Shree Capture Studio</title>
  <script>${OFFLINE.offlineScript}</script>
  <style>
  :root{color-scheme:light;--bg:#f7f7f8;--ink:#18181b;--accent:#744d22}
  :root.dark{color-scheme:dark;--bg:#141414;--ink:#f5f5f5;--accent:#deb475}
  body{margin:0;background:var(--bg);color:var(--ink);display:grid;place-items:center;min-height:100svh;font:15px/1.55 system-ui;text-align:center}
  main{max-width:22rem;padding:24px}h1{font:30px Georgia;margin:28px 0 10px}
  a{display:inline-block;background:var(--accent);color:var(--bg);padding:12px 24px;border-radius:8px;text-decoration:none}</style>
  <main><img src="data:image/png;base64,${OFFLINE.emblem}" alt="Shree Capture" width="64" height="64">
  <h1>Studio is offline</h1>
  <p>Reconnect to the internet to verify your access and open your workspace.</p>
  <a href="/studio/app/">Retry</a></main></html>`,
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': `default-src 'none'; img-src data:; script-src 'sha256-${OFFLINE.hash}'; style-src 'unsafe-inline'; base-uri 'none'`,
      },
    },
  );
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (
    request.method !== 'GET' ||
    request.headers.has('Authorization') ||
    request.headers.has('Range')
  )
    return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  if (
    request.mode === 'navigate' &&
    url.pathname.startsWith(scope.pathname) &&
    !url.pathname.includes('.')
  ) {
    event.respondWith(fetch(request).catch(offline));
  } else if (
    !url.search &&
    allowed.has(url.pathname) &&
    ['script', 'style', 'font'].includes(request.destination) &&
    request.cache !== 'no-store'
  ) {
    event.respondWith(staticFile(url));
  }
});
