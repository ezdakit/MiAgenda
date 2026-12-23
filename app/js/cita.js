// Hoja de una cita: crear, editar, repetir y borrar.
import { A, I, K } from './acciones.js';
import { cenAct, rango } from './agenda.js';
import {
  C,
  U,
  YO,
  abierto,
  aviso,
  cabe,
  chN,
  choques,
  cita,
  citas,
  col,
  commit,
  equipo,
  est,
  hueco,
  limpia,
  misPac,
  pac,
  quien,
  sinHorario,
  supC,
  ui,
  usual,
} from './estado.js';
import { pinta } from './main.js';
import {
  addD,
  addM,
  av,
  b,
  corto,
  dif,
  h,
  hh,
  hm,
  hoy,
  ic,
  largo,
  nom,
  norm,
  pl,
  pr,
  seg,
  sel,
  t2,
  uid,
} from './util.js';
export function abreCita(id) {
  const c = cita(id);
  if (!c) return;
  U.form = { ...limpia(c), c: c.c, rep: 'no', has: addD(c.f, 84), q: '' };
  U.sheet = 'cita';
  pinta();
}
export function nueva(o) {
  const w = quien();
  let p = o.pac ? pac(o.pac) : null;
  const pro = o.pro || (w !== '*' ? w : p ? p.pros[0] : '');
  const dur = o.dur || (p ? usual(o.pac) : cenAct()[0]?.dur || 45);
  if (!o.f)
    Object.assign(
      o,
      p
        ? hueco(pro, p.c, dur)
        : cenAct()[0]
          ? hueco(pro || YO, cenAct()[0].id, 45, ui().date < hoy() ? hoy() : ui().date)
          : { f: hoy(), ini: 600 },
    );
  U.form = {
    id: null,
    pac: o.pac || null,
    c: p?.c || null,
    pro,
    f: o.f,
    ini: o.ini,
    dur,
    st: 'ok',
    ser: null,
    av: -1,
    nota: '',
    rep: 'no',
    has: addD(o.f, 84),
    q: '',
  };
  U.sheet = 'cita';
  U.arm = null;
  pinta();
}
function fechasRep(F) {
  const o = [F.f],
    sal = [];
  if (F.rep === 'no') return { o, sal };
  // Con el primer día cerrado no se crea nada: no tiene sentido contar los demás.
  if (F.c && !abierto(C(F.c), F.f).length) return { o: [], sal };
  for (let i = 1; i < 80; i++) {
    const f = F.rep === 'mes' ? addM(F.f, i) : addD(F.f, i * (F.rep === 'sem' ? 7 : 14));
    if (f > F.has) break;
    abierto(C(F.c), f).length ? o.push(f) : sal.push(f);
  }
  return { o, sal };
}
const profes = (F) => (F.c ? C(F.c).pros.filter((p) => p.st !== 'baja') : equipo());
function avisosCita(F) {
  const o = [];
  if (F.c && sinHorario(C(F.c)))
    o.push([
      'bad',
      `${C(F.c).n} todavía no tiene horario. ${C(F.c).sup ? 'Ponlo en Ajustes, dentro de tu centro' : 'Tiene que ponerlo su supervisor'}, para poder crear citas.`,
    ]);
  else if (F.c && !cabe(C(F.c), F.f, F.ini, F.dur))
    o.push([
      'bad',
      `${C(F.c).n} está cerrado a esa hora (${
        abierto(C(F.c), F.f)
          .map((r) => hm(r[0]) + '–' + hm(r[1]))
          .join(' y ') || 'todo el día'
      }).`,
    ]);
  if (F.pro) {
    const x = choques(F.pro, F.f, F.ini, F.dur, F.id);
    if (x.length) o.push(['', `Se solapa con ${x.map(chN).join(', ')}. Puedes guardarla igualmente.`]);
  }
  return o;
}
export function hCita() {
  const F = U.form,
    p = F.pac ? pac(F.pac) : null,
    c0 = F.c ? col(C(F.c)) : 'var(--pri)',
    R = fechasRep(F),
    ps = misPac().filter((x) => !F.q || norm(x.n).includes(norm(F.q))),
    mio = (x) => !F.pro || x.pros.includes(F.pro);
  const vis = [...ps.filter(mio), ...ps.filter((x) => !mio(x))].slice(0, F.q ? 12 : 10);
  const [a, z] = rango([{ f: F.f }]),
    W = z - a,
    pc = (x) => ((x - a) / W) * 100;
  const dia = citas().filter((x) => x.f === F.f && x.id !== F.id && x.st !== 'can' && (!F.pro || x.pro === F.pro));
  const ab = (F.c ? [C(F.c)] : cenAct()).flatMap((c) => abierto(c, F.f));
  return {
    t: F.id ? 'Cita' : 'Nueva cita',
    b: `${
      p
        ? `<div class="row">${av(p.n, c0)}<div class="g"><h2>${h(p.n)}</h2><span class="mut sm">${h(C(F.c).n)}${F.ser ? ' · se repite' : ''}</span></div>${b('fpac', '', 'btn o k', 'Cambiar')}</div>`
        : `<div class="stack"><input class="in" id="fq" data-i="fq" placeholder="¿Para quién? Busca un paciente" value="${h(F.q)}" autocomplete="off" aria-label="Buscar paciente"><div class="chips wrap">${vis.map((x) => b('fpac', x.id, 'pt', av(x.n, col(C(x.c)), 's') + h(x.n), `style="--c:${col(C(x.c))}"`)).join('')}${F.q && !vis.length ? (supC().length ? b('altapac', F.q, 'btn k', 'Dar de alta «' + h(F.q) + '»') : '<span class="mut">No aparece. Pide a tu supervisor que lo dé de alta.</span>') : ''}</div></div>`
    }
 ${
   F.id
     ? `<div><div class="seg">${[
         ['ok', est({ ...F, st: 'ok' }) === 'hec' ? 'Realizada' : 'Prevista'],
         ['no', 'No vino'],
         ['can', 'Cancelada'],
       ]
         .map(([v, l]) => b('fest', v, '', l, pr(F.st === v)))
         .join('')}</div></div>`
     : ''
 }
 <div><div class="row" style="margin-bottom:8px"><h3 class="g tn">${largo(F.f)} · ${hm(F.ini)}–${hm(F.ini + F.dur)}</h3></div>
 <button class="tl" data-a="ftl" style="--c:${c0}" aria-label="Elegir hora en la línea del día">${ab.map((r) => `<span class="op" style="left:${pc(r[0])}%;width:${((r[1] - r[0]) / W) * 100}%"></span>`).join('')}${dia.map((x) => `<span class="x" style="--c:${col(C(x.c))};left:${pc(x.ini)}%;width:${(x.dur / W) * 100}%"></span>`).join('')}<span class="me" style="left:${pc(F.ini)}%;width:${(F.dur / W) * 100}%"></span></button><div class="tls tn">${[0, 1, 2, 3, 4].map((i) => `<span>${hm(Math.round((a + (W * i) / 4) / 30) * 30)}</span>`).join('')}</div></div>
 <div class="row"><div class="step" style="flex:1.15">${b('fini', -15, '', '−', 'aria-label="15 minutos antes"')}<label class="pick"><b class="tn">${hm(F.ini)}</b><input type="time" id="fini" data-c="fini" value="${hh(F.ini)}" aria-label="Hora de inicio"></label>${b('fini', 15, '', '+', 'aria-label="15 minutos después"')}</div><div class="step g"><label class="pick" style="flex:1;height:48px"><b style="font-size:16px">${corto(F.f)}</b><input type="date" id="ff" data-c="ff" value="${F.f}" aria-label="Fecha"></label>${b('ffd', 7, '', '+7', 'style="font-size:15px" aria-label="Una semana después"')}</div></div>
 <div class="stack"><div class="chips wrap">${[30, 45, 60, 90].map((d) => b('fdur', d, 'chip', d + ' min', pr(F.dur === d))).join('')}${b('fdur', '-5', 'chip', '−5')}${b('fdur', '+5', 'chip', '+5')}${[30, 45, 60, 90].includes(F.dur) ? '' : `<span class="chip" aria-pressed="true">${F.dur} min</span>`}</div></div>
 ${avisosCita(F)
   .map((x) => `<div class="note ${x[0]}">${h(x[1])}</div>`)
   .join('')}
 ${profes(F).length > 1 ? `<label class="fld">Profesional${sel('fpro', [...(F.pro ? [] : [['', 'Elegir…']]), ...profes(F).map((x) => [x.em, x.n + ' · ' + x.d])], F.pro, 'in', 'Profesional')}</label>` : ''}
 ${
   F.ser
     ? ''
     : `<div class="stack"><span class="fld">Repetir</span>${seg(
         'frep',
         [
           ['no', 'No'],
           ['sem', 'Semanal'],
           ['quin', 'Cada 2'],
           ['mes', 'Mensual'],
         ],
         F.rep,
       )}${F.rep !== 'no' && F.c ? `<label class="fld">Hasta<input class="in" type="date" id="fhas" data-c="fhas" value="${F.has}" min="${F.f}"></label><p class="sm mut">${!R.o.length ? 'Elige antes un día en que abra el centro.' : pl(R.o.length, 'cita')}${R.sal.length ? `. Se saltan ${R.sal.map(corto).join(', ')} por estar cerrado.` : R.o.length ? '.' : ''}</p>` : ''}</div>`
 }
 <label class="fld">Nota administrativa<input class="in" id="fnota" data-i="fnota" value="${h(F.nota)}" placeholder="Por ejemplo: trae el volante"></label>`,
    f: F.id
      ? `${b('fborra', '', 'btn d k', ic('trash', 's'), 'aria-label="Eliminar cita"')}${b('fdupl', '', 'btn o k', ic('copy', 's') + 'Duplicar')}${b('fguarda', '', 'btn g', 'Guardar')}`
      : b(
          'fguarda',
          '',
          'btn w',
          R.o.length > 1 ? `Crear ${R.o.length} citas` : 'Crear cita',
          F.pac && F.pro ? '' : 'disabled',
        ),
  };
}
function guardaCita(serie) {
  const F = U.form;
  if (!F.pac || !F.pro) return;
  if (!cabe(C(F.c), F.f, F.ini, F.dur) && F.st !== 'can') {
    aviso('El centro está cerrado a esa hora. Elige otra.');
    return;
  }
  const old = F.id ? cita(F.id) : null,
    val = {
      id: F.id || 'c' + uid(),
      pro: F.pro,
      pac: F.pac,
      f: F.f,
      ini: F.ini,
      dur: F.dur,
      st: F.st,
      ser: F.ser,
      av: +F.av,
      nota: F.nota,
    };
  if (
    old &&
    old.ser &&
    serie === undefined &&
    (old.f !== F.f || old.ini !== F.ini || old.dur !== F.dur || old.pro !== F.pro) &&
    old.st === F.st
  ) {
    U.sheet = 'serie';
    U.sq = 'guarda';
    pinta();
    return;
  }
  let l;
  if (serie) l = laSerie(old, val);
  else {
    const R = fechasRep(F).o;
    const rep = R.length > 1 ? { cada: F.rep, hasta: F.has } : undefined;
    if (rep) val.ser = 's' + uid();
    if (old && old.c !== F.c) Object.assign(val, { id: 'c' + uid(), ser: null });
    l = R.map((f, i) => ({ c: F.c, id: i ? 'c' + uid() : val.id, val: { ...val, f }, rep }));
    l.forEach((o) => (o.val.id = o.id));
  }
  if (old && old.c !== F.c) l.push({ c: old.c, id: old.id, val: null });
  U.sheet = null;
  if (!old) ui().date = F.f;
  const x = choques(F.pro, F.f, F.ini, F.dur, val.id);
  commit(
    l,
    (old
      ? l.length > 1
        ? `${l.length} citas cambiadas`
        : 'Cita guardada'
      : l.length > 1
        ? `${l.length} citas creadas`
        : 'Cita creada') + (x.length ? `. Se solapa con ${chN(x[0])}` : ''),
  );
}
export function laSerie(o, n) {
  // Las que no caben en su nuevo día (cierres, otro horario) conservan fecha y hora.
  const dd = dif(o.f, n.f);
  return citas()
    .filter((x) => x.ser === o.ser && x.f >= o.f && x.st === 'ok')
    .map((x) => {
      const f = addD(x.f, dd);
      const va = x.id === o.id || cabe(C(x.c), f, n.ini, n.dur);
      return {
        c: x.c,
        id: x.id,
        val: {
          ...x,
          f: va ? f : x.f,
          ini: va ? n.ini : x.ini,
          dur: va ? n.dur : x.dur,
          pro: n.pro,
        },
      };
    });
}
function borra(serie) {
  const o = cita(U.form.id);
  if (o.ser && serie === undefined) {
    U.sheet = 'serie';
    U.sq = 'borra';
    pinta();
    return;
  }
  const l = serie ? citas().filter((x) => x.ser === o.ser && x.f >= o.f) : [o];
  U.sheet = null;
  commit(
    l.map((x) => ({ c: x.c, id: x.id, val: null })),
    l.length > 1 ? `${l.length} citas eliminadas` : 'Cita eliminada',
  );
}

