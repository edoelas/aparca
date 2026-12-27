/* Niveles dentro de un enlace: n1-<datos>, con el JSON compacto, comprimido con deflate y escrito
   en base 62 (solo letras y cifras). */
import { LevelError } from './level.js';

const PREFIX = 'n1-';
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export const isLevelCode = (code) => code.startsWith(PREFIX);

/** Añade al código de un nivel un tiempo que superar, en décimas: n1-….r124. */
export const addChallenge = (code, seconds) => `${code}.r${Math.round(seconds * 10)}`;

/** Separa el código del nivel y el tiempo del reto, en segundos, o null si no lo hay. */
export function splitChallenge(text) {
  const [, code, tenths] = text.match(/^(.*?)(?:\.r(\d{1,5}))?$/s);
  return { code, challenge: tenths ? Number(tenths) / 10 : null };
}

async function pipe(bytes, transform) {
  const stream = new Blob([bytes]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeLevel(text) {
  const compact = JSON.stringify(JSON.parse(text));
  const data = await pipe(new TextEncoder().encode(compact), new CompressionStream('deflate-raw'));
  let number = 1n; // el 1 inicial conserva los ceros de la izquierda
  for (const byte of data) number = (number << 8n) | BigInt(byte);
  let digits = '';
  for (; number; number /= 62n) digits = ALPHABET[Number(number % 62n)] + digits;
  return PREFIX + digits;
}

export async function decodeLevel(code) {
  if (!/^n1-[0-9A-Za-z]{1,20000}$/.test(code)) throw new LevelError('errLinkBroken');
  let number = 0n;
  for (const char of code.slice(PREFIX.length)) {
    number = number * 62n + BigInt(ALPHABET.indexOf(char));
  }
  const bytes = [];
  for (; number > 1n; number >>= 8n) bytes.push(Number(number & 255n));
  const data = await pipe(
    new Uint8Array(bytes.reverse()),
    new DecompressionStream('deflate-raw'),
  );
  return new TextDecoder().decode(data);
}
