/* ==========================================================================
   13. EL LIBRO POR DENTRO: DE LOS TEXTOS A LOS MOMENTOS
   Parte cada texto en piezas: una frase grande y su párrafo. Vale para los textos de serie y para los que escriba el lector.
   ========================================================================== */

const Inside = (() => {
  /** De qué clase es cada referencia de serie, en el orden en que están escritas. */
  const KINDS = {
    mice_men: ['Libros', 'Historia', 'Lugares'], storm1: ['Libros', 'Libros', 'Naturaleza'], storm2: ['Libros', 'Libros', 'Libros'],
    mist1: ['Mitos', 'Cine', 'Libros'], mist2: ['Libros', 'Ideas', 'Mitos'], mist3: ['Ideas', 'Libros', 'Libros'],
    three1: ['Ciencia', 'Historia', 'Libros', 'Personas'], three2: ['Ciencia', 'Historia'], cadaver: ['Arte', 'Sociedad', 'Libros'],
    got1: ['Historia', 'Lugares', 'Libros', 'Personas'], ivan: ['Ideas', 'Ideas', 'Libros'], meta: ['Libros', 'Libros', 'Libros', 'Sociedad'],
    housel: ['Personas', 'Personas', 'Personas', 'Personas'], manson: ['Personas', 'Historia', 'Personas', 'Libros'], maid: ['Libros', 'Libros'],
    atomic: ['Deporte', 'Ciencia', 'Personas'], monk: ['Mitos', 'Mitos', 'Ideas'], lambs: ['Libros', 'Sociedad', 'Historia'],
    richdad: ['Ideas', 'Libros', 'Personas'], millionaire: ['Ideas', 'Ideas', 'Ideas', 'Personas'], isra: ['Ideas', 'Personas'],
    angel: ['Libros', 'Mitos', 'Libros', 'Libros'], stranger: ['Libros', 'Historia', 'Libros', 'Libros'], monte: ['Historia', 'Historia', 'Libros', 'Lugares'],
    witcher: ['Mitos', 'Mitos', 'Mitos'], hp: ['Historia', 'Mitos', 'Libros', 'Mitos'], sales: ['Ideas', 'Ideas'], pragmatic: ['Sociedad', 'Mitos', 'Ideas'],
    thinking: ['Personas', 'Ciencia', 'Ciencia', 'Ideas'], aieng: ['Ciencia', 'Libros', 'Ciencia'],
  };
  const DRAWINGS = {
    'Libros': 'M12 6.5C9.5 4.8 6.5 4.5 3.5 5v13.5c3-.5 6-.2 8.5 1.5 2.5-1.7 5.5-2 8.5-1.5V5c-3-.5-6-.2-8.5 1.5ZM12 6.5V20',
    'Historia': 'M4 20h16M5 9.5h14L12 4ZM7 12.5V17M12 12.5V17M17 12.5V17',
    'Mitos': 'M18.5 14.5A7.5 7.5 0 1 1 10 4.5a6 6 0 0 0 8.5 10ZM17 4v4M15 6h4',
    'Ideas': 'M9 17.5h6M10 20.5h4M8.5 14.5a6 6 0 1 1 7 0l-.5 3H9Z',
    'Personas': 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.5-4 3.5-6 7.5-6s7 2 7.5 6',
    'Lugares': 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
    'Ciencia': 'M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM3 12c0-2 4-3.5 9-3.5s9 1.5 9 3.5-4 3.5-9 3.5S3 14 3 12ZM7.5 4.2c1.7-1 5 1.6 7.5 6s3.2 8.6 1.5 9.6-5-1.6-7.5-6-3.2-8.6-1.5-9.6Z',
    'Sociedad': 'M4 20.5V9l6-3.5V20.5M10 20.5h10V11l-6-2.5v12M6.8 11v0M6.8 15v0M17 14v0M17 17v0',
    'Arte': 'M4 5h16v11H4ZM8 20.5l4-4.5 4 4.5M7.5 13l3-4 2.5 3 1.5-1.5 2 2.5',
    'Cine': 'M4 9.5h16v10H4ZM4 9.5 19 5l.7 2.3M8.5 8.2l2.5 1.3M13.5 6.7l2.5 1.3',
    'Naturaleza': 'M5 19C5 10 10 5 19.5 4.5 20 14 15 19 8 17.5M4 21c2-5 5-8.5 9.5-11',
    'Deporte': 'M6.5 18.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM17.5 18.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM6.5 15l4-7h5l2 7M10.5 8l3 7h-7',
  };

  const inline = text => new Markup(prose(text).text.replace(/^[\s\S]*?<p>|<\/p>[\s\S]*$/g, ''));

  /** «Una frase. Y lo demás» → la frase en grande y lo demás debajo. Si la primera es larga, todo va de texto. */
  function headline(text) {
    const [, first, rest] = /^([^\n]{8,110}?[.!?…])\s+(\S[\s\S]*)$/.exec(text) ?? [];
    if (first) return { title: first.replace(/([^.])\.$/, '$1'), text: rest };
    return text.length <= 110 ? { title: text.replace(/([^.])\.$/, '$1'), text: '' } : { title: '', text };
  }

  /** «**Título.** Texto» por párrafos → [{ title, text }]. Un párrafo sin título continúa el anterior; si ninguno lo tiene, cada uno es un momento. */
  function points(text) {
    const found = [];
    const parts = text.split(/\n\s*\n/).map(part => part.trim()).filter(Boolean);
    const titled = parts.some(part => /^\*\*.+?\*\*\s*\S/.test(part));
    parts.forEach(part => {
      const [, title, rest] = /^\*\*(.+?)\*\*\s*([\s\S]+)$/.exec(part) ?? [];
      if (title) found.push({ title: title.replace(/[.:]$/, ''), text: rest });
      else if (titled && found.length) found.at(-1).text += `\n\n${part}`;
      else found.push(headline(part));
    });
    return found;
  }

  /** Otros libros de la biblioteca que nombra una referencia, por título o por saga. */
  function mentioned(book, text) {
    const said = ` ${fold(text).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
    const names = phrase => { const plain = fold(phrase).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return plain.length > 5 && said.includes(` ${plain} `); };
    const all = Library.all().filter(other => other.id !== book.id);
    const byTitle = all.filter(other => names(other.title));
    if (byTitle.length) return byTitle.slice(0, 2);
    const own = Spines.volumeOf(book)?.saga;
    const saga = all.filter(other => { const volume = Spines.volumeOf(other); return volume && volume.saga !== own && names(volume.saga.replace(/ (· )?era \d+.*$/, '')); });
    return saga.sort((a, b) => Spines.volumeOf(a).number - Spines.volumeOf(b).number).slice(0, 1);
  }

  /** Las líneas del título, lo más parejas posible: cuanto más cortas, más grande se escribe. */
  function titleLines(title) {
    const words = title.trim().split(/\s+/);
    const limit = title.length <= 10 ? 1 : title.length <= 24 ? 2 : title.length <= 60 ? 3 : 4;
    let best = [title];
    const width = lines => Math.max(...lines.map(line => line.length)) + lines.reduce((sum, line) => sum + line.length ** 2, 0) / 1e5; // a igual anchura, las más parejas
    const split = (rest, lines) => {
      if (!rest.length) { if (width(lines) < width(best)) best = lines; return; }
      if (lines.length === limit) return;
      for (let i = 1; i <= rest.length; i += 1) split(rest.slice(i), [...lines, rest.slice(0, i).join(' ')]);
    };
    if (words.length > 1 && words.length <= 18) split(words, []);
    else if (words.length > 18) { const each = Math.ceil(words.length / 4); best = [0, 1, 2, 3].map(i => words.slice(i * each, (i + 1) * each).join(' ')).filter(Boolean); }
    return best;
  }

  return {
    inline, titleLines, points, headline,
    /** Un ensayo no tiene final que destripar: cuenta ideas. Mismo criterio que el motor de los mundos. */
    isEssay: book => book.essay ?? /finanz|desarrollo|negocio|marketing|tecnolog|psicolog|ensayo|divulg|ciencia(?! *ficci)|empresa/i.test(book.genre),

    /** La idea, en grande; el matiz, debajo. */
    meaning(book) {
      const [idea, ...rest] = book.meaning.trim().split(/\n\s*\n/);
      return { idea, nuance: rest.join('\n\n') };
    },

    /** Cada referencia con su clase, su dibujo y los libros de la biblioteca que nombra. */
    refs(book) {
      const original = SEED_BOOKS.find(({ id }) => id === book.id);
      const kinds = original?.refs === book.refs && !book.painted ? KINDS[book.id] ?? [] : []; // si se han reescrito, ya no se sabe de qué clase son
      return points(book.refs).map((item, i) => ({ ...item, drawing: DRAWINGS[kinds[i]], owned: mentioned(book, `${item.title} ${item.text}`) }));
    },

    sagaText(book) {
      const [, name, number] = /^(.*?)[\s·,#]*(\d{1,2})$/.exec(book.series.trim()) ?? [];
      return name ? `Tomo ${number} de ${name.replace(/ · /g, ', ')}` : book.series;
    },
    /** Los demás tomos de la saga que hay en la biblioteca, en orden. */
    saga(book) {
      const volume = Spines.volumeOf(book);
      return volume ? Library.all().filter(other => other.id !== book.id && Spines.volumeOf(other)?.saga === volume.saga).sort((a, b) => Spines.volumeOf(a).number - Spines.volumeOf(b).number) : [];
    },
  };
})();
