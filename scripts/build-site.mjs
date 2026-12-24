/* global process, URL */
import { execFileSync } from 'node:child_process';
import { mkdtemp, cp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const work = await mkdtemp(join(tmpdir(), 'studio-site-'));
const env = process.env;
const studio =
  env.STUDIO_PUBLIC_ORIGIN || 'https://studio-shreecapture.onrender.com';
const website = env.VITE_PORTFOLIO_URL || 'https://shree-capture.onrender.com';
function run(cmd, args, cwd, extra = {}) {
  execFileSync(cmd, args, { cwd, stdio: 'inherit', env: { ...env, ...extra } });
}
try {
  let source = env.WEBSITE_SOURCE_DIR && resolve(env.WEBSITE_SOURCE_DIR);
  if (!source) {
    source = join(work, 'website');
    run('git', ['init', '-q', source], root);
    const ref = env.WEBSITE_GIT_REF || 'refs/heads/Production';
    if (!/^(?:[a-f0-9]{40}|refs\/heads\/Production)$/.test(ref))
      throw Error('Use the Production branch or a full approved website SHA.');
    run(
      'git',
      [
        'fetch',
        '--depth=1',
        'https://github.com/Jenil3886/shree-mukundam-capture.git',
        ref,
      ],
      source,
    );
    run('git', ['checkout', '--detach', 'FETCH_HEAD'], source);
    run('npm', ['ci', '--include=dev'], source);
  }
  const app = join(work, 'studio-dist'),
    editor = join(work, 'editor-dist');
  run('npm', ['run', 'build', '--', '--outDir', app], root, {
    VITE_API_BASE_URL: '/api',
    VITE_PORTFOLIO_EDITOR_URL: studio + '/portfolio/',
  });
  run(
    'npm',
    ['run', 'build', '--', '--base=/portfolio/', '--outDir', editor],
    source,
    {
      VITE_API_BASE_URL: '/api',
      VITE_STUDIO_URL: studio,
      VITE_PUBLIC_SITE_URL: website,
      VITE_PORTFOLIO_EDITOR_URL: '',
      RENDER_EXTERNAL_HOSTNAME: '',
      RENDER_GIT_COMMIT: '',
    },
  );
  await cp(editor, join(app, 'portfolio'), { recursive: true });
  // Both apps have existing root-relative photo and brand references.
  for (const dir of ['images', 'brand'])
    await cp(join(editor, dir), join(app, dir), {
      recursive: true,
      force: false,
    }).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
  const output = resolve(root, 'dist');
  await mkdir(output, { recursive: true });
  await rm(output, { recursive: true, force: true });
  await cp(app, output, { recursive: true });
} finally {
  await rm(work, { recursive: true, force: true });
}
