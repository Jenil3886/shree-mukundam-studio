import assert from 'node:assert/strict';
import { env } from 'node:process';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const chrome = env.STUDIO_TEST_CHROME;

test(
  'private JSON requests bypass cached SPA responses while anonymous reads retain explicit caching',
  { skip: !chrome, timeout: 30000 },
  async (t) => {
    const received = [];
    const vite = await createServer({
      define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('/api') },
      server: { host: '127.0.0.1', port: 0, strictPort: true },
      plugins: [
        {
          name: 'request-cache-fixture',
          configureServer(server) {
            server.middlewares.use((req, res, next) => {
              if (req.url === '/__request-cache-fixture') {
                res.setHeader('Content-Type', 'text/html');
                return res.end(
                  '<!doctype html><title>Transport fixture</title>',
                );
              }
              if (
                !['/api/workspace/session', '/api/packages'].includes(req.url)
              )
                return next();
              received.push({
                path: req.url,
                conditional: req.headers['if-none-match'],
                cookie: req.headers.cookie,
              });
              res.setHeader('Cache-Control', 'public, max-age=3600');
              res.setHeader('ETag', '"fixture"');
              if (req.headers['if-none-match']) {
                res.statusCode = 304;
                return res.end();
              }
              if (req.url === '/api/workspace/session') {
                res.setHeader('Content-Type', 'text/html');
                return res.end('<!doctype html><title>Misrouted SPA</title>');
              }
              res.setHeader('Content-Type', 'application/json');
              res.end('{"items":[]}');
            });
          },
        },
      ],
    });
    t.after(() => vite.close());
    await vite.listen();
    const browser = await chromium.launch({ executablePath: chrome });
    t.after(() => browser.close());
    const page = await browser.newPage({ serviceWorkers: 'block' });
    await page.goto(
      'http://127.0.0.1:' +
        vite.httpServer.address().port +
        '/__request-cache-fixture',
    );
    const result = await page.evaluate(async () => {
      const { requestJson } = await import('/src/data/request.ts');
      const errors = [];
      for (let index = 0; index < 2; index++) {
        try {
          await requestJson('/workspace/session', { cache: 'force-cache' });
        } catch (error) {
          errors.push(error.kind);
        }
      }
      const packages = [];
      for (let index = 0; index < 2; index++)
        packages.push(
          await requestJson(
            '/packages',
            { cache: 'force-cache' },
            { anonymous: true },
          ),
        );
      return { errors, packages };
    });
    assert.deepEqual(result.errors, ['response', 'response']);
    assert.deepEqual(result.packages, [{ items: [] }, { items: [] }]);
    const privateReads = received.filter(
      (r) => r.path === '/api/workspace/session',
    );
    assert.equal(
      privateReads.length,
      2,
      'both private reads reach the server despite a cacheable HTML response',
    );
    assert.ok(
      privateReads.every((r) => !r.conditional),
      'private reads never revalidate a cached SPA with If-None-Match',
    );
    assert.equal(
      received.filter((r) => r.path === '/api/packages').length,
      1,
      'anonymous caching remains supported',
    );
  },
);
