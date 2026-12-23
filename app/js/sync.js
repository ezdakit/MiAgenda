// Conversación con el programa de cada centro (plantilla/Codigo.gs).
import { C, S, U, YO, aviso, cambian, cita, guarda, guardaCentro, misC, olvidaCentro, pac } from './estado.js';
import { pinta, pintaSiSePuede } from './main.js';
import { pd, pl } from './util.js';
import { urlCentro } from '../config.js';

/** Petición al centro. Los errores llevan `codigo`; 'red' significa que no ha llegado. */
export async function pide(id, cuerpo) {
  let r;
  try {
    // Como text/plain el navegador no hace la consulta previa (CORS) que Apps Script no sabe responder.
    const resp = await fetch(urlCentro(id), {
      method: 'POST',
      body: JSON.stringify(cuerpo),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(45000),
    });
    r = await resp.json();
  } catch (e) {
    throw Object.assign(new Error('No se ha podido hablar con el centro. Comprueba la conexión.'), { codigo: 'red' });
  }
  if (!r.ok) throw Object.assign(new Error(String(r.mensaje || 'Algo ha fallado.')), { codigo: r.error || 'interno' });
  return r;
}

// ---------- traducir lo que llega ----------
// Los datos vienen de una hoja que se puede tocar a mano y de centros ajenos a
// esta app: cada campo se fuerza a su tipo antes de usarlo.
const T = (x) => String(x ?? '');
const N = (x, d = 0) => (Number.isFinite(+x) ? Math.round(+x) : d);
const esF = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(pd(x));
const color = (x) => (/^#[0-9a-f]{6}$/i.test(x) ? x : '#0f766e');
const aCita = (c, x) => ({
  id: T(x.id),
  f: T(x.f),
  ini: Math.min(1435, Math.max(0, N(x.ini))),
  dur: Math.max(5, N(x.dur, 45)),
  pac: T(x.pac),
  pro: x.pro === c.correo ? YO : T(x.pro),
  st: ['ok', 'no', 'can'].includes(x.st) ? x.st : 'ok',
  nota: T(x.nota),
  av: N(x.av, -1),
  ser: x.ser ? T(x.ser) : null,
  rev: N(x.rev),
  por: T(x.por),
});
const deCita = (c, v) => v && { ...v, pro: v.pro === YO ? c.correo : v.pro };

export function recibe(c, r) {
  if (r.citas) {
    const m = new Map(r.completo ? [] : c.citas.map((x) => [x.id, x]));
    for (const id of r.fuera || []) m.delete(id);
    for (const x of r.citas) if (esF(x.f)) m.set(T(x.id), aCita(c, x));
    c.citas = [...m.values()];
  }
  if (r.config) {
    const g = r.config;
    const yo = (e) => (e === c.correo ? YO : T(e));
    const dias = {};
    for (let d = 1; d <= 7; d++) dias[d] = (g.centro.horario?.[d] || []).map((t) => [N(t[0]), N(t[1])]);
    Object.assign(c, {
      n: T(g.centro.nombre) || 'Centro',
      c: color(g.centro.color),
      dur: N(g.centro.duracion, 45),
      cp: !!g.centro.copias,
      dias,
      cierres: (g.centro.cierres || []).filter(esF),
      sup: yo(g.supervisor.correo) === YO,
      own: T(g.supervisor.correo),
      ownN: T(g.supervisor.nombre),
      // Quien no tiene disciplina no atiende: se conserva para poner nombre a citas antiguas.
      pros: g.usuarios.map((p) => ({
        em: yo(p.correo),
        correo: T(p.correo),
        n: T(p.nombre),
        d: T(p.disciplina),
        st: p.disciplina ? T(p.estado) : 'baja',
        fuera: p.estado === 'baja',
      })),
      pacs: g.pacientes.map((p) => ({
        id: T(p.id),
        n: T(p.nombre) || '—',
        tel: T(p.telefono),
        baja: !!p.baja,
        pros: (p.pros || []).map(yo),
      })),
    });
  }
  c.rev = N(r.rev);
  c.ver = N(r.version);
  c.visto = Date.now();
  c.fallo = null;
  cambian();
}

// ---------- sincronizar ----------
const enMarcha = {};
const LOTE = 200;

export async function sincroniza(id) {
  const c = C(id);
  if (!c?.ses) return;
  if (enMarcha[id]) {
    enMarcha[id] = 2;
    return;
  }
  enMarcha[id] = 1;
  let otra = false;
  try {
    const lote = S.q.filter((o) => o.c === id).slice(0, LOTE);
    const r = await pide(id, {
      op: 'sync',
      sesion: c.ses,
      desde: c.rev || 0,
      cambios: lote.map((o) => ({ id: o.id, base: o.base, rep: o.rep, val: deCita(c, o.val) })),
    });
    if (C(id) !== c) return;
    const antes = c.rev;
    recibe(c, r);
    if (lote.length) resuelve(c, lote, r);
    if (antes !== c.rev || lote.length) guardaCentro(c);
    guarda();
    // Lo que se haya cambiado durante el envío se queda para el siguiente.
    otra = enMarcha[id] === 2 || S.q.some((o) => o.c === id);
  } catch (e) {
    if (C(id) !== c) return;
    c.fallo = e.codigo || 'interno';
    if (!e.codigo) console.error(e);
    if (e.codigo === 'sesion') {
      c.ses = null;
      guardaCentro(c);
    } else if (e.codigo === 'acceso') {
      olvidaCentro(id);
      aviso(`Ya no tienes acceso a ${c.n}. Sus datos se han borrado de este móvil.`);
    }
  } finally {
    delete enMarcha[id];
  }
  pintaSiSePuede();
  if (otra) sincroniza(id);
}

function resuelve(c, lote, r) {
  const enviado = new Map(lote.map((o) => [o.id, o]));
  const saca = (id) => {
    const i = S.q.findIndex((o) => o.c === c.id && o.id === id);
    if (i < 0) return null;
    // Si es otro objeto, la persona ha vuelto a cambiarla mientras se enviaba.
    if (S.q[i] === enviado.get(id)) S.q.splice(i, 1);
    return S.q[i]?.id === id ? S.q[i] : null;
  };
  for (const id of r.hechos || []) {
    const nuevo = saca(id);
    if (nuevo) nuevo.base = c.citas.find((x) => x.id === id)?.rev || 0;
  }
  for (const { id, actual } of r.conflictos || []) {
    const o = saca(id) || enviado.get(id);
    S.q = S.q.filter((x) => !(x.c === c.id && x.id === id));
    S.conf = S.conf.filter((x) => x.id !== id);
    S.conf.push({ c: c.id, id, val: o.val, rep: o.rep, actual: actual && aCita(c, actual) });
  }
  const no = r.rechazados || [];
  for (const { id } of no) saca(id);
  if (no.length) {
    const p = pac((enviado.get(no[0].id)?.val || cita(no[0].id) || {}).pac).n;
    aviso(`No se ha guardado ${no.length > 1 ? pl(no.length, 'cambio') : 'la cita de ' + p}. ${no[0].motivo}`);
  }
  cambian();
}

export const sincronizaTodo = () => Promise.all(misC().map((c) => sincroniza(c.id)));

let tSube;
export function subePronto() {
  clearTimeout(tSube);
  tSube = setTimeout(sincronizaTodo, 700);
}

/** Cambios de gestión (equipo, pacientes, horario). Necesitan conexión. */
export async function gestiona(c, accion, datos, msg) {
  if (U.espera) return null;
  U.espera = true;
  pinta();
  try {
    if (!c.ses) throw new Error(`Vuelve a entrar en ${c.n} para hacer cambios.`);
    const r = await pide(c.id, { op: 'gestion', sesion: c.ses, desde: c.rev || 0, accion, datos });
    // Un envío de citas en marcha puede haber traído ya algo más nuevo.
    if (r.rev >= c.rev) recibe(c, r);
    guardaCentro(c);
    if (msg) aviso(msg);
    return r.hecho || {};
  } catch (e) {
    aviso(e.codigo === 'red' ? 'Para esto necesitas conexión. Prueba otra vez en un momento.' : e.message);
    return null;
  } finally {
    U.espera = false;
    pinta();
  }
}
