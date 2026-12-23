// Arranque, pintado y acciones generales.
//
// La pantalla se vuelve a dibujar entera con cada cambio (pinta). Los botones
// llevan data-a (acción en A) y data-v (valor); los campos, data-i (al
// escribir, I) o data-c (al cambiar, K). Cada módulo añade allí las suyas.
import { A, I, K } from './acciones.js';
import { GR, cenAct, vAgenda } from './agenda.js';
import { creaCita, hCita, nueva } from './cita.js';
import {
  C,
  S,
  U,
  YO,
  aviso,
  cabe,
  carga,
  centros,
  cita,
  citas,
  equipo,
  guarda,
  misC,
  pac,
  quien,
  ui,
  usual,
  visibles,
} from './estado.js';
import { G, P0, hora, marca } from './gestos.js';
import { hExp, vInf } from './informes.js';
import { hFicha, hPaciente, vPac } from './pacientes.js';
import { addD, addM, ahora, av, b, h, hoy, ic } from './util.js';
import { idDe, enlace, vuelveDeGoogle } from './acceso.js';
import { sincronizaTodo } from './sync.js';
import { abreEnlace, esIOS, hEnlace, instalada, vEntra } from './entrada.js';
import { hCentro, hConflicto, hInstala, hInvita, hProfesional, hSync, vAjustes } from './ajustes.js';

const HOJAS = {
  cita: hCita,
  ficha: hFicha,
  paciente: hPaciente,
  exporta: hExp,
  centro: hCentro,
  profesional: hProfesional,
  invita: hInvita,
  sync: hSync,
  conf: hConflicto,
  instala: hInstala,
  enlace: hEnlace,
  quien: () => ({
    t: 'Ver la agenda de',
    b: `<div>${b('quien', '*', 'li', '<span class="av">' + ic('users', 's') + '</span><b class="g">Todo el equipo</b>')}${equipo()
      .map((p) =>
        b(
          'quien',
          p.em,
          'li',
          av(p.n) +
            `<span class="g"><b style="display:block">${h(p.n)}${p.em === YO ? ' (tú)' : ''}</b><span class="mut sm">${h(p.d)}</span></span>${p.em === quien() ? ic('ok') : ''}`,
        ),
      )
      .join('')}</div>`,
  }),
  serie: () => ({
    t: U.sq === 'borra' ? 'Eliminar cita repetida' : 'Cambiar cita repetida',
    b: `<p>Esta cita se repite. ¿Qué quieres ${U.sq === 'borra' ? 'eliminar' : 'cambiar'}?</p>${b('serie', 0, 'btn w', 'Solo esta')}${b('serie', 1, 'btn o w', 'Esta y las siguientes')}`,
  }),
};
const PESTANAS = { agenda: vAgenda, pac: vPac, inf: vInf, aj: vAjustes };

