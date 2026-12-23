// Primera pantalla, invitaciones y alta de un centro.
import { A, I, K } from './acciones.js';
import { C, S, U, YO, aviso, centros, guarda, miNombre, rol } from './estado.js';
import { pinta } from './main.js';
import { COL, DISC, DL, DN, av, b, colores, disciplina, h, hh, hoy, ic, nom, pr, sw, t2 } from './util.js';
import { PLANTILLA, VERSION_PLANTILLA } from '../config.js';
import { idDe, vaAGoogle, enlace } from './acceso.js';
import { gestiona, pide } from './sync.js';

export const esIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const guiaIOS =
  '<div class="card stack"><h3>En iPhone (Safari)</h3><ol class="gu"><li>Toca el botón Compartir.</li><li>Elige «Añadir a pantalla de inicio».</li><li>Toca «Añadir».</li></ol></div>';
const guiaAndroid =
  '<div class="card stack"><h3>En Android (Chrome)</h3><ol class="gu"><li>Abre el menú de tres puntos.</li><li>Elige «Añadir a pantalla de inicio» o «Instalar».</li><li>Confirma.</li></ol></div>';
export const guia = () =>
  esIOS() ? guiaIOS : /Android/.test(navigator.userAgent) ? guiaAndroid : guiaIOS + guiaAndroid;

