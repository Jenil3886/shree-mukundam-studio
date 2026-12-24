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
        const files = Object.keys(bundle)
          .filter((name) =>
            /^assets\/[^/]+-[\w-]{8}\.(js|css|woff2)$/.test(name),
          )
          .sort()
          .map((name) => '/' + name);
        const assets = JSON.stringify(files);
        const version = createHash('sha256')
          .update(source)
          .update(assets)
          .digest('hex')
          .slice(0, 16);
        this.emitFile({
          type: 'asset',
          fileName: 'studio/app/sw.js',
          source: `const BUILD_ID = "${version}";\nconst ASSET_LIST = ${assets};\n${source}`,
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
