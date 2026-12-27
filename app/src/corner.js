/* ==========================================================================
   17. INTERFAZ: LUZ, RETO, CITA DE HOY Y LISTA DE DESEOS
   ========================================================================== */

/** De noche alumbra la lámpara; de día, la ventana. */
const Light = {
  apply() {
    this.label();
    const light = Library.light();
    document.documentElement.dataset.light = light;
    $('#theme-color').content = light === 'dia' ? '#e9e3cc' : '#0a1b17';
  },
  /** Todos los interruptores dicen lo que va a pasar al pulsarlos. */
  label() {
    const day = Library.light() === 'dia';
    $$('#light, [data-light-switch]').forEach(button => {
      if (!button.firstElementChild) button.innerHTML = html`${icon(day ? 'moon' : 'sun')}`; else if (button.matches('[data-light-switch]')) $('use', button).setAttribute('href', day ? '#i-moon' : '#i-sun');
      button.setAttribute('aria-label', day ? 'Poner luz de noche' : 'Poner luz de día');
      button.title = button.getAttribute('aria-label');
    });
  },
  async toggle() {
    try { await Library.setLight(Library.light() === 'dia' ? 'noche' : 'dia'); } catch (error) { Notice.toast(error.message, true); return; }
    if (document.startViewTransition && !reducedMotion()) document.startViewTransition(() => this.apply()); else this.apply();
  },
};

/** Rincón bajo la entrada: el reto del año, el repaso y una cita. Sin datos se queda en dos enlaces. */
const Corner = (() => {
  const MAX_SLOTS = 40; // con retos mayores, los huecos se pintan como una sola franja
  const LAST = 'biblioteca_ultima_cita';
  let quoteKey = null;  // la cita de esta visita
  let shown = null;     // cuántos libros del reto se habían visto ya

  /** Una cita al azar por visita, distinta de la última. Las selladas no participan. */
  function quoteOfTheVisit() {
    const all = Library.all().flatMap(book => book.quotes.filter(quote => !quote.spoils).map(quote => ({ book, quote, key: `${book.id}/${quote.id}` })));
    const same = all.find(({ key }) => key === quoteKey);
    if (same || !all.length) return same;
    let last = null;
    try { last = localStorage.getItem(LAST); } catch { /* sin memoria, cualquiera vale */ }
    const fresh = all.filter(({ key }) => key !== last);
    const pick = (fresh.length ? fresh : all)[Math.floor(Math.random() * (fresh.length || all.length))];
    quoteKey = pick.key;
    try { localStorage.setItem(LAST, pick.key); } catch { /* no es imprescindible */ }
    return pick;
  }

  const quoteMarkup = ({ book, quote }) => html`<figure class="saying"><blockquote class="${quote.text.length > 180 && 'is-long'}">${quote.text}</blockquote>
    <figcaption><button type="button" data-open="${book.id}" data-spot="shelf:${book.id}">${book.title}</button>${quote.page && `, página ${quote.page}`}</figcaption></figure>`;

  function goalMarkup(year, goal) {
    const read = Library.readIn(year);
    const slots = Math.max(goal, read.length);
    const left = goal - read.length;
    const news = shown !== null && read.length > shown;
    const spine = (book, i) => html`<li class="${news && i >= shown && 'is-new'}" style="${Spines.vars(book)}">${Spines.skin(book)}</li>`;
    const text = left > 0 ? `Te ${left === 1 ? 'falta' : 'faltan'} ${left}.` : left === 0 ? 'Reto cumplido.' : `Reto cumplido, y ${-left} de más.`;
    shown = read.length;
    return html`<div class="goal"><p class="goal-title"><b>${read.length} de ${goal}</b> <span>libros en ${year}. ${text}</span></p>
      <ul class="goal-shelf ${slots > MAX_SLOTS && 'is-tight'}" aria-hidden="true" style="--llena:${Math.min(1, read.length / slots)}">${read.map(spine)}${slots <= MAX_SLOTS && Array.from({ length: Math.max(0, left) }, () => html`<li class="gap"></li>`)}</ul></div>`;
  }

  return {
    goalMarkup, quoteMarkup, quote: quoteOfTheVisit,
    render() {
      if (Layout.phone) { Phone.refresh(); return; }
      const year = thisYear();
      const goal = Library.goal(year);
      const pick = quoteOfTheVisit();
      const corner = $('#corner');
      corner.className = `corner ${goal && 'has-goal'} ${pick && 'has-quote'}`;
      corner.innerHTML = html`<div class="corner-in">${goal && goalMarkup(year, goal)}
        <p class="corner-links"><button class="btn btn--link" type="button" data-action="recap" id="open-recap">Tu año en libros</button><button class="btn btn--link" type="button" data-action="goal" id="open-goal">${goal ? 'Cambiar el reto' : `Ponerme un reto para ${year}`}</button></p>
        ${pick && quoteMarkup(pick)}</div>`;
    },
  };
})();

