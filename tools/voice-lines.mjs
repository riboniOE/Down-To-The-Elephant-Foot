// Writes every spoken line of the game into a file: node tools/voice-lines.mjs lines.json
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { spoken } = await server.ssrLoadModule('/src/spoken.ts');
const sources = Object.fromEntries(['defence', 'domeWork', 'lastRun'].map((n) => [n, readFileSync(new URL(`../src/sim/${n}.ts`, import.meta.url), 'utf8')]));
const lines = spoken(sources);
writeFileSync(process.argv[2] ?? 'lines.json', JSON.stringify(lines, null, 1));
console.log(`${lines.length} lines`);
await server.close();
