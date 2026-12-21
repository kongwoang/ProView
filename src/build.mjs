// Run with the path to the installed ProView demo checkout. The checkout is read-only.
import { realpathSync, readFileSync, copyFileSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
const project = realpathSync(resolve(process.argv[2]));
const web = join(project, 'apps/web');
const requireProject = createRequire(join(project, 'package.json'));
const { build } = createRequire(requireProject.resolve('tsx'))('esbuild');
const read = (path) => readFileSync(path, 'utf8');

const changes = {
  'components/app-shell.tsx': [
    ["window.location.replace('/demo')", "router.replace('/demo')"],
    [/<li>\s*<Link className="nav-dropdown-item" href="\/profile#password">[\s\S]*?<\/li>/, ''],
    [
      "action={admin ? '/admin/users' : '/courses'}",
      `onSubmit={event=>{
      event.preventDefault();
      const search=new FormData(event.currentTarget).get('search');
      router.push((admin?'/admin/users':'/courses')+'?search='+encodeURIComponent(search));
    }}`,
    ],
  ],
  'components/proview-brand.tsx': [
    ["import Image from 'next/image';", ''],
    ['<Image', '<img'],
    ['/brand/proview-icon.png', './assets/proview.png'],
    [/unoptimized\s+priority/, ''],
  ],
  'features/account.tsx': [[/<section id="password">[\s\S]*?<\/section>/, '']],
  'features/admin.tsx': [
    [/const \[reset, setReset\].*;/, ''],
    [/password: formText\(f, 'password'\),/, ''],
    [/<Field label="Initial password">[\s\S]*?<\/Field>/, ''],
    [/\{reset && \([\s\S]*?<\/Section>\s*\)\}/, ''],
    [
      /<button className="button secondary" onClick=\{\(\) => setReset\(u\)\}>[\s\S]*?<\/button>/,
      '',
    ],
    [
      'Manage access, roles, and account security.',
      'Manage sample accounts and roles for this visit.',
    ],
  ],
  'features/submissions.tsx': [
    ["'use client';", "import { navigate } from 'next/navigation';"],
    ['window.location.assign(', 'navigate('],
  ],
  'features/discussion.tsx': [
    ['Rebuttal draft saved to the server.', 'Rebuttal draft saved in this tab.'],
  ],
  'components/workspace-footer.tsx': [['Account access', 'Choose a role']],
  'features/reviews.tsx': [
    [
      'Draft saved to the server. Your team can continue from this revision.',
      'Draft saved in this tab until you refresh or reset.',
    ],
  ],
  'lib/demo.ts': [
    [/^[\s\S]*?const forum =/, 'const forum ='],
    [/export function inDemo[\s\S]*$/, ''],
  ],
  'lib/api/client.ts': [[/type SessionListener[\s\S]*$/, '']],
  'lib/api/auth.ts': [
    [/  login:[\s\S]*?  updateProfile:/, '  updateProfile:'],
    [/  changePassword:[\s\S]*$/, '});'],
  ],
  'app/globals.css': [
    [
      /url\('\/brand\/Montserrat-Variable.ttf'\) format\('truetype'\)/,
      "url('./montserrat.woff2') format('woff2')",
    ],
  ],
};
const local = (name) => join(here, name);
await build({
  entryPoints: [local('main.jsx')],
  outfile: local('../assets/app.js'),
  bundle: true,
  minify: true,
  jsx: 'automatic',
  target: 'es2022',
  platform: 'browser',
  nodePaths: [join(web, 'node_modules')],
  alias: { '@': web, 'next/link': local('router.jsx'), 'next/navigation': local('router.jsx') },
  define: { 'process.env.NODE_ENV': '"production"' },
  assetNames: 'fonts/[name]',
  loader: { '.woff2': 'file' },
  legalComments: 'eof',
  plugins: [
    {
      name: 'classroom',
      setup(b) {
        b.onResolve({ filter: /^@\/providers\/session-provider$/ }, () => ({
          path: local('session.jsx'),
        }));
        b.onResolve({ filter: /^\.\/demo$/ }, ({ importer }) =>
          importer.endsWith('app-shell.tsx') ? { path: local('demo.jsx') } : undefined,
        );
        b.onResolve({ filter: /^\/fonts\// }, ({ path }) => ({ path: join(web, 'public', path) }));
        b.onResolve({ filter: /^\.\/montserrat\.woff2$/ }, ({ path }) => ({
          path,
          external: true,
        }));
        b.onLoad({ filter: /katex\.min\.css$/ }, ({ path }) => ({
          contents: read(path).replace(/,url\(fonts\/[^}]+/g, ''),
          loader: 'css',
        }));
        b.onLoad({ filter: /\.(tsx?|css)$/ }, ({ path }) => {
          const file = relative(web, path);
          if (!changes[file]) return;
          let contents = read(path);
          for (const [old, next] of changes[file]) {
            const updated = contents.replace(old, next);
            if (updated === contents)
              throw Error('Check demo revision for ' + file + ' (' + old + ')');
            contents = updated;
          }
          return { contents, loader: file.endsWith('.css') ? 'css' : 'tsx' };
        });
      },
    },
  ],
});
copyFileSync(join(web, 'node_modules/katex/LICENSE'), local('../assets/KaTeX-LICENSE.txt'));
if (
  /demoPassword|\/demo-api\/|proview\.hoangpc|type:"password"/.test(read(local('../assets/app.js')))
)
  throw Error('Live authentication found in Pages bundle');
