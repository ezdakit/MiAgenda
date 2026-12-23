// Ajustes del usuario y del centro.
import { A, I, K } from './acciones.js';
import {
  C,
  EST,
  S,
  U,
  YO,
  aplica,
  aviso,
  citas,
  col,
  guarda,
  miNombre,
  misC,
  olvidaCentro,
  pac,
  rol,
} from './estado.js';
import { pinta } from './main.js';
import {
  DN,
  addD,
  av,
  b,
  cap,
  colores,
  corto,
  disciplina,
  fd,
  h,
  hh,
  hm,
  hoy,
  ic,
  ini,
  nom,
  pl,
  sel,
  sw,
  t2,
  wd,
} from './util.js';
import { enlace } from './acceso.js';
import { gestiona, pide, sincronizaTodo } from './sync.js';
import { guia, plantillaVieja } from './entrada.js';

export function vAjustes() {
  const n = miNombre();
  return `<div class="top" style="padding:12px 16px"><div class="row">${av(n)}<div class="g"><h2 class="cut">${h(n)}</h2><span class="mut sm">${h([...new Set(misC().map((c) => c.correo))].join(', '))}</span></div></div></div><div class="scroll" data-sc="aj" style="display:grid;gap:22px;align-content:start;padding-top:4px">
 <div><h3>Mis centros</h3>${misC()
   .map((c) => {
     const r = rol(c);
     return b(
       'centro',
       c.id,
       'li',
       `<span class="av" style="--c:${col(c)}">${h(ini(c.n.replace(/^centro /i, '')))}</span><span class="g"><b style="display:block">${h(c.n)}</b><span class="mut sm">${r.sup ? (r.pro ? 'Supervisión y profesional' : 'Supervisión') : 'Profesional'}</span></span>${!c.ses ? '<span class="pill w">Volver a entrar</span>' : plantillaVieja(c) ? '<span class="pill w">Actualizar</span>' : ''}${ic('r', 's')}`,
     );
   })
   .join(
     '',
   )}<div class="row" style="margin-top:12px">${b('hoja', 'enlace', 'btn o k g', 'Añadir con enlace')}${b('wnuevo', '', 'btn o k g', 'Crear otro centro')}</div></div>
 <div class="stack">${instaladaYa() ? '' : b('hoja', 'instala', 'btn o k', 'Poner la app en la pantalla de inicio')}${b('salir', '', 'btn o k', 'Cerrar sesión en este móvil')}<a class="priv" href="privacidad.html">Privacidad y condiciones</a></div></div>`;
}
const instaladaYa = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const hInstala = () => ({ t: 'Pantalla de inicio', b: guia() });

const FALLOS = {
  red: 'Sin conexión',
  sesion: 'Volver a entrar',
  ocupado: 'En espera',
};
export function hSync() {
  return {
    t: 'Sincronización',
    b: `<p>${S.q.length ? `Hay ${pl(S.q.length, 'cambio')} en este móvil sin subir al Drive del centro. Se suben solos en cuanto hay conexión.` : 'Todos tus cambios están guardados en el Drive de cada centro.'}</p>${S.q.length ? '<div class="note">No desinstales la app ni borres sus datos hasta que se suban.</div>' : ''}${misC()
      .map((c) => {
        const n = S.q.filter((o) => o.c === c.id).length;
        const visto = c.visto ? new Date(c.visto) : null;
        return `<div class="row"><span class="dot" style="--c:${col(c)}"></span><span class="g">${h(c.n)}<br><span class="mut sm">${visto ? `Actualizado el ${corto(fd(visto))} a las ${hm(visto.getHours() * 60 + visto.getMinutes())}` : 'Sin datos todavía'}</span></span><span class="pill ${c.fallo || n ? 'w' : 'ok'}">${c.fallo ? FALLOS[c.fallo] || 'Con problemas' : n ? pl(n, 'cambio') : 'Al día'}</span></div>${c.ses ? '' : b('google', c.id, 'btn k', 'Entrar en ' + h(c.n))}`;
      })
      .join('')}`,
    f: b('ahora', '', 'btn w', 'Sincronizar ahora'),
  };
}

