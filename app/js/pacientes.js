// Lista, ficha y alta de pacientes.
import { A, I, K } from './acciones.js';
import { tarj } from './agenda.js';
import { C, S, U, YO, aviso, citas, col, est, misC, misPac, pac, proD, proN, supC, ui } from './estado.js';
import { pinta } from './main.js';
import { gestiona } from './sync.js';
import { av, b, corto, h, hm, ic, nom, norm, pr, sel, uid } from './util.js';
const prox = (id) => citas().filter((c) => c.pac === id && est(c) === 'pre');
export function vPac() {
  const base =
    ui().pf === 'baja' ? supC().flatMap((c) => c.pacs.filter((p) => p.baja).map((p) => pac(p.id))) : misPac();
  const conCita = new Map();
  for (const c of citas()) if (est(c) === 'pre' && !conCita.has(c.pac)) conCita.set(c.pac, c);
  const l = base.filter(
    (p) =>
      (!U.q || norm(p.n).includes(norm(U.q))) &&
      (!ui().pf || ui().pf === 'baja' || (ui().pf === 'sin' ? !conCita.has(p.id) : p.c === ui().pf)),
  );
  return `<div class="top" style="padding-bottom:12px"><div class="row" style="min-height:44px"><h2 class="g">Pacientes</h2>${supC().length ? b('altapac', '', 'btn k', ic('plus', 's') + 'Alta') : ''}</div><input class="in" id="q" data-i="q" type="search" placeholder="Buscar" value="${h(U.q)}" aria-label="Buscar paciente"><div class="chips" data-sc="pf" id="pf">${b('pf', '', 'chip', 'Todos', pr(!ui().pf))}${b('pf', 'sin', 'chip', 'Sin próxima cita', pr(ui().pf === 'sin'))}${supC().length ? b('pf', 'baja', 'chip', 'De baja', pr(ui().pf === 'baja')) : ''}${
    misC().length > 1
      ? misC()
          .map((c) =>
            b('pf', c.id, 'chip', `<span class="dot" style="--c:${col(c)}"></span>${h(c.n)}`, pr(ui().pf === c.id)),
          )
          .join('')
      : ''
  }</div></div>
 <div class="scroll" data-sc="pac" style="padding-top:0">${
   l
     .map((p) => {
       const x = conCita.get(p.id);
       return b(
         'ficha',
         p.id,
         'li',
         av(p.n, col(C(p.c))) +
           `<span class="g"><b style="display:block">${h(p.n)}</b><span class="mut sm cut" style="display:block">${[...new Set(p.pros.filter((e) => C(p.c).sup || e === YO).map((e) => h(proD(e, p.c))))].join(', ') || 'Sin profesional asignado'}</span></span><span class="sm r ${x ? 'mut' : ''}">${x ? corto(x.f) + '<br>' + hm(x.ini) : '<span class="pill w">Sin cita</span>'}</span>`,
       );
     })
     .join('') ||
   `<p class="mut" style="padding:28px 0">${misPac().length ? 'Nadie coincide con la búsqueda.' : supC().length ? 'Todavía no hay pacientes. Da de alta al primero.' : 'Tu supervisor todavía no te ha asignado pacientes.'}</p>`
 }</div>`;
}
export function hFicha() {
  const p = pac(U.id),
    c = C(p.c),
    l = citas().filter((x) => x.pac === p.id),
    pr_ = prox(p.id),
    ps = l.filter((x) => est(x) !== 'pre').reverse(),
    s = c.sup;
  return {
    t: 'Paciente',
    b: `<div class="row">${av(p.n, col(c))}<div class="g"><h2>${h(p.n)}</h2><span class="mut sm">${h(c.n)}${p.baja ? ' · de baja' : ''}</span></div>${s ? b('editapac', p.id, 'btn o k', 'Editar') : ''}</div>${p.tel ? `<a class="btn o k" href="tel:${h(p.tel.replace(/[^+\d]/g, ''))}">Llamar al ${h(p.tel)}</a>` : ''}
 <div class="row">${b('nuevap', p.id, 'btn k g', 'Nueva cita')}${b('inf', p.id, 'btn o k g', 'Ver informe')}</div>
 <div><h3>Profesionales</h3>${p.pros.map((e) => `<p>${h(proN(e))} · ${h(proD(e, c.id))}</p>`).join('') || `<p class="mut">Sin asignar.${s ? ' Toca «Editar» para elegir quién lo atiende. También se asigna solo al darle la primera cita.' : ''}</p>`}</div>
 <div class="stack"><h3>Próximas citas (${pr_.length})</h3>${pr_.slice(0, 4).map(tarj).join('') || '<p class="mut">Ninguna.</p>'}</div>
 <div class="stack"><h3>Anteriores (${ps.length})</h3>${ps.slice(0, 5).map(tarj).join('') || '<p class="mut">Ninguna.</p>'}</div>
 `,
  };
}
export function hPaciente() {
  const F = U.fpa;
  const cs = supC();
  const espera = U.espera ? 'disabled' : '';
  return {
    t: F.id ? 'Editar paciente' : 'Alta de paciente',
    b: `<label class="fld">Nombre y apellidos<input class="in" id="an" data-i="an" maxlength="80" value="${h(F.nombre)}" autocomplete="off"></label><label class="fld">Teléfono (opcional)<input class="in" id="at" data-i="at" type="tel" maxlength="30" value="${h(F.telefono)}" autocomplete="off"></label>${
      !F.id && cs.length > 1
        ? `<label class="fld">Centro${sel(
            'ac',
            cs.map((c) => [c.id, c.n]),
            F.c,
            'in',
          )}</label>`
        : ''
    }<div class="stack"><span class="fld">Profesionales que lo atienden. Toca para elegir.</span><div class="chips wrap">${
      C(F.c)
        .pros.filter((x) => x.st !== 'baja')
        .map((x) =>
          b(
            'apro',
            x.em,
            'chip',
            (F.pros.includes(x.em) ? ic('ok', 's') : '') + h(nom(x.n)) + ' · ' + h(x.d),
            pr(F.pros.includes(x.em)),
          ),
        )
        .join('') || '<span class="mut">Aún no hay profesionales en el centro.</span>'
    }</div></div>${F.id ? b('bajapac', '', 'btn d k', F.baja ? 'Volver a dar de alta' : 'Dar de baja', espera) : ''}`,
    f: b('pacguarda', '', 'btn w', U.espera ? 'Guardando…' : F.id ? 'Guardar' : 'Dar de alta', espera),
  };
}

