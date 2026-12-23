// Junta los .gs en un solo texto, para pegarlo de una vez en Apps Script.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const lee = (f) => fs.readFileSync(new URL(f + '.gs', import.meta.url), 'utf8');
export const programa = () =>
  ['// MiAgenda: programa completo del centro. Pégalo entero, hasta la línea FIN.\n']
    .concat(['Config', 'Hoja', 'Identidad', 'Codigo'].map(lee), '// FIN del programa de MiAgenda\n')
    .join('\n');

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(programa());
