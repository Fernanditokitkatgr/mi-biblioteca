/* ==========================================================================
   16. INTERFAZ: AÑADIR Y EDITAR
   ========================================================================== */

const Editor = (() => {
  const dialog = $('#editor');
  let session = null; // { id, cover, hidden, initial }: hidden son los textos tapados que aún no se han enseñado

  const option = (value, label, selected) => html`<option value="${value}" ${value === selected && 'selected'}>${label}</option>`;
  const BLANK = { title: '', author: '', genre: '', status: 'Leído', progress: null, lang: '', series: '', summary: '', spoiler: '', meaning: '', behind: '', refs: '', hook: '', pages: null, readersScore: '', readersVotes: '', readersSource: '' };

  /** Área de texto o, si destripa, un botón para enseñarla. */
  const secretField = (name, label, book) => html`<div class="wide"><label class="cap" for="f-${name}">${label}</label><div data-field="${name}">${session.hidden.has(name)
    ? html`<button class="btn" id="f-${name}" type="button" data-reveal="${name}">Está tapado. Mostrarlo para editar</button>`
    : html`<textarea class="paper-field" id="f-${name}" name="${name}">${book[name]}</textarea>`}</div></div>`;

  const form = (book, id) => html`${grabBar('close-editor', id ? 'Cerrar sin guardar' : 'Cerrar sin añadir')}<form id="book-form" novalidate>
    <h2 id="editor-title">${id ? 'Editar libro' : 'Añadir libro'}</h2>
    <div class="grid">
      <div class="wide cover-row"><div id="cover-preview"></div><div>
        <input class="sr-only" id="cover-file" type="file" accept="image/*"><label class="btn" for="cover-file">Elegir portada</label>
        <button class="btn btn--link" type="button" data-action="search-cover">Buscarla en Google</button>
        <button class="btn btn--link" type="button" data-action="drop-cover" id="drop-cover"></button>
        <small>Se reduce y se guarda en este navegador.</small></div></div>
      <label class="wide"><span>Título</span><input class="paper-field" name="title" required value="${book.title}"></label>
      <label class="wide"><span>Autor o autora</span><input class="paper-field" name="author" required value="${book.author}"></label>
      <label><span>Estado</span><select class="paper-field" name="status">${Library.STATUSES.map(status => option(status, Library.statusName(status), book.status))}</select></label>
      <label><span>Género</span><input class="paper-field" name="genre" list="genres" value="${book.genre}"><datalist id="genres">${Library.genres().map(genre => html`<option value="${genre}"></option>`)}</datalist></label>
      ${book.page && book.pages ? html`<p id="progress-field">El avance sale de las páginas que anotas en la ficha.</p>` : html`<label id="progress-field"><span>Leído hasta el (%)</span><input class="paper-field" name="progress" type="number" inputmode="numeric" min="1" max="99" value="${book.progress ?? ''}"></label>`}
      <label><span>Páginas</span><input class="paper-field" name="pages" inputmode="numeric" maxlength="5" value="${book.pages ?? ''}"></label>
      <label><span>Serie y número</span><input class="paper-field" name="series" value="${book.series}"></label>
      <label class="wide"><span>Idioma en que lo he leído</span><input class="paper-field" name="lang" list="lang-names" placeholder="Sin idioma" value="${book.lang && Languages.name(book.lang)}"><datalist id="lang-names">${Object.values(Languages.NAMES).map(name => html`<option value="${name}"></option>`)}</datalist></label>
      <details class="more" ${(id || !Layout.phone) && 'open'}><summary>Los textos del libro</summary><div class="grid">
      <label class="wide"><span>Por qué apetece leerlo, en un par de frases</span><textarea class="paper-field" name="hook">${book.hook}</textarea></label>
      <label class="wide"><span>De qué va, sin spoilers</span><textarea class="paper-field" name="summary">${book.summary}</textarea></label>
      ${secretField('spoiler', 'El spoiler: qué pasa y cómo acaba', book)}
      ${secretField('meaning', 'Trasfondo: la idea', book)}
      <label class="wide check"><input type="checkbox" name="meaningSpoils" ${book.meaningSpoils && 'checked'}>La idea destripa el final: taparla</label>
      ${secretField('behind', 'Trasfondo: qué representa cada cosa', book)}
      <small class="wide">Una pieza por párrafo. Si empieza por **Un título.**, sale en grande.</small>
      <label class="wide check"><input type="checkbox" name="behindSpoils" ${book.behindSpoils && 'checked'}>Esto destripa el final: taparlo</label>
      ${secretField('refs', 'Trasfondo: detalles que se escapan', book)}
      <label class="wide check"><input type="checkbox" name="refsSpoils" ${book.refsSpoils && 'checked'}>Los detalles destripan el final: taparlos</label>
      <fieldset class="wide readers"><legend>Nota de otros lectores</legend><small>${book.readers && !book.readers.byHand ? `Ahora sale la de ${book.readers.source}. Si anotas otra aquí, manda la tuya.` : 'Opcional: cópiala de donde la hayas visto. La tuya se pone en la ficha.'}</small>
        <label><span>Media, sobre 5</span><input class="paper-field" name="readersScore" inputmode="decimal" maxlength="4" value="${book.readersScore}"></label><label><span>Votos</span><input class="paper-field" name="readersVotes" inputmode="numeric" maxlength="9" value="${book.readersVotes}"></label><label><span>De dónde es</span><input class="paper-field" name="readersSource" maxlength="40" placeholder="Goodreads" value="${book.readersSource}"></label></fieldset>
      </div></details>
    </div>
    <p class="problem" id="editor-problem" role="alert"></p>
    <div class="actions"><button class="btn btn--link" type="button" data-action="close-editor">Cancelar</button><button class="btn btn--brass">${id ? 'Guardar cambios' : 'Añadir libro'}</button></div>
  </form>`;

  const fieldsOf = () => $('#book-form').elements;
  /** Lleva al campo que falla, aunque esté plegado. */
  const show = field => { const fold = field.closest('details'); if (fold) fold.open = true; field.focus(); };
  const problem = message => { $('#editor-problem').textContent = message; };

  function draft() {
    const fields = fieldsOf();
    const text = name => fields[name].value.trim();
    const progress = fields.progress && Number(text('progress'));
    const status = text('status');
    const book = {
      title: text('title'), author: text('author'), genre: text('genre') || 'Otros', status, lang: Languages.parse(text('lang')), series: text('series'),
      summary: text('summary'), hook: text('hook'), readersScore: text('readersScore').replace('.', ','), readersVotes: text('readersVotes').replace(/[.\s]/g, ''), readersSource: text('readersSource'), meaningSpoils: fields.meaningSpoils.checked, behindSpoils: fields.behindSpoils.checked, refsSpoils: fields.refsSpoils.checked,
    };
    if (text('pages') !== session.pages) book.pages = text('pages'); // sin tocarlo, sigue mandando el catálogo
    if (fields.progress) book.progress = ['En curso', 'Dejado a medias'].includes(status) && progress >= 1 && progress <= 99 ? Math.round(progress) : null;
    ['spoiler', 'meaning', 'behind', 'refs'].filter(name => !session.hidden.has(name)).forEach(name => { book[name] = text(name); });
    return book;
  }

  const fingerprint = () => JSON.stringify([draft(), session.cover]);

  /** Cierra sin guardar, preguntando antes si hay algo escrito. */
  async function requestClose() {
    if (session.initial !== fingerprint() && !await Notice.ask({ title: '¿Descartar lo que has escrito?', body: 'Los cambios de este formulario no se han guardado.', action: 'Descartar', danger: true })) return;
    finish();
  }
  function finish() { session = null; dialog.close(); }

  function showCover() {
    const book = { ...draft(), id: session.id ?? 'nuevo' };
    const kept = session.id && Library.userCover(session.id);
    const src = session.cover === undefined ? kept : session.cover;
    const fallback = session.id && Covers.hasOriginal(session.id) ? SEED_COVERS[session.id].src : null;
    $('#cover-preview').innerHTML = html`<div class="stand-in" style="--ratio:.66;--spine:#6b4a3c">${Covers.jacket({ ...book, title: book.title || 'Sin portada' }, src || fallback)}</div>`;
    $('#drop-cover').hidden = !src;
    $('#drop-cover').textContent = fallback ? 'Volver a la original' : 'Quitar portada';
  }

  function toggleProgress() { $('#progress-field').hidden = !['En curso', 'Dejado a medias'].includes(fieldsOf().status.value); }

  async function save() {
    const book = draft();
    const isNew = !session.id;
    // Lo que solo se quiere leer puede apuntarse sin saber de quién es.
    const absent = [...(isNew && book.status !== 'Pendiente' ? ['title', 'author'] : ['title'])].find(name => !book[name]);
    if (absent) {
      problem(absent === 'title' ? 'Escribe el título del libro.' : 'Escribe quién es el autor o la autora.');
      show(fieldsOf()[absent]);
      return;
    }
    const odd = book.pages && !/^[1-9]\d*$/.test(book.pages) ? ['pages', 'Escribe solo el número de páginas.']
      : book.readersScore && Library.parseScore(book.readersScore) === null ? ['readersScore', 'La media de los lectores va de 0 a 5, por ejemplo 4,2.']
        : book.readersVotes && !/^[1-9]\d*$/.test(book.readersVotes) ? ['readersVotes', 'Escribe solo el número de votos.'] : null;
    if (odd) { problem(odd[1]); show(fieldsOf()[odd[0]]); return; }
    try {
      const id = await Library.saveBook(session.id, book, session.cover);
      finish();
      if (isNew) {
        Shelf.reset();
        if (Layout.phone) Phone.show(book.status === 'Pendiente' ? 'quiero' : 'libros');
        await Reader.open(id, `shelf:${id}`);
        Notice.toast(`«${book.title}» ya está en tu biblioteca`);
      } else {
        Reader.refresh();
        Notice.toast('Cambios guardados');
      }
    } catch (error) { problem(error.message); }
  }

  // Bajar la hoja es cerrar: si hay algo escrito se pregunta, y si no se descarta vuelve a su sitio.
  Gestures.sheet(dialog, async from => {
    const settled = session.initial === fingerprint();
    if (settled) { await Gestures.lower(dialog, from); finish(); return; }
    Gestures.drop(dialog);
    requestClose();
  });
  dialog.addEventListener('submit', event => { event.preventDefault(); save(); });
  dialog.addEventListener('cancel', event => { if (event.target === dialog) { event.preventDefault(); requestClose(); } });
  // Si el navegador lo cierra a la fuerza (Esc repetido), el formulario vuelve con lo escrito.
  dialog.addEventListener('close', event => {
    if (event.target !== dialog || !session) return;
    dialog.showModal();
    if ($('#ask').open) $('#ask').close(); // había quedado debajo; cerrarla equivale a «Cancelar»
    else requestClose();
  });
  dialog.addEventListener('click', event => {
    const button = event.target.closest('[data-reveal]');
    if (!button) return;
    const name = button.dataset.reveal;
    const untouched = session.initial === fingerprint();
    session.hidden.delete(name);
    button.outerHTML = html`<textarea class="paper-field" id="f-${name}" name="${name}">${Library.find(session.id)[name]}</textarea>`;
    $(`#f-${name}`).focus();
    if (untouched) session.initial = fingerprint(); // enseñar no es cambiar
  });
  dialog.addEventListener('input', event => {
    problem('');
    if (event.target.name === 'status') toggleProgress();
    if (['title', 'author', 'genre'].includes(event.target.name)) showCover();
  });
  dialog.addEventListener('change', async event => {
    if (event.target.id !== 'cover-file' || !event.target.files[0]) return;
    try { session.cover = await Covers.shrink(event.target.files[0]); showCover(); } catch (error) { problem(error.message); }
    event.target.value = '';
  });

  return {
    async open(id = null, status = 'Leído') {
      if (id && !(await Reader.flush() && await Quotes.commit())) return;
      const book = id ? Library.find(id) : { ...BLANK, status };
      session = { id, cover: undefined, pages: String(book.pages ?? ''), hidden: new Set([book.spoiler && 'spoiler', book.meaningSpoils && book.meaning && 'meaning', book.behindSpoils && book.behind && 'behind', book.refsSpoils && book.refs && 'refs'].filter(Boolean)) };
      dialog.innerHTML = form(book, id);
      dialog.showModal();
      dialog.scrollTop = 0;
      Gestures.drop(dialog);
      if (Layout.phone) Gestures.raise(dialog);
      // Al añadir se escribe enseguida; al editar en el teléfono, el teclado taparía justo lo que se viene a mirar.
      if (id && Layout.phone) { $('#editor-title').tabIndex = -1; $('#editor-title').focus({ preventScroll: true }); } else fieldsOf().title.focus({ preventScroll: true });
      showCover();
      toggleProgress();
      session.initial = fingerprint();
      BackButton.sync();
    },
    requestClose,
    dropCover() { session.cover = null; showCover(); },
    searchCover() {
      const { title, author } = draft();
      window.open(`https://www.google.com/search?udm=2&q=${encodeURIComponent(`${title} ${author} portada libro`)}`, '_blank', 'noopener,noreferrer');
    },
  };
})();

