/* ==========================================================================
   6. CATEGORÍAS
   Solo afectan a cómo se reparten los libros a la vista: el género que tiene
   guardado cada libro no se toca. Un género desconocido recibe balda propia.
   ========================================================================== */

const Categories = (() => {
  // short: nombre para la navegación
  // wall: pintura de la pared · day: la misma pared con luz de día · light: color de la luz y de los dibujos · genres: géneros que recoge
  const KNOWN = [
    { id: 'fantasia', name: 'Fantasía', wall: '#1c2d55', day: '#c3d1ee', light: '#b9cdf5', genres: ['fantasia', 'fantasia epica', 'epica'] },
    { id: 'ciencia-ficcion', name: 'Ciencia ficción y distopía', short: 'Ciencia ficción', wall: '#12404a', day: '#b6dcd4', light: '#8fe0d6', genres: ['ciencia ficcion', 'terror / distopia', 'distopia'] },
    { id: 'clasicos', name: 'Clásicos', wall: '#5a2420', day: '#efcbb5', light: '#f3c79a', genres: ['clasicos', 'clasico'] },
    { id: 'misterio', name: 'Misterio y thriller', short: 'Misterio', wall: '#33284a', day: '#d4c7e6', light: '#e8c56e', genres: ['misterio / ficcion historica', 'misterio', 'thriller', 'novela negra', 'suspense', 'policiaca'] },
    { id: 'desarrollo', name: 'Desarrollo personal y psicología', short: 'Desarrollo', wall: '#6a3d1c', day: '#f1d5a6', light: '#ffd089', genres: ['desarrollo personal', 'psicologia', 'autoayuda'] },
    { id: 'dinero', name: 'Dinero y negocios', short: 'Dinero', wall: '#1f4a34', day: '#c5dcb6', light: '#e4d27c', genres: ['finanzas', 'negocios / marketing', 'negocios', 'marketing', 'economia'] },
    { id: 'tecnologia', name: 'Tecnología', wall: '#1d4260', day: '#bcd8ea', light: '#93d3f2', genres: ['tecnologia', 'programacion', 'informatica'] },
  ];

  /** Pared y luz para un género nuevo: el nombre decide siempre el mismo tono. */
  function invent(genre) {
    const key = fold(genre);
    const hash = [...key].reduce((h, c) => (h * 33 + c.codePointAt(0)) >>> 0, 11);
    const slug = key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return { id: `g-${slug}-${hash.toString(36)}`, name: genre, wall: `hsl(${hash % 360} 42% 21%)`, day: `hsl(${hash % 360} 48% 83%)`, light: `hsl(${hash % 360} 74% 80%)`, genres: [key] };
  }

  const of = genre => KNOWN.find(category => category.genres.includes(fold(genre))) ?? invent(genre);

  return {
    /** Reparte los libros en categorías: primero las conocidas y luego las nuevas, por orden alfabético. */
    group(books) {
      const groups = new Map();
      books.forEach(book => {
        const category = of(book.genre || 'Otros');
        if (!groups.has(category.id)) groups.set(category.id, { ...category, books: [] });
        groups.get(category.id).books.push(book);
      });
      const rank = ({ id }) => { const i = KNOWN.findIndex(category => category.id === id); return i < 0 ? KNOWN.length : i; };
      return [...groups.values()].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'es'));
    },
  };
})();

/* ==========================================================================
   7. ESCENAS
   Cada categoría tiene un pequeño teatro de papel en una hornacina: tres capas
   (.far, .mid, .near) que se levantan al encenderse la luz, y un objeto que
   ocupa el hueco libre de su balda.
   ========================================================================== */

