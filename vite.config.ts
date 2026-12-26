// @ts-expect-error The game itself has no use for the types of Node.
import { cpSync, existsSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Puts the whole test version into one HTML file, with only the recordings beside it, so that it can be shared as a private page. */
const onePage: Plugin = {
  name: 'one-page',
  enforce: 'post',
  transformIndexHtml: (html) => html
    .replace(/<title>.*?<\/title>/, '<title>Elephant’s Foot, test version</title>\n  <meta name="claude:search" content="Playable test version of a first-person shooter in the browser, set in Pripyat and Chernobyl. Its menu can start any chapter. Dark 3D graphics, keyboard and mouse or touch controls.">')
    .replace(/\s*<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, ''),
  closeBundle() {
    for (const kind of ['voices', 'sounds', 'music']) cpSync(`public/${kind}`, `dist-test/${kind}`, { recursive: true });
    // The other main songs, to choose from.
    if (existsSync('options/music')) cpSync('options/music', 'dist-test/music', { recursive: true });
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

// Relative paths let the built game run from any folder or web host.
export default defineConfig(({ mode }) => mode === 'trial'
  ? { base: './', publicDir: false, plugins: [onePage], build: { outDir: 'dist-test', chunkSizeWarningLimit: 2000, rolldownOptions: { output: { codeSplitting: false } } } }
  : { base: './', build: { chunkSizeWarningLimit: 900 } });
