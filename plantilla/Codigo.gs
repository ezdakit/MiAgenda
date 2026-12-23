/**
 * MiAgenda: programa del centro.
 *
 * Vive dentro de la hoja del centro, en el Drive de su supervisor. La app le
 * envía peticiones POST con un JSON {op, ...} y recibe {ok, ...}. No hay que
 * tocar nada aquí: los pasos para activarlo están en docs/puesta-en-marcha.md.
 */
const MAX_CAMBIOS = 400;
const ESTADOS = { ok: 'Prevista', no: 'No vino', can: 'Cancelada' };
const REPETICIONES = { sem: 'Cada semana', quin: 'Cada dos semanas', mes: 'Cada mes' };

/** Error que se enseña tal cual en la app. */
function fallo_(codigo, mensaje) {
  const e = new Error(mensaje);
  e.codigo = codigo;
  throw e;
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('MiAgenda')
    .addItem('Preparar la hoja', 'prepararHoja')
    .addItem('Volver a conectar con la app', 'permitirReconexion')
    .addToUi();
}

/** Tras una implementación nueva (otra dirección), deja que el supervisor la conecte. */
function permitirReconexion() {
  PropertiesService.getScriptProperties().deleteProperty('implantacion');
}

function doGet() {
  return HtmlService.createHtmlOutput(
    '<body style="font:18px sans-serif;max-width:32em;margin:3em auto;padding:0 1em">' +
      '<h1>El programa de tu centro está activo</h1>' +
      '<p>Copia la dirección de esta página y pégala en MiAgenda para terminar.</p></body>',
  ).setTitle('MiAgenda');
}

