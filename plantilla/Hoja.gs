/**
 * Las pestañas y cómo se leen y escriben.
 *
 * Todo se guarda como texto (salvo minutos y revisiones) para que ni el idioma
 * de la hoja ni un cambio de hora alteren fechas u horas.
 */
const TABLAS = {
  Centro: [
    ['dato', 'Dato'],
    ['valor', 'Valor'],
  ],
  Usuarios: [
    ['nombre', 'Nombre'],
    ['correo', 'Correo de Google'],
    ['rol', 'Rol'],
    ['disciplina', 'Disciplina'],
    ['estado', 'Estado'],
    ['sub', 'Id de Google'],
  ],
  Pacientes: [
    ['nombre', 'Nombre'],
    ['telefono', 'Teléfono'],
    ['estado', 'Estado'],
    ['id', 'Id'],
  ],
  Asignaciones: [
    ['paciente', 'Paciente'],
    ['profesional', 'Profesional'],
    ['idPaciente', 'Id paciente'],
    ['correo', 'Correo profesional'],
  ],
  Citas: [
    ['fecha', 'Fecha'],
    ['hora', 'Hora'],
    ['min', 'Min.'],
    ['paciente', 'Paciente'],
    ['profesional', 'Profesional'],
    ['estado', 'Estado'],
    ['nota', 'Nota'],
    ['aviso', 'Aviso'],
    ['serie', 'Serie'],
    ['idPaciente', 'Id paciente'],
    ['correo', 'Correo profesional'],
    ['id', 'Id'],
    ['rev', 'Revisión'],
    ['por', 'Último cambio de'],
    ['borrada', 'Eliminada'],
  ],
  Series: [
    ['id', 'Serie'],
    ['cada', 'Se repite'],
    ['hasta', 'Hasta'],
  ],
  Cambios: [
    ['cuando', 'Cuándo'],
    ['quien', 'Quién'],
    ['que', 'Qué'],
  ],
};
const NUMEROS = { min: 1, rev: 1, aviso: 1 };

function libro_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

/** Crea lo que falte. Se puede ejecutar las veces que haga falta. */
function prepararHoja() {
  const libro = libro_();
  for (const nombre in TABLAS) {
    if (libro.getSheetByName(nombre)) continue;
    const cols = TABLAS[nombre];
    const h = libro.insertSheet(nombre, libro.getSheets().length);
    h.getRange(1, 1, h.getMaxRows(), cols.length).setNumberFormat('@');
    cols.forEach((c, i) => {
      if (NUMEROS[c[0]]) h.getRange(2, i + 1, h.getMaxRows() - 1, 1).setNumberFormat('0');
    });
    h.getRange(1, 1, 1, cols.length)
      .setValues([cols.map((c) => c[1])])
      .setFontWeight('bold')
      .setBackground('#d9f0eb');
    h.setFrozenRows(1);
    h.protect().setDescription('La app guarda aquí los datos. Mejor cambiarlos desde la app.').setWarningOnly(true);
  }
}

function pestana_(nombre) {
  const h = libro_().getSheetByName(nombre);
  if (!h) fallo_('hoja', 'En la hoja del centro falta la pestaña ' + nombre + '.');
  return h;
}

/** Google Sheets ejecuta lo que empieza por = o +. Con el apóstrofo queda como texto. */
function celda_(v) {
  return typeof v === 'string' && /^[=+\-@'\t\r\n]/.test(v) ? "'" + v : v;
}

function texto_(v) {
  if (v instanceof Date) {
    // Alguien ha tocado la celda a mano y Sheets la ha convertido en fecha u hora.
    const zona = libro_().getSpreadsheetTimeZone();
    return Utilities.formatDate(v, zona, v.getFullYear() < 1950 ? 'HH:mm' : 'yyyy-MM-dd');
  }
  // Según el formato de la celda, Sheets puede conservar el apóstrofo de celda_.
  return v === null || v === undefined ? '' : String(v).replace(/^'(?=[=+\-@'\t\r\n])/, '');
}