const GoalForm = (() => {
  const dialog = $('#goal');
  const back = () => { Corner.render(); $('#open-goal')?.focus({ preventScroll: true }); };

  async function save(goal) {
    try { await Library.setGoal(thisYear(), goal); dialog.close(); } catch (error) { $('.problem', dialog).textContent = error.message; }
  }
  dialog.addEventListener('submit', event => {
    event.preventDefault();
    const text = $('input', dialog).value.trim();
    if (!/^[1-9]\d{0,2}$/.test(text)) { $('.problem', dialog).textContent = 'Escribe un número entre 1 y 999.'; $('input', dialog).focus(); return; }
    save(Number(text));
  });
  dialog.addEventListener('close', () => { Gestures.drop(dialog); back(); });
  Gestures.sheet(dialog, async from => { await Gestures.lower(dialog, from); dialog.close(); });

  return {
    open() {
      const goal = Library.goal(thisYear());
      dialog.innerHTML = html`${grabBar('close-goal', 'Cerrar')}<form novalidate><h2 id="goal-title">Reto de lectura</h2><p>Cuentan los libros leídos en ${thisYear()}: ahora mismo, ${Library.readIn(thisYear()).length}.</p>
        <label class="goal-field"><span>Libros que quiero leer en ${thisYear()}</span><input class="paper-field" name="goal" inputmode="numeric" maxlength="3" value="${goal ?? ''}"></label><p class="problem" role="alert"></p>
        <div class="actions">${goal && html`<button class="btn btn--link danger" type="button" data-action="drop-goal">Quitar el reto</button>`}<button class="btn btn--link" type="button" data-action="close-goal">Cancelar</button><button class="btn btn--brass">Guardar reto</button></div></form>`;
      dialog.showModal();
      if (Layout.phone) Gestures.raise(dialog);
      $('input', dialog).select();
      BackButton.sync();
    },
    remove: () => save(null),
  };
})();

/** «Quiero leer»: apuntar con el título y empezar con una pulsación. */
const Wishes = {
  async add(form) {
    const input = form.elements.title;
    const title = input.value.trim();
    if (!title) { input.focus(); return; }
    const twin = Library.all().find(book => fold(book.title) === fold(title));
    if (twin) { Notice.toast(`«${twin.title}» ya está en ${Library.isWanted(twin) ? 'la lista' : 'tu biblioteca'}`); return; }
    try {
      input.value = '';
      await Library.saveBook(null, { title, author: '', genre: 'Otros', status: 'Pendiente', lang: '', series: '', summary: '', spoiler: '', meaning: '', refs: '' });
      Shelf.renderCase();
      Notice.toast(`«${title}» apuntado`);
    } catch (error) { input.value = title; Notice.toast(error.message, true); }
  },
  async start(id) {
    const { title } = Library.find(id);
    buzz(15);
    if (Reader.currentId()) await Reader.close({ fly: false });
    try { await Library.saveBook(id, { status: 'En curso' }); } catch (error) { Notice.toast(error.message, true); return; }
    if ($('#draw').open) $('#draw').close();
    Shelf.reset();
    CategoryNav.travel('leyendo');
    Notice.toast(`Ahora estás leyendo «${title}»`);
  },
};
$('#shelves').addEventListener('submit', event => { event.preventDefault(); if (event.target.id === 'wish') Wishes.add(event.target); });

