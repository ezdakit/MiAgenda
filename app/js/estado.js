// Estado de la app y consultas sobre él.
//
// Dentro de la app, las citas y los permisos del usuario usan el correo como
// identificador, salvo el suyo, que es siempre YO: así su agenda es una sola
// aunque en cada centro entre con una cuenta distinta. La traducción se hace
// al recibir y al enviar (sync.js).
import { lee, pon, quita } from './almacen.js';
import { pinta, pintaToast } from './main.js';
import { subePronto } from './sync.js';
import { addD, ahora, hoy, wd } from './util.js';

export const YO = 'yo';

/** Lo que se conserva entre visitas. Los datos de cada centro van aparte, en `centros`. */
export let S = {
  v: 1,
  orden: [], // centros de este móvil, por identificador de implantación
  q: [], // cambios de citas sin subir: {c, id, val, base, rep}
  conf: [], // conflictos por resolver: {c, id, val, actual}
  col: {}, // color elegido en este móvil para cada centro
  ui: { tab: 'agenda', view: 'dia', date: hoy(), who: YO, fc: null, pf: null },
  wiz: null, // alta de centro a medias
  inv: null, // invitación abierta: {id, nombre, color}
  pre: false, // primera entrada: enseñar cómo instalar
  vis: false, // ya ha visto la ayuda de gestos
};
export let centros = {};

/** Lo que solo vive mientras la app está abierta. */
export const U = {
  sheet: null,
  form: null,
  arm: null,
  toast: null,
  q: '',
  rep: {
    per: 'semana',
    off: 0,
    tab: 'resumen',
    cen: '',
    pro: '',
    pac: '',
    dis: '',
    by: 'pro',
    open: null,
    no: true,
    bk: null,
    r: 'pac',
    c: 'pro',
    val: 'h',
    n: 40,
  },
};

export async function carga() {
  const g = await lee('estado');
  if (g?.v === 1) S = { ...S, ...g, ui: { ...S.ui, ...g.ui, date: hoy() } };
  for (const id of S.orden) {
    const c = await lee('centro:' + id);
    if (c) centros[id] = c;
  }
  S.orden = S.orden.filter((id) => centros[id]);
}

let fallaGuardado = false;
const avisaSiFalla = (p) =>
  p.catch((e) => {
    console.error(e);
    if (!fallaGuardado) aviso('Este móvil no deja guardar datos. No cierres la app hasta que se suban los cambios.');
    fallaGuardado = true;
  });
export const guarda = () => avisaSiFalla(pon('estado', S));
export const guardaCentro = (c) => avisaSiFalla(pon('centro:' + c.id, c));

export function olvidaCentro(id) {
  delete centros[id];
  S.orden = S.orden.filter((x) => x !== id);
  S.q = S.q.filter((o) => o.c !== id);
  S.conf = S.conf.filter((o) => o.c !== id);
  if (S.ui.fc === id) S.ui.fc = null;
  if (S.ui.pf === id) S.ui.pf = null;
  U.sheet = U.arm = null;
  cambian();
  guarda();
  avisaSiFalla(quita('centro:' + id));
}

// ---------- consultas ----------
export const ui = () => S.ui;
export const C = (id) => centros[id];
export const rol = (c) => ({ sup: c.sup, pro: c.pros.some((p) => p.em === YO && p.st !== 'baja') });
export const misC = () => S.orden.map(C).filter(Boolean);
export const supC = () => misC().filter((c) => c.sup);
export const proC = () => misC().filter((c) => !c.sup);
export const col = (c) => S.col[c.id] || c.c;

let memo = null;
/** Hay que llamarla siempre que cambien las citas, la cola o los datos de un centro. */
export const cambian = () => (memo = null);
function indice() {
  if (memo) return memo;
  const out = [];
  const pacs = new Map();
  const nombres = new Map();
  for (const c of misC()) {
    // Lo que dice el centro, con los cambios de este móvil encima.
    const m = new Map(c.citas.map((x) => [x.id, x]));
    for (const o of S.q) if (o.c === c.id) o.val ? m.set(o.id, o.val) : m.delete(o.id);
    for (const x of m.values()) out.push({ ...x, c: c.id });
    for (const p of c.pacs) pacs.set(p.id, { ...p, c: c.id });
    for (const p of c.pros) if (!nombres.has(p.em) || p.st !== 'baja') nombres.set(p.em, p.n);
  }
  out.sort((a, b) => (a.f < b.f ? -1 : a.f > b.f ? 1 : a.ini - b.ini));
  return (memo = { citas: out, pacs, nombres });
}
export const citas = () => indice().citas;
export const cita = (id) => citas().find((x) => x.id === id);
export const pac = (id) => indice().pacs.get(id) || { n: '—', pros: [], c: '' };
export const proN = (em) => indice().nombres.get(em) || em;
export const proD = (em, cid) => C(cid)?.pros.find((x) => x.em === em)?.d || '—';
export const miNombre = () => misC()[0]?.yoN || '';

