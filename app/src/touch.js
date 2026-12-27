/* ==========================================================================
   9. INTERFAZ: TELÉFONO Y GESTOS
   En pantallas estrechas o táctiles la biblioteca se presenta de otra manera
   (módulo Phone). Todo gesto tiene al lado un botón que hace lo mismo.
   ========================================================================== */

const Layout = (() => {
  // La misma consulta está en la cabecera de la página, para que no parpadee al llegar.
  const query = matchMedia('(max-width: 700px), (pointer: coarse) and (max-width: 1100px)');
  const apply = () => { document.documentElement.dataset.layout = query.matches ? 'phone' : 'desk'; };
  apply();
  return {
    get phone() { return query.matches; },
    onChange(callback) { query.addEventListener('change', () => { apply(); callback(); }); },
  };
})();

/** Cuánto tapa el teclado del teléfono. Las hojas se apoyan encima de él y el campo en el que se escribe queda a la vista. */
(() => {
  const seen = window.visualViewport;
  if (!seen) return;
  let last = 0;
  const measure = () => {
    if (seen.scale > 1.01) return; // es un aumento con dos dedos, no el teclado
    const covered = Math.round(innerHeight - seen.height - seen.offsetTop);
    const keyboard = Layout.phone && covered > 90 ? covered : 0;
    document.documentElement.style.setProperty('--teclado', `${keyboard}px`);
    const rising = keyboard > last;
    last = keyboard;
    const field = document.activeElement;
    if (rising && field?.matches('input, textarea') && field.closest('.sheet')) field.scrollIntoView({ block: 'center', behavior: 'instant' });
  };
  seen.addEventListener('resize', measure);
  seen.addEventListener('scroll', measure);
})();

/** Toque breve en los aparatos que saben vibrar; en los demás no pasa nada. */
const buzz = pattern => { if (navigator.userActivation?.hasBeenActive && !reducedMotion()) navigator.vibrate?.(pattern); };

/** Trabajo que puede esperar a que la pantalla esté lista. */
const whenIdle = task => (window.requestIdleCallback ? requestIdleCallback(task, { timeout: 700 }) : setTimeout(task, 60));

const Gestures = (() => {
  const EDGE = 28;    // junto al borde manda el gesto de «atrás» del navegador
  const SLOP = 10;    // hasta aquí es un toque
  const PATIENCE = 380; // más quieto que esto es una pulsación larga o una selección de texto
  const BUSY = 'input, .rate, textarea, select, .handle, [data-scroller], [contenteditable]';

  /**
   * Sigue un dedo. accept(eje, dx, dy, destino) decide, una sola vez, si el gesto es nuestro;
   * si no, el navegador se desplaza como siempre. firm impide el desplazamiento mientras dura.
   */
  function follow(element, { accept, move, end, firm = false }) {
    let touch = null;
    const cancel = () => { if (touch?.ours) end(0, 0, 0, true); touch = null; };
    element.addEventListener('touchstart', event => {
      if (event.touches.length !== 1) { cancel(); return; }
      const [{ clientX: x, clientY: y }] = event.touches;
      touch = { x, y, at: event.timeStamp, target: event.target, ours: null, dx: 0, dy: 0 };
    }, { passive: true });
    element.addEventListener('touchmove', event => {
      if (!touch) return;
      if (event.touches.length !== 1) { cancel(); return; }
      const [{ clientX, clientY }] = event.touches;
      const [dx, dy] = [clientX - touch.x, clientY - touch.y];
      if (touch.ours === null) {
        if (Math.hypot(dx, dy) < SLOP) return;
        const axis = Math.abs(dx) > Math.abs(dy) * 1.4 ? 'x' : 'y';
        const patient = event.timeStamp - touch.at > PATIENCE || !getSelection().isCollapsed;
        const edge = axis === 'x' && (touch.x < EDGE || touch.x > innerWidth - EDGE);
        touch.ours = (!patient || Boolean(touch.target.closest('.grab'))) && !edge && !touch.target.closest(BUSY) && Boolean(accept(axis, dx, dy, touch.target));
        touch.axis = axis;
      }
      if (!touch.ours) return;
      if (firm && event.cancelable) event.preventDefault();
      Object.assign(touch, { dx, dy });
      move(touch.axis, dx, dy);
    }, { passive: !firm });
    element.addEventListener('touchend', event => {
      if (touch?.ours) {
        const travelled = touch.axis === 'x' ? touch.dx : touch.dy;
        end(touch.axis, travelled, travelled / Math.max(1, event.timeStamp - touch.at), false);
      }
      touch = null;
    }, { passive: true });
    element.addEventListener('touchcancel', cancel, { passive: true });
  }

  const passed = (travelled, speed, far) => Math.abs(travelled) > far || (Math.abs(travelled) > 30 && Math.abs(speed) > .5);

  /** Hoja que sube desde abajo: se baja con el dedo si está arriba del todo, o siempre desde el asa. */
  function sheet(dialog, close) {
    follow(dialog, {
      firm: true,
      accept: (axis, dx, dy, target) => Layout.phone && axis === 'y' && dy > 0 && target.closest('dialog') === dialog && (dialog.scrollTop <= 0 || Boolean(target.closest('.grab'))),
      move(axis, dx, dy) { dialog.style.translate = `0 ${Math.max(0, dy)}px`; },
      end(axis, travelled, speed, cancelled) {
        if (!cancelled && travelled > 0 && passed(travelled, speed, 130)) { close(travelled); return; }
        const from = Math.max(0, travelled);
        dialog.style.translate = '';
        if (from && !reducedMotion()) dialog.animate({ translate: [`0 ${from}px`, '0 0'] }, { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
      },
    });
  }

  /** Baja la hoja hasta sacarla de la pantalla, desde donde la haya dejado el dedo. */
  async function lower(dialog, from = 0) {
    dialog.style.translate = '';
    if (reducedMotion()) return;
    try { await dialog.animate({ translate: [`0 ${from}px`, '0 105%'] }, { duration: 230, easing: 'cubic-bezier(.4,0,1,.7)', fill: 'forwards' }).finished; } catch { /* cerrada a medias */ }
  }
  const raise = dialog => { if (!reducedMotion()) return dialog.animate({ translate: ['0 100%', '0 0'] }, { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.catch(() => {}); };
  /** Tras cerrar una hoja bajada con lower() hay que soltar la animación: si no, reaparecería fuera. */
  const drop = dialog => { dialog.style.translate = ''; dialog.getAnimations().forEach(animation => animation.cancel()); };

  return { follow, passed, sheet, lower, raise, drop };
})();

/** Barra de las hojas: asa para el dedo y botón para todo lo demás. */
const grabBar = (close, label, extra = '') => html`<div class="grab"><i aria-hidden="true"></i>${extra}<button type="button" class="round" data-action="${close}" aria-label="${label}">${icon('close')}</button></div>`;

