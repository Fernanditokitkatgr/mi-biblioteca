/* ==========================================================================
   17. BOTÓN ATRÁS
   Mientras hay algo abierto existe una entrada extra en el historial: «Atrás»
   lo cierra en lugar de salir de la biblioteca. Funciona también con file://.
   ========================================================================== */

const BackButton = (() => {
  const isMarked = () => history.state?.overlay === true;
  let leaving = false; // el retroceso lo hemos pedido nosotros
  const closers = { ask: dialog => dialog.close(), cats: () => Cats.close(), finder: () => Finder.close(), arrange: () => Arrange.close(), editor: () => Editor.requestClose(), dates: () => DatesPanel.close(), goal: dialog => dialog.close(), draw: dialog => dialog.close(), recap: dialog => dialog.close(), backup: dialog => dialog.close(), card: () => Reader.closeCard(), reader: () => Reader.close(), world: () => Reader.close() };
  const topDialog = () => Object.keys(closers).map(id => $(`#${id}`)).find(dialog => dialog?.open);

  function sync() {
    if (leaving) return;
    if (topDialog() && !isMarked()) history.pushState({ overlay: true }, '');
    else if (!topDialog() && isMarked()) { leaving = true; history.back(); }
  }

  history.scrollRestoration = 'manual';
  if (isMarked()) history.replaceState(null, '');
  addEventListener('popstate', async () => {
    if (leaving) { leaving = false; sync(); return; }
    const dialog = topDialog();
    if (dialog) await closers[dialog.id](dialog);
    sync(); // si queda algo abierto (o no se ha querido cerrar), se vuelve a marcar
  });
  document.addEventListener('close', sync, true); // «close» no burbujea, pero sí se captura

  return { sync };
})();

/* ==========================================================================
   18. ARRANQUE Y ACCIONES
   ========================================================================== */

$('#backup').addEventListener('close', () => Gestures.drop($('#backup')));
Gestures.sheet($('#backup'), async from => { await Gestures.lower($('#backup'), from); $('#backup').close(); });

async function deleteCurrent() {
  const { id, title } = Library.find(Reader.currentId());
  if (!await Notice.ask({ title: `¿Eliminar «${title}»?`, body: 'Se borrarán también tu opinión, tu nota y la portada que le hayas puesto. Solo podrás recuperarlo con una copia de seguridad.', action: 'Eliminar libro', danger: true })) return;
  try {
    Reader.discard();
    await Library.remove(id);
    Shelf.render();
    await Reader.close();
    Notice.toast(`«${title}» eliminado`);
  } catch (error) { Notice.toast(error.message, true); }
}

