// Lo que se guarda en el móvil (IndexedDB): sesiones, citas y cambios sin subir.
let abierta;
const base = () =>
  (abierta ||= new Promise((bien, mal) => {
    const r = indexedDB.open('miagenda', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('datos');
    r.onsuccess = () => bien(r.result);
    r.onerror = () => mal(r.error);
  }));

async function usa(modo, f) {
  const t = (await base()).transaction('datos', modo);
  const r = f(t.objectStore('datos'));
  return new Promise((bien, mal) => {
    t.oncomplete = () => bien(r.result);
    t.onerror = t.onabort = () => mal(t.error);
  });
}

export const lee = (k) => usa('readonly', (s) => s.get(k));
export const pon = (k, v) => usa('readwrite', (s) => s.put(v, k));
export const quita = (k) => usa('readwrite', (s) => s.delete(k));