export function hConflicto() {
  const o = S.conf[0];
  const c = C(o.c);
  const T = (x) =>
    x ? `${corto(x.f)}, ${hm(x.ini)}–${hm(x.ini + x.dur)}${x.st === 'ok' ? '' : ' · ' + EST[x.st]}` : 'Eliminada';
  return {
    t: 'Dos cambios en la misma cita',
    b: `<p>${o.actual?.por ? h(o.actual.por) : 'Otra persona'} también ha cambiado la cita de <b>${h(pac((o.val || o.actual || {}).pac).n)}</b> en ${h(c.n)}. ¿Con cuál te quedas?</p>${b('conf', 'mia', 'btn w', 'La mía: ' + T(o.val))}${b('conf', 'suya', 'btn o w', 'La del centro: ' + T(o.actual))}`,
    nx: 1,
  };
}

// ---------- centro ----------
const equipoDe = (c) => c.pros.filter((p) => !p.fuera && (p.d || p.em === YO));
/** Copia de trabajo del centro: los cambios se envían juntos al pulsar Guardar. */
const borrador = (c) =>
  structuredClone({ nombre: c.n, color: c.c, duracion: c.dur, copias: c.cp, horario: c.dias, cierres: c.cierres });
const cambiado = (c) => c.sup && JSON.stringify(U.ce) !== JSON.stringify(borrador(c));

