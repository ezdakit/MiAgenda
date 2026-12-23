// Informes: resumen, desglose, tabla cruzada y listado. Se calculan en el móvil.
import { A, K } from './acciones.js';
import { suma, tarj } from './agenda.js';
import { C, EST, U, YO, citas, equipo, est, misC, misPac, pac, proC, proD, proN, ui } from './estado.js';
import { pinta } from './main.js';
import {
  DL,
  DN,
  MN,
  addD,
  addM,
  b,
  cap,
  corto,
  dif,
  h,
  hh,
  hoy,
  hrs,
  ic,
  largo,
  mon,
  nom,
  p2,
  pd,
  pl,
  pr,
  seg,
  sel,
  wd,
} from './util.js';
const DIM = {
  pro: ['Profesional', (c) => c.pro, (k) => proN(k)],
  pac: ['Paciente', (c) => c.pac, (k) => pac(k).n],
  cen: ['Centro', (c) => c.c, (k) => C(k).n],
  dis: ['Disciplina', (c) => proD(c.pro, c.c), (k) => k],
  mes: ['Mes', (c) => c.f.slice(0, 7), (k) => cap(MN[k.slice(5) - 1].slice(0, 3)) + ' ' + k.slice(2, 4), 1],
  sem: ['Semana', (c) => mon(c.f), (k) => pd(k).getDate() + ' ' + MN[pd(k).getMonth()].slice(0, 3), 1],
  dia: ['Día de la semana', (c) => wd(c.f), (k) => cap(DN[k].slice(0, 3)), 1],
  hora: ['Hora', (c) => Math.floor(c.ini / 60), (k) => k + ':00', 1],
  est: ['Estado', (c) => est(c), (k) => EST[k]],
};
function periodo(o = U.rep.off) {
  const T = hoy(),
    r = U.rep;
  if (r.per === 'semana') {
    const a = addD(mon(T), 7 * o),
      z = addD(a, 6);
    return [
      a,
      z,
      `${pd(a).getDate()} ${MN[pd(a).getMonth()].slice(0, 3)} – ${pd(z).getDate()} ${MN[pd(z).getMonth()].slice(0, 3)}`,
    ];
  }
  if (r.per === 'rango') {
    const n = dif(r.a, r.z) + 1,
      k = o - r.off;
    return [addD(r.a, k * n), addD(r.z, k * n), 'Fechas a medida'];
  }
  const n = { mes: 1, trim: 3, ano: 12 }[r.per],
    m0 = pd(T).getMonth(),
    base = T.slice(0, 5) + p2(m0 - (m0 % n) + 1) + '-01',
    a = addM(base, o * n),
    z = addD(addM(a, n), -1);
  return [
    a,
    z,
    n === 1
      ? cap(MN[pd(a).getMonth()]) + ' ' + a.slice(0, 4)
      : n === 3
        ? `${cap(MN[pd(a).getMonth()].slice(0, 3))} – ${MN[pd(z).getMonth()].slice(0, 3)} ${a.slice(0, 4)}`
        : a.slice(0, 4),
  ];
}
function filas(a, z) {
  const r = U.rep;
  return citas().filter(
    (c) =>
      c.f >= a &&
      c.f <= z &&
      (!r.cen || c.c === r.cen) &&
      (!r.pro || c.pro === r.pro) &&
      (!r.pac || c.pac === r.pac) &&
      (!r.dis || proD(c.pro, c.c) === r.dis),
  );
}
const cuenta = (c) => c.st !== 'can' && (U.rep.no || c.st !== 'no');
function res(l) {
  const g = { hec: 0, pre: 0, no: 0, can: 0 },
    n = { hec: 0, pre: 0, no: 0, can: 0 };
  for (const c of l) {
    const e = est(c);
    g[e] += c.dur;
    n[e]++;
  }
  return { g, n, min: suma(l.filter(cuenta)), cit: l.filter(cuenta).length };
}
const grupo = (l, d) => {
  const m = new Map();
  for (const c of l) {
    const k = DIM[d][1](c);
    m.has(k) || m.set(k, []);
    m.get(k).push(c);
  }
  return [...m]
    .map(([k, l]) => ({ k, l, r: res(l) }))
    .sort((a, z) => (DIM[d][3] ? (a.k < z.k ? -1 : 1) : z.r.min - a.r.min));
};
const PRE = [
  ['pac|pro', 'Paciente × profesional'],
  ['pro|sem', 'Profesional × semana'],
  ['pac|mes', 'Paciente × mes'],
  ['hora|dia', 'Hora × día'],
  ['pro|est', 'Profesional × estado'],
];
export function vInf() {
  const r = U.rep,
    [a, z, lab] = periodo(),
    l = filas(a, z),
    R = res(l),
    [pa, pz] = periodo(r.off - 1),
    ant = res(filas(pa, pz)),
    dl = R.min - ant.min;
  const e = equipo(),
    T = r.tab,
    ps = misPac(),
    ds = [...new Set(misC().flatMap((c) => c.pros.map((p) => p.d).filter(Boolean)))];
  const f = (k, t, o) => (o.length > 1 ? sel('r' + k, [['', t], ...o], r[k], 'chip ' + (r[k] ? 'on' : ''), t) : '');
  return `<div class="top" style="padding-bottom:10px"><div class="row" style="gap:0">${r.per === 'rango' ? '<h2 class="g">Entre fechas</h2>' : `${b('roff', -1, 'ib', ic('l'), 'aria-label="Periodo anterior" style="margin-left:-12px"')}<h2 class="cut" style="font-size:19px">${lab}</h2>${b('roff', 1, 'ib', ic('r'), 'aria-label="Periodo siguiente"')}<span class="g"></span>`}${b('hoja', 'exporta', 'btn k', 'Exportar')}</div>
 ${seg(
   'rper',
   [
     ['semana', 'Sem.'],
     ['mes', 'Mes'],
     ['trim', 'Trim.'],
     ['ano', 'Año'],
     ['rango', 'Fechas'],
   ],
   r.per,
 )}
 ${r.per === 'rango' ? `<div class="row"><input class="in" type="date" id="ra" data-c="ra" value="${r.a}" aria-label="Desde"><input class="in" type="date" id="rz" data-c="rz" value="${r.z}" aria-label="Hasta"></div>` : ''}
 <div class="chips" data-sc="rf" id="rf">${f(
   'cen',
   'Todos los centros',
   misC().map((c) => [c.id, c.n]),
 )}${f(
   'pro',
   'Todo el equipo',
   e.map((p) => [p.em, p.n]),
 )}${f(
   'pac',
   'Todos los pacientes',
   ps.map((p) => [p.id, p.n]),
 )}${f(
   'dis',
   'Disciplinas',
   ds.map((d) => [d, d]),
 )}${r.cen || r.pro || r.pac || r.dis ? b('rlimpia', '', 'chip', 'Quitar filtros') : ''}</div>
 ${seg(
   'rtab',
   [
     ['resumen', 'Resumen'],
     ['desglose', 'Desglose'],
     ['cruce', 'Cruce'],
     ['citas', 'Citas'],
   ],
   T,
 )}</div>
 <div class="scroll" data-sc="inf-${T}" id="infb">${!l.length ? '<p class="mut" style="padding:24px 0">No hay citas en este periodo con estos filtros.</p>' : T === 'resumen' ? rRes(l, R, ant, dl, a, z) : T === 'desglose' ? rDes(l) : T === 'cruce' ? rCru(l) : rCit(l)}</div>`;
}
const leyenda =
  '<div class="lg"><span><i class="hec_"></i>Realizada</span><span><i class="pre_"></i>Prevista</span><span><i class="no_"></i>No vino</span></div>';
