// Agenda: vistas de día, semana y mes, y la bandeja de pacientes.
import { A } from './acciones.js';
import { abreCita } from './cita.js';
import {
  C,
  EST,
  S,
  U,
  abierto,
  cenDe,
  choques,
  citas,
  col,
  equipo,
  est,
  misC,
  misPac,
  pac,
  proD,
  proN,
  quien,
  ui,
  visibles,
  sinHorario,
  supC,
} from './estado.js';
import { G } from './gestos.js';
import { pinta } from './main.js';
import {
  DL,
  MN,
  addD,
  ahora,
  av,
  b,
  cap,
  corto,
  h,
  hm,
  hoy,
  hrs,
  ic,
  largo,
  mon,
  nom,
  pd,
  pl,
  pr,
  seg,
  wd,
} from './util.js';
function nube() {
  const n = S.q.length;
  const fallo = misC().find((c) => c.fallo)?.fallo;
  if (fallo === 'sesion') return b('hoja', 'sync', 'cloud p', ic('off', 's') + 'Volver a entrar');
  if (fallo || !navigator.onLine)
    return b(
      'hoja',
      'sync',
      'cloud p',
      ic('off', 's') + (n ? n + ' sin subir' : fallo === 'red' ? 'Sin conexión' : 'En espera'),
    );
  return n
    ? b('hoja', 'sync', 'cloud', ic('cloud', 's'), 'aria-label="Guardando"')
    : b('hoja', 'sync', 'cloud', ic('ok', 's'), 'aria-label="Todo guardado"');
}
function colsDe() {
  const w = quien(),
    v = ui().view,
    f = ui().date;
  if (v === 'semana') {
    const l = mon(f);
    return Array.from({ length: 7 }, (_, i) => addD(l, i))
      .filter((x, i) => i < 5 || cenAct().some((c) => abierto(c, x).length) || visibles().some((c) => c.f === x))
      .map((x) => ({ f: x, em: w }));
  }
  return w === '*' ? equipo().map((p) => ({ f, em: p.em })) : [{ f, em: w }];
}
export const cenAct = () => {
  const w = quien(),
    l = w === '*' ? misC() : cenDe(w).length ? cenDe(w) : misC();
  return ui().fc ? l.filter((c) => c.id === ui().fc) : l;
};
export function rango(cols) {
  let a = 1440,
    z = 0;
  for (const c of misC())
    for (const d in c.dias)
      for (const r of c.dias[d]) {
        a = Math.min(a, r[0]);
        z = Math.max(z, r[1]);
      }
  for (const c of visibles())
    if (cols.some((k) => k.f === c.f)) {
      a = Math.min(a, c.ini);
      z = Math.max(z, c.ini + c.dur);
    }
  if (a >= z) {
    a = 540;
    z = 1200;
  }
  return [Math.floor(a / 60) * 60, Math.ceil(z / 60) * 60];
}
function carriles(l) {
  const r = {};
  let gr = [],
    fin = -1;
  const cierra = () => {
    const n = Math.max(0, ...gr.map((c) => r[c.id][0])) + 1;
    gr.forEach((c) => (r[c.id][1] = n));
  };
  for (const c of l) {
    if (c.ini >= fin) {
      cierra();
      gr = [];
      fin = -1;
    }
    const us = gr.filter((o) => o.ini + o.dur > c.ini).map((o) => r[o.id][0]);
    let k = 0;
    while (us.includes(k)) k++;
    r[c.id] = [k, 1];
    gr.push(c);
    fin = Math.max(fin, c.ini + c.dur);
  }
  cierra();
  return r;
}
function cerrado(rs, t0, t1, pm) {
  let t = t0,
    o = '';
  for (const [a, z] of [...rs].sort((x, y) => x[0] - y[0])) {
    if (a > t) o += `<div class="cl" style="top:${(t - t0) * pm}px;height:${(a - t) * pm}px"></div>`;
    t = Math.max(t, z);
  }
  if (t < t1) o += `<div class="cl" style="top:${(t - t0) * pm}px;height:${(t1 - t) * pm}px"></div>`;
  return o;
}
function abreCol(c, cid) {
  return (
    cid ? [C(cid)] : cenAct().filter((x) => c.em === '*' || x.pros.some((p) => p.em === c.em && p.st !== 'baja'))
  ).flatMap((x) => abierto(x, c.f));
}
export let GR = { t0: 540, t1: 1200, pm: 1.3 };
function citaHTML(c, l, w) {
  const p = pac(c.pac),
    e = est(c),
    [k, n] = l[c.id],
    pm = GR.pm,
    alt = c.dur * pm - 2;
  const sol = c.st !== 'can' && choques(c.pro, c.f, c.ini, c.dur, c.id).length;
  return `<div role="button" tabindex="0" class="ci ${w ? 'w' : ''} ${e} ${sol ? 'solap' : ''}" data-id="${c.id}" data-a="cita" data-v="${c.id}" aria-label="${h(p.n + ', ' + corto(c.f) + ' ' + hm(c.ini) + ' a ' + hm(c.ini + c.dur) + ', ' + EST[e])}" style="--c:${col(C(c.c))};top:${(c.ini - GR.t0) * pm + 1}px;height:${alt}px;left:calc(${(k / n) * 100}% + 2px);width:calc(${100 / n}% - 4px)"><b>${h(w ? nom(p.n) : p.n)}</b>${alt > 30 ? `<span class="tn">${hm(c.ini)}${w ? '' : '–' + hm(c.ini + c.dur) + (e === 'pre' || e === 'hec' ? '' : ' · ' + EST[e])}</span>` : ''}${!w && alt > 62 ? `<br><span>${h(misC().length > 1 ? C(c.c).n : proD(c.pro, c.c))}</span>` : ''}<i class="gr" data-gr="1"></i></div>`;
}
function rejilla() {
  const cols = colsDe(),
    sem = ui().view === 'semana',
    eq = quien() === '*';
  GR.pm = sem ? 1.05 : 1.35;
  [GR.t0, GR.t1] = rango(cols);
  const H = (GR.t1 - GR.t0) * GR.pm,
    cid = G?.cid || U.arm?.cid,
    vs = visibles(),
    ho = [];
  for (let t = GR.t0; t <= GR.t1; t += 60)
    ho.push(`<span class="tn" style="top:${(t - GR.t0) * GR.pm}px">${t > GR.t0 && t < GR.t1 ? hm(t) : ''}</span>`);
  const cab =
    sem || eq
      ? `<div class="gh ax"></div>` +
        cols
          .map((c) =>
            sem
              ? b(
                  'dia',
                  c.f,
                  'gh ' + (c.f === hoy() ? 't' : ''),
                  `${DL[wd(c.f)]}<b>${pd(c.f).getDate()}</b>`,
                  `aria-label="Abrir ${largo(c.f)}" data-dia="${c.f}"`,
                )
              : b(
                  'quien',
                  c.em,
                  'gh',
                  av(proN(c.em), 'var(--mut)', 's') +
                    `<span class="cut" style="max-width:96px">${h(nom(proN(c.em)))}</span>`,
                ),
          )
          .join('')
      : '';
  return `<div class="grid ${eq ? 'x' : ''}" data-sc="g-${ui().view}-${eq}" id="grid"><div class="gin" style="grid-template-columns:42px repeat(${cols.length},minmax(${eq ? 112 : sem ? 44 : 100}px,1fr))">${cab}<div class="ax" style="height:${H}px">${ho.join('')}</div>${cols
    .map((k) => {
      const l = vs.filter((c) => c.f === k.f && (k.em === '*' || c.pro === k.em)),
        lan = carriles(l);
      return `<div class="col" data-f="${k.f}" data-em="${h(k.em)}" style="height:${H}px;background-size:100% ${60 * GR.pm}px">${cerrado(abreCol(k, cid), GR.t0, GR.t1, GR.pm)}${l.map((c) => citaHTML(c, lan, sem || (eq && 0))).join('')}${k.f === hoy() && ahora() > GR.t0 && ahora() < GR.t1 ? `<div class="now" style="top:${(ahora() - GR.t0) * GR.pm}px"></div>` : ''}</div>`;
    })
    .join('')}</div></div>`;
}
function tira() {
  const l = mon(ui().date),
    vs = visibles();
  return `<div class="days">${Array.from({ length: 7 }, (_, i) => addD(l, i))
    .map((f) => {
      const n = vs.filter((c) => c.f === f && c.st !== 'can');
      return b(
        'dia',
        f,
        f === hoy() ? 't' : '',
        `${DL[wd(f)]}<b class="tn">${pd(f).getDate()}</b><i>${n
          .slice(0, 5)
          .map((c) => `<span style="--c:${col(C(c.c))}"></span>`)
          .join('')}</i>`,
        pr(f === ui().date) + ` data-dia="${f}" aria-label="${largo(f)}, ${pl(n.length, 'cita')}"`,
      );
    })
    .join('')}</div>`;
}
function mes() {
  const f = ui().date,
    p1 = f.slice(0, 8) + '01',
    l = mon(p1),
    vs = visibles(),
    ds = [];
  for (let i = 0; i < 42; i++) {
    const d = addD(l, i);
    if (i >= 35 && d.slice(0, 7) !== f.slice(0, 7)) break;
    ds.push(d);
  }
  const hoyL = vs.filter((c) => c.f === f);
  return `<div class="scroll" data-sc="mes" id="grid" style="padding:4px 12px 14px"><div class="mon" style="font-size:12px;font-weight:600;text-align:center;color:var(--mut);margin-bottom:4px">${DL.slice(
    1,
  )
    .map((d) => `<span>${d}</span>`)
    .join('')}</div><div class="mon">${ds
    .map((d) => {
      const n = vs.filter((c) => c.f === d && c.st !== 'can'),
        ab = cenAct().some((c) => abierto(c, d).length);
      return b(
        'diames',
        d,
        (d.slice(0, 7) !== f.slice(0, 7) ? 'out ' : '') + (ab ? '' : 'cer ') + (d === hoy() ? 't' : ''),
        `<span>${pd(d).getDate()}</span><i>${n
          .slice(0, 8)
          .map((c) => `<span style="--c:${col(C(c.c))}"></span>`)
          .join('')}</i>${n.length > 8 ? `<span style="font-size:10px">+${n.length - 8}</span>` : ''}`,
        pr(d === f) + ` data-dia="${d}" aria-label="${largo(d)}, ${pl(n.length, 'cita')}"`,
      );
    })
    .join('')}</div>
 <div class="row" style="margin:16px 0 8px"><h3 class="g">${largo(f)} · ${pl(hoyL.length, 'cita')}</h3>${b('dia', f, 'btn o k', 'Abrir día')}</div><div class="stack">${hoyL.map(tarj).join('') || '<p class="mut">No hay citas este día.</p>'}</div>${hoyL.length ? '<p class="mut sm" style="margin-top:10px">Mantén pulsada una cita y llévala a otro día del calendario.</p>' : ''}</div>`;
}
export const tarj = (c) =>
  `<div role="button" tabindex="0" class="dc" data-id="${c.id}" data-a="cita" data-v="${c.id}" style="--c:${col(C(c.c))}"><b class="tn" style="width:46px">${hm(c.ini)}</b><span class="g"><b style="display:block" class="cut">${h(pac(c.pac).n)}</b><span class="mut sm">${c.dur} min · ${h(nom(proN(c.pro)))} · ${h(C(c.c).n)}</span></span><span class="pill">${EST[est(c)]}</span></div>`;
