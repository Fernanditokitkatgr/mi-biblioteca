/* ==========================================================================
   15. INTERFAZ: FECHAS
   ========================================================================== */

/** Mes y año con su propio aviso: un año a medio escribir no bloquea lo demás. */
const DateFields = {
  markup: (book, labelId) => html`<div class="when" role="group" aria-labelledby="${labelId}">
      <select class="paper-field" name="finishedMonth" aria-label="Mes"><option value="">Mes</option>${MONTHS.map((month, i) => html`<option value="${i + 1}" ${book.finishedMonth === i + 1 && 'selected'}>${month}</option>`)}</select>
      <input class="paper-field" name="finishedYear" inputmode="numeric" maxlength="4" placeholder="Año" aria-label="Año" value="${book.finishedYear}">
      <p class="problem" role="alert"></p></div>`,

  /** Devuelve los campos listos para guardar, o null (y lo explica al lado) si aún no valen. */
  read(group) {
    const month = $('[name=finishedMonth]', group).value;
    const input = $('[name=finishedYear]', group);
    const year = input.value.trim();
    const problem = year && !isYear(year) ? 'El año tiene que tener cuatro cifras, entre 1900 y 2100.' : month && !year ? 'Falta el año.' : '';
    // Mientras se teclean las primeras cifras no se regaña: el aviso espera a salir del campo.
    const typing = document.activeElement === input && year.length < 4;
    const show = () => { $('.problem', group).textContent = problem; input.setAttribute('aria-invalid', String(Boolean(problem))); };
    if (problem && typing) input.addEventListener('blur', () => { if (input.value.trim() === year) show(); }, { once: true }); else show();
    return problem ? null : { finishedYear: year, finishedMonth: month };
  },
};

/** «Fechas de lectura»: en una sola lista, los leídos a los que les falta el mes o el año. Nada obliga a rellenarla. */
const DatesPanel = (() => {
  const dialog = $('#dates');
  let opener = null;

  const row = (book, i) => html`<li data-date="${book.id}" style="${Covers.vars(book)}"><span class="mini">${Covers.jacket(book)}</span>
    <div><p id="date-${i}"><b>${book.title}</b> ${book.author}</p>${DateFields.markup(book, `date-${i}`)}<p class="saved" role="status"></p></div></li>`;

  dialog.addEventListener('input', async event => {
    const item = event.target.closest('[data-date]');
    const saved = $('.saved', item);
    const date = DateFields.read($('.when', item));
    saved.textContent = '';
    if (!date) return;
    try {
      await Library.saveReview(item.dataset.date, date);
      saved.classList.remove('is-error');
      saved.textContent = date.finishedYear ? 'Guardado' : 'Sin fecha';
    } catch (error) { saved.classList.add('is-error'); saved.textContent = error.message; }
  });
  dialog.addEventListener('submit', event => event.preventDefault());
  Gestures.sheet(dialog, async from => { await Gestures.lower(dialog, from); dialog.close(); });
  dialog.addEventListener('close', () => { Gestures.drop(dialog); Shelf.render({ entering: true }); (opener?.checkVisibility() ? opener : $('#years button') ?? Shelf.home())?.focus({ preventScroll: true }); });

  return {
    open() {
      const books = Library.withoutMonth();
      opener = document.activeElement;
      $('#dates-list').innerHTML = books.length ? html`${books.map(row)}` : html`<li class="all-set">Todos tus libros leídos tienen mes y año.</li>`;
      dialog.showModal();
      if (Layout.phone) Gestures.raise(dialog);
      dialog.scrollTop = 0;
      BackButton.sync();
    },
    close: () => dialog.close(),
  };
})();

