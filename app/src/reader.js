/* ==========================================================================
   15. INTERFAZ: EL LIBRO ABIERTO
   Cada libro es un sitio al que se entra: la cubierta vuela del estante y se abre
   su mundo, que pinta World. Si falta la carpeta del motor, el libro se enseña aquí
   con una vista sencilla: las mismas partes, una página cada una. En los dos casos
   se guarda igual, y la hoja «Ficha» lleva lo que no cabe en el mundo.
   ========================================================================== */

const Reader = (() => {
  const dialog = $('#reader');
  const card = $('#card');  // la ficha: fechas, páginas, citas y datos, sobre el mundo
  let current = null;      // { id, spot, list, part, patch, timer, changed, moved, open, mineOpen, world }: patch son los campos aún sin guardar
  let moving = null;       // 'open' o 'close' mientras el libro vuela
  let closeAsked = false;  // se ha pedido cerrar con el libro todavía en el aire
  const book = () => Library.find(current.id);
  const scroller = () => $('.rollo', dialog);
  const panel = id => $(`.parte[data-parte="${id}"]`, dialog);
  const neighbour = step => current && current.list[current.list.indexOf(current.id) + step];

  /* ---- Página ---- */

  /** Los títulos de al lado, o false donde no hay. */
  const sides = () => {
    const at = current.list.indexOf(current.id);
    const title = step => (at < 0 ? false : Library.find(current.list[at + step])?.title ?? false);
    return { antes: title(-1), despues: title(1) };
  };
  function controls() {
    const { antes, despues } = sides();
    const turn = (step, name, label, title) => html`<button class="round" type="button" data-action="turn" data-step="${step}" aria-label="${label}${title && `: ${title}`}" ${!title && 'disabled'}>${icon(name)}</button>`;
    return html`${(antes || despues) && html`${turn(-1, 'left', 'Libro anterior', antes)}${turn(1, 'right', 'Libro siguiente', despues)}`}<button class="round" type="button" data-action="close-reader" aria-label="Cerrar el libro">${icon('close')}</button>`;
  }

  function showScore(rating = book().rating) {
    const said = rating === null ? 'Sin nota' : Stars.say(rating);
    $$('.rate', dialog).forEach(rate => {
      $('.stars', rate).style.setProperty('--llenas', rating === null ? 0 : Stars.round(rating) / 10);
      $('input', rate).setAttribute('aria-valuetext', rating === null ? said : `${said} de 5`);
    });
    $$('.score', dialog).forEach(output => { output.textContent = rating === null && output.closest('.minota') ? 'Ponle nota' : said; });
    if ($('#unrate')) $('#unrate').hidden = rating === null;
    $('#gauge').innerHTML = Moments.scores({ ...book(), rating });
  }

  const fitWords = () => { if (!CSS.supports('field-sizing', 'content')) $$('textarea', dialog).forEach(field => { field.style.height = 'auto'; field.style.height = `${field.scrollHeight}px`; }); };

  function paint(id = 'portada') {
    const item = book();
    const parts = Moments.parts(item);
    current.status = item.status;
    dialog.setAttribute('style', `${Covers.vars(item)};${Covers.ink(item)}`);
    const { src } = Covers.look(item);
    dialog.innerHTML = html`<div class="mundo"><div class="escena" aria-hidden="true">${src && html`<img class="aire" src="${Covers.url(src)}" alt="">`}</div>
      <div class="rollo" tabindex="-1">${parts.map(part => html`<section class="parte" data-parte="${part.id}" aria-label="${part.name}" hidden>${Moments.page(part, item, current)}</section>`)}</div>
      <nav class="partes" aria-label="Partes del libro">${parts.map(part => html`<button type="button" data-action="part" data-to="${part.id}">${part.name}</button>`)}</nav>
      <div class="mandos">${controls()}</div><p class="saved" id="saved" role="status"></p></div>`;
    showScore();
    show(panel(id) ? id : 'portada');
  }

  /** Enseña una parte desde su principio. De un libro a otro se pasa solo desde la portada. */
  function show(id) {
    current.part = id;
    dialog.dataset.parte = id;
    $$('.parte', dialog).forEach(part => { part.hidden = part.dataset.parte !== id; });
    $$('.partes button', dialog).forEach(button => { if (button.dataset.to === id) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); });
    scroller().scrollTop = 0;
    fitWords();
  }
  function go(id) {
    if (!panel(id)) return;
    $('.toast', dialog)?.remove(); // ya se ha leído, y aquí taparía el texto
    show(id);
    if (!reducedMotion()) panel(id).animate({ opacity: [0, 1], transform: ['translateY(10px)', 'none'] }, { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    $('h2', panel(id)).focus({ preventScroll: true });
  }
  /** La parte de al lado de la que se está viendo. */
  const beyond = by => { const ids = $$('.parte', dialog).map(({ dataset }) => dataset.parte); return ids[ids.indexOf(current.part) + by]; };

  /** Un toque y se ve todo lo que estaba tapado del libro, de una vez. Lo que se esté escribiendo no se toca. */
  function reveal() {
    if (current.open) return;
    current.open = true;
    buzz([14, 40, 22]);
    const item = book();
    Moments.parts(item).filter(part => part.covered).forEach(part => { panel(part.id).innerHTML = Moments.page(part, item, current); });
    go(current.part);
  }

  /** Mi opinión y mis citas, cuando las guardé tapadas porque destripan. */
  function revealMine() {
    current.mineOpen = true;
    Quotes.reveal();
    if (current.world) return;
    if (!$('#opinion')) $('#review').innerHTML = Moments.words(book(), true);
    fitWords();
    $('#opinion').focus({ preventScroll: true });
  }

  /* ---- Guardado automático ---- */

  function showSaved(message, isError = false) {
    const line = current?.world && !card.open ? $('#world-saved') : $('.saved', current?.world ? card : dialog);
    if (!line) return;
    line.textContent = message;
    line.classList.toggle('is-error', isError);
    clearTimeout(showSaved.timer);
    if (!isError) showSaved.timer = setTimeout(() => { if (line.textContent === message) line.textContent = ''; }, 2600);
  }

  /** Devuelve false si algo no se ha podido guardar. Lo pendiente sigue pendiente. */
  async function flush() {
    if (!current) return true;
    const session = current;
    clearTimeout(session.timer);
    const sending = session.patch;
    if (!Object.keys(sending).length) return true;
    session.patch = {};
    try {
      await Library.saveReview(session.id, sending);
      session.changed = true;
      if (current === session) {
        showStatus(book());
        if (!Object.keys(session.patch).length) showSaved('Guardado');
      }
      return true;
    } catch (error) {
      session.patch = { ...sending, ...session.patch };
      showSaved(error.message, true);
      return false;
    }
  }

  function change(fields) {
    Object.assign(current.patch, fields);
    showSaved('Guardando…');
    clearTimeout(current.timer);
    current.timer = setTimeout(flush, 450);
  }

  /** El total del catálogo no se copia a las notas mientras nadie lo cambie. */
  function changePages({ page, pages }) {
    const same = pages === String(book().pages ?? '') && !('pages' in current.patch);
    change(same ? { page } : { page, pages });
  }

  async function setStatus(status) {
    if (!(await flush() && await Quotes.commit())) return;
    try {
      await Library.saveBook(current.id, status === 'Leído' ? { status, progress: null } : { status });
      Object.assign(current, { changed: true, moved: true });
      // Al terminarlo se puede poner la fecha, y queda arriba el spoiler.
      if (current.world) showCard(); else paint(status === 'Leído' ? 'opinion' : 'portada');
      showSaved(status === 'Leído' ? 'Guardado como leído' : 'Guardado');
      if ($('#when details')) $('#when details').open = true;
      $('#when :is(select, button)').focus({ preventScroll: true });
    } catch (error) { showSaved(error.message, true); }
  }

  function showStatus(item) {
    [$('#reader-status'), $('.voy', dialog)].forEach(line => { if (line) line.textContent = Moments.statusText(item); });
  }

  /** Otra pestaña ha guardado algo: se actualiza la ficha sin tocar lo que se está escribiendo aquí. */
  function sync() {
    if (!current) return;
    const item = book();
    if (!item) { discard(); close({ fly: false }).then(() => Notice.toast('Este libro se ha eliminado en otra pestaña')); return; }
    current.changed = true;
    if (current.world) {
      if (card.open && !card.contains(document.activeElement)) showCard();
      if (!World.isWriting && !card.open && !Object.keys(current.patch).length) refreshWorld();
      return;
    }
    const writing = dialog.contains(document.activeElement) && document.activeElement.matches('textarea, input');
    // Ha cambiado de estado: se presenta de otra manera.
    if (item.status !== current.status && !writing && !Object.keys(current.patch).length && !$('#quote-form').elements.quote.value.trim()) { paint(current.part); return; }
    const form = $('#review');
    if (item.personalLesson && $('#opinion') && !$('#lesson') && !writing && !Object.keys(current.patch).length) form.innerHTML = Moments.words(item, true);
    ['opinion', 'personalLesson'].forEach(name => {
      const field = form.elements[name];
      if (field && !(name in current.patch) && field.value.trim() !== item[name]) field.value = item[name];
    });
    if (form.elements.opinionSpoils && !('opinionSpoils' in current.patch)) form.elements.opinionSpoils.checked = item.opinionSpoils;
    if (!('rating' in current.patch)) { $$('[name=rating]', dialog).forEach(input => { input.value = item.rating === null ? 0 : Stars.round(item.rating); }); showScore(); }
    if (!('finishedYear' in current.patch || 'finishedMonth' in current.patch || $('#when')?.contains(document.activeElement)) && $('#when') && item.status === current.status) $('#when').innerHTML = Moments.whenFields(item);
    if (!('page' in current.patch || 'pages' in current.patch || $('#progress')?.contains(document.activeElement)) && $('#progress') && item.status === current.status) $('#progress').innerHTML = Progress.markup(item).text;
    Quotes.refresh();
    showStatus(item);
    fitWords();
  }

  function discard() { clearTimeout(current.timer); current.patch = {}; $('#quote-form')?.reset(); }

  /* ---- Con el mundo del libro ---- */

  /** Lo que se escribe dentro del mundo llega aquí campo a campo. */
  async function wrote(session, name, value) {
    session.changed = true;
    if (name !== 'quotes') {
      if (current !== session) return;
      change({ [name]: value ?? '' });
      if (name === 'rating') flush(); // la nota no espera
      return;
    }
    const before = Library.find(session.id)?.quotes ?? [];
    const now = value.filter(quote => quote.text.trim());
    try {
      for (const quote of now) if (JSON.stringify(quote) !== JSON.stringify(before.find(({ id }) => id === quote.id))) await Library.saveQuote(session.id, quote);
      for (const { id } of before) if (!now.some(quote => quote.id === id)) await Library.removeQuote(session.id, id);
      if (current === session) showSaved('Guardado');
    } catch (error) { if (current === session) showSaved(error.message, true); else Notice.toast(error.message, true); }
  }
  const refreshWorld = () => World.refresh(book());
  function showCard() {
    card.innerHTML = Moments.card(book(), current.mineOpen).text;
    if (!card.open) { card.showModal(); if (Layout.phone) Gestures.raise(card); BackButton.sync(); }
    card.scrollTop = 0;
  }
  const cardActions = { card: () => showCard(), edit: () => Editor.open(current.id), start: () => Wishes.start(current.id) };
  Gestures.sheet(card, async from => { await Gestures.lower(card, from); card.close(); });
  card.addEventListener('close', async () => {
    Gestures.drop(card);
    if (card.open || !current?.world) return;
    if (!(await flush() && await Quotes.commit())) { showCard(); return; }
    card.replaceChildren();
    if (current && book()) refreshWorld();
  });

  /** Devuelve false si el motor no está. */
  function enterWorld(session, flying) {
    const from = () => {
      const spot = session.fly !== false && session.spot && Shelf.spot(session.spot);
      return spot && isVisible(spot) ? $('.jacket, .spine-skin', spot) ?? spot : null;
    };
    return World.show(session.id, {
      change: (name, value) => wrote(session, name, value),
      action: name => cardActions[name](),
      close: () => close(),
      turn: by => turn(by),
      closed: async () => {
        await flush();
        if (current !== session) return;
        if (session.changed) Shelf.render();
        settle();
        session.gone?.();
      },
    }, { from, flying, sides: sides() });
  }
  /** Sin la carpeta se dice una vez, y queda escrito al final de cada libro. */
  function explain() {
    if (explain.done || window.Mundos) return;
    explain.done = true;
    Notice.toast(`Falta la carpeta «${World.FOLDER}»: los libros se ven en su versión sencilla. Tus notas están a salvo.`, false, 6500);
  }

  /* ---- Del estante a su mundo y vuelta ---- */

  const isVisible = element => {
    const box = element.getBoundingClientRect();
    return box.bottom > 40 && box.top < innerHeight - 40 && box.right > 0 && box.left < innerWidth;
  };
  const body = spot => (spot.classList.contains('tome') ? $('.stand', spot) : spot);
  const rectOf = spot => ($('.jacket, .spine-skin', spot) ?? spot).getBoundingClientRect();
  const inset = ({ left, top, right, bottom }) => `inset(${top}px ${innerWidth - right}px ${innerHeight - bottom}px ${left}px)`;
  /** El mismo rectángulo, en medio de la pantalla y ocupando esa parte de ella. */
  function centred({ width, height }, share) {
    const zoom = Math.min((innerHeight * share) / height, (innerWidth * share) / width);
    const [w, h] = [width * zoom, height * zoom];
    return { zoom, left: (innerWidth - w) / 2, top: (innerHeight - h) / 2, right: (innerWidth + w) / 2, bottom: (innerHeight + h) / 2 };
  }
  function flyingCover(rect) {
    const cover = Object.assign(document.createElement('div'), { className: 'vuelo' });
    cover.innerHTML = Covers.jacket(book()).text;
    Object.assign(cover.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    dialog.append(cover);
    return cover;
  }

  /** La cubierta sale del estante, se acerca, y su mundo se abre detrás hasta llenar la pantalla. */
  function animateOpen(spot) {
    const place = $('.portada', dialog);
    const [from, to] = [rectOf(spot), place.getBoundingClientRect()];
    const near = centred(to, .6);
    const cover = flyingCover(to);
    place.style.visibility = 'hidden';
    body(spot).classList.add('is-out');
    const pose = (rect, sx, sy = sx) => `translate(${rect.left - to.left}px, ${rect.top - to.top}px) scale(${sx}, ${sy})`;
    const appear = (selector, delay) => $$(selector, dialog).map(element => element.animate({ opacity: [0, 1] }, { duration: 420, delay, fill: 'backwards' }).finished);
    return Promise.all([
      cover.animate([{ transform: pose(from, from.width / to.width, from.height / to.height), easing: 'cubic-bezier(.5,0,.1,1)' }, { offset: .46, transform: pose(near, near.zoom), easing: 'cubic-bezier(.6,0,.15,1)' }, { transform: 'none' }], { duration: 1250, fill: 'both' }).finished,
      $('.escena', dialog).animate([{ clipPath: inset(from), easing: 'cubic-bezier(.5,0,.1,1)' }, { offset: .46, clipPath: inset(near), easing: 'cubic-bezier(.75,0,.15,1)' }, { clipPath: 'inset(0px 0px 0px 0px)' }], { duration: 1250, fill: 'backwards' }).finished,
      ...appear('.rollo', 900), ...appear('.mandos, .partes', 1000),
    ]).finally(() => { cover.remove(); place.style.visibility = ''; });
  }

  /** El mundo se recoge en la cubierta, y la cubierta vuelve a su sitio. */
  function animateClose(spot) {
    const world = $('.mundo', dialog);
    if (!spot || !isVisible(spot)) return world.animate({ opacity: [1, 0] }, { duration: 260, fill: 'forwards' }).finished;
    const to = rectOf(spot);
    const near = centred(to, .7);
    const cover = flyingCover(to);
    body(spot).classList.add('is-out');
    return Promise.all([
      cover.animate([{ transform: `translate(${near.left - to.left}px, ${near.top - to.top}px) scale(${near.zoom})`, opacity: 0 }, { offset: .3, opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.5,0,.15,1)', fill: 'both' }).finished,
      world.animate({ clipPath: ['inset(0px 0px 0px 0px)', inset(to)] }, { duration: 560, easing: 'cubic-bezier(.5,0,.15,1)', fill: 'forwards' }).finished,
    ]);
  }

  async function animated(name, task) {
    if (reducedMotion()) return;
    moving = name;
    try { await task(); } catch { /* el diálogo se ha cerrado a medio vuelo */ } finally { moving = null; }
  }
  const skipFlight = () => dialog.getAnimations({ subtree: true }).forEach(animation => { if (animation.effect.getComputedTiming().endTime !== Infinity) animation.finish(); });

  /** El libro se levanta en cuanto se toca: pintar su mundo puede llevar un momento. */
  async function pick(spot) {
    if (!spot || reducedMotion() || !isVisible(spot)) return null;
    const veil = Layout.phone && threshold(spot);
    const lift = body(spot).animate({ transform: ['none', 'translateY(-12px) scale(1.04)'] }, { duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, veil ? 60 : 0)))); // que se vea antes de ponerse a pintar
    return { cancel() { lift.cancel(); if (veil) veil.leave(); } };
  }

  /** En el teléfono, el umbral: la cubierta tocada se queda delante y el color de su mundo se abre desde ella hasta llenar la pantalla. */
  function threshold(spot) {
    const box = rectOf(spot);
    const veil = Object.assign(document.createElement('div'), { className: 'umbral' });
    veil.setAttribute('style', `${Covers.vars(book())};--x:${box.left + box.width / 2}px;--y:${box.top + box.height / 2}px`);
    veil.setAttribute('aria-hidden', 'true');
    veil.innerHTML = '<i></i>';
    const cover = ($('.jacket', spot) ?? spot).cloneNode(true);
    Object.assign(cover.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    veil.append(cover);
    document.body.append(veil);
    buzz(8);
    $('i', veil).animate([{ transform: 'scale(.4)', opacity: .4 }, { transform: `scale(${(Math.hypot(innerWidth, innerHeight) / 27).toFixed(1)})`, opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' });
    cover.animate({ transform: ['none', 'translateY(-12px) scale(1.04)'] }, { duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    // El mundo crece por encima; cuando lo ocupa todo, el umbral sobra.
    return { leave() { cover.remove(); setTimeout(() => veil.remove(), 1600); } };
  }

  /** list: los libros entre los que se abrió, para pasar de uno a otro. */
  async function open(id, spotKey, list = []) {
    if (!Library.find(id) || moving || dialog.open || current) return;
    const session = { id, spot: spotKey, list, patch: {}, changed: false, moved: false, open: false, mineOpen: false };
    current = session;
    closeAsked = false;
    document.body.classList.add('is-locked');
    const lift = await pick(session.spot && Shelf.spot(session.spot));
    session.world = await enterWorld(session, true);
    lift?.cancel();
    if (current !== session) return;
    if (session.world) { BackButton.sync(); return; }
    dialog.showModal();
    BackButton.sync();
    paint();
    explain();
    $('#reader-title').focus({ preventScroll: true });
    const spot = spotKey && Shelf.spot(spotKey);
    if (spot && isVisible(spot)) await animated('open', () => animateOpen(spot));
    if (closeAsked && current === session) close();
  }

  /** Cambia de libro sin cerrar. Lo escrito se guarda antes. side: por dónde entra. */
  async function swap(next, side) {
    const session = current;
    if (!next || moving || !Library.find(next)) return;
    if (!(await flush() && await Quotes.commit()) || current !== session) return; // el motivo ya está escrito en la ficha
    if (card.open) card.close();
    current = { ...session, id: next, spot: session.spot?.replace(/:.*/, `:${next}`), patch: {}, moved: true, open: false, mineOpen: false };
    buzz(8);
    if (current.world) { await enterWorld(current, false); return; }
    paint();
    $('#reader-title').focus({ preventScroll: true });
    if (!reducedMotion()) $('.mundo', dialog).animate({ transform: [`translateX(${side * innerWidth * .18}px)`, 'none'], opacity: [0, 1] }, { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  const turn = by => swap(neighbour(by), by);

  /** Deja la página como antes de abrir. También cuando el navegador cierra el diálogo por su cuenta. */
  function settle() {
    const { spot } = current;
    current = null;
    if (dialog.open) dialog.close();
    $$('.umbral').forEach(veil => veil.remove());
    dialog.replaceChildren(); // cada apertura empieza con todo tapado
    document.body.classList.remove('is-locked');
    $$('.is-out').forEach(element => element.classList.remove('is-out'));
    ((spot && Shelf.spot(spot)) || Shelf.home())?.focus({ preventScroll: true });
  }

  async function close({ fly = true } = {}) {
    if (!current || !(dialog.open || World.isOpen) || moving === 'close') return;
    if (moving === 'open') { closeAsked = true; skipFlight(); return; }
    const session = current;
    if (!(await flush() && await Quotes.commit()) && !await Notice.ask({ title: 'Hay algo sin guardar', body: 'Si cierras ahora perderás lo último que has escrito. Puedes cancelar y copiar el texto antes.', action: 'Cerrar sin guardar', danger: true })) return;
    if (current !== session || moving) return;
    if (card.open) card.close();
    if (session.changed) Shelf.render();
    const spot = session.spot && Shelf.spot(session.spot);
    if (session.moved && spot) spot.scrollIntoView({ block: 'center', behavior: 'instant' }); // ha cambiado de sección
    if (session.world) {
      session.changed = false; // lo que aún se escriba al cerrar vuelve a marcarlo
      if (!session.leaving) { Object.assign(session, { leaving: true, fly }); const gone = new Promise(resolve => { session.gone = resolve; }); World.close(); await gone; }
      return;
    }
    if (fly && book()) await animated('close', () => animateClose(spot));
    if (current === session) settle();
  }

  // En el teléfono, de lado se pasa de parte; en la portada, de libro.
  function beside(by) {
    if (current.part === 'portada' && current.list.length > 1) return neighbour(by) && (() => turn(by));
    return beyond(by) && (() => go(beyond(by)));
  }
  Gestures.follow(dialog, {
    accept: (axis, dx, dy, target) => axis === 'x' && !moving && target.closest('dialog') === dialog && !target.closest('.rate, .partes') && Boolean(current),
    move(axis, dx) { scroller().style.translate = `${beside(dx < 0 ? 1 : -1) ? dx * .5 : dx * .15}px`; },
    end(axis, dx, speed, cancelled) {
      const pass = beside(dx < 0 ? 1 : -1);
      const box = scroller();
      const from = box.style.translate;
      box.style.translate = '';
      if (!cancelled && pass && Gestures.passed(dx, speed, 90)) pass();
      else if (from && !reducedMotion()) box.animate({ translate: [from, '0px'] }, { duration: 220, easing: 'ease-out' });
    },
  });

  dialog.addEventListener('keydown', event => {
    if (event.target.name === 'rating' && ['Delete', 'Backspace'].includes(event.key)) { event.preventDefault(); unrate(event.target); return; }
    if (event.target.closest('input, textarea, select') || event.altKey || event.ctrlKey || event.metaKey) return;
    const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (by) { event.preventDefault(); go(beyond(by)); }
  });
  dialog.addEventListener('cancel', event => {
    if (event.target !== dialog) return;
    event.preventDefault();
    close();
  });
  dialog.addEventListener('close', async event => {
    // Con Esc repetido, algunos navegadores cierran sin preguntar.
    if (event.target !== dialog || !current || dialog.open) return; // abierto otra vez: el aviso es del cierre anterior
    await flush();
    await Quotes.commit();
    if (!current || dialog.open) return;
    if (current.changed) Shelf.render();
    settle();
  });

  /* ---- Lo que escribe el lector ---- */

  function rate(rating) {
    $$('[name=rating]', dialog).forEach(input => { input.value = rating; });
    change({ rating });
    flush(); // la nota no espera
    showScore(rating);
  }
  function unrate(input = $('#rating')) {
    change({ rating: '' });
    flush();
    $$('[name=rating]', dialog).forEach(other => { other.value = 0; });
    showScore(null);
    input.focus({ preventScroll: true });
  }

  const listen = event => {
    const { target } = event;
    if (target.closest('#progress')) { const pages = Progress.read(); if (pages) changePages(pages); return; }
    if (target.tagName === 'TEXTAREA') fitWords();
    if (target.name === 'rating') { rate(Number(target.value)); return; }
    if (!target.closest('#review, #when')) return;
    if (target.type === 'checkbox') { change({ [target.name]: target.checked }); current.mineOpen = true; }
    else if (target.tagName === 'TEXTAREA') change({ [target.name]: target.value.trim() });
    else { const date = DateFields.read(target.closest('.when')); if (date) change(date); }
  };
  [dialog, card].forEach(host => {
    host.addEventListener('input', listen);
    host.addEventListener('submit', event => { if (event.target.method !== 'dialog') event.preventDefault(); });
    host.addEventListener('click', event => {
      const status = event.target.closest('[data-status]');
      if (status) setStatus(status.dataset.status);
    });
  });
  // Las estrellas se tocan o se recorren con el dedo; el mando de debajo es para el teclado y los lectores de pantalla.
  let rating = null;
  dialog.addEventListener('pointerdown', event => {
    const stars = event.target.closest('.rate');
    if (!stars || event.button) return;
    event.preventDefault();
    rating = stars;
    stars.setPointerCapture(event.pointerId);
    $('input', stars).focus({ preventScroll: true });
    rate(Stars.under(event, stars));
  });
  dialog.addEventListener('pointermove', event => {
    if (!rating || Number($('input', rating).value) === Stars.under(event, rating)) return;
    rate(Stars.under(event, rating));
    buzz(6);
  });
  ['pointerup', 'pointercancel'].forEach(type => dialog.addEventListener(type, () => { rating = null; }));

  addEventListener('resize', () => { if (current && scroller()) fitWords(); });
  addEventListener('pagehide', () => { flush(); Quotes.commit(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  return {
    open, close, flush, sync, turn, go, reveal, revealMine, unrate,
    /** A otro libro que se nombra dentro de este. */
    jump(id) { if (id === current.id) return; const { list } = current; if (!list.includes(id)) current.list = []; return swap(id, list.indexOf(id) < list.indexOf(current.id) ? -1 : 1); },
    currentId: () => current?.id,
    /** Algo de la ficha se ha guardado por su cuenta: al cerrar hay que repintar la estantería. */
    touch(message) { if (current) { current.changed = true; showSaved(message); } },
    /** Repinta el libro tras editarlo, donde se estaba y sin volver a tapar nada. */
    refresh() {
      Object.assign(current, { changed: true, moved: true });
      if (!current.world) { paint(current.part); return; }
      if (card.open) showCard();
      refreshWorld();
    },
    closeCard: () => card.close(),
    discard,
    setThisMonth() {
      const group = $('#when .when');
      $('[name=finishedMonth]', group).value = new Date().getMonth() + 1;
      $('[name=finishedYear]', group).value = thisYear();
      change(DateFields.read(group));
    },
  };
})();

