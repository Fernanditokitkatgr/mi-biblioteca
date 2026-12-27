// Monta la aplicación en salida/: mi-biblioteca.html y, a su lado, mi-biblioteca-archivos.
// Uso: node compila.mjs   (o doble clic en compila.cmd)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const APP = path.dirname(fileURLToPath(import.meta.url));
const WORLDS = path.join(APP, '..', 'mundos');
const OUT = path.join(APP, 'salida');
const FOLDER = 'mi-biblioteca-archivos';
const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8');
const src = name => read(APP, 'src', name);

/* ---- Los libros ilustrados que haya ahora mismo ---- */

const HEAVY = 3.5 * 1024 * 1024;
const painted = new Map(); // id → { ficha, code }
for (const file of fs.readdirSync(path.join(WORLDS, 'libros')).filter(name => name.endsWith('.js')).sort()) {
  const id = path.basename(file, '.js');
  const code = read(WORLDS, 'libros', file);
  let ficha = null;
  try { vm.runInNewContext(code, { Mundos: { registra(data) { ficha = data; } } }); } catch (error) { throw new Error(`${file} no se puede leer (¿a medio escribir?): ${error.message}`); }
  if (ficha?.id !== id) throw new Error(`${file} trae la ficha de «${ficha?.id}»`);
  for (const part of ['historia', 'detras', 'hallazgos', 'premisa']) if (!Array.isArray(ficha[part]) || !ficha[part].length) throw new Error(`A ${file} le falta «${part}»`);
  if (code.length > HEAVY) console.warn(`Aviso: ${file} pesa ${(code.length / 1048576).toFixed(1)} MB (máximo previsto: 3,5)`);
  painted.set(id, { ficha, code });
}

/* ---- Datos de serie: los textos de cada mundo son también los de la app ----
   Así se editan, se buscan, van en la copia y se leen aunque falte la carpeta. */

const titled = (title, text) => (text ? `**${/[.!?…:]$/.test(title) ? title : `${title}.`}** ${text}` : title);
const joined = list => list.map(({ grande, que, texto, por }) => titled(grande ?? que, texto ?? por)).join('\n\n');
const premise = scenes => scenes.map(({ grande, texto, quienes }) => titled(grande, [texto, quienes?.map(({ nombre, que }) => `**${nombre}:** ${que.replace(/\.$/, '')}.`).join('\n')].filter(Boolean).join('\n'))).join('\n\n');

function seed() {
  const text = src('seed.js');
  const start = text.indexOf('[');
  const end = text.indexOf('\n];', start) + 2;
  const books = JSON.parse(text.slice(start, end));
  const unknown = [...painted.keys()].filter(id => !books.some(book => book.id === id));
  if (unknown.length) throw new Error(`Sin libro en la app: ${unknown.join(', ')}`);
  for (const book of books) {
    const found = painted.get(book.id);
    if (!found) continue;
    const { ficha } = found;
    const [idea, ...rest] = ficha.detras;
    const essay = Boolean(ficha.ensayo);
    Object.assign(book, {
      painted: true, essay, hook: ficha.gancho, summary: premise(ficha.premisa), spoiler: joined(ficha.historia),
      meaning: `${idea.grande}.\n\n${idea.texto}`, behind: joined(rest), refs: joined(ficha.hallazgos),
      meaningSpoils: !essay && ficha.detrasDestripa !== false, behindSpoils: !essay && ficha.detrasDestripa !== false, refsSpoils: !essay && Boolean(ficha.hallazgosDestripan),
    });
    delete book.openEnded;
  }
  return text.slice(0, start) + JSON.stringify(books, null, 2) + text.slice(end);
}

/* ---- Programa ---- */