/** Si en el centro solo hay un profesional, los pacientes nuevos ya vienen con él. */
const unico = (id) => {
  const l = C(id).pros.filter((x) => x.st !== 'baja');
  return l.length === 1 ? [l[0].em] : [];
};

async function guardaPaciente(msg) {
  const F = U.fpa;
  const c = C(F.c);
  if (!F.nombre.trim()) {
    aviso('Falta el nombre.');
    return null;
  }
  const pros = F.pros.map((e) => (e === YO ? c.correo : e));
  // El identificador se decide aquí: si se pierde la respuesta, repetir no lo duplica.
  F.nuevoId ||= 'p' + uid();
  const r = await gestiona(
    c,
    'paciente',
    { id: F.id || F.nuevoId, nombre: F.nombre, telefono: F.telefono, baja: F.baja, pros },
    msg,
  );
  return r && (F.id || F.nuevoId);
}
Object.assign(A, {
  pf(v) {
    ui().pf = v;
    pinta();
  },
  ficha(v) {
    U.id = v;
    U.sheet = 'ficha';
    pinta();
  },
  altapac(v) {
    U.vuelve = U.sheet === 'cita';
    const c = S.wiz?.cid || supC()[0].id;
    U.fpa = { nombre: v || '', telefono: '', c, pros: unico(c), baja: false };
    U.sheet = 'paciente';
    pinta();
  },
  editapac(v) {
    const p = pac(v);
    U.vuelve = false;
    U.fpa = { id: v, nombre: p.n, telefono: p.tel, c: p.c, pros: [...p.pros], baja: p.baja };
    U.sheet = 'paciente';
    pinta();
  },
  apro(v) {
    const p = U.fpa.pros;
    const i = p.indexOf(v);
    i < 0 ? p.push(v) : p.splice(i, 1);
    pinta();
  },
  async pacguarda() {
    const F = U.fpa;
    const id = await guardaPaciente(F.id ? 'Guardado.' : `${F.nombre.trim()} ya está en ${C(F.c).n}.`);
    if (!id) return;
    U.sheet = U.vuelve ? 'cita' : F.id ? 'ficha' : null;
    if (U.vuelve) A.fpac(id);
    else pinta();
  },
  async bajapac() {
    const F = U.fpa;
    F.baja = !F.baja;
    const id = await guardaPaciente(
      F.baja ? `${F.nombre} está de baja. Sus citas siguen en la agenda y en los informes.` : 'Vuelve a estar de alta.',
    );
    if (!id) F.baja = !F.baja;
    else U.sheet = 'ficha';
    pinta();
  },
});
Object.assign(I, {
  q: (v) => {
    U.q = v;
    pinta();
  },
  an: (v) => (U.fpa.nombre = v),
  at: (v) => (U.fpa.telefono = v),
});
Object.assign(K, {
  ac: (v) => {
    U.fpa.c = v;
    U.fpa.pros = unico(v);
  },
});
