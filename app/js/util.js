// Fechas, textos y piezas de interfaz sin estado.
export const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export const p2 = (n) => String(n).padStart(2, '0');
export const pd = (s) => {
  const a = s.split('-');
  return new Date(+a[0], a[1] - 1, +a[2], 12);
};
export const fd = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
export const addD = (s, n) => {
  const d = pd(s);
  d.setDate(d.getDate() + n);
  return fd(d);
};
export const addM = (s, n) => {
  const d = pd(s),
    k = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(k, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return fd(d);
};
export const dif = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
export const wd = (s) => ((pd(s).getDay() + 6) % 7) + 1,
  mon = (s) => addD(s, 1 - wd(s));
export const hoy = () => fd(new Date()),
  ahora = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };
export const hm = (m) => Math.floor(m / 60) + ':' + p2(m % 60),
  hh = (m) => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
export const t2 = (v) => {
  const a = (v || '').split(':');
  return a.length > 1 ? +a[0] * 60 + +a[1] : null;
};
export const DL = ['', 'L', 'M', 'X', 'J', 'V', 'S', 'D'],
  DN = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
  MN = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const corto = (s) => DN[wd(s)].slice(0, 3) + ' ' + pd(s).getDate() + ' ' + MN[pd(s).getMonth()].slice(0, 3);
export const largo = (s) => cap(DN[wd(s)]) + ' ' + pd(s).getDate() + ' de ' + MN[pd(s).getMonth()];
export const hrs = (m) => (Math.round(m / 6) / 10).toLocaleString('es-ES') + ' h';
export const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
export const ini = (n) =>
  n
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => (/^\d+$/.test(w) ? String(+w).slice(0, 2) : w[0]))
    .join('')
    .toUpperCase();
export const nom = (n) => n.split(' ')[0];
export const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b || a + 's');
export const uid = () => crypto.randomUUID().replaceAll('-', '').slice(0, 16);
export const COL = ['#2563eb', '#c2410c', '#7c3aed', '#0f766e', '#a16207', '#be185d'];
export const DISC = ['Logopedia', 'Psicología', 'Terapia ocupacional', 'Fisioterapia', 'Pedagogía', 'Neuropsicología'];
const IC = {
  cal: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  users:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  chart: 'M3 3v18h18M8 17v-5M13 17V8M18 17v-3',
  gear: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4M16 4v4M8 10v4M14 16v4',
  l: 'M15 18l-6-6 6-6',
  r: 'M9 18l6-6-6-6',
  d: 'M6 9l6 6 6-6',
  x: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  ok: 'M5 13l4 4L19 7',
  cloud: 'M18 18a4 4 0 0 0 0-8 6 6 0 0 0-11.6 1.5A3.5 3.5 0 0 0 7 18z',
  off: 'M3 3l18 18M18 18a4 4 0 0 0 1-7.8M7 18a3.5 3.5 0 0 1-.6-6.5M10 6.300a6 6 0 0 1 8 3.7',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  rep: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
};
export const ic = (k, s = '') =>
  `<svg class="i ${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;

// ---------- piezas ----------
export const b = (a, v, cls, t, x = '') => `<button data-a="${a}" data-v="${h(v)}" class="${cls}" ${x}>${t}</button>`;
export const pr = (x) => `aria-pressed="${!!x}"`;
export const sel = (id, ops, val, cls = 'chip', lab = '') =>
  `<select id="${id}" data-c="${id}" class="${cls}" aria-label="${h(lab)}">${ops.map(([v, l]) => `<option value="${h(v)}" ${String(v) === String(val) ? 'selected' : ''}>${h(l)}</option>`).join('')}</select>`;
export const seg = (a, ops, val) =>
  `<div class="seg">${ops.map(([v, l]) => b(a, v, '', l, pr(v === val))).join('')}</div>`;
export const av = (n, c, s = '') => `<span class="av ${s}" style="--c:${c || 'var(--pri)'}">${h(ini(n))}</span>`;
/** Interruptor. */
export const sw = (a, si, lab, v = '') =>
  `<button class="sw" role="switch" aria-checked="${!!si}" data-a="${a}" data-v="${h(v)}" aria-label="${h(lab)}"></button>`;
export const colores = (a, val) =>
  COL.map((c, i) =>
    b(a, c, 'colr', val === c ? ic('ok') : '', `style="background:${c}" aria-label="Color ${i + 1}" ${pr(val === c)}`),
  ).join('');
/** Campo de disciplina: se elige de la lista o se escribe otra. */
export const disciplina = (id, val) =>
  `<input class="in" id="${id}" data-i="${id}" list="${id}l" maxlength="60" value="${h(val)}" autocomplete="off"><datalist id="${id}l">${DISC.map((d) => `<option value="${d}">`).join('')}</datalist>`;