// ---------- pintar ----------
let hojaAnt = null;
let diaAnt = null;
export function pinta() {
  const raiz = document.getElementById('raiz');
  const foco = document.activeElement;
  const idFoco = foco?.id;
  const cursor =
    idFoco && foco.setSelectionRange && /text|search/.test(foco.type) ? [foco.selectionStart, foco.selectionEnd] : null;
  const sc = {};
  raiz.querySelectorAll('[data-sc]').forEach((e) => (sc[e.dataset.sc] = [e.scrollTop, e.scrollLeft]));
  const altoHoja = raiz.querySelector('.bd')?.scrollTop;
  // El elemento que se arrastra no puede salir del documento o el móvil corta el gesto.
  if (G && raiz.contains(G.el)) document.getElementById('hold').append(G.el);

  const dentro = !U.entrando && !U.noalta && !S.wiz && !S.pre && !S.inv && misC().length > 0;
  if (dentro && S.conf.length && !U.sheet) U.sheet = 'conf';
  if (U.sheet === 'conf' && !S.conf.length) U.sheet = null;
  if (U.sheet && U.sheet !== hojaAnt) U.toast = null;
  const hoja = U.sheet && HOJAS[U.sheet] ? HOJAS[U.sheet]() : null;
  const t = PESTANAS[ui().tab] ? ui().tab : 'agenda';
  raiz.innerHTML =
    (dentro
      ? `<div class="app">${PESTANAS[t]()}</div><nav>${[
          ['agenda', 'cal', 'Agenda'],
          ['pac', 'users', 'Pacientes'],
          ['inf', 'chart', 'Informes'],
          ['aj', 'gear', 'Ajustes'],
        ]
          .map(([k, i, l]) => b('tab', k, '', ic(i) + l, t === k ? 'aria-current="page"' : ''))
          .join('')}</nav>`
      : `<div class="app">${vEntra()}</div>`) +
    (hoja
      ? `<div class="ov" data-a="${hoja.nx ? 'nada' : 'cierra'}"><section class="sh ${hojaAnt !== U.sheet ? 'an' : ''}" role="dialog" aria-modal="true" aria-label="${h(hoja.t)}" data-a="nada"><div class="hd"><h2 class="g cut">${h(hoja.t)}</h2>${hoja.nx ? '' : b('cierra', '', 'ib', ic('x'), 'aria-label="Cerrar"')}</div><div class="bd">${hoja.b}</div>${hoja.f ? `<div class="ft">${hoja.f}</div>` : ''}</section></div>`
      : '') +
    '<div id="tw"></div>';

  raiz.querySelectorAll('[data-sc]').forEach((e) => {
    const p = sc[e.dataset.sc];
    if (p) {
      e.scrollTop = p[0];
      e.scrollLeft = p[1];
    } else if (e.dataset.sc.startsWith('g-')) {
      const l = visibles().filter((c) => c.f === ui().date);
      const a = l.length ? l[0].ini : 540;
      const desde = ui().date === hoy() && ahora() < GR.t1 - 60 ? Math.max(a, ahora() - 90) : a;
      e.scrollTop = (Math.max(GR.t0, desde - 15) - GR.t0) * GR.pm;
    }
  });
  const gr = document.getElementById('grid');
  if (!G && gr?.matches('.grid') && diaAnt !== ui().date) {
    const l = visibles().filter((c) => c.f === ui().date);
    if (l.length && (l[0].ini - GR.t0) * GR.pm < gr.scrollTop) gr.scrollTop = (l[0].ini - 15 - GR.t0) * GR.pm;
  }
  diaAnt = ui().date;
  if (hojaAnt === U.sheet && altoHoja) raiz.querySelector('.bd').scrollTop = altoHoja;
  hojaAnt = U.sheet;
  if (idFoco) {
    const e = document.getElementById(idFoco);
    if (e && raiz.contains(e) && e !== document.activeElement) {
      e.focus({ preventScroll: true });
      if (cursor)
        try {
          e.setSelectionRange(...cursor);
        } catch (x) {
          // los campos de correo no lo admiten
        }
    }
  }
  if (G?.id) marca();
  pintaToast();
}

export function pintaToast() {
  const e = document.getElementById('tw');
  if (!e) return;
  const t = G ? null : U.toast;
  const sitio =
    U.sheet || !document.querySelector('#raiz nav') ? 'arriba' : document.getElementById('tray') ? 'alto' : '';
  e.innerHTML = t
    ? `<div id="toast" role="status" class="${sitio}"><span>${h(t.m)}</span>${t.b.map((x, i) => b('toast', i, '', x[0])).join('')}</div>`
    : '';
}

/** Repinta por algo que no ha hecho la persona: nunca en mitad de un gesto o al escribir. */
export function pintaSiSePuede() {
  const ocupado = G || P0 || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '');
  if (!ocupado) pinta();
}

// ---------- acciones ----------
const irA = (o) => {
  Object.assign(ui(), o);
  U.sheet = null;
  guarda();
  pinta();
};
Object.assign(A, {
  nada() {},
  cierra() {
    if (U.sheet === 'serie') U.sheet = 'cita';
    else if (['profesional', 'invita'].includes(U.sheet) && !S.wiz) {
      A.centro(U.id);
      return;
    } else U.sheet = null;
    pinta();
  },
  tab(v) {
    U.arm = U.toast = null;
    irA({ tab: v });
  },
  hoja(v) {
    U.en = U.ener = '';
    U.sheet = v;
    pinta();
  },
  vista(v) {
    irA({ view: v });
  },
  dia(v) {
    irA({ date: v, view: 'dia' });
  },
  diames(v) {
    irA({ date: v });
  },
  diaq(v) {
    const [f, e] = v.split('|');
    irA({ date: f, who: e, view: 'dia' });
  },
  quien(v) {
    irA({ who: v, fc: null });
  },
  hoyir() {
    irA({ date: hoy() });
  },
  mueve(v) {
    const u = ui();
    irA({ date: u.view === 'mes' ? addM(u.date, +v) : addD(u.date, v * (u.view === 'semana' ? 7 : 1)) });
  },
  visto() {
    S.vis = true;
    guarda();
    pinta();
  },
  toast(v) {
    const f = U.toast?.b[v]?.[1];
    U.toast = null;
    pintaToast();
    f?.();
  },
  copia(v) {
    navigator.clipboard.writeText(v).then(
      () => aviso('Copiado.'),
      () => aviso('El navegador no ha dejado copiar.'),
    );
  },
});
Object.assign(K, { sfc: (v) => (ui().fc = v || null) });

