import { categories, createDeck, objects } from './catalog.js';
export const DURATION = 60;
export const TRANSITION_DURATION = .88;
const examples = ['apple', 'pencil', 'football'].map(id => objects.find(item => item.id === id));
export const PRACTICE_LENGTH = examples.length;

function startRound(deck, remaining) {
  return { phase: 'playing', remaining, score: 0, item: deck.next(), deck, transition: null, hint: '', resumePhase: null, serial: 1 };
}

export function createRound(random = Math.random) {
  return startRound(createDeck(random), DURATION);
}

export function createPractice() {
  const queue = examples.values();
  return startRound({ next: () => queue.next().value }, null);
}

export function choose(round, category) {
  if (round.phase !== 'playing' || round.remaining === 0) return null;
  const box = categories.find(c => c.id === category);
  if (!box) return null;
  const correct = round.item.category === category;
  if (correct) round.score += 1;
  if (!correct) round.hint = round.item.hint;
  else if (round.remaining === null) round.hint = `¡Bien! ${round.item.name} va en la caja de ${box.name}.`;
  else round.hint = '¡Bien clasificado! Una estrella más.';
  round.transition = { category, correct, elapsed: 0, duration: TRANSITION_DURATION, serial: round.serial };
  round.phase = 'animating';
  return { correct, score: round.score, item: round.item, hint: round.hint };
}
export function advance(round, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0 || !['playing', 'animating'].includes(round.phase)) return;
  if (round.remaining !== null) round.remaining = Math.max(0, round.remaining - seconds);
  if (round.phase === 'animating') {
    round.transition.elapsed += seconds;
    if (round.transition.elapsed + 1e-9 >= round.transition.duration) {
      const correct = round.transition.correct;
      round.transition = null;
      if (round.remaining === 0) { round.phase = 'finished'; return; }
      if (correct) {
        const next = round.deck.next();
        if (!next) { round.phase = 'finished'; return; }
        round.item = next; round.serial += 1; round.hint = '';
      }
      round.phase = 'playing';
    }
  } else if (round.remaining === 0) round.phase = 'finished';
}
export function pause(round) {
  if (!['playing', 'animating'].includes(round.phase)) return false;
  round.resumePhase = round.phase; round.phase = 'paused'; return true;
}
export function resume(round) {
  if (round.phase !== 'paused') return false;
  round.phase = round.resumePhase; round.resumePhase = null; return true;
}
