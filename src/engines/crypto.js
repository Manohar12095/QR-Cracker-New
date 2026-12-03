/* Modern cryptography in the browser: Web Crypto plus the bundled noble libraries. Keys and text stay on the device. */
const enc = new TextEncoder();
const dec = new TextDecoder();
const MAGIC = [0x51, 0x4c, 0x31];           // "QL1"
export const ITERATIONS = 600000;
const MAX_ITERATIONS = 2000000;

export class CryptoError extends Error {}

export const bytes = (x) => (typeof x === 'string' ? enc.encode(x) : new Uint8Array(x));
export const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
export const toHex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

export function toB64(data) {
  const u = new Uint8Array(data);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromB64(text) {
  const clean = String(text).replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 === 1) throw new CryptoError('This is not valid Base64 text.');
  return Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
}

function noble() {
  if (!globalThis.Noble) throw new CryptoError('The cryptography library did not load. Reload the page.');
  return globalThis.Noble;
}

export async function digest(alg, data) {
  return toHex(await crypto.subtle.digest(alg, bytes(data)));
}

export function sha3Hex(bits, data) {
  const N = noble();
  return toHex((bits === 512 ? N.sha3_512 : N.sha3_256)(bytes(data)));
}

export async function hmacHex(alg, keyText, message) {
  const key = await crypto.subtle.importKey('raw', bytes(keyText), { name: 'HMAC', hash: alg }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, bytes(message)));
}

export async function pbkdf2(password, salt, iterations, hash, length) {
  const base = await crypto.subtle.importKey('raw', bytes(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: bytes(salt), iterations, hash }, base, length * 8);
  return new Uint8Array(bits);
}

export async function argon2id(password, salt, { t = 3, m = 65536, p = 1, dkLen = 32 } = {}) {
  return noble().argon2idAsync(bytes(password), bytes(salt), { t, m, p, dkLen });
}

const ALGORITHMS = { aes: 1, chacha: 2 };

/** Encrypt text with a password. Output: Base64 of "QL1" | algorithm | iterations | salt | nonce | ciphertext+tag. */
export async function encryptText(password, plaintext, algorithm = 'aes') {
  if (!password) throw new CryptoError('Enter a password first.');
  if (!ALGORITHMS[algorithm]) throw new CryptoError('Choose AES-256-GCM or ChaCha20-Poly1305.');
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const header = new Uint8Array(36);
  header.set(MAGIC, 0);
  header[3] = ALGORITHMS[algorithm];
  new DataView(header.buffer).setUint32(4, ITERATIONS);
  header.set(salt, 8);
  header.set(nonce, 24);
  const key = await pbkdf2(password, salt, ITERATIONS, 'SHA-256', 32);
  const data = bytes(plaintext);
  let body;
  if (algorithm === 'aes') {
    const k = await crypto.subtle.importKey('raw', key, { name: 'AES-GCM' }, false, ['encrypt']);
    body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: header, tagLength: 128 }, k, data));
  } else {
    body = noble().chacha20poly1305(key, nonce, header).encrypt(data);
  }
  const out = new Uint8Array(header.length + body.length);
  out.set(header, 0);
  out.set(body, header.length);
  return toB64(out);
}

export async function decryptText(password, container) {
  const data = fromB64(container);
  if (data.length < 52 || data[0] !== MAGIC[0] || data[1] !== MAGIC[1] || data[2] !== MAGIC[2]) {
    throw new CryptoError('This does not look like text encrypted by this tool.');
  }
  const algorithm = data[3] === 1 ? 'aes' : data[3] === 2 ? 'chacha' : null;
  if (!algorithm) throw new CryptoError('Unknown encryption method in this text.');
  const iterations = new DataView(data.buffer, data.byteOffset).getUint32(4);
  if (iterations < 1 || iterations > MAX_ITERATIONS) throw new CryptoError('The iteration count in this text is out of range.');
  const header = data.slice(0, 36);
  const salt = data.slice(8, 24);
  const nonce = data.slice(24, 36);
  const body = data.slice(36);
  const key = await pbkdf2(password, salt, iterations, 'SHA-256', 32);
  let plain;
  try {
    if (algorithm === 'aes') {
      const k = await crypto.subtle.importKey('raw', key, { name: 'AES-GCM' }, false, ['decrypt']);
      plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: header, tagLength: 128 }, k, body));
    } else {
      plain = noble().chacha20poly1305(key, nonce, header).decrypt(body);
    }
  } catch (e) {
    throw new CryptoError('Wrong password, or the encrypted text was changed.');
  }
  return dec.decode(plain);
}

export async function rsaKeyPair(purpose, bits = 2048) {
  const publicExponent = new Uint8Array([1, 0, 1]);
  if (purpose === 'encrypt') {
    return crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: bits, publicExponent, hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
  }
  return crypto.subtle.generateKey({ name: 'RSA-PSS', modulusLength: bits, publicExponent, hash: 'SHA-256' }, true, ['sign', 'verify']);
}

export async function rsaEncrypt(publicKey, text) {
  const data = bytes(text);
  if (data.length > 190) throw new CryptoError('RSA-OAEP with a 2048-bit key holds up to 190 bytes. Use a shorter message, or encrypt a key with RSA and the message with AES.');
  return toB64(await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, data));
}

export async function rsaDecrypt(privateKey, b64) {
  try {
    return dec.decode(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, fromB64(b64)));
  } catch (e) {
    throw new CryptoError('Could not decrypt: the private key does not match, or the text was changed.');
  }
}

export async function rsaSign(privateKey, text) {
  return toB64(await crypto.subtle.sign({ name: 'RSA-PSS', saltLength: 32 }, privateKey, bytes(text)));
}

export async function rsaVerify(publicKey, text, signatureB64) {
  return crypto.subtle.verify({ name: 'RSA-PSS', saltLength: 32 }, publicKey, fromB64(signatureB64), bytes(text));
}

export async function pem(key, format) {
  const data = await crypto.subtle.exportKey(format, key);
  const label = format === 'spki' ? 'PUBLIC' : 'PRIVATE';
  const body = toB64(data).match(/.{1,64}/g).join('\n');
  return `-----BEGIN ${label} KEY-----\n${body}\n-----END ${label} KEY-----`;
}
