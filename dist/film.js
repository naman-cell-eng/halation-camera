/* Original film-style color profiles and the shared preview/export pipeline. */
(function (root) {
  'use strict';

  const stocks = [
    { id: 'daylight', name: 'Daylight 100', description: 'Clean daylight', gains: [1.01, 1, .99], contrast: 1.04, saturation: 1.05, lift: 0 },
    { id: 'honey', name: 'Honey 200', description: 'Golden warmth', gains: [1.1, 1.015, .88], contrast: .95, saturation: 1.08, lift: 3 },
    { id: 'tide', name: 'Tide 400', description: 'Cool coastal tones', gains: [.91, 1.025, 1.09], contrast: 1.11, saturation: .88, lift: 1 },
    { id: 'silver', name: 'Silver 800', description: 'High-contrast mono', gains: [1, 1, 1], contrast: 1.22, saturation: 0, lift: 0 },
    { id: 'rose', name: 'Rose 160', description: 'Soft pastel pink', gains: [1.06, .98, 1.02], contrast: .85, saturation: .78, lift: 9 },
    { id: 'moss', name: 'Moss 400', description: 'Earthy greens', gains: [.96, 1.09, .88], contrast: 1.03, saturation: .76, lift: 3 },
    { id: 'amber', name: 'Amber 800', description: 'Copper evenings', gains: [1.15, .98, .81], contrast: 1.18, saturation: 1.02, lift: 0 },
    { id: 'mist', name: 'Mist 320', description: 'Faded shadows', gains: [.97, 1.025, 1.04], contrast: .8, saturation: .66, lift: 12 },
  ];

  const bodies = {
    classic: { contrast: 1, lift: 0 },
    matte: { contrast: .87, lift: 10 },
    vivid: { contrast: 1.13, lift: -3 },
  };

  const frames = {
    square: { width: 1080, height: 1080, name: 'Square · 1:1' },
    portrait: { width: 1080, height: 1350, name: 'Portrait · 4:5' },
    story: { width: 1080, height: 1920, name: 'Story · 9:16' },
    landscape: { width: 1080, height: 566, name: 'Landscape · 1.91:1' },
  };

  const defaults = Object.freeze({
    stock: 'honey', body: 'classic', zoom: 1, frame: 'portrait',
    exposure: 0, grain: 18, vignette: 12,
  });

  // Restore only recognized settings; never trust arbitrary persisted values.
  function normalizeSettings(value) {
    const result = { ...defaults };
    if (!value || typeof value !== 'object') return result;
    if (stocks.some(stock => stock.id === value.stock)) result.stock = value.stock;
    if (typeof value.body === 'string' && Object.prototype.hasOwnProperty.call(bodies, value.body)) result.body = value.body;
    if (typeof value.frame === 'string' && Object.prototype.hasOwnProperty.call(frames, value.frame)) result.frame = value.frame;
    if ([1, 1.45, 2].includes(value.zoom)) result.zoom = value.zoom;
    for (const [key, min, max, step] of [['exposure', -2, 2, .1], ['grain', 0, 100, 1], ['vignette', 0, 100, 1]]) {
      if (typeof value[key] === 'number' && Number.isFinite(value[key])) {
        result[key] = Number((Math.round(Math.max(min, Math.min(max, value[key])) / step) * step).toFixed(1));
      }
    }
    return result;
  }

  function crop(sourceWidth, sourceHeight, width, height, zoom = 1) {
    if (![sourceWidth, sourceHeight, width, height, zoom].every(n => Number.isFinite(n) && n > 0) || zoom < 1) {
      throw new RangeError('Dimensions must be positive and zoom must be at least 1.');
    }
    const scale = Math.max(width / sourceWidth, height / sourceHeight) * zoom;
    const cropWidth = width / scale;
    const cropHeight = height / scale;
    return {
      x: (sourceWidth - cropWidth) / 2,
      y: (sourceHeight - cropHeight) / 2,
      width: cropWidth,
      height: cropHeight,
    };
  }

  function channel(value) {
    return Math.max(0, Math.min(255, Math.round(value)));
  }

  function grade(pixels, width, height, settings, original = false) {
    if (original) return pixels;
    const stock = stocks.find(item => item.id === settings.stock) || stocks[0];
    const body = bodies[settings.body] || bodies.classic;
    const exposure = 2 ** settings.exposure;
    const contrast = stock.contrast * body.contrast;
    const lift = stock.lift + body.lift;
    const tables = stock.gains.map(gain => Uint8ClampedArray.from({length: 256}, (_, value) =>
      (value * exposure * gain - 128) * contrast + 128 + lift
    ));
    const [red, green, blue] = tables;
    const grain = settings.grain * .25;
    const vignette = settings.vignette / 100 * .46;

    for (let y = 0; y < height; y++) {
      const dy = (y + .5) / height * 2 - 1;
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const gray = .299 * pixels[i] + .587 * pixels[i + 1] + .114 * pixels[i + 2];
        const r = red[channel(gray + (pixels[i] - gray) * stock.saturation)];
        const g = green[channel(gray + (pixels[i + 1] - gray) * stock.saturation)];
        const b = blue[channel(gray + (pixels[i + 2] - gray) * stock.saturation)];
        const dx = (x + .5) / width * 2 - 1;
        const shade = 1 - vignette * Math.min(1, (dx * dx + dy * dy) / 2);
        // A stable, spatial hash provides monochromatic grain without flicker.
        const hash = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
        const noise = (Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 0) / 4294967295 * 2 - 1;
        pixels[i] = r * shade + noise * grain;
        pixels[i + 1] = g * shade + noise * grain;
        pixels[i + 2] = b * shade + noise * grain;
      }
    }
    return pixels;
  }

  const engine = { stocks, bodies, frames, defaults, normalizeSettings, crop, grade };
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.HalationFilm = engine;
})(typeof window === 'object' ? window : globalThis);
