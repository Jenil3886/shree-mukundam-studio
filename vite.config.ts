import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
const proxy = { '/api': 'http://127.0.0.1:3001' };

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'legacy-studio-handoff',
      apply: 'build',
      generateBundle() {
        if (
          process.env.RENDER_EXTERNAL_HOSTNAME !==
          'studio-shreecapture.onrender.com'
        )
          return;
        const commit = process.env.RENDER_GIT_COMMIT;
        if (!commit || !/^[0-9a-f]{40}$/.test(commit)) {
          this.error('Render must supply the Studio handoff commit SHA.');
        }
        this.emitFile({
          type: 'asset',
          fileName: 'build-info.json',
          source: JSON.stringify({ studioCommit: commit }),
        });
      },
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          if (
            process.env.RENDER_EXTERNAL_HOSTNAME !==
            'studio-shreecapture.onrender.com'
          )
            return html;
          return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>Shree Capture Studio</title>
<script>
  const target = new URL('https://shree-capture-api.onrender.com');
  target.pathname = location.pathname;
  target.search = location.search;
  target.hash = location.hash;
  location.replace(target.href);
</script>
<a href="https://shree-capture-api.onrender.com/studio/login">Open Shree Capture Studio</a>
</html>`;
        },
      },
    },
  ],
  server: { port: 5181, strictPort: true, proxy },
  preview: { port: 5181, strictPort: true, proxy },
});
