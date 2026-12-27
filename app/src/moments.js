/* ==========================================================================
   14. INTERFAZ: LAS PARTES DEL LIBRO
   La vista sencilla y la ficha. Las partes, sus nombres y lo que va tapado son
   los mismos que en los mundos: Portada, De qué va, Spoiler, Trasfondo y Mi
   opinión. Aquí solo se escribe la página; la mueve Reader.
   ========================================================================== */

const Moments = (() => {
  const finishedText = ({ finishedYear, finishedMonth }) => (!finishedYear ? 'Leído, sin fecha' : finishedMonth ? `Terminado en ${MONTHS[finishedMonth - 1]} de ${finishedYear}` : `Leído en ${finishedYear}`);
  const statusText = item => {
    if (Library.isRead(item)) return finishedText(item);
    const where = item.page ? `, página ${amount(item.page)}${item.pages ? ` de ${amount(item.pages)}` : ''}` : item.progress ? `, ${item.progress} %` : '';
    return Library.statusName(item.status) + (Library.isWanted(item) ? '' : where);
  };

  const TEXTS = ['meaning', 'behind', 'refs'];
  /** ¿Hay algo del trasfondo marcado como que cuenta el final? */
  const isMarked = item => TEXTS.some(name => item[name] && item[`${name}Spoils`]);
  const isCovered = item => item.opinionSpoils && Boolean(item.opinion || item.personalLesson);

  const whenFields = item => (Library.isRead(item)
    ? html`<details class="dated"><summary id="when-label">${item.finishedMonth ? 'Cambiar la fecha' : 'Poner el mes'}</summary>${DateFields.markup(item, 'when-label')}
        <button class="btn btn--link" type="button" data-action="this-month">Este mes</button></details>`
    : html`<div class="when"><button class="btn" type="button" data-status="Leído">Ya lo he terminado</button>
        ${Library.isWanted(item) ? '' : item.status === 'En curso' ? html`<button class="btn btn--link" type="button" data-status="Dejado a medias">Lo dejo a medias</button>` : html`<button class="btn btn--link" type="button" data-status="En curso">Lo estoy leyendo</button>`}</div>`);

  /** Lo primero que se puede hacer con un libro sin terminar. */
  const invitation = item => html`<button class="ir" type="button" ${Library.isWanted(item) ? html`data-action="start-reading" data-book="${item.id}"` : html`data-action="go-progress"`}>${Library.isWanted(item) ? 'Empezar a leerlo' : 'Apuntar por dónde voy'}</button>`;

  const day = date => new Date(`${date}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });

  function facts(item) {
    const { readers } = item;
    const lacks = [!item.spoiler && 'el spoiler', !item.meaning && !item.behind && 'el trasfondo', !item.refs && 'los detalles'].filter(Boolean);
    return html`<dl class="facts"><div><dt>Lectura</dt><dd><p id="reader-status">${statusText(item)}</p>${(Library.isRead(item) || Library.isWanted(item)) && html`<div id="when">${whenFields(item)}</div>`}</dd></div>
        <div><dt>Páginas</dt><dd>${item.pages ? html`${amount(item.pages)}, ${Pace.text(item.pages)} a ${Pace.PAGES_PER_HOUR} páginas por hora` : 'Sin anotar'}</dd></div>
        ${item.series && html`<div><dt>Saga</dt><dd>${Inside.sagaText(item)}${Inside.saga(item).map(other => html`<button class="enlace" type="button" data-action="jump" data-book="${other.id}">${other.title}</button>`)}</dd></div>`}
        <div><dt>Categoría</dt><dd>${item.genre}</dd></div><div><dt>Idioma</dt><dd>${Languages.name(item.lang)}</dd></div>
</dl>
      ${lacks.length > 0 && html`<p class="missing">Falta por escribir ${lacks.join(', ').replace(/, ([^,]*)$/, ' y $1')}. <button class="enlace" type="button" data-action="edit">Escribirlo</button></p>`}
      ${readers && html`<p class="origin">${readers.byHand ? 'La media de los lectores la anotaste tú.' : html`La media de los lectores es de <a href="${readers.url}" target="_blank" rel="noopener noreferrer">${readers.source}</a> y cuenta todas las ediciones. Consultada el ${day(readers.date)}.`}</p>`}
      <p class="leaf-foot"><button class="btn" type="button" data-action="edit">Editar libro y portada</button><a class="enlace" href="https://www.goodreads.com/search?q=${encodeURIComponent(`${item.title} ${item.author}`.trim())}" target="_blank" rel="noopener noreferrer">Buscarlo en Goodreads</a><button class="enlace danger" type="button" data-action="delete">Eliminar libro</button></p>`;
  }

  return {
    isMarked, isCovered, statusText, whenFields,

    /**
     * Las partes de un libro, en orden. tapada: sin terminarlo se tapa todo lo que cuenta; terminado, el spoiler y,
     * si destripa o va contado en escenas, el trasfondo. Un ensayo terminado no tiene final que tapar; si el lector dice que sí, se trata como una historia.
     */
    parts(item) {
      const read = Library.isRead(item);
      const essay = Inside.isEssay(item) && !isMarked(item);
      return [
        { id: 'portada', name: 'Portada' },
        (item.summary || item.hook) && { id: 'premisa', name: 'De qué va', sub: essay ? 'De qué trata y qué hay que recordar' : 'La historia, sin spoilers' },
        item.spoiler && { id: 'spoiler', name: essay ? 'En claro' : item.openEnded ? 'Análisis' : 'Spoiler', sub: essay ? 'Las ideas y a qué conclusión llega' : item.openEnded ? 'Lo importante, sin contar el final' : 'Todo lo que pasa y cómo acaba', covered: !read || !essay },
        TEXTS.some(name => item[name]) && { id: 'trasfondo', name: 'Trasfondo', sub: essay ? 'De dónde sale y qué se le critica' : 'Lo que el autor quiere contar de verdad', covered: !read || (!essay && (isMarked(item) || World.hasScenes(item))) },
        { id: 'opinion', name: 'Mi opinión' },
      ].filter(Boolean);
    },

    /** El contenido de una parte. Lo tapado no está en la página hasta que se pide. */
    page(part, item, { open, mineOpen }) {
      if (part.covered && !open) return Moments.veil(part, item);
      return { portada: () => Moments.hero(item), premisa: () => Moments.about(item), spoiler: () => Moments.story(item), trasfondo: () => Moments.behind(item), opinion: () => Moments.mine(item, mineOpen) }[part.id]();
    },

    hero: (item, lines = Inside.titleLines(item.title)) => html`<div class="hero"><h2 id="reader-title" tabindex="-1" aria-label="${item.title}" style="--largo:${Math.max(...lines.map(line => line.length))};--lineas:${lines.length}">${lines.map(line => html`<span class="l" aria-hidden="true">${line}</span>`)}</h2>
      <div class="ficha"><div class="portada">${Covers.jacket(item)}</div><div class="pie">
        ${(item.author || item.lang !== 'ES') && html`<p class="autor">${item.author}${item.lang !== 'ES' && html` <span class="lang-mark" data-lang="${item.lang || 'none'}">${Languages.read(item.lang, item.status)}</span>`}</p>`}
        ${Library.isRead(item) ? html`<div class="minota">${Stars.rate(item.rating)}<output class="score"></output></div>` : html`<p class="voy">${statusText(item)}</p>`}
        <p class="gancho">${item.hook || item.genre}</p>
        ${!Library.isRead(item) && html`<div class="irse">${invitation(item)}</div>`}</div></div>
      <div class="puertas">${Moments.parts(item).filter(({ sub }) => sub).map(({ id, name, sub }) => html`<button type="button" data-action="part" data-to="${id}"><b>${name}</b><small>${sub}</small></button>`)}</div></div>
      ${!Library.isRead(item) && !Library.isWanted(item) && html`<div class="carta marcha"><div id="progress">${Progress.markup(item)}</div><div id="when">${whenFields(item)}</div></div>`}`,

    about: item => html`<h2 class="sub" tabindex="-1">De qué va</h2>${Moments.pieces(Inside.points(item.summary || item.hook))}`,

    /** Un solo botón lo destapa todo: el spoiler y el trasfondo. */
    veil: ({ id, name }, item) => html`<div class="velo"><h2 class="frase" tabindex="-1">${id === 'trasfondo' ? 'El trasfondo también cuenta el final' : `${name}, por ahora tapado`}</h2>
        <button class="abrir" type="button" data-action="reveal">${id === 'trasfondo' ? 'Ver el trasfondo' : name === 'Spoiler' ? 'Ver el spoiler' : 'Verlo'}</button>
        <p class="aviso">${Library.isRead(item) ? 'Se destapa el libro entero: el spoiler y el trasfondo.' : 'Aún no lo has terminado. Si lo destapas, se ve el libro entero, también el final.'}</p></div>`,

    pieces: list => list.map(({ title, text }) => html`<section class="pieza">${title && html`<h3>${title.replace(/\*/g, '')}</h3>`}${text && prose(text)}</section>`),
    story: item => html`<h2 class="sub" tabindex="-1">${Moments.parts(item).find(({ id }) => id === 'spoiler').name}</h2>${Moments.pieces(Inside.points(item.spoiler))}
        ${item.openEnded && Library.isRead(item) && html`<p class="aviso">Este análisis no cuenta el final. <button class="enlace" type="button" data-action="edit">Completarlo</button></p>`}`,

    /** Primero la idea en grande, después qué representa cada cosa y, por último, los detalles que se escapan. */
    behind(item) {
      const { idea, nuance } = Inside.meaning(item);
      const found = item.refs ? Inside.refs(item) : [];
      return html`<h2 class="sub" tabindex="-1">Trasfondo</h2>
        ${idea && html`<section class="pieza idea">${idea.length > 220 || idea.startsWith('**') ? prose(idea) : html`<h3>${idea.replace(/\*/g, '')}</h3>`}${nuance && prose(nuance)}</section>`}
        ${item.behind && Moments.pieces(Inside.points(item.behind))}
        ${found.length > 0 && html`<section class="hall"><h3 class="sub">Detalles que se escapan</h3><ul>${found.map(({ title, text, drawing, owned }) => html`<li>${drawing && html`<svg class="dibujo" viewBox="0 0 24 24" aria-hidden="true"><path d="${drawing}"/></svg>`}
          <div>${title && html`<h4>${Inside.inline(title)}</h4>`}${text && prose(text)}${owned.map(other => html`<button class="enlace" type="button" data-action="jump" data-book="${other.id}">Lo tienes: ${other.title}</button>`)}</div></li>`)}</ul></section>`}`;
    },

    /** Mis palabras. Si destripan, esperan tapadas hasta que se pide verlas. «Con qué me quedo» solo sale si ya se escribió. */
    words: (item, open) => (isCovered(item) && !open
      ? html`<button class="btn" type="button" data-action="reveal-mine">Destripa el final. Ver mi opinión</button>`
      : html`<textarea class="words" id="opinion" name="opinion" rows="2" aria-labelledby="mine-title" placeholder="Escribe lo que quieras">${item.opinion}</textarea>
        ${item.personalLesson && html`<label class="keep" for="lesson">Con qué me quedo</label><textarea class="words" id="lesson" name="personalLesson" rows="1">${item.personalLesson}</textarea>`}
        <label class="check"><input type="checkbox" name="opinionSpoils" ${item.opinionSpoils && 'checked'}>Destripa el final: guardarla tapada</label>`),
    mine: (item, open) => html`<div class="carta mio"><h2 class="sub" id="mine-title" tabindex="-1">Mi opinión</h2>${Library.isRead(item) && Stars.input(item.rating)}
        <form id="review" autocomplete="off">${Moments.words(item, open)}</form>
        <div class="citas">${Quotes.list(item, open)}<details ${item.quotes.length > 0 && 'open'}><summary>Guardar una cita</summary>${Quotes.form()}</details></div></div>
      <div class="cierre"><div class="notas" id="gauge"></div>${facts(item)}
        <p class="missing">Falta la carpeta «${World.FOLDER}» junto a este archivo: con ella cada libro se abre en su propio mundo. Tus notas no dependen de ella.</p></div>`,
    /** Lo que no cabe en el mundo del libro, en una hoja: por dónde voy, fechas, citas con su página y datos. */
    card: (item, open) => html`${grabBar('close-card', 'Cerrar la ficha')}<div class="ficha-hoja"><h2 id="card-title">${item.title}</h2><p class="saved" id="saved" role="status"></p>
        ${!Library.isRead(item) && !Library.isWanted(item) && html`<div id="progress">${Progress.markup(item)}</div><div id="when">${whenFields(item)}</div>`}
        <h3>Mis citas</h3>${Quotes.list(item, open)}<details><summary>Guardar una cita</summary>${Quotes.form()}</details>
        <form id="review"><label class="check"><input type="checkbox" name="opinionSpoils" ${item.opinionSpoils && 'checked'}>Mi opinión destripa el final: guardarla tapada</label></form>
        <h3>Datos</h3>${facts(item)}</div>`,
    /** Mi nota y la de los lectores, una sobre otra. */
    scores({ rating, readers }) {
      return html`<p class="mia">${rating === null ? html`<span>Sin nota mía</span>` : html`${Stars.show(rating)}<span>Mi nota</span>`}</p>
        ${readers && html`<p class="suya">${Stars.readers(readers)}<span>Lectores, ${Scores.votes(readers).replace(/^S/, 's')}${Scores.isWeak(readers) && html`. <em>${readers.votes ? 'Muy pocos votos' : 'No se sabe cuántos votaron'}</em>`}</span></p>`}
        <p class="versus" id="versus">${Scores.versus({ rating, readers })}</p>`;
    },
  };
})();