function matriz() {
  const l = mon(ui().date),
    ds = Array.from({ length: 7 }, (_, i) => addD(l, i)).filter(
      (d, i) => i < 5 || misC().some((c) => abierto(c, d).length),
    ),
    vs = visibles().filter((c) => c.st !== 'can'),
    mx = Math.max(1, ...equipo().flatMap((p) => ds.map((d) => suma(vs.filter((c) => c.f === d && c.pro === p.em)))));
  return `<div class="scroll" data-sc="mat"><p class="mut sm" style="margin-bottom:10px">Horas de cada profesional. Toca una casilla para abrir ese día.</p><div style="display:grid;grid-template-columns:74px repeat(${ds.length},1fr) 46px;gap:4px;font-size:13px;align-items:center"><span></span>${ds.map((d) => `<b style="text-align:center">${DL[wd(d)]} ${pd(d).getDate()}</b>`).join('')}<b class="r">Total</b>${equipo()
    .map(
      (p) =>
        `<b class="cut">${h(nom(p.n))}</b>${ds
          .map((d) => {
            const m = suma(vs.filter((c) => c.f === d && c.pro === p.em)),
              k = m / mx;
            return b(
              'diaq',
              d + '|' + p.em,
              '',
              m ? hrs(m).replace(' h', '') : '·',
              `style="min-height:52px;border-radius:10px;text-align:center;font-weight:700;background:${m ? `color-mix(in srgb,var(--pri) ${Math.round(15 + k * 85)}%,var(--card))` : 'var(--soft)'};color:${k > 0.5 ? '#fff' : 'var(--ink)'}" aria-label="${h(p.n)}, ${corto(d)}, ${hrs(m)}"`,
            );
          })
          .join(
            '',
          )}<b class="r tn">${hrs(suma(vs.filter((c) => c.pro === p.em && ds.includes(c.f)))).replace(' h', '')}</b>`,
    )
    .join('')}</div></div>`;
}
export const suma = (l) => l.reduce((a, c) => a + c.dur, 0);
function bandeja() {
  const w = quien(),
    l0 = mon(ui().date),
    l1 = addD(l0, 6),
    con = new Set(
      citas()
        .filter((c) => c.f >= l0 && c.f <= l1 && c.st !== 'can')
        .map((c) => c.pac),
    );
  const ps = misPac()
    .filter((p) => (w === '*' || p.pros.includes(w)) && (!ui().fc || p.c === ui().fc))
    .sort((a, z) => con.has(a.id) - con.has(z.id));
  return `<div class="tray"><div class="chips" data-sc="tray" id="tray">${b('nueva', '', 'pt', '<span class="av s" style="--c:var(--pri)">+</span>Nueva cita', 'style="--c:var(--pri)"')}${ps
    .map(
      (p) =>
        `<div role="button" tabindex="0" class="pt ${U.arm?.pac === p.id && !U.arm.id ? 'arm' : ''}" data-pac="${p.id}" data-a="arma" data-v="${p.id}" style="--c:${col(C(p.c))}">${av(p.n, col(C(p.c)), 's')}${h(
          p.n
            .split(' ')
            .map((x, i) => (i && !/^\d+$/.test(x) ? x[0] + '.' : x))
            .join(' '),
        )}${con.has(p.id) ? '' : '<span class="f" title="Sin cita esta semana"></span>'}</div>`,
    )
    .join(
      '',
    )}</div><p class="mut sm" style="padding:5px 16px 0">Arrastra un paciente a su hora. <span class="dot" style="--c:var(--nov);display:inline-block;width:8px;height:8px"></span> sin cita esta semana</p></div>`;
}
export function vAgenda() {
  const u = ui(),
    w = quien(),
    e = equipo(),
    v = u.view,
    f = u.date,
    l = mon(f);
  const tit =
    v === 'dia'
      ? cap(corto(f))
      : v === 'semana'
        ? `${pd(l).getDate()}${l.slice(5, 7) !== addD(l, 6).slice(5, 7) ? ' ' + MN[pd(l).getMonth()].slice(0, 3) : ''} – ${pd(addD(l, 6)).getDate()} ${MN[pd(addD(l, 6)).getMonth()].slice(0, 3)}`
        : cap(MN[pd(f).getMonth()]) + ' ' + f.slice(0, 4);
  const cierre = v === 'dia' && !cenAct().some((c) => abierto(c, f).length);
  const cs = cenDe(w).length > 1 || w === '*' ? misC() : [];
  return `<div class="top"><div class="row" style="gap:2px"><div class="g">${e.length > 1 ? b('hoja', 'quien', 'row mut sm b', `<span class="cut">${w === '*' ? 'Todo el equipo' : h(proN(w))}</span>${ic('d', 's')}`, 'style="min-height:26px;gap:3px;color:var(--prit);max-width:100%"') : ''}<h2 class="cut">${tit}${cierre ? ' <span class="mut sm">cerrado</span>' : ''}</h2></div>${nube()}${b('mueve', -1, 'ib', ic('l'), 'aria-label="Anterior" style="width:40px"')}${b('hoyir', '', 'btn o k', 'Hoy', 'style="padding:0 11px"')}${b('mueve', 1, 'ib', ic('r'), 'aria-label="Siguiente" style="width:40px"')}</div>
 <div class="row"><div class="g">${seg(
   'vista',
   [
     ['dia', 'Día'],
     ['semana', 'Semana'],
     ['mes', 'Mes'],
   ],
   v,
 )}</div>${cs.length > 1 ? `<select id="sfc" data-c="sfc" class="chip" style="max-width:126px;padding:0 12px;${u.fc ? `background:${col(C(u.fc))};color:#fff` : ''}" aria-label="Centro"><option value="">Centros</option>${cs.map((c) => `<option value="${c.id}" ${u.fc === c.id ? 'selected' : ''}>${h(c.n)}</option>`).join('')}</select>` : ''}</div>
 ${v === 'dia' ? tira() : ''}</div>
 ${U.arm ? `<div class="armb"><span class="g">${U.arm.id ? 'Duplicar a' : 'Cita para'} <b>${h(pac(U.arm.pac).n)}</b>: toca una hora libre</span>${b('desarma', '', '', 'Cancelar')}</div>` : ''}
 ${!S.vis && v !== 'mes' ? `<div class="note ok row" style="border-radius:0;font-size:13px"><span class="g"><b>Mantén pulsada</b> una cita y muévela, también a otro día de arriba. <b>Estira</b> su borde inferior para alargarla. En un hueco, mantén pulsado y baja para crearla.</span>${b('visto', '', 'btn o k', 'Vale')}</div>` : ''}
 ${supC()
   .filter(sinHorario)
   .map(
     (c) =>
       `<div class="note row" style="border-radius:0;font-size:13px"><span class="g"><b>${h(c.n)} no tiene horario.</b> Ponlo para poder crear citas.</span>${b('horario', c.id, 'btn k', 'Poner horario')}</div>`,
   )
   .join('')}
 ${v === 'mes' ? mes() : v === 'semana' && w === '*' ? matriz() : rejilla()}${v === 'mes' || (v === 'semana' && w === '*') ? '' : bandeja()}`;
}

Object.assign(A, {
  arma(v) {
    U.arm = U.arm?.pac === v ? null : { pac: v, cid: pac(v).c };
    pinta();
  },
  desarma() {
    U.arm = null;
    pinta();
  },
  cita(v) {
    U.arm ? A.desarma() : abreCita(v);
  },
});