export function hCentro() {
  const c = C(U.id);
  const s = c.sup;
  const E = U.ce;
  const H = [420, 1320];
  const pc = (x) => ((x - H[0]) / (H[1] - H[0])) * 100;
  const color = s ? E.color : col(c);
  const fuera = citas().filter(
    (x) =>
      x.c === c.id &&
      x.f >= hoy() &&
      x.st === 'ok' &&
      (E.cierres.includes(x.f) || !(E.horario[wd(x.f)] || []).some((r) => x.ini >= r[0] && x.ini + x.dur <= r[1])),
  ).length;
  const dia = (d) => {
    const R = E.horario[d] || [];
    const op = U.dia === d && s;
    return `<div style="border-bottom:1px solid var(--line);padding:5px 0">${b(
      s ? 'hdia' : 'nada',
      d,
      'row',
      `<b style="width:34px">${cap(DN[d].slice(0, 3))}</b><span class="hr">${R.map((x) => `<span style="--c:${color};left:${pc(x[0])}%;width:${((x[1] - x[0]) / (H[1] - H[0])) * 100}%"></span>`).join('')}</span><span class="sm mut tn r" style="width:92px">${R.map((x) => hm(x[0]) + '–' + hm(x[1])).join('<br>') || 'Cerrado'}</span>`,
      'style="width:100%;min-height:44px"',
    )}${op ? `<div class="stack" style="padding:6px 0 10px">${R.map((x, i) => `<div class="row"><input class="in" type="time" id="h${i}a" data-c="hh" data-k="${i}|0" value="${hh(x[0])}" aria-label="Abre"><input class="in" type="time" id="h${i}z" data-c="hh" data-k="${i}|1" value="${hh(x[1])}" aria-label="Cierra">${b('hquita', i, 'ib', ic('x', 's'), 'aria-label="Quitar tramo"')}</div>`).join('')}<div class="row">${R.length < 3 ? b('hmas', '', 'btn o k g', 'Añadir tramo') : ''}${b('hcopia', '', 'btn o k g', 'Copiar a L–V')}</div></div>` : ''}</div>`;
  };
  return {
    t: s ? 'Centro' : 'Mi centro',
    b: `${s ? `<label class="fld">Nombre<input class="in" id="cn" data-i="cn" maxlength="60" value="${h(E.nombre)}"></label>` : `<div class="row"><span class="av" style="--c:${color}">${h(ini(c.n.replace(/^centro /i, '')))}</span><div class="g"><h2>${h(c.n)}</h2><span class="mut sm">Supervisión: ${h(c.ownN)}</span></div></div>`}
 ${c.ses ? '' : `<div class="note stack">Tu sesión en este centro ha caducado. Tus cambios siguen guardados en el móvil.${b('google', c.id, 'btn k', 'Volver a entrar')}</div>`}
 ${plantillaVieja(c) ? '<div class="note">Hay una versión nueva del programa del centro. Abre tu hoja, entra en Extensiones › Apps Script, cambia el código por el nuevo y en Implementar › Gestionar implementaciones edita la que tienes y elige «Nueva versión». La dirección no cambia.</div>' : ''}
 <div class="row">${colores('ccol', color)}</div>
 ${
   s
     ? `<div class="stack"><div class="row"><h3 class="g">Equipo</h3>${b('altapro', c.id, 'btn k', ic('plus', 's') + 'Profesional')}</div>${
         equipoDe(c)
           .map(
             (p) =>
               `<div class="row" style="border-bottom:1px solid var(--line)">${b('editapro', p.em, 'li g', `${av(p.n, 'var(--mut)')}<span class="g"><b style="display:block">${h(p.n)}</b><span class="mut sm">${h(p.d || 'Solo supervisión')}</span></span>`, 'style="border:0"')}${p.st === 'invitado' ? b('invita', p.em, 'btn o k', 'Invitación') : p.em === YO ? '<span class="pill">Tú</span>' : ''}</div>`,
           )
           .join('') || '<p class="mut">Todavía no has invitado a nadie.</p>'
       }</div>`
     : ''
 }
 <div><h3 style="margin-bottom:6px">Horario${s ? '' : ' (lo cambia el supervisor)'}</h3>${[1, 2, 3, 4, 5, 6, 7].map(dia).join('')}</div>
 ${s && fuera ? `<div class="note">${pl(fuera, 'cita futura queda', 'citas futuras quedan')} fuera de este horario. No se borran: revísalas en la agenda.</div>` : ''}
 <div class="stack"><h3>Días cerrados</h3><div class="chips wrap">${
   E.cierres
     .filter((f) => f >= hoy())
     .sort()
     .map((f) =>
       s
         ? b('cquita', f, 'chip', corto(f) + ic('x', 's'), `aria-label="Quitar ${corto(f)}"`)
         : `<span class="chip">${corto(f)}</span>`,
     )
     .join('') || '<span class="mut sm">Ninguno por ahora.</span>'
 }</div>${s ? `<div class="row"><input class="in g" type="date" id="cf" value="${addD(hoy(), 1)}" aria-label="Día cerrado">${b('cmas', '', 'btn o k', 'Añadir')}</div>` : ''}</div>
 ${
   s
     ? `<label class="fld">Duración habitual de una cita${sel(
         'cdur',
         [...new Set([20, 30, 45, 50, 60, 75, 90, E.duracion])].sort((x, y) => x - y).map((m) => [m, m + ' min']),
         E.duracion,
         'in',
       )}</label>
 <div class="row"><span class="g"><b>Los profesionales pueden exportar sus informes</b><br><span class="mut sm">Solo de sus propias citas.</span></span>${sw('ccp', E.copias, 'Los profesionales pueden exportar')}</div>
 <div class="stack"><h3>Enlace del centro</h3><div class="card sm" style="overflow-wrap:anywhere;user-select:text;-webkit-user-select:text">${h(enlace(c.id))}</div><p class="mut sm">Sirve para invitar y para recuperar la agenda en otro móvil. Solo deja entrar a quien esté en el equipo.</p>${b('copia', enlace(c.id), 'btn o k', ic('copy', 's') + 'Copiar enlace')}</div>`
     : ''
 }${b('dejar', c.id, 'btn d k', 'Quitar este centro de mi móvil')}`,
    f: cambiado(c)
      ? b('cguarda', '', 'btn w', U.espera ? 'Guardando…' : 'Guardar cambios', U.espera ? 'disabled' : '')
      : '',
  };
}