/** Crea una cita sin pasar por el formulario (arrastrando o tocando un hueco). */
export function creaCita(cid, { pro, pac: p, f, ini, dur }) {
  if (!pro) {
    nueva({ pac: p, f, ini, dur });
    return;
  }
  const id = 'c' + uid();
  const x = choques(pro, f, ini, dur);
  commit(
    [{ c: cid, id, val: { id, pro, pac: p, f, ini, dur, st: 'ok', ser: null, av: -1, nota: '' } }],
    `${nom(pac(p).n)}, ${corto(f)} a las ${hm(ini)}.${x.length ? ` Se solapa con ${chN(x[0])}.` : ''}`,
    [['Ajustar', () => abreCita(id)]],
  );
}

Object.assign(A, {
  nueva() {
    nueva({});
  },
  nuevap(v) {
    nueva({ pac: v });
  },
  serie(v) {
    U.sq === 'borra' ? borra(!!+v) : guardaCita(!!+v);
  },
  fpac(v) {
    const F = U.form;
    if (v) {
      const p = pac(v);
      F.pac = v;
      F.c = p.c;
      F.q = '';
      if (!F.id && F.dur === 45) F.dur = usual(v);
      if (!F.pro) F.pro = p.pros[0] || '';
    } else F.pac = null;
    pinta();
  },
  fest(v) {
    U.form.st = v;
    pinta();
  },
  fini(v) {
    const F = U.form;
    F.ini = Math.max(0, Math.min(1440 - F.dur, F.ini + +v));
    pinta();
  },
  fdur(v) {
    const F = U.form;
    F.dur = Math.min(1440 - F.ini, /^[+-]/.test(v) ? Math.max(5, F.dur + +v) : +v);
    pinta();
  },
  ffd(v) {
    U.form.f = addD(U.form.f, +v);
    pinta();
  },
  frep(v) {
    if (!U.form.pac && v !== 'no') aviso('Elige antes al paciente.');
    else U.form.rep = v;
    pinta();
  },
  ftl(v, el, e) {
    const F = U.form;
    const r = el.getBoundingClientRect();
    const [a, z] = rango([{ f: F.f }]);
    const t = a + ((e.clientX - r.left) / r.width) * (z - a) - F.dur / 2;
    F.ini = Math.max(a, Math.min(z - F.dur, Math.round(t / 15) * 15));
    pinta();
  },
  fguarda() {
    guardaCita();
  },
  fborra() {
    borra();
  },
  fdupl() {
    const F = U.form;
    U.arm = { id: F.id, pac: F.pac, cid: F.c };
    U.sheet = null;
    pinta();
  },
});
Object.assign(I, {
  fq: (v) => {
    U.form.q = v;
    pinta();
  },
  fnota: (v) => (U.form.nota = v),
});
Object.assign(K, {
  fpro: (v) => (U.form.pro = v),
  fini: (v) => {
    const t = t2(v);
    if (t != null) U.form.ini = Math.min(t, 1440 - U.form.dur);
  },
  ff: (v) => {
    if (v) U.form.f = v;
  },
  fhas: (v) => {
    if (v) U.form.has = v;
  },
});
