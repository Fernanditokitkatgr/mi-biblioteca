/* ==========================================================================
   15. INTERFAZ: PÁGINAS Y CITAS DE LA FICHA
   ========================================================================== */

/** «Por dónde voy»: página actual y total, con el marcapáginas que avanza. */
const Progress = (() => {
  const ended = (page, pages) => Boolean(page && pages && page >= pages);
  const note = book => (book.page && book.pages ? `${book.progress} % leído` : book.progress ? `Tenías anotado el ${book.progress} %${book.pages ? `, más o menos la página ${amount(Math.round((book.pages * book.progress) / 100))} de ${amount(book.pages)}` : ''}. Con la página exacta se calcula solo.` : '');
  const place = progress => `--avance:${(progress ?? 0) / 100}`;

  return {
    markup: book => ['En curso', 'Dejado a medias'].includes(book.status) && html`<form class="pages" autocomplete="off">
      <h3 id="pages-title">Por dónde voy</h3>
      <div class="track" id="track" style="${place(book.progress)}" aria-hidden="true"><span class="read"></span><span class="mark"><i></i></span></div>
      <div class="when" role="group" aria-labelledby="pages-title"><label for="page">Página</label><input class="paper-field" id="page" name="page" inputmode="numeric" maxlength="5" value="${book.page ?? ''}">
        <label for="pages">de</label><input class="paper-field" id="pages" name="pages" inputmode="numeric" maxlength="5" value="${book.pages ?? ''}" placeholder="Total"><span id="pages-note">${note(book)}</span>
        <p class="problem" role="alert"></p></div>
      <div class="arrived" id="arrived" role="status">${ended(book.page, book.pages) && Progress.offer()}</div></form>`,

    /** Al llegar al final se propone; quien decide es el lector. */
    offer: () => html`<p>Has llegado a la última página.</p><button class="btn btn--brass" type="button" data-status="Leído">Pasarlo a leídos</button>`,

    /** Devuelve las páginas listas para guardar, o null (y lo explica al lado) si no valen. */
    read() {
      const inputs = [$('#page'), $('#pages')];
      const [page, pages] = inputs.map(input => input.value.trim());
      const odd = [page, pages].some(text => text && !/^[1-9]\d*$/.test(text));
      const beyond = !odd && page && pages && Number(page) > Number(pages);
      const problem = odd ? 'Escribe solo el número de página.' : beyond ? 'La página no puede pasar del total.' : '';
      const show = () => { $('#progress .problem').textContent = problem; $('#page').setAttribute('aria-invalid', String(Boolean(problem))); };
      // Al escribir el total, «4» de «480» es menor que la página: el aviso espera a salir del campo.
      if (beyond && document.activeElement === inputs[1]) inputs[1].addEventListener('blur', () => { if (inputs[1]?.value.trim() === pages) show(); }, { once: true }); else show();
      if (problem) { $('#arrived').replaceChildren(); return null; }
      if (page && pages) {
        const progress = Math.round((page / pages) * 100);
        $('#track').setAttribute('style', place(progress));
        $('#pages-note').textContent = `${page === pages ? 100 : Math.min(99, Math.max(1, progress))} % leído`;
      } else $('#pages-note').textContent = '';
      const arrived = ended(Number(page), Number(pages));
      if (arrived !== Boolean($('#arrived').firstElementChild)) $('#arrived').innerHTML = arrived ? Progress.offer() : '';
      return { page, pages };
    },
  };
})();

/** Citas de un libro. Las que destripan esperan tapadas, y su texto no está en la página hasta que se pide. */
const Quotes = (() => {
  let open = false; // se ha pedido ver lo que destripa, en esta apertura del libro
  const book = () => Library.find(Reader.currentId());
  const source = quote => quote.page && html`<cite>Página ${quote.page}</cite>`;

  const item = quote => (quote.spoils && !open
    ? html`<li><button class="enlace" type="button" data-action="reveal-mine">Cita que destripa${quote.page && `, página ${quote.page}`}. Verla</button></li>`
    : html`<li data-quote-id="${quote.id}"><blockquote>${quote.text}</blockquote>${source(quote)}
        <span class="quote-tools"><button class="btn btn--link" type="button" data-action="edit-quote" data-quote="${quote.id}">Editar</button><button class="btn btn--link" type="button" data-action="drop-quote" data-quote="${quote.id}">Quitar</button></span></li>`);

  const refresh = () => { if ($('#quote-list')) $('#quote-list').innerHTML = html`${[...book().quotes].reverse().map(item)}`; };

  function clear() {
    const form = $('#quote-form');
    form.reset();
    delete form.dataset.quote;
    $('.btn', form).textContent = 'Guardar cita';
  }

  /** Guarda lo que haya en el formulario. También al cerrar la ficha: una cita a medio apuntar no se pierde. */
  async function commit() {
    const form = $('#quote-form');
    const text = form?.elements.quote.value.trim();
    if (!text) return true;
    const id = form.dataset.quote ?? `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    form.dataset.quote = id; // dos avisos seguidos (cerrar y salir) no la duplican
    try {
      await Library.saveQuote(Reader.currentId(), { id, text, page: form.elements.quotePage.value.trim(), spoils: form.elements.quoteSpoils.checked });
      Reader.touch('Cita guardada');
      if (form.isConnected) { clear(); refresh(); }
      return true;
    } catch (error) { if (form.isConnected) $('.problem', form).textContent = error.message; return false; }
  }

  document.addEventListener('submit', async event => {
    if (event.target.id === 'quote-form' && await commit()) $('#quote-form').elements.quote.focus();
  });

  return {
    commit, refresh,
    /** La última guardada va primero. */
    list(current, isOpen) {
      open = isOpen;
      return html`<ul class="quotes" id="quote-list">${[...current.quotes].reverse().map(item)}</ul>`;
    },
    reveal() { open = true; refresh(); },
    form() {
      return html`<form id="quote-form" autocomplete="off"><textarea class="words" name="quote" rows="1" aria-label="Una frase que quiero guardar" placeholder="La frase, tal como está en el libro"></textarea>
          <div class="quote-row"><label>Página <input class="paper-field" name="quotePage" maxlength="12"></label><label class="check"><input type="checkbox" name="quoteSpoils">Destripa: taparla</label><button class="btn">Guardar cita</button></div><p class="problem" role="alert"></p></form>`;
    },
    async edit(id) {
      if (!await commit()) return;
      const quote = book().quotes.find(other => other.id === id);
      const form = $('#quote-form');
      form.dataset.quote = id;
      form.elements.quote.value = quote.text;
      form.elements.quotePage.value = quote.page;
      form.elements.quoteSpoils.checked = quote.spoils;
      $('.btn', form).textContent = 'Guardar cambios';
      form.elements.quote.focus();
    },
    async remove(id) {
      if (!await Notice.ask({ title: '¿Quitar esta cita?', body: 'Se borrará de este libro.', action: 'Quitar cita', danger: true })) return;
      try {
        await Library.removeQuote(Reader.currentId(), id);
        if ($('#quote-form').dataset.quote === id) clear();
        refresh();
        Reader.touch('Cita quitada');
        $('#quote-form').elements.quote.focus();
      } catch (error) { Notice.toast(error.message, true); }
    },
  };
})();

