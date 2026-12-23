# Puesta en marcha

Esto se hace una sola vez, con la cuenta de Google de la app. Los centros no tienen que hacerlo.

## 1. Publicar la app

En GitHub, **Settings › Pages › Source: GitHub Actions**. Desde entonces, cada cambio en `main` se publica en `https://ezdakit.github.io/MiAgenda/`.

## 2. Registrar la app en Google

1. En [Google Cloud](https://console.cloud.google.com/) crea un proyecto, por ejemplo «MiAgenda».
2. En **Google Auth Platform**, configura la app: nombre MiAgenda, correo de asistencia y público **Externo**.
3. En **Clientes**, crea uno de tipo **Aplicación web** y añade como URI de redireccionamiento autorizado exactamente `https://ezdakit.github.io/MiAgenda/`.
4. Deja la app **En pruebas**. Como solo pide nombre, correo y perfil, [Google no exige apuntar usuarios de prueba](https://support.google.com/cloud/answer/15549945) ni caduca los permisos.
5. Copia el **ID de cliente** (acaba en `.apps.googleusercontent.com`). Es público. El secreto de cliente no se usa y no hay que darlo a nadie.

Ese identificador va en `app/config.js` y en `plantilla/Config.gs`.

**Publicarla más adelante.** Hará falta para que Google muestre el nombre y el logotipo. En **Desarrollo de la marca** hay que rellenar:

- Página principal: `https://ezdakit.github.io/MiAgenda/`
- Política de privacidad: `https://ezdakit.github.io/MiAgenda/privacidad.html`
- Condiciones del servicio: `https://ezdakit.github.io/MiAgenda/privacidad.html#condiciones`
- Dominio autorizado: `ezdakit.github.io`

Google puede pedir además que se demuestre en Search Console que el dominio es tuyo.

## 3. Crear la plantilla

1. Crea una hoja de cálculo vacía llamada «Agenda de centro (plantilla)».
2. Con `npm run --silent plantilla` se obtiene el programa entero en un solo texto (junta los cuatro `.gs`; con uno solo no funciona). En **Extensiones › Apps Script**, pégalo en `Código.gs`. Copia también `plantilla/appsscript.json`; para verlo, activa antes en Configuración del proyecto la opción de mostrar el archivo de manifiesto.
3. No la implementes ni la autorices: eso lo hace cada centro en su copia.
4. Compártela como **Cualquier persona con el enlace: Lector**.
5. Pon en `PLANTILLA`, dentro de `app/config.js`, la dirección de la hoja cambiando el final `/edit…` por `/copy`.

## 4. Qué comprobar con Google de verdad

Las pruebas automáticas usan una hoja y una cuenta simuladas. Falta ver en real:

- [ ] La copia de la plantilla lleva el programa y propone «Yo» y «Cualquier usuario» al implementar.
- [ ] El permiso `spreadsheets.currentonly` basta para que la aplicación web lea y escriba su propia hoja.
- [ ] La entrada con Google vuelve a la app instalada en iPhone y en Android.
- [ ] En iPhone, la app instalada desde el enlace de un centro abre ese centro.
- [ ] Cuánto tarda en guardarse una cita con la hoja medio llena.
