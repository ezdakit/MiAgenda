import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { nuevoCentro, token, nonceDe, CLIENTE } from './gas.js';

const DEP = 'AKfycbCENTRO_uno';
const LUCIA = 'lucia@gmail.com';
const MARTA = 'marta@gmail.com';
const JAVI = 'javi@gmail.com';
const LUNES = '2027-01-11';

const acceso = (correo, dep = DEP, cambios, clave) => ({
  token: token(correo, nonceDe(dep, 'sal'), cambios, clave),
  sal: 'sal',
});

function centro() {
  const c = nuevoCentro(LUCIA);
  const r = c.pide({
    op: 'crear',
    ...acceso(LUCIA),
    implantacion: DEP,
    centro: { nombre: 'Centro Norte', color: '#2563eb', disciplina: 'Logopedia' },
  });
  assert.equal(r.ok, true, r.mensaje);
  const gestion = (accion, datos) => c.pide({ op: 'gestion', sesion: r.sesion, desde: 0, accion, datos });
  gestion('centro', {
    horario: {
      1: [
        [540, 840],
        [930, 1200],
      ],
    },
    cierres: ['2027-01-18'],
  });
  gestion('usuario', { nuevo: true, nombre: 'Marta Ruiz', correo: MARTA, disciplina: 'Logopedia' });
  gestion('usuario', { nuevo: true, nombre: 'Javier Soto', correo: JAVI, disciplina: 'Psicología' });
  gestion('paciente', { id: 'paciente-1', nombre: 'Pablo Ortega', pros: [MARTA] });
  gestion('paciente', { id: 'paciente-2', nombre: 'Carla Benítez', pros: [JAVI] });
  const entra = (correo) => c.pide({ op: 'entrar', ...acceso(correo) }).sesion;
  return { ...c, sup: r.sesion, marta: entra(MARTA), javi: entra(JAVI), gestion };
}
const cita = (x) => ({
  f: LUNES,
  ini: 600,
  dur: 45,
  pac: 'paciente-1',
  pro: MARTA,
  st: 'ok',
  nota: '',
  av: -1,
  ser: null,
  ...x,
});
const sync = (c, sesion, cambios = [], desde = 0) => c.pide({ op: 'sync', sesion, desde, cambios });

test('crear el centro: solo la cuenta dueña de la hoja y una sola vez', () => {
  const c = nuevoCentro(LUCIA);
  assert.equal(c.pide({ op: 'info' }).configurado, false);
  const alta = (correo) => c.pide({ op: 'crear', ...acceso(correo), implantacion: DEP, centro: { nombre: 'Norte' } });
  assert.equal(alta(MARTA).error, 'dueno');
  assert.equal(alta(LUCIA).ok, true);
  assert.equal(alta(LUCIA).error, 'configurado');
  assert.equal(c.pide({ op: 'info' }).nombre, 'Norte');
});

test('el token de Google se comprueba entero', () => {
  const c = centro();
  const prueba = (p) => c.pide({ op: 'entrar', ...p }).error;
  const otra = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  assert.equal(prueba(acceso(MARTA)), undefined);
  assert.equal(prueba(acceso(MARTA, DEP, {}, otra)), 'token', 'firma ajena');
  assert.equal(prueba(acceso(MARTA, DEP, { aud: 'otra-app' })), 'token', 'otra app');
  assert.equal(prueba(acceso(MARTA, DEP, { exp: 1000 })), 'token', 'caducado');
  assert.equal(prueba(acceso(MARTA, DEP, { iss: 'https://malo.com' })), 'token', 'otro emisor');
  assert.equal(prueba(acceso(MARTA, DEP, { email_verified: false })), 'token', 'correo sin verificar');
  assert.equal(prueba(acceso(MARTA, 'AKfycbOTRO')), 'token', 'emitido para otro centro');
  const [a, , s] = acceso(JAVI).token.split('.');
  const datos = Buffer.from(JSON.stringify({ aud: CLIENTE, email: MARTA })).toString('base64url');
  assert.equal(prueba({ token: [a, datos, s].join('.'), sal: 'sal' }), 'token', 'contenido cambiado');
  assert.equal(prueba({ token: 'x', sal: 'sal' }), 'token');
  assert.equal(prueba(acceso('nadie@gmail.com')), 'noalta');
  assert.equal(prueba(acceso(MARTA, DEP, { sub: 'otra-cuenta' })), 'noalta', 'otra cuenta con el mismo correo');
});

