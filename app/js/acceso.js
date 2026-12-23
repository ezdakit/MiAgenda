// Entrar con Google. Es una ida y vuelta de página completa, sin ventanas
// emergentes, porque en iPhone fallan cuando la app está instalada.
import { S, U, aviso, cambian, centros, guarda, guardaCentro, olvidaCentro } from './estado.js';
import { pinta } from './main.js';
import { CLIENT_ID, URL_GOOGLE } from '../config.js';
import { pide, sincroniza } from './sync.js';

const CLAVE = 'miagenda-acceso';
const b64 = (b) =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const azar = () => b64(crypto.getRandomValues(new Uint8Array(24)));

/** Identificador del centro dentro de un enlace de la app o de Apps Script. */
export function idDe(texto) {
  const t = String(texto || '').trim();
  return (/[#&]centro=([\w-]{20,200})/.exec(t) || /\/s\/([\w-]{20,200})\/exec/.exec(t) || [])[1] || null;
}
export const enlace = (...ids) => location.origin + location.pathname + '#' + ids.map((i) => 'centro=' + i).join('&');

/** Se va a Google. `crear` lleva los datos del centro si es un alta. */
export async function vaAGoogle(id, { crear = null, correo = '' } = {}) {
  if (!CLIENT_ID) {
    aviso('Falta registrar la app en Google. Todavía no se puede entrar.');
    return;
  }
  const sal = azar();
  const state = azar();
  // El nonce ata el acceso a este centro: otro no podría reutilizarlo.
  const nonce = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id + ':' + sal)));
  localStorage.setItem(CLAVE, JSON.stringify({ id, sal, state, crear, t: Date.now() }));
  const p = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: location.origin + location.pathname,
    response_type: 'id_token',
    scope: 'openid email profile',
    nonce,
    state,
  });
  correo ? p.set('login_hint', correo) : p.set('prompt', 'select_account');
  await guarda();
  location.assign(URL_GOOGLE + '?' + p);
}

/** Si venimos de Google, termina la entrada. Devuelve true si había algo que hacer. */
export async function vuelveDeGoogle() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.has('id_token') && !p.has('error')) return false;
  history.replaceState(null, '', location.pathname);
  let a = null;
  try {
    a = JSON.parse(localStorage.getItem(CLAVE));
  } catch (e) {
    // sin acceso pendiente
  }
  localStorage.removeItem(CLAVE);
  if (!a || a.state !== p.get('state') || Date.now() - a.t > 36e5) {
    aviso('Ese acceso ha caducado. Vuelve a entrar.');
    return true;
  }
  if (p.has('error')) {
    aviso(
      p.get('error') === 'access_denied' ? 'No se ha completado la entrada con Google.' : 'Google no ha dejado entrar.',
    );
    return true;
  }
  U.entrando = true;
  pinta();
  try {
    const comun = { token: p.get('id_token'), sal: a.sal, implantacion: a.id };
    const r = await pide(a.id, a.crear ? { op: 'crear', ...comun, centro: a.crear } : { op: 'entrar', ...comun });
    const viejo = centros[a.id];
    const correo = String(r.correo);
    const mismo = viejo && viejo.correo === correo;
    const vacio = { n: 'Centro', c: '#0f766e', dias: {}, cierres: [], pros: [], pacs: [], citas: [], rev: 0, dur: 45 };
    // Con otra cuenta se empieza de cero: lo guardado era de otra persona.
    if (viejo && !mismo) S.q = S.q.filter((o) => o.c !== a.id);
    const c = {
      ...(mismo ? viejo : vacio),
      id: a.id,
      correo,
      yoN: String(r.nombre),
      ses: String(r.sesion),
      fallo: null,
    };
    centros[a.id] = c;
    if (!S.orden.includes(a.id)) {
      if (!S.orden.length && !a.crear) S.pre = true;
      S.orden.push(a.id);
    }
    S.inv = null;
    if (a.crear && S.wiz) Object.assign(S.wiz, { s: 3, cid: a.id });
    cambian();
    await guardaCentro(c);
    await sincroniza(a.id);
    navigator.storage?.persist?.();
  } catch (e) {
    U.noalta = e.message;
    if (!e.codigo) console.error(e);
    if (e.codigo === 'noalta' && centros[a.id]) olvidaCentro(a.id);
  } finally {
    U.entrando = false;
    await guarda();
  }
  return true;
}