function downloadBackup() {
  const url = URL.createObjectURL(new Blob([Backup.create()], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: `mi-biblioteca-${new Date().toLocaleDateString('sv')}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function restoreBackup(file) {
  $('#backup-problem').textContent = '';
  try {
    const data = Backup.parse(await file.text());
    const contents = [plural(Object.keys(data.reviews).length, 'ficha con notas', 'fichas con notas'), plural(Object.keys(data.covers).length, 'portada propia', 'portadas propias'), data.library && plural(data.library.added.length, 'libro añadido', 'libros añadidos'), data.settings && Object.keys(data.settings.goals).length > 0 && plural(Object.keys(data.settings.goals).length, 'reto de lectura', 'retos de lectura')].filter(Boolean).join(', ');
    const effect = data.library ? 'Sustituirá lo que tienes ahora en este navegador.' : 'Es de la primera versión: se sumará a lo que tienes y, si un libro coincide, mandará la copia.';
    if (!await Notice.ask({ title: '¿Restaurar esta copia?', body: `Contiene ${contents}. ${effect}`, action: 'Restaurar copia' })) return;
    await Library.replaceWith(data);
    await Covers.prepare();
    $('#backup').close();
    Shelf.render();
    Notice.toast('Copia restaurada');
  } catch (error) { $('#backup-problem').textContent = `${error.message} No se ha cambiado nada.`; }
}

const ACTIONS = {
  'add': () => Editor.open(null, Layout.phone && Phone.tab === 'quiero' ? 'Pendiente' : 'Leído'),
  'cats': () => Cats.open(),
  'close-cats': () => Cats.close(),
  'find': () => Finder.open(),
  'close-finder': () => Finder.close(),
  'reset-finder': () => Finder.clear(),
  'arrange': () => Arrange.open(),
  'close-arrange': () => Arrange.close(),
  'turn': target => Reader.turn(Number(target.dataset.step)),
  'part': target => Reader.go(target.dataset.to),
  'go-progress': () => { $('#page').scrollIntoView({ block: 'center' }); $('#page').focus({ preventScroll: true }); },
  'reveal': () => Reader.reveal(),
  'reveal-mine': () => Reader.revealMine(),
  'jump': target => Reader.jump(target.dataset.book),
  'edit': () => Editor.open(Reader.currentId()),
  'delete': deleteCurrent,
  'close-card': () => Reader.closeCard(),
  'close-reader': () => Reader.close(),
  'unrate': () => Reader.unrate(),
  'this-month': () => Reader.setThisMonth(),
  'close-editor': () => Editor.requestClose(),
  'drop-cover': () => Editor.dropCover(),
  'search-cover': () => Editor.searchCover(),
  'dates': () => DatesPanel.open(),
  'close-dates': () => DatesPanel.close(),
  'backup': () => { $('#backup-problem').textContent = ''; $('#backup').showModal(); if (Layout.phone) Gestures.raise($('#backup')); BackButton.sync(); },
  'close-backup': () => $('#backup').close(),
  'export': downloadBackup,
  'pick-backup': () => $('#backup-file').click(),
  'reset': () => Shelf.reset(),
  'light': () => Light.toggle(),
  'goal': () => GoalForm.open(),
  'drop-goal': () => GoalForm.remove(),
  'close-goal': () => $('#goal').close(),
  'recap': () => Recap.open(),
  'recap-next': () => Recap.go(1),
  'recap-back': () => Recap.go(-1),
  'recap-pause': () => Recap.pause(),
  'recap-save': () => Recap.save(),
  'recap-again': () => Recap.restart(),
  'recap-dates': () => Recap.toDates(),
  'close-recap': () => $('#recap').close(),
  'draw': () => Draw.open(),
  'draw-again': () => Draw.deal(),
  'close-draw': () => $('#draw').close(),
  'start-reading': target => Wishes.start(target.dataset.book),
  'edit-quote': target => Quotes.edit(target.dataset.quote),
  'drop-quote': target => Quotes.remove(target.dataset.quote),
};

document.addEventListener('click', event => {
  const target = event.target.closest('[data-action], [data-open], [data-period], [data-scroll], [data-travel], [data-language]');
  if (!target) return;
  const { action, open: id, period, scroll, spot, travel, language } = target.dataset;
  if (action) ACTIONS[action](target);
  else if (id) Reader.open(id, spot, [...new Set($$('[data-open]', target.closest('[data-list], #ledge, #shelves') ?? target.parentElement).map(item => item.dataset.open))]);
  else if (period) Shelf.showPeriod(period);
  else if (scroll) Shelf.scroll(Number(scroll));
  else if (language) Shelf.showLanguage(language);
  else if (travel) { event.preventDefault(); CategoryNav.travel(travel === 'categorias' ? Shelf.firstCategory() : travel); }
});
$('#filters').addEventListener('input', () => Shelf.renderCase());
$('#filters').addEventListener('submit', event => event.preventDefault());
$('#ledge').addEventListener('scroll', Shelf.updateArrows, { passive: true });
addEventListener('resize', Shelf.updateArrows);
$('#backup-file').addEventListener('change', event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (file) restoreBackup(file);
});

async function start(options) {
  try { await Library.load(); } catch { Notice.toast('Este navegador no permite guardar datos: puedes mirar, pero no se guardará lo que escribas.', true); }
  await Covers.prepare();
  Light.apply();
  if (Layout.phone) { // las portadas no esperan a la letra de los lomos
    Shelf.render(options);
    if (!Spines.ready) { await Spines.prepare(); Phone.fontsReady(); }
    return;
  }
  await Spines.prepare();
  Shelf.render(options);
}

// Al girar una tableta o estrechar la ventana se cambia de presentación, con lo guardado intacto.
Layout.onChange(() => { if (Layout.phone) Shelf.clear(); else Phone.clear(); Shelf.render(); });

Store.onExternalChange(async () => {
  await start();
  Reader.sync();
});
start({ entering: true, later: true }).then(() => whenIdle(World.prepare));