test('cada profesional ve solo sus citas y sus pacientes', () => {
  const c = centro();
  assert.deepEqual(
    sync(c, c.sup, [
      { id: 'cita-001', base: 0, val: cita() },
      { id: 'cita-002', base: 0, val: cita({ pac: 'paciente-2', pro: JAVI }) },
    ]).hechos,
    ['cita-001', 'cita-002'],
  );
  const m = sync(c, c.marta);
  assert.deepEqual(
    m.citas.map((x) => x.id),
    ['cita-001'],
  );
  assert.deepEqual(
    m.config.pacientes.map((x) => x.nombre),
    ['Pablo Ortega'],
  );
  assert.deepEqual(
    m.config.usuarios.map((x) => x.correo),
    [MARTA],
  );
  assert.ok(!JSON.stringify(m).includes('Carla'));
  const s = sync(c, c.sup);
  assert.equal(s.citas.length, 2);
  assert.equal(s.config.usuarios.length, 3);
});

test('un profesional no puede tocar lo ajeno ni gestionar el centro', () => {
  const c = centro();
  sync(c, c.sup, [{ id: 'cita-002', base: 0, val: cita({ pac: 'paciente-2', pro: JAVI }) }]);
  const rev = sync(c, c.sup).citas[0].rev;
  const mal = (cambio) => {
    const r = sync(c, c.marta, [cambio]);
    assert.equal(r.hechos.length, 0);
    assert.equal(r.rechazados.length, 1);
  };
  mal({ id: 'cita-002', base: rev, val: null });
  mal({ id: 'cita-002', base: rev, val: cita() });
  mal({ id: 'cita-003', base: 0, val: cita({ pro: JAVI }) });
  mal({ id: 'cita-003', base: 0, val: cita({ pac: 'paciente-2' }) });
  assert.equal(c.pide({ op: 'gestion', sesion: c.marta, accion: 'centro', datos: {} }).error, 'permiso');
  assert.equal(c.pide({ op: 'gestion', sesion: c.sup, accion: 'constructor', datos: {} }).error, 'datos');
  assert.equal(sync(c, 'inventada').error, 'sesion');
});

test('el horario y los cierres limitan las citas', () => {
  const c = centro();
  const r = sync(c, c.marta, [
    { id: 'cita-a01', base: 0, val: cita({ ini: 480 }) },
    { id: 'cita-a02', base: 0, val: cita({ ini: 820 }) },
    { id: 'cita-a03', base: 0, val: cita({ f: '2027-01-12' }) },
    { id: 'cita-a04', base: 0, val: cita({ f: '2027-01-18' }) },
    { id: 'cita-a05', base: 0, val: cita({ f: '2027-02-31' }) },
    { id: 'cita-a06', base: 0, val: cita({ ini: 795 }) },
  ]);
  assert.deepEqual(r.hechos, ['cita-a06']);
  assert.deepEqual(sync(c, c.sup).config.centro.horario[1], [
    [540, 840],
    [930, 1200],
  ]);
  assert.equal(r.rechazados.length, 5);
});

test('dos cambios a la vez: conflicto en lugar de pisar, y los reintentos no duplican', () => {
  const c = centro();
  const alta = [{ id: 'cita-001', base: 0, val: cita() }];
  const r1 = sync(c, c.marta, alta);
  assert.deepEqual(sync(c, c.marta, alta).hechos, ['cita-001']);
  assert.equal(c.hoja('Citas').length, 2);
  const base = r1.citas[0].rev;
  sync(c, c.sup, [{ id: 'cita-001', base, val: cita({ ini: 660 }) }]);
  const r = sync(c, c.marta, [{ id: 'cita-001', base, val: cita({ ini: 720 }) }]);
  assert.equal(r.conflictos[0].actual.ini, 660);
  assert.equal(r.conflictos[0].actual.por, 'lucia');
  assert.equal(
    sync(c, c.marta, [{ id: 'cita-001', base: r.conflictos[0].actual.rev, val: cita({ ini: 720 }) }]).hechos.length,
    1,
  );
  const act = sync(c, c.marta).citas[0];
  assert.deepEqual(sync(c, c.marta, [{ id: 'cita-001', base: act.rev, val: null }]).hechos, ['cita-001']);
  assert.deepEqual(sync(c, c.marta, [{ id: 'cita-001', base: act.rev, val: null }]).hechos, ['cita-001']);
  assert.equal(sync(c, c.marta).citas.length, 0);
});

