import { createWorld, stepWorld, CONFIG } from './world.js';
import { createInput } from './input.js';
import { loadAssets } from './assets.js';
import { createRenderer } from './render.js';

const $ = id => document.getElementById(id);
const screens = { home: $('screen-home'), how: $('screen-how'), paused: $('screen-pause'), finished: $('screen-results') };
let screen = 'home', world = null, assets, draw, ready = false, last = 0, effects = [], loadingAttempt = 0;
const testMode = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && new URLSearchParams(location.search).get('test') === '1';
const inspectMode = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && new URLSearchParams(location.search).get('inspect') === '1';
const input = createInput($('move-left'), $('move-right'), () => screen === 'playing');
const media = matchMedia('(pointer: coarse)');
function updateUI() {
  $('score').textContent = String(world?.score || 0);
  const remaining = Math.max(0, Math.ceil(CONFIG.duration - (world?.time || 0)));
  $('time').textContent = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
  $('hud').hidden = screen !== 'playing';
  $('touch-controls').hidden = screen !== 'playing' || !(media.matches || navigator.maxTouchPoints > 0);
}
function setScreen(next, focus = true) {
  input.clear(); screen = next; document.body.dataset.state = next;
  for (const [key, node] of Object.entries(screens)) node.hidden = key !== next;
  updateUI(); last = performance.now();
  if (focus) {
    const target = next === 'playing' ? $('pause') : next === 'paused' ? $('resume') : next === 'finished' ? $('result-title') : next === 'how' ? $('how-title') : $('play');
    target?.focus({ preventScroll: true });
  }
  draw?.(world, screen, effects);
}
function start() {
  if (!ready) { $('load-status').textContent = 'Espera a que termine de cargar el escenario.'; return; }
  world = createWorld(crypto.getRandomValues(new Uint32Array(1))[0]);
  effects = []; setScreen('playing');
}
function home() { world = null; effects = []; setScreen('home'); }
function pause() { if (screen === 'playing') setScreen('paused'); }
function finished() {
  $('result-title').textContent = world.reason === 'time' ? '¡Tiempo completado!' : '¡Buen intento!';
  $('result-score').textContent = String(world.score);
  setScreen('finished');
}
function advance(dt) {
  if (screen !== 'playing') return;
  stepWorld(world, input.axis, dt);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (const event of world.events) {
    if (event.type === 'star') effects.push({ x: event.x, y: event.y, age: 0 });
  }
  effects = effects.map(effect => ({ ...effect, age: effect.age + dt })).filter(effect => effect.age < .45);
  updateUI(); if (world.status === 'finished') finished();
}
function frame(now) {
  if (!testMode && screen === 'playing') {
    const dt = Math.max(0, (now - last) / 1000);
    // A stalled visible frame is paused instead of advancing an unfair leap.
    if (dt > .3) pause(); else advance(dt);
  }
  last = now;
  if (screen === 'playing') draw?.(world, screen, effects);
  requestAnimationFrame(frame);
}
// Exactly one animation loop; replay only replaces the in-memory world.
requestAnimationFrame(frame);
for (const id of ['play', 'lets-go', 'replay']) $(id).addEventListener('click', start);
$('how').addEventListener('click', () => setScreen('how'));
$('pause').addEventListener('click', pause);
$('resume').addEventListener('click', () => { if (screen === 'paused') setScreen('playing'); });
for (const id of ['pause-home', 'results-home']) $(id).addEventListener('click', home);
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  if (screen === 'playing') pause(); else if (screen === 'how') home();
});
media.addEventListener('change', updateUI);
// Repaint after the renderer resizes its backing canvas, including menus and
// pause. The world coordinates and the active timer never change on resize.
window.addEventListener('resize', () => requestAnimationFrame(() => draw?.(world, screen, effects)));
async function prepare() {
  const attempt = ++loadingAttempt;
  let settled = false;
  ready = false; $('play').disabled = true; $('lets-go').disabled = true;
  $('retry-assets').hidden = true; document.body.setAttribute('aria-busy', 'true');
  try {
    assets = await loadAssets((count, total) => { if (!settled && attempt === loadingAttempt) $('load-status').textContent = `Preparando tu aventura… ${count}/${total}`; });
    draw = createRenderer($('game-canvas'), assets);
    for (const [selector, pose] of [['.bear-home', 'present'], ['#result-bear', 'celebrate']]) document.querySelector(selector).src = assets[pose].toDataURL('image/png');
    ready = true; $('play').disabled = false; $('lets-go').disabled = false;
    $('load-status').textContent = ''; draw(world, screen);
  } catch {
    settled = true;
    $('load-status').textContent = 'No pudimos cargar las imágenes. Revisa tu conexión local y vuelve a intentarlo.';
    $('retry-assets').hidden = false;
  } finally { settled = true; document.body.removeAttribute('aria-busy'); }
}
$('retry-assets').addEventListener('click', prepare);
prepare();

// Explicit, loopback-only test harness. Never included on LAN/default play.
// Scenarios place objects for actual physics/collision tests; none set score.
const snapshot = () => structuredClone({ ...world, screen, ready, elapsed: world?.time, remaining: 90 - (world?.time || 0), cameraY: world?.camera, controls: input.snapshot(), counts: world ? { platforms: world.platforms.length, stars: world.stars.length, storms: world.storms.length } : {}, loopCount: 1 });
if (inspectMode && !testMode) window.__NUBES_TEST__ = { snapshot };
if (testMode) window.__NUBES_TEST__ = {
  snapshot,
  advance: seconds => { for (let left = seconds; left > 1e-8 && screen === 'playing'; left -= CONFIG.fixedDt) advance(Math.min(CONFIG.fixedDt, left)); draw?.(world, screen, effects); },
  scenario: name => {
    if (!world || screen !== 'playing') start();
    const p = world.player;
    if (name === 'star') { world.stars = [{ id: -1, x: p.x, y: p.y + 30, collected: false }]; }
    else if (name === 'landing') { p.x = 210; p.y = world.camera + 202; p.vy = -100; world.platforms = [{ id: -1, x: 210, y: world.camera + 200, width: 200, variant: 0 }]; world.stars = []; world.storms = []; }
    else if (name === 'underside') { p.x = 210; p.y = world.camera + 198; p.vy = 300; world.platforms = [{ id: -1, x: 210, y: world.camera + 200, width: 200, variant: 0 }]; world.stars = []; world.storms = []; }
    else if (name === 'fall') { p.y = world.camera - 100; p.vy = -200; }
    else if (name === 'storm') { world.time = 16; world.storms = [{ id: -1, x: p.x, y: p.y + 30, radius: 23 }]; }
    else if (name === 'time') world.time = 89.98;
    else throw new Error('Unknown test scenario');
    updateUI(); draw?.(world, screen);
  }
};
