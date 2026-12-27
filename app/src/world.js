/* ==========================================================================
   15. INTERFAZ: EL MUNDO DE CADA LIBRO
   La carpeta «mi-biblioteca-archivos» trae el motor que pinta los mundos (Mundos)
   y los que ya están ilustrados. Aquí se le pasa el libro y se recoge lo que se
   escribe. Si la carpeta no está, Reader enseña el libro con su página sencilla.
   ========================================================================== */

const World = (() => {
  const FOLDER = 'mi-biblioteca-archivos';
  let engine = null;  // promesa: ¿está el motor?
  let dialog = null;  // el diálogo del motor
  let session = null; // { id, on, spot }

  const load = () => engine ??= new Promise(resolve => {
    const script = Object.assign(document.createElement('script'), { src: `${FOLDER}/mundo.js` });
    script.onload = () => { listen(); resolve(Boolean(window.Mundos)); };
    script.onerror = () => resolve(false);
    document.head.append(script);
  });

  /* ---- El arte de un libro, prestado para «Tu año en libros» ---- */

  const lent = new Map(); // id → promesa de la ficha mientras dura el repaso
  /** Cada archivo de libro se registra al cargarse. Lo que pide el repaso no entra en la memoria del motor. */
  function listen() {
    if (!window.Mundos?.registra) return;
    const { registra } = window.Mundos;
    window.Mundos.registra = ficha => { const { currentScript: script } = document; if (script?.dataset.lent) script.lend(ficha); else registra.call(window.Mundos, ficha); };
  }
  const borrow = id => new Promise(resolve => {
    const script = Object.assign(document.createElement('script'), { src: `${FOLDER}/libros/${id}.js` });
    let ficha = null;
    script.dataset.lent = id;
    script.lend = data => { ficha = data; };
    script.onload = script.onerror = () => { script.remove(); resolve(ficha); };
    document.head.append(script);
  });
  /**
   * El cuadro de la portada (o de «De qué va», si se pide otro) con sus figuras. Nunca una escena del spoiler.
   * Devuelve null si el libro no está ilustrado o el lector lo ha hecho suyo con otra portada.
   */
  async function art(id, scene = 'portada') {
    if (!await load() || !window.Mundos.hechos?.includes(id)) return null;
    if (!lent.has(id)) lent.set(id, borrow(id));
    const ficha = await lent.get(id);
    const found = ficha?.escenas?.find(({ para }) => para === (scene === 'premisa1' ? 'premisa1' : 'portada'));
    if (!found) return null;
    const layers = found.pon.filter(({ c }) => ficha.capas[c]).map(layer => ({ ...layer, src: ficha.capas[layer.c].src }));
    return layers.length ? { layers, wide: found.camara, tall: found.movil, light: found.luz, base: found.base } : null;
  }

  /* ---- Del libro guardado al que entiende el motor ---- */

  const plain = text => text.replace(/\*+/g, '');
  const TEXTS = ['hook', 'summary', 'spoiler', 'meaning', 'behind', 'refs'];
  /** Los mundos ilustrados traen sus textos ya repartidos; si el lector ha cambiado alguno, mandan los suyos. */
  const isRewritten = item => {
    const seed = SEED_BOOKS.find(({ id }) => id === item.id);
    return !seed || TEXTS.some(name => (seed[name] ?? '') !== (item[name] ?? ''));
  };
  const LIMIT = 480; // letras que caben con holgura en la pantalla de un teléfono, debajo de una frase grande

  /** Un texto largo se reparte en varias escenas, por frases enteras. */
  function scenes(text) {
    return Inside.points(text).flatMap(point => {
      const long = point.title ? point.text : point.text.length > 110 ? point.text : '';
      if (long.length <= LIMIT) return [point];
      const parts = [''];
      long.split(/(?<=[.!?…»])\s+/).forEach(sentence => {
        if (parts.at(-1) && parts.at(-1).length + sentence.length > LIMIT) parts.push('');
        parts[parts.length - 1] = `${parts.at(-1)} ${sentence}`.trim();
      });
      return parts.map((part, i) => (i === 0 && point.title ? { title: point.title, text: part } : Inside.headline(part)));
    }).map(({ title, text: rest }) => ({ grande: plain(title || rest), texto: title ? plain(rest) : '' }));
  }
  const written = list => list.map(({ grande, texto }) => (texto ? `**${grande}.** ${texto}` : grande)).join('\n\n');

  /** El trasfondo: una idea corta con su matiz es una escena; lo que venga detrás, las suyas. */
  function background(item, roomy) {
    const { idea, nuance } = Inside.meaning(item);
    const single = idea.length <= 110 && !idea.startsWith('**') && nuance.length <= LIMIT;
    if (single && !item.behind && roomy) return { meaning: item.meaning, meaningSpoils: item.meaningSpoils };
    const first = single && idea ? [{ grande: plain(idea).replace(/\.$/, ''), texto: plain(nuance) }] : scenes(item.meaning);
    const behind = [...first, ...scenes(item.behind), ...(roomy ? [] : scenes(item.refs))];
    return { meaning: '', detras: behind.length ? behind : undefined };
  }

  /** Los detalles van todos en una escena; si son muchos o largos, cada uno tiene la suya. */
  const isRoomy = ({ refs }) => Inside.points(refs).length <= 4 && refs.length <= 1100;

  function describe(item) {
    const roomy = isRoomy(item);
    const act = (name, text, donde, principal = false) => ({ texto: text, donde, principal, alPulsar: () => session.on.action(name) });
    return {
      id: item.id, title: item.title, author: item.author, portada: Covers.picture(item), textosPropios: isRewritten(item),
      genre: Inside.isEssay(item) && Moments.isMarked(item) ? 'Otros' : item.genre, // el motor no tapa los ensayos: si el lector ha marcado que destripa, que lo tape
      hook: item.hook, summary: item.summary, openEnded: item.openEnded, pages: item.pages, readers: item.readers,
      spoiler: written(scenes(item.spoiler)), ...background(item, roomy), refs: roomy ? item.refs : '', refsSpoils: item.refsSpoils,
      terminado: Library.isRead(item), situacion: Library.isRead(item) ? '' : Moments.statusText(item),
      datos: [Library.isRead(item) && Moments.statusText(item), item.pages && `${amount(item.pages)} páginas, ${Pace.text(item.pages)}`, item.genre, item.series && Inside.sagaText(item), item.lang !== 'ES' && Languages.read(item.lang, item.status)].filter(Boolean),
      acciones: [
        Library.isWanted(item) && act('start', 'Empezar a leerlo', 'portada', true),
        !Library.isRead(item) && !Library.isWanted(item) && act('card', 'Apuntar por dónde voy', 'portada', true),
        act('card', 'Ficha y fechas', 'cierre'),
        act('edit', 'Editar libro', 'cierre'),
      ].filter(Boolean),
    };
  }
  const mine = ({ opinion, opinionSpoils, personalLesson, rating, quotes }) => ({ opinion, opinionSpoils, personalLesson, rating, quotes });

  /* ---- El diálogo del motor, con lo que la app necesita ---- */

  function dress() {
    if (dialog) return;
    dialog = $('dialog[data-mundo]');
    dialog.id = 'world';
    dialog.append(Object.assign(document.createElement('p'), { className: 'saved', id: 'world-saved' }));
    $('.saved', dialog).setAttribute('role', 'status');
    // Lo que ya está escrito se ve; lo que falta por escribir no se pide.
    const style = document.createElement('style');
    style.textContent = '.apunta { display: none !important }';
    $('div', dialog).shadowRoot.append(style);
    // Cerrar pasa siempre por aquí: antes hay que guardar lo que se esté escribiendo.
    const leave = event => { event.preventDefault(); event.stopImmediatePropagation(); session?.on.close(); };
    dialog.addEventListener('cancel', event => { if (event.target === dialog) leave(event); }, true);
    dialog.addEventListener('click', event => { if (event.composedPath().some(node => node.id === 'cerrar' || node.classList?.contains('volver'))) leave(event); }, true);
    dialog.addEventListener('keydown', event => { if (event.key === 'Escape') leave(event); }, true);
  }

  /** Muestra un libro. from: de dónde sale volando la cubierta y adónde vuelve; al pasar de uno a otro no hay vuelo de ida. sides: los libros de al lado. */
  async function show(id, on, { from, sides, flying = true }) {
    if (!await load()) return false;
    const item = Library.find(id);
    let leaving = flying;
    const next = { id, on };
    session = next;
    try {
      const opened = await window.Mundos.abrir(describe(item), mine(item), {
        tema: Library.light(), desde: () => (leaving ? from() : null),
        ...(sides.antes || sides.despues ? { vecinos: sides, alVecino: step => next.on.turn(step) } : {}),
        alCambiar: (name, value, book) => next.on.change(name, value, book),
        alCerrar: () => next.on.closed(),
      });
      if (!opened) return true; // ya se ha pedido otro
    } catch (error) { console.warn(error); try { window.Mundos.cerrar(); } catch { /* no llegó a abrirse */ } return false; }
    leaving = true;
    dress();
    return true;
  }

  return {
    FOLDER, load, show, art,
    forget: () => lent.clear(),
    /** Con su trasfondo en escenas el motor lo tapa siempre junto al spoiler, y la vista sencilla hace lo mismo. */
    hasScenes: item => (!item.painted || isRewritten(item)) && Boolean(background(item, isRoomy(item)).detras),
    /** Con la página ya quieta se trae el motor y se deja lista la gráfica: el primer libro abre sin esperar. */
    prepare: async () => { if (await load()) whenIdle(() => window.Mundos.precargar('')); },
    get isOpen() { return Boolean(window.Mundos?.abierto); },
    /** ¿Se está escribiendo dentro del mundo? */
    get isWriting() { return Boolean(dialog && $('div', dialog).shadowRoot.activeElement?.matches('textarea')); },
    refresh(item) { return window.Mundos.actualizar({ libro: describe(item), mio: mine(item) }); },
    close: () => window.Mundos.cerrar(),
  };
})();

