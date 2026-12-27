/* ==========================================================================
   19. INTERFAZ: SORPRÉNDEME
   ========================================================================== */

const Draw = (() => {
  const dialog = $('#draw');
  const CARDS = 7;
  let last = null;
  let round = 0; // si se pide otra antes de que acabe el reparto, manda la última

  const shuffle = items => items.map(item => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
  const fan = (i, n) => { const turn = i - (n - 1) / 2; return `translate(${turn * 34}px, ${Math.abs(turn) * 7}px) rotate(${turn * 7}deg)`; };

  async function deal() {
    const mine = ++round;
    const wishes = Library.all().filter(Library.isWanted);
    if (!wishes.length) { dialog.close(); return; }
    const chosen = shuffle(wishes.filter(book => book.id !== last || wishes.length === 1))[0];
    last = chosen.id;
    const cards = shuffle([chosen, ...shuffle(wishes.filter(book => book !== chosen)).slice(0, CARDS - 1)]);
    $('.deal', dialog).innerHTML = html`${cards.map((book, i) => html`<div class="card ${book === chosen && 'is-chosen'}" style="${Covers.vars(book)};transform:${fan(i, cards.length)}">${Covers.jacket(book)}</div>`)}`;
    const result = $('#drawn');
    const announce = () => {
      result.innerHTML = html`<h2 id="draw-title" tabindex="-1">${chosen.title}</h2>${chosen.author && html`<p>${chosen.author}</p>`}<div class="actions"><button class="btn" type="button" data-action="draw-again">Otro</button><button class="btn btn--brass" type="button" data-action="start-reading" data-book="${chosen.id}">Empezar a leer</button></div>`;
      $('#draw-title').focus({ preventScroll: true });
    };
    result.innerHTML = html`<h2 id="draw-title" tabindex="-1">Barajando…</h2>`;
    $('#draw-title').focus({ preventScroll: true });
    if (!reducedMotion()) {
      try {
        // Se juntan en un mazo, se cortan dos veces y se abren en abanico.
        await Promise.all($$('.card', dialog).map((card, i, all) => {
          const side = i % 2 ? 1 : -1;
          return card.animate([{ transform: fan(i, all.length) }, { transform: 'none', offset: .2 }, { transform: `translateX(${side * 92}px) rotate(${side * 8}deg)`, offset: .38 }, { transform: 'none', offset: .54 }, { transform: `translateX(${-side * 92}px) rotate(${-side * 8}deg)`, offset: .72 }, { transform: 'none', offset: .86 }, { transform: fan(i, all.length) }],
            { duration: 1250, delay: i * 14, easing: 'ease-in-out' }).finished;
        }));
      } catch { return; }
    }
    if (mine !== round || !dialog.open) return;
    $('.deal', dialog).classList.add('is-dealt');
    const card = $('.is-chosen', dialog);
    const from = card.style.transform;
    card.style.transform = 'translateY(-14px) scale(1.24)';
    if (!reducedMotion()) card.animate([{ transform: from }, { transform: 'translateY(-150px) rotate(0deg) scale(1.05)', offset: .4 }, { transform: 'translateY(-14px) scale(1.24)' }], { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)' });
    announce();
  }

  dialog.addEventListener('close', () => { round += 1; dialog.replaceChildren(); $('[data-action=draw]')?.focus({ preventScroll: true }); });

  return {
    deal: () => { $('.deal', dialog).classList.remove('is-dealt'); return deal(); },
    open() {
      dialog.innerHTML = html`<button class="close" type="button" data-action="close-draw" aria-label="Cerrar">${icon('close')}</button><div class="deal" aria-hidden="true"></div><div id="drawn" aria-live="polite"></div>`;
      dialog.showModal();
      BackButton.sync();
      deal();
    },
  };
})();

