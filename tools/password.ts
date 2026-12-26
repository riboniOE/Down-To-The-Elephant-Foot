// Sets the password of the published game: `npm run password`, then type it. It is not shown, and it is saved nowhere.
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { newDoor } from '../src/door.ts';

const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
const lines = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY });
process.stdout.write('New password: ');
const password = await new Promise<string>((done) => { lines.once('line', done); lines.once('close', () => done('')); });
lines.close();
if (!password) throw new Error('No password was typed.');
writeFileSync(new URL('../src/door.json', import.meta.url), `${JSON.stringify(await newDoor(password), null, 2)}\n`);
console.log('\nsrc/door.json is new. The password counts once this is on main and published.');
