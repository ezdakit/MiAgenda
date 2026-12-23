// Un Google Apps Script de mentira: ejecuta los .gs de plantilla/ tal cual, con
// una hoja en memoria y una firma de Google propia. Solo para pruebas.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CLIENTE = 'cliente-de-prueba.apps.googleusercontent.com';
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
const b64 = (x) => Buffer.from(x).toString('base64url');

export const nonceDe = (implantacion, sal) =>
  crypto
    .createHash('sha256')
    .update(implantacion + ':' + sal)
    .digest('base64url');

/** Un token como los de Google. `cambios` altera el contenido para probar los fallos. */
export function token(correo, nonce, cambios = {}, clave = privateKey) {
  const t = Math.floor(Date.now() / 1000);
  const datos = {
    iss: 'https://accounts.google.com',
    aud: CLIENTE,
    sub: 'sub-' + correo,
    email: correo,
    email_verified: true,
    name: cambios.name || correo.split('@')[0],
    nonce,
    iat: t,
    exp: t + 3600,
    ...cambios,
  };
  const cuerpo = b64(JSON.stringify({ alg: 'RS256', kid: 'k1' })) + '.' + b64(JSON.stringify(datos));
  return cuerpo + '.' + crypto.sign('sha256', Buffer.from(cuerpo), clave).toString('base64url');
}

class Hoja {
  constructor(nombre) {
    this.nombre = nombre;
    this.d = [];
    this.max = 1000;
  }
  getName() {
    return this.nombre;
  }
  getMaxRows() {
    return this.max;
  }
  insertRowsAfter(_, n) {
    this.max += n;
  }
  getLastRow() {
    let n = this.d.length;
    while (n && !(this.d[n - 1] || []).some((x) => x !== '' && x !== undefined)) n--;
    return n;
  }
  deleteRow(f) {
    this.d.splice(f - 1, 1);
    this.max--;
  }
  setFrozenRows() {}
  protect() {
    const p = { setDescription: () => p, setWarningOnly: () => p };
    return p;
  }
  getRange(f, c, nf = 1, nc = 1) {
    const h = this;
    if (f < 1 || nf < 1 || f + nf - 1 > h.max) throw new Error('Rango fuera de la hoja');
    const r = {
      setNumberFormat: () => r,
      setNumberFormats: () => r,
      setFontWeight: () => r,
      setBackground: () => r,
      getValues: () =>
        Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => h.d[f - 1 + i]?.[c - 1 + j] ?? '')),
      setValues(v) {
        if (v.length !== nf || v.some((x) => x.length !== nc)) throw new Error('Tamaño distinto');
        v.forEach((fila, i) => {
          while (h.d.length < f + i) h.d.push([]);
          fila.forEach((x, j) => {
            if (typeof x === 'string' && /^[=+]/.test(x)) throw new Error('Se ha escrito una fórmula: ' + x);
            h.d[f - 1 + i][c - 1 + j] = typeof x === 'string' ? x.replace(/^'/, '') : x;
          });
        });
        return r;
      },
    };
    return r;
  }
}

/** Un centro: su hoja, sus propiedades y su programa. */
export function nuevoCentro(dueno, { cliente = CLIENTE } = {}) {
  const hojas = [];
  const props = {};
  const cache = {};
  const bytes = (b) => [...new Int8Array(b)];
  const buf = (x) => Buffer.from(x.map((n) => n & 255));
  const almacen = {
    getProperties: () => ({ ...props }),
    getProperty: (k) => props[k] ?? null,
    setProperty: (k, v) => {
      props[k] = String(v);
    },
    deleteProperty: (k) => {
      delete props[k];
    },
  };
  const libro = {
    getSheetByName: (n) => hojas.find((h) => h.nombre === n) || null,
    getSheets: () => hojas,
    insertSheet: (n) => {
      const h = new Hoja(n);
      hojas.push(h);
      return h;
    },
    getSpreadsheetTimeZone: () => 'Europe/Madrid',
  };
  const ctx = vm.createContext({
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => libro, flush() {} },
    PropertiesService: { getScriptProperties: () => almacen },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => cache[k] ?? null,
        put: (k, v) => {
          cache[k] = v;
        },
      }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => dueno }) },
    UrlFetchApp: {
      fetch: () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ keys: [jwk] }) }),
    },
    ContentService: {
      MimeType: { JSON: 1 },
      createTextOutput: (t) => ({
        texto: t,
        setMimeType() {
          return this;
        },
      }),
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 1 },
      Charset: { UTF_8: 1 },
      computeDigest: (_, t) => bytes(crypto.createHash('sha256').update(t, 'utf8').digest()),
      base64EncodeWebSafe: (b) => buf(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64DecodeWebSafe: (t) => bytes(Buffer.from(t, 'base64url')),
      newBlob: (b) => ({ getDataAsString: () => buf(b).toString('utf8') }),
      getUuid: () => crypto.randomUUID(),
      formatDate: (d, _, f) => {
        const s = d.toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' });
        return f === 'HH:mm' ? s.slice(11, 16) : s.slice(0, f.length);
      },
    },
  });
  for (const f of ['Config', 'Hoja', 'Identidad', 'Codigo']) {
    let codigo = fs.readFileSync(path.join(RAIZ, 'plantilla', f + '.gs'), 'utf8');
    if (f === 'Config') codigo = codigo.replace(/CLIENT_ID = '.*?'/, `CLIENT_ID = '${cliente}'`);
    vm.runInContext(codigo, ctx, { filename: f + '.gs' });
  }
  return {
    props,
    hoja: (n) => libro.getSheetByName(n)?.d,
    correr: (js) => vm.runInContext(js, ctx),
    pide: (p) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(p) } }).texto),
  };
}