/** Lee una pestaña como objetos. `fila` es el número de fila en la hoja. */
function leer_(nombre) {
  const h = pestana_(nombre);
  const cols = TABLAS[nombre];
  const ultima = h.getLastRow();
  if (ultima < 2) return [];
  return h
    .getRange(2, 1, ultima - 1, cols.length)
    .getValues()
    .map((v, i) => {
      const o = { fila: i + 2 };
      cols.forEach((c, j) => (o[c[0]] = NUMEROS[c[0]] ? Number(v[j]) || 0 : texto_(v[j])));
      return o;
    });
}

function valores_(nombre, o) {
  return TABLAS[nombre].map((c) => (o[c[0]] === undefined ? '' : celda_(o[c[0]])));
}

/** Guarda objetos: los que traen `fila` se sustituyen y el resto se añade al final. */
function escribir_(nombre, lista) {
  if (!lista.length) return;
  const h = pestana_(nombre);
  const ancho = TABLAS[nombre].length;
  const viejas = lista.filter((o) => o.fila).sort((a, b) => a.fila - b.fila);
  for (let i = 0; i < viejas.length;) {
    let j = i + 1;
    while (j < viejas.length && viejas[j].fila === viejas[j - 1].fila + 1) j++;
    h.getRange(viejas[i].fila, 1, j - i, ancho).setValues(viejas.slice(i, j).map((o) => valores_(nombre, o)));
    i = j;
  }
  const nuevas = lista.filter((o) => !o.fila);
  if (!nuevas.length) return;
  const desde = h.getLastRow() + 1;
  const faltan = desde + nuevas.length - 1 - h.getMaxRows();
  if (faltan > 0) h.insertRowsAfter(h.getMaxRows(), faltan + 200);
  const rango = h.getRange(desde, 1, nuevas.length, ancho);
  rango.setNumberFormats(nuevas.map(() => TABLAS[nombre].map((c) => (NUMEROS[c[0]] ? '0' : '@'))));
  rango.setValues(nuevas.map((o) => valores_(nombre, o)));
  nuevas.forEach((o, i) => (o.fila = desde + i));
}

function borrarFilas_(nombre, filas) {
  const h = pestana_(nombre);
  // Una hoja no puede quedarse sin filas que no estén inmovilizadas.
  if (h.getMaxRows() - filas.length < 2) h.insertRowsAfter(h.getMaxRows(), 200);
  filas.sort((a, b) => b - a).forEach((f) => h.deleteRow(f));
}

function apuntar_(quien, lineas) {
  const cuando = Utilities.formatDate(new Date(), libro_().getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm');
  escribir_(
    'Cambios',
    lineas.map((que) => ({ cuando: cuando, quien: quien, que: que })),
  );
}

// ---------- la pestaña Centro: una línea por dato ----------
const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

function aMin_(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}

function aHora_(m) {
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}

function leerCentro_() {
  const d = {};
  leer_('Centro').forEach((x) => (d[x.dato] = x.valor));
  const horario = {};
  for (let i = 1; i <= 7; i++) {
    horario[i] = (d[DIAS[i]] || '')
      .split(',')
      .map((t) => t.split('-').map((x) => aMin_(x.trim())))
      .filter((r) => r.length === 2 && r[0] < r[1]);
  }
  return {
    nombre: d.Nombre || '',
    color: /^#[0-9a-f]{6}$/i.test(d.Color) ? d.Color : '#0f766e',
    duracion: Number(d['Duración habitual']) || 45,
    copias: d['Los profesionales pueden exportar'] === 'Sí',
    horario: horario,
    cierres: (d['Días cerrados'] || '')
      .split(',')
      .map((x) => x.trim())
      .filter(esFecha_),
  };
}

function guardarCentro_(c) {
  const filas = [
    ['Nombre', c.nombre],
    ['Color', c.color],
    ['Duración habitual', String(c.duracion)],
    ['Los profesionales pueden exportar', c.copias ? 'Sí' : 'No'],
  ];
  for (let i = 1; i <= 7; i++) {
    filas.push([DIAS[i], (c.horario[i] || []).map((r) => aHora_(r[0]) + '-' + aHora_(r[1])).join(', ')]);
  }
  filas.push(['Días cerrados', c.cierres.slice().sort().join(', ')]);
  const antes = {};
  leer_('Centro').forEach((x) => (antes[x.dato] = x.fila));
  escribir_(
    'Centro',
    filas.map((f) => ({ fila: antes[f[0]], dato: f[0], valor: f[1] })),
  );
}
