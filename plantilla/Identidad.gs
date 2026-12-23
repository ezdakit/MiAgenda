/**
 * Quién es cada uno: comprobación del acceso con Google y sesiones propias.
 *
 * El móvil trae un "ID token" firmado por Google que caduca en una hora. Se
 * comprueba una vez y se cambia por una sesión de este centro, para no pedir
 * la cuenta cada hora. De la sesión solo se guarda su huella.
 */
const DIAS_SESION = 90;
const MAX_SESIONES_USUARIO = 8;

function sha256_(texto) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8);
}

function b64url_(bytes) {
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function deB64url_(texto) {
  const relleno = '='.repeat((4 - (texto.length % 4)) % 4);
  return Utilities.base64DecodeWebSafe(texto + relleno);
}

function hex_(bytes) {
  return bytes.map((x) => ((x + 256) % 256).toString(16).padStart(2, '0')).join('');
}

/** Claves públicas de Google, guardadas unas horas para no pedirlas cada vez. */
function clavesGoogle_(kid) {
  const cache = CacheService.getScriptCache();
  const guardadas = cache.get('jwks');
  if (guardadas) {
    const clave = JSON.parse(guardadas).find((k) => k.kid === kid);
    if (clave) return clave;
  }
  const r = UrlFetchApp.fetch('https://www.googleapis.com/oauth2/v3/certs', { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) fallo_('google', 'Google no responde. Prueba otra vez en un minuto.');
  const claves = JSON.parse(r.getContentText()).keys;
  cache.put('jwks', JSON.stringify(claves), 6 * 3600);
  return claves.find((k) => k.kid === kid) || null;
}

/** Firma RS256 (RSASSA-PKCS1-v1_5 con SHA-256), comparando el bloque completo. */
function firmaValida_(datos, firma, clave) {
  const n = BigInt('0x' + hex_(deB64url_(clave.n)));
  let e = BigInt('0x' + hex_(deB64url_(clave.e)));
  let base = BigInt('0x' + hex_(firma));
  if (base >= n) return false;
  // Con BigInt() y no con el sufijo «n»: el editor de Apps Script puede no aceptarlo.
  const cero = BigInt(0);
  const uno = BigInt(1);
  let m = uno;
  while (e > cero) {
    if (e & uno) m = (m * base) % n;
    base = (base * base) % n;
    e >>= uno;
  }
  const largo = deB64url_(clave.n).length * 2;
  const resumen = '3031300d060960864801650304020105000420' + hex_(sha256_(datos));
  const esperado = '0001' + 'ff'.repeat(largo / 2 - 3 - resumen.length / 2) + '00' + resumen;
  return m.toString(16).padStart(largo, '0') === esperado;
}

/**
 * Devuelve {correo, nombre, sub} o lanza un error.
 *
 * `nonce` ata el token a este centro: es la huella de "implantación:sal". Sin
 * eso, quien monte un centro falso podría reutilizar en otro centro los accesos
 * que recibe, porque todos los centros comparten el mismo CLIENT_ID.
 */
function comprobarToken_(token, sal, implantacion) {
  const malo = () => fallo_('token', 'No se ha podido comprobar tu cuenta de Google. Vuelve a entrar.');
  if (!CLIENT_ID) fallo_('config', 'A esta plantilla le falta el identificador de Google.');
  const partes = String(token || '').split('.');
  if (partes.length !== 3 || !sal || !implantacion) malo();
  let cab, d, firma;
  try {
    const leer = (x) => JSON.parse(Utilities.newBlob(deB64url_(x)).getDataAsString('UTF-8'));
    cab = leer(partes[0]);
    d = leer(partes[1]);
    firma = deB64url_(partes[2]);
  } catch (err) {
    malo();
  }
  if (cab.alg !== 'RS256') malo();
  const clave = clavesGoogle_(cab.kid);
  if (!clave || !firmaValida_(partes[0] + '.' + partes[1], firma, clave)) malo();
  const ahora = Date.now() / 1000;
  if (d.aud !== CLIENT_ID) malo();
  if (d.iss !== 'https://accounts.google.com' && d.iss !== 'accounts.google.com') malo();
  if (!(d.exp > ahora) || !(d.iat < ahora + 300)) malo();
  if (d.nonce !== b64url_(sha256_(implantacion + ':' + sal))) malo();
  if (!d.sub || !d.email || d.email_verified !== true) malo();
  return { correo: String(d.email).toLowerCase(), nombre: String(d.name || d.email), sub: String(d.sub) };
}

function nuevaSesion_(correo) {
  const props = PropertiesService.getScriptProperties();
  const todas = props.getProperties();
  const suyas = [];
  for (const k in todas) {
    if (!k.startsWith('s_')) continue;
    const s = JSON.parse(todas[k]);
    if (s.e < Date.now()) props.deleteProperty(k);
    else if (s.c === correo) suyas.push([k, s.e]);
  }
  suyas.sort((a, b) => a[1] - b[1]);
  while (suyas.length >= MAX_SESIONES_USUARIO) props.deleteProperty(suyas.shift()[0]);
  const secreto = b64url_(sha256_(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()));
  props.setProperty(
    's_' + b64url_(sha256_(secreto)),
    JSON.stringify({ c: correo, e: Date.now() + DIAS_SESION * 864e5 }),
  );
  return secreto;
}

/** Usuario activo de una sesión. Se mira la hoja cada vez: una baja corta al momento. */
function usuarioDeSesion_(secreto, props) {
  const clave = 's_' + b64url_(sha256_(String(secreto || '')));
  const s = props[clave] && JSON.parse(props[clave]);
  if (!s || s.e < Date.now()) fallo_('sesion', 'Tu sesión ha caducado. Vuelve a entrar con Google.');
  const u = leer_('Usuarios').find((x) => x.correo === s.c);
  if (!u || u.estado !== 'activo') fallo_('acceso', 'Ya no tienes acceso a este centro.');
  if (s.e - Date.now() < (DIAS_SESION / 2) * 864e5) {
    s.e = Date.now() + DIAS_SESION * 864e5;
    PropertiesService.getScriptProperties().setProperty(clave, JSON.stringify(s));
  }
  return u;
}

function cerrarSesion_(secreto) {
  PropertiesService.getScriptProperties().deleteProperty('s_' + b64url_(sha256_(String(secreto || ''))));
}

function cerrarSesionesDe_(correo) {
  const props = PropertiesService.getScriptProperties();
  const todas = props.getProperties();
  for (const k in todas) if (k.startsWith('s_') && JSON.parse(todas[k]).c === correo) props.deleteProperty(k);
}
