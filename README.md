# MiAgenda

Agenda de citas para centros con varios profesionales. Es una PWA: se abre en Android, iPhone y ordenador, se instala desde el navegador y funciona sin conexión.

- **Aquí solo hay código.** Los datos de cada centro están en una hoja de cálculo en el Drive de su supervisor.
- **Cada centro se crea solo:** copia la plantilla, activa su programa (Apps Script) y pega la dirección en la app.
- **Se entra con Google.** El supervisor ve todo el centro; cada profesional, solo sus citas y sus pacientes.

## Qué hay en cada carpeta

| Carpeta | Contenido |
|---|---|
| `app/` | La app, sin compilación: HTML, CSS y módulos de JavaScript |
| `plantilla/` | El programa que va dentro de la hoja de cada centro |
| `pruebas/` | Pruebas y servidor local con Google simulado |
| `docs/` | [Puesta en marcha](docs/puesta-en-marcha.md) y [cómo funciona](docs/como-funciona.md) |

## Probar en local

Hace falta Node 22 o posterior. No hay dependencias que instalar.

```
npm test         # pruebas
npm run local    # la app en http://localhost:8080 con Google y Drive simulados
```
