/* ==========================================================================
   4. IDIOMAS
   Idioma en que se ha leído el libro, no el original. Se guarda un código
   (ES, EN…) o, si no está en la lista, el nombre tal cual se escribió.
   ========================================================================== */

const Languages = (() => {
  const NAMES = { ES: 'Español', EN: 'Inglés', CA: 'Catalán', GL: 'Gallego', EU: 'Euskera', FR: 'Francés', IT: 'Italiano', PT: 'Portugués', DE: 'Alemán' };
  const name = code => (code ? NAMES[code] ?? code : 'Sin idioma');
  const short = code => (NAMES[code] ? code : code.slice(0, 2).toLocaleUpperCase('es'));

  /** El español se da por supuesto: solo se señalan los demás. */
  const isTagged = code => Boolean(code) && code !== 'ES';

  return {
    NAMES, name, short, isTagged,
    /** «inglés», «EN» o «en» → EN. Vacío o «sin idioma» → ''. */
    parse(text) {
      const written = String(text ?? '').trim();
      const value = fold(written);
      if (!value || value === 'sin idioma') return '';
      return Object.keys(NAMES).find(code => fold(code) === value || fold(NAMES[code]) === value) ?? written;
    },
    read: (code, status) => (code ? `${{ 'En curso': 'Leyendo', Pendiente: 'Para leer' }[status] ?? 'Leído'} en ${name(code).toLocaleLowerCase('es')}` : 'Sin idioma'),
    /** Pestaña que asoma por encima de la cubierta, sin taparla. */
    tab: code => isTagged(code) && html`<span class="lang-tab" data-lang="${code}" aria-hidden="true">${short(code)}</span>`,
  };
})();

