import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { digest, sha3Hex, hmacHex, pbkdf2, argon2id, encryptText, decryptText, rsaKeyPair, rsaEncrypt, rsaDecrypt, rsaSign, rsaVerify, toB64, fromB64, CryptoError } from '../../src/engines/crypto.js';

runInThisContext(readFileSync(fileURLToPath(new URL('../../vendor/noble-crypto.js', import.meta.url)), 'utf8'));

test('SHA-256 and SHA-512 known answers', async () => {
  assert.equal(await digest('SHA-256', 'abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.match(await digest('SHA-512', 'abc'), /^ddaf35a193617aba/);
});

test('SHA3-256 of the empty string', () => {
  assert.equal(sha3Hex(256, ''), 'a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a');
});

test('HMAC-SHA-256 known answer', async () => {
  assert.equal(await hmacHex('SHA-256', 'key', 'The quick brown fox jumps over the lazy dog'), 'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
});

test('PBKDF2-HMAC-SHA-256 known answer (1 iteration)', async () => {
  const k = await pbkdf2('password', 'salt', 1, 'SHA-256', 32);
  assert.equal(Buffer.from(k).toString('hex'), '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b');
});

test('Argon2id is deterministic, the right length, and changes with the salt', async () => {
  const a = await argon2id('password', 'saltsalt', { t: 1, m: 64, p: 1, dkLen: 32 });
  const b = await argon2id('password', 'saltsalt', { t: 1, m: 64, p: 1, dkLen: 32 });
  const c = await argon2id('password', 'othersalt', { t: 1, m: 64, p: 1, dkLen: 32 });
  assert.equal(a.length, 32);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('AES-256-GCM and ChaCha20-Poly1305 round trip, reject the wrong password and any change', async () => {
  for (const alg of ['aes', 'chacha']) {
    const sealed = await encryptText('correct horse', 'Secret message: தமிழ் ✓', alg);
    assert.equal(await decryptText('correct horse', sealed), 'Secret message: தமிழ் ✓');
    await assert.rejects(decryptText('wrong horse', sealed), CryptoError);
    const raw = fromB64(sealed);
    raw[raw.length - 1] ^= 1;
    await assert.rejects(decryptText('correct horse', toB64(raw)), CryptoError);
  }
});

test('the same message encrypts differently each time (random salt and nonce)', async () => {
  const x = await encryptText('pw', 'same', 'aes');
  const y = await encryptText('pw', 'same', 'aes');
  assert.notEqual(x, y);
});

test('garbage input to decrypt gives a clear error', async () => {
  await assert.rejects(decryptText('pw', 'not base64!'), CryptoError);
  await assert.rejects(decryptText('pw', toB64(new Uint8Array(60))), CryptoError);
});

test('RSA-OAEP encrypt and decrypt, and RSA-PSS sign and verify with tamper detection', async () => {
  const enc = await rsaKeyPair('encrypt', 2048);
  const ct = await rsaEncrypt(enc.publicKey, 'hello RSA');
  assert.equal(await rsaDecrypt(enc.privateKey, ct), 'hello RSA');
  await assert.rejects(rsaEncrypt(enc.publicKey, 'x'.repeat(200)), CryptoError);
  const sig = await rsaKeyPair('sign', 2048);
  const s = await rsaSign(sig.privateKey, 'message');
  assert.equal(await rsaVerify(sig.publicKey, 'message', s), true);
  assert.equal(await rsaVerify(sig.publicKey, 'messagE', s), false);
});

test('no Math.random in the security code', () => {
  for (const f of ['src/engines/crypto.js', 'src/engines/common.js', 'src/engines/quiz.js']) {
    const src = readFileSync(fileURLToPath(new URL('../../' + f, import.meta.url)), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/Math\.random/.test(code), f);
  }
});
