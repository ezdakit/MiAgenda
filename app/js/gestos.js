// Gestos: arrastrar, estirar y crear citas con el dedo o el ratón.
// G es el arrastre en curso; P0, una pulsación que todavía no lo es.
import { A } from './acciones.js';
import { GR, cenAct } from './agenda.js';
import { abreCita, creaCita, laSerie, nueva } from './cita.js';
import { C, U, aviso, cabe, chN, choques, cita, citas, col, commit, pac, proN, quien, ui, usual } from './estado.js';
import { pinta, pintaToast } from './main.js';
import { addD, corto, h, hm, nom, pl } from './util.js';
export let G = null,
  P0 = null,
  ult = 0,
  raf = 0;
const vib = (n) => {
  try {
    navigator.vibrate?.(n);
  } catch (e) {
    // sin vibración
  }
};
const pt = (e) => (e.touches ? e.touches[0] || e.changedTouches[0] : e);
function toca(e) {
  if (e.type === 'mousedown' && (e.button || Date.now() - ult < 700)) return;
  if (e.touches && e.touches.length > 1) {
    suelta();
    return;
  }
  const t = e.target,
    p = pt(e),
    ph = t.closest('#raiz');
  if (!ph || t.closest('.ov')) return;
  const ci = t.closest('[data-id]'),
    pa = t.closest('[data-pac]'),
    co = t.closest('.col'),
    gr = t.closest('[data-gr]');
  P0 = {
    x: p.clientX,
    y: p.clientY,
    t: e.touches ? 1 : 0,
    el: ci || pa || co,
    ci,
    pa,
    co,
    gr,
    sw: !!t.closest('#grid') && !t.closest('.x'),
  };
  if (!P0.el || U.arm) return;
  if (gr) {
    alza();
    return;
  }
  if (P0.t) P0.tm = setTimeout(alza, ci || pa ? 230 : 330);
}
function alza() {
  if (!P0 || G) return;
  clearTimeout(P0.tm);
  const { ci, pa, co, gr, x, y } = P0;
  vib(12);
  if (ci) {
    const c = cita(ci.dataset.id);
    if (!c) return;
    const r = ci.getBoundingClientRect();
    G = {
      k: gr ? 'size' : 'move',
      id: c.id,
      cid: c.c,
      pac: c.pac,
      pro: c.pro,
      ini: c.ini,
      dur: c.dur,
      f: c.f,
      dy: gr ? 0 : Math.min(y - r.top, c.dur * GR.pm),
      w: Math.min(r.width, 220),
      c,
    };
  } else if (pa) {
    const p = pac(pa.dataset.pac);
    G = { k: 'pac', cid: p.c, pac: p.id, dur: usual(p.id), dy: 22, w: 150, pro: p.pros[0] };
  } else {
    const t = hora(co, y, 30);
    G = { k: 'new', cid: null, ini: t, dur: 30, f: co.dataset.f, pro: co.dataset.em, dy: 0, a: t };
  }
  G.x = x;
  G.y = y;
  G.el = P0.el;
  const g = document.createElement('div');
  g.id = 'gho';
  g.style.setProperty('--c', G.cid ? col(C(G.cid)) : 'var(--pri)');
  document.body.append(g);
  G.g = g;
  pintaToast();
  if (G.cid && G.k !== 'size') pinta();
  else marca();
  sigue();
  raf = requestAnimationFrame(bucle);
}
export const hora = (co, y, s = 15) => {
  const r = co.getBoundingClientRect();
  return Math.round(((y - r.top) / GR.pm + GR.t0 - (s > 15 ? s / 2 : 0)) / s) * s;
};
export function marca() {
  document.querySelector(`#raiz [data-id="${G.id}"]`)?.classList.add('lift');
}
const bajo = (x, y, q) => document.elementsFromPoint(x, y).find((e) => e.matches?.(q));
const enCol = (x, y) => {
  const g = document.getElementById('grid')?.getBoundingClientRect();
  return g && y > g.top && y < g.bottom ? bajo(x, y, '.col') : null;
};
function sigue() {
  const s = G.g.style,
    { x, y } = G;
  let co,
    dia = null;
  document.querySelectorAll('.over').forEach((e) => e.classList.remove('over'));
  if (G.k === 'size' || G.k === 'new') {
    co =
      document.querySelector(
        `.col[data-f="${G.f}"][data-em="${CSS.escape(quien() === '*' && ui().view === 'dia' ? G.pro : quien())}"]`,
      ) || G.el;
    if (!co.isConnected) return;
    const t = hora(co, y);
    G.k === 'size'
      ? (G.dur = Math.max(15, t - G.ini))
      : ((G.ini = Math.min(G.a, t)), (G.dur = Math.max(30, Math.abs(t - G.a))));
    G.t = { f: G.f, ini: G.ini, em: G.pro };
  } else {
    co = enCol(x, y);
    const q = bajo(x, y, '[data-dia]');
    if (co) {
      G.t = {
        f: co.dataset.f,
        ini: Math.max(GR.t0, Math.min(GR.t1 - G.dur, hora(co, y - G.dy))),
        em: co.dataset.em === '*' ? G.pro : co.dataset.em,
      };
    } else if (q) {
      dia = q.dataset.dia;
      q.classList.add('over');
      G.t = G.ini != null ? { f: dia, ini: G.ini, em: G.pro } : null;
      if (ui().view !== 'semana') {
        if (G.dw !== dia) {
          G.dw = dia;
          G.dt = Date.now();
        }
      }
    } else G.t = null;
  }
  if (!dia) G.dw = null;
  const nm = G.pac ? pac(G.pac).n : 'Nueva cita';
  G.bad = false;
  G.ov = [];
  if (G.t) {
    const c = G.cid && C(G.cid);
    G.bad = c ? !cabe(c, G.t.f, G.t.ini, G.dur) : !cenAct().some((k) => cabe(k, G.t.f, G.t.ini, G.dur));
    if (c && !c.pros.some((p) => p.em === G.t.em && p.st !== 'baja')) G.bad = true;
    if (G.t.em && G.t.em !== '*') G.ov = choques(G.t.em, G.t.f, G.t.ini, G.dur, G.id);
  }
  if (co) {
    const r = co.getBoundingClientRect();
    s.left = r.left + 2 + 'px';
    s.width = r.width - 4 + 'px';
    s.top = r.top + (G.t.ini - GR.t0) * GR.pm + 'px';
    s.height = G.dur * GR.pm - 2 + 'px';
  } else {
    s.left = x - G.w / 2 + 'px';
    s.width = G.w + 'px';
    s.top = y - 24 + 'px';
    s.height = '48px';
  }
  G.g.className = (G.bad && G.t ? 'bad ' : '') + (G.ov.length ? 'sol' : '');
  const et = !G.t
    ? 'Suelta sobre una hora'
    : G.bad
      ? 'Cerrado a esa hora'
      : (dia ? corto(dia) + ' · ' : '') +
        hm(G.t.ini) +
        '–' +
        hm(G.t.ini + G.dur) +
        (G.ov.length ? ' · solape' : G.k === 'size' || G.k === 'new' ? ' · ' + G.dur + ' min' : '');
  G.g.innerHTML = `<b>${h(nm)}</b><em class="tn">${et}</em>`;
  const e = G.g.lastChild,
    er = e.getBoundingClientRect(),
    pr0 = document.getElementById('raiz').getBoundingClientRect(),
    dx = er.left < pr0.left + 4 ? pr0.left + 4 - er.left : er.right > pr0.right - 4 ? pr0.right - 4 - er.right : 0;
  if (dx) e.style.marginLeft = dx + 'px';
}
function bucle() {
  if (!G) return;
  const g = document.getElementById('grid'),
    r = g?.getBoundingClientRect();
  if (r) {
    const { x, y } = G;
    let m = 0;
    if (x > r.left && x < r.right && y > r.top - 10 && !(G.k === 'pac' && !G.den)) {
      if (y > r.top && y < r.top + (ui().view === 'dia' && quien() !== '*' ? 34 : 76)) m = -7;
      else if (y > r.bottom - 44 && y < r.bottom + 30) m = 7;
    }
    if (y < r.bottom - 60) G.den = true;
    if (m) {
      g.scrollTop += m;
      sigue();
    }
    if (g.classList.contains('x') && y > r.top && y < r.bottom) {
      const k = x > r.right - 28 ? 7 : x < r.left + 44 ? -7 : 0;
      if (k) {
        g.scrollLeft += k;
        sigue();
      }
    }
    if (G.k === 'move' || G.k === 'pac') {
      const dentro = y > r.top && y < r.bottom,
        lado =
          dentro && !g.classList.contains('x') && ui().view !== 'mes'
            ? x < r.left + 16
              ? -1
              : x > r.right - 14
                ? 1
                : 0
            : 0;
      if (!lado) G.lt = 0;
      else if (!G.lt) G.lt = Date.now();
      else if (Date.now() - G.lt > 650) {
        G.lt = Date.now();
        vib(8);
        ui().date = addD(ui().date, lado * (ui().view === 'semana' ? 7 : 1));
        pinta();
        sigue();
      }
      if (G.dw && ui().view === 'dia' && G.dw !== ui().date && Date.now() - G.dt > 450) {
        ui().date = G.dw;
        vib(8);
        pinta();
        sigue();
      }
    }
  }
  raf = requestAnimationFrame(bucle);
}
function mueve(e) {
  if (!P0) return;
  const p = pt(e),
    dx = p.clientX - P0.x,
    dy = p.clientY - P0.y;
  if (G) {
    if (e.cancelable) e.preventDefault();
    G.x = p.clientX;
    G.y = p.clientY;
    G.mv = G.mv || Math.hypot(dx, dy) > 6;
    sigue();
    return;
  }
  if (!P0.el || U.arm) return;
  const d = Math.hypot(dx, dy);
  if (P0.t) {
    if (P0.pa && d > 9 && Math.abs(dy) > Math.abs(dx)) {
      alza();
      G && mueve(e);
    } else if (d > 9) clearTimeout(P0.tm);
  } else if (d > 5) {
    alza();
    G && mueve(e);
  }
}
function suelta(e) {
  const p = P0;
  clearTimeout(p?.tm);
  P0 = null;
  if (e?.type === 'touchend') ult = Date.now();
  if (!G) {
    if (p?.t && p.sw && e?.type === 'touchend' && ui().tab === 'agenda' && !U.sheet) {
      const q = pt(e),
        dx = q.clientX - p.x,
        dy = q.clientY - p.y;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 45) A.mueve(dx < 0 ? 1 : -1);
    }
    return;
  }
  cancelAnimationFrame(raf);
  const g = G;
  G = null;
  g.g.remove();
  document.getElementById('hold').textContent = '';
  U.noc = Date.now();
  if (e?.cancelable) e.preventDefault();
  if (e?.type === 'touchcancel') {
    pinta();
    return;
  }
  pintaToast();
  if (!g.mv && g.k === 'move') {
    pinta();
    abreCita(g.id);
    return;
  }
  if (!g.t) {
    pinta();
    return;
  }
  if (g.bad) {
    pinta();
    aviso(
      'El centro está cerrado a esa hora. ' +
        (g.k === 'pac' || g.k === 'new' ? 'No se ha creado la cita.' : 'La cita se queda como estaba.'),
    );
    return;
  }
  vib(15);
  const t = g.t,
    sol = g.ov.length ? ` Se solapa con ${chN(g.ov[0])}.` : '';
  if (g.k === 'new') {
    nueva({ f: t.f, ini: t.ini, dur: g.mv && g.dur > 30 ? g.dur : 0, pro: t.em === '*' ? '' : t.em });
    return;
  }
  if (g.k === 'pac') {
    creaCita(g.cid, { pro: t.em && t.em !== '*' ? t.em : g.pro, pac: g.pac, f: t.f, ini: t.ini, dur: g.dur });
    return;
  }
  const n = { ...g.c, f: t.f, ini: t.ini, dur: g.dur, pro: t.em };
  if (n.f === g.c.f && n.ini === g.c.ini && n.dur === g.c.dur && n.pro === g.c.pro) {
    pinta();
    return;
  }
  const mas =
    g.c.ser && citas().some((x) => x.ser === g.c.ser && x.f > g.c.f)
      ? [
          [
            'Toda la serie',
            () => {
              const l = laSerie(g.c, n).filter((x) => x.id !== g.id);
              commit([{ c: g.cid, id: g.id, val: n }, ...l], `Cambiadas esta y ${pl(l.length, 'siguiente')}`);
            },
          ],
        ]
      : [];
  commit(
    [{ c: g.cid, id: g.id, val: n }],
    (g.k === 'size'
      ? `Ahora dura ${g.dur} min.`
      : `${nom(pac(g.pac).n)} pasa a ${corto(t.f)}, ${hm(t.ini)}${n.pro !== g.c.pro ? ' con ' + nom(proN(n.pro)) : ''}.`) +
      sol,
    mas,
  );
}
document.addEventListener('touchstart', toca, { passive: true });
document.addEventListener('mousedown', toca);
document.addEventListener('touchmove', mueve, { passive: false });
document.addEventListener('mousemove', mueve);
document.addEventListener('touchend', suelta, { passive: false });
document.addEventListener('touchcancel', suelta);
document.addEventListener('mouseup', suelta);
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest('#raiz') && !e.target.closest('input')) e.preventDefault();
});
