'use strict';

/* ==========================================================================
   1. UTILIDADES
   ========================================================================== */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

class Markup {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

/** Plantilla HTML que escapa todo lo que se interpola, salvo otras plantillas `html`. */
function html(strings, ...values) {
  const print = value => {
    if (value === null || value === undefined || value === false) return '';
    if (Array.isArray(value)) return value.map(print).join('');
    if (value instanceof Markup) return value.text;
    return String(value).replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
  };
  return new Markup(strings.reduce((out, chunk, i) => out + print(values[i - 1]) + chunk));
}

/** Icono del juego común (símbolos al principio de la página). */
const icon = name => html`<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** Minúsculas y sin tildes, para comparar textos escritos a mano. */
/** 1248 → «1.248». El español agrupa a partir de cinco cifras; aquí, desde cuatro, que se lee mejor. */
const amount = number => number.toLocaleString('es', { useGrouping: 'always' });
const fold = text => text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').trim();
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const isYear = text => /^\d{4}$/.test(text) && Number(text) >= 1900 && Number(text) <= 2100;
const thisYear = () => String(new Date().getFullYear());
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate;

/** 25 → «Veinticinco». A partir de 100 devuelve la cifra. */
function countInWords(n) {
  const units = ['Ningún', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez', 'Once', 'Doce', 'Trece', 'Catorce', 'Quince', 'Dieciséis', 'Diecisiete', 'Dieciocho', 'Diecinueve', 'Veinte', 'Veintiún', 'Veintidós', 'Veintitrés', 'Veinticuatro', 'Veinticinco', 'Veintiséis', 'Veintisiete', 'Veintiocho', 'Veintinueve'];
  const tens = ['', '', '', 'Treinta', 'Cuarenta', 'Cincuenta', 'Sesenta', 'Setenta', 'Ochenta', 'Noventa'];
  if (n < 30) return units[n];
  if (n > 99) return String(n);
  return tens[Math.floor(n / 10)] + (n % 10 ? ` y ${units[n % 10].toLowerCase()}` : '');
}

/** Texto con párrafos, **negrita** y *cursiva*. */
function prose(text, className = 'prose') {
  const inline = part => part.split(/(\*\*.+?\*\*|\*[^*\n]+\*)/).map(piece => {
    if (/^\*\*.+\*\*$/.test(piece)) return html`<strong>${inline(piece.slice(2, -2))}</strong>`;
    if (/^\*[^*]+\*$/.test(piece)) return html`<em>${piece.slice(1, -1)}</em>`;
    return piece;
  });
  return html`<div class="${className}">${text.trim().split(/\n\s*\n/).map(p => html`<p>${inline(p)}</p>`)}</div>`;
}

/* ==========================================================================
   2. ALMACÉN
   Único punto que toca localStorage. Para pasar a un servidor basta con
   reescribir este módulo manteniendo load() y commit().
   ========================================================================== */

const Store = (() => {
  const KEYS = {
    reviews: 'biblioteca_visual_fernando_v2', // { id: { opinion, rating, finishedYear, finishedMonth, personalLesson, opinionSpoils, page, pages, quotes } }
    covers: 'biblioteca_covers_user_v3',      // { id: 'data:image/…' }
    library: 'biblioteca_libros_v1',          // { added: [libro], edits: { id: cambios }, deleted: [id] }
    settings: 'biblioteca_ajustes_v1',        // { goals: { año: libros }, light: 'dia' | 'noche', fixes: [corrección ya hecha] }
  };
  const EMPTY = { reviews: () => ({}), covers: () => ({}), library: () => ({ added: [], edits: {}, deleted: [] }), settings: () => ({ goals: {} }) };
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

  let started = false;

  function read(name) {
    const raw = localStorage.getItem(KEYS[name]);
    if (raw === null) return EMPTY[name]();
    try {
      const value = JSON.parse(raw);
      if (isObject(value)) return { ...EMPTY[name](), ...value };
    } catch { /* se aparta justo debajo */ }
    try { localStorage.setItem(`${KEYS[name]}_ilegible`, raw); } catch { /* sin espacio para apartarlo */ }
    return EMPTY[name]();
  }

  return {
    async load() {
      // Con el equipo muy cargado, una recarga puede encontrar el almacén vacío por un instante. Se lee otra vez antes de darlo por bueno.
      const retried = history.state?.retried;
      const starting = !started;
      started = true;
      if (starting && !localStorage.length && !retried && performance.getEntriesByType('navigation')[0]?.type === 'reload') {
        history.replaceState({ ...history.state, retried: true }, '');
        location.reload();
        return new Promise(() => {});
      }
      if (retried) history.replaceState({ ...history.state, retried: undefined }, '');
      return { reviews: read('reviews'), covers: read('covers'), library: read('library'), settings: read('settings') };
    },

    /** Guarda varias partes a la vez: o entran todas o todo queda como estaba. */
    async commit(changes) {
      const names = Object.keys(changes);
      let previous = [];
      try {
        previous = names.map(name => localStorage.getItem(KEYS[name]));
        names.forEach(name => localStorage.setItem(KEYS[name], JSON.stringify(changes[name])));
      } catch (cause) {
        if (previous.length) {
          names.forEach(name => localStorage.removeItem(KEYS[name]));
          names.forEach((name, i) => previous[i] !== null && localStorage.setItem(KEYS[name], previous[i]));
        }
        const full = /quota/i.test(`${cause.name} ${cause.message}`);
        throw new Error(full
          ? 'No queda espacio en este navegador. Lo que ya tenías guardado sigue igual. Descarga una copia y quita alguna portada propia para liberar sitio.'
          : 'Este navegador no permite guardar datos. Prueba fuera del modo privado.', { cause });
      }
    },

    onExternalChange(callback) {
      addEventListener('storage', event => {
        if (event.key === null || Object.values(KEYS).includes(event.key)) callback();
      });
    },
  };
})();

@@LANG@@/* ==========================================================================
   3. BIBLIOTECA
   Une los libros de serie con lo que guarda el usuario. No sabe nada del DOM.
   ========================================================================== */

const Library = (() => {
  const STATUSES = ['Leído', 'En curso', 'Dejado a medias', 'Pendiente'];
  const WANTED = 'Pendiente'; // en pantalla, «Quiero leer»: todavía no forma parte de la biblioteca
  const BOOK_FIELDS = ['title', 'author', 'genre', 'status', 'progress', 'lang', 'series', 'summary', 'spoiler', 'meaning', 'meaningSpoils', 'behind', 'behindSpoils', 'refs', 'refsSpoils', 'hook', 'readersScore', 'readersVotes', 'readersSource'];
  const GENRE_ORDER = ['Fantasía', 'Ciencia ficción', 'Clásicos', 'Misterio / ficción histórica', 'Thriller', 'Terror / distopía', 'Desarrollo personal', 'Finanzas', 'Negocios / marketing', 'Psicología', 'Tecnología'];
  const seeds = new Map(SEED_BOOKS.map(book => [book.id, book]));

  let saved = { reviews: {}, covers: {}, library: { added: [], edits: {}, deleted: [] }, settings: { goals: {} } };
  let books = [];

  const own = (object, key) => (Object.hasOwn(object, key) ? object[key] : undefined);

  function parseRating(value) {
    if (value === '' || value === null || value === undefined) return null;
    const rating = Number(value);
    return Number.isFinite(rating) ? Math.min(10, Math.max(0, rating)) : null;
  }

  /** «4,2» o «4.2», entre 0 y 5; cualquier otra cosa no es una nota de lectores. */
  function parseScore(value) {
    const text = String(value ?? '').trim().replace(',', '.');
    return /^[0-5](\.\d{1,2})?$/.test(text) && Number(text) > 0 && Number(text) <= 5 ? Number(text) : null;
  }

  /** Número de página o de libros: entero y mayor que cero, o null. */
  const wholeNumber = value => (Number.isInteger(Number(value)) && Number(value) > 0 ? Number(value) : null);

  const readQuotes = list => (Array.isArray(list) ? list : []).filter(quote => quote && typeof quote.text === 'string' && quote.text.trim())
    .map(quote => ({ id: String(quote.id), text: quote.text, page: String(quote.page ?? ''), spoils: quote.spoils === true }));

  /** Si hay páginas mandan ellas; si no, vale el porcentaje que ya estuviera anotado. */
  function percent({ progress }, page, pages) {
    if (!page || !pages) return progress ?? null;
    return page >= pages ? 100 : Math.min(99, Math.max(1, Math.round((page / pages) * 100)));
  }

  /** Páginas del libro: las que ponga el lector y, si no pone ninguna, las del catálogo. */
  function totalPages(id, page) {
    const mine = wholeNumber(own(saved.reviews, id)?.pages);
    if (mine) return mine;
    const listed = seeds.get(id)?.pages ?? null;
    return listed && page > listed ? null : listed; // va por una página que esa edición no tiene: es otra
  }

  /** Nota media de otros lectores, sobre 5: la que se haya copiado a mano o la foto fija del catálogo. */
  function readersOf(id, { readersScore, readersVotes, readersSource }) {
    const score = parseScore(readersScore);
    if (score !== null) return { average: score, votes: wholeNumber(readersVotes), source: String(readersSource ?? '').trim() || 'anotada a mano', byHand: true };
    if (!Object.hasOwn(SEED_RATINGS.books, id)) return null;
    const [average, votes, work, date = SEED_RATINGS.date] = SEED_RATINGS.books[id]; // un libro añadido después trae su propia fecha de consulta
    return { average, votes, source: SEED_RATINGS.source, url: `${SEED_RATINGS.site}${work}`, date, byHand: false };
  }

  function compose(book) {
    const review = { ...book, ...own(saved.library.edits, book.id), ...own(saved.reviews, book.id) };
    const typedYear = String(review.finishedYear ?? '').trim();
    const year = isYear(typedYear) ? typedYear : '';
    const month = Number(review.finishedMonth);
    const page = wholeNumber(review.page);
    const pages = totalPages(book.id, page);
    return {
      ...review,
      id: book.id,
      author: review.author ?? '',
      behind: review.behind ?? '',
      lang: Languages.parse(review.lang),
      page, pages,
      progress: percent(review, page, pages),
      quotes: readQuotes(review.quotes),
      hook: String(review.hook ?? ''),
      readers: readersOf(book.id, review),
      openEnded: Boolean(book.openEnded && review.spoiler === book.spoiler), // el análisis de serie no cuenta el final
      opinionSpoils: review.opinionSpoils === true,
      rating: parseRating(review.rating),
      opinion: String(review.opinion ?? ''),
      personalLesson: String(review.personalLesson ?? ''),
      finishedYear: year,
      finishedMonth: year && month >= 1 && month <= 12 ? month : null,
    };
  }

  function rebuild() {
    const deleted = new Set(saved.library.deleted);
    books = [...SEED_BOOKS.filter(book => !deleted.has(book.id)), ...saved.library.added].map(compose);
  }

  /** Los treinta libros con los que empezó la biblioteca. Los que lleguen después no heredan lo que se sabía de estos. */
  const ORIGINALS = new Set(('aieng angel atomic cadaver got1 housel hp isra ivan lambs maid manson meta '
    + 'mice_men millionaire mist1 mist2 mist3 monk monte pragmatic richdad sales storm1 storm2 stranger thinking three1 three2 witcher').split(' '));

  /**
   * Correcciones de datos que se aplican una sola vez. Los ajustes apuntan cuáles están hechas,
   * para no pisar lo que se decida después.
   */
  const CORRECTIONS = {
    /** El catálogo daba «El conde de Montecristo» por empezado y está leído. */
    'montecristo-leido': data => {
      const edit = own(data.library.edits, 'monte');
      return edit?.status === 'En curso' ? { ...data, library: { ...data.library, edits: { ...data.library.edits, monte: { ...edit, status: 'Leído' } } } } : data;
    },
    /** Lo leído de los treinta originales se leyó en 2026. Solo rellena años vacíos; el mes no se sabe y no se inventa. */
    'leidos-2026': data => {
      const reviews = { ...data.reviews };
      SEED_BOOKS.filter(book => ORIGINALS.has(book.id) && !data.library.deleted.includes(book.id)).forEach(book => {
        const review = own(reviews, book.id);
        const { status, finishedYear } = { ...book, ...own(data.library.edits, book.id), ...review };
        if (status === 'Leído' && !isYear(String(finishedYear ?? '').trim())) reviews[book.id] = { ...review, finishedYear: '2026' };
      });
      return { ...data, reviews };
    },
    /**
     * Hasta la versión 8, editar un libro apuntaba «esto no destripa» en textos que nadie había tocado. Los textos de serie
     * cambian al ilustrar el libro y ahora sí cuentan el final: lo que no fue una decisión se quita. Lo demás no se toca.
     */
    'tapados-v9': data => {
      const HIDDEN = { 7: { meaning: ['three2', 'maid'], refs: ['three2'], behind: [] }, 8: { meaning: ['mist3', 'three2', 'meta', 'maid'], refs: ['mist3', 'three2'], behind: ['mist3', 'meta'] } }; // lo que iba tapado de serie
      let touched = false;
      const edits = Object.fromEntries(Object.entries(data.library.edits).map(([id, edit]) => {
        const before = HIDDEN['behindSpoils' in edit ? 8 : 7];
        const idle = ['meaning', 'behind', 'refs'].filter(name => edit[`${name}Spoils`] === false && !(name in edit) && !before[name].includes(id)).map(name => `${name}Spoils`);
        if (idle.length) touched = true;
        return [id, Object.fromEntries(Object.entries(edit).filter(([key]) => !idle.includes(key)))];
      }));
      return touched ? { ...data, library: { ...data.library, edits } } : data;
    },
  };
  const doneIn = settings => (Array.isArray(settings?.fixes) ? settings.fixes : []);
  const pendingIn = done => Object.keys(CORRECTIONS).filter(name => !done.includes(name));
  const correct = (data, done) => pendingIn(done).reduce((result, name) => CORRECTIONS[name](result), data);

  /** Los datos guardados con las correcciones que falten, y las partes que hay que volver a guardar. */
  function corrected(data) {
    const done = doneIn(data.settings);
    const pending = pendingIn(done);
    if (!pending.length) return { data, changes: {} };
    const { reviews, library } = correct(data, done);
    const changes = { settings: { ...data.settings, fixes: [...done, ...pending] } };
    if (reviews !== data.reviews) changes.reviews = reviews;
    if (library !== data.library) changes.library = library;
    return { data: { ...data, ...changes }, changes };
  }

  /** Relee antes de escribir para no pisar lo que haya guardado otra pestaña. */
  async function update(change) {
    const { data: fresh, changes: fixes } = corrected(await Store.load());
    const changes = { ...fixes, ...change(fresh) };
    await Store.commit(changes);
    saved = { ...fresh, ...changes };
    rebuild();
  }

  /** Una copia parcial que no trae fecha no borra la que ya hay aquí. */
  const keepDates = (incoming, current) => Object.fromEntries(Object.entries(incoming).map(([id, review]) => {
    const mine = own(current, id);
    const hasYear = isYear(String(review.finishedYear ?? '').trim());
    return [id, hasYear || mine?.finishedYear === undefined ? review : { ...review, finishedYear: mine.finishedYear, finishedMonth: mine.finishedMonth ?? '' }];
  }));

  const without = (object, key) => Object.fromEntries(Object.entries(object).filter(([k]) => k !== key));

  return {
    STATUSES, BOOK_FIELDS, parseScore,

    async load() {
      const { data, changes } = corrected(await Store.load());
      saved = data;
      if (Object.keys(changes).length) try { await Store.commit(changes); } catch { /* sin espacio: vale para esta visita */ }
      rebuild();
    },
    all: () => books,
    find: id => books.find(book => book.id === id),
    userCover: id => own(saved.covers, id),
    userCovers: () => Object.entries(saved.covers),
    isRead: book => book.status === 'Leído',
    isWanted: book => book.status === WANTED,
    statusName: status => (status === WANTED ? 'Quiero leer' : status),
    /** Lo que hay en la biblioteca, sin contar lo que solo se quiere leer. */
    owned: () => books.filter(book => book.status !== WANTED),
    snapshot: () => saved,

    genres() {
      const present = [...new Set(books.map(book => book.genre))];
      return [...GENRE_ORDER.filter(genre => present.includes(genre)), ...present.filter(genre => !GENRE_ORDER.includes(genre)).sort((a, b) => a.localeCompare(b, 'es'))];
    },

    /** Recuento de la biblioteca. Los dejados a medias nunca cuentan como leídos. */
    counts() {
      const having = status => books.filter(book => book.status === status);
      const read = having('Leído');
      return { read: read.length, reading: having('En curso').length, half: having('Dejado a medias').length, wanted: having(WANTED).length, total: this.owned().length };
    },

    /** Cuántos libros de la lista hay en cada idioma. */
    perLanguage(list) { return this.languages(list).map(code => ({ code, count: list.filter(book => book.lang === code).length })); },

    /** Idiomas presentes: español, inglés, los demás por nombre y, al final, los que no lo tienen. */
    languages(list = books) {
      const rank = code => ({ ES: 0, EN: 1, '': 3 })[code] ?? 2;
      return [...new Set(list.map(book => book.lang))].sort((a, b) => rank(a) - rank(b) || Languages.name(a).localeCompare(Languages.name(b), 'es'));
    },

    /** Leídos a los que les falta el mes o la fecha entera; primero los que no tienen ni año. */
    withoutMonth: () => books.filter(book => book.status === 'Leído' && !book.finishedMonth).sort((a, b) => Boolean(a.finishedYear) - Boolean(b.finishedYear)),

    /** Páginas de una lista de libros, con cuántos no se saben y cuál es el más largo. */
    pagesOf(list) {
      const known = list.filter(book => book.pages);
      return { total: known.reduce((sum, book) => sum + book.pages, 0), unknown: list.length - known.length, longest: known.reduce((top, book) => (!top || book.pages > top.pages ? book : top), null) };
    },

    /** Años con lecturas, del más reciente al más antiguo. El actual siempre está. */
    years() {
      const years = new Set([thisYear()]);
      books.forEach(book => { if (book.status === 'Leído' && book.finishedYear) years.add(book.finishedYear); });
      return [...years].sort((a, b) => b - a);
    },

    /** period: 'all', 'undated' o un año. Dentro del año, los que no tienen mes van al final: no se sabe cuándo fue. */
    readIn(period) {
      const read = books.filter(book => book.status === 'Leído');
      if (period === 'all') return read;
      if (period === 'undated') return read.filter(book => !book.finishedYear);
      return read.filter(book => book.finishedYear === period).sort((a, b) => (a.finishedMonth ?? 13) - (b.finishedMonth ?? 13));
    },

    /** Encuentra los libros que contienen todas las palabras. Lo que está tapado no se busca, para no destripar nada. */
    search({ period, query, status, lang, sort }) {
      const words = fold(query).split(/\s+/).filter(Boolean);
      const searchable = book => fold([book.title, book.author, book.genre, book.series, book.summary,
        ...(book.meaningSpoils ? [] : [book.meaning]), ...(book.behindSpoils ? [] : [book.behind]), ...(book.opinionSpoils ? [] : [book.opinion, book.personalLesson]), ...book.quotes.filter(quote => !quote.spoils).map(quote => quote.text)].join(' '));
      const pool = period === 'all' ? books : this.readIn(period);
      const found = pool.filter(book =>
        (!status || book.status === status) && (!lang || book.lang === (lang === 'none' ? '' : lang)) &&
        (!words.length || words.every(word => searchable(book).includes(word))));
      const byTitle = (a, b) => a.title.localeCompare(b.title, 'es');
      const stamp = book => (book.finishedYear ? Number(book.finishedYear) * 100 + (book.finishedMonth ?? 0) : 0);
      const last = Number.MAX_SAFE_INTEGER; // sin el dato, al final
      const orders = {
        long: (a, b) => (b.pages ?? 0) - (a.pages ?? 0) || byTitle(a, b),
        short: (a, b) => (a.pages ?? last) - (b.pages ?? last) || byTitle(a, b),
        readers: (a, b) => (b.readers?.average ?? 0) - (a.readers?.average ?? 0) || (b.readers?.votes ?? 0) - (a.readers?.votes ?? 0) || byTitle(a, b),
        title: byTitle,
        rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || byTitle(a, b),
        date: (a, b) => stamp(b) - stamp(a) || byTitle(a, b),
      };
      return orders[sort] ? [...found].sort(orders[sort]) : found;
    },

    /** Guarda solo los campos que han cambiado: el resto queda como esté en el almacén. */
    saveReview: (id, changes) => update(({ reviews }) => ({ reviews: { ...reviews, [id]: { ...own(reviews, id), ...changes } } })),

    /** Añade la cita o, si ya existe, la cambia. Parte siempre de lo último guardado. */
    saveQuote: (id, quote) => update(({ reviews }) => {
      const review = own(reviews, id) ?? {};
      const list = Array.isArray(review.quotes) ? review.quotes : [];
      const exists = list.some(({ id: other }) => other === quote.id);
      return { reviews: { ...reviews, [id]: { ...review, quotes: exists ? list.map(other => (other.id === quote.id ? quote : other)) : [...list, quote] } } };
    }),
    removeQuote: (id, quoteId) => update(({ reviews }) => {
      const review = own(reviews, id) ?? {};
      return { reviews: { ...reviews, [id]: { ...review, quotes: (review.quotes ?? []).filter(quote => quote.id !== quoteId) } } };
    }),

    /** «Quiero leer» por el orden que se le haya dado; lo recién apuntado, al final. */
    byTurn(list) {
      const order = Array.isArray(saved.settings.wishes) ? saved.settings.wishes : [];
      const turn = book => { const at = order.indexOf(book.id); return at < 0 ? order.length : at; };
      return [...list].sort((a, b) => turn(a) - turn(b));
    },
    wanted() { return this.byTurn(books.filter(book => book.status === WANTED)); },
    setWishOrder: ids => update(({ settings }) => ({ settings: { ...settings, wishes: ids } })),

    /** Libros que se quieren leer ese año, o null si no hay reto. */
    goal: year => wholeNumber(own(saved.settings.goals ?? {}, year)),
    setGoal: (year, books) => update(({ settings }) => ({ settings: { ...settings, goals: books ? { ...settings.goals, [year]: books } : without(settings.goals ?? {}, year) } })),
    light: () => (saved.settings.light === 'dia' ? 'dia' : 'noche'),
    setLight: light => update(({ settings }) => ({ settings: { ...settings, light } })),

    /**
     * cover: undefined la deja igual, null quita la propia, una cadena la sustituye.
     * Las páginas se guardan siempre en la ficha, junto a la página por la que se va: un solo sitio.
     */
    async saveBook(id, { pages, ...fields }, cover) {
      const bookId = id ?? `propio_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      await update(({ reviews, covers, library }) => {
        const next = { ...library };
        if (seeds.has(bookId)) {
          const seed = seeds.get(bookId);
          const merged = { ...seed, ...own(library.edits, bookId), ...fields };
          const differs = key => (key.endsWith('Spoils') ? Boolean(merged[key]) !== Boolean(seed[key]) || differs(key.replace('Spoils', '')) : (merged[key] ?? '') !== (seed[key] ?? ''));
          const diff = BOOK_FIELDS.filter(differs).map(key => [key, merged[key]]);
          next.edits = { ...library.edits, [bookId]: Object.fromEntries(diff) };
        } else if (library.added.some(book => book.id === bookId)) {
          next.added = library.added.map(book => (book.id === bookId ? { ...book, ...fields } : book));
        } else {
          next.added = [...library.added, { id: bookId, ...fields }];
        }
        const changes = { library: next };
        if (pages !== undefined) changes.reviews = { ...reviews, [bookId]: { ...own(reviews, bookId), pages } };
        if (cover !== undefined) changes.covers = cover === null ? without(covers, bookId) : { ...covers, [bookId]: cover };
        return changes;
      });
      return bookId;
    },

    remove: id => update(({ reviews, covers, library }) => ({
      reviews: without(reviews, id),
      covers: without(covers, id),
      library: {
        added: library.added.filter(book => book.id !== id),
        edits: without(library.edits, id),
        deleted: seeds.has(id) ? [...new Set([...library.deleted, id])] : library.deleted,
      },
    })),

    /** Una copia completa sustituye a todo y recibe las correcciones que no llevara; una parcial se suma. */
    replaceWith: data => update(current => ({
      ...(data.library ? correct({ reviews: data.reviews, library: data.library }, data.fixes) : { reviews: { ...current.reviews, ...keepDates(data.reviews, current.reviews) } }),
      covers: data.library ? data.covers : { ...current.covers, ...data.covers },
      settings: data.settings ? { ...current.settings, goals: data.settings.goals, wishes: data.settings.wishes } : current.settings, // la luz es cosa de cada aparato
    })),
  };
})();

