const paths = {
  sky: 'sky', islands: 'islands', platformA: 'platform-a', platformB: 'platform-b',
  star: 'star', storm: 'storm', present: 'bear-present', jump: 'bear-jump',
  fall: 'bear-fall', celebrate: 'bear-celebrate'
};
export async function loadAssets(progress) {
  let complete = 0;
  const load = (key, path) => new Promise((resolve, reject) => {
    const image = new Image();
    const timer = setTimeout(() => { image.src = ''; reject(new Error(`Recurso no disponible: ${key}`)); }, 15000);
    image.onload = async () => {
      try { await image.decode(); clearTimeout(timer); progress(++complete, 11); resolve([key, image]); }
      catch { clearTimeout(timer); reject(new Error(`No se pudo abrir ${key}`)); }
    };
    image.onerror = () => { clearTimeout(timer); reject(new Error(`No se pudo cargar ${key}`)); };
    image.src = path;
  });
  const entries = await Promise.all([...Object.entries(paths).map(([key, file]) => load(key, new URL(`../assets/web/${file}.webp`, import.meta.url).href)), load('original', new URL('../assets/web/brand-source.png', import.meta.url).href)]);
  const assets = Object.fromEntries(entries);
  // Copy exact red pixels from the supplied bib, not an AI-invented emblem.
  // The original is read only. This small in-memory layer is composited onto
  // front-facing white bibs while preserving the source design and its tilt.
  const source = document.createElement('canvas'); source.width = assets.original.width; source.height = assets.original.height;
  const context = source.getContext('2d', { willReadFrequently: true });
  context.drawImage(assets.original, 0, 0);
  const box = { x: 182, y: 238, width: 88, height: 87 };
  const pixels = context.getImageData(box.x, box.y, box.width, box.height);
  let minX = box.width, minY = box.height, maxX = 0, maxY = 0;
  for (let y = 0; y < box.height; y++) for (let x = 0; x < box.width; x++) {
    const i = (y * box.width + x) * 4;
    const red = pixels.data[i] > 140 && pixels.data[i + 1] < 100 && pixels.data[i + 2] < 100;
    if (!red) pixels.data[i + 3] = 0;
    else { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  }
  const layer = document.createElement('canvas'); layer.width = box.width; layer.height = box.height;
  layer.getContext('2d').putImageData(pixels, 0, 0);
  const emblem = document.createElement('canvas'); emblem.width = maxX - minX + 1; emblem.height = maxY - minY + 1;
  emblem.getContext('2d').drawImage(layer, minX, minY, emblem.width, emblem.height, 0, 0, emblem.width, emblem.height);
  // Relative coordinates measured on the four generated, blank-bib poses.
  const placement = { present: [.495, .573, .139], jump: [.485, .58, .139], fall: [.49, .564, .139], celebrate: [.48, .565, .139] };
  for (const [key, [x, y, width]] of Object.entries(placement)) {
    const image = assets[key];
    const merged = document.createElement('canvas'); merged.width = image.width; merged.height = image.height;
    const ctx = merged.getContext('2d'); ctx.drawImage(image, 0, 0);
    const w = width * image.width;
    ctx.drawImage(emblem, x * image.width, y * image.height, w, w * emblem.height / emblem.width);
    assets[key] = merged;
  }
  return assets;
}
