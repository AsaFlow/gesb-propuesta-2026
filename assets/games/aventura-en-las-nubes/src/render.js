import { CONFIG } from './world.js';

export function createRenderer(canvas, assets) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(CONFIG.width * dpr);
    canvas.height = Math.round(CONFIG.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  }
  resize(); window.addEventListener('resize', resize);
  function fit(image, x, y, w, h, contain = false) {
    const ratio = contain ? Math.min(w / image.width, h / image.height) : Math.max(w / image.width, h / image.height);
    const dw = image.width * ratio, dh = image.height * ratio;
    ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  return (world, screen, effects = []) => {
    const { width: w, height: h } = CONFIG;
    fit(assets.sky, 0, 0, w, h);
    const offset = reduced.matches ? 0 : Math.sin((world?.camera || 0) * .0004) * 32;
    ctx.save(); ctx.globalAlpha = screen === 'playing' ? .25 : .78;
    fit(assets.islands, -80, -20 + offset, w + 160, h + 70, true); ctx.restore();
    if (!world || ['home', 'how', 'finished'].includes(screen)) return;
    const sy = y => h - (y - world.camera);
    for (const platform of world.platforms) {
      const y = sy(platform.y);
      if (y < -100 || y > h + 100) continue;
      const image = platform.variant ? assets.platformB : assets.platformA;
      // Top collision surface sits 10px below sprite top; decorative stone
      // volume extends below it. Texture alpha is trimmed at build time.
      ctx.drawImage(image, platform.x - platform.width / 2, y - 10, platform.width, platform.width * image.height / image.width);
    }
    for (const star of world.stars) {
      if (star.collected) continue;
      const y = sy(star.y);
      if (y < -40 || y > h + 40) continue;
      const pulse = reduced.matches ? 0 : Math.sin(world.time * 2 + star.id) * 1.3;
      fit(assets.star, star.x - 19, y - 19 + pulse, 38, 38, true);
    }
    for (const storm of world.storms) {
      const y = sy(storm.y);
      if (y < -75 || y > h + 75) continue;
      fit(assets.storm, storm.x - 43, y - 32, 86, 72, true);
    }
    for (const effect of effects) {
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - effect.age / .45);
      ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 3;
      ctx.strokeStyle = '#173b68'; ctx.fillStyle = '#fff5a9';
      const y = sy(effect.y) - effect.age * 60;
      ctx.strokeText('+1', effect.x, y); ctx.fillText('+1', effect.x, y); ctx.restore();
    }
    const image = world.player.vy >= 0 ? assets.jump : assets.fall;
    const spriteHeight = 88, spriteWidth = spriteHeight * image.width / image.height;
    ctx.drawImage(image, world.player.x - spriteWidth / 2, sy(world.player.y) - spriteHeight, spriteWidth, spriteHeight);
  };
}