function program() {
  const parts = { LANG: 'languages.js', SPINES: 'spines.js', CAT: 'categories.js', TOUCH: 'touch.js', SHELF: 'shelf.js' };
  const core = src('core.js').replace(/@@(\w+)@@/g, (_, name) => src(parts[name]));
  let section = 0;
  const code = [core, ...['peek', 'book', 'moments', 'world', 'reader', 'dates', 'progress', 'corner', 'recap', 'draw', 'phone', 'editor', 'main'].map(name => src(`${name}.js`))].join('')
    .replace(/(\/\* =+\n   )\d+\. /g, (_, head) => `${head}${section += 1}. `);
  new vm.Script(code, { filename: 'app.js' }); // si hay un error de sintaxis, aquí se para
  return code;
}

/* ---- Página ---- */

const FONTS = [['Ibarra Real Nova', 'normal', '400 700', '569bc9'], ['Ibarra Real Nova', 'italic', '400 700', '640dd0'], ['Alegreya Sans', 'normal', '400', '8df6e9'], ['Alegreya Sans', 'normal', '700', '8aee15'], ['Cinzel', 'normal', '600', 'Cinzel'], ['League Gothic', 'normal', '400', 'LeagueGothic'], ['Barlow Condensed', 'normal', '600', 'BarlowCondensed'], ['Jost', 'normal', '600', 'Jost'], ['Playfair Display', 'normal', '700', 'PlayfairDisplay']]
  .map(([family, style, weight, file]) => `@font-face { font-family: '${family}'; font-style: ${style}; font-weight: ${weight}; font-display: block; src: url(data:font/woff2;base64,${fs.readFileSync(path.join(APP, 'src', 'fonts', `${file}.woff2`)).toString('base64')}) format('woff2'); }`).join('\n');
const wood = JSON.parse(src('wood.json'));
const tiles = JSON.parse(src('tiles.json'));

const page = () => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0a1b17" id="theme-color">
<title>Mi biblioteca</title>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${Buffer.from(src('icon.svg')).toString('base64')}">
<!--
  Un solo archivo, sin dependencias ni conexión. Orden:
    1. Estilos
    2. Esqueleto de la página
    3. Datos de serie: SEED_BOOKS, SEED_RATINGS (nota de lectores) y SEED_COVERS (portadas incrustadas)
    4. Programa: Store (guardado), Library (modelo), Backup, Covers, Categories y la interfaz
    5. Tipografías (licencia SIL OFL) y vetas de madera incrustadas
-->
<script>try { document.documentElement.dataset.light = JSON.parse(localStorage.biblioteca_ajustes_v1).light === 'dia' ? 'dia' : 'noche'; } catch { document.documentElement.dataset.light = 'noche'; }
document.documentElement.dataset.layout = matchMedia('(max-width: 700px), (pointer: coarse) and (max-width: 1100px)').matches ? 'phone' : 'desk';</script>
<style>
${src('base.css')}${src('inside.css')}${src('panels.css')}</style>
</head>
<body>
${src('body.html')}
<script>
${seed()}</script>

<script>
${program()}</script>

<style>
:root { --veta-tabla: url(${wood.board}); --veta-fondo: url(${wood.panel}); --grano-tela: url(${tiles.tela}); --grano-piel: url(${tiles.piel}); }
${FONTS}
</style>
</body>
</html>
`;

/* ---- Todo en su sitio. Se monta entero antes de tocar lo que hubiera ---- */

const files = {
  'mi-biblioteca.html': page(),
  [`${FOLDER}/mundo.js`]: `${read(WORLDS, 'mundo.js').trimEnd()}\nMundos.css=${JSON.stringify(read(WORLDS, 'mundo.css'))};\nMundos.hechos=${JSON.stringify([...painted.keys()])};\n`,
  ...Object.fromEntries([...painted].map(([id, { code }]) => [`${FOLDER}/libros/${id}.js`, code])),
};
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, FOLDER, 'libros'), { recursive: true });
for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(OUT, name), content);
const size = name => `${(fs.statSync(path.join(OUT, name)).size / 1048576).toFixed(2)} MB`;
console.log(`Listo en ${OUT}\n  mi-biblioteca.html ${size('mi-biblioteca.html')}\n  ${painted.size} libros ilustrados: ${[...painted.keys()].map(id => `${id} ${size(`${FOLDER}/libros/${id}.js`)}`).join(', ')}`);
