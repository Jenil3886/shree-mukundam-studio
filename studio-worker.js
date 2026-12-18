/* global self, caches, Response, URL, fetch, ASSET_LIST, BUILD_ID */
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
  <title>Studio offline</title><style>
  body{background:#f7f5ef;color:#25231f;display:grid;place-items:center;min-height:95svh;font:16px/1.6 system-ui}
  main{max-width:25rem;padding:24px}strong{color:#78561f}h1{font:40px Georgia}
  a{display:inline-block;background:#25231f;color:white;padding:12px 22px;text-decoration:none}</style>
  <main><strong>Shree Capture Studio</strong><h1>Studio is offline</h1>
  <p>Reconnect to verify your session and open your workspace. Only confirmed saves are available on the server.</p>
  <a href="/studio/app/">Try again</a></main></html>`,
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'",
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