function rRes(l, R, ant, dl, a, z) {
  const r = U.rep,
    n = dif(a, z) + 1,
    by = n <= 31 ? 'd' : n <= 120 ? 's' : 'm',
    bs = [];
  if (by === 'd')
    for (let i = 0; i < n; i++) {
      const f = addD(a, i);
      bs.push([f, f, n <= 7 ? DL[wd(f)] + ' ' + pd(f).getDate() : i % 5 === 0 ? pd(f).getDate() : '', largo(f)]);
    }
  else if (by === 's')
    for (let f = mon(a); f <= z; f = addD(f, 7)) {
      const x = f < a ? a : f,
        y = addD(f, 6) > z ? z : addD(f, 6);
      bs.push([
        x,
        y,
        bs.length % 2 ? '' : pd(x).getDate() + ' ' + MN[pd(x).getMonth()].slice(0, 3),
        corto(x) + ' a ' + corto(y),
      ]);
    }
  else
    for (let f = a.slice(0, 8) + '01'; f <= z; f = addM(f, 1)) {
      const x = f < a ? a : f,
        y = addD(addM(f, 1), -1) > z ? z : addD(addM(f, 1), -1);
      bs.push([x, y, MN[pd(f).getMonth()][0].toUpperCase(), cap(MN[pd(f).getMonth()]) + ' ' + f.slice(0, 4)]);
    }
  const da = bs.map((b) => {
      const g = res(l.filter((c) => c.f >= b[0] && c.f <= b[1]));
      return { b, g, t: g.g.hec + g.g.pre + g.g.no };
    }),
    mx = Math.max(60, ...da.map((d) => d.t)),
    st = [60, 120, 180, 240, 300, 600, 1200, 2400, 4800, 9600].find((s) => mx / s <= 4) || 19200,
    s = da.find((d) => d.b[0] === r.bk);
  const dt = new Set(l.filter((c) => c.st !== 'can').map((c) => c.f)).size,
    asis = R.n.hec + R.n.no ? Math.round((R.n.hec / (R.n.hec + R.n.no)) * 100) : null,
    top = (d, t) => {
      const g = grupo(l, d);
      return g.length < 2
        ? ''
        : `<div><h3>${t}</h3>${g
            .slice(0, 5)
            .map((x) => fila(x, g[0].r))
            .join('')}</div>`;
    };
  return `<div style="display:grid;gap:22px"><div class="kp tn"><div class="big"><b>${hrs(R.min)}</b><span>en total, ${pl(R.cit, 'cita')}</span><br><span class="${dl >= 0 ? 'up' : 'dn'}">${!ant.min ? 'Sin datos del periodo anterior' : (dl === 0 ? 'Igual que' : (dl > 0 ? '+' : '−') + hrs(Math.abs(dl)) + ' frente a') + ' el periodo anterior (' + hrs(ant.min) + ')'}</span></div><div><b>${hrs(R.g.hec)}</b><span>realizadas</span></div><div><b>${hrs(R.g.pre)}</b><span>previstas</span></div><div><b>${R.n.no}</b><span>no vino</span></div><div><b>${R.n.can}</b><span>canceladas</span></div></div>
 <div><div style="min-height:44px" class="row">${s ? `<span class="g sm"><b>${s.b[3]}</b><br>${hrs(s.t)} · ${pl(s.g.n.hec + s.g.n.pre + s.g.n.no, 'cita')} · ${s.g.n.no} no vino</span>${b('rver', s.b[0] + '|' + s.b[1], 'btn o k', 'Ver citas')}` : `<span class="g"><b>Horas por ${{ d: 'día', s: 'semana', m: 'mes' }[by]}</b><br><span class="mut sm">Toca una barra para ver el detalle</span></span>`}</div>
 <div class="ch">${[1, 2, 3, 4]
   .filter((i) => i * st <= mx)
   .map((i) => `<div class="gl" style="bottom:${((i * st) / mx) * 100}%">${(i * st) / 60} h</div>`)
   .join(
     '',
   )}${da.map((d) => b('rbk', d.b[0], '', ['no', 'pre', 'hec'].map((k) => (d.g.g[k] ? `<u class="${k}_" style="height:${(d.g.g[k] / mx) * 100}%"></u>` : '')).join(''), pr(r.bk === d.b[0]) + ` title="${d.b[3]}: ${hrs(d.t)}" aria-label="${d.b[3]}, ${hrs(d.t)}"`)).join('')}</div><div class="chx">${bs.map((b) => `<span>${b[2]}</span>`).join('')}</div><div style="margin-top:10px">${leyenda}</div></div>
 <div class="kp tn" style="grid-template-columns:1fr 1fr 1fr"><div><b>${dt}</b><span>días con citas</span></div><div><b>${hrs(dt ? R.min / dt : 0)}</b><span>de media al día</span></div><div><b>${R.cit ? Math.round(R.min / R.cit) : 0} min</b><span>por cita</span></div><div><b>${new Set(l.map((c) => c.pac)).size}</b><span>pacientes</span></div><div><b>${new Set(l.map((c) => c.pro)).size}</b><span>profesionales</span></div><div><b>${asis == null ? '–' : asis + ' %'}</b><span>asistencia</span></div></div>
 <div class="row"><span class="g sm">Contar como horas las citas a las que no vino</span><button class="sw" role="switch" aria-checked="${r.no}" data-a="rno" aria-label="Contar las ausencias"></button></div>
 ${top('cen', 'Por centro')}${top('pro', 'Por profesional')}${top('pac', 'Pacientes con más horas')}</div>`;
}
function fila(x, m, d) {
  const g = x.r,
    t = g.g.hec + g.g.pre + g.g.no,
    mt = Math.max(1, m.g.hec + m.g.pre + m.g.no),
    nm = d ? DIM[d][2](x.k) : C(x.k) ? C(x.k).n : x.k === YO || String(x.k).includes('@') ? proN(x.k) : pac(x.k).n;
  return `<div style="padding:7px 0"><div class="row"><span class="g b cut">${h(nm)}</span><b class="tn">${hrs(g.min)}</b></div><div class="mut sm">${pl(g.cit, 'cita')}${g.n.no ? ` · ${g.n.no} no vino` : ''}${g.n.can ? ` · ${pl(g.n.can, 'cancelada')}` : ''}</div><div class="sb" style="width:${Math.max(3, (t / mt) * 100)}%">${['hec', 'pre', 'no'].map((k) => (g.g[k] ? `<i class="${k}_" style="flex:${g.g[k]}"></i>` : '')).join('')}</div></div>`;
}
function rDes(l) {
  const r = U.rep,
    g = grupo(l, r.by),
    mx = g.reduce((a, x) => (x.r.min > a.min ? x.r : a), g[0].r),
    sub = r.by === 'pac' ? 'pro' : 'pac';
  return `<label class="fld">Agrupar por${sel(
    'rby',
    ['pro', 'pac', 'cen', 'dis', 'mes', 'sem', 'dia', 'hora'].map((k) => [k, DIM[k][0]]),
    r.by,
    'in',
  )}</label><div style="margin:12px 0 4px">${leyenda}</div>${g
    .map((x) => {
      const op = r.open === String(x.k),
        s = op ? grupo(x.l, sub) : [];
      return `<div class="bk">${b('ropen', x.k, '', fila(x, mx, r.by), `aria-expanded="${op}"`)}${op ? `<div class="sub"><span class="mut sm">${DIM[sub][0] === 'Paciente' ? 'Por paciente' : 'Por profesional'}</span>${s.map((y) => `<div class="row"><span class="g cut">${h(DIM[sub][2](y.k))}</span><span class="mut tn">${pl(y.r.cit, 'cita')}</span><b class="tn r" style="width:58px">${hrs(y.r.min)}</b></div>`).join('')}${['pro', 'pac', 'cen', 'dis'].includes(r.by) ? b('rfil', r.by + '|' + x.k, 'btn o k', 'Ver informe completo de ' + h(DIM[r.by][2](x.k))) : ''}</div>` : ''}</div>`;
    })
    .join('')}`;
}
function pivote(l) {
  const r = U.rep,
    fl = l.filter(r.r === 'est' || r.c === 'est' ? () => true : cuenta),
    F = grupo(fl, r.r),
    K = grupo(fl, r.c),
    val = (x) => (r.val === 'h' ? suma(x) : x.length);
  return {
    F,
    K,
    cel: (f, k) => val(f.l.filter((c) => DIM[r.c][1](c) === k.k)),
    val,
    tot: val(fl),
    nf: (x) => DIM[r.r][2](x.k),
    nk: (x) => DIM[r.c][2](x.k),
  };
}
const pf = (v) => (U.rep.val === 'h' ? (Math.round(v / 6) / 10).toLocaleString('es-ES') : v);
function rCru(l) {
  const r = U.rep,
    P = pivote(l),
    mx = Math.max(1, ...P.F.flatMap((f) => P.K.map((k) => P.cel(f, k)))),
    op = Object.keys(DIM).map((k) => [k, DIM[k][0]]);
  return `<div class="stack" style="gap:14px"><div class="chips" data-sc="pre" id="pre">${PRE.map(([v, t]) => b('rpre', v, 'chip', t, pr(v === r.r + '|' + r.c))).join('')}</div><div class="row"><label class="fld g">Filas${sel('rr', op, r.r, 'in')}</label><label class="fld g">Columnas${sel('rc', op, r.c, 'in')}</label></div>${seg(
    'rval',
    [
      ['h', 'Horas'],
      ['n', 'Número de citas'],
    ],
    r.val,
  )}
 <div class="pv tn" data-sc="pv"><table><thead><tr><th>${DIM[r.r][0]}</th>${P.K.map((k) => `<th>${h(r.c === 'pro' || r.c === 'pac' ? nom(P.nk(k)) : P.nk(k))}</th>`).join('')}<th class="to">Total</th></tr></thead><tbody>${P.F.map(
   (f) =>
     `<tr><th>${h(P.nf(f))}</th>${P.K.map((k) => {
       const v = P.cel(f, k),
         q = v / mx;
       return `<td style="${v ? `background:color-mix(in srgb,var(--pri) ${Math.round(10 + q * 80)}%,var(--card));color:${q > 0.5 ? '#fff' : 'var(--ink)'}` : 'color:var(--mut)'}">${v ? pf(v) : '·'}</td>`;
     }).join('')}<td class="to">${pf(P.val(f.l))}</td></tr>`,
 ).join(
   '',
 )}</tbody><tfoot><tr><td>Total</td>${P.K.map((k) => `<td>${pf(P.val(k.l))}</td>`).join('')}<td>${pf(P.tot)}</td></tr></tfoot></table></div><p class="mut sm">Elige qué cruzar en filas y columnas. Cuanto más oscura, más ${r.val === 'h' ? 'horas' : 'citas'}.</p></div>`;
}
function rCit(l) {
  const r = U.rep,
    ver = l.slice(0, r.n);
  let o = '',
    f = '';
  for (const c of ver) {
    if (c.f !== f) {
      f = c.f;
      const d = l.filter((x) => x.f === f);
      o += `<div class="row" style="margin:16px 0 7px"><h3 class="g">${largo(f)}</h3><span class="mut sm tn">${hrs(suma(d.filter(cuenta)))}</span></div>`;
    }
    o += `<div style="margin-bottom:7px">${tarj(c)}</div>`;
  }
  return `<p class="mut sm">${pl(l.length, 'cita')}, ${hrs(suma(l.filter(cuenta)))}. Toca una para corregirla.</p>${o}${l.length > r.n ? b('rmas', '', 'btn o w', 'Ver más') : ''}`;
}
/** Lo que se puede exportar: todo lo de los centros propios y, en el resto, si el supervisor lo permite. */
const saca = (l) => l.filter((c) => C(c.c).sup || C(c.c).cp);
function tablaExp() {
  const [a, z] = periodo(),
    l = saca(filas(a, z));
  if (U.rep.tab === 'cruce') {
    const P = pivote(l);
    return [
      [DIM[U.rep.r][0], ...P.K.map(P.nk), 'Total'],
      ...P.F.map((f) => [P.nf(f), ...P.K.map((k) => pf(P.cel(f, k))), pf(P.val(f.l))]),
    ];
  }
  return [
    ['Fecha', 'Inicio', 'Fin', 'Minutos', 'Horas', 'Centro', 'Profesional', 'Disciplina', 'Paciente', 'Estado', 'Nota'],
    ...l.map((c) => [
      c.f,
      hh(c.ini),
      hh(c.ini + c.dur),
      c.dur,
      (c.dur / 60).toFixed(2).replace('.', ','),
      C(c.c).n,
      proN(c.pro),
      proD(c.pro, c.c),
      pac(c.pac).n,
      EST[est(c)],
      c.nota,
    ]),
  ];
}
export function hExp() {
  const l = filas(...periodo()),
    n = saca(l).length,
    no = proC().filter((c) => !c.cp && l.some((x) => x.c === c.id));
  if (l.length && !n)
    return {
      t: 'Exportar informe',
      b: `<p>${h(no.map((c) => c.n).join(' y '))} no permite sacar copias de sus datos. Puedes consultar el informe aquí siempre que quieras.</p><p class="mut">Si lo necesitas, pide a ${h([...new Set(no.map((c) => c.ownN))].join(' o a '))} que lo active.</p>`,
    };
  return {
    t: 'Exportar informe',
    b: `${no.length ? `<div class="note">No se incluyen las citas de ${h(no.map((c) => c.n).join(' ni '))}, porque ese centro no permite sacar copias.</div>` : ''}<p class="mut">${pl(n, 'cita')} del periodo y filtros que estás viendo${U.rep.tab === 'cruce' ? ', como tabla cruzada' : ', con todo el detalle'}.</p>${b('xcopia', '', 'btn w', 'Copiar para pegar en Excel')}${b('xcsv', '', 'btn o w', 'Descargar para Excel')}<p class="mut sm">El archivo puede llevar datos de pacientes. Guárdalo en un sitio seguro.</p>`,
  };
}

