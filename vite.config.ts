// @ts-expect-error The game itself has no use for the types of Node.
import { cpSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import door from './src/door.json' with { type: 'json' };
import { seal } from './src/door.ts';

/** Puts the whole test version into one HTML file, with only the recordings beside it, so that it can be shared as a private page. */
const onePage: Plugin = {
  name: 'one-page',
  enforce: 'post',
  transformIndexHtml: (html) => html
    .replace(/<title>.*?<\/title>/, '<title>Elephant’s Foot, test version</title>\n  <meta name="claude:search" content="Playable test version of a first-person shooter in the browser, set in Pripyat and Chernobyl. Its menu can start any part. Dark 3D graphics, keyboard and mouse or touch controls.">')
    .replace(/\s*<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, ''),
  closeBundle() {
    for (const kind of ['voices', 'sounds', 'music', 'stations', 'models']) cpSync(`public/${kind}`, `dist-test/${kind}`, { recursive: true });
  },
  // Last of all, because Vite still changes the code at this stage.
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset') return;
      let html = String(page.source), code = '';
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type === 'chunk') code += file.code;
        else if (name.endsWith('.css')) html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${file.source}</style>`);
        else continue;
        delete bundle[name];
      }
      page.source = html
        .replace(/\s*<script type="module"[^>]*><\/script>/, '')
        .replace('</body>', () => `<script type="module">${code.replace(/<\/script/gi, '<\\/script')}</script>\n</body>`);
    },
  },
};

/** Puts the password screen before the published game, and seals the code of the game. Without that there is no build. */
const locked: Plugin = {
  name: 'locked',
  apply: 'build',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html.replace('<body>', '<body class="closed waiting">').replace('/src/main.ts', '/src/lock.ts'),
  },
  buildStart() {
    this.emitFile({ type: 'chunk', id: 'src/main.ts', name: 'game' });
  },
  generateBundle: {
    order: 'post',
    async handler(_, bundle) {
      const page = bundle['index.html'], chunks = Object.values(bundle).filter((f) => f.type === 'chunk');
      const game = chunks.find((c) => c.facadeModuleId?.endsWith('/src/main.ts'));
      if (page?.type !== 'asset' || !game || chunks.length !== 2 || chunks.some((c) => c.imports.length + c.dynamicImports.length)) {
        this.error('The game must be one file, and the password screen another, or it cannot be sealed.');
      }
      const { data, iv, key } = await seal(game.code, door);
      delete bundle[game.fileName];
      const file = this.getFileName(this.emitFile({ type: 'asset', name: 'game.bin', source: data }));
      page.source = String(page.source).replace('</body>', () => `<script type="application/json" id="seal">${JSON.stringify({ file, iv, key })}</script>\n</body>`);
    },
  },
};

// Relative paths let the built game run from any folder or web host.
export default defineConfig(({ mode }) => mode === 'trial'
  ? { base: './', publicDir: false, plugins: [onePage], build: { outDir: 'dist-test', chunkSizeWarningLimit: 2000, rolldownOptions: { output: { codeSplitting: false } } } }
  : { base: './', plugins: [locked], build: { chunkSizeWarningLimit: 900 } });
