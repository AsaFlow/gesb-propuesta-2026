import { objects, categories } from './catalog.js';
import { createRound, createPractice, PRACTICE_LENGTH, choose, advance, pause, resume } from './round.js';
import { loadAssets } from './assets.js';
const $ = selector => document.querySelector(selector);
const buttons = [...document.querySelectorAll('.category-box')];
const feedback = $('#feedback');
const hintButton = $('#practice-hint');
const gameBear = $('#game-bear');
const practiceClues = {
  apple: 'Es un alimento dulce que crece en un árbol.',
  pencil: 'Lo usas para escribir o dibujar en tu cuaderno.',
  football: 'Lo pateas para jugar un partido de fútbol.'
};
const screens = { home: $('#screen-home'), how: $('#screen-how'), game: $('#screen-game'), results: $('#screen-results') };
let assets, round = null, view = 'loading', lastTime = performance.now(), generation = 0, displayed = '', selected = null;
let target = { x: 0, y: 0 }, drawPose = '';
let hintStep = 0;
const CELEBRATION_START = .5;
const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
const desktopLayout = matchMedia('(min-width:901px) and (min-height:560px)');
const manual = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && new URLSearchParams(location.search).get('test') === '1';
function focus(element) { element?.focus({ preventScroll: true }); }
function setView(next, targetFocus) {
  view = next; document.body.dataset.screen = next;
  for (const [name, element] of Object.entries(screens)) element.hidden = name !== (next === 'loading' ? 'home' : next);
  $('#loading').hidden = next !== 'loading';
  if (targetFocus) focus($(targetFocus));
}
function pose(key) {
  if (drawPose === key || !assets) return;
  gameBear.src = assets[key].src;
  gameBear.alt = key === 'celebrate' ? 'Osito celebrando el acierto' : 'Osito sosteniendo el objeto';
  drawPose = key;
}
function showFeedback(message, tone = 'ready') {
  feedback.dataset.tone = tone;
  feedback.textContent = message;
}
function showPracticeHint(afterMistake = false) {
  if (hintStep === 0) {
    hintStep = 1;
    hintButton.textContent = 'Ver caja';
    const clue = practiceClues[round.item.id] ?? round.item.hint;
    showFeedback(afterMistake ? `Prueba otra vez. ${clue}` : clue, 'hint');
    return;
  }
  hintStep = 2;
  hintButton.textContent = 'Caja marcada';
  buttons.find(button => button.dataset.category === round.item.category).classList.add('is-suggested');
  showFeedback(afterMistake ? `Prueba la caja marcada. ${round.item.hint}` : round.item.hint, 'hint');
}
function clearMotion() {
  $('#courier').style.setProperty('--move-x', '0px'); $('#courier').style.setProperty('--move-y', '0px');
  $('#active-object').style.transform = ''; $('#active-object').style.opacity = '1';
  gameBear.style.transform = '';
  buttons.forEach(b => { b.classList.remove('is-chosen', 'is-correct'); b.setAttribute('aria-disabled', 'false'); });
  target = { x: 0, y: 0 }; selected = null;
}
function updateObject() {
  if (!round || displayed === `${round.serial}:${round.item.id}`) return;
  displayed = `${round.serial}:${round.item.id}`;
  $('#active-object').src = assets[round.item.id].src; $('#active-object').alt = round.item.alt;
  $('#object-name').textContent = round.item.name;
  hintStep = 0;
  hintButton.textContent = 'Pista';
  buttons.forEach(button => button.classList.remove('is-suggested'));
  showFeedback('Observa el objeto y elige su caja.');
  clearMotion(); pose('hold');
}
function render() {
  if (!round || view !== 'game') return;
  if (round.remaining === null) {
    const progress = `${round.score} de ${PRACTICE_LENGTH}`;
    if ($('#practice-progress').textContent !== progress) $('#practice-progress').textContent = progress;
  } else {
    if ($('#score').textContent !== String(round.score)) $('#score').textContent = String(round.score);
    const seconds = Math.ceil(round.remaining), time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    if ($('#timer').textContent !== time) $('#timer').textContent = time;
  }
  if (round.phase === 'finished') { finish(); return; }
  if (round.phase === 'paused') return;
  updateObject();
  const transition = round.transition;
  const picking = round.phase === 'playing' && round.remaining !== 0;
  buttons.forEach(button => {
    if (button.getAttribute('aria-disabled') !== String(!picking)) button.setAttribute('aria-disabled', String(!picking));
  });
  if (round.remaining === null) {
    const inactive = String(!picking || hintStep === 2);
    if (hintButton.getAttribute('aria-disabled') !== inactive) hintButton.setAttribute('aria-disabled', inactive);
  }
  if (!transition) { if (selected) clearMotion(); pose('hold'); $('#courier').style.setProperty('--move-x', '0px'); $('#courier').style.setProperty('--move-y', '0px'); $('#active-object').style.transform = ''; $('#active-object').style.opacity = '1'; return; }
  const p = Math.min(1, transition.elapsed / transition.duration);
  const stationary = transition.correct || desktopLayout.matches;
  const walking = !stationary && !reducedMotion.matches && (p < .38 || p > .62);
  animateBear(transition.correct, p, walking ? 'walk' : 'hold');
  if (stationary) {
    animateDelivery(transition.correct, p);
    return;
  }
  const travel = p < .4 ? p / .4 : p < .6 ? 1 : (1 - p) / .4;
  const ease = travel * travel * (3 - 2 * travel);
  const amount = reducedMotion.matches ? 0 : ease;
  $('#courier').style.setProperty('--move-x', `${target.x * amount}px`);
  $('#courier').style.setProperty('--move-y', `${target.y * amount - (reducedMotion.matches ? 0 : Math.sin(p * Math.PI * 4) * 2)}px`);
}
function animateBear(correct, progress, deliveryPose) {
  if (!correct || progress < CELEBRATION_START) {
    pose(deliveryPose);
    gameBear.style.transform = '';
    return;
  }

  pose('celebrate');
  if (reducedMotion.matches) {
    gameBear.style.transform = '';
    return;
  }

  const jump = Math.sin(Math.PI * (progress - CELEBRATION_START) / (1 - CELEBRATION_START));
  gameBear.style.transform = `translateY(${-18 * jump}px) scale(${1 + .045 * jump})`;
}
function animateDelivery(correct, progress) {
  const courier = $('#courier');
  const item = $('#active-object');
  courier.style.setProperty('--move-x', '0px');
  courier.style.setProperty('--move-y', '0px');
  if (!correct || reducedMotion.matches) {
    item.style.transform = '';
    item.style.opacity = correct && progress >= CELEBRATION_START ? '0' : '1';
    return;
  }
  const flight = Math.min(1, progress / .8);
  const ease = flight * (2 - flight);
  item.style.transform = `translate(${target.x * ease}px, ${target.y * ease}px) scale(${1 - ease * .6})`;
  item.style.opacity = String(1 - Math.max(0, (progress - .65) / .35));
}
function settleClock(now = performance.now()) {
  const delta = Math.max(0, (now - lastTime) / 1000); lastTime = now;
  if (round && view === 'game' && !manual) advance(round, delta);
}
function start(newRound) {
  if (!assets) return;
  round = newRound; displayed = ''; drawPose = ''; clearMotion();
  const practicing = round.remaining === null;
  $('#practice-pill').hidden = !practicing;
  hintButton.hidden = !practicing;
  $('#time-pill').hidden = practicing;
  $('#score-pill').hidden = practicing;
  $('#pause-description').textContent = practicing ? 'La práctica está en pausa.' : 'El tiempo y la misión están en pausa.';
  $('#pause-overlay').hidden = true; $('#game-content').inert = false;
  setView('game'); lastTime = performance.now(); render();
  window.scrollTo(0, 0);
  focus(practicing ? $('#object-name') : buttons[0]);
}
function startChallenge() { start(createRound()); }
function startPractice() { start(createPractice()); }
function home() {
  round = null; displayed = ''; drawPose = ''; clearMotion();
  $('#pause-overlay').hidden = true; $('#game-content').inert = false;
  setView('home', '#practice'); lastTime = performance.now();
}
function pick(category) {
  if (!round || view !== 'game') return;
  settleClock();
  const answer = choose(round, category);
  if (!answer) { render(); return; }
  selected = buttons.find(b => b.dataset.category === category);
  updateTarget();
  selected.classList.add('is-chosen'); if (answer.correct) selected.classList.add('is-correct');
  if (!answer.correct && round.remaining === null) showPracticeHint(true);
  else showFeedback(answer.hint, answer.correct ? 'correct' : 'hint');
  render();
}
function updateTarget() {
  if (!selected) return;
  const box = selected.getBoundingClientRect(), anchor = $('#actor-anchor').getBoundingClientRect();
  if (round.transition?.correct) {
    const item = $('#active-object');
    target = {
      x: box.left + box.width / 2 - (anchor.left + item.offsetLeft + item.offsetWidth / 2),
      y: box.top + box.height * .33 - (anchor.top + item.offsetTop + item.offsetHeight / 2)
    };
    return;
  }
  target = {
    x: box.left + box.width / 2 - (anchor.left + anchor.width / 2),
    y: box.top + box.height * .28 - anchor.bottom
  };
}
function showPause() {
  if (!round || view !== 'game') return;
  settleClock(); render();
  if (!pause(round)) return;
  $('#game-content').inert = true; $('#pause-overlay').hidden = false; document.body.dataset.screen = 'paused'; focus($('#resume'));
}
function continueRound() {
  if (!round || !resume(round)) return;
  $('#pause-overlay').hidden = true; $('#game-content').inert = false; document.body.dataset.screen = 'game'; lastTime = performance.now(); render(); focus($('#pause'));
}
function finish() {
  if (view === 'results') return;
  const practicing = round.remaining === null;
  $('#pause-overlay').hidden = true; $('#game-content').inert = false;
  $('#result-score').textContent = String(round.score);
  $('#result-practice').hidden = !practicing;
  $('#result-star').hidden = practicing;
  if (practicing) {
    $('#result-description').textContent = 'ejemplos resueltos';
    $('#result-title').textContent = '¡Práctica completada!';
    $('#result-message').textContent = 'Ya conoces las tres cajas. ¿Quieres intentar el reto de 60 segundos?';
    $('#replay-label').textContent = 'Ir al reto de 60 segundos';
  } else {
    $('#result-description').textContent = round.score === 1 ? 'objeto clasificado' : 'objetos clasificados';
    $('#result-title').textContent = round.score ? '¡Buen trabajo!' : '¡Vamos otra vez!';
    $('#result-message').textContent = 'Gracias por ayudar al osito. ¿Probamos una misión más?';
    $('#replay-label').textContent = 'Jugar de nuevo';
  }
  setView('results', '#result-title');
}
async function preload() {
  const version = ++generation;
  setView('loading'); $('#practice').disabled = true; $('#play').disabled = true; $('#how').disabled = true; $('#retry').hidden = true;
  $('#load-progress').hidden = false; $('#load-progress').value = 0; $('#loading-message').textContent = 'Preparamos el mercado…';
  try {
    const loaded = await loadAssets((count, total) => { if (version === generation) { $('#load-progress').value = count / total; $('#loading-message').textContent = `Preparamos el mercado… ${count} de ${total}`; } });
    if (version !== generation) return;
    assets = loaded;
    for (const image of document.querySelectorAll('[data-art]')) { image.src = assets[image.dataset.art].src; image.hidden = false; }
    $('#practice').disabled = false; $('#play').disabled = false; $('#how').disabled = false; setView('home');
  } catch (error) {
    if (version !== generation) return;
    $('#loading-message').textContent = error.message; $('#retry').hidden = false; $('#load-progress').hidden = true;
  }
}
$('#play').addEventListener('click', startChallenge); $('#replay').addEventListener('click', startChallenge);
$('#practice').addEventListener('click', startPractice); $('#lets-go').addEventListener('click', startPractice);
$('#result-practice').addEventListener('click', startPractice);
$('#how').addEventListener('click', () => setView('how', '#how-title'));
$('#how-home').addEventListener('click', home); $('#pause-home').addEventListener('click', home); $('#results-home').addEventListener('click', home);
$('#pause').addEventListener('click', showPause); $('#resume').addEventListener('click', continueRound); $('#retry').addEventListener('click', preload);
hintButton.addEventListener('click', () => {
  if (view !== 'game' || round?.phase !== 'playing' || round.remaining !== null || hintStep === 2) return;
  showPracticeHint();
  render();
});
buttons.forEach(b => b.addEventListener('click', () => pick(b.dataset.category)));
window.addEventListener('keydown', e => {
  if (round?.phase === 'paused' && e.key === 'Tab') {
    const list = [$('#resume'), $('#pause-home')]; const i = list.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); focus(list[1]); }
    else if (!e.shiftKey && i === 1) { e.preventDefault(); focus(list[0]); }
  }
  if (e.key === 'Escape' && view === 'game') { e.preventDefault(); if (round?.phase === 'paused') continueRound(); else showPause(); }
  if (view !== 'game' || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  const category = categories.find(c => c.key === e.key);
  if (category) { e.preventDefault(); pick(category.id); }
});
window.addEventListener('blur', showPause);
document.addEventListener('visibilitychange', () => { if (document.hidden) showPause(); });
window.addEventListener('resize', () => { updateTarget(); render(); });
function loop(now) { settleClock(now); render(); requestAnimationFrame(loop); }
requestAnimationFrame(loop); void preload();
if (manual) {
  Object.defineProperty(window, '__CLASIFICA_TEST__', { value: Object.freeze({
    snapshot: () => round ? { phase: round.phase, remaining: round.remaining, score: round.score, item: { ...round.item }, serial: round.serial, transition: round.transition ? { ...round.transition } : null, view } : { view },
    advance: seconds => { if (round) { advance(round, seconds); render(); } },
    objects: () => objects.map(o => ({ ...o }))
  }) });
}
