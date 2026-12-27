/* ==========================================================================
   20. INTERFAZ: LA BIBLIOTECA EN EL TELÉFONO
   Cinco destinos al alcance del pulgar. Cada pestaña se construye la primera
   vez que se abre, recuerda por dónde iba y solo se rehace si algo ha cambiado.
   ========================================================================== */

const Phone = (() => {
  const root = $('#phone');
  const view = name => $(`#view-${name}`);
  const FRESH = { period: 'all', query: '', lang: '', status: '', sort: '' };
  const SCREENFUL = 12; // carteles que se pintan de golpe; el resto, al acercarse
  const HAPPY_GREEN = { wall: '#14312a', day: '#dfe6cf', light: '#ffd98c' };

  let tab = 'libros';
  let filters = { ...FRESH };
  let category = 'todos';
  let year = null;           // año que se ve en «Año»
  let listed = [];           // páginas de «Libros» que hay ahora
  let shelfKey = '';         // qué libros enseña la balda de la entrada
  const stale = new Set(['libros', 'quiero', 'diario', 'ano']);
  const scrolls = {};

  /* ---- Portadas que esperan su turno ---- */

  const dress = slot => { slot.outerHTML = Covers.jacket(Library.find(slot.dataset.jacket)).text; };
  const wardrobe = !('IntersectionObserver' in window) ? null : new IntersectionObserver(entries => entries.filter(entry => entry.isIntersecting).forEach(({ target }) => {
    wardrobe.unobserve(target);
    if (target.isConnected && Library.find(target.dataset.jacket)) dress(target);
  }), { rootMargin: '900px 0px' });
  const watch = container => $$('[data-jacket]', container).forEach(slot => (wardrobe ? wardrobe.observe(slot) : dress(slot)));
  const jacket = (book, now) => (now ? Covers.jacket(book) : html`<span class="jacket" data-jacket="${book.id}"></span>`);

  /* ---- Cartel ---- */

  const under = book => {
    if (['long', 'short'].includes(filters.sort)) return book.pages ? `${amount(book.pages)} pág.` : 'Sin páginas';
    if (filters.sort === 'readers') return book.readers ? html`${Stars.readers(book.readers)}${Scores.isWeak(book.readers) && ' (pocos)'}` : 'Sin datos';
    if (book.rating !== null) return Stars.show(book.rating);
    return ['En curso', 'Dejado a medias'].includes(book.status) && book.progress ? `${book.progress} %` : '';
  };
  const spoken = book => [`${book.title}${book.author && `, de ${book.author}`}`, Languages.isTagged(book.lang) && Languages.read(book.lang, book.status),
    book.rating !== null && `Mi nota: ${Stars.say(book.rating)}`, book.status === 'Dejado a medias' && 'A medias'].filter(Boolean).join('. ');
  const poster = (book, i) => html`<li style="${Covers.vars(book)}"><button type="button" class="poster" data-open="${book.id}" data-spot="shelf:${book.id}" aria-label="${spoken(book)}">
    <span class="cover">${Languages.tab(book.lang)}${book.status === 'Dejado a medias' && html`<span class="ribbon" aria-hidden="true"></span>`}${jacket(book, i < SCREENFUL)}</span></button><span class="under" aria-hidden="true">${under(book)}</span></li>`;
  /** Lo empezado y lo dejado: pocos libros y de cada uno importa por dónde se iba. */
  const where = book => (book.page ? `Página ${amount(book.page)}${book.pages ? ` de ${amount(book.pages)}` : ''}` : book.progress ? `${book.progress} %` : '');
  const rows = (books, from = 0) => html`<ul class="rows">${books.map((book, i) => html`<li style="${Covers.vars(book)}"><button type="button" class="row-book" data-open="${book.id}" data-spot="shelf:${book.id}" aria-label="${[spoken(book), where(book)].filter(Boolean).join('. ')}">
      <span class="cover">${jacket(book, from + i < SCREENFUL)}</span><span class="what"><b>${book.title}</b><span>${book.author}${Languages.isTagged(book.lang) && html` <i class="tongue">${Languages.short(book.lang)}</i>`}</span>
      ${where(book) && html`<span class="far"><i style="--va:${(book.progress ?? 0) / 100}" aria-hidden="true"></i>${where(book)}</span>`}</span></button></li>`)}</ul>`;
  const grid = (books, from = 0, object = '') => html`<ul class="posters ${!books.some(book => under(book)) && 'bare'}" data-object="${object}">${books.map((book, i) => poster(book, from + i))}</ul>`;

  /** La última balda no se queda a medias: un objeto ocupa el sitio de los libros que aún no están. */
  const leaning = html`<svg class="object books" viewBox="0 0 120 160" aria-hidden="true"><path class="b1" d="M8 142h96v18H8Z"/><path class="b2" d="M16 126h82v16H16Z"/><path class="b3" d="M12 106h88v20H12Z"/><path class="foil" d="M20 142h4v18h-4ZM30 126h3v16h-3ZM88 126h3v16h-3ZM24 106h4v20h-4Z"/></svg>`;
  function fillGaps(place) {
    $$('.posters', place).forEach(list => {
      $('.rest', list)?.remove();
      const columns = getComputedStyle(list).gridTemplateColumns.split(' ').length;
      const gap = (columns - (list.children.length % columns)) % columns;
      if (!gap) return;
      list.insertAdjacentHTML('beforeend', html`<li class="rest" aria-hidden="true" style="grid-column:span ${gap}">${gap > 1 && leaning}${Scenery.object({ sceneId: list.dataset.object })}</li>`.text);
    });
  }

  /* ---- Libros ---- */

  const isFiltered = () => Object.entries(FRESH).some(([key, value]) => filters[key] !== value);
  const narrows = () => isFiltered() && Object.keys(FRESH).some(key => key !== 'sort' && filters[key] !== FRESH[key]);
  const found = () => Library.search(filters);

  /** «Todos» y, detrás, una página por categoría. Lo empezado y lo dejado van siempre aparte. */
  function pages() {
    const sections = Shelf.sectionsFor(found(), true, Boolean(filters.sort)).filter(section => section.kind !== 'wanted' || (narrows() && section.books.length));
    return [{ id: 'todos', name: 'Todos', ...HAPPY_GREEN, books: [], sections }, ...sections];
  }

  const chips = () => {
    const names = { long: 'Los más largos', short: 'Los más cortos', readers: 'Por lectores', rating: 'Por mi nota', title: 'De la A a la Z', date: 'Más recientes' };
    const active = [['query', filters.query.trim() && `«${filters.query.trim()}»`], ['period', filters.period !== 'all' && (filters.period === 'undated' ? 'Sin fecha' : filters.period)], ['lang', filters.lang && Languages.name(filters.lang === 'none' ? '' : filters.lang)], ['status', filters.status && Library.statusName(filters.status)], ['sort', names[filters.sort]]].filter(([, label]) => label);
    return active.length > 0 && html`<ul class="chips" aria-label="Filtros puestos">${active.map(([key, label]) => html`<li><button type="button" data-unfilter="${key}" aria-label="Quitar: ${label}">${label} ${icon('close')}</button></li>`)}</ul>`;
  };

  const isStarted = kind => ['reading', 'half'].includes(kind);
  function panel(page) {
    if (page.id !== 'todos') {
      const sum = Library.pagesOf(page.books).total;
      return html`<header class="scene-head">${Scenery.niche(page)}<div><h2 tabindex="-1">${page.name}</h2><p>${plural(page.books.length, 'libro', 'libros')}${page.kind === 'half' ? ' sin terminar' : page.kind === 'category' && sum ? `, ${amount(sum)} páginas` : ''}</p></div></header>${isStarted(page.kind) ? rows(page.books) : grid(page.books, 0, page.sceneId)}`;
    }
    if (!page.sections.length) return html`<div class="nothing"><p>Ningún libro encaja con estos filtros.</p><button class="btn" type="button" data-action="reset">Quitar los filtros</button></div>`;
    let shown = 0;
    const block = (id, title, books, draw = grid) => { const from = shown; shown += books.length; return books.length > 0 && html`<section aria-labelledby="${id}"><h2 class="${id === 'g-leidos' && 'sr-only'}" id="${id}">${title}</h2>${draw(books, from, 'fantasia')}</section>`; };
    const of = kind => page.sections.filter(section => section.kind === kind).flatMap(section => section.books);
    // En «Todos» manda el orden elegido, sin partirlo por categorías.
    const read = filters.sort ? found().filter(Library.isRead) : of('category');
    return html`${block('g-leyendo', 'Leyendo ahora', of('reading'), rows)}${block('g-leidos', 'Leídos', read)}${block('g-medias', 'A medias', of('half'), rows)}${block('g-quiero', 'Quiero leer', of('wanted'))}`;
  }

  /** La balda de la entrada, en pequeño. Es adorno: los mismos libros están justo debajo. */
  function fillShelf() {
    const list = $('.mini-shelf ul', root);
    if (!list || !Spines.ready) return;
    const books = Library.readIn(filters.period);
    const key = books.map(book => `${book.id}${book.title}${book.pages}`).join();
    if (key === shelfKey && list.children.length) return;
    shelfKey = key;
    list.replaceChildren();
    const add = start => {
      if (shelfKey !== key || !list.isConnected) return;
      list.insertAdjacentHTML('beforeend', html`${books.slice(start, start + 5).map(book => html`<li style="${Spines.vars(book)}" data-open="${book.id}">${Spines.skin(book)}</li>`)}`.text);
      if (start + 5 < books.length) whenIdle(() => add(start + 5));
    };
    add(0);
  }

  function renderBooks() {
    const place = view('libros');
    listed = pages();
    const list = listed;
    if (!list.some(({ id }) => id === category)) category = 'todos';
    const page = list.find(({ id }) => id === category);
    const read = Library.readIn(filters.period);
    const { total, unknown } = Library.pagesOf(read);
    if (!place.firstElementChild) {
      place.innerHTML = html`<header class="top"><p class="brand"><svg viewBox="0 0 32 32" aria-hidden="true">${new Markup($('.lobby .brand svg').innerHTML)}</svg>Mi biblioteca</p>
          <div><button class="round" type="button" data-action="light" data-light-switch></button><button class="round" type="button" data-action="find" id="find" aria-label="Buscar y filtrar">${icon('search')}</button></div></header>
        <div class="sum"><h1></h1><p></p></div>
        <div class="mini-shelf" data-scroller><ul aria-hidden="true" data-list="balda"></ul></div>
        <div class="chips-holder"></div>
        <nav class="strip" aria-label="Categorías"><ul data-scroller></ul><button class="all" type="button" data-action="cats" id="all-cats" aria-label="Ver todas las categorías">${icon('grid')}</button></nav>
        <div class="panel" id="panel"></div>`;
      Light.label();
      Gestures.follow($('.panel', place), swipe);
    }
    $('h1', place).textContent = `${plural(read.length, 'libro leído', 'libros leídos')}${['all', 'undated'].includes(filters.period) ? '' : ` en ${filters.period}`}`;
    $('.sum p', place).textContent = total ? `${amount(total)} páginas${unknown ? `, sin contar ${plural(unknown, 'libro', 'libros')}` : ''}` : '';
    $('.chips-holder', place).innerHTML = html`${chips()}`;
    $('#find').classList.toggle('is-on', isFiltered());
    $('#find').setAttribute('aria-label', isFiltered() ? 'Buscar y filtrar. Hay filtros puestos' : 'Buscar y filtrar');
    $('.strip ul', place).innerHTML = html`${list.map(({ id, name, short = name, light, books, sections }) => html`<li><button type="button" data-category="${id}" style="--light:${light}" ${id === category && 'aria-current=true'}>${short} <small>${sections ? sections.reduce((sum, section) => sum + section.books.length, 0) : books.length}</small></button></li>`)}`;
    paintPanel(page);
    centre(false);
    whenIdle(fillShelf);
  }

  function paintPanel(page) {
    const holder = $('#panel');
    view('libros').setAttribute('style', `--wall:${page.wall};--day:${page.day};--light:${page.light}`);
    holder.dataset.list = page.id;
    holder.innerHTML = html`${panel(page)}`;
    watch(holder);
    fillGaps(holder);
  }

  function centre(smooth = true) {
    const list = $('.strip ul', root);
    const current = $('[aria-current]', list);
    if (current) list.scrollTo({ left: current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2, behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
  }

  /** direction: hacia dónde entra la página nueva; 0 si se ha pulsado su nombre. */
  function goTo(id, direction = 0, from = 0) {
    const list = listed;
    const next = list.find(page => page.id === id);
    if (!next) return;
    const side = direction || Math.sign(list.indexOf(next) - list.findIndex(page => page.id === category));
    category = id;
    $$('[data-category]', root).forEach(button => (button.dataset.category === id ? button.setAttribute('aria-current', 'true') : button.removeAttribute('aria-current')));
    paintPanel(next);
    const strip = $('.strip', root);
    // La categoría empieza por su principio, justo debajo de la tira; «Todos» no mueve nada si aún se ve la entrada.
    const start = $('#panel').offsetTop - strip.offsetHeight;
    if (scrollY > start) scrollTo({ top: start, behavior: 'instant' });
    else if (id !== 'todos') scrollTo({ top: start, behavior: reducedMotion() ? 'instant' : 'smooth' });
    centre();
    if (side && !reducedMotion()) $('#panel').animate({ transform: [`translateX(${from || side * innerWidth * .5}px)`, 'none'], opacity: [.3, 1] }, { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  const neighbour = step => listed[listed.findIndex(page => page.id === category) + step];
  const swipe = {
    accept: axis => axis === 'x',
    move(axis, dx) { $('#panel').style.transform = `translateX(${neighbour(dx < 0 ? 1 : -1) ? dx * .85 : dx * .2}px)`; },
    end(axis, dx, speed) {
      const holder = $('#panel');
      const next = Gestures.passed(dx, speed, 70) && neighbour(dx < 0 ? 1 : -1);
      holder.style.transform = '';
      if (next) { buzz(8); goTo(next.id, dx < 0 ? 1 : -1, (dx < 0 ? 1 : -1) * innerWidth * .6); }
      else if (dx && !reducedMotion()) holder.animate({ transform: [`translateX(${dx * .3}px)`, 'none'] }, { duration: 200, easing: 'ease-out' });
    },
  };

  /* ---- Quiero leer ---- */

  function renderWishes() {
    const place = view('quiero');
    const books = Library.wanted();
    const typed = $('#wish', place)?.elements.title.value ?? '';
    const typing = $('#wish', place)?.contains(document.activeElement);
    place.setAttribute('style', '--wall:#2f3f4a;--day:#c8d8e0;--light:#cfe0ea');
    place.innerHTML = html`<header class="plain-head"><h1 tabindex="-1">Quiero leer</h1><p>${books.length ? `${plural(books.length, 'libro', 'libros')} esperando turno` : ''}</p></header>
      ${!books.length && html`<div class="invite"><div class="niche">${Scenery.niche({ sceneId: '', name: '?' })}</div><p>¿Qué libro te han recomendado últimamente? Apúntalo antes de que se te olvide: con el título basta.</p></div>`}
      <form class="wish-form" id="wish"><input class="field" name="title" aria-label="Título del libro que quiero leer" placeholder="Título del libro" autocomplete="off" enterkeyhint="done"><button class="btn btn--brass">Apuntar</button></form>
      ${books.length > 1 && html`<div class="wish-tools"><button class="btn" type="button" data-action="draw">Sorpréndeme</button><button class="btn btn--link" type="button" data-action="arrange">Cambiar el orden</button></div>`}
      <div data-list="quiero">${books.length > 0 && grid(books)}</div>`;
    watch(place);
    fillGaps(place);
    $('#wish', place).elements.title.value = typed;
    if (typing) $('#wish', place).elements.title.focus({ preventScroll: true });
  }

  /* ---- Diario ---- */

  const opinion = book => {
    const text = book.opinion || book.personalLesson;
    if (!text) return '';
    return book.opinionSpoils ? html`<p class="kept"><span class="dot" aria-hidden="true"></span>Opinión tapada</p>` : html`<p class="excerpt">${text}</p>`;
  };
  const entry = (book, i, monthless) => html`<li style="${Covers.vars(book)}"><button type="button" class="entry" data-open="${book.id}" data-spot="diary:${book.id}"><span class="thumb">${jacket(book, i < 7)}</span>
      <span class="what"><b>${book.title}</b><span>${book.author}${monthless && book.rating !== null && html` <strong><span class="sr-only">Mi nota: </span>${Stars.show(book.rating)}</strong>`}</span>${opinion(book)}</span>${!monthless && book.rating !== null && html`<span class="mark"><span class="sr-only">Mi nota: </span>${Stars.show(book.rating)}</span>`}</button>
      ${monthless && html`<label class="add-month"><span aria-hidden="true">Mes</span><select data-month="${book.id}" aria-label="Mes en que terminé ${book.title}"><option value="">Mes</option>${MONTHS.map((month, m) => html`<option value="${m + 1}">${month}</option>`)}</select></label>`}</li>`;

  function renderDiary() {
    const place = view('diario');
    let i = 0;
    const group = (title, books, monthless) => books.length > 0 && html`<section class="month"><h3>${title} <small>${books.length}</small></h3><ul>${books.map(book => entry(book, i++, monthless))}</ul></section>`;
    const years = Library.years().map(name => [name, Library.readIn(name)]).filter(([, books]) => books.length);
    const undated = Library.readIn('undated');
    place.setAttribute('style', '--wall:#3d2a1c;--day:#eadfc6;--light:#f0c878');
    place.innerHTML = html`<header class="plain-head"><h1 tabindex="-1">Diario</h1><p>Lo que he ido terminando</p></header><div data-list="diario">
      ${years.map(([name, books]) => html`<h2 class="year">${name} <small>${plural(books.length, 'libro', 'libros')}${Library.pagesOf(books).total ? `, ${amount(Library.pagesOf(books).total)} páginas` : ''}</small></h2>
        ${[...MONTHS.keys()].reverse().map(m => group(MONTHS[m][0].toUpperCase() + MONTHS[m].slice(1), books.filter(book => book.finishedMonth === m + 1)))}
        ${group(`${name}, sin mes`, books.filter(book => !book.finishedMonth), true)}`)}
      ${undated.length > 0 && html`<h2 class="year">Sin fecha</h2>${group('Sin año anotado', undated)}<p><button class="btn" type="button" data-action="dates">Ponerles fecha</button></p>`}
      ${!years.length && !undated.length && html`<div class="nothing"><p>Cuando termines un libro aparecerá aquí, con su mes.</p></div>`}</div>`;
    watch(place);
  }

  async function setMonth(select) {
    const { month: id } = select.dataset;
    const month = Number(select.value);
    if (!month) return;
    const next = select.closest('li').nextElementSibling?.querySelector('select')?.dataset.month;
    try {
      await Library.saveReview(id, { finishedMonth: String(month) });
      buzz(12);
      const { scrollY: before } = window;
      Phone.refresh();
      scrollTo({ top: before, behavior: 'instant' });
      ($(`[data-month="${CSS.escape(next ?? '')}"]`) ?? $('h1', view('diario'))).focus({ preventScroll: true });
      Notice.toast(`«${Library.find(id).title}», en ${MONTHS[month - 1]}`);
    } catch (error) { select.value = ''; Notice.toast(error.message, true); }
  }

  /* ---- Año ---- */

  function renderYear() {
    const place = view('ano');
    const years = Library.years();
    if (!years.includes(year)) year = years[0];
    const books = Library.readIn(year);
    const { total, unknown, longest } = Library.pagesOf(books);
    const goal = year === thisYear() && Library.goal(year);
    const quote = Corner.quote();
    const months = MONTHS.map((name, m) => [name, books.filter(book => book.finishedMonth === m + 1).length]);
    const most = Math.max(...months.map(([, n]) => n));
    place.setAttribute('style', '--wall:#14312a;--day:#dfe6cf;--light:#ffd98c');
    place.innerHTML = html`<header class="plain-head"><h1 tabindex="-1">${year}</h1>${years.length > 1 && html`<div class="years" role="group" aria-label="Año">${years.map(name => html`<button type="button" data-year="${name}" aria-pressed="${String(name === year)}">${name}</button>`)}</div>`}</header>
      <dl class="figures"><div><dt>${books.length === 1 ? 'libro leído' : 'libros leídos'}</dt><dd>${books.length}</dd></div><div><dt>páginas</dt><dd>${amount(total)}</dd></div></dl>
      ${unknown > 0 && html`<p class="aside-note">Sin contar ${plural(unknown, 'libro', 'libros')} sin páginas anotadas.</p>`}
      ${longest && books.length > 1 && html`<p class="longest">El más largo: <button type="button" data-open="${longest.id}" data-spot="ano:${longest.id}">${longest.title}</button>, ${amount(longest.pages)} páginas.</p>`}
      <button class="retro" type="button" data-action="recap" id="open-recap"><span class="retro-covers" aria-hidden="true">${books.slice(-6).map((book, i) => html`<i style="${Covers.vars(book)};--n:${i}">${Covers.jacket(book)}</i>`)}</span><span class="retro-text"><b>Tu ${year} en libros</b><span>Verlo en un minuto</span></span>${icon('right')}</button>
      ${most > 0 && html`<ol class="bars" aria-label="Libros por mes">${months.map(([name, n]) => html`<li style="--alto:${n / most}"><i aria-hidden="true">${n || ''}</i><span aria-hidden="true">${name[0].toUpperCase()}</span><span class="sr-only">${name}: ${n}</span></li>`)}</ol>`}
      ${year === thisYear() && html`<section class="goal-box" aria-label="Reto de lectura">${goal ? Corner.goalMarkup(year, goal) : html`<p>¿Cuántos libros te gustaría leer en ${year}?</p>`}<button class="btn btn--link" type="button" data-action="goal" id="open-goal">${goal ? 'Cambiar el reto' : 'Ponerme un reto'}</button></section>`}
      ${quote && Corner.quoteMarkup(quote)}
      <footer class="care"><p>Tus notas se guardan solo en este navegador. Descarga una copia de vez en cuando.</p><button class="btn" type="button" data-action="backup">Copia de seguridad</button><button class="btn btn--link" type="button" data-action="dates">Fechas de lectura</button><p class="version">${$('#version').textContent}</p></footer>`;
  }

  /* ---- Pestañas ---- */

  const RENDER = { libros: renderBooks, quiero: renderWishes, diario: renderDiary, ano: renderYear };

  function draw() {
    if (!stale.has(tab)) return;
    stale.delete(tab);
    RENDER[tab]();
  }

  function show(next, { focus = false } = {}) {
    if (next === tab && !stale.has(tab) && !view(tab).hidden) {
      // Volver a pulsar la pestaña en la que se está lleva arriba, como en cualquier aplicación.
      scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
      return;
    }
    scrolls[tab] = scrollY;
    tab = next;
    Object.keys(RENDER).forEach(name => { view(name).hidden = name !== tab; });
    $$('#tabs [data-tab]').forEach(button => (button.dataset.tab === tab ? button.setAttribute('aria-current', 'page') : button.removeAttribute('aria-current')));
    draw();
    if (tab === 'libros') centre(false);
    scrollTo({ top: scrolls[tab] ?? 0, behavior: 'instant' });
    if (focus) $('h1', view(tab)).focus({ preventScroll: true });
    if (!reducedMotion()) view(tab).animate({ opacity: [.2, 1] }, { duration: 160 });
  }

  function setFilters(changes) {
    filters = { ...filters, ...changes };
    category = 'todos';
    stale.add('libros');
    if (tab === 'libros') { draw(); scrollTo({ top: 0, behavior: 'instant' }); }
  }

  root.addEventListener('click', event => {
    const target = event.target.closest('[data-category], [data-unfilter], [data-year]');
    if (!target) return;
    const { category: id, unfilter, year: name } = target.dataset;
    if (id) goTo(id);
    if (unfilter) { setFilters({ [unfilter]: FRESH[unfilter] }); $('#find').focus({ preventScroll: true }); }
    if (name) { year = name; renderYear(); $(`[data-year="${name}"]`).focus({ preventScroll: true }); }
  });
  let width = innerWidth;
  addEventListener('resize', () => { if (!Layout.phone || width === innerWidth) return; width = innerWidth; fillGaps(root); });
  root.addEventListener('change', event => { if (event.target.matches('[data-month]')) setMonth(event.target); });
  root.addEventListener('submit', event => { event.preventDefault(); if (event.target.id === 'wish') Wishes.add(event.target); });
  $('#tabs').addEventListener('click', event => { const button = event.target.closest('[data-tab]'); if (button) show(button.dataset.tab); });

  return {
    FRESH, setFilters, show,
    get tab() { return tab; },
    get pages() { return listed; },
    get category() { return category; },
    get year() { return year; },
    get filters() { return filters; },
    /** Algo ha cambiado: se rehace lo que se ve y lo demás cuando se abra. */
    refresh() {
      Object.keys(RENDER).forEach(name => stale.add(name));
      const { scrollY: before } = window;
      Object.keys(RENDER).forEach(name => { view(name).hidden = name !== tab; });
      draw();
      scrollTo({ top: before, behavior: 'instant' });
    },
    /** Los lomos se miden con su letra: llegan un instante después que las portadas. */
    fontsReady() { shelfKey = ''; fillShelf(); },
    clear() { Object.keys(RENDER).forEach(name => { view(name).replaceChildren(); stale.add(name); }); shelfKey = ''; },
    reset() { filters = { ...FRESH }; category = 'todos'; this.refresh(); },
    goTo,
    openCategory(id) { show('libros'); goTo(id); $('#panel h2')?.focus({ preventScroll: true }); },
  };
})();

/** Todas las categorías de un vistazo, para no tener que recorrer la tira. */
const Cats = (() => {
  const dialog = $('#cats');
  async function close(from) { await Gestures.lower(dialog, from); if (dialog.open) dialog.close(); }
  dialog.addEventListener('click', event => {
    const button = event.target.closest('[data-go]');
    if (!button) return;
    const { go } = button.dataset;
    close().then(() => { Phone.goTo(go); $('#panel h2')?.focus({ preventScroll: true }); });
  });
  dialog.addEventListener('close', () => { Gestures.drop(dialog); dialog.replaceChildren(); $('#all-cats')?.focus({ preventScroll: true }); });
  Gestures.sheet(dialog, close);
  return {
    close,
    open() {
      const size = ({ books, sections }) => (sections ? sections.reduce((sum, section) => sum + section.books.length, 0) : books.length);
      dialog.innerHTML = html`${grabBar('close-cats', 'Cerrar')}<div><h2 id="cats-title" tabindex="-1">Categorías</h2><ul>${Phone.pages.map(page => html`<li><button type="button" data-go="${page.id}" style="--wall:${page.wall};--day:${page.day};--light:${page.light}" ${page.id === Phone.category && 'aria-current=true'}>
        <span class="niche">${Scenery.niche({ sceneId: page.sceneId, name: page.name })}</span><b>${page.short ?? page.name}</b><small>${plural(size(page), 'libro', 'libros')}</small></button></li>`)}</ul></div>`;
      dialog.showModal();
      Gestures.raise(dialog);
      $('#cats-title').focus({ preventScroll: true });
      BackButton.sync();
    },
  };
})();

/** Buscar, filtrar y ordenar, todo en una hoja detrás de un solo botón. */
const Finder = (() => {
  const dialog = $('#finder');
  const SORTS = [['', 'Orden de siempre'], ['title', 'Título, de la A a la Z'], ['rating', 'Mi nota, de mayor a menor'], ['readers', 'Nota de los lectores'], ['long', 'Los más largos'], ['short', 'Los más cortos'], ['date', 'Terminados recientemente']];
  const values = () => Object.fromEntries(new FormData($('form', dialog)));
  const choice = (name, legend, options, current) => html`<fieldset class="choice"><legend>${legend}</legend>${options.map(([value, label]) => html`<label><input type="radio" name="${name}" value="${value}" ${value === current && 'checked'}><span>${label}</span></label>`)}</fieldset>`;

  function count() {
    const filters = values();
    const books = Library.search(filters).filter(book => filters.query.trim() || filters.status || !Library.isWanted(book));
    $('#finder-go').textContent = books.length ? `Ver ${plural(books.length, 'libro', 'libros')}` : 'Ningún libro encaja';
    $('#finder-note').textContent = filters.sort === 'readers' ? `Nota de los lectores de ${SEED_RATINGS.source}, sobre 10; las que hayas anotado tú pueden venir de otro sitio.` : '';
  }
  async function close(from) { await Gestures.lower(dialog, from); if (dialog.open) dialog.close(); }

  dialog.addEventListener('input', count);
  dialog.addEventListener('submit', event => { event.preventDefault(); Phone.setFilters(values()); close(); });
  dialog.addEventListener('close', () => { Gestures.drop(dialog); dialog.replaceChildren(); $('#find')?.focus({ preventScroll: true }); });
  Gestures.sheet(dialog, close);

  return {
    close,
    clear() { Phone.setFilters(Phone.FRESH); close(); },
    open() {
      const { filters } = Phone;
      const periods = [['all', 'Todos'], ...Library.years().map(year => [year, year]), ...(Library.readIn('undated').length ? [['undated', 'Sin fecha']] : [])];
      const languages = [['', 'Todos'], ...Library.languages(Library.all().filter(book => book.lang || !Library.isWanted(book))).map(code => [code || 'none', Languages.name(code)])];
      dialog.innerHTML = html`${grabBar('close-finder', 'Cerrar sin aplicar')}<form><h2 id="finder-title">Buscar y filtrar</h2>
        <input class="paper-field" name="query" type="search" placeholder="Título, autor o idea" aria-label="Buscar título, autor o idea" autocomplete="off" enterkeyhint="search" value="${filters.query}">
        ${choice('status', 'Estado', [['', 'Todos'], ...Library.STATUSES.map(status => [status, Library.statusName(status)])], filters.status)}
        ${choice('lang', 'Idioma', languages, filters.lang)}${choice('period', 'Año de lectura', periods, filters.period)}
        <label class="sorting"><span>Orden</span><select class="paper-field" name="sort">${SORTS.map(([value, label]) => html`<option value="${value}" ${value === filters.sort && 'selected'}>${label}</option>`)}</select></label><p id="finder-note"></p>
        <div class="actions"><button class="btn btn--link" type="button" data-action="reset-finder">Quitar todo</button><button class="btn btn--brass" id="finder-go"></button></div></form>`;
      count();
      dialog.showModal();
      Gestures.raise(dialog);
      $('#finder-title').tabIndex = -1;
      $('#finder-title').focus({ preventScroll: true }); // sin abrir el teclado encima de los filtros
      BackButton.sync();
    },
  };
})();

/** Orden de «Quiero leer»: arrastrando por el asa o con los botones de subir y bajar. */
const Arrange = (() => {
  const dialog = $('#arrange');
  const list = () => $('ol', dialog);
  const ids = () => $$('li', list()).map(item => item.dataset.wish);
  let saving = Promise.resolve();

  const row = book => html`<li data-wish="${book.id}" style="${Covers.vars(book)}"><span class="handle" aria-hidden="true">${icon('grip')}</span><span class="mini">${Covers.jacket(book)}</span><b>${book.title}</b>
    <button class="round" type="button" data-move="-1" aria-label="Subir ${book.title}">${icon('up')}</button><button class="round" type="button" data-move="1" aria-label="Bajar ${book.title}">${icon('down')}</button></li>`;

  function limits() {
    const items = $$('li', list());
    items.forEach((item, i) => { $('[data-move="-1"]', item).disabled = i === 0; $('[data-move="1"]', item).disabled = i === items.length - 1; });
  }
  function save() {
    limits();
    const order = ids();
    saving = saving.then(() => Library.setWishOrder(order)).catch(error => Notice.toast(error.message, true));
  }
  function announce(item) { $('#arrange-status').textContent = `${$('b', item).textContent}, puesto ${ids().indexOf(item.dataset.wish) + 1} de ${ids().length}`; }

  dialog.addEventListener('click', event => {
    const button = event.target.closest('[data-move]');
    if (!button) return;
    const item = button.closest('li');
    const other = button.dataset.move === '1' ? item.nextElementSibling : item.previousElementSibling;
    if (!other) return;
    if (button.dataset.move === '1') other.after(item); else other.before(item);
    save();
    announce(item);
    (button.disabled ? $('[data-move]:not(:disabled)', item) : button).focus();
  });

  dialog.addEventListener('pointerdown', event => {
    const handle = event.target.closest('.handle');
    if (!handle) return;
    event.preventDefault();
    const item = handle.closest('li');
    const grip = event.clientY - item.getBoundingClientRect().top;
    handle.setPointerCapture(event.pointerId);
    item.classList.add('is-moving');
    buzz(10);
    // Se mueven los vecinos, nunca el libro que se lleva: así el dedo no lo suelta.
    const move = ({ clientY }) => {
      item.style.transform = 'none';
      const [previous, next] = [item.previousElementSibling, item.nextElementSibling];
      const middle = clientY - grip + item.offsetHeight / 2;
      const half = element => { const box = element.getBoundingClientRect(); return box.top + box.height / 2; };
      if (previous && middle < half(previous)) item.after(previous);
      else if (next && middle > half(next)) item.before(next);
      const box = dialog.getBoundingClientRect();
      if (clientY > box.bottom - 60) dialog.scrollTop += 9; else if (clientY < box.top + 90) dialog.scrollTop -= 9;
      item.style.transform = `translateY(${clientY - grip - item.getBoundingClientRect().top}px)`;
    };
    const drop = () => {
      ['pointermove', 'pointerup', 'pointercancel'].forEach((type, i) => handle.removeEventListener(type, i ? drop : move));
      item.style.transform = '';
      item.classList.remove('is-moving');
      save();
      announce(item);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', drop);
    handle.addEventListener('pointercancel', drop);
  });

  async function close(from) { await Gestures.lower(dialog, from); if (dialog.open) dialog.close(); }
  dialog.addEventListener('close', async () => {
    Gestures.drop(dialog);
    dialog.replaceChildren();
    await saving;
    Shelf.renderCase();
    $('[data-action=arrange]')?.focus({ preventScroll: true });
  });
  Gestures.sheet(dialog, close);

  return {
    close,
    open() {
      dialog.innerHTML = html`${grabBar('close-arrange', 'Cerrar')}<div><h2 id="arrange-title">Qué leer antes</h2><p>Arrastra por el asa o usa las flechas. Se guarda solo.</p><ol>${Library.wanted().map(row)}</ol><p class="sr-only" id="arrange-status" role="status"></p></div>`;
      limits();
      dialog.showModal();
      Gestures.raise(dialog);
      BackButton.sync();
    },
  };
})();

