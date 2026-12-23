// Junta los .gs en un solo texto, para pegarlo de una vez en Apps Script.
import fs from 'node:fs';

const lee = (f) => fs.readFileSync(new URL(f + '.gs', import.meta.url), 'utf8');
console.log(
  ['// MiAgenda: programa completo del centro. Pégalo entero, hasta la línea FIN.\n']
    .concat(['Config', 'Hoja', 'Identidad', 'Codigo'].map(lee), '// FIN del programa de MiAgenda')
    .join('\n'),
);