test('solo viaja lo que ha cambiado, también lo que deja de verse', () => {
  const c = centro();
  const r = sync(c, c.marta, [{ id: 'cita-001', base: 0, val: cita() }]);
  const nada = sync(c, c.marta, [], r.rev);
  assert.equal(nada.citas, undefined);
  assert.equal(nada.config, undefined);
  c.gestion('paciente', { id: 'paciente-1', nombre: 'Pablo Ortega', pros: [MARTA, JAVI] });
  sync(c, c.sup, [{ id: 'cita-001', base: r.citas[0].rev, val: cita({ pro: JAVI }) }]);
  const d = sync(c, c.marta, [], r.rev);
  assert.deepEqual(d.fuera, ['cita-001']);
  assert.deepEqual(d.citas, []);
});

test('dar de baja corta el acceso al momento', () => {
  const c = centro();
  assert.equal(c.gestion('usuarioBaja', { correo: MARTA }).ok, true);
  assert.equal(sync(c, c.marta).error, 'acceso');
  assert.equal(c.pide({ op: 'entrar', ...acceso(MARTA) }).error, 'noalta');
  assert.equal(c.gestion('usuarioBaja', { correo: LUCIA }).error, 'datos');
  c.gestion('usuario', { nuevo: true, nombre: 'Marta Ruiz', correo: MARTA, disciplina: 'Logopedia' });
  assert.equal(sync(c, c.marta).error, 'sesion', 'la sesión antigua no revive');
  assert.equal(c.pide({ op: 'entrar', ...acceso(MARTA) }).ok, true);
  c.pide({ op: 'salir', sesion: c.javi });
  assert.equal(sync(c, c.javi).error, 'sesion');
});

test('nada de lo escrito se convierte en fórmula y los nombres se actualizan', () => {
  const c = centro();
  sync(c, c.marta, [{ id: 'cita-001', base: 0, val: cita({ nota: '=IMPORTXML("http://malo";"/")' }) }]);
  assert.equal(sync(c, c.marta).citas[0].nota, '=IMPORTXML("http://malo";"/")');
  c.gestion('paciente', { id: 'paciente-1', nombre: '+Pablo O.', pros: [MARTA] });
  assert.equal(c.hoja('Citas')[1][3], '+Pablo O.');
  assert.equal(c.hoja('Citas')[1][0], LUNES);
});

test('las series y los cambios quedan anotados; quitar la asignación oculta al paciente', () => {
  const c = centro();
  const val = cita({ ser: 'serie-1' });
  sync(c, c.marta, [
    { id: 'cita-001', base: 0, val, rep: { cada: 'sem', hasta: '2027-02-01' } },
    { id: 'cita-002', base: 0, val: { ...val, f: '2027-01-25' }, rep: { cada: 'sem', hasta: '2027-02-01' } },
  ]);
  assert.deepEqual(c.hoja('Series').slice(1), [['serie-1', 'Cada semana', '2027-02-01']]);
  assert.ok(c.hoja('Cambios').some((x) => /Crea la cita de Pablo Ortega/.test(x[2])));
  c.gestion('paciente', { id: 'paciente-9', nombre: 'Otro', pros: [MARTA] });
  assert.equal(sync(c, c.marta).config.pacientes.length, 2);
  c.gestion('paciente', { id: 'paciente-9', nombre: 'Otro', pros: [] });
  assert.equal(sync(c, c.marta).config.pacientes.length, 1);
});

test('sin identificador de Google no entra nadie', () => {
  const c = nuevoCentro(LUCIA, { cliente: '' });
  assert.equal(c.pide({ op: 'crear', ...acceso(LUCIA), implantacion: DEP, centro: { nombre: 'x' } }).error, 'config');
});
