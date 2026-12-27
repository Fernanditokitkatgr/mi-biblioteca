/* ==========================================================================
   18. INTERFAZ: TU AÑO EN LIBROS
   Solo cuenta libros leídos con fecha, y solo con datos guardados: la lámina que
   no tiene qué contar se salta. Pasa sola, como un vídeo corto; se para dejando el
   dedo puesto o con su botón. El arte es el de los mundos de sus libros, siempre
   de la portada o de «De qué va», que no destripan nada.
   ========================================================================== */

const Recap = (() => {
  const dialog = $('#recap');
  const GREEN = { wall: '#14312a', light: '#ffd98c' };
  const LASTS = 7000; // lo que está en pantalla una lámina
  let slides = [];
  let at = 0;
  let rehearsal = 0;     // la lámina siguiente, que se maqueta antes de que toque
  let year = null;
  let clock = null;      // la animación de la rayita: cuando acaba, pasa la lámina
  let paused = false;    // la ha parado el lector con el botón
  let poster = null;     // el lienzo de la última lámina
  let turn = 0;          // si llega tarde el cuadro de otra lámina, no se pone

  /** «a, b y c», o «e» si lo último empieza por i. */
  const list = names => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(names.at(-1)) ? 'e' : 'y'} ${names.at(-1)}`);
  const capital = text => text[0].toLocaleUpperCase('es') + text.slice(1);
  const tally = (books, key) => {
    const groups = new Map();
    books.forEach(book => { const k = key(book); if (k) groups.set(k, [...(groups.get(k) ?? []), book]); });
    return groups;
  };
  const cover = (book, i) => html`<li style="${Covers.vars(book)};--n:${i}">${Covers.jacket(book)}</li>`;
  const slab = (book, i) => html`<li style="${Spines.vars(book)};--n:${i}"></li>`;
  const counted = (number, after = '') => html`<span data-count-to="${number}">${amount(number)}</span>${after}`;

  /* ---- Lo que se sabe del año ---- */

  const paged = books => books.filter(book => book.pages).sort((a, b) => b.pages - a.pages);
  /** Las mejores notas: { top, winners }, o null si no hay ninguna. */
  function bestOf(books) {
    const rated = books.filter(book => book.rating !== null);
    if (!rated.length) return null;
    const top = Math.max(...rated.map(book => Stars.round(book.rating)));
    return { top, winners: rated.filter(book => Stars.round(book.rating) === top) };
  }
  /** Quien más se repite, con dos libros o más. Si empatan muchos, no dice nada. */
  function authorOf(books) {
    const groups = [...tally(books, book => book.author.trim())].filter(([, own]) => own.length > 1);
    const most = Math.max(0, ...groups.map(([, own]) => own.length));
    const winners = groups.filter(([, own]) => own.length === most);
    return winners.length === 1 ? { name: winners[0][0], books: winners[0][1] } : null;
  }

  /* ---- Láminas: cada función devuelve la suya, o null si no hay nada que contar ---- */

  const SLIDES = [
    function opening(books) {
      return { ...GREEN, kind: 'inicio', lasts: 5500, title: `Tu ${year} en libros`, drift: books.length > 3 && books, body: html`<p class="huge">${counted(books.length)}</p><p class="lead">${books.length === 1 ? 'libro terminado' : 'libros terminados'}</p>${books.length < 4 && html`<ul class="fan">${books.map(cover)}</ul>`}` };
    },
    function pages(books) {
      const { total, unknown } = Library.pagesOf(books);
      if (!total) return null;
      return { wall: '#3d2a1c', light: '#f0c878', kind: 'paginas', title: `${amount(total)} páginas`, heading: counted(total, html` <small>páginas</small>`), body: html`<p class="lead">${capital(Pace.text(total))} de lectura, a ${Pace.PAGES_PER_HOUR} páginas por hora.</p>${unknown > 0 && html`<p class="aside">Sin contar ${plural(unknown, 'libro', 'libros')} sin páginas anotadas.</p>`}
        <ul class="skyline" aria-hidden="true">${paged(books).slice(0, 40).map((book, i) => html`<li style="${Spines.vars(book)};--n:${i}">${Spines.skin(book)}</li>`)}</ul>` };
    },
    function longest(books) {
      const [book, next] = paged(books);
      if (!next || next.pages === book.pages) return null;
      const share = Math.round((book.pages / Library.pagesOf(books).total) * 100);
      return { kind: 'cuadro', book, label: 'El más largo', title: book.title, body: html`<p class="lead"><b>${counted(book.pages)}</b> páginas</p>${share > 0 && html`<p class="lead">El ${share}\u00a0% de todo lo que leíste.</p>`}` };
    },
    function favourite(books) {
      const groups = Categories.group(books);
      const top = Math.max(...groups.map(group => group.books.length));
      const winners = groups.filter(group => group.books.length === top);
      if (winners.length > 2 || (groups.length === 1 && books.length === 1)) return null; // un empate general no dice nada
      const [first] = winners;
      return { wall: first.wall, light: first.light, kind: 'teatro', title: list(winners.map(group => group.name)), body: html`<div class="arches" style="--cuantos:${winners.length}">${winners.map(group => html`<div class="niche" style="--wall:${group.wall};--light:${group.light}">${Scenery.niche({ ...group, sceneId: group.id })}</div>`)}</div>
        <p class="lead">${winners.length > 1 ? `Empate: ${plural(top, 'libro', 'libros')} de cada.` : groups.length === 1 ? `Todo lo que leíste, ${books.length} libros.` : `Lo que más leíste: ${top} de ${books.length}.`}</p><ul class="row">${winners.flatMap(group => group.books).slice(0, 8).map(cover)}</ul>` };
    },
    function author(books) {
      const found = authorOf(books);
      if (!found) return null;
      const { total } = Library.pagesOf(found.books);
      return { wall: `color-mix(in srgb, ${Covers.look(found.books[0]).spine} 46%, #0d0a08)`, light: '#f3d9ab', kind: 'autor', label: 'A quien más leíste', title: found.name, body: html`<p class="lead">${plural(found.books.length, 'libro', 'libros')}${total > 0 && `, ${amount(total)} páginas`}.</p><ul class="cascade" style="--cuantos:${Math.min(5, found.books.length)}">${found.books.slice(0, 5).map(cover)}</ul>` };
    },
    function languages(books) {
      const codes = Library.languages(books).filter(Boolean);
      if (!codes.length) return null;
      const piles = codes.map(code => ({ name: Languages.name(code), books: books.filter(book => book.lang === code) }));
      const tallest = Math.max(...piles.map(pile => pile.books.length));
      const title = piles.length === 1 ? `Todo en ${piles[0].name.toLocaleLowerCase('es')}` : `Leíste en ${list(piles.map(pile => pile.name.toLocaleLowerCase('es')))}`;
      return { wall: '#1f3f78', light: '#f3e9d2', kind: 'idiomas', title, body: html`<div class="piles" style="--lomo:${(Math.min(34, 40 / tallest * 7)).toFixed(1)}px;--altura:${tallest}">${piles.map(pile => html`<div><ul>${pile.books.map(slab)}</ul><p><b>${pile.books.length}</b> en ${pile.name.toLocaleLowerCase('es')}</p></div>`)}</div>` };
    },
    function busiest(books) {
      const months = tally(books, book => book.finishedMonth);
      if (!months.size) return null;
      const top = Math.max(...[...months.values()].map(group => group.length));
      const winners = [...months.keys()].filter(month => months.get(month).length === top).sort((a, b) => a - b).map(month => MONTHS[month - 1]);
      const loose = books.filter(book => !book.finishedMonth).length;
      const title = winners.length > 3 ? 'Un año repartido' : capital(list(winners));
      const text = winners.length > 3 ? `${plural(top, 'libro', 'libros')} en cada uno de tus mejores ${winners.length} meses.` : `${winners.length > 1 ? 'Tus meses' : 'Tu mes'} con más libros: ${top}${winners.length > 1 ? ' en cada uno' : ''}.`;
      return { wall: '#1c4a52', light: '#9fe3da', kind: 'meses', title, body: html`<ol class="months" style="--lomo:${Math.min(64, 300 / top).toFixed(1)}px">${MONTHS.map((month, i) => html`<li class="${months.get(i + 1)?.length === top && 'is-top'}"><ul>${(months.get(i + 1) ?? []).map(slab)}</ul><span aria-hidden="true">${month[0].toUpperCase()}</span><span class="sr-only">${month}: ${months.get(i + 1)?.length ?? 0}</span></li>`)}</ol>
        <p class="lead">${text}</p>${loose > 0 && html`<p class="aside">${loose === 1 ? 'Uno no tiene mes anotado.' : `${loose} no tienen mes anotado.`}</p>`}` };
    },
    function best(books) {
      const found = bestOf(books);
      if (!found) return null;
      const { top, winners } = found;
      const shown = winners.slice(0, 3);
      const more = winners.length - shown.length;
      if (winners.length === 1) return { kind: 'cuadro', book: winners[0], label: 'Tu nota más alta', title: winners[0].title, body: html`<p class="score-line">${Stars.show(top)}</p>` };
      return { kind: 'cuadro', book: shown[0], title: 'Tus mejores notas', body: html`<ul class="podium">${shown.map(cover)}</ul><p class="score-line">${Stars.show(top)}</p><p class="lead">${capital(list(shown.map(book => book.title)))}${more ? ` y ${more} más` : ''}.</p>` };
    },
    /** Una frase que el lector guardó. Las que marcó como que destripan no salen nunca. */
    function saying(books) {
      const all = books.flatMap(book => book.quotes.filter(({ spoils, text }) => !spoils && text.length < 260).map(quote => ({ book, quote })));
      if (!all.length) return null;
      const { book, quote } = all.sort((a, b) => (b.book.rating ?? 0) - (a.book.rating ?? 0))[0];
      return { kind: 'frase', lasts: 9000, book, title: 'Una frase que guardaste', body: html`<blockquote class="${quote.text.length > 130 && 'is-long'}">${quote.text}</blockquote><p class="lead">${book.title}</p>` };
    },
    function ending(books) {
      const goal = Library.goal(year);
      const undated = Library.readIn('undated').length;
      const text = !goal ? '' : books.length >= goal ? `Reto cumplido: ${books.length} de ${goal}.` : `${year === thisYear() ? 'Vas por' : 'Leíste'} ${books.length} de los ${goal} de tu reto.`;
      return { ...GREEN, kind: 'final', title: 'Todos juntos', body: html`<div class="lamina"></div><div class="last">${text && html`<p class="lead">${text}</p>`}
        ${undated > 0 && html`<p class="aside">${undated === 1 ? 'Hay un libro leído sin fecha que no sale aquí.' : `Hay ${undated} libros leídos sin fecha que no salen aquí.`} <button class="btn btn--link" type="button" data-action="recap-dates">Ponles fecha</button></p>`}
        ${!undated && !books.some(book => book.finishedMonth) && html`<p class="aside">Con los meses verías también cuándo leíste más. <button class="btn btn--link" type="button" data-action="recap-dates">Añadir meses</button></p>`}
        <p class="recap-end"><button class="btn btn--brass" type="button" data-action="recap-save">${sharing() ? 'Compartir la imagen' : 'Guardar la imagen'}</button><button class="btn" type="button" data-action="recap-again">Verlo otra vez</button><button class="btn btn--link" type="button" data-action="close-recap">Volver a la biblioteca</button></p></div>` };
    },
  ];

  const empty = () => ({ ...GREEN, kind: 'teatro', title: 'Tu año en libros', body: html`<div class="arches"><div class="niche" style="--wall:${GREEN.wall};--light:${GREEN.light}">${Scenery.niche({ sceneId: '', name: '?' })}</div></div>
    <p class="lead">Para contarte el año hace falta saber cuándo terminaste algún libro. Con el año basta.</p><p class="recap-end">${Library.readIn('undated').length > 0 ? html`<button class="btn btn--brass" type="button" data-action="recap-dates">Ponles fecha</button>` : html`<button class="btn btn--brass" type="button" data-action="close-recap">Volver a la biblioteca</button>`}</p>` });

  /* ---- Fondos ---- */

  /** Cubiertas que suben y bajan despacio, en columnas. Cada columna lleva sus libros dos veces para que no se note el final. */
  function drift(books) {
    const columns = innerWidth < innerHeight ? 3 : 6;
    const each = 5;
    const pick = i => books[i % books.length];
    return html`<div class="marea" style="--columnas:${columns}">${Array.from({ length: columns }, (_, c) => { const own = Array.from({ length: each }, (__, i) => pick(c * each + i)); return html`<ul>${[...own, ...own].map(cover)}</ul>`; })}</div>`;
  }
  /** Lo que se ve mientras llega el cuadro, o si el libro no tiene: su cubierta deshecha en color. Se amplía desde muy pequeña, sin filtros. */
  function wash(book) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 12, height: 18, className: 'aguada' });
    const image = new Image();
    image.onload = () => canvas.getContext('2d').drawImage(image, 0, 0, 12, 18);
    image.src = Covers.picture(book);
    return canvas;
  }
  const place = ([x, y, zoom]) => `--x:${x};--y:${y};--z:${zoom}`;
  function painting({ layers, wide, tall, light, base }) {
    const isTall = innerWidth / innerHeight < .85;
    const glow = light ? Math.min(1.35, light.reduce((sum, value) => sum + value, 0) / 3) : 1;
    return html`<div class="cuadro ${isTall && 'is-tall'}" style="--base:${base};${place(isTall ? tall : wide)};--luz:${glow.toFixed(2)}"><div class="lienzo">${layers.map(layer => {
      const { src, h, x, y, voltea, z = 0 } = isTall && layer.movil ? { ...layer, ...layer.movil } : layer;
      return h ? html`<img class="figura" src="${src}" alt="" style="left:${(x / 1.78 * 100).toFixed(2)}%;bottom:${((1 - y) * 100).toFixed(2)}%;height:${(h * 100).toFixed(2)}%;--cerca:${z}${voltea ? ';--vuelta:-1' : ''}">` : html`<img class="fondo" src="${src}" alt="">`;
    })}</div></div>`;
  }

  async function backdrop(slide) {
    const mine = ++turn;
    const holder = $('.recap-art', dialog);
    const layer = Object.assign(document.createElement('div'), { className: 'capa' });
    layer.dataset.kind = slide.kind;
    if (slide.drift) layer.innerHTML = drift(slide.drift).text;
    if (slide.book) layer.append(wash(slide.book));
    const old = [...holder.children];
    holder.append(layer);
    const fade = (element, duration) => (reducedMotion() ? Promise.resolve() : element.animate({ opacity: [0, 1] }, { duration, easing: 'ease-out' }).finished.catch(() => {}));
    fade(layer, 450).then(() => old.forEach(element => element.remove()));
    if (!slide.book) return;
    const art = await World.art(slide.book.id, slide.scene);
    if (!art || mine !== turn || !layer.isConnected) return;
    const holderOf = document.createElement('div');
    holderOf.innerHTML = painting(art).text;
    const picture = holderOf.firstElementChild;
    await Promise.all($$('img', picture).map(image => image.decode().catch(() => {})));
    if (mine !== turn || !layer.isConnected) return;
    layer.append(picture);
    fade(picture, 700);
  }
  /** El cuadro de la lámina siguiente se va trayendo mientras se mira esta. */
  const ahead = () => { const next = slides.slice(at + 1, at + 3).find(({ book }) => book); if (next) World.art(next.book.id, next.scene); };

  /* ---- La última lámina: una imagen para guardar ---- */

  const sharing = () => { try { return Layout.phone && navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] }); } catch { return false; } };

  function facts(books) {
    const { total } = Library.pagesOf(books);
    const [longest, next] = paged(books);
    const author = authorOf(books);
    const best = bestOf(books);
    return [total > 0 && ['Páginas', amount(total)], next && ['El más largo', longest.title], author && ['A quien más leí', author.name],
      best && ['Mejor nota', best.winners.length === 1 ? best.winners[0].title : `${best.winners.length} libros con ${Stars.say(best.top).replace(' ', '\u00a0')}`]].filter(Boolean);
  }

  /** Reparte las cubiertas en las baldas que las dejan más grandes. */
  function shelve(ratios, width, height) {
    let found = null;
    for (let rows = 1; rows <= ratios.length; rows += 1) {
      const lines = Array.from({ length: rows }, (_, i) => ratios.map((ratio, n) => ({ ratio, n })).slice(Math.round((i * ratios.length) / rows), Math.round(((i + 1) * ratios.length) / rows)));
      const size = Math.min(height / rows - 38, ...lines.map(line => (width - (line.length - 1) * 18) / line.reduce((sum, { ratio }) => sum + ratio, 0)));
      if (!found || size > found.size) found = { size, lines };
    }
    return found;
  }

  async function draw(books) {
    const [W, H, EDGE] = [1080, 1920, 64];
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const pen = canvas.getContext('2d');
    const shown = books.slice(0, 40);
    const images = await Promise.all(shown.map(async book => { const image = new Image(); image.src = Covers.picture(book); try { await image.decode(); return image; } catch { return null; } }));
    const wall = pen.createLinearGradient(0, 0, 0, H);
    [[0, '#0c211b'], [.42, '#1b4236'], [.64, '#12302a'], [1, '#081613']].forEach(([stop, color]) => wall.addColorStop(stop, color));
    pen.fillStyle = wall; pen.fillRect(0, 0, W, H);
    const lamp = pen.createRadialGradient(W / 2, 380, 40, W / 2, 420, 900);
    lamp.addColorStop(0, '#ffd98c59'); lamp.addColorStop(1, '#ffd98c00');
    pen.fillStyle = lamp; pen.fillRect(0, 0, W, H);

    const write = (text, x, y, font, color, align = 'left') => { pen.font = font; pen.fillStyle = color; pen.textAlign = align; pen.fillText(text, x, y); };
    const serif = size => `500 ${size}px "Ibarra Real Nova", serif`;
    const sans = (size, weight = 400) => `${weight} ${size}px "Alegreya Sans", sans-serif`;
    write('Mi biblioteca', W / 2, 104, serif(46), '#f0c878', 'center');

    const [top, room] = [146, 1040];
    const { size, lines } = shelve(shown.map(book => Covers.look(book).ratio), W - EDGE * 2, room);
    const step = size + 38;
    let y = top + Math.max(0, (room - step * lines.length) / 2);
    lines.forEach(line => {
      const wide = line.reduce((sum, { ratio }) => sum + ratio * size, 0) + (line.length - 1) * 18;
      let x = (W - wide) / 2;
      const board = y + size;
      line.forEach(({ ratio, n }) => {
        pen.save();
        pen.shadowColor = '#000a'; pen.shadowBlur = 22; pen.shadowOffsetX = 9; pen.shadowOffsetY = 4;
        pen.fillStyle = Covers.look(shown[n]).spine; pen.fillRect(x, y, ratio * size, size);
        pen.restore();
        if (images[n]) pen.drawImage(images[n], x, y, ratio * size, size);
        pen.fillStyle = '#ffffff24'; pen.fillRect(x + 3, y, 2, size);
        x += ratio * size + 18;
      });
      const wood = pen.createLinearGradient(0, board, 0, board + 16);
      [[0, '#c08a52'], [.16, '#8a5a34'], [1, '#4a2c18']].forEach(([stop, color]) => wood.addColorStop(stop, color));
      pen.fillStyle = '#0006'; pen.fillRect(0, board + 16, W, 9);
      pen.fillStyle = wood; pen.fillRect(0, board, W, 16);
      y += step;
    });

    const count = String(books.length);
    write(count, EDGE - 8, 1432, serif(300), '#ffd98c');
    const side = EDGE + pen.measureText(count).width + 26;
    write(books.length === 1 ? 'libro' : 'libros', side, 1340, serif(84), '#fff3da');
    write(`en ${year}`, side, 1430, serif(84), '#fff3da');
    pen.fillStyle = '#f0c87873'; pen.fillRect(EDGE, 1496, W - EDGE * 2, 2);

    const half = (W - EDGE * 2 - 48) / 2;
    /** En dos líneas como mucho; si no cabe, letra menor y, al final, puntos suspensivos. */
    const wrap = text => {
      for (let letter = 54; ; letter -= 4) {
        pen.font = serif(letter);
        const rows = [''];
        text.split(/[ \n\t]+/).forEach(word => { const line = `${rows.at(-1)} ${word}`.trim(); if (rows.at(-1) && pen.measureText(line).width > half) rows.push(word); else rows[rows.length - 1] = line; });
        if (rows.length <= 2 || letter <= 38) return { letter, rows: rows.length > 2 ? [rows[0], `${rows[1]}…`] : rows };
      }
    };
    facts(books).forEach(([label, value], i) => {
      const [x, line] = [EDGE + (i % 2) * (half + 48), 1562 + Math.floor(i / 2) * 176];
      write(label, x, line, sans(32), '#bcd0c2');
      const { letter, rows } = wrap(value);
      rows.forEach((text, n) => write(text, x, line + 54 + n * letter * 1.02, serif(letter), '#fff3da'));
    });
    return canvas;
  }

  async function showPoster() {
    const books = Library.readIn(year);
    const mine = turn;
    poster ??= draw(books);
    const canvas = await poster;
    const holder = $('.lamina', dialog);
    if (!holder || mine !== turn) return;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `Imagen con ${plural(books.length, 'cubierta', 'cubiertas')} y estos datos: ${plural(books.length, 'libro', 'libros')} en ${year}. ${facts(books).map(fact => fact.join(': ')).join('. ')}.`);
    holder.replaceChildren(canvas);
    if (!reducedMotion()) holder.animate([{ transform: 'perspective(900px) translateY(40px) rotateX(14deg) scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  async function save() {
    try {
      const canvas = await poster;
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .92));
      const name = `mi-${year}-en-libros.jpg`;
      if (sharing()) { await navigator.share({ files: [new File([blob], name, { type: 'image/jpeg' })] }); return; }
      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement('a'), { href: url, download: name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      Notice.toast('Imagen guardada en tus descargas');
    } catch (error) { if (error.name !== 'AbortError') Notice.toast('No se ha podido guardar la imagen.', true); }
  }

  /* ---- Pasar láminas ---- */

  /** Cuenta desde cero. Lo que se lee en voz alta es siempre la cifra final. */
  function countUp(element, delay) {
    const to = Number(element.dataset.countTo);
    if (reducedMotion() || to < 2) return;
    const width = element.offsetWidth;
    Object.assign(element.style, { display: 'inline-block', minWidth: `${width}px` });
    element.textContent = '0';
    const start = performance.now() + delay;
    const step = now => {
      const t = Math.min(1, Math.max(0, (now - start) / 1500));
      element.textContent = amount(Math.round(to * (1 - (1 - t) ** 4)));
      if (t < 1 && element.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function time() {
    clock?.cancel();
    clock = null;
    const bars = $$('.ticks i', dialog);
    bars.forEach((tick, i) => { tick.classList.toggle('is-on', i <= at); });
    const button = $('[data-action=recap-pause]', dialog);
    button.hidden = reducedMotion() || at === slides.length - 1;
    if (button.hidden || !bars[at]) return;
    clock = $('b', bars[at]).animate({ transform: ['scaleX(0)', 'scaleX(1)'] }, { duration: slides[at].lasts ?? LASTS });
    clock.onfinish = () => { clock = null; go(1); };
    if (paused) clock.pause();
  }
  function pause(value = !paused) {
    paused = value;
    const button = $('[data-action=recap-pause]', dialog);
    if (button) { button.innerHTML = html`${icon(paused ? 'play' : 'pause')}`; button.setAttribute('aria-label', paused ? 'Seguir solo' : 'Parar aquí'); }
    if (paused) clock?.pause(); else clock?.play();
  }

  /** Maqueta la lámina siguiente sin enseñarla, cuando la de ahora ya no se mueve: la primera vez cuesta (letras de los lomos, cubiertas) y se notaría al pasar. */
  function rehearse() {
    clearTimeout(rehearsal);
    const next = slides[at + 1];
    if (!next || next.rehearsed) return;
    rehearsal = setTimeout(() => whenIdle(() => {
      if (!dialog.open || slides[at + 1] !== next) return;
      next.rehearsed = true;
      const copy = Object.assign(document.createElement('div'), { className: 'slide ensayo', inert: true });
      copy.innerHTML = html`<h2>${next.heading ?? next.title}</h2>${next.body}`;
      copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      const { offsetTop: top, offsetLeft: left, offsetWidth: width, offsetHeight: height } = $('.slide', dialog);
      Object.assign(copy.style, { top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px` });
      dialog.append(copy);
      copy.getBoundingClientRect();
      requestAnimationFrame(() => copy.remove());
    }), 2100);
  }

  function paint(direction = 1) {
    const slide = slides[at];
    const { title, heading = title, label, body, kind } = slide;
    const look = slide.book && Covers.look(slide.book);
    const stage = $('.slide', dialog);
    dialog.style.setProperty('--wall', slide.wall ?? `color-mix(in srgb, ${look.spine} 40%, #0d0a08)`);
    dialog.style.setProperty('--light', slide.light ?? '#ffd98c');
    dialog.dataset.kind = kind;
    stage.innerHTML = html`${label && html`<p class="label">${label}</p>`}<h2 id="recap-title" tabindex="-1" aria-label="${title}" class="${title.length > 26 && 'is-long'}">${heading}</h2>${body}`;
    stage.scrollTop = 0;
    backdrop(slide);
    $('[data-action=recap-back]', dialog).disabled = at === 0;
    $('[data-action=recap-next]', dialog).disabled = at === slides.length - 1;
    $('#recap-step').textContent = slides.length > 1 ? `${at + 1} de ${slides.length}` : '';
    if (!reducedMotion()) [...stage.children].forEach((element, i) => element.animate({ opacity: [0, 1], transform: [`translate(${direction * 26}px, 14px)`, 'none'] }, { duration: 560, delay: 90 + i * 110, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    $$('[data-count-to]', stage).forEach((number, i) => countUp(number, 200 + i * 200));
    if (kind === 'final') showPoster();
    $('#recap-title').focus({ preventScroll: true });
    time();
    whenIdle(ahead);
    rehearse();
  }

  function load(next) {
    year = next;
    poster = null;
    const books = year ? Library.readIn(year) : [];
    slides = books.length ? SLIDES.map(slide => slide(books)).filter(Boolean) : [empty()];
    // Si un libro sale dos veces, la segunda enseña otro de sus cuadros.
    const seen = new Set();
    slides.filter(({ book }) => book).forEach(slide => { slide.scene = seen.has(slide.book.id) ? 'premisa1' : 'portada'; seen.add(slide.book.id); });
    at = 0;
    $('.ticks', dialog).innerHTML = html`${slides.length > 1 && slides.map(() => html`<i><b></b></i>`)}`;
    $('.recap-foot', dialog).hidden = slides.length < 2;
    paint();
  }

  function go(step) {
    const next = at + step;
    if (next < 0 || next >= slides.length || !dialog.open) return;
    at = next;
    paint(step);
  }

  dialog.addEventListener('keydown', event => {
    if (event.target.matches('select')) return;
    const step = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[event.key] ?? (event.key === ' ' && !event.target.matches('button') ? 1 : 0);
    if (step) { event.preventDefault(); go(step); }
  });
  // Tocar la lámina avanza; en el tercio izquierdo, retrocede. Con el dedo puesto se queda quieta.
  const CONTROLS = 'button, select, .recap-bar, .recap-foot';
  let pressed = 0;
  let held = false;
  dialog.addEventListener('pointerdown', event => { if (event.target.closest(CONTROLS)) return; pressed = event.timeStamp; held = false; clock?.pause(); });
  ['pointerup', 'pointercancel'].forEach(type => dialog.addEventListener(type, event => { if (!pressed) return; held = event.timeStamp - pressed > 320; pressed = 0; if (!paused) clock?.play(); }));
  dialog.addEventListener('click', event => {
    if (event.target.closest(CONTROLS)) return;
    if (held) { held = false; return; }
    go(event.clientX < innerWidth / 3 ? -1 : 1);
  });
  Gestures.follow(dialog, {
    accept: (axis, dx, dy) => axis === 'x' || (dy > 0 && $('.slide', dialog).scrollTop <= 0),
    move(axis, dx, dy) { if (axis === 'y') dialog.style.translate = `0 ${Math.max(0, dy)}px`; else $('.slide', dialog).style.translate = `${dx * .35}px`; },
    end(axis, travelled, speed, cancelled) {
      const stage = $('.slide', dialog);
      if (stage) stage.style.translate = '';
      const passed = !cancelled && Gestures.passed(travelled, speed, axis === 'x' ? 60 : 130);
      if (axis === 'x') { if (passed) go(travelled < 0 ? 1 : -1); return; }
      if (passed && travelled > 0) Gestures.lower(dialog, travelled).then(() => dialog.close());
      else Gestures.drop(dialog);
    },
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clock?.pause(); else if (!paused) clock?.play(); });
  dialog.addEventListener('focusin', event => { if (event.target.id === 'recap-year') pause(true); });
  dialog.addEventListener('change', event => { if (event.target.id === 'recap-year') { pause(false); load(event.target.value); } });
  dialog.addEventListener('close', () => { clearTimeout(rehearsal); clock?.cancel(); clock = null; poster = null; turn += 1; World.forget(); Gestures.drop(dialog); document.body.classList.remove('is-locked'); dialog.replaceChildren(); $('#open-recap')?.focus({ preventScroll: true }); });

  return {
    go, pause, save,
    restart: () => { at = 0; pause(false); paint(-1); },
    open() {
      const years = Library.years().filter(option => Library.readIn(option).length);
      const chosen = Shelf.period;
      const first = years.includes(chosen) ? chosen : years[0] ?? null;
      dialog.innerHTML = html`<div class="recap-art" aria-hidden="true"></div>
        <div class="recap-bar"><span class="ticks" aria-hidden="true"></span>${years.length > 1 && html`<select class="field" id="recap-year" aria-label="Año">${years.map(option => html`<option value="${option}" ${option === first && 'selected'}>${option}</option>`)}</select>`}<button class="round" type="button" data-action="recap-pause"></button><button class="round" type="button" data-action="close-recap" aria-label="Cerrar el repaso">${icon('close')}</button></div>
        <div class="slide"></div>
        <div class="recap-foot"><button type="button" data-action="recap-back" aria-label="Lámina anterior">${icon('left')}</button><span id="recap-step" role="status"></span><button type="button" data-action="recap-next" aria-label="Lámina siguiente">${icon('right')}</button></div>`;
      pause(false);
      dialog.showModal();
      document.body.classList.add('is-locked');
      BackButton.sync();
      load(first);
    },
    toDates() { dialog.close(); DatesPanel.open(); },
  };
})();