/** Un toque en un hueco de la rejilla: coloca al paciente elegido o abre una cita nueva. */
function tocaHueco(co, y) {
  const f = co.dataset.f;
  const em = co.dataset.em === '*' ? '' : co.dataset.em;
  const raw = hora(co, y, 5);
  let i = hora(co, y, 30);
  // Si justo antes acaba una cita, empieza donde ella termina.
  for (const x of citas()) {
    const fin = x.ini + x.dur;
    if (x.f === f && (!em || x.pro === em) && x.st !== 'can' && fin > i && fin <= raw + 3) i = fin;
  }
  const a = U.arm;
  if (!(a ? [C(a.cid)] : cenAct()).some((c) => cabe(c, f, i, 15))) {
    aviso('El centro está cerrado a esa hora.');
    return;
  }
  if (!a) {
    nueva({ f, ini: i, pro: em });
    return;
  }
  const o = a.id ? cita(a.id) : null;
  const pro = em || o?.pro || pac(a.pac).pros[0];
  const dur = o ? o.dur : usual(a.pac);
  if (!cabe(C(a.cid), f, i, dur)) aviso(`No caben ${dur} minutos antes del cierre.`);
  else if (!C(a.cid).pros.some((p) => p.em === pro && p.st !== 'baja'))
    aviso('Esa persona no trabaja en el centro del paciente.');
  else {
    U.arm = null;
    creaCita(a.cid, { pro, pac: a.pac, f, ini: i, dur });
  }
}

document.addEventListener('click', (e) => {
  // El navegador lanza un clic al soltar un arrastre: ese no cuenta.
  if (Date.now() - (U.noc || 0) < 60 && !e.target.closest('.ov')) return;
  const t = e.target.closest('[data-a]');
  const co = e.target.closest('.col');
  if (t && !(co && !co.contains(t))) A[t.dataset.a]?.(t.dataset.v, t, e);
  else if (co) tocaHueco(co, e.clientY);
  if (e.target.matches?.('.pick input'))
    try {
      e.target.showPicker();
    } catch (x) {
      // el navegador ya lo abre por su cuenta
    }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (U.arm) A.desarma();
    else if (U.sheet && U.sheet !== 'conf') A.cierra();
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('div[role=button]')) {
    e.preventDefault();
    e.target.click();
  }
});
document.addEventListener('input', (e) => I[e.target.dataset.i]?.(e.target.value));
document.addEventListener('change', (e) => {
  const f = K[e.target.dataset.c];
  if (!f) return;
  f(e.target.value, e.target);
  guarda();
  pinta();
});

// ---------- arranque ----------
async function arranca() {
  await carga();
  const centro = idDe(location.hash);
  if (!(await vuelveDeGoogle()) && centro) {
    if (centros[centro]?.ses) Object.assign(ui(), { tab: 'agenda' });
    else abreEnlace(centro);
  }
  ponEnlace();
  pinta();
  sincronizaTodo();
}

/**
 * En iPhone, "Añadir a pantalla de inicio" guarda la dirección que se está
 * viendo si la página no tiene manifiesto. Por eso allí no se pone, y la
 * dirección lleva siempre los centros: la app instalada ya sabe cuáles son.
 */
function ponEnlace() {
  if (!esIOS()) {
    const l = document.createElement('link');
    l.rel = 'manifest';
    l.href = 'manifest.webmanifest';
    document.head.append(l);
  }
  const ids = [...new Set([...(S.inv ? [S.inv.id] : []), ...S.orden])];
  history.replaceState(null, '', ids.length && !instalada() ? enlace(...ids) : location.pathname);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) sincronizaTodo();
});
addEventListener('online', sincronizaTodo);
addEventListener('hashchange', () => {
  const id = idDe(location.hash);
  if (id) abreEnlace(id);
});
setInterval(() => {
  if (document.hidden) return;
  sincronizaTodo();
  pintaSiSePuede();
}, 60000);

if ('serviceWorker' in navigator) {
  const habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch((e) => console.error(e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (habia) aviso('Hay una versión nueva de la app.', [['Actualizar', () => location.reload()]]);
  });
}
arranca().catch((e) => {
  console.error(e);
  document.getElementById('raiz').innerHTML =
    '<div class="scroll cen"><h1>La app no ha podido arrancar</h1><p>Cierra otras pestañas con la agenda abierta y vuelve a intentarlo. Si navegas en modo privado, prueba en una ventana normal.</p></div>';
});
