/** Input is ephemeral; one listener set for the lifetime of the application. */
export function createInput(left, right, active) {
  const keys = new Set();
  const pointers = new Map();
  const token = key => key.length === 1 ? key.toLowerCase() : key;
  const direction = key => ['ArrowLeft', 'a', 'A'].includes(key) ? -1 : ['ArrowRight', 'd', 'D'].includes(key) ? 1 : 0;
  function sync() {
    const values = [...keys].map(direction).concat([...pointers.values()]);
    const l = values.includes(-1), r = values.includes(1);
    left.setAttribute('aria-pressed', String(l));
    right.setAttribute('aria-pressed', String(r));
    return (r ? 1 : 0) - (l ? 1 : 0);
  }
  const clear = () => { keys.clear(); pointers.clear(); sync(); };
  window.addEventListener('keydown', event => {
    if (!active() || !direction(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault(); keys.add(token(event.key)); sync();
  });
  window.addEventListener('keyup', event => { keys.delete(token(event.key)); sync(); });
  for (const [button, axis] of [[left, -1], [right, 1]]) {
    button.addEventListener('pointerdown', event => {
      if (!active() || (event.pointerType === 'mouse' && event.button !== 0)) return;
      event.preventDefault(); pointers.set(event.pointerId, axis);
      button.setPointerCapture(event.pointerId); sync();
    });
    const release = event => { pointers.delete(event.pointerId); sync(); };
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, release);
    button.addEventListener('contextmenu', event => event.preventDefault());
  }
  window.addEventListener('pointerup', event => { pointers.delete(event.pointerId); sync(); });
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  return { clear, get axis() { return active() ? sync() : 0; }, snapshot: () => ({ axis: sync(), keys: keys.size, pointers: pointers.size }) };
}