/** Abre un enlace de centro: enseña su invitación. */
export async function abreEnlace(id) {
  if (centros[id]?.ses) return false;
  S.inv = { id, n: '', c: '#0f766e' };
  U.noalta = null;
  pinta();
  try {
    const r = await pide(id, { op: 'info' });
    if (S.inv?.id !== id) return true;
    if (!r.configurado) {
      S.inv = null;
      aviso('Ese centro todavía no está creado del todo. Termínalo donde lo empezaste.');
    } else S.inv = { id, n: String(r.nombre), c: /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#0f766e' };
  } catch (e) {
    if (S.inv?.id === id) S.inv.error = e.message;
  }
  guarda();
  pinta();
  return true;
}

const centrada = (x) => `<div class="scroll cen">${x}</div>`;

export function vEntra() {
  if (U.entrando) return centrada('<h1>Entrando…</h1><p class="mut">Comprobando tu cuenta con el centro.</p>');
  if (U.noalta)
    return centrada(
      `<h1>No se ha podido entrar</h1><p>${h(U.noalta)}</p>${b('otravez', '', 'btn w', 'Probar con otra cuenta')}${b('novale', '', 'btn o w', 'Volver')}`,
    );
  if (S.wiz) return vWiz();
  if (S.pre)
    return `<div class="scroll cen arr"><h1>Hola, ${h(nom(miNombre()))}. Pon la agenda en tu pantalla de inicio</h1><p>Se abre como cualquier otra app y también funciona sin conexión.</p>${guia()}${b('prefin', '', 'btn w', 'Entrar en mi agenda')}</div>`;
  if (S.inv) return vInvitacion();
  return `<div class="app" style="background:var(--pri);color:#fff"><div class="g" aria-hidden="true" style="position:relative;overflow:hidden">${[
    ['8%', '10%', 44, 16, 'Lucas'],
    ['8%', '32%', 44, 22, 'Sofía'],
    ['54%', '18%', 40, 26, 'Pablo'],
    ['54%', '50%', 40, 14, 'Carla'],
    ['8%', '60%', 44, 26, 'Hugo'],
    ['54%', '70%', 40, 20, 'Irene'],
  ]
    .map(
      ([l, t, w, al, n], i) =>
        `<span style="position:absolute;left:${l};top:${t};width:${w}%;height:${al}%;border-radius:14px;padding:9px 13px;font-weight:700;background:${i % 3 === 1 ? '#fff' : i % 3 ? '#0b5a54' : '#f4b740'};color:${i % 3 === 2 ? '#fff' : '#12201d'}">${n}</span>`,
    )
    .join(
      '',
    )}</div><div class="bien"><h1 style="font-size:36px">La agenda de tu centro, en tu Drive</h1><p style="margin-bottom:8px">Citas, pacientes e informes para todo el equipo.</p>${b('wnuevo', '', 'btn w', 'Crear mi centro', 'style="background:#fff;color:#12201d"')}${b('hoja', 'enlace', 'btn w', 'Tengo un enlace de mi centro', 'style="background:rgb(0 0 0/.22)"')}<a class="priv" href="privacidad.html">Privacidad y condiciones</a></div></div>`;
}

function vInvitacion() {
  const i = S.inv;
  // En iPhone, la app instalada no comparte sesión con Safari: conviene instalar antes de entrar.
  const antes = esIOS() && !instalada() && !U.aqui;
  const blanco = 'style="background:#fff;color:#12201d"';
  const suave = 'style="background:rgb(0 0 0/.22);color:#fff"';
  return `<div class="scroll cen fin" style="background:${i.c};color:#fff"><h1 style="font-size:36px">${i.n ? h(i.n) + ' te invita a su agenda' : i.error ? 'No se ha podido abrir el centro' : 'Abriendo el centro…'}</h1>${
    i.error
      ? `<p>${h(i.error)}</p>${b('invotra', '', 'btn w', 'Reintentar', blanco)}`
      : !i.n
        ? ''
        : antes
          ? `<p>Primero ponla en tu pantalla de inicio y entra desde el icono. Así solo tendrás que identificarte una vez.</p><div class="inv">${guiaIOS}</div>${b('aqui', '', 'btn w', 'Entrar aquí sin instalar', suave)}`
          : `<p>Entra con la cuenta de Google que diste al supervisor del centro.</p>${b('google', i.id, 'btn w', 'Continuar con Google', blanco)}<p class="sm">El centro recibirá tu nombre y tu correo para comprobar que estás en su equipo.</p>`
  }${b('invno', '', 'btn w', 'Ahora no', suave)}</div>`;
}

export const hEnlace = () => ({
  t: 'Enlace del centro',
  b: `<p>Pega el enlace que te envió tu supervisor, o el tuyo si vuelves a instalar la app.</p><input class="in" id="en" data-i="en" value="${h(U.en || '')}" placeholder="https://…#centro=…" aria-label="Enlace del centro" autocomplete="off">${U.ener ? `<div class="note bad">${h(U.ener)}</div>` : ''}`,
  f: b('enok', '', 'btn w', 'Continuar'),
});

// ---------- alta de un centro ----------
const PAS = ['Centro', 'Copia', 'Activar', 'Horario', 'Equipo'];
const DEP = [
  'En tu copia de la hoja, abre <b>Extensiones › Apps Script</b>.',
  'Arriba a la derecha, pulsa <b>Implementar › Nueva implementación</b>. Si te pide el tipo, elige <b>Aplicación web</b>.',
  'Comprueba que pone <b>Ejecutar como: Yo</b> y <b>Quién tiene acceso: Cualquier usuario</b>. Pulsa <b>Implementar</b>.',
  'Pulsa <b>Autorizar acceso</b> y elige tu cuenta. Google avisará de que no ha verificado la app. Es normal, porque el programa es tu propia copia: pulsa <b>Configuración avanzada</b>, luego <b>Ir a…</b> y después <b>Permitir</b>.',
  'Copia la dirección de <b>Aplicación web</b>, la que acaba en <b>/exec</b>.',
];

function vWiz() {
  const w = S.wiz;
  const s = w.s;
  let x = '';
  let f = '';
  if (s === 0) {
    x = `<h1>¿Cómo se llama tu centro?</h1><input class="in" id="wn" data-i="wn" value="${h(w.n)}" maxlength="60" placeholder="Nombre del centro" aria-label="Nombre del centro"><div><span class="fld">Color en la agenda</span><div class="row" style="margin-top:8px">${colores('wcol', w.c)}</div></div><div class="row"><span class="g"><b>También atiendo pacientes</b><br><span class="mut sm">Tendrás tu propia agenda, además de supervisar.</span></span>${sw('wat', w.at, 'También atiendo pacientes')}</div>${w.at ? `<label class="fld">Tu disciplina${disciplina('wd', w.d)}</label>` : ''}<p class="mut sm">Los dos pasos siguientes son más cómodos en un ordenador. Si estás en el móvil, puedes empezar allí en ${h(location.host + location.pathname)}</p>`;
    f = b('wsig', '', 'btn w', 'Continuar');
  }
  if (s === 1) {
    x = `<h1>Guarda los datos en tu Drive</h1><p>La agenda vivirá en una hoja de cálculo tuya. Nadie más la recibe, tampoco quien hizo la app.</p>${PLANTILLA ? `<a class="btn w" href="${h(PLANTILLA)}" target="_blank" rel="noopener">Abrir la plantilla</a>` : '<div class="note">La plantilla todavía no está publicada.</div>'}<p>En la página que se abre pulsa <b>Hacer una copia</b>, con la misma cuenta de Google que usarás en la app.</p>`;
    f = b('wsig', '', 'btn w', 'Ya tengo mi copia');
  }
  if (s === 2) {
    x = `<h1>Activa el programa de la hoja</h1><p>Es la parte más larga y se hace una sola vez.</p><ol class="gu">${DEP.map((t) => `<li>${t}</li>`).join('')}</ol><label class="fld">Pega aquí esa dirección<input class="in" id="wl" data-i="wl" value="${h(w.l)}" placeholder="https://script.google.com/…/exec" autocomplete="off"></label>${w.err ? `<div class="note bad">${h(w.err)}</div>` : ''}`;
    f = b('wcon', '', 'btn w', U.espera ? 'Comprobando…' : 'Conectar y entrar con Google', U.espera ? 'disabled' : '');
  }
  if (s === 3) {
    const c = C(w.cid);
    x = `<div class="note ok"><b>Conectado con tu Drive.</b> Desde ahora todo se hace en la app.</div><h1>¿Cuándo abre ${h(c.n)}?</h1><p class="mut">Fuera de este horario no se podrán poner citas. Podrás afinar cada día después.</p><div class="chips wrap">${[1, 2, 3, 4, 5, 6, 7].map((d) => b('wdia', d, 'chip', DL[d], pr(w.dias.includes(d)) + ` aria-label="${DN[d]}"`)).join('')}</div>${['Mañana', 'Tarde'].map((t, i) => `<div class="stack"><div class="row"><b class="g">${t}</b>${sw('wtr', w.h[i].on, t, i)}</div>${w.h[i].on ? `<div class="row"><input class="in" type="time" id="w${i}a" data-c="wh" data-k="${i}|a" value="${hh(w.h[i].a)}" aria-label="Abre"><input class="in" type="time" id="w${i}z" data-c="wh" data-k="${i}|z" value="${hh(w.h[i].z)}" aria-label="Cierra"></div>` : ''}</div>`).join('')}`;
    f = b('whor', '', 'btn w', U.espera ? 'Guardando…' : 'Continuar', U.espera ? 'disabled' : '');
  }
  if (s === 4) {
    const c = C(w.cid);
    x = `<h1>Invita a tu equipo</h1><p class="mut">Con su nombre y su cuenta de Google. Puedes hacerlo también más tarde, en Ajustes.</p>${c.pros
      .filter((p) => p.st !== 'baja')
      .map(
        (p) =>
          `<div class="li">${av(p.n, c.c)}<span class="g"><b style="display:block">${h(p.n)}</b><span class="mut sm">${h(p.d)}</span></span><span class="pill ${p.st === 'activo' ? 'ok' : 'w'}">${p.em === YO ? 'Tú' : 'Invitado'}</span></div>`,
      )
      .join(
        '',
      )}${b('altapro', c.id, 'btn o w', ic('plus', 's') + 'Añadir profesional')}${b('altapac', '', 'btn o w', ic('plus', 's') + `Añadir pacientes${c.pacs.length ? ` (${c.pacs.length})` : ''}`)}<div class="card stack"><h3>El enlace de tu centro</h3><p class="sm">Guárdalo: sirve para invitar y para abrir la agenda en tu móvil.</p><b class="sm" style="overflow-wrap:anywhere;user-select:text;-webkit-user-select:text">${h(enlace(c.id))}</b>${b('copia', enlace(c.id), 'btn k', ic('copy', 's') + 'Copiar enlace')}</div>`;
    f = b('wfin', '', 'btn w', 'Abrir la agenda');
  }
  return `<div class="top" style="padding:14px 16px 8px"><div class="row">${s < 3 ? b('watras', '', 'ib', ic('l'), 'aria-label="Atrás"') : ''}<div class="g"><div class="prog">${PAS.map((_, i) => `<i class="${i <= s ? 'y' : ''}"></i>`).join('')}</div><p class="sm mut" style="margin-top:6px">Paso ${s + 1} de ${PAS.length}: ${PAS[s].toLowerCase()}</p></div></div></div><div class="scroll" data-sc="w${s}" style="display:grid;gap:18px;align-content:start">${x}</div><div class="pie">${f}</div>`;
}

const semana = () => ({
  dias: [1, 2, 3, 4, 5],
  h: [
    { on: true, a: 540, z: 840 },
    { on: true, a: 960, z: 1200 },
  ],
});
const mod = (f) => {
  f();
  guarda();
  pinta();
};
Object.assign(A, {
  // invitación
  google(id) {
    vaAGoogle(id, { correo: centros[id]?.correo });
  },
  aqui() {
    U.aqui = true;
    pinta();
  },
  invno() {
    mod(() => (S.inv = null));
  },
  invotra() {
    abreEnlace(S.inv.id);
  },
  otravez() {
    const id = S.inv?.id;
    U.noalta = null;
    id ? vaAGoogle(id) : pinta();
  },
  novale() {
    U.noalta = null;
    pinta();
  },
  prefin() {
    mod(() => (S.pre = false));
  },
  enok() {
    const id = idDe(U.en);
    if (!id) U.ener = 'Ese enlace no es de ningún centro. Cópialo entero, desde https hasta el final.';
    else if (centros[id]?.ses) U.ener = 'Ya tienes ese centro.';
    else {
      U.sheet = null;
      abreEnlace(id);
      return;
    }
    pinta();
  },
  // asistente
  wnuevo() {
    mod(
      () =>
        (S.wiz = {
          s: 0,
          n: '',
          c: COL[S.orden.length % COL.length],
          at: true,
          d: DISC[0],
          l: '',
          ...semana(),
        }),
    );
  },
  // Retoma un alta que se quedó sin horario.
  horario(cid) {
    U.sheet = null;
    mod(() => (S.wiz = { s: 3, cid, ...semana() }));
  },
  wcol(v) {
    mod(() => (S.wiz.c = v));
  },
  wat() {
    mod(() => (S.wiz.at = !S.wiz.at));
  },
  watras() {
    mod(() => (S.wiz.s ? S.wiz.s-- : (S.wiz = null)));
  },
  wsig() {
    if (!S.wiz.n.trim()) aviso('Ponle un nombre al centro.');
    else if (S.wiz.at && !S.wiz.d.trim()) aviso('Escribe tu disciplina.');
    else mod(() => S.wiz.s++);
  },
  async wcon() {
    const w = S.wiz;
    const id = idDe(w.l);
    if (!id) {
      mod(
        () =>
          (w.err =
            'Esa no parece la dirección del programa. Tiene que empezar por script.google.com y acabar en /exec.'),
      );
      return;
    }
    w.err = '';
    U.espera = true;
    pinta();
    try {
      const r = await pide(id, { op: 'info' });
      if (r.configurado) {
        // Ya se creó antes: no se repite el alta, se entra en él.
        S.wiz = null;
        if (!centros[id]?.ses) await vaAGoogle(id);
      } else await vaAGoogle(id, { crear: { nombre: w.n.trim(), color: w.c, disciplina: w.at ? w.d : '' } });
    } catch (e) {
      w.err =
        e.codigo === 'red'
          ? 'El programa no contesta. Revisa que el acceso sea «Cualquier usuario», que le hayas dado permiso y que haya conexión.'
          : 'El programa contesta, pero está incompleto o es de otra versión. Haz otra copia de la plantilla y repite este paso.';
    }
    U.espera = false;
    mod(() => {});
  },
  wdia(v) {
    const l = S.wiz.dias;
    const i = l.indexOf(+v);
    mod(() => (i < 0 ? l.push(+v) : l.splice(i, 1)));
  },
  wtr(v) {
    mod(() => (S.wiz.h[v].on = !S.wiz.h[v].on));
  },
  async whor() {
    const w = S.wiz;
    const R = w.h.filter((x) => x.on);
    if (!w.dias.length || !R.length) {
      aviso('Elige al menos un día y un tramo.');
      return;
    }
    if (R.some((x) => x.a >= x.z) || (R[1] && R[0].z > R[1].a)) {
      aviso('Revisa las horas: el cierre va después de la apertura y los tramos no se pisan.');
      return;
    }
    const horario = {};
    for (let d = 1; d <= 7; d++) horario[d] = w.dias.includes(d) ? R.map((x) => [x.a, x.z]) : [];
    if (await gestiona(C(w.cid), 'centro', { horario })) mod(() => (w.s = 4));
  },
  wfin() {
    const c = C(S.wiz.cid);
    mod(() => {
      S.wiz = null;
      Object.assign(S.ui, { tab: 'agenda', view: 'dia', date: hoy(), who: rol(c).pro ? YO : '*' });
    });
    aviso(c.pacs.length ? 'Centro listo.' : 'Centro listo. Da de alta un paciente para poner la primera cita.');
  },
});
Object.assign(I, {
  en: (v) => (U.en = v),
  wn: (v) => {
    S.wiz.n = v;
    guarda();
  },
  wl: (v) => {
    S.wiz.l = v;
    guarda();
  },
  wd: (v) => {
    S.wiz.d = v;
    guarda();
  },
});
Object.assign(K, {
  wh: (v, e) => {
    const t = t2(v);
    const [i, k] = e.dataset.k.split('|');
    if (t != null) S.wiz.h[i][k] = t;
  },
});
export const plantillaVieja = (c) => c.sup && c.ver < VERSION_PLANTILLA;
