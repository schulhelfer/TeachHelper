import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkspaceModuleLoader } from './helpers/workspace-modules.mjs';

const load = createWorkspaceModuleLoader();
const {
  createWorkspaceVaultKdf,
  decryptWorkspaceVaultText,
  deserializeWorkspaceVaultSession,
  encryptWorkspaceVaultText,
  serializeWorkspaceVaultSession,
} = await import(await load('crypto.js'));

const sampleBytes = (length) => Uint8Array.from({ length }, (_, index) => (index * 31 + (index >> 8)) % 256);

test('binary session values use standard Base64 at every chunk boundary', async () => {
  for (const length of [0, 1, 2, 3, 255, 32767, 32768, 32769, 200001]) {
    const bytes = sampleBytes(length);
    const text = await serializeWorkspaceVaultSession(bytes);
    assert.deepEqual(JSON.parse(text), ['bytes', Buffer.from(bytes).toString('base64')], String(length));
    assert.deepEqual(deserializeWorkspaceVaultSession(text), bytes, String(length));
  }
});

test('large encrypted segments keep their format and stay readable', async () => {
  const cryptoKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const kdf = createWorkspaceVaultKdf();
  const scope = { type: 'course', courseId: 1 };
  const plaintext = 'Beispieltext äöü € '.repeat(20000);
  const envelope = await encryptWorkspaceVaultText(plaintext, cryptoKey, kdf, scope);
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64');
  assert.equal(ciphertext.toString('base64'), envelope.ciphertext);
  assert.equal(ciphertext.length, new TextEncoder().encode(plaintext).length + 16);
  assert.equal(await decryptWorkspaceVaultText(envelope, cryptoKey, kdf, scope), plaintext);
});

test('native Base64 support is used and yields the same data as the fallback', async (t) => {
  const samples = [0, 1, 2, 3, 255, 32769].map(sampleBytes);
  const fallback = await Promise.all(samples.map((bytes) => serializeWorkspaceVaultSession(bytes)));
  let calls = 0;
  const restore = [
    [Uint8Array, 'fromBase64', (text) => { calls += 1; return new Uint8Array(Buffer.from(text, 'base64')); }],
    [Uint8Array.prototype, 'toBase64', function toBase64() { calls += 1; return Buffer.from(this).toString('base64'); }],
  ].map(([target, key, value]) => {
    const previous = Object.getOwnPropertyDescriptor(target, key);
    Object.defineProperty(target, key, { configurable: true, writable: true, value });
    return () => (previous ? Object.defineProperty(target, key, previous) : delete target[key]);
  });
  t.after(() => restore.forEach((undo) => undo()));
  for (const [index, bytes] of samples.entries()) {
    assert.equal(await serializeWorkspaceVaultSession(bytes), fallback[index]);
    assert.deepEqual(new Uint8Array(deserializeWorkspaceVaultSession(fallback[index])), bytes);
  }
  assert.equal(calls, samples.length * 2);
});
