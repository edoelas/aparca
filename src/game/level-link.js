/* Niveles dentro de un enlace: n1-<datos>, con el JSON compacto, comprimido con deflate y escrito
   en base 62 (solo letras y cifras). */
import { LevelError } from './level.js';
import { packReplay, unpackReplay } from './replay.js';

export const SHARE_URL = 'https://edoelas.github.io/aparca/'; // dónde se sirve el juego

const PREFIX = 'n1-';
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export const isLevelCode = (code) => code.startsWith(PREFIX);

/** Añade al código de un nivel un tiempo que superar, en décimas: n1-….r124. */
export const addChallenge = (code, seconds) => `${code}.r${Math.round(seconds * 10)}`;

/** Añade al código de un nivel una partida, para verla repetida: n1-….v<datos>. */
export const addReplay = async (code, replay) => `${code}.v${await compress(JSON.stringify(packReplay(replay)))}`;

/** Separa el código del nivel, el tiempo del reto, en segundos, y el código de la repetición; null si no los hay. */
export function splitLink(text) {
  const [, code, tenths, replay] = text.match(/^(.*?)(?:\.r(\d{1,5})|\.v([0-9A-Za-z]{1,60000}))?$/s);
  return { code, challenge: tenths ? Number(tenths) / 10 : null, replay: replay ?? null };
}

export async function decodeReplay(digits) {
  try {
    return unpackReplay(JSON.parse(await expand(digits)));
  } catch {
    throw new LevelError('errReplay');
  }
}

async function pipe(bytes, transform) {
  const stream = new Blob([bytes]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function compress(text) {
  const data = await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw'));
  let number = 1n; // el 1 inicial conserva los ceros de la izquierda
  for (const byte of data) number = (number << 8n) | BigInt(byte);
  let digits = '';
  for (; number; number /= 62n) digits = ALPHABET[Number(number % 62n)] + digits;
  return digits;
}

async function expand(digits) {
  let number = 0n;
  for (const char of digits) {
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

export const encodeLevel = async (text) => PREFIX + (await compress(JSON.stringify(JSON.parse(text))));

export async function decodeLevel(code) {
  if (!/^n1-[0-9A-Za-z]{1,20000}$/.test(code)) throw new LevelError('errLinkBroken');
  return expand(code.slice(PREFIX.length));
}
