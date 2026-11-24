'use strict';

// Share validated edge positions between the native overlay and its persisted UI preferences.

function normalizeButton(value = {}, defaults = {enabled: true, edge: 'right', offset: 50}) {
  return {enabled: typeof value.enabled === 'boolean' ? value.enabled : defaults.enabled,
    edge: ['left','right'].includes(value.edge) ? value.edge : defaults.edge,
    offset: Number.isFinite(Number(value.offset)) ? Math.max(0, Math.min(100, Number(value.offset))) : defaults.offset};
}
function buttonBounds(workArea, value) {
  const settings = normalizeButton(value);
  return {x: settings.edge === 'left' ? workArea.x : workArea.x + workArea.width - 116,
    y: workArea.y + Math.round((Math.max(0, workArea.height - 48)) * settings.offset / 100), width: 116, height: 48};
}
// Watch the physical display edge even when a fullscreen window covers the touch sensor.
// Timers stop when the overlay is hidden or destroyed, preserving the emergency Home shortcut.

function attachEdgeReveal(overlay, screen, bounds, edge, timers = globalThis) {
  let expanded = false, lastInside = 0, ready = false, stopped = false;
  const reveal = value => {
    if (stopped || overlay.isDestroyed()) return;
    expanded = !!value;
    overlay.setShape?.([{x: expanded || edge === 'left' ? 0 : bounds.width - 8, y: 0, width: expanded ? bounds.width : 8, height: bounds.height}]);
    if (ready) overlay.webContents.send('home-button:reveal', expanded);
    if (expanded) {
      lastInside = Date.now();
      overlay.setAlwaysOnTop(true, 'screen-saver');
      overlay.showInactive();
      overlay.moveTop();
    }
  };
  overlay.edgeShape = reveal;
  reveal(false);
  overlay.once('ready-to-show', () => {
    if (stopped || overlay.isDestroyed()) return;
    ready = true;
    overlay.showInactive();
    overlay.webContents.send('home-button:reveal', expanded);
  });
  let ticks = 0;
  const timer = timers.setInterval(() => {
    if (!ready || stopped || overlay.isDestroyed()) return;
    const point = screen.getCursorScreenPoint();
    const withinHeight = point.y >= bounds.y && point.y < bounds.y + bounds.height;
    const atEdge = withinHeight && (edge === 'left' ? point.x >= bounds.x && point.x < bounds.x + 8 : point.x >= bounds.x + bounds.width - 8 && point.x < bounds.x + bounds.width);
    const inside = withinHeight && point.x >= bounds.x && point.x < bounds.x + bounds.width;
    if (atEdge && !expanded) reveal(true);
    if (expanded && inside) lastInside = Date.now();
    if (expanded && Date.now() - lastInside > 3000) reveal(false);

    // Reassert the non-activating top position after another app enters fullscreen.

    if (++ticks % 5 === 0) {overlay.setAlwaysOnTop(true, 'screen-saver'); overlay.moveTop();}
  }, 100);
  const stop = () => {stopped = true; timers.clearInterval(timer);};
  overlay.once('hide', stop);
  overlay.once('closed', stop);
  return stop;
}
module.exports = {normalizeButton, buttonBounds, attachEdgeReveal};
