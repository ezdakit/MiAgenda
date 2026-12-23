# Cómo funciona

```
móvil (app + copia local)  ──POST──▶  Apps Script del centro  ──▶  hoja en el Drive del supervisor
```

**Enlace de un centro:** `https://ezdakit.github.io/MiAgenda/#centro=ID`, donde ID identifica la implementación de su Apps Script. Lo que va tras `#` no se envía a GitHub. El enlace no da acceso, pero quien lo tenga puede ver el nombre y el color del centro.

**Entrar.** La app va a Google y vuelve con un ID token. El programa del centro comprueba la firma, el destinatario, la caducidad y el `nonce`, y mira si el correo está en Usuarios. Después da una sesión propia de 90 días que se renueva con el uso. En las propiedades del programa solo queda su huella. El `nonce` depende del centro para que un centro malicioso no pueda usar en otro los accesos que recibe.

**Permisos.** Los aplica el programa del centro, no la app. A un profesional solo le llegan sus citas y sus pacientes.

**Guardar.** Los cambios se ven al momento, quedan en una cola en el móvil y se suben en segundo plano. Cada cita lleva un número de revisión. Si otra persona la ha cambiado entretanto, no se pisa: la app pregunta con cuál quedarse.

**Bajas.** Al dar de baja a alguien, su siguiente conexión se rechaza y la app borra los datos de ese centro del móvil.

**Estados.** Una cita prevista cuya hora ya ha pasado cuenta como realizada, salvo que se marque «No vino» o «Cancelada».

**Cambiar el programa de los centros.** Cada centro tiene su copia, así que una mejora de `plantilla/` no les llega sola. Hay que subir `VERSION` en `Config.gs` y `VERSION_PLANTILLA` en `app/config.js`; la app avisará a cada supervisor.
