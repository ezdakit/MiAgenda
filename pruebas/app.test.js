import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const APP = new URL('../app/', import.meta.url);
const lee = (f) => fs.readFileSync(new URL(f, APP), 'utf8');

test('la app sin conexión lleva todos sus archivos', () => {
  const lista = [...lee('sw.js').matchAll(/^ {2}'(.+?)',$/gm)].map((m) => m[1]);
  for (const f of fs.readdirSync(new URL('js/', APP))) assert.ok(lista.includes('js/' + f), f + ' falta en sw.js');
  for (const f of lista) assert.ok(fs.existsSync(new URL(f, APP)), f + ' no existe');
});

test('la app y la plantilla usan el mismo identificador de Google y la misma versión', () => {
  const g = fs.readFileSync(new URL('../plantilla/Config.gs', import.meta.url), 'utf8');
  const c = lee('config.js');
  assert.equal(/CLIENT_ID = '(.*?)'/.exec(c)[1], /CLIENT_ID = '(.*?)'/.exec(g)[1]);
  assert.equal(/VERSION_PLANTILLA = (\d+)/.exec(c)[1], /VERSION = (\d+)/.exec(g)[1]);
});
