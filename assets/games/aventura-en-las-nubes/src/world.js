/** Pure, deterministic game rules. Coordinates are logical pixels; y points up. */
export const CONFIG = Object.freeze({
  width: 420,
  height: 720,
  duration: 90,
  gravity: 1700,
  jump: 760,
  horizontal: 260,
  acceleration: 2400,
  fixedDt: 1 / 120,
  maxFrameDt: 0.25,
  playerWidth: 36,
  playerHeight: 64,
  sideMargin: 38,
  cameraThreshold: 0.58,
  cameraResponse: 11,
  generationAhead: 500,
  pruneBehind: 240,
  starRadius: 14,
  stormRadius: 23,
  safeSeconds: 15,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const finite = (value) => Number.isFinite(value);

function random(world) {
  // Mulberry32: the entire random state belongs to this one in-memory world.
  world.rngState = (world.rngState + 0x6d2b79f5) >>> 0;
  let value = world.rngState;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
}

function between(world, low, high) {
  return low + random(world) * (high - low);
}

/**
 * Conservative main-route contract, not just a distance guess.
 * Every next top is below 72% of the real jump apex. The horizontal budget is
 * derived from descent time and deliberately reduced to 58%, with a 14px
 * edge margin. Generation also respects the acceleration needed to reverse.
 */
export function reachableStep(previous, next) {
  const gap = next.y - previous.y;
  const apex = (CONFIG.jump * CONFIG.jump) / (2 * CONFIG.gravity);
  if (!finite(gap) || gap <= 0 || gap > apex * 0.72) return false;
  const discriminant = CONFIG.jump ** 2 - 2 * CONFIG.gravity * gap;
  if (discriminant < 0) return false;
  const descentTime = (CONFIG.jump + Math.sqrt(discriminant)) / CONFIG.gravity;
  const reversalAllowance = (CONFIG.horizontal * 2) / CONFIG.acceleration;
  const centerBudget = CONFIG.horizontal * Math.max(0, descentTime - reversalAllowance) * 0.58;
  return Math.abs(next.x - previous.x) <= centerBudget
    && next.width >= CONFIG.playerWidth + 28
    && next.x - next.width / 2 >= 10
    && next.x + next.width / 2 <= CONFIG.width - 10;
}

function objectCount(world) {
  return world.platforms.length + world.stars.length + world.storms.length;
}

function updateMaximum(world) {
  world.stats.maxObjects = Math.max(world.stats.maxObjects, objectCount(world));
}

function addStormAwayFromRoute(world, previous, next) {
  if (world.time < CONFIG.safeSeconds || random(world) > 0.42) return;
  const radius = CONFIG.stormRadius;
  const y = (previous.y + next.y) / 2 + 26;
  // Include neighbouring route segments in the vertical overlap zone. A safe
  // continuous center-line corridor always remains free of collision circles.
  const neighbours = world.platforms.filter((platform) => Math.abs(platform.y - y) < 210);
  const centers = [previous.x, next.x, ...neighbours.map((platform) => platform.x)];
  const padding = CONFIG.playerWidth / 2 + radius + 34;
  const leftLimit = Math.min(...centers) - padding;
  const rightLimit = Math.max(...centers) + padding;
  const edges = [];
  if (leftLimit > radius + 12) edges.push(between(world, radius + 12, leftLimit));
  if (rightLimit < CONFIG.width - radius - 12) edges.push(between(world, rightLimit, CONFIG.width - radius - 12));
  if (!edges.length) return;
  const x = edges[Math.floor(random(world) * edges.length)];
  world.storms.push({ id: world.nextId++, x, y, radius });
  world.stats.stormsGenerated += 1;
}

/** Generate only enough main-route platforms to cover the next visible region. */
export function generateAbove(world) {
  if (!world.platforms.length) return world;
  const target = world.camera + CONFIG.height + CONFIG.generationAhead;
  let previous = world.platforms[world.platforms.length - 1];
  while (previous.y < target) {
    const early = world.time < CONFIG.safeSeconds;
    // Jump apex is ~170px; 110–121px remains a generous real physics margin.
    // The later 116–121 range stays inside the same conservative route contract.
    const gap = early ? between(world, 90, 111) : between(world, 113, 121);
    const width = early ? between(world, 140, 166) : between(world, 114, 142);
    const edge = width / 2 + 12;
    const discriminant = CONFIG.jump ** 2 - 2 * CONFIG.gravity * gap;
    const flight = (CONFIG.jump + Math.sqrt(discriminant)) / CONFIG.gravity;
    const reverseTime = (CONFIG.horizontal * 2) / CONFIG.acceleration;
    const travel = CONFIG.horizontal * (flight - reverseTime) * 0.56;
    const low = Math.max(edge, previous.x - travel);
    const high = Math.min(CONFIG.width - edge, previous.x + travel);
    const next = {
      id: world.nextId++,
      x: between(world, low, high),
      y: previous.y + gap,
      width,
      variant: random(world) > 0.5 ? 1 : 0,
    };
    if (!reachableStep(previous, next)) throw new Error('Generated an unreachable route step');
    world.platforms.push(next);
    world.stars.push({ id: world.nextId++, x: next.x, y: next.y + 70, collected: false });
    addStormAwayFromRoute(world, previous, next);
    world.stats.generated += 1;
    previous = next;
  }
  // path is an alias, not an ever-growing second history array.
  world.path = world.platforms;
  updateMaximum(world);
  return world;
}

export function createWorld(seed = 0x53b011) {
  const normalized = finite(seed) ? seed >>> 0 : 0x53b011;
  const initial = { id: 1, x: 210, y: 80, width: 230, variant: 0 };
  const world = {
    player: { x: 210, y: 80, vx: 0, vy: CONFIG.jump },
    platforms: [initial],
    path: [],
    stars: [],
    storms: [],
    camera: 0,
    time: 0,
    score: 0,
    status: 'playing',
    reason: null,
    seed: normalized,
    rngState: normalized,
    nextId: 2,
    events: [],
    stats: { landings: 0, generated: 1, collected: 0, stormsGenerated: 0, maxObjects: 0, height: 80 },
  };
  generateAbove(world);
  return world;
}

export function finishWorld(world, reason) {
  if (!['time', 'fall', 'storm'].includes(reason)) throw new Error('Unknown end reason');
  if (world.status !== 'playing') return world;
  world.status = 'finished';
  world.reason = reason;
  world.player.vx = 0;
  world.events.push({ type: 'finish', reason, score: world.score });
  return world;
}

function circleHitsBody(x, y, radius, player) {
  // The collision box is intentionally smaller than the illustrated silhouette.
  const half = CONFIG.playerWidth / 2;
  const closestX = clamp(x, player.x - half, player.x + half);
  const closestY = clamp(y, player.y + 5, player.y + CONFIG.playerHeight - 8);
  return (x - closestX) ** 2 + (y - closestY) ** 2 <= radius ** 2;
}

function stepOnce(world, axis, dt) {
  const player = world.player;
  world.time = Math.min(CONFIG.duration, world.time + dt);
  if (world.time >= CONFIG.duration - 1e-9) {
    world.time = CONFIG.duration;
    finishWorld(world, 'time');
    return;
  }

  const oldX = player.x;
  const oldY = player.y;
  if (axis === 0) {
    player.vx = 0;
  } else {
    const target = axis * CONFIG.horizontal;
    const change = CONFIG.acceleration * dt;
    player.vx += clamp(target - player.vx, -change, change);
  }
  player.x = clamp(player.x + player.vx * dt, CONFIG.sideMargin, CONFIG.width - CONFIG.sideMargin);
  player.y += player.vy * dt - CONFIG.gravity * dt * dt / 2;
  player.vy -= CONFIG.gravity * dt;

  if (player.vy < 0 && player.y <= oldY) {
    // Highest first prevents landing through one platform onto another below.
    const descending = [...world.platforms].reverse();
    for (const platform of descending) {
      if (oldY < platform.y || player.y > platform.y) continue;
      const crossing = oldY === player.y ? 0 : (oldY - platform.y) / (oldY - player.y);
      const contactX = oldX + (player.x - oldX) * crossing;
      const usableHalfWidth = platform.width / 2 + CONFIG.playerWidth / 2 - 7;
      if (Math.abs(contactX - platform.x) > usableHalfWidth) continue;
      player.y = platform.y;
      player.vy = CONFIG.jump;
      world.stats.landings += 1;
      world.events.push({ type: 'landing', platformId: platform.id, x: contactX, y: platform.y });
      break;
    }
  }

  for (const star of world.stars) {
    if (!star.collected && circleHitsBody(star.x, star.y, CONFIG.starRadius, player)) {
      star.collected = true;
      world.score += 1;
      world.stats.collected += 1;
      world.events.push({ type: 'star', id: star.id, x: star.x, y: star.y });
    }
  }
  for (const storm of world.storms) {
    if (circleHitsBody(storm.x, storm.y, storm.radius * 0.78, player)) {
      finishWorld(world, 'storm');
      return;
    }
  }

  const targetCamera = player.y - CONFIG.height * CONFIG.cameraThreshold;
  if (targetCamera > world.camera) {
    world.camera += (targetCamera - world.camera) * (1 - Math.exp(-CONFIG.cameraResponse * dt));
  }
  world.stats.height = Math.max(world.stats.height, player.y);
  if (player.y + CONFIG.playerHeight < world.camera) {
    finishWorld(world, 'fall');
    return;
  }
  const cutoff = world.camera - CONFIG.pruneBehind;
  world.platforms = world.platforms.filter((platform) => platform.y >= cutoff);
  world.stars = world.stars.filter((star) => star.y >= cutoff);
  world.storms = world.storms.filter((storm) => storm.y + storm.radius >= cutoff);
  world.path = world.platforms;
  generateAbove(world);
}

/** Mutates and returns one world. Pausing means not calling this function. */
export function stepWorld(world, axis, dt) {
  world.events = [];
  if (world.status !== 'playing' || !finite(dt) || dt <= 0) return world;
  const direction = finite(axis) ? clamp(axis, -1, 1) : 0;
  let remaining = Math.min(dt, CONFIG.maxFrameDt);
  while (remaining > 1e-10 && world.status === 'playing') {
    const slice = Math.min(CONFIG.fixedDt, remaining);
    stepOnce(world, direction, slice);
    remaining -= slice;
  }
  return world;
}
