/* ==========================================================================
   10. INTERFAZ: MOVIMIENTO DE LA ESTANTERÍA
   Todo es visible de partida: si algo de esto no corre, no falta nada.
   ========================================================================== */

const Motion = (() => {
  let settling = 0;
  const seen = new Set(); // lo que ya se ha asomado no repite su entrada
  const inView = box => box.bottom > 0 && box.top < innerHeight;
  const tomes = () => $$('#shelves .tome');

  const ENTRANCES = {
    tome: (tome, delay) => $('.stand', tome).animate([
      { opacity: 0, transform: 'translateY(-54px) rotate(-5deg)', easing: 'cubic-bezier(.5,0,.8,.6)' },
      { opacity: 1, transform: 'translateY(0) rotate(1.6deg)', offset: .5, easing: 'ease-out' },
      { transform: 'translateY(-7px) rotate(-.8deg)', offset: .7, easing: 'ease-in' },
      { opacity: 1, transform: 'none' }], { duration: 620, delay, fill: 'backwards' }),
    object: (object, delay) => object.animate([{ opacity: 0, transform: 'translateY(-40px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: delay + 120, fill: 'backwards', easing: 'cubic-bezier(.3,1.5,.5,1)' }),
    glow: glow => glow.animate({ opacity: [0, .75, .25, 1], offset: [0, .16, .3, 1] }, { duration: 900, fill: 'backwards' }),
    niche: niche => $$('.far, .mid, .near', niche).forEach((layer, i) => layer.animate(
      [{ opacity: 0, transform: `translateY(${70 + i * 34}px)` }, { opacity: 1, transform: 'none' }], { duration: 760, delay: 140 + i * 130, fill: 'backwards', easing: 'cubic-bezier(.2,1.25,.4,1)' })),
  };

  const observer = !('IntersectionObserver' in window) ? null : new IntersectionObserver(entries => {
    let order = 0;
    entries.filter(entry => entry.isIntersecting).forEach(({ target }) => {
      observer.unobserve(target);
      const kind = target.dataset.enter;
      const key = target.dataset.spot ?? `${target.closest('section').id} ${kind}`;
      if (seen.has(key)) return;
      seen.add(key);
      if (reducedMotion() || $('dialog[open]')) return;
      ENTRANCES[kind](target, order * 70);
      if (kind === 'tome') order += 1;
    });
  }, { rootMargin: '0px 0px 50px 0px' });

  /** La cubierta se inclina hacia el puntero o el dedo. */
  function tilt(event) {
    const tome = event.target.closest?.('.tome');
    if (!tome || reducedMotion()) return;
    const box = tome.getBoundingClientRect();
    const stand = $('.stand', tome);
    const x = (event.clientX - box.left) / box.width - .5;
    const y = Math.min(1, (event.clientY - box.top) / stand.offsetHeight) - .5;
    stand.style.setProperty('--ry', `${(x * 22).toFixed(1)}deg`);
    stand.style.setProperty('--rx', `${(-y * 14).toFixed(1)}deg`);
  }
  function untilt(event) {
    const tome = event.target.closest?.('.tome');
    if (!tome || (event.relatedTarget && tome.contains(event.relatedTarget))) return;
    ['--rx', '--ry'].forEach(name => $('.stand', tome).style.removeProperty(name));
  }
  ['pointermove', 'pointerdown'].forEach(type => $('#shelves').addEventListener(type, tilt, { passive: true }));
  ['pointerout', 'pointerup', 'pointercancel'].forEach(type => $('#shelves').addEventListener(type, untilt, { passive: true }));

  // La luz de la entrada sigue al puntero.
  $('.lobby').addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' && !reducedMotion()) $('.beam').style.transform = `translate(${event.clientX - innerWidth / 2}px, ${(event.clientY - innerHeight / 2) * .4}px)`;
  }, { passive: true });

  return {
    /** Vigila las piezas marcadas con data-enter para animarlas al asomarse. */
    watch() {
      if (!observer) return;
      observer.disconnect();
      $$('#shelves [data-enter]').forEach(element => observer.observe(element));
    },

    /**
     * Cuando todas las paredes se han pintado una vez, el navegador recuerda su alto y puede
     * saltarse las que no se ven: abrir un libro deja de costar lo que cuesta toda la biblioteca.
     */
    settle() {
      const shelves = $('#shelves');
      shelves.classList.remove('is-settled');
      clearTimeout(settling);
      settling = setTimeout(() => requestAnimationFrame(() => shelves.classList.add('is-settled')), 600);
    },

    /** Sitio en pantalla de cada libro, para llamar a glide() tras repintar. */
    places() {
      if (reducedMotion()) return new Map();
      return new Map(tomes().map(tome => [tome, tome.getBoundingClientRect()]).filter(([, box]) => inView(box)));
    },
    glide(before) {
      if (!before.size) return;
      tomes().map(tome => [tome, before.get(tome), tome.getBoundingClientRect()]).forEach(([tome, from, to]) => {
        if (!inView(to)) return;
        seen.add(tome.dataset.spot);
        if (!from) tome.animate({ opacity: [0, 1], transform: ['translateY(26px) scale(.94)', 'none'] }, { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
        else if (Math.abs(from.x - to.x) + Math.abs(from.y - to.y) > 2) tome.animate({ transform: [`translate(${from.x - to.x}px, ${from.y - to.y}px)`, 'none'] }, { duration: 460, easing: 'cubic-bezier(.3,.7,.2,1)' });
      });
    },

    /** Cuenta hasta el valor nuevo; el texto accesible ya es el definitivo. */
    countUp(element, from, to) {
      if (from === to || reducedMotion()) return;
      const start = performance.now();
      const step = now => {
        const t = Math.min(1, Math.max(0, (now - start) / 900));
        element.textContent = Math.round(from + (to - from) * (1 - (1 - t) ** 3));
        if (t < 1 && element.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
  };
})();

/* ==========================================================================
   11. INTERFAZ: NAVEGACIÓN
   ========================================================================== */

const CategoryNav = (() => {
  const nav = $('#categories');
  let currentId = null;
  let crossing = null; // sección que cruza la línea de lectura
  let asked = null;    // última sección pedida desde la barra

  function mark(id) {
    currentId = id;
    $$('a', nav).forEach(link => (link.dataset.travel === id ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current')));
    const link = $('[aria-current]', nav);
    const marker = $('.marker', nav);
    if (!marker) return;
    marker.style.opacity = link ? 1 : 0;
    if (!link) return;
    marker.style.transform = `translateX(${link.offsetLeft}px) scaleX(${link.offsetWidth / 100})`;
    const list = $('ul', nav);
    list.scrollTo({ left: link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  /** Al final de la página las últimas secciones no llegan a la línea: manda la que se pidió o la última. */
  function locate() {
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    if (!atEnd && crossing === asked) asked = null;
    const id = atEnd ? asked ?? $$('#shelves > section').at(-1)?.id ?? null : crossing;
    if (id !== currentId) mark(id);
  }
  addEventListener('scroll', locate, { passive: true });
  ['wheel', 'touchmove'].forEach(type => addEventListener(type, () => { asked = null; }, { passive: true }));

  // La sección actual es la que cruza una línea a un tercio de la pantalla.
  const observer = !('IntersectionObserver' in window) ? null : new IntersectionObserver(entries => {
    const entering = entries.find(entry => entry.isIntersecting);
    if (entering) crossing = entering.target.id;
    else if (entries.some(({ target }) => target.id === crossing)) crossing = null;
    locate();
  }, { rootMargin: '-34% 0px -65% 0px' });

  return {
    render(sections) {
      nav.hidden = !sections.length;
      nav.innerHTML = html`<ul>${sections.map(({ id, name, short = name, light, books }) => html`<li><a href="#${id}" data-travel="${id}" style="--light:${light}">${short} <small>${books.length}</small></a></li>`)}<li class="marker" aria-hidden="true"></li></ul>`;
      observer?.disconnect();
      $$('#shelves > section').forEach(section => observer?.observe(section));
    },

    travel(id) {
      if (Layout.phone) { Phone.openCategory(id); return; }
      const target = document.getElementById(id) ?? $('#estanteria');
      asked = target.matches('.bay') ? id : null;
      target.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
      ((target.matches('.bay') && $('h3', target)) || target).focus({ preventScroll: true });
      const glow = target.matches('.bay') && $('.glow', target);
      if (glow && !reducedMotion()) glow.animate({ opacity: [1, .3, 1] }, { duration: 700, delay: 420 });
    },
  };
})();

/** Cada balda es una sola parada del tabulador; dentro se avanza con las flechas. */
const Roving = {
  items: group => $$('[data-open]', group),
  setup(group) { this.items(group).forEach((item, i) => { item.tabIndex = i === 0 ? 0 : -1; }); },
  focus(item) {
    const group = item.closest('[data-roving]');
    if (!group) return;
    this.items(group).forEach(other => { other.tabIndex = other === item ? 0 : -1; });
  },
  onKey(event) {
    const group = event.target.closest?.('[data-roving]');
    if (!group || event.ctrlKey || event.altKey || event.metaKey) return;
    const items = this.items(group);
    const at = items.indexOf(event.target);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: items.length - 1 }[event.key];
    if (at < 0 || next === undefined) return;
    event.preventDefault();
    items[Math.min(items.length - 1, Math.max(0, next))].focus();
  },
};
document.addEventListener('focusin', event => { if (event.target.matches?.('[data-open]')) Roving.focus(event.target); });
document.addEventListener('keydown', event => Roving.onKey(event));

/* ==========================================================================
   12. INTERFAZ: ESTANTERÍA
   ========================================================================== */

const Shelf = (() => {
  const FACE_EVERY = 5;      // uno de cada cinco libros de la balda de entrada enseña la cubierta
  const cells = new Map();   // libro → { markup, element }: si no cambia se reutiliza y la portada no parpadea
  const tallies = new Map(); // último valor mostrado en cada contador
  let period = 'all';
  let sortedBy = '';         // orden elegido dentro de cada balda

  /* ---- Entrada ---- */

  /** El titular lleva la cifra principal: los leídos. Debajo va el resto, sin repetirla. */
  function headline(n) {
    const books = `${countInWords(n)} ${n > 1 ? 'libros leídos' : 'libro leído'}`;
    if (period === 'all') return books;
    return period === 'undated' ? `${books} sin fecha` : `${books} en ${period}`;
  }

  const ledgeItem = (book, i) => {
    const face = i % FACE_EVERY === 1;
    return html`<li class="${face && 'is-face'}" style="--n:${i}"><button type="button" class="${face ? 'face' : 'spine'}" style="${Covers.vars(book)};${Spines.vars(book)}" data-open="${book.id}" data-spot="ledge:${book.id}" aria-label="${book.title}${book.author && `, de ${book.author}`}${Languages.isTagged(book.lang) && `. ${Languages.read(book.lang)}`}">${face ? html`${Languages.tab(book.lang)}${Covers.jacket(book)}` : Spines.skin(book)}</button></li>`;
  };

  function renderTally(read) {
    const { reading, half, total } = Library.counts();
    const languages = Library.perLanguage(read).map(({ code, count }) => ({ key: `lang-${code}`, value: count, label: code ? `en ${Languages.name(code).toLocaleLowerCase('es')}` : 'sin idioma', language: code || 'none' }));
    const rest = [
      reading > 0 && { key: 'reading', value: reading, label: 'leyendo', target: 'leyendo' }, // sin nada empezado no hay sección a la que ir
      { key: 'half', value: half, label: 'a medias', target: 'a-medias' },
      { key: 'total', value: total, label: 'en total', target: 'estanteria' },
    ].filter(Boolean);
    const figure = ({ key, value, label }) => html`<b data-count="${key}">${value}</b><span>${label}</span>`;
    $('#tally').innerHTML = html`${languages.map(row => html`<li><button type="button" data-language="${row.language}" aria-label="${row.value} ${row.label}">${figure(row)}</button></li>`)}
      ${rest.map((row, i) => html`<li class="${i === 0 && languages.length > 0 && 'is-apart'}"><a href="#${row.target}" data-travel="${row.target}" aria-label="${row.value} ${row.label}">${figure(row)}</a></li>`)}`;
    [...languages, ...rest].forEach(({ key, value }) => {
      Motion.countUp($(`[data-count="${CSS.escape(key)}"]`), tallies.get(key) ?? 0, value);
      tallies.set(key, value);
    });
  }

  function renderLobby() {
    const read = Library.readIn(period);
    $('#headline').textContent = headline(read.length);
    renderTally(read);
    const { total, unknown } = Library.pagesOf(read);
    $('#read-pages').textContent = total ? `${amount(total)} páginas leídas${unknown ? `, sin contar ${plural(unknown, 'libro', 'libros')} sin páginas anotadas` : ''}` : '';
    const tabs = [['all', 'Todos'], ...Library.years().map(year => [year, year]), ...(Library.readIn('undated').length ? [['undated', 'Sin fecha']] : [])];
    $('#years').innerHTML = html`${tabs.map(([key, label]) => html`<button type="button" data-period="${key}" aria-pressed="${String(key === period)}">${label} <small>${Library.readIn(key).length}</small></button>`)}`;
    $('#date-them').hidden = period !== 'undated';
    const list = $('#ledge');
    list.innerHTML = read.length ? html`${read.map(ledgeItem)}` : html`<li class="hint">Esta balda espera su primer libro. Anota cuándo terminaste alguno y aparecerá aquí.</li>`;
    Roving.setup(list);
    updateArrows();
  }

  function updateArrows() {
    if (Layout.phone) return;
    const list = $('#ledge');
    const [back, forward] = $$('[data-scroll]');
    back.disabled = list.scrollLeft < 8;
    forward.disabled = list.scrollLeft + list.clientWidth > list.scrollWidth - 8;
  }

  /* ---- Mueble por categorías ---- */

  /** Por dónde va: páginas, porcentaje o nada. */
  const progressTag = book => {
    if (!book.progress) return html`<span>${book.page ? `Voy por la página ${book.page}` : 'Sin página anotada'}</span>`;
    const text = book.page && book.pages ? `Página ${book.page} de ${book.pages}` : `Leído hasta el ${book.progress} %`;
    return html`<span class="progress" style="--avance:${book.progress / 100}">${text}</span>`;
  };
  /** Lo que se enseña bajo el título cuando se ordena por ello: si no, el orden no se entiende. */
  const sortTag = book => {
    if (['long', 'short'].includes(sortedBy)) return html`<span class="score">${book.pages ? `${amount(book.pages)} páginas` : 'Sin páginas anotadas'}</span>`;
    if (sortedBy === 'readers') return html`<span class="score">${book.readers ? html`${Stars.readers(book.readers)} lectores${Scores.isWeak(book.readers) && ', pocos votos'}` : 'Sin nota de lectores'}</span>`;
    return '';
  };
  const tagLines = book => html`${book.author && html`<span>${book.author}</span>`}${['En curso', 'Dejado a medias'].includes(book.status) && progressTag(book)}${Languages.isTagged(book.lang) && html`<span class="sr-only">${Languages.read(book.lang, book.status)}</span>`}${book.rating !== null && html`<span class="score"><span class="sr-only">Mi nota: </span>${Stars.show(book.rating)}</span>`}${sortTag(book)}`;

  const cell = book => html`<li class="cell" style="${Covers.vars(book)}">
    <button type="button" class="tome" data-enter="tome" data-open="${book.id}" data-spot="shelf:${book.id}">
      <span class="stand">${Languages.tab(book.lang)}${book.status === 'Dejado a medias' && html`<span class="ribbon" aria-hidden="true"></span>`}${Covers.jacket(book)}</span>
      <span class="tag"><b>${book.title}</b>${tagLines(book)}</span>
    </button>${Library.isWanted(book) && html`<button class="btn start" type="button" data-action="start-reading" data-book="${book.id}" aria-label="Empezar a leer ${book.title}">Empezar a leer</button>`}</li>`;

  /** Devuelve el elemento del libro, reutilizando el anterior si nada ha cambiado. */
  function cellElement(id) {
    const markup = cell(Library.find(id)).text;
    const cached = cells.get(id);
    if (cached?.markup === markup) return cached.element;
    const template = document.createElement('template');
    template.innerHTML = markup;
    const element = template.content.firstElementChild;
    cells.set(id, { markup, element });
    return element;
  }

  const heading = (section, note) => html`<div class="sign-text"><h3 id="${section.id}-title" tabindex="-1">${section.name}</h3><p>${note}</p></div>`;
  const books = (section, className, extra) => html`<ul class="${className}" data-roving>${section.books.map(book => html`<li data-slot="${book.id}"></li>`)}${extra}</ul>`;

  const LAYOUTS = {
    category: section => html`<div class="sign"><div class="niche" data-enter="niche">${Scenery.niche(section)}</div>${heading(section, plural(section.books.length, 'libro leído', 'libros leídos'))}</div>
      ${books(section, 'shelves', html`<li class="ornament" aria-hidden="true"><span data-enter="object">${Scenery.object(section)}</span></li>`)}`,
    reading: section => html`${heading(section, section.books.length === 1 ? 'El libro que tengo entre manos.' : `${section.books.length} libros a la vez.`)}${books(section, 'desk')}`,
    half: section => html`${heading(section, `${plural(section.books.length, 'libro', 'libros')} con el marcapáginas puesto. No cuentan como leídos.`)}${books(section, 'desk')}`,
    wanted: section => html`<div class="wish">${heading(section, section.books.length ? `${plural(section.books.length, 'libro', 'libros')} esperando turno. No cuentan en la biblioteca.` : 'Apunta aquí el próximo. Con el título basta.')}
        <form class="wish-form" id="wish"><input class="field" name="title" aria-label="Título del libro que quiero leer" placeholder="Título del libro" autocomplete="off"><button class="btn">Apuntar</button></form>
        ${section.books.length > 1 && html`<button class="btn btn--brass" type="button" data-action="draw">Sorpréndeme</button>`}</div>${section.books.length > 0 && books(section, 'desk')}`,
  };

  function sectionsFor(found, filtered, sorted = false) {
    const having = status => found.filter(book => book.status === status);
    return [
      { id: 'leyendo', name: 'Leyendo ahora', kind: 'reading', wall: '#4a2d1b', day: '#f2dfb8', light: '#ffd58d', books: having('En curso') },
      ...Categories.group(having('Leído')).map(category => ({ ...category, id: `cat-${category.id}`, sceneId: category.id, kind: 'category' })),
      { id: 'a-medias', name: 'A medias', kind: 'half', wall: '#4b1c20', day: '#efc7be', light: '#f2b9a0', books: having('Dejado a medias') },
      { id: 'por-leer', name: 'Quiero leer', kind: 'wanted', wall: '#2f3f4a', day: '#c8d8e0', light: '#cfe0ea', books: sorted ? having('Pendiente') : Library.byTurn(having('Pendiente')) },
    ].filter(section => section.books.length || (section.kind === 'wanted' && !filtered)); // sin filtros siempre está, para poder apuntar
  }

  const sectionMarkup = section => html`<section class="bay is-${section.kind}" id="${section.id}" aria-labelledby="${section.id}-title" style="--wall:${section.wall};--day:${section.day};--light:${section.light}"><div class="glow" data-enter="glow"></div><div class="inner">${LAYOUTS[section.kind](section)}</div></section>`;

  function renderLanguages(form) {
    const options = [['', 'Todos'], ...Library.languages(Library.all().filter(book => book.lang || !Library.isWanted(book))).map(code => [code || 'none', Languages.name(code)])];
    const inputs = $$('[name=lang]', form);
    if (inputs.map(input => input.value).join() === options.map(([value]) => value).join()) return;
    const chosen = inputs.find(input => input.checked)?.value;
    const current = options.some(([value]) => value === chosen) ? chosen : '';
    $('#languages').innerHTML = html`<legend class="sr-only">Idioma en que lo he leído</legend>${options.map(([value, label]) => html`<label><input type="radio" name="lang" value="${value}" ${value === current && 'checked'}><span>${label}</span></label>`)}`;
  }

  function renderCase() {
    if (Layout.phone) { Phone.refresh(); return; }
    const form = $('#filters');
    renderLanguages(form);
    const filters = Object.fromEntries(new FormData(form));
    sortedBy = filters.sort;
    const found = Library.search({ period, ...filters });
    const total = Library.owned().length;
    const wanted = found.filter(Library.isWanted).length;
    const filtered = period !== 'all' || Boolean(filters.query.trim() || filters.status || filters.lang);
    const typed = $('#wish')?.elements.title.value; // repintar no borra lo que se está escribiendo
    const typing = $('#wish')?.contains(document.activeElement);
    const sections = sectionsFor(found, filtered, Boolean(filters.sort));
    const before = Motion.places();

    const byHand = found.filter(book => book.readers?.byHand).length;
    const sources = sortedBy === 'readers' ? `Nota de los lectores de ${SEED_RATINGS.source}, sobre 10.${byHand ? ` ${byHand === 1 ? 'Una la has anotado tú y puede venir' : `${byHand} las has anotado tú y pueden venir`} de otro sitio.` : ''}` : '';
    $('#count').textContent = [filtered && `${plural(found.length - wanted, 'libro', 'libros')} de ${total}${wanted ? `, y ${wanted} que quiero leer` : ''}${sources && '.'}`, sources].filter(Boolean).join(' ');
    const why = filters.query || filters.status || filters.lang ? 'Ningún libro encaja con estos filtros.' : `Todavía no hay libros con fecha de ${period}.`;
    $('#shelves').innerHTML = sections.length ? html`${sections.map(sectionMarkup)}` : html`<div class="empty"><p>${why}</p><button class="btn" type="button" data-action="reset">Ver todos los libros</button></div>`;
    $$('[data-slot]').forEach(slot => slot.replaceWith(cellElement(slot.dataset.slot)));
    $$('#shelves [data-roving]').forEach(group => Roving.setup(group));

    if (typed && $('#wish')) $('#wish').elements.title.value = typed;
    if (typing) $('#wish')?.elements.title.focus({ preventScroll: true });

    CategoryNav.render(sections);
    Motion.watch();
    Motion.settle();
    Motion.glide(before);
  }

  return {
    updateArrows, renderCase, sectionsFor,
    /** Periodo que se está viendo: 'all', 'undated' o un año. */
    get period() { return Layout.phone ? Phone.year : period; },
    /** entering: los libros caen en la balda de entrada; solo al llegar o al cambiar de año. */
    render({ entering = false, later = false } = {}) {
      if (Layout.phone) { Phone.refresh(); return; }
      if (period === 'undated' ? !Library.readIn('undated').length : !['all', ...Library.years()].includes(period)) period = 'all';
      const list = $('#ledge');
      const { scrollLeft } = list;
      list.classList.toggle('is-entering', entering);
      renderLobby();
      list.scrollLeft = scrollLeft;
      // Al llegar, primero se pinta la entrada; el mueble, justo después, para no hacer esperar.
      const rest = () => { if (Layout.phone) return; Corner.render(); renderCase(); };
      if (later) setTimeout(rest, 30); else rest();
    },
    /** Vacía la presentación de escritorio al pasar a la del teléfono. */
    clear() { ['#ledge', '#shelves', '#corner', '#categories', '#years', '#tally'].forEach(place => $(place).replaceChildren()); },
    showPeriod(next) {
      period = next;
      this.render({ entering: true });
      $('#ledge').scrollLeft = 0;
      updateArrows();
      $(`[data-period="${next}"]`).focus({ preventScroll: true });
    },
    reset() {
      if (Layout.phone) { Phone.reset(); return; }
      $('#filters').reset(); this.setLanguage(''); this.showPeriod('all'); },
    setLanguage(value) { $$('#filters [name=lang]').forEach(input => { input.checked = input.value === value; }); },
    /** Desde los contadores de la entrada: los leídos en ese idioma. */
    showLanguage(value) {
      $('#filters').reset();
      $('#filters').elements.status.value = 'Leído';
      this.setLanguage(value);
      renderCase();
      CategoryNav.travel('estanteria');
    },
    /** Lleva a la primera categoría de libros leídos. */
    firstCategory: () => $('.bay.is-category')?.id ?? 'estanteria',
    scroll(direction) {
      const list = $('#ledge');
      list.scrollBy({ left: direction * list.clientWidth * .7, behavior: reducedMotion() ? 'auto' : 'smooth' });
    },
    /** Adonde vuelve el foco cuando ya no existe el libro del que se partió. */
    home: () => (Layout.phone ? $(`#view-${Phone.tab} h1`) : $('#estanteria')),
    spot: key => $(`[data-spot="${CSS.escape(key)}"]`),
  };
})();

