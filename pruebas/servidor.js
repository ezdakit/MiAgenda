// La app en local con Google y el centro simulados: npm run local
// Sirve app/ con otra configuración, hace de pantalla de cuentas de Google y
// ejecuta los programas de plantilla/ con hojas en memoria.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { programa } from '../plantilla/junta.js';
import { CLIENTE, nuevoCentro, token } from './gas.js';

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const TIPOS = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};
export const CUENTAS = {
  'lucia@gmail.com': 'Lucía Ferrer',
  'marta@gmail.com': 'Marta Ruiz',
  'nadie@gmail.com': 'Persona Ajena',
};
export const CENTRO_NORTE = 'AKfycbCENTRO_NORTE_PRUEBA';
export const CENTRO_SUR = 'AKfycbCENTRO_SUR_PRUEBA';

export function arranca(puerto = 0) {
  // Dos hojas copiadas de la plantilla y sin crear todavía.
  const centros = { [CENTRO_NORTE]: nuevoCentro('lucia@gmail.com'), [CENTRO_SUR]: nuevoCentro('marta@gmail.com') };
  const servidor = http.createServer((q, r) => {
    const url = new URL(q.url, 'http://localhost');
    const manda = (cod, tipo, cuerpo) =>
      r.writeHead(cod, { 'content-type': tipo + '; charset=utf-8', 'cache-control': 'no-store' }).end(cuerpo);
    const m = /^\/s\/([\w-]+)\/exec$/.exec(url.pathname);
    if (m) {
      let c = '';
      q.on('data', (x) => (c += x)).on('end', () =>
        centros[m[1]]
          ? manda(200, 'application/json', JSON.stringify(centros[m[1]].pide(JSON.parse(c))))
          : manda(404, 'text/html', 'No existe'),
      );
      return;
    }
    // En otro origen (127.0.0.1), como en la realidad: el service worker no debe verla.
    if (url.pathname === '/google') {
      const p = url.searchParams;
      const botones = Object.entries(CUENTAS).map(([correo, name]) => {
        const f = new URLSearchParams({ state: p.get('state'), id_token: token(correo, p.get('nonce'), { name }) });
        return `<p><a href="${p.get('redirect_uri')}#${f}">${correo}</a></p>`;
      });
      manda(200, 'text/html', '<h1>Google simulado</h1>' + botones.join(''));
      return;
    }
    if (url.pathname === '/programa.txt') {
      manda(200, 'text/plain', programa());
      return;
    }
    if (url.pathname === '/appsscript.json') {
      manda(200, 'application/json', fs.readFileSync(path.join(APP, '../plantilla/appsscript.json'), 'utf8'));
      return;
    }
    if (url.pathname === '/config.js') {
      const real = fs.readFileSync(path.join(APP, 'config.js'), 'utf8');
      manda(
        200,
        'text/javascript',
        real
          .replace(/CLIENT_ID = '.*?'/, `CLIENT_ID = '${CLIENTE}'`)
          .replace(/URL_GOOGLE = '.*?'/, `URL_GOOGLE = 'http://127.0.0.1:${servidor.address().port}/google'`)
          .replace(/https:\/\/script\.google\.com\/macros/, ''),
      );
      return;
    }
    const f = path.join(APP, url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
    if (!f.startsWith(APP + path.sep) || !fs.existsSync(f)) manda(404, 'text/plain', 'No existe');
    else
      r.writeHead(200, {
        'content-type': TIPOS[path.extname(f)] || 'application/octet-stream',
        'cache-control': 'no-store',
      }).end(fs.readFileSync(f));
  });
  return new Promise((bien) =>
    servidor.listen(puerto, () =>
      bien({ url: `http://localhost:${servidor.address().port}/`, centros, cierra: () => servidor.close() }),
    ),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const s = await arranca(8080);
  console.log(
    `App en ${s.url}\nPara crear un centro como lucia@gmail.com, pega:\nhttps://script.google.com/macros/s/${CENTRO_NORTE}/exec`,
  );
}