export function hProfesional() {
  const F = U.fp;
  return {
    t: F.nuevo ? 'Invitar a un profesional' : 'Profesional',
    b: `<label class="fld">Nombre y apellidos<input class="in" id="pn" data-i="pn" maxlength="80" value="${h(F.nombre)}" autocomplete="off"></label>${F.nuevo ? `<label class="fld">Correo de su cuenta de Google<input class="in" id="pe" data-i="pe" type="email" inputmode="email" value="${h(F.correo)}" placeholder="nombre@gmail.com" autocomplete="off"></label>` : `<p class="mut">${h(F.correo)}</p>`}<label class="fld">Disciplina${disciplina('pdi', F.disciplina)}</label>${F.yo ? '<p class="mut sm">Déjala vacía si solo supervisas y no atiendes pacientes.</p>' : ''}${F.nuevo || F.yo ? '' : b('bajapro', F.correo, 'btn d k', 'Dar de baja')}`,
    f: b(
      'proguarda',
      '',
      'btn w',
      U.espera ? 'Guardando…' : F.nuevo ? 'Dar de alta y crear invitación' : 'Guardar',
      U.espera ? 'disabled' : '',
    ),
  };
}

const textoInv = (c, p) =>
  `Hola, ${nom(p.n)}. Ya tienes acceso a la agenda de ${c.n}. Abre este enlace en tu móvil y entra con ${p.correo}: ${enlace(c.id)}`;
export function hInvita() {
  const c = C(U.id);
  const p = c.pros.find((x) => x.em === U.em);
  return {
    t: 'Invitación lista',
    b: `<div class="card" style="user-select:text;-webkit-user-select:text;overflow-wrap:anywhere">${h(textoInv(c, p))}</div>${navigator.share ? b('comparte', '', 'btn w', 'Enviar invitación') : ''}${b('copia', textoInv(c, p), navigator.share ? 'btn o w' : 'btn w', ic('copy', 's') + 'Copiar invitación')}<p class="mut sm">Envíasela por WhatsApp o por correo.</p>`,
  };
}