/** Excel también ejecuta lo que empieza por = o +. */
const inocua = (x) => (typeof x === 'string' && /^[=+\-@]/.test(x) ? "'" + x : String(x));

Object.assign(A, {
  inf(v) {
    Object.assign(U.rep, { pac: v, pro: '', cen: '', dis: '', tab: 'resumen', per: 'mes', off: 0 });
    U.sheet = null;
    ui().tab = 'inf';
    pinta();
  },
  rper(v) {
    const r = U.rep;
    if (v === 'rango' && !r.a) [r.a, r.z] = periodo();
    Object.assign(r, { per: v, off: 0, bk: null });
    pinta();
  },
  roff(v) {
    U.rep.off += +v;
    U.rep.bk = null;
    pinta();
  },
  rtab(v) {
    Object.assign(U.rep, { tab: v, n: 40 });
    pinta();
  },
  rlimpia() {
    Object.assign(U.rep, { cen: '', pro: '', pac: '', dis: '' });
    pinta();
  },
  rbk(v) {
    U.rep.bk = U.rep.bk === v ? null : v;
    pinta();
  },
  rver(v) {
    const [a, z] = v.split('|');
    Object.assign(U.rep, { per: 'rango', a, z, off: 0, tab: 'citas', bk: null });
    pinta();
  },
  rno() {
    U.rep.no = !U.rep.no;
    pinta();
  },
  ropen(v) {
    U.rep.open = U.rep.open === v ? null : v;
    pinta();
  },
  rfil(v) {
    const i = v.indexOf('|');
    U.rep[v.slice(0, i)] = v.slice(i + 1);
    U.rep.tab = 'resumen';
    pinta();
  },
  rpre(v) {
    [U.rep.r, U.rep.c] = v.split('|');
    pinta();
  },
  rval(v) {
    U.rep.val = v;
    pinta();
  },
  rmas() {
    U.rep.n += 60;
    pinta();
  },
  xcopia() {
    A.copia(
      tablaExp()
        .map((r) => r.map((x) => inocua(x).replace(/[\t\n]/g, ' ')).join('\t'))
        .join('\n'),
    );
  },
  xcsv() {
    const [a, z] = periodo();
    const csv = tablaExp()
      .map((r) => r.map((x) => '"' + inocua(x).replaceAll('"', '""') + '"').join(';'))
      .join('\r\n');
    const e = document.createElement('a');
    e.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
    e.download = `informe ${a} a ${z}.csv`;
    e.click();
    setTimeout(() => URL.revokeObjectURL(e.href), 60000);
  },
});
const filtro = (k) => (v) => (U.rep[k] = v);
Object.assign(K, {
  rcen: filtro('cen'),
  rpro: filtro('pro'),
  rpac: filtro('pac'),
  rdis: filtro('dis'),
  rr: filtro('r'),
  rc: filtro('c'),
  rby: (v) => Object.assign(U.rep, { by: v, open: null }),
  ra: (v) => {
    if (v) Object.assign(U.rep, { a: v, z: U.rep.z < v ? v : U.rep.z });
  },
  rz: (v) => {
    if (v) Object.assign(U.rep, { z: v, a: U.rep.a > v ? v : U.rep.a });
  },
});