const Scenery = (() => {
  const gear = (x, y, r, teeth) => {
    const points = Array.from({ length: teeth * 4 }, (_, i) => {
      const angle = ((i - .5) / (teeth * 4)) * Math.PI * 2;
      const radius = i % 4 < 2 ? r : r * .8;
      return `${(x + Math.cos(angle) * radius).toFixed(1)} ${(y + Math.sin(angle) * radius).toFixed(1)}`;
    });
    const hole = r * .34;
    return `M${points.join('L')}ZM${x + hole} ${y}a${hole} ${hole} 0 1 0 ${-hole * 2} 0a${hole} ${hole} 0 1 0 ${hole * 2} 0Z`;
  };
  const dots = points => points.map(([x, y, r]) => html`<circle cx="${x}" cy="${y}" r="${r}" class="lit"/>`);
  const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i));

  const SCENES = {
    'fantasia': html`<g class="far">${dots([[48, 82, 1.8], [84, 44, 1.4], [206, 96, 1.8], [126, 32, 1.6], [60, 126, 1.2], [214, 140, 1.3]])}<path class="lit" d="M170 54a32 32 0 1 0 24 50 36 36 0 0 1-24-50Z"/><path class="t1" d="M0 214 42 150l26 34 40-66 34 52 26-32 82 86v86H0Z"/></g>
      <g class="mid"><path class="t2" d="M88 300V176h-6v-20h8v8h8v-8h8v8h8v-8h8v20h-6v26h22v-74h-7v-22h9v9h9v-9h9v9h9v-9h9v22h-7v62h18v-34h-5v-16h7v7h7v-7h7v7h7v-7h7v16h-5V300ZM84 156l18-34 18 34ZM136 106l24-48 24 48ZM182 148l16-30 16 30Z"/><path class="lit" d="M98 190h8v14h-8ZM156 128h9v17h-9ZM194 176h7v13h-7ZM156 176h9v17h-9Z"/></g>
      <g class="near"><path class="t3" d="M0 262q52-34 104-6 60 30 146-14v58H0ZM18 262l14-46 14 46ZM40 268l11-36 11 36ZM210 254l14-48 14 48Z"/></g>`,
    'ciencia-ficcion': html`<g class="far"><circle cx="122" cy="100" r="33" class="lit"/><circle cx="190" cy="66" r="13" class="lit" opacity=".75"/><circle cx="62" cy="62" r="8" class="lit" opacity=".6"/><g class="line"><ellipse cx="122" cy="100" rx="92" ry="25" transform="rotate(-18 122 100)"/><ellipse cx="122" cy="100" rx="66" ry="17" transform="rotate(24 122 100)"/></g></g>
      <g class="mid"><path class="t1" d="M0 220h22v-46h26v28h18v-62h24v44h20v-30h24v58h18v-84h28v52h20v-26h26v46h24v100H0Z"/><path class="t2" d="m52 300 74-116 74 116Z"/><path class="t1" d="m126 184 26 116h48Z"/></g>
      <g class="near"><path class="t3" d="M0 272q120-20 250 0v28H0ZM121 243a4.500 4.500 0 1 1 9 0l4 13-2 21h-4l-2-12-2 12h-4l-2-21Z"/></g>`,
    'clasicos': html`<g class="far"><circle cx="125" cy="112" r="64" class="lit" opacity=".32"/><circle cx="125" cy="112" r="42" class="lit" opacity=".5"/></g>
      <g class="mid"><path class="t1" d="M36 126 125 74l89 52v14H36Z"/><path class="t2" d="M44 140h162v10H44ZM52 156h22v5h-3v92h3v6H52v-6h3v-92h-3ZM93 156h22v5h-3v92h3v6H93v-6h3v-92h-3ZM135 156h22v5h-3v92h3v6h-22v-6h3v-92h-3ZM176 156h22v5h-3v92h3v6h-22v-6h3v-92h-3Z"/><circle cx="125" cy="115" r="10" class="lit"/></g>
      <g class="near"><path class="t3" d="M38 259h174v12H38ZM24 271h202v13H24ZM8 284h234v16H8Z"/></g>`,
    'misterio': html`<g class="far"><path class="t1" d="M52 0h146v300H52Z"/><path class="t3" opacity=".45" d="M68 40h50v54H68ZM132 40h50v54h-50ZM68 222h50v62H68ZM132 222h50v62h-50Z"/></g>
      <g class="mid"><path class="lit" opacity=".25" d="m125 160-92 140h184Z"/><circle cx="125" cy="150" r="46" class="t3"/><path class="lit" d="M125 120a20 20 0 0 1 11 37l9 35h-40l9-35a20 20 0 0 1 11-37Z"/></g>
      <g class="near"><path class="t3" d="M0 268h250v32H0ZM178 268v-44q-7-4-6-16-8-1-9-5 10 0 13-5l3-16h17l4 16q4 4 13 5-1 4-9 5 1 12-6 16 15 7 17 44Z"/></g>`,
    'desarrollo': html`<g class="far"><circle cx="125" cy="158" r="54" class="lit"/><g class="lit" opacity=".7">${repeat(11, i => html`<path d="M122.500 88h5l-1.500-34h-2Z" transform="rotate(${-90 + i * 18} 125 158)"/>`)}</g></g>
      <g class="mid"><path class="t1" d="M0 204q62-52 126-10 60 36 124-8v114H0Z"/><path class="t2" d="M0 240q84-48 160-8 42 20 90 0v68H0Z"/></g>
      <g class="near"><path class="t3" d="M0 276q120-26 250 0v24H0ZM195 274q3-42-2-66l7-1q3 26 3 67ZM164 196a20 20 0 0 1 14-19 20 20 0 0 1 38-8 24 24 0 0 1-8 45 26 26 0 0 1-24 2 20 20 0 0 1-20-20Z"/></g>`,
    'dinero': html`<g class="far"><circle cx="125" cy="104" r="60" class="lit" opacity=".25"/><path class="t1" d="M22 300v-78h28v78ZM60 300V196h28v104ZM98 300V212h28v88ZM136 300V166h28v134ZM174 300V142h28v158ZM212 300V112h28v188Z"/></g>
      <g class="mid"><path class="lit" d="M122 74h6v154h-6ZM125 62a8 8 0 1 1 0 16 8 8 0 0 1 0-16ZM60 95l65-13 65 13-1 5-64-12-64 12Z"/><path class="line" d="m62 98-24 58M62 98l24 58M188 98l-24 58M188 98l24 58"/><path class="t3" d="M34 156h56q-4 22-28 22t-28-22ZM160 156h56q-4 22-28 22t-28-22ZM92 228h66l8 14H84Z"/></g>
      <g class="near"><path class="t3" d="M0 266h250v34H0Z"/>${[[34, 3], [66, 5], [186, 4], [216, 2]].map(([x, n]) => repeat(n, i => html`<rect x="${x - 14}" y="${259 - i * 8}" width="29" height="7" rx="3" class="lit" opacity="${.95 - i * .06}"/>`))}</g>`,
    'tecnologia': html`<g class="far"><path class="line" d="M20 300V210l32-32V92M60 300v-66l26-26V56M190 300v-60l-30-30V40M228 300V190l-22-22V84"/>${dots([[52, 90, 5], [86, 54, 5], [160, 38, 5], [206, 82, 5]])}</g>
      <g class="mid"><path fill-rule="evenodd" class="t2" d="${gear(104, 158, 62, 12)}"/><path fill-rule="evenodd" class="lit" d="${gear(180, 104, 34, 9)}"/></g>
      <g class="near"><path class="t3" d="M34 232h182v52H34ZM10 284h230v16H10Z"/><path class="lit" d="M52 247h38v5H52ZM52 260h64v5H52ZM100 247h24v5h-24Z"/></g>`,
  };

  /** Escena para un género nuevo: un libro abierto del que sale su inicial. */
  const openBook = name => html`<g class="far"><g class="lit" opacity=".35">${repeat(9, i => html`<path d="M119 226h12L143 40h-36Z" transform="rotate(${-64 + i * 16} 125 226)"/>`)}</g></g>
    <g class="mid"><circle cx="125" cy="126" r="46" class="t3"/><text x="125" y="149" text-anchor="middle" class="lit initial">${[...name.trim()][0]?.toLocaleUpperCase('es') ?? ''}</text></g>
    <g class="near"><path class="lit" d="M125 236q-40-26-92-14v52q52-12 92 12 40-24 92-12v-52q-52-12-92 14Z"/><path class="t3" d="M123 236h4v52h-4ZM0 288h250v12H0Z"/></g>`;

  const OBJECTS = {
    'fantasia': html`<path class="wood" d="M34 146h52v14H34Z"/><path class="wire" d="M48 62a12 14 0 1 1 24 0"/><path class="glass" d="M42 84h36v54H42Z"/><path class="flame" d="M60 98q12 14 0 28-12-14 0-28Z"/><path class="brass" d="M42 138h36v8H42ZM44 74h32l5 10H39ZM52 62h16l8 12H44ZM42 84h3v54h-3ZM75 84h3v54h-3ZM54 126h12v12H54Z"/>`,
    'ciencia-ficcion': html`<path class="wood" d="M38 148h44l6 12H32Z"/><path class="brass" d="M57 88h6v60h-6Z"/><g class="wire"><ellipse cx="60" cy="72" rx="48" ry="14" transform="rotate(-16 60 72)"/><ellipse cx="60" cy="72" rx="34" ry="10" transform="rotate(22 60 72)"/></g><circle cx="60" cy="72" r="17" class="flame"/><circle cx="106" cy="59" r="6" class="glass"/><circle cx="31" cy="60" r="5" class="brass"/>`,
    'clasicos': html`<path class="wood" d="M22 150h76v10H22Z"/><path class="ink" d="M34 150q-4-32 16-34h20q20 2 16 34Z"/><path class="brass" d="M48 106h24v10H48Z"/><path class="paper" d="M60 112q-2-44 34-90-2 50-30 78Z"/><path class="wire" d="M60 116q8-52 32-90"/>`,
    'misterio': html`<path class="brass" d="M28 152h64v8H28ZM52 116h16l4 36H48ZM42 108h36v8H42Z"/><path class="wire" d="M72 148a13 13 0 1 0 0-24"/><path class="paper" d="M50 66q10-6 20 2v40H50Z"/><path class="flame" d="M60 32q13 17 0 32-13-15 0-32Z"/>`,
    'desarrollo': html`<path class="leaf-g" d="M59 108q-5-40 3-78 6 36 1 78ZM57 106Q26 94 20 60q32 10 40 44ZM62 104q6-34 40-42-6 36-38 44ZM56 78q-22-8-26-32 24 6 28 28ZM64 72q4-22 26-30-2 24-24 34Z"/><path class="clay" d="M36 114h48l-6 46H42ZM32 106h56v10H32Z"/>`,
    'dinero': html`<path class="wood" d="M20 152h80v8H20Z"/>${[[36, 6], [64, 9], [90, 3]].map(([x, n]) => repeat(n, i => html`<rect x="${x - 13 + (i % 2)}" y="${144 - i * 9}" width="26" height="8" rx="3" class="brass"/>`))}`,
    'tecnologia': html`<path class="wire" d="M60 84 32 42M60 84l30-36"/><path class="wood" d="M18 84h84v76H18Z"/><path class="flame" d="M28 94h44v34H28Z"/><path class="brass" d="M80 95h14v14H80ZM80 115h14v14H80ZM28 138h64v3H28ZM28 146h64v3H28Z"/>`,
  };
  const hourglass = html`<path class="glass" d="M38 49h44q0 32-18 50 18 20 18 52H38q0-32 18-52-18-18-18-50Z"/><path class="flame" d="M44 74h32q-4 14-16 24-12-10-16-24ZM42 151q2-20 18-26 16 6 18 26ZM59 98h2v28h-2Z"/><path class="brass" d="M32 49h4v102h-4ZM84 49h4v102h-4Z"/><path class="wood" d="M30 40h60v9H30ZM30 151h60v9H30Z"/>`;

  return {
    niche: ({ sceneId, name }) => html`<svg class="scene" viewBox="0 0 250 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${SCENES[sceneId] ?? openBook(name)}</svg>`,
    object: ({ sceneId }) => html`<svg class="object" viewBox="0 0 120 160" aria-hidden="true">${OBJECTS[sceneId] ?? hourglass}</svg>`,
  };
})();

