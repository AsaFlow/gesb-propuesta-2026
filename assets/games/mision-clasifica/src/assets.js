import { objects } from './catalog.js';
const names = ['present', 'hold', 'walk', 'celebrate', 'crate', 'star', ...objects.map(o => o.id)];
export async function loadAssets(onProgress) {
  let count = 0;
  const images = {};
  const portrait = matchMedia('(max-width:700px) and (orientation: portrait)').matches;
  const desktop = matchMedia('(min-width:901px) and (min-height:560px)').matches;
  const background = desktop ? 'market-desktop-v4' : portrait ? 'market-mobile-v3' : 'market-desktop';
  const selected = [background, ...names];
  const results = await Promise.allSettled([...selected.map(name => [name, new URL(`../assets/web/${name}.webp`, import.meta.url).href]), ['brand', new URL('../assets/web/brand-source.png', import.meta.url).href]].map(([key, url]) => new Promise((resolve, reject) => {
    const image = new Image(); let done = false;
    const timer = setTimeout(() => { if (!done) { done = true; image.src = ''; reject(new Error(key)); } }, 12000);
    image.onload = async () => { try { await image.decode(); if (done) return; done = true; clearTimeout(timer); images[key] = image; onProgress(++count, selected.length + 1); resolve(); } catch { if (!done) { done = true; clearTimeout(timer); reject(new Error(key)); } } };
    image.onerror = () => { if (!done) { done = true; clearTimeout(timer); reject(new Error(key)); } };
    image.src = url;
  })));
  const failed = results.filter(r => r.status === 'rejected');
  if (failed.length) throw new Error(`No pudimos cargar ${failed.length === 1 ? 'una imagen' : 'algunas imágenes'}. Revisa la conexión local y vuelve a cargar.`);
  // Exact pixels of the institutional emblem; the original file is read only.
  const canvas = document.createElement('canvas'); canvas.width = 88; canvas.height = 87;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(images.brand, 182, 238, 88, 87, 0, 0, 88, 87);
  const pixels = ctx.getImageData(0, 0, 88, 87); let minX = 88, minY = 87, maxX = 0, maxY = 0;
  for (let y = 0; y < 87; y++) for (let x = 0; x < 88; x++) {
    const i = (y * 88 + x) * 4;
    if (!(pixels.data[i] > 140 && pixels.data[i + 1] < 100 && pixels.data[i + 2] < 100)) pixels.data[i + 3] = 0;
    else { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  }
  ctx.putImageData(pixels, 0, 0);
  const placements = { present: [.495, .573, .139], celebrate: [.48, .565, .139], hold: [.46, .54, .13], walk: [.46, .54, .13] };
  for (const [key, [x, y, width]] of Object.entries(placements)) {
    const source = images[key]; const merged = document.createElement('canvas'); merged.width = source.naturalWidth; merged.height = source.naturalHeight;
    const draw = merged.getContext('2d'); draw.drawImage(source, 0, 0); const w = width * merged.width;
    draw.drawImage(canvas, minX, minY, maxX - minX + 1, maxY - minY + 1, x * merged.width, y * merged.height, w, w * (maxY - minY + 1) / (maxX - minX + 1));
    images[key] = { src: merged.toDataURL('image/png') };
  }
  return images;
}
