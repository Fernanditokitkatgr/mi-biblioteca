/* ==========================================================================
   13. INTERFAZ: ASOMARSE A UN LIBRO
   Con el ratón encima (o dejando el dedo puesto) sale una tarjeta con el
   gancho, las páginas y las notas. Un toque normal abre el libro, como siempre.
   ========================================================================== */

/** Cuántas horas de lectura son unas páginas, a un ritmo que se dice siempre en pantalla. */
const Pace = {
  PAGES_PER_HOUR: 40,
  text(pages) {
    const hours = Math.round(pages / this.PAGES_PER_HOUR);
    return hours < 2 ? 'alrededor de una hora' : `unas ${hours} horas`;
  },
};

/** Las notas, en estrellas. Se guardan de 0 a 10, como siempre: cada media estrella es un punto. */
const Stars = {
  /** Al punto más cercano. Lo guardado con decimales no se toca hasta que se cambia la nota. */
  round: rating => Math.round(rating),
  /** 7 → «3 estrellas y media». */
  say(rating) {
    const points = Stars.round(rating);
    const whole = Math.floor(points / 2);
    if (!whole) return points ? 'media estrella' : 'cero estrellas';
    return `${plural(whole, 'estrella', 'estrellas')}${points % 2 ? ' y media' : ''}`;
  },
  row: (part, className = '') => html`<span class="stars ${className}" style="--llenas:${part}" aria-hidden="true"></span>`,
  show: rating => html`${Stars.row(Stars.round(rating) / 10)}<span class="sr-only">${Stars.say(rating)} de 5</span>`,
  /** La media de los lectores se llena en proporción, sin redondear a medias, y lleva su cifra. */
  readers: ({ average }) => html`${Stars.row(average / 5, 'stars--readers')}<b>${Scores.print(average)}<span class="sr-only"> de 5</span></b>`,

  /** Mando de media en media: con el dedo o el ratón sobre las estrellas, o con las flechas del teclado. */
  rate: (rating, id = '') => html`<div class="rate">${Stars.row(0, 'stars--big')}<input id="${id || 'rating-cover'}" name="rating" type="range" min="0" max="10" step="1" aria-label="Mi nota, de media en media estrella" value="${rating === null ? 0 : Stars.round(rating)}"></div>`,
  input: rating => html`${Stars.rate(rating, 'rating')}
    <p class="rate-say"><output class="score" id="score" for="rating"></output><button class="btn btn--link" type="button" data-action="unrate" id="unrate">Quitar la nota</button></p>`,
  /** Qué nota hay debajo del puntero. */
  under(event, element) {
    const { left, width } = element.getBoundingClientRect();
    return Math.min(10, Math.max(1, Math.ceil(((event.clientX - left) / width) * 10)));
  },
};

/** Notas de otros lectores, sobre 5 y con un decimal. */
const Scores = {
  FEW: 20, // con menos votos la media no dice gran cosa
  print: average => average.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  isWeak: ({ votes }) => !votes || votes < Scores.FEW,
  votes: ({ votes, source, byHand }) => (votes ? `${amount(votes)} ${votes === 1 ? 'voto' : 'votos'}${byHand ? `, ${source}` : ` en ${source}`}` : `Sin número de votos, ${source}`),
  /** Compara solo si hay nota propia y votos suficientes. */
  versus({ rating, readers }) {
    if (rating === null || !readers || Scores.isWeak(readers)) return '';
    const gap = Stars.round(rating) / 2 - readers.average;
    return gap >= .4 ? 'Te gustó más que a la mayoría.' : gap <= -.4 ? 'Te gustó menos que a la mayoría.' : 'Tu nota y la de la mayoría se parecen.';
  },
};

const Peek = (() => {
  const WAIT = { mouse: 480, touch: 420 };
  const card = Object.assign(document.createElement('div'), { className: 'peek', hidden: true });
  card.setAttribute('aria-hidden', 'true'); // todo lo que cuenta está en la ficha
  document.body.append(card);
  let timer = 0;
  let target = null;   // libro sobre el que se está esperando o mostrando
  let start = null;    // dónde se puso el dedo
  let held = false;    // la pulsación ha sido larga: al soltar no se abre el libro

  const markup = book => html`<b>${book.title}</b>${book.author && html`<span class="by">${book.author}</span>`}${book.hook && html`<p>${book.hook}</p>`}
    <ul>${book.pages && html`<li><strong>${amount(book.pages)}</strong> páginas</li>`}${book.readers && html`<li>${Stars.readers(book.readers)} lectores${Scores.isWeak(book.readers) && ' (pocos votos)'}</li>`}${book.rating !== null && html`<li class="own">${Stars.show(book.rating)} mi nota</li>`}</ul>`;

  function hide() {
    clearTimeout(timer);
    target = null;
    card.hidden = true;
  }

  /** Al lado de la cubierta; si no cabe, encima o debajo. Nunca fuera de la pantalla. */
  function place(item) {
    const box = $('.stand, .cover, .jacket, .spine-skin', item).getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = card;
    const gap = 16;
    const clamp = (value, top) => Math.max(10, Math.min(value, top));
    let x, y;
    if (box.right + gap + w < innerWidth - 10) [x, y] = [box.right + gap, box.top];
    else if (box.left - gap - w > 10) [x, y] = [box.left - gap - w, box.top];
    else [x, y] = [box.left + box.width / 2 - w / 2, box.top - gap - h > 10 ? box.top - gap - h : box.bottom + gap];
    card.style.translate = `${clamp(x, innerWidth - w - 10)}px ${clamp(y, innerHeight - h - 10)}px`;
  }

  function show(item) {
    const book = Library.find(item.dataset.open);
    if (!book || !item.isConnected || $('dialog[open]')) return;
    card.innerHTML = markup(book);
    card.hidden = false;
    place(item);
    if (!reducedMotion()) card.animate({ opacity: [0, 1], transform: ['translateY(8px) scale(.98)', 'none'] }, { duration: 180, easing: 'ease-out' });
  }

  const itemOf = event => event.target.closest?.('.tome, .poster, .row-book, #ledge [data-open]');

  document.addEventListener('pointerover', event => {
    if (event.pointerType !== 'mouse') return;
    const item = itemOf(event);
    if (item === target) return;
    hide();
    if (!item) return;
    target = item;
    timer = setTimeout(() => show(item), WAIT.mouse);
  }, { passive: true });
  document.addEventListener('pointerdown', event => {
    held = false;
    hide();
    const item = itemOf(event);
    if (!item || event.pointerType === 'mouse') return;
    target = item;
    start = [event.clientX, event.clientY];
    timer = setTimeout(() => { held = true; buzz(12); show(item); }, WAIT.touch);
  }, { passive: true });
  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' && target && !held && Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 10) hide();
  }, { passive: true });
  document.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse' && !held) hide(); });
  document.addEventListener('pointercancel', hide);
  // Tras una pulsación larga la tarjeta se queda para poder leerla; el siguiente toque la quita.
  document.addEventListener('click', event => {
    if (held && itemOf(event) && event.detail) { event.preventDefault(); event.stopPropagation(); }
    else hide();
    held = false;
  }, true);
  document.addEventListener('contextmenu', event => { if (event.pointerType === 'touch' && itemOf(event)) event.preventDefault(); });
  document.addEventListener('keydown', hide);
  addEventListener('scroll', hide, { passive: true, capture: true });
  addEventListener('blur', hide);

  return { hide };
})();

