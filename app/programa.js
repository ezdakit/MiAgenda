// Botones de programa.html. Los dos archivos se generan al publicar (ver .github/workflows).
for (const boton of document.querySelectorAll('[data-copia]')) {
  const estado = boton.nextElementSibling;
  const archivo = boton.dataset.copia;
  // Se descarga antes de pulsar: Safari solo deja copiar justo después del toque.
  const texto = fetch(archivo, { cache: 'no-store' }).then((r) =>
    r.ok ? r.text() : Promise.reject(new Error(r.status)),
  );
  let listo = null;
  texto.then(
    (t) => (listo = t),
    () => (estado.textContent = 'No se ha podido cargar. Recarga la página.'),
  );
  boton.addEventListener('click', async () => {
    if (!listo) return;
    try {
      await navigator.clipboard.writeText(listo);
      const lineas = listo.trimEnd().split('\n');
      estado.textContent = `Copiado: ${lineas.length} líneas. Al pegarlo, la última debe ser: ${lineas.at(-1)}`;
    } catch (e) {
      const pre = document.createElement('pre');
      pre.textContent = listo;
      estado.replaceChildren('El navegador no ha dejado copiar. Selecciona todo este texto y cópialo:', pre);
      getSelection().selectAllChildren(pre);
    }
  });
}
