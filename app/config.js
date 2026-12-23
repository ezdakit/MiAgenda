// Datos públicos de la app. Los pasos para obtenerlos están en docs/puesta-en-marcha.md.

/** Identificador de cliente de Google. El mismo que en plantilla/Config.gs. */
export const CLIENT_ID = '192331114945-eijminun1eccln4l782hr73bh14qinbo.apps.googleusercontent.com';

/** Enlace "Hacer una copia" de la hoja plantilla: https://docs.google.com/spreadsheets/d/…/copy */
export const PLANTILLA = 'https://docs.google.com/spreadsheets/d/1a5ldnIX841cgqVix7Yw3rdqBjsmbzI0gdkbT95NU_2A/copy';

/** Versión de plantilla/Config.gs que espera esta app. */
export const VERSION_PLANTILLA = 1;

export const URL_GOOGLE = 'https://accounts.google.com/o/oauth2/v2/auth';
export const urlCentro = (id) => `https://script.google.com/macros/s/${id}/exec`;