export const est = (c) =>
  c.st !== 'ok' ? c.st : c.f < hoy() || (c.f === hoy() && c.ini + c.dur <= ahora()) ? 'hec' : 'pre';
export const EST = { hec: 'Realizada', pre: 'Prevista', no: 'No vino', can: 'Cancelada' };
export const abierto = (c, f) => (c.cierres.includes(f) ? [] : c.dias[wd(f)] || []);
/** Sin ningún tramo abierto: el alta se quedó a medias. */
export const sinHorario = (c) => !Object.values(c.dias).some((l) => l.length);
export const cabe = (c, f, i, d) => abierto(c, f).some((r) => i >= r[0] && i + d <= r[1]);

export const equipo = () => {
  const m = new Map();
  for (const c of misC()) for (const p of c.pros) if (p.st !== 'baja' && !m.has(p.em)) m.set(p.em, p);
  return [...m.values()];
};
export const misPac = () =>
  misC()
    .flatMap((c) => c.pacs.filter((p) => !p.baja && (c.sup || p.pros.includes(YO))).map((p) => ({ ...p, c: c.id })))
    .sort((a, b) => a.n.localeCompare(b.n));
export const quien = () => {
  const e = equipo();
  const esta = (em) => e.some((p) => p.em === em);
  if (e.length > 1 && ui().who === '*') return '*';
  if (esta(ui().who)) return ui().who;
  return esta(YO) || !e.length ? YO : e.length > 1 ? '*' : e[0].em;
};
export const cenDe = (em) => misC().filter((c) => c.pros.some((p) => p.em === em && p.st !== 'baja'));
export const visibles = () => {
  const w = quien();
  const fc = ui().fc;
  return citas().filter((c) => (w === '*' || c.pro === w) && (!fc || c.c === fc));
};
export const choques = (em, f, i, d, no) =>
  citas().filter(
    (x) => x.f === f && x.pro === em && x.st !== 'can' && x.id !== no && i < x.ini + x.dur && x.ini < i + d,
  );
export const chN = (x) => pac(x.pac).n;
export const usual = (pid) => citas().findLast((c) => c.pac === pid)?.dur || C(pac(pid).c)?.dur || 45;
export function hueco(em, cid, dur, desde = hoy()) {
  for (let k = 0; k < 60; k++) {
    const f = addD(desde, k);
    for (const [a, b] of abierto(C(cid), f))
      for (let t = Math.ceil(a / 15) * 15; t + dur <= b; t += 15) {
        if (f === hoy() && t < ahora()) continue;
        if (!choques(em, f, t, dur).length) return { f, ini: t };
      }
  }
  return { f: desde, ini: 600 };
}

// ---------- cambiar citas ----------
export const limpia = (x) => {
  if (!x) return null;
  const { c, rev, por, ...r } = x;
  return r;
};
/** Guarda en el móvil, lo enseña al momento y ofrece deshacer. La subida va aparte. */
export function commit(list, msg, mas = []) {
  const prev = list.map((o) => ({ c: o.c, id: o.id, val: limpia(cita(o.id)) }));
  aplica(list);
  aviso(msg, [
    [
      'Deshacer',
      () => {
        aplica(prev);
        aviso('Deshecho');
      },
    ],
    ...mas,
  ]);
}
export function aplica(list) {
  for (const o of list) {
    const i = S.q.findIndex((x) => x.id === o.id && x.c === o.c);
    const antes = i >= 0 ? S.q.splice(i, 1)[0] : null;
    const base = o.base ?? (antes ? antes.base : C(o.c).citas.find((x) => x.id === o.id)?.rev || 0);
    S.q.push({ c: o.c, id: o.id, val: limpia(o.val), base, rep: o.rep || antes?.rep });
  }
  cambian();
  guarda();
  pinta();
  subePronto();
}

let tTo;
export function aviso(m, b = []) {
  U.toast = { m, b };
  clearTimeout(tTo);
  tTo = setTimeout(
    () => {
      U.toast = null;
      pintaToast();
    },
    b.length ? 6500 : 3600,
  );
  pintaToast();
}
