/* ==========================================================================
   6. LOMOS
   Cada libro tiene su encuadernación. El lomo se dibuja una vez, a escala, y
   sirve para la balda, para el libro en 3D y para la balda del reto.
   Las medidas van en unidades: el libro más alto de la balda mide 300.
   ========================================================================== */

const Spines = (() => {
  const TALLEST = 300;
  const PAPER = '#fbf0da', INK = '#20160f', GOLD = '#e9c67e';

  /** family y weight, si va en mayúsculas, separación, interlineado y altura de las letras (en cuerpos). */
  const FONTS = {
    romana: { family: 'Ibarra Real Nova', weight: 700, spacing: .01, leading: 1, rise: .62 },
    lapida: { family: 'Cinzel', weight: 600, spacing: .02, leading: 1.06, rise: .7 },
    cartel: { family: 'League Gothic', weight: 400, spacing: .025, leading: .98, rise: .72, upper: true },
    ensayo: { family: 'Barlow Condensed', weight: 600, spacing: .005, leading: 1, rise: .66 },
    futura: { family: 'Jost', weight: 600, spacing: .01, leading: 1.02, rise: .66 },
    novela: { family: 'Playfair Display', weight: 700, spacing: 0, leading: 1.02, rise: .66 },
    nombre: { family: 'Alegreya Sans', weight: 700, spacing: .02, leading: 1.04, rise: .6 },
  };

  /**
   * Encuadernación de los libros de serie. binding: tela, piel, rustica o sobrecubierta (lleva una tira de la portada).
   * base, ink y foil son los colores del material, del título y de los adornos; band, el bloque de color del pie.
   */
  const mistborn = { binding: 'tela', font: 'lapida', base: '#23262c', ink: '#efdcc0', emblem: 'dagger' };
  const stormlight = { binding: 'sobrecubierta', font: 'lapida', ink: '#fff6dc', emblem: 'storm' };
  const threeBody = { binding: 'sobrecubierta', font: 'futura', ink: '#d2ee74', foil: '#d2ee74', emblem: 'suns' };
  const DESIGNS = {
    mice_men: { binding: 'tela', font: 'romana', base: '#8d6b45', ink: '#46202b', foil: '#f3e3c1', plate: '#f0e2c4' },
    storm1: { ...stormlight, base: '#16304f', foil: '#f0c878', art: '30% 100% / auto 190%' }, storm2: { ...stormlight, base: '#4a3010', foil: '#f0c878', art: '66% 100% / auto 190%' },
    mist1: { ...mistborn, foil: '#d99a5b' }, mist2: { ...mistborn, foil: '#63b3a6' }, mist3: { ...mistborn, foil: '#e0694a' },
    three1: { ...threeBody, base: '#0d2d5c', art: '44% 100% / auto 215%' }, three2: { ...threeBody, base: '#2c1730', art: '62% 100% / auto 215%' },
    cadaver: { binding: 'rustica', font: 'novela', base: '#b3001f', ink: '#fff', foil: '#fff', band: '#120c0d' },
    got1: { binding: 'sobrecubierta', font: 'lapida', base: '#0d2433', ink: '#e4f4fb', foil: '#a9d0e0', emblem: 'crown', art: '72% 0 / auto 170%' },
    ivan: { binding: 'tela', font: 'romana', base: '#2f3d35', ink: '#2b2118', foil: '#d9c08a', plate: '#eadfc6', emblem: 'watch' },
    meta: { binding: 'rustica', font: 'cartel', base: '#c9bd9b', ink: '#1b1512', foil: '#a33a17', band: '#1b1512', emblem: 'beetle' },
    housel: { binding: 'rustica', font: 'ensayo', base: '#23302f', ink: '#f1b483', foil: '#f1b483', upper: true },
    manson: { binding: 'rustica', font: 'cartel', base: '#ee6b2d', ink: '#1c1310', foil: '#1c1310' },
    maid: { binding: 'rustica', font: 'cartel', base: '#12128f', ink: '#ffe93b', foil: '#fff', emblem: 'keyhole' },
    atomic: { binding: 'rustica', font: 'futura', base: '#f1f4f8', ink: '#2a5798', foil: '#2a5798', emblem: 'atom' },
    monk: { binding: 'rustica', font: 'ensayo', base: '#f3dcc0', ink: '#a5301f', foil: '#a5301f', band: '#1b7f86', emblem: 'sun' },
    lambs: { binding: 'rustica', font: 'novela', base: '#0c2233', ink: '#ffb765', foil: '#8fd0e8', emblem: 'moth' },
    richdad: { binding: 'rustica', font: 'cartel', base: '#54286a', ink: '#ffee4a', foil: '#fff' },
    millionaire: { binding: 'rustica', font: 'novela', base: '#f4bb25', ink: '#1f2a63', foil: '#1f2a63', band: '#1f2a63' },
    isra: { binding: 'rustica', font: 'ensayo', base: '#ecebe7', ink: '#141414', foil: '#141414', band: '#141414', upper: true },
    angel: { binding: 'piel', font: 'novela', base: '#6e1518', ink: '#f2d79b', foil: GOLD },
    stranger: { binding: 'rustica', font: 'cartel', base: '#f4f2ef', ink: '#15120f', foil: '#b32c42', emblem: 'rays' },
    monte: { binding: 'piel', font: 'romana', base: '#3b2114', ink: '#f2d79b', foil: GOLD },
    witcher: { binding: 'piel', font: 'lapida', base: '#1c1d20', ink: '#e8e4da', foil: '#c3c5c8', emblem: 'medal' },
    hp: { binding: 'tela', font: 'romana', base: '#672433', ink: '#f8d991', foil: '#f0c878' },
    sales: { binding: 'rustica', font: 'ensayo', base: '#a3242b', ink: '#fff', foil: '#fff', band: '#f3efe9', upper: true },
    pragmatic: { binding: 'sobrecubierta', font: 'romana', base: '#1d1918', ink: '#f3e4cf', foil: '#cbb8a4', art: '96% 0 / auto 260%' },
    thinking: { binding: 'rustica', font: 'novela', base: '#f6f3ee', ink: '#2a2523', foil: '#b5322c', band: '#b5322c' },
    aieng: { binding: 'rustica', font: 'futura', base: '#f5f3ee', ink: '#1f1b19', foil: '#a8452c', band: '#a8452c' },
  };
  /** Para los libros que se añaden: dos encuadernaciones posibles por género. */
  const BY_GENRE = {
    'Fantasía': [['tela', 'lapida'], ['sobrecubierta', 'lapida']], 'Ciencia ficción': [['sobrecubierta', 'futura'], ['rustica', 'futura']], 'Clásicos': [['piel', 'romana'], ['tela', 'romana']],
    'Misterio / ficción histórica': [['tela', 'novela'], ['piel', 'novela']], 'Thriller': [['rustica', 'cartel'], ['sobrecubierta', 'cartel']], 'Terror / distopía': [['rustica', 'novela'], ['sobrecubierta', 'novela']],
    'Desarrollo personal': [['rustica', 'ensayo'], ['rustica', 'futura']], 'Finanzas': [['rustica', 'ensayo'], ['rustica', 'novela']], 'Negocios / marketing': [['rustica', 'ensayo'], ['rustica', 'cartel']],
    'Psicología': [['rustica', 'novela'], ['tela', 'ensayo']], 'Tecnología': [['rustica', 'futura'], ['rustica', 'ensayo']],
  };
  const ANY_GENRE = [['tela', 'romana'], ['rustica', 'ensayo'], ['tela', 'novela'], ['rustica', 'futura']];

  /** Emblemas propios, dibujados en una caja de 24. */
  const EMBLEMS = {
    storm: '<path d="M12 2.500a9.5 9.5 0 1 1-9.2 7.200M12 6.500a5.5 5.5 0 1 1-5.3 4M12 10.300a1.8 1.8 0 1 1-1.7 1.3" class="hilo"/><path d="m21.5 1-4.3 5h2.600L16.5 10.500l6-5.700h-2.700Z"/>',
    dagger: '<path d="m12 1 2.2 4.500V15h-4.400V5.500Z"/><path d="M6.5 15.600h11v2h-11ZM10.9 18.200h2.200v2.600h-2.200Z"/><circle cx="12" cy="22" r="1.6"/><path d="M3.5 12c-2-4 1-8 4-8M20.5 9c2 4-1 7-3.5 6" class="hilo"/>',
    suns: '<circle cx="12" cy="12" r="10.5" class="hilo"/><circle cx="12" cy="7" r="3.4"/><circle cx="7.3" cy="15" r="2.5"/><circle cx="16.6" cy="15.3" r="1.8"/>',
    crown: '<path d="M3 17 2 7l5 4 5-8 5 8 5-4-1 10ZM3.5 18.500h17v2.500h-17Z"/>',
    medal: '<circle cx="12" cy="12" r="10.3" class="hilo"/><path d="m12 3.5 2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2Z"/>',
    star: '<path d="m12 1 2.6 8.400L23 12l-8.4 2.600L12 23l-2.6-8.400L1 12l8.4-2.600Z"/>',
    keyhole: '<path d="M12 2a6 6 0 0 1 2.9 11.200L17.5 22h-11l2.6-8.800A6 6 0 0 1 12 2Z"/>',
    sun: '<path d="M4 16a8 8 0 0 1 16 0ZM1 17.500h22v1.500H1ZM6 20.500h12V22H6Z"/>',
    atom: '<circle cx="12" cy="12" r="2.6"/><g class="hilo"><ellipse cx="12" cy="12" rx="10.5" ry="4.2"/><ellipse cx="12" cy="12" rx="10.5" ry="4.2" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10.5" ry="4.2" transform="rotate(120 12 12)"/></g>',
    watch: '<circle cx="12" cy="13.5" r="8.7" class="hilo"/><path d="M12 8v5.500l3.5 2.5" class="hilo"/><path d="M10.5 1h3v3.500h-3Z"/>',
    beetle: '<path d="M8.5 6a3.5 3.5 0 0 1 7 0ZM12 7c3.8 0 5 3 5 7.500S15 23 12 23s-5-4-5-8.500S8.2 7 12 7Z"/><path d="M7 11 2.5 8M7 15H2M8 19l-4 3.500M17 11l4.5-3M17 15h5M16 19l4 3.500M9.5 3 7 .5M14.5 3 17 .5" class="hilo"/>',
    moth: '<path d="M12 6c1 0 1.5 1.5 1.5 3L23 5c0 6-3.5 8.5-7 9l3 5c-3 0-5-1-5.7-3L12 21l-1.3-5C10 18 8 19 5 19l3-5c-3.5-.5-7-3-7-9l9.5 4c0-1.5.5-3 1.5-3Z"/>',
    rays: Array.from({ length: 12 }, (_, i) => `<path d="m12 5-1.5-5h3Z" transform="rotate(${i * 30} 12 12)"/>`).join(''),
  };

  const ROMAN = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  const roman = n => ROMAN.reduce(([text, left], [value, sign]) => [text + sign.repeat(Math.floor(left / value)), left % value], ['', n])[0];

  const hashOf = text => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

  /** «Archivo de las Tormentas · 2» → de qué saga es y qué número. Sin número no hay tomo. */
  function volumeOf({ series }) {
    const [, name, number] = /^(.*?)[\s·,#]*(\d{1,2})$/.exec(String(series ?? '').trim()) ?? [];
    return name && Number(number) ? { saga: fold(name), number: Number(number) } : null;
  }

  /* ---- Color ---- */

  const channels = hex => { const full = hex.length === 4 ? `#${[...hex.slice(1)].map(c => c + c).join('')}` : hex; return [1, 3, 5].map(i => parseInt(full.slice(i, i + 2), 16)); };
  const luminance = hex => { const [r, g, b] = channels(hex).map(v => v / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  const darken = (hex, k) => `#${channels(hex).map(c => Math.round(c * k).toString(16).padStart(2, '0')).join('')}`;
  const readable = (base, ...options) => options.find(color => contrast(color, base) >= 4.5) ?? (contrast(PAPER, base) > contrast(INK, base) ? PAPER : INK);

  /** Diseño a partir de la portada (o del género) para un libro que no lo tiene. */
  function automatic(book, kind) {
    const look = Covers.look(book);
    let [binding, font] = kind;
    if (binding === 'sobrecubierta' && !look.src) binding = 'tela';
    let base = look.spine;
    // La tira de la portada se oscurece siempre: el título va claro encima.
    if (binding === 'sobrecubierta' || binding === 'piel') while (luminance(base) > .045) base = darken(base, .8);
    // Un color a media luz no deja leer ni en claro ni en oscuro: se oscurece hasta que sí.
    while (Math.max(contrast(PAPER, base), contrast(INK, base)) < 5) base = darken(base, .88);
    const ink = readable(base, ...(binding === 'rustica' ? [look.accent] : [GOLD]), PAPER, INK);
    return { binding, font, base, ink, foil: readable(base, look.accent, GOLD, ink) };
  }

  function designOf(book, volume) {
    const own = Object.hasOwn(DESIGNS, book.id) ? DESIGNS[book.id] : null;
    const repainted = Boolean(Library.userCover(book.id)); // con otra portada, los colores de antes no pegan
    if (own && !repainted) return own;
    const twin = !own && volume && Library.all().find(other => other.id !== book.id && Object.hasOwn(DESIGNS, other.id) && volumeOf(other)?.saga === volume.saga);
    if (twin) return { ...DESIGNS[twin.id], ...(DESIGNS[twin.id].binding === 'sobrecubierta' && !Covers.look(book).src && { binding: 'tela' }) };
    const options = BY_GENRE[book.genre] ?? ANY_GENRE;
    const auto = automatic(book, own ? [own.binding, own.font] : options[hashOf(volume?.saga ?? book.id) % options.length]);
    return own ? { ...auto, emblem: own.emblem, upper: own.upper } : auto;
  }

  /* ---- Composición ---- */

  const context = document.createElement('canvas').getContext('2d');
  /** Largo del texto con letra de cuerpo 1. */
  const measured = new Map(); // las mismas líneas se prueban muchas veces con distinto grosor
  function measure(text, font) {
    const known = `${font}|${text}`;
    if (measured.has(known)) return measured.get(known);
    if (measured.size > 8000) measured.clear();
    const { family, weight, spacing } = FONTS[font];
    context.font = `${weight} 100px "${family}", Georgia, serif`;
    const wide = context.measureText(text).width / 100 + spacing * text.length;
    measured.set(known, wide);
    return wide;
  }

  /** Cortes feos: un paréntesis partido o una línea que acaba en «de», «la», «me»… */
  const clumsy = line => ((line.match(/\(/g) ?? []).length !== (line.match(/\)/g) ?? []).length ? 1.4 : 1) * (/\s\p{L}{1,3}$/u.test(line) ? 1.12 : 1);

  /** Reparte las palabras en líneas equilibradas: la más larga, lo más corta posible. */
  function split(text, count, font) {
    const words = text.split(/\s+/);
    if (count === 1) return { lines: [text], width: measure(text, font) };
    let best = null;
    const tryFrom = (start, left, lines, width, cost) => {
      if (best && width * cost >= best.cost) return;
      if (left === 1) {
        const line = words.slice(start).join(' ');
        const total = Math.max(width, measure(line, font));
        if (!best || total * cost < best.cost) best = { lines: [...lines, line], width: total, cost: total * cost };
        return;
      }
      for (let end = start + 1; end <= words.length - left + 1; end += 1) {
        const line = words.slice(start, end).join(' ');
        tryFrom(end, left - 1, [...lines, line], Math.max(width, measure(line, font)), cost * clumsy(line));
      }
    };
    if (words.length >= count) tryFrom(0, count, [], 0, 1);
    return best;
  }

  /** El mayor cuerpo con que cabe el texto, en una o más líneas. */
  function fit(text, font, length, across, largest, lineCount = 3) {
    const { leading, rise } = FONTS[font];
    let best = null;
    for (let count = 1; count <= lineCount; count += 1) {
      const option = split(text, count, font);
      if (!option) break;
      const size = Math.min(largest, length / option.width, across / ((count - 1) * leading + rise + .16));
      // Partir el título tiene que merecer la pena, y más si deja una palabra suelta («El / extranjero»).
      const lone = Math.min(...option.lines.map(line => line.length)) < 4;
      if (!best || size > best.size * (lone ? 1.7 : 1.2)) best = { size, lines: option.lines, width: option.width * size };
    }
    return best;
  }

  const LEAST = 7; // ningún título baja de este cuerpo, tenga las letras que tenga
  const LONGEST = 20; // palabras; con más, probar todos los repartos en líneas dejaría la página parada
  /** Quita la última palabra (o media palabra, si solo queda una) y deja puntos suspensivos. */
  function shorten(text) {
    const bare = text.replace(/…$/, '');
    const cut = bare.replace(/[\s,;:.–-]+\S*$/, '');
    return `${cut && cut !== bare ? cut : bare.slice(0, Math.ceil(bare.length * .8))}…`;
  }

  const layouts = new Map();

  /** Medidas y textos del lomo. El grosor sale de las páginas; si no se saben, es corriente. */
  function layout(book) {
    const volume = volumeOf(book);
    const design = designOf(book, volume);
    const tagged = Languages.isTagged(book.lang);
    const hash = hashOf(volume?.saga ?? book.id);
    const key = JSON.stringify([hash, book.title, book.author, book.pages, tagged, volume, design]);
    if (layouts.has(key)) return layouts.get(key);
    const height = Math.round(TALLEST * (.87 + (hash % 11) / 100));
    let width = Math.round(Math.min(70, Math.max(33, book.pages ? 25 + book.pages * .037 : 36 + (hash % 6))));
    const ends = { piel: 42, tela: 15, rustica: 11, sobrecubierta: 12 }[design.binding];
    const band = design.band ? 30 : 0;
    const crest = volume || design.emblem ? (design.binding === 'piel' ? 0 : volume && design.emblem ? 42 : 26) : 0;
    const top = ends + crest;
    const bottom = Math.max(ends, band ? band + 9 : 0, tagged ? 32 : 0);
    const length = height - top - bottom;
    const words = book.title.trim().split(/\s+/);
    const said = words.length > LONGEST ? `${words.slice(0, LONGEST).join(' ')}…` : book.title;
    const title = FONTS[design.font].upper || design.upper ? said.toLocaleUpperCase('es') : said;
    const byFont = ['piel', 'tela'].includes(design.binding) ? 'romana' : 'nombre';
    const compose = (wide, text = title, author = book.author, lines = 4) => {
      const across = wide - 8 - (design.plate ? 8 : 0);
      const name = author && fit(author, byFont, length * .38, Math.min(across, 26), 13, 2);
      const room = length - (name ? name.width + 22 : 0) - (design.plate ? 12 : 0);
      const heading = fit(text, design.font, room, across, 33, lines);
      return { name: name && { ...name, size: Math.min(name.size, heading.size * .84), width: name.width * Math.min(1, (heading.size * .84) / name.size) }, heading };
    };
    // Si el título queda pequeño, el libro engorda un poco; pero solo si con eso el título crece.
    const goal = Math.min(15, compose(54).heading.size * .97);
    while (width < 54 && compose(width).heading.size < goal) width += 1;
    while (width < 70 && compose(width).heading.size < 9) width += 1; // títulos larguísimos
    let plan = compose(width);
    if (plan.heading.size < LEAST) { // primero, más líneas; luego, sin autor; y si aún no cabe, el título se abrevia
      width = 70;
      let text = title;
      plan = compose(width, text, book.author, 6);
      if (plan.heading.size < LEAST) plan = compose(width, text, '', 6);
      while (plan.heading.size < LEAST && text.length > 4) { text = shorten(text); plan = compose(width, text, '', 6); }
    }
    const { name, heading } = plan;
    const result = { design, volume, tagged, height, width, ends, band, crest, top, bottom, title: heading, name, byFont };
    layouts.set(key, result);
    return result;
  }

  /* ---- Dibujo ---- */

  /** Texto a lo largo del lomo, siempre de abajo arriba. from es el extremo de abajo; middle, el centro. */
  function along({ lines, size }, font, middle, x, className) {
    const { family, weight, spacing, leading, rise } = FONTS[font];
    return html`<text class="${className}" transform="translate(${x.toFixed(1)} ${middle.toFixed(1)}) rotate(-90)" text-anchor="middle" font-family="${family}" font-weight="${weight}" font-size="${size.toFixed(2)}" letter-spacing="${(spacing * size).toFixed(2)}">${lines.map((line, i) => html`<tspan x="0" y="${(((i - (lines.length - 1) / 2) * leading + rise / 2) * size).toFixed(2)}">${line}${i < lines.length - 1 && ' '}</tspan>`)}</text>`;
  }

  const rule = (y, width, tall = 1, inset = 0) => html`<rect x="${inset}" y="${y.toFixed(1)}" width="${width - inset * 2}" height="${tall}"/>`;
  const drawing = (name, x, y, size) => html`<g class="emblema" transform="translate(${(x - size / 2).toFixed(1)} ${y.toFixed(1)}) scale(${(size / 24).toFixed(3)})">${new Markup(EMBLEMS[name])}</g>`;

  const FITTINGS = {
    tela: ({ height: h, width: w }) => html`${rule(6, w, 1.8)}${rule(9.5, w, .7)}${rule(h - 7.8, w, 1.8)}${rule(h - 10.2, w, .7)}`,
    piel: ({ height: h, width: w }) => html`${[14, 33, h - 38, h - 19].map(y => html`<g class="nervio"><rect y="${y}" width="${w}" height="5"/><rect class="luz" y="${y + .6}" width="${w}" height="1.3"/><rect class="sombra" y="${y + 5}" width="${w}" height="1.8"/></g>${rule(y - 2.6, w, .8)}${rule(y + 8, w, .8)}`)}${rule(4, w, 1.4)}${rule(h - 5.4, w, 1.4)}`,
    rustica: ({ design, height: h, width: w, band }) => band > 0 && html`<rect class="faja" y="${h - band}" width="${w}" height="${band}" fill="${design.band}"/>`,
    sobrecubierta: ({ height: h, width: w }) => html`${rule(5, w, 1, 5)}${rule(h - 6, w, 1, 5)}`,
  };

  function skin(book) {
    const plan = layout(book);
    const { design, volume, tagged, height, width, top, bottom, band, crest, title, name, byFont } = plan;
    const x = width / 2;
    const foot = height - bottom;
    const start = foot - (name ? name.width + 22 : 0); // donde acaba el autor y empieza el título
    const middle = (top + start) / 2;
    const leather = design.binding === 'piel';
    const mark = Math.min(19, width - 12);
    const crestTop = plan.ends + (design.binding === 'sobrecubierta' ? 1 : 2);
    const numberSize = leather ? 9.5 : 12.5;
    return html`<span class="spine-skin is-${design.binding} ${tagged && 'is-tagged'}">${design.binding === 'sobrecubierta' && html`<span class="tira" style="--sitio:${design.art ?? '50% 50% / auto 118%'}"></span>`}<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <g class="adornos">${FITTINGS[design.binding](plan)}
        ${design.plate && html`<rect class="tejuelo" x="3.5" y="${(middle - title.width / 2 - 8).toFixed(1)}" width="${width - 7}" height="${(title.width + 16).toFixed(1)}" fill="${design.plate}"/><rect class="filete" x="5" y="${(middle - title.width / 2 - 6.5).toFixed(1)}" width="${width - 10}" height="${(title.width + 13).toFixed(1)}"/>`}
        ${leather ? (design.emblem ?? 'star') && drawing(design.emblem ?? 'star', x, 21, 10) : design.emblem && crest > 0 && drawing(design.emblem, x, crestTop, mark)}
        ${volume && html`<text class="tomo" x="${x}" y="${leather ? height - 24.5 : crestTop + (design.emblem ? mark + 14 : 15)}" text-anchor="middle" font-family="${design.binding === 'rustica' ? 'Barlow Condensed' : 'Cinzel'}" font-weight="600" font-size="${numberSize}">${design.binding === 'rustica' ? volume.number : roman(volume.number)}</text>`}
        ${name && !design.plate && html`<circle cx="${x}" cy="${(start + 10).toFixed(1)}" r="1.3"/>`}</g>
      ${name && along(name, byFont, foot - name.width / 2 - 2, x, design.plate ? 'autor is-foil' : 'autor')}
      ${along(title, design.font, middle, x, 'titulo')}
      ${tagged && html`<g class="lang-label" data-lang="${book.lang}"><rect x="${x - 11}" y="${height - (band ? 23 : leather ? 13.5 : 29)}" width="22" height="${leather ? 11 : 15}" rx="1.5"/><text x="${x}" y="${height - (band ? 11.5 : leather ? 4.5 : 17.5)}" text-anchor="middle" font-family="Alegreya Sans" font-weight="700" font-size="${leather ? 10 : 11.5}">${Languages.short(book.lang)}</text></g>`}
    </svg><i class="brillo"></i></span>`;
  }

  let ready = false;

  return {
    skin, volumeOf,
    get ready() { return ready; },
    /** Variables CSS del lomo: colores, talla y canto (grosor respecto al alto). */
    vars(book) {
      const { design, height, width } = layout(book);
      const { src } = design.binding === 'sobrecubierta' ? Covers.look(book) : {};
      return `--base:${design.base};--tinta-lomo:${design.ink};--foil:${design.foil ?? design.ink};--talla:${height / TALLEST};--grosor:${(width / TALLEST).toFixed(4)};--canto:${(width / height).toFixed(4)}${src ? `;--arte:url(${Covers.url(src)})` : ''}`;
    },
    layout,
    /** Los títulos se miden con su letra: hay que esperarla. Va incrustada al final del archivo, no se descarga. */
    async prepare() {
      if (document.readyState === 'loading') await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
      try { await Promise.all(Object.values(FONTS).map(({ family, weight }) => document.fonts.load(`${weight} 20px "${family}"`))); } catch { /* se mide con la de repuesto */ }
      layouts.clear();
      measured.clear();
      ready = true;
    },
  };
})();

