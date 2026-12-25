import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'studio-worker',
      apply: 'build',
      generateBundle(_, bundle) {
        const source = readFileSync(
          new URL('./studio-worker.js', import.meta.url),
          'utf8',
        );
        // The offline response contains only the public emblem and a fixed
        // theme/reconnect script. No HTML or private responses enter CacheStorage.
        const emblem = readFileSync(
          new URL('./public/brand/favicon.png', import.meta.url),
        ).toString('base64');
        const offlineScript = `try {
          const theme = localStorage.getItem('studio-appearance');
          if (theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches))
            document.documentElement.classList.add('dark');
        } catch {}
        window.addEventListener('online', () => location.reload(), { once: true });`;
        const hash = createHash('sha256')
          .update(offlineScript)
          .digest('base64');
        const offlineAssets = JSON.stringify({ emblem, offlineScript, hash });
        const files = Object.keys(bundle)
          .filter((name) =>
            /^assets\/[^/]+-[\w-]{8}\.(js|css|woff2)$/.test(name),
          )
          .sort()
          .map((name) => '/' + name);
        const assets = JSON.stringify(files);
        const version = createHash('sha256')
          .update(source)
          .update(offlineAssets)
          .update(assets)
          .digest('hex')
          .slice(0, 16);
        this.emitFile({
          type: 'asset',
          fileName: 'studio/app/sw.js',
          source: `const BUILD_ID = "${version}";\nconst ASSET_LIST = ${assets};\nconst OFFLINE = ${offlineAssets};\n${source}`,
        });
      },
    },
    {
      name: 'studio-release-info',
      apply: 'build',
      generateBundle() {
        const commit = process.env.RENDER_GIT_COMMIT;
        if (commit && /^[0-9a-f]{40}$/.test(commit))
          this.emitFile({
            type: 'asset',
            fileName: 'build-info.json',
            source: JSON.stringify({ studioCommit: commit }),
          });
      },
    },
  ],
  server: { port: 5181, strictPort: true },
  preview: { port: 5181, strictPort: true },
});
