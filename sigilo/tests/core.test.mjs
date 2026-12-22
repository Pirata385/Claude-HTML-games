// Run from the repository root: node --test sigilo/tests/core.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const Sigilo = new Function(html.match(/<script id="core">([\s\S]*?)<\/script>/)[1] + '\nreturn Sigilo;')();
const bytes = (s) => new TextEncoder().encode(s);
const same = (a, b) => assert.ok(Buffer.from(a).equals(Buffer.from(b)), 'bytes differ');

test('round trip keeps text and file name byte for byte', async () => {
  const all = Uint8Array.from({ length: 1000 }, (_, i) => i & 255);
  const cases = [bytes('a'), bytes('Olá, ção 🌌\r\nlinha 2\n'), all, bytes('repete '.repeat(5000))];
  for (const input of cases) {
    const { zip } = await Sigilo.lock(input, 'anotações.txt', 'senha é 🔑');
    const out = await Sigilo.unlock(zip, 'senha é 🔑');
    same(out.bytes, input);
    assert.equal(out.name, 'anotações.txt');
  }
});

test('every short length round trips', async () => {
  for (let n = 1; n <= 24; n++) {
    const input = crypto.getRandomValues(new Uint8Array(n));
    same((await Sigilo.decryptText(await Sigilo.encryptText(input, 'x', 'p'), 'p')).bytes, input);
  }
});

test('composed and decomposed accents are the same password', async () => {
  const { zip } = await Sigilo.lock(bytes('oi'), 'a.txt', 'caf\u00e9');
  same((await Sigilo.unlock(zip, 'cafe\u0301')).bytes, bytes('oi'));
});

test('the extracted star map also opens', async () => {
  const { sky } = await Sigilo.lock(bytes('oi'), 'a.txt', 'p');
  assert.match(new TextDecoder().decode(sky), /^[\u2800-\u28ff\n]+$/);
  same((await Sigilo.unlock(sky, 'p')).bytes, bytes('oi'));
});

test('wrong password is rejected by both layers', async () => {
  const { zip, sky } = await Sigilo.lock(bytes('segredo'), 'a.txt', 'certa');
  for (const pw of ['errada', 'Certa', 'certa ']) {
    await assert.rejects(Sigilo.unlock(zip, pw), Sigilo.SigiloError);
    await assert.rejects(Sigilo.unlock(sky, pw), Sigilo.SigiloError);
  }
});

test('the zip does not open with the plain password, only with the hardened one', async () => {
  const { zip } = await Sigilo.lock(bytes('oi'), 'a.txt', 'p');
  const at = 30 + 7 + 11, salt = zip.slice(at, at + 16), check = zip.slice(at + 16, at + 18);
  const derive = async (pw) => {
    const key = await crypto.subtle.importKey('raw', bytes(pw), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-1', salt, iterations: 1000 }, key, 528)).slice(64);
  };
  const hardened = await Sigilo.harden('p', salt);
  assert.match(hardened, /^[0-9a-f]{64}$/);
  same(await derive(hardened), check);
  assert.notEqual(hardened, await Sigilo.harden('p', crypto.getRandomValues(new Uint8Array(16))));
});

test('files made by the first version still open', async () => {
  const old = Uint8Array.from(Buffer.from('UEsDBDMAAQBjAAAAIQAAAAAA1gAAACIBAAAHAAsAY2V1LnR4dAGZBwACAEFFAwgALAxs5lz70KtNEW6Y99u1yBD3ei6SBmsftKU5fxEZmLPQDdQDODJtfdDwvVkNHJ8hUWZQkywcMbK6Qh413t10uM7nlTzVQX8u+jfcidnsieKZtG2baJod3j7SfRQd7yJcYQMXvyLPtCrEXFchHD/73vC4HcIeww8Y5yiy/3hsWSV/JxqAwwcYgd8cXSV0+/fqZIVdORFyK0SMt8HrdWYvsE0dg/s0RCB2BSD+lMowycX9+XTXOc+b3yo5IgVgE9XlYmJoYzFszFUK0frVtzb/pYTeFvcj0FBLAQIzADMAAQBjAAAAIQAAAAAA1gAAACIBAAAHAAsAAAAAAAAAAAAAAAAAAABjZXUudHh0AZkHAAIAQUUDCABQSwUGAAAAAAEAAQBAAAAABgEAAAAA', 'base64'));
  const out = await Sigilo.unlock(old, 'senha antiga');
  same(out.bytes, bytes('versão antiga'));
  assert.equal(out.name, 'velho.txt');
  await assert.rejects(Sigilo.unlock(old, 'errada'), Sigilo.SigiloError);
});

test('damaged, truncated and foreign files give a friendly error', async () => {
  const { zip } = await Sigilo.lock(bytes('segredo '.repeat(50)), 'a.txt', 'p');
  const flipped = zip.slice(); flipped[120] ^= 1;
  const bad = [flipped, zip.slice(0, 200), zip.slice(0, 3), zip.slice(50), bytes('PK qualquer coisa que não é zip'), bytes('texto comum'), zip.slice(0, -30)];
  for (const file of bad) await assert.rejects(Sigilo.unlock(file, 'p'), Sigilo.SigiloError);
});

test('same input never gives the same sky, and length is masked', async () => {
  const lengths = new Set(), skies = new Set();
  for (let i = 0; i < 8; i++) { const s = await Sigilo.encryptText(bytes('igual'), 'a', 'p'); lengths.add(s.length); skies.add(Buffer.from(s).toString('hex')); }
  assert.equal(skies.size, 8);
  assert.ok(lengths.size > 1);
});

test('cipher output looks uniform even for monotonous text', async () => {
  const raw = Sigilo.fromStars(await Sigilo.encryptText(new Uint8Array(200000).fill(97), 'a', 'p'));
  const count = new Array(256).fill(0);
  for (const b of raw) count[b]++;
  const e = raw.length / 256, chi = count.reduce((s, c) => s + (c - e) ** 2 / e, 0);
  assert.ok(chi < 400, `chi-square ${chi}`); // 255 degrees of freedom; 400 is far beyond p = 1e-7
});

test('a star map with one changed star is rejected', async () => {
  const sky = await Sigilo.encryptText(bytes('segredo '.repeat(20)), 'a', 'p');
  for (const at of [17, 60, 120]) {
    const raw = Sigilo.fromStars(sky); raw[at] ^= 1;
    await assert.rejects(Sigilo.decryptText(Sigilo.toStars(raw), 'p'), Sigilo.SigiloError);
  }
});
