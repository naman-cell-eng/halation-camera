const test = require('node:test');
const assert = require('node:assert/strict');
const film = require('../dist/film.js');

test('the four export presets use the documented dimensions', () => {
  assert.deepEqual(Object.values(film.frames).map(({ width, height }) => [width, height]), [
    [1080, 1080], [1080, 1350], [1080, 1920], [1080, 566],
  ]);
  assert.equal(film.stocks.length, 8);
});

test('crop preserves the target aspect ratio and centers landscape and portrait sources', () => {
  const square = film.crop(4000, 3000, 1080, 1080);
  assert.equal(square.width, 3000);
  assert.equal(square.height, 3000);
  assert.equal(square.x, 500);
  assert.equal(square.y, 0);
  const portrait = film.crop(2000, 4000, 1080, 1350);
  assert.ok(Math.abs(portrait.width - 2000) < 1e-9);
  assert.ok(Math.abs(portrait.height - 2500) < 1e-9);
  assert.ok(Math.abs(portrait.y - 750) < 1e-9);
  const zoomed = film.crop(4000, 3000, 1080, 1080, 2);
  assert.equal(zoomed.width, 1500);
  assert.equal(zoomed.x, 1250);
  assert.throws(() => film.crop(0, 10, 10, 10), RangeError);
  assert.throws(() => film.crop(10, 10, 10, 10, .5), RangeError);
});

test('original comparison leaves color and alpha unchanged', () => {
  const pixels = new Uint8ClampedArray([90, 140, 180, 205]);
  film.grade(pixels, 1, 1, film.defaults, true);
  assert.deepEqual([...pixels], [90, 140, 180, 205]);
});

test('monochrome preserves alpha and writes equal RGB values', () => {
  const pixels = new Uint8ClampedArray([90, 140, 180, 205]);
  film.grade(pixels, 1, 1, { ...film.defaults, stock: 'silver', grain: 0, vignette: 0 });
  assert.equal(pixels[0], pixels[1]);
  assert.equal(pixels[0], pixels[2]);
  assert.equal(pixels[3], 205);
});

test('each preset produces a distinct look for a colored pixel', () => {
  const colors = film.stocks.map(stock => {
    const pixels = new Uint8ClampedArray([100, 140, 180, 255]);
    film.grade(pixels, 1, 1, { ...film.defaults, stock: stock.id, grain: 0, vignette: 0 });
    return pixels.slice(0, 3).join(',');
  });
  assert.equal(new Set(colors).size, film.stocks.length);
});

test('exposure, grain and vignette affect pixels predictably', () => {
  const base = new Uint8ClampedArray([90, 90, 90, 255]);
  const options = { ...film.defaults, stock: 'daylight', grain: 0, vignette: 0 };
  const brighter = base.slice();
  const darker = base.slice();
  film.grade(brighter, 1, 1, { ...options, exposure: 1 });
  film.grade(darker, 1, 1, { ...options, exposure: -1 });
  assert.ok(brighter[0] > darker[0]);

  const flat = new Uint8ClampedArray(9 * 4).fill(160);
  const shaded = flat.slice();
  film.grade(shaded, 3, 3, { ...options, vignette: 100 });
  assert.ok(shaded[0] < shaded[4 * 4]);

  const first = flat.slice();
  const repeat = flat.slice();
  film.grade(first, 3, 3, { ...options, grain: 100 });
  film.grade(repeat, 3, 3, { ...options, grain: 100 });
  assert.deepEqual(first, repeat);
  assert.ok(new Set([first[0], first[4], first[8], first[12]]).size > 1);
});


test('saved settings are constrained to valid film, body, frame and numeric ranges', () => {
  const actual = film.normalizeSettings({stock: 'invalid', body: '__proto__', frame: 'toString', zoom: 0, exposure: 3, grain: -9, vignette: 46.7});
  assert.deepEqual(actual, {...film.defaults, exposure: 2, grain: 0, vignette: 47});
  assert.deepEqual(film.normalizeSettings(null), film.defaults);
});