function doPost(e) {
  let r;
  try {
    r = atender_(JSON.parse(e.postData.contents));
    r.ok = true;
  } catch (err) {
    if (!err.codigo) console.error(err);
    r = {
      ok: false,
      error: err.codigo || 'interno',
      mensaje: err.codigo ? err.message : 'Algo ha fallado en el programa del centro.',
    };
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function atender_(p) {
  const props = PropertiesService.getScriptProperties().getProperties();
  switch (p.op) {
    case 'info':
      return info_(props);
    case 'crear':
      return bloqueado_(() => crear_(p));
    case 'entrar':
      return bloqueado_(() => entrar_(p));
    case 'salir':
      cerrarSesion_(p.sesion);
      return {};
    case 'sync': {
      const u = usuarioDeSesion_(p.sesion, props);
      if (!p.cambios || !p.cambios.length) return novedades_(u, p.desde, props);
      return bloqueado_(() => {
        const r = cambiarCitas_(u, p.cambios);
        return Object.assign(r, novedades_(u, p.desde));
      });
    }
    case 'gestion':
      return bloqueado_(() => {
        const u = usuarioDeSesion_(p.sesion, props);
        if (u.rol !== 'supervisor') fallo_('permiso', 'Eso solo puede hacerlo el supervisor del centro.');
        const hacer = Object.prototype.hasOwnProperty.call(GESTION, p.accion) && GESTION[p.accion];
        if (!hacer) fallo_('datos', 'Acción desconocida. Actualiza la app.');
        const extra = hacer(p.datos || {}, u) || {};
        marcarConfig_();
        return Object.assign({ hecho: extra }, novedades_(u, p.desde));
      });
  }
  return fallo_('datos', 'Petición desconocida. Actualiza la app.');
}

/** Una escritura cada vez. */
function bloqueado_(f) {
  const cerrojo = LockService.getScriptLock();
  if (!cerrojo.tryLock(20000)) fallo_('ocupado', 'El centro está guardando otros cambios. Se reintentará.');
  try {
    const r = f();
    SpreadsheetApp.flush();
    return r;
  } finally {
    cerrojo.releaseLock();
  }
}

// ---------- revisiones: un contador que sube con cada cambio ----------
function subirRev_(clave) {
  const props = PropertiesService.getScriptProperties();
  const n = Number(props.getProperty('rev') || 0) + 1;
  props.setProperty('rev', String(n));
  if (clave) props.setProperty(clave, String(n));
  return n;
}

function marcarConfig_() {
  subirRev_('revConfig');
}

// ---------- alta del centro y entrada ----------
function info_(props) {
  if (!props.implantacion) return { configurado: false, version: VERSION };
  const c = leerCentro_();
  return { configurado: true, version: VERSION, nombre: c.nombre, color: c.color };
}

function crear_(p) {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('implantacion')) fallo_('configurado', 'Este centro ya está creado. Entra con tu cuenta.');
  const quien = comprobarToken_(p.token, p.sal, p.implantacion);
  const dueno = Session.getEffectiveUser().getEmail().toLowerCase();
  if (quien.correo !== dueno) fallo_('dueno', 'Entra con la misma cuenta de Google donde está la hoja del centro.');
  prepararHoja();
  const usuarios = leer_('Usuarios');
  if (!usuarios.length) {
    const c = p.centro || {};
    guardarCentro_(
      validarCentro_({
        nombre: c.nombre,
        color: c.color,
        duracion: 45,
        copias: false,
        horario: {},
        cierres: [],
      }),
    );
    escribir_('Usuarios', [
      {
        nombre: quien.nombre,
        correo: quien.correo,
        rol: 'supervisor',
        disciplina: recorta_(c.disciplina, 60),
        estado: 'activo',
        sub: quien.sub,
      },
    ]);
    apuntar_(quien.nombre, ['Crea el centro']);
  } else if (!usuarios.some((u) => u.correo === quien.correo && u.rol === 'supervisor')) {
    fallo_('dueno', 'Esta hoja ya tiene otro supervisor.');
  }
  props.setProperty('implantacion', String(p.implantacion));
  marcarConfig_();
  return { sesion: nuevaSesion_(quien.correo), correo: quien.correo, nombre: quien.nombre };
}

function entrar_(p) {
  const implantacion = PropertiesService.getScriptProperties().getProperty('implantacion');
  if (!implantacion) fallo_('sincentro', 'Este centro todavía no está creado.');
  // La implantación es la guardada, no la que diga el móvil: ver comprobarToken_.
  const quien = comprobarToken_(p.token, p.sal, implantacion);
  const u = leer_('Usuarios').find((x) => x.correo === quien.correo);
  if (!u || u.estado === 'baja') {
    fallo_('noalta', quien.correo + ' no está en el equipo de este centro. Pide a su supervisor que te dé de alta.');
  }
  if (u.sub && u.sub !== quien.sub) fallo_('noalta', 'Esa cuenta no es la misma con la que se dio de alta.');
  if (u.estado !== 'activo' || !u.sub) {
    u.estado = 'activo';
    u.sub = quien.sub;
    escribir_('Usuarios', [u]);
    marcarConfig_();
  }
  return { sesion: nuevaSesion_(u.correo), correo: u.correo, nombre: u.nombre };
}

// ---------- lectura ----------
/** Lo que ha cambiado desde la revisión que ya tiene el móvil, y solo lo que ese usuario puede ver. */
function novedades_(u, desde, propsLeidas) {
  const props = propsLeidas || PropertiesService.getScriptProperties().getProperties();
  const rev = Number(props.rev || 0);
  let d = Number(desde) || 0;
  if (d > rev) d = 0; // la hoja se ha restaurado de una copia: empezar de nuevo
  const r = { rev: rev, completo: d === 0, version: VERSION };
  if (d === rev && d > 0) return r;
  const sup = u.rol === 'supervisor';
  const citas = leer_('Citas');
  const veo = (c) => sup || c.correo === u.correo;
  r.citas = [];
  r.fuera = [];
  for (const c of citas) {
    if (c.rev <= d) continue;
    if (veo(c) && !c.borrada) r.citas.push(paraApp_(c));
    else if (d) r.fuera.push(c.id);
  }
  if (Number(props.revConfig || 0) > d) r.config = config_(u, sup, citas);
  return r;
}

function config_(u, sup, citas) {
  const usuarios = leer_('Usuarios');
  const asignados = {};
  for (const a of leer_('Asignaciones')) (asignados[a.idPaciente] = asignados[a.idPaciente] || []).push(a.correo);
  const mios = {};
  if (!sup) for (const c of citas) if (c.correo === u.correo && !c.borrada) mios[c.idPaciente] = true;
  const jefe = usuarios.find((x) => x.rol === 'supervisor') || {};
  return {
    centro: leerCentro_(),
    supervisor: { correo: jefe.correo || '', nombre: jefe.nombre || '' },
    usuarios: usuarios
      .filter((x) => sup || x.correo === u.correo)
      .map((x) => ({ correo: x.correo, nombre: x.nombre, disciplina: x.disciplina, estado: x.estado })),
    pacientes: leer_('Pacientes')
      .map((x) => {
        const pros = asignados[x.id] || [];
        return {
          id: x.id,
          nombre: x.nombre,
          telefono: x.telefono,
          baja: x.estado === 'baja',
          pros: sup ? pros : pros.filter((e) => e === u.correo),
        };
      })
      .filter((x) => sup || x.pros.length || mios[x.id]),
  };
}

function paraApp_(c) {
  const st = Object.keys(ESTADOS).find((k) => ESTADOS[k] === c.estado) || 'ok';
  return {
    id: c.id,
    f: c.fecha,
    ini: aMin_(c.hora) || 0,
    dur: c.min,
    pac: c.idPaciente,
    pro: c.correo,
    st: st,
    nota: c.nota,
    av: c.aviso,
    ser: c.serie || null,
    rev: c.rev,
    por: c.por,
  };
}

// ---------- citas ----------
/**
 * Aplica los cambios de un móvil. Cada uno trae `base`, la revisión de la cita
 * que estaba viendo quien la cambió. Si ya no es esa, alguien la ha tocado
 * mientras tanto: no se pisa y vuelve como conflicto para que elija la persona.
 */
function cambiarCitas_(u, cambios) {
  if (!Array.isArray(cambios) || cambios.length > MAX_CAMBIOS) fallo_('datos', 'Demasiados cambios a la vez.');
  const sup = u.rol === 'supervisor';
  const porId = {};
  leer_('Citas').forEach((c) => (porId[c.id] = c));
  const pacientes = {};
  leer_('Pacientes').forEach((p) => (pacientes[p.id] = p));
  const usuarios = {};
  leer_('Usuarios').forEach((x) => (usuarios[x.correo] = x));
  const asignado = {};
  leer_('Asignaciones').forEach((a) => (asignado[a.idPaciente + '|' + a.correo] = true));
  const series = {};
  leer_('Series').forEach((s) => (series[s.id] = true));
  const centro = leerCentro_();
  const r = { hechos: [], conflictos: [], rechazados: [] };
  const tocadas = {};
  const registro = [];
  const nuevasSeries = [];
  const nuevasAsign = [];
  let rev = 0;

  for (const cambio of cambios) {
    const id = String((cambio && cambio.id) || '');
    const vieja = porId[id];
    // Las citas ajenas no existen para un profesional.
    const rechaza = (motivo) => r.rechazados.push({ id: id, motivo: motivo });
    if (!/^[\w-]{6,40}$/.test(id)) {
      rechaza('Cita no válida.');
      continue;
    }
    if (vieja && !sup && vieja.correo !== u.correo) {
      rechaza('Esa cita ya no es tuya.');
      continue;
    }
    const actual = vieja && !vieja.borrada ? paraApp_(vieja) : null;
    let v = null;
    if (cambio.val) {
      const x = validarCita_(cambio.val, {
        sup: sup,
        u: u,
        pacientes: pacientes,
        usuarios: usuarios,
        asignado: asignado,
        centro: centro,
        actual: actual,
      });
      if (x.motivo) {
        rechaza(x.motivo);
        continue;
      }
      v = x.cita;
    }
    // Reintento de algo que ya se guardó (se perdió la respuesta): darlo por hecho.
    if (iguales_(v, actual)) {
      r.hechos.push(id);
      continue;
    }
    if ((actual ? actual.rev : 0) !== (Number(cambio.base) || 0)) {
      r.conflictos.push({ id: id, actual: actual });
      continue;
    }
    rev = rev || subirRev_();
    const pac = pacientes[(v || actual).pac] || {};
    const pro = usuarios[(v || actual).pro] || {};
    const fila = vieja || { id: id };
    if (v) {
      Object.assign(fila, {
        fecha: v.f,
        hora: aHora_(v.ini),
        min: v.dur,
        paciente: pac.nombre,
        profesional: pro.nombre,
        estado: ESTADOS[v.st],
        nota: v.nota,
        aviso: v.av,
        serie: v.ser || '',
        idPaciente: v.pac,
        correo: v.pro,
        borrada: '',
      });
      const clave = v.pac + '|' + v.pro;
      const mismo = actual && actual.pac === v.pac && actual.pro === v.pro;
      if (!mismo && !asignado[clave]) {
        asignado[clave] = true;
        nuevasAsign.push({ paciente: pac.nombre, profesional: pro.nombre, idPaciente: v.pac, correo: v.pro });
      }
      const rep = cambio.rep;
      if (v.ser && !series[v.ser] && rep && REPETICIONES[rep.cada] && esFecha_(rep.hasta)) {
        series[v.ser] = true;
        nuevasSeries.push({ id: v.ser, cada: REPETICIONES[rep.cada], hasta: rep.hasta });
      }
    } else {
      fila.borrada = 'Sí';
    }
    fila.rev = rev;
    fila.por = u.nombre;
    porId[id] = tocadas[id] = fila;
    const cuando = (x) => x.f + ' ' + aHora_(x.ini);
    registro.push(
      (!v ? 'Elimina' : actual ? 'Cambia' : 'Crea') +
        ' la cita de ' +
        (pac.nombre || '—') +
        ', ' +
        (v && actual && cuando(v) !== cuando(actual) ? cuando(actual) + ' → ' + cuando(v) : cuando(v || actual)),
    );
    r.hechos.push(id);
  }
  escribir_(
    'Citas',
    Object.keys(tocadas).map((k) => tocadas[k]),
  );
  escribir_('Series', nuevasSeries);
  if (nuevasAsign.length) {
    escribir_('Asignaciones', nuevasAsign);
    marcarConfig_();
  }
  if (registro.length) apuntar_(u.nombre, registro);
  return r;
}

function iguales_(a, b) {
  if (!a || !b) return !a && !b;
  return (
    ['f', 'ini', 'dur', 'pac', 'pro', 'st', 'nota', 'av'].every((k) => a[k] === b[k]) &&
    (a.ser || null) === (b.ser || null)
  );
}

function validarCita_(x, k) {
  const c = {
    f: String(x.f),
    ini: Number(x.ini),
    dur: Number(x.dur),
    pac: String(x.pac),
    pro: String(x.pro).toLowerCase(),
    st: ESTADOS[x.st] ? x.st : 'ok',
    nota: recorta_(x.nota, 500),
    av: Number.isInteger(x.av) ? x.av : -1,
    ser: /^[\w-]{4,40}$/.test(x.ser || '') ? x.ser : null,
  };
  const a = k.actual;
  if (
    !esFecha_(c.f) ||
    !Number.isInteger(c.ini) ||
    !Number.isInteger(c.dur) ||
    c.ini < 0 ||
    c.dur < 5 ||
    c.ini + c.dur > 1440
  ) {
    return { motivo: 'La fecha o la hora no son válidas.' };
  }
  if (!k.sup && c.pro !== k.u.correo) return { motivo: 'Solo puedes poner citas en tu agenda.' };
  const pro = k.usuarios[c.pro];
  const pac = k.pacientes[c.pac];
  if (!pro || !pac) return { motivo: 'Ese paciente o profesional no es de este centro.' };
  const mismo = a && a.pac === c.pac && a.pro === c.pro;
  if (!mismo) {
    if (pro.estado === 'baja' || !pro.disciplina) return { motivo: 'Ese profesional no atiende en este centro.' };
    if (pac.estado === 'baja') return { motivo: 'Ese paciente está de baja.' };
    if (!k.sup && !k.asignado[c.pac + '|' + c.pro]) return { motivo: 'Ese paciente no está asignado a ti.' };
  }
  const movida = !a || a.f !== c.f || a.ini !== c.ini || a.dur !== c.dur;
  if (movida && c.st !== 'can' && !cabe_(k.centro, c)) return { motivo: 'El centro está cerrado a esa hora.' };
  return { cita: c };
}

function diaSemana_(f) {
  return ((new Date(f + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1;
}

function cabe_(centro, c) {
  if (centro.cierres.indexOf(c.f) >= 0) return false;
  return (centro.horario[diaSemana_(c.f)] || []).some((r) => c.ini >= r[0] && c.ini + c.dur <= r[1]);
}

// ---------- gestión del centro (solo supervisor) ----------
const GESTION = {
  centro(d, u) {
    guardarCentro_(validarCentro_(Object.assign(leerCentro_(), d)));
    apuntar_(u.nombre, ['Cambia los datos u horario del centro']);
  },

  usuario(d, u) {
    const correo = recorta_(d.correo, 120).toLowerCase();
    const nombre = recorta_(d.nombre, 80);
    const disciplina = recorta_(d.disciplina, 60);
    if (!nombre || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))
      fallo_('datos', 'Hace falta el nombre y un correo completo.');
    const antes = leer_('Usuarios').find((x) => x.correo === correo);
    if (!disciplina && !(antes && antes.rol === 'supervisor')) fallo_('datos', 'Falta la disciplina.');
    if (antes && antes.estado !== 'baja' && d.nuevo) fallo_('datos', 'Ese correo ya está en el equipo.');
    const o = antes || { correo: correo, rol: 'profesional', estado: 'baja' };
    const alta = o.estado === 'baja';
    if (alta) {
      cerrarSesionesDe_(correo);
      Object.assign(o, { estado: 'invitado', sub: '' });
    }
    const renombra = antes && antes.nombre !== nombre;
    Object.assign(o, { nombre: nombre, disciplina: disciplina });
    escribir_('Usuarios', [o]);
    if (renombra) renombrar_('correo', correo, 'profesional', nombre);
    apuntar_(u.nombre, [(alta ? 'Da de alta a ' : 'Cambia los datos de ') + nombre + ' (' + correo + ')']);
  },

  usuarioBaja(d, u) {
    const o = leer_('Usuarios').find((x) => x.correo === String(d.correo));
    if (!o || o.rol === 'supervisor') fallo_('datos', 'No se puede dar de baja a esa persona.');
    o.estado = 'baja';
    // Sus sesiones se quedan: al usarlas, la app recibe "acceso" y borra los datos del móvil.
    escribir_('Usuarios', [o]);
    apuntar_(u.nombre, ['Da de baja a ' + o.nombre]);
  },

  paciente(d, u) {
    const nombre = recorta_(d.nombre, 80);
    if (!nombre) fallo_('datos', 'Falta el nombre del paciente.');
    const usuarios = {};
    leer_('Usuarios').forEach((x) => (usuarios[x.correo] = x));
    const pros = (Array.isArray(d.pros) ? d.pros : []).filter(
      (e, i, l) => usuarios[e] && usuarios[e].disciplina && l.indexOf(e) === i,
    );
    const todos = leer_('Pacientes');
    const antes = todos.find((x) => x.id === d.id);
    if (d.id && !antes && !/^[\w-]{6,40}$/.test(d.id)) fallo_('datos', 'Paciente no válido.');
    const o = antes || { id: d.id || Utilities.getUuid() };
    const renombra = antes && antes.nombre !== nombre;
    const cambiaBaja = antes && (antes.estado === 'baja') !== !!d.baja;
    Object.assign(o, { nombre: nombre, telefono: recorta_(d.telefono, 30), estado: d.baja ? 'baja' : 'activo' });
    escribir_('Pacientes', [o]);
    if (renombra) renombrar_('idPaciente', o.id, 'paciente', nombre);
    const tiene = leer_('Asignaciones').filter((a) => a.idPaciente === o.id);
    escribir_(
      'Asignaciones',
      pros
        .filter((e) => !tiene.some((a) => a.correo === e))
        .map((e) => ({
          paciente: nombre,
          profesional: usuarios[e].nombre,
          idPaciente: o.id,
          correo: e,
        })),
    );
    borrarFilas_(
      'Asignaciones',
      tiene.filter((a) => pros.indexOf(a.correo) < 0).map((a) => a.fila),
    );
    const que = !antes
      ? 'Da de alta al paciente '
      : cambiaBaja
        ? d.baja
          ? 'Da de baja al paciente '
          : 'Reactiva al paciente '
        : 'Cambia los datos de ';
    apuntar_(u.nombre, [que + nombre]);
    return { id: o.id };
  },
};

/** Los nombres se repiten en otras pestañas para que la hoja se pueda leer; aquí se ponen al día. */
function renombrar_(columna, id, campo, nombre) {
  for (const t of ['Citas', 'Asignaciones']) {
    const filas = leer_(t).filter((x) => x[columna] === id);
    filas.forEach((x) => (x[campo] = nombre));
    escribir_(t, filas);
  }
}

function validarCentro_(c) {
  const nombre = recorta_(c.nombre, 60);
  if (!nombre) fallo_('datos', 'Falta el nombre del centro.');
  const horario = {};
  for (let i = 1; i <= 7; i++) {
    const tramos = ((c.horario || {})[i] || []).map((r) => [Number(r[0]), Number(r[1])]).sort((a, b) => a[0] - b[0]);
    tramos.forEach((r, j) => {
      const bien = Number.isInteger(r[0]) && Number.isInteger(r[1]) && r[0] >= 0 && r[0] < r[1] && r[1] <= 1439;
      if (!bien || (j && r[0] < tramos[j - 1][1]))
        fallo_('datos', 'Revisa el horario: el cierre va después de la apertura y los tramos no se pisan.');
    });
    horario[i] = tramos;
  }
  const dur = Number(c.duracion);
  return {
    nombre: nombre,
    color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#0f766e',
    duracion: dur >= 5 && dur <= 480 ? Math.round(dur) : 45,
    copias: !!c.copias,
    horario: horario,
    cierres: (Array.isArray(c.cierres) ? c.cierres : []).filter((f, i, l) => esFecha_(f) && l.indexOf(f) === i),
  };
}

function recorta_(v, max) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function esFecha_(f) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f || '')) return false;
  const d = new Date(f + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === f;
}
