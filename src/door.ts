/**
 * The password of the published game. The build seals the code of the game with a new key each time, and that key with the
 * public half of a pair in `door.json`. The private half lies there too, but sealed with the password, which itself is written nowhere.
 * So the build needs no secret, and the game cannot be read or started from the published files without the password.
 */

/** What `door.json` holds, all of it safe to publish. The texts are Base64. */
export interface Door { rounds: number; salt: string; iv: string; sealed: string; open: string }
/** What belongs to one build: its file, and the key of that file. */
export interface Seal { file: string; iv: string; key: string }

type Bytes = Uint8Array<ArrayBuffer>;
const PAIR = { name: 'RSA-OAEP', hash: 'SHA-256' };
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));
const aes = (key: Bytes, use: KeyUsage) => crypto.subtle.importKey('raw', key, 'AES-GCM', false, [use]);

export function toText(bytes: Bytes): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
export const toBytes = (text: string): Bytes => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function through(bytes: Bytes, how: GenericTransformStream): Promise<Bytes> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(how as ReadableWritablePair<Uint8Array, Bytes>)).arrayBuffer());
}

/** Turns the password into a key. This is slow on purpose, so that trying many passwords takes long. */
export async function stretch(password: string, door: Pick<Door, 'salt' | 'rounds'>): Promise<Bytes> {
  const typed = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: toBytes(door.salt), iterations: door.rounds }, typed, 256));
}

/** Makes the contents of `door.json` for a new password. */
export async function newDoor(password: string, rounds = 1_500_000): Promise<Door> {
  const pair = await crypto.subtle.generateKey({ ...PAIR, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
  const salt = toText(random(16)), iv = random(12);
  const secret = await crypto.subtle.exportKey('pkcs8', pair.privateKey);
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(await stretch(password, { salt, rounds }), 'encrypt'), secret);
  return { rounds, salt, iv: toText(iv), sealed: toText(new Uint8Array(sealed)), open: toText(new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey))) };
}

/** Seals the code of one build. */
export async function seal(code: string, door: Door): Promise<{ data: Bytes; iv: string; key: string }> {
  const key = random(32), iv = random(12), lid = await crypto.subtle.importKey('spki', toBytes(door.open), PAIR, false, ['encrypt']);
  const small = await through(new TextEncoder().encode(code), new CompressionStream('gzip'));
  return {
    data: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key, 'encrypt'), small)),
    iv: toText(iv),
    key: toText(new Uint8Array(await crypto.subtle.encrypt(PAIR, lid, key))),
  };
}

/** The private half, or null if the password was wrong. */
export async function enter(stretched: Bytes, door: Door): Promise<CryptoKey | null> {
  let secret: ArrayBuffer;
  try { secret = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toBytes(door.iv) }, await aes(stretched, 'decrypt'), toBytes(door.sealed)); } catch { return null; }
  return crypto.subtle.importKey('pkcs8', secret, PAIR, false, ['decrypt']);
}

/** The code of the game. */
export async function unseal(data: Bytes, from: Pick<Seal, 'iv' | 'key'>, mine: CryptoKey): Promise<string> {
  const key = new Uint8Array(await crypto.subtle.decrypt(PAIR, mine, toBytes(from.key)));
  const small = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toBytes(from.iv) }, await aes(key, 'decrypt'), data));
  return new TextDecoder().decode(await through(small, new DecompressionStream('gzip')));
}