/* ==========================================================================
   4. COPIA DE SEGURIDAD
   ========================================================================== */

const Backup = (() => {
  const fail = message => { throw new Error(message); };
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const validId = id => /^[\w-]{1,80}$/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id);
  const isText = value => value === undefined || value === null || typeof value === 'string' || typeof value === 'number';

  function entries(value, name, check) {
    if (value === undefined) return {};
    if (!isObject(value)) fail(`La parte «${name}» de la copia no tiene el formato esperado.`);
    for (const [id, item] of Object.entries(value)) {
      if (!validId(id) || !check(item)) fail(`La parte «${name}» de la copia tiene datos dañados.`);
    }
    return value;
  }

  const validQuote = quote => isObject(quote) && validId(String(quote.id)) && typeof quote.text === 'string' && isText(quote.page) && (quote.spoils === undefined || typeof quote.spoils === 'boolean');
  const validReview = review => isObject(review) &&
    ['opinion', 'personalLesson', 'finishedYear', 'finishedMonth'].every(key => isText(review[key])) &&
    ['page', 'pages'].every(key => isText(review[key])) &&
    (review.quotes === undefined || (Array.isArray(review.quotes) && review.quotes.every(validQuote))) &&
    (review.opinionSpoils === undefined || typeof review.opinionSpoils === 'boolean') &&
    (review.rating === undefined || review.rating === null || review.rating === '' || (Number(review.rating) >= 0 && Number(review.rating) <= 10));
  const validCover = cover => typeof cover === 'string' && /^data:image\/(jpeg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/.test(cover);

  function pickBookFields(source, complete) {
    if (!isObject(source)) fail('Uno de los libros de la copia está dañado.');
    const book = {};
    for (const key of Library.BOOK_FIELDS) {
      const value = source[key];
      if (value === undefined) continue;
      if (key.endsWith('Spoils')) book[key] = value === true;
      else if (key === 'progress') book[key] = Number(value) > 0 && Number(value) <= 100 ? Number(value) : null;
      else if (typeof value === 'string') book[key] = value;
      else fail('Uno de los libros de la copia tiene datos dañados.');
    }
    if (complete && !book.title) fail('Hay un libro sin título en la copia.');
    if (book.status !== undefined && !Library.STATUSES.includes(book.status)) fail('Hay un libro con un estado desconocido en la copia.');
    return complete ? { author: '', genre: 'Otros', status: 'Leído', lang: '', series: '', summary: '', spoiler: '', meaning: '', refs: '', ...book } : book;
  }

  function parseLibrary(library) {
    if (library === undefined) return null;
    if (!isObject(library) || !Array.isArray(library.added) || !isObject(library.edits) || !Array.isArray(library.deleted)) fail('La lista de libros de la copia está dañada.');
    const added = library.added.map(book => (validId(String(book?.id)) ? { id: String(book.id), ...pickBookFields(book, true) } : fail('Hay un libro sin identificar en la copia.')));
    if (new Set(added.map(book => book.id)).size !== added.length) fail('La copia tiene libros repetidos.');
    entries(library.edits, 'cambios', isObject);
    if (!library.deleted.every(id => typeof id === 'string' && validId(id))) fail('La lista de libros de la copia está dañada.');
    return { added, edits: Object.fromEntries(Object.entries(library.edits).map(([id, edit]) => [id, pickBookFields(edit, false)])), deleted: library.deleted };
  }

  /** Las copias anteriores no traen ajustes: entonces se conservan los de aquí. */
  function parseSettings(settings) {
    if (settings === undefined) return null;
    const goals = settings?.goals ?? {};
    if (!isObject(settings) || !isObject(goals) || !Object.entries(goals).every(([year, books]) => isYear(year) && Number.isInteger(books) && books > 0 && books <= 999)) fail('Los retos de lectura de la copia están dañados.');
    const wishes = settings.wishes ?? [];
    if (!Array.isArray(wishes) || !wishes.every(id => typeof id === 'string' && validId(id))) fail('El orden de «Quiero leer» de la copia está dañado.');
    return { goals, wishes };
  }

  return {
    create: () => JSON.stringify({ version: 5, exportedAt: new Date().toISOString(), ...Library.snapshot() }),

    /** Comprueba la copia entera antes de tocar nada. Acepta también la versión 3 (solo notas y portadas). */
    parse(text) {
      let data;
      try { data = JSON.parse(text); } catch { fail('El archivo no es una copia de esta biblioteca.'); }
      if (!isObject(data) || !(data.reviews || data.covers || data.library)) fail('El archivo no es una copia de esta biblioteca.');
      return { reviews: entries(data.reviews, 'notas', validReview), covers: entries(data.covers, 'portadas', validCover), library: parseLibrary(data.library), settings: parseSettings(data.settings), fixes: Array.isArray(data.settings?.fixes) ? data.settings.fixes : [] };
    },
  };
})();