const abreCentro = (id) => {
  U.id = id;
  U.dia = 0;
  U.ce = borrador(C(id));
  U.sheet = 'centro';
};
const trasPro = () => (S.wiz ? (U.sheet = null) : abreCentro(U.id));
Object.assign(A, {
  centro(v) {
    abreCentro(v);
    pinta();
  },
  ccol(v) {
    const c = C(U.id);
    if (c.sup) U.ce.color = v;
    else {
      S.col[c.id] = v;
      guarda();
    }
    pinta();
  },
  hdia(v) {
    U.dia = U.dia === +v ? 0 : +v;
    pinta();
  },
  hmas() {
    const R = (U.ce.horario[U.dia] ||= []);
    const l = R[R.length - 1];
    if (l && l[1] > 1320) aviso('No queda sitio para otro tramo ese día.');
    else R.push(l ? [l[1] + 60, Math.min(1439, l[1] + 240)] : [540, 840]);
    pinta();
  },
  hquita(v) {
    U.ce.horario[U.dia].splice(v, 1);
    pinta();
  },
  hcopia() {
    for (let d = 1; d <= 5; d++) U.ce.horario[d] = structuredClone(U.ce.horario[U.dia] || []);
    aviso('Mismo horario de lunes a viernes. Falta guardar.');
    pinta();
  },
  cquita(v) {
    U.ce.cierres = U.ce.cierres.filter((f) => f !== v);
    pinta();
  },
  cmas() {
    const v = document.getElementById('cf').value;
    if (v && !U.ce.cierres.includes(v)) U.ce.cierres.push(v);
    pinta();
  },
  ccp() {
    U.ce.copias = !U.ce.copias;
    pinta();
  },
  async cguarda() {
    const c = C(U.id);
    if (await gestiona(c, 'centro', U.ce, 'Cambios guardados.')) {
      delete S.col[c.id];
      if (U.sheet === 'centro') U.ce = borrador(c);
      guarda();
      pinta();
    }
  },
  altapro(v) {
    U.id = v;
    U.fp = { nuevo: true, nombre: '', correo: '', disciplina: '' };
    U.sheet = 'profesional';
    pinta();
  },
  editapro(v) {
    const p = C(U.id).pros.find((x) => x.em === v);
    U.fp = { nombre: p.n, correo: p.correo, disciplina: p.d, yo: v === YO };
    U.sheet = 'profesional';
    pinta();
  },
  async proguarda() {
    const F = U.fp;
    const c = C(U.id);
    F.correo = F.correo.trim().toLowerCase();
    if (!F.nombre.trim() || !/^\S+@\S+\.\S+$/.test(F.correo)) {
      aviso('Hace falta el nombre y un correo completo.');
      return;
    }
    if (!F.disciplina.trim() && !F.yo) {
      aviso('Falta la disciplina.');
      return;
    }
    const { nuevo, nombre, correo, disciplina } = F;
    if (!(await gestiona(c, 'usuario', { nuevo, nombre, correo, disciplina }, nuevo ? null : 'Guardado.'))) return;
    if (nuevo) {
      U.em = correo === c.correo ? YO : correo;
      U.sheet = 'invita';
    } else trasPro();
    pinta();
  },
  invita(v) {
    U.em = v;
    U.sheet = 'invita';
    pinta();
  },
  comparte() {
    const c = C(U.id);
    navigator
      .share({
        text: textoInv(
          c,
          c.pros.find((x) => x.em === U.em),
        ),
      })
      .catch(() => {});
  },
  async bajapro(v) {
    const c = C(U.id);
    const p = c.pros.find((x) => x.correo === v);
    const n = citas().filter((x) => x.c === c.id && x.pro === p.em && x.f >= hoy() && x.st === 'ok').length;
    if (U.seguro !== v) {
      U.seguro = v;
      aviso(`${p.n} dejará de poder entrar.${n ? ` Tiene ${pl(n, 'cita')} por delante.` : ''}`, [
        ['Dar de baja', () => A.bajapro(v)],
      ]);
      return;
    }
    U.seguro = null;
    if (
      await gestiona(
        c,
        'usuarioBaja',
        { correo: v },
        `${p.n} ya no puede entrar.${n ? ` Deja ${pl(n, 'cita')} por reasignar.` : ''}`,
      )
    ) {
      trasPro();
      pinta();
    }
  },
  dejar(v) {
    const c = C(v);
    if (S.q.some((o) => o.c === v)) {
      aviso('Hay cambios sin subir en este centro. Conéctate antes de quitarlo.');
      return;
    }
    if (c.ses) pide(v, { op: 'salir', sesion: c.ses }).catch(() => {});
    olvidaCentro(v);
    pinta();
    aviso('Quitado de este móvil. Los datos siguen en el centro y con el enlace puedes volver.');
  },
  salir() {
    if (S.q.length) {
      aviso(`Tienes ${pl(S.q.length, 'cambio')} sin subir. Conéctate antes de cerrar sesión.`);
      return;
    }
    if (!U.saliendo) {
      U.saliendo = true;
      aviso('Se borrarán los datos de este móvil. Para volver necesitarás el enlace de tu centro.', [
        ['Cerrar sesión', () => A.salir()],
      ]);
      setTimeout(() => (U.saliendo = false), 7000);
      return;
    }
    U.saliendo = false;
    for (const c of misC()) {
      if (c.ses) pide(c.id, { op: 'salir', sesion: c.ses }).catch(() => {});
      olvidaCentro(c.id);
    }
    S.ui.tab = 'agenda';
    guarda();
    pinta();
  },
  ahora() {
    sincronizaTodo().then(() => {
      if (misC().length && !misC().some((c) => c.fallo)) aviso('Todo al día.');
    });
  },
  conf(v) {
    const o = S.conf.shift();
    U.sheet = null;
    guarda();
    if (v === 'mia') aplica([{ c: o.c, id: o.id, val: o.val, rep: o.rep, base: o.actual?.rev || 0 }]);
    else pinta();
    aviso('Resuelto.');
  },
});
Object.assign(I, {
  cn: (v) => {
    U.ce.nombre = v;
    pinta();
  },
  pn: (v) => (U.fp.nombre = v),
  pe: (v) => (U.fp.correo = v),
  pdi: (v) => (U.fp.disciplina = v),
});
Object.assign(K, {
  cdur: (v) => (U.ce.duracion = +v),
  hh: (v, e) => {
    const t = t2(v);
    const [i, k] = e.dataset.k.split('|');
    if (t != null) U.ce.horario[U.dia][i][k] = t;
  },
});