/* ==========================================================================
   5. PORTADAS
   ========================================================================== */

const Covers = (() => {
  const CLOTH = {
    'Fantasía': ['#274a79', '#0f233f', '✦'], 'Ciencia ficción': ['#1c6d73', '#10253f', '◌'], 'Clásicos': ['#916642', '#382722', '❦'],
    'Misterio / ficción histórica': ['#5f496f', '#1f2a3d', '✧'], 'Thriller': ['#7b4a54', '#1e2933', '◈'], 'Terror / distopía': ['#7a2d42', '#261823', '☾'],
    'Desarrollo personal': ['#8a603f', '#4b3d49', '✺'], 'Finanzas': ['#456a43', '#18362f', '¤'], 'Negocios / marketing': ['#8f5c39', '#3a3340', '✎'],
    'Psicología': ['#75688f', '#2d2a39', '◎'], 'Tecnología': ['#35708a', '#163142', '⌘'],
  };
  const measured = new Map(); // colores y proporción de las portadas del usuario

  const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const toHex = rgb => `#${rgb.map(c => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
  const vividness = rgb => { const max = Math.max(...rgb); return max ? ((max - Math.min(...rgb)) / max) * (.25 + Math.min(max / 255, .8)) : 0; };

  const urls = new Map(); // portada incrustada → dirección corta, para no repetir kilobytes en cada etiqueta
  const drawn = new Map(); // cubiertas de tela ya dibujadas
  function shortUrl(src) {
    if (!urls.has(src)) {
      const [meta, data] = src.split(',');
      const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0));
      urls.set(src, URL.createObjectURL(new Blob([bytes], { type: meta.slice(5, meta.indexOf(';')) })));
    }
    return urls.get(src);
  }

  async function decode(src) {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  }

  function measure(image) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 24, height: 36 });
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, 24, 36);
    const { data } = context.getImageData(0, 0, 24, 36);
    const pixels = Array.from({ length: 24 * 36 }, (_, i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]);
    const edge = pixels.filter((_, i) => i % 24 < 2);
    const spine = [0, 1, 2].map(c => edge.reduce((sum, p) => sum + p[c], 0) / edge.length);
    const accent = pixels.reduce((best, p) => (vividness(p) > vividness(best) ? p : best));
    return { ratio: Math.min(1.1, Math.max(.45, image.naturalWidth / image.naturalHeight)), spine: toHex(spine), accent: toHex(accent) };
  }

  async function remember(src) {
    if (!measured.has(src)) {
      try { measured.set(src, measure(await decode(src))); } catch { measured.set(src, null); }
    }
  }

  function look(book) {
    const userSrc = Library.userCover(book.id);
    const userLook = userSrc && measured.get(userSrc);
    if (userLook) return { src: userSrc, ...userLook };
    if (Object.hasOwn(SEED_COVERS, book.id)) return SEED_COVERS[book.id];
    const [c1] = CLOTH[book.genre] ?? ['#6b4a3c'];
    return { src: null, ratio: .66, spine: c1, accent: '#dcb56e' };
  }

  /** Variables CSS con las que se tiñen cubierta y ficha. */
  /** Tono y viveza (OKLCH) de un color. */
  function tone(hex) {
    const [r, g, b] = channels(hex).map(value => { const v = value / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    const [l, m, s] = [.4122 * r + .5363 * g + .0515 * b, .2119 * r + .6807 * g + .1074 * b, .0883 * r + .2817 * g + .6300 * b].map(Math.cbrt);
    const [x, y] = [1.9780 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
    return { hue: (Math.atan2(y, x) * 180 / Math.PI + 360) % 360, chroma: Math.hypot(x, y) };
  }
  /** Color de las páginas. El amarillo oscurecido se vuelve verde oliva: si la portada tiene otro color se usa ese, y si no, se lleva al ámbar. */
  function ink(book) {
    const { spine, accent } = look(book);
    const isYellow = ({ hue }) => hue > 62 && hue < 115;
    let glow = vividness(channels(accent)) > vividness(channels(spine)) ? accent : spine;
    const other = glow === accent ? spine : accent;
    if (isYellow(tone(glow)) && !isYellow(tone(other)) && tone(other).chroma > .035) glow = other;
    const { hue } = tone(glow);
    return `--glow:${glow};--tono:${(isYellow({ hue }) ? 62 + (hue - 62) * .08 : hue).toFixed(1)}`;
  }
  function vars(book) {
    const { ratio, spine, accent } = look(book);
    const glow = vividness(channels(accent)) > vividness(channels(spine)) ? accent : spine;
    return `--ratio:${ratio};--spine:${spine};--accent:${accent};--glow:${glow}`;
  }

  return {
    vars, ink, look,
    url: shortUrl,
    prepare: () => Promise.all(Library.userCovers().map(([, src]) => remember(src))),
    hasOriginal: id => Object.hasOwn(SEED_COVERS, id),

    jacket(book, src = look(book).src) {
      const [c1, c2, icon] = CLOTH[book.genre] ?? ['#6b4a3c', '#27221f', '❦'];
      return html`<span class="jacket">${src
        ? html`<img src="${shortUrl(src)}" alt="" decoding="async" draggable="false">`
        : html`<span class="cloth" style="--c1:${c1};--c2:${c2}"><b>${book.title}</b><i>${icon}</i><span>${book.author}</span></span>`}</span>`;
    },

    /** La cubierta como imagen, para el mundo del libro. Sin portada se dibuja la misma tela que en el estante. */
    picture(book) {
      const { src } = look(book);
      if (src) return shortUrl(src);
      const key = `${book.genre}|${book.title}|${book.author}`;
      if (!drawn.has(key)) {
        const [c1, c2] = CLOTH[book.genre] ?? ['#6b4a3c', '#27221f'];
        const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 606 });
        const pen = canvas.getContext('2d');
        const cloth = pen.createLinearGradient(0, 0, 400, 606);
        cloth.addColorStop(0, c1); cloth.addColorStop(1, c2);
        pen.fillStyle = cloth; pen.fillRect(0, 0, 400, 606);
        pen.strokeStyle = '#ffffff59'; pen.lineWidth = 3; pen.strokeRect(22, 22, 356, 562);
        pen.fillStyle = '#fff6e4'; pen.textAlign = 'center';
        const write = (text, size, top, most) => {
          pen.font = `600 ${size}px "Ibarra Real Nova", serif`;
          const lines = [''];
          text.split(/\s+/).forEach(word => { const line = `${lines.at(-1)} ${word}`.trim(); if (lines.at(-1) && pen.measureText(line).width > 310) lines.push(word); else lines[lines.length - 1] = line; });
          lines.slice(0, most).forEach((line, i) => pen.fillText(line, 200, top + i * size * 1.08, 310));
        };
        write(book.title, book.title.length > 40 ? 38 : 52, 130, 8);
        write(book.author, 26, 530, 2);
        drawn.set(key, canvas.toDataURL('image/webp', .9));
      }
      return drawn.get(key);
    },

    /** Reduce la foto a un tamaño razonable antes de guardarla. */
    async shrink(file) {
      const url = URL.createObjectURL(file);
      try {
        const image = await decode(url);
        const scale = Math.min(1, 440 / image.naturalWidth, 760 / image.naturalHeight);
        const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(image.naturalWidth * scale)), height: Math.max(1, Math.round(image.naturalHeight * scale)) });
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const src = canvas.toDataURL('image/jpeg', .8);
        await remember(src);
        return src;
      } catch (cause) {
        throw new Error('No se puede leer esa imagen. Prueba con un archivo JPG, PNG o WebP.', { cause });
      } finally {
        URL.revokeObjectURL(url);
      }
    },
  };
})();

@@SPINES@@@@CAT@@@@TOUCH@@/* ==========================================================================
   6. INTERFAZ: AVISOS
   ========================================================================== */

const Notice = (() => {
  let timer;
  return {
    /** El aviso se coloca dentro del diálogo abierto: fuera quedaría tapado. */
    toast(message, isError = false, time = isError ? 9000 : 3500) {
      $('.toast')?.remove();
      clearTimeout(timer);
      const toast = Object.assign(document.createElement('p'), { className: `toast ${isError ? 'is-error' : ''}` });
      toast.setAttribute('role', isError ? 'alert' : 'status');
      ($$('dialog[open]:not(#world)').at(-1) ?? $('#world[open]') ?? document.body).append(toast);
      toast.textContent = message;
      timer = setTimeout(() => toast.remove(), time);
    },

    ask({ title, body, action, danger = false }) {
      const dialog = $('#ask');
      dialog.innerHTML = html`<form method="dialog"><h2 id="ask-title">${title}</h2><p>${body}</p><div class="actions">
        <button class="btn" value="no" autofocus>Cancelar</button><button class="btn ${danger ? 'btn--danger' : 'btn--brass'}" value="yes">${action}</button></div></form>`;
      dialog.returnValue = '';
      dialog.showModal();
      return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true }));
    },
  };
})();

@@SHELF@@