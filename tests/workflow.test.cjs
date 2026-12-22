const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const engine = require('../dist/film.js');
const source = fs.readFileSync(path.join(__dirname, '../dist/app.js'), 'utf8');

function makeStudio(options = {}) {
  const elements = new Map();
  const rendered = [];
  const captures = [];
  const windowEvents = {};
  let nextImageFails = false;
  let nextFrame = 0;
  class Element {
    constructor() {
      this.children = [];
      this.dataset = {};
      this.style = {};
      this.attributes = {};
      this.hidden = false;
      this.value = '';
    }
    get firstChild() { return this.children[0]; }
    append(...children) { this.children.push(...children); }
    setAttribute(name, value) { this.attributes[name] = value; }
    getBoundingClientRect() { return { width: 240, height: 300 }; }
    scrollIntoView() {}
    showModal() { this.open = true; }
  }
  class Canvas extends Element {
    width = 512;
    height = 640;
    getContext() {
      return {
        canvas: this,
        fillRect() {},
        drawImage: (...args) => rendered.push(args),
        getImageData: () => ({ data: new Uint8ClampedArray([80, 100, 120, 255]) }),
        putImageData() {},
      };
    }
    toBlob(callback, type, quality) {
      captures.push({width: this.width, height: this.height, type, quality});
      callback(new Blob(['jpeg'], { type }));
    }
  }
  class FakeImage {
    set src(url) {
      this.url = url;
      const fail = nextImageFails;
      nextImageFails = false;
      queueMicrotask(() => {
        this.complete = true;
        if (fail) {
          this.onerror?.();
        } else {
          this.naturalWidth = 640;
          this.naturalHeight = 480;
          this.onload?.();
        }
      });
    }
  }
  const get = id => {
    if (!elements.has(id)) elements.set(id, id === 'view' ? new Canvas() : new Element());
    return elements.get(id);
  };
  const video = get('video');
  Object.assign(video, {
    videoWidth: 1920, videoHeight: 1080, readyState: 2, currentTime: 1,
    play: async () => {},
  });
  get('grid-overlay').hidden = true;
  let stoppedTracks = 0;
  function makeStream(facing = 'environment') {
    const track = {
      stop() { stoppedTracks++; },
      getSettings: () => ({ facingMode: facing }),
      addEventListener(type, callback) { this[type] = callback; },
    };
    return { getVideoTracks: () => [track], getTracks: () => [track], track };
  }
  const navigator = {
    mediaDevices: { getUserMedia: async options => makeStream(options.video.facingMode.ideal) },
    canShare: () => true,
    share: async () => {},
  };
  const window = {
    isSecureContext: true,
    HalationFilm: { ...engine, grade: () => {} },
    addEventListener: (event, callback) => { windowEvents[event] = callback; },
  };
  const context = {
    window, navigator, Image: FakeImage, File, Blob, URL, console,
    document: { getElementById: get, createElement: tag => tag === 'canvas' ? new Canvas() : new Element(), permissionsPolicy: options.permissionsPolicy },
    requestAnimationFrame: () => ++nextFrame, cancelAnimationFrame() {},
  };
  vm.runInNewContext(source, context);
  return {
    get, navigator, window, windowEvents, captures, rendered, video, makeStream,
    stoppedTracks: () => stoppedTracks,
    failImage: () => { nextImageFails = true; },
    wait: () => new Promise(resolve => setImmediate(resolve)),
  };
}

function photo(name = 'photo.jpg') {
  return { target: { files: [new File(['image'], name, { type: 'image/jpeg' })], value: name } };
}

test('initialization, imports, controls and export use the configured frame', async () => {
  const app = makeStudio();
  await app.wait();
  assert.equal(app.get('mode').textContent, 'Sample frame');
  assert.equal(app.get('films').children.length, 8);
  await app.get('file').onchange(photo());
  assert.equal(app.get('mode').textContent, 'Imported photo');
  await app.get('native-camera').onchange(photo('camera.jpg'));
  assert.equal(app.get('mode').textContent, 'Imported photo');
  app.get('ratio').oninput({ target: { value: 'story' } });
  assert.equal(app.get('size').textContent, '1080 × 1920');
  app.get('original').onclick();
  assert.equal(app.get('original').attributes['aria-pressed'], 'true');
  app.get('grid').onclick();
  assert.equal(app.get('grid-overlay').hidden, false);
  await app.get('shoot').onclick();
  assert.deepEqual(app.captures[0], { width: 1080, height: 1920, type: 'image/jpeg', quality: .94 });
  assert.equal(app.get('result').hidden, false);
  assert.match(app.get('save').download, /^halation-honey-\d+\.jpg$/);
  assert.equal(app.get('share').hidden, false);
  app.get('reset').onclick();
  assert.equal(app.get('size').textContent, '1080 × 1350');
  assert.equal(app.get('original').attributes['aria-pressed'], 'false');
});

test('camera start, switch, import, permission failure and pagehide recover correctly', async () => {
  const app = makeStudio();
  await app.wait();
  app.get('camera').onclick();
  await app.wait();
  assert.equal(app.get('mode').textContent, 'Live camera');
  assert.equal(app.get('camera').textContent, 'Stop camera');
  app.get('flip').onclick();
  await app.wait();
  assert.equal(app.stoppedTracks(), 1);
  assert.equal(app.video.srcObject.getTracks()[0].getSettings().facingMode, 'user');
  await app.get('file').onchange(photo());
  assert.equal(app.stoppedTracks(), 2);
  assert.equal(app.get('mode').textContent, 'Imported photo');
  app.failImage();
  await app.get('file').onchange(photo('broken.jpg'));
  assert.equal(app.get('mode').textContent, 'Imported photo');
  assert.match(app.get('status').textContent, /could not be opened/);
  app.navigator.mediaDevices.getUserMedia = async () => { throw Object.assign(new Error(), { name: 'NotAllowedError' }); };
  app.get('camera').onclick();
  await app.wait();
  assert.match(app.get('status').textContent, /denied or restricted/);
  assert.equal(app.get('camera').textContent, 'Start camera');
  app.navigator.mediaDevices.getUserMedia = async () => app.makeStream();
  app.get('camera').onclick();
  await app.wait();
  app.windowEvents.pagehide();
  assert.equal(app.stoppedTracks(), 3);
  assert.equal(app.get('mode').textContent, 'Imported photo');
});

test('cancelled camera requests stop late streams and leave still available', async () => {
  const app = makeStudio();
  await app.wait();
  let resolveCamera;
  app.navigator.mediaDevices.getUserMedia = () => new Promise(resolve => { resolveCamera = resolve; });
  app.get('camera').onclick();
  assert.equal(app.get('camera').textContent, 'Cancel camera');
  app.get('camera').onclick();
  resolveCamera(app.makeStream());
  await app.wait();
  assert.equal(app.stoppedTracks(), 1);
  assert.equal(app.get('camera').textContent, 'Start camera');
  assert.equal(app.get('mode').textContent, 'Sample frame');
});


test('embedded or unsupported camera produces actionable feedback and preserves capture', async () => {
  const app = makeStudio({permissionsPolicy: {allowsFeature: () => false}});
  await app.wait();
  let requested = false;
  app.navigator.mediaDevices.getUserMedia = async () => { requested = true; };
  app.get('camera').onclick();
  assert.equal(requested, false);
  assert.match(app.get('status').textContent, /Open Halation directly/);
  assert.equal(app.get('shoot').disabled, false);
  await app.get('native-camera').onchange(photo('camera.jpg'));
  assert.equal(app.get('mode').textContent, 'Imported photo');
  assert.equal(app.get('status').dataset.ready, 'true');
});

test('no share API leaves both download and open-image export available', async () => {
  const app = makeStudio();
  await app.wait();
  delete app.navigator.share;
  delete app.navigator.canShare;
  await app.get('shoot').onclick();
  assert.equal(app.get('share').hidden, true);
  assert.match(app.get('open-jpeg').href, /^blob:/);
  assert.equal(app.get('open-jpeg').href, app.get('save').href);
});

test('photo drop, clipboard paste, and sample fallback all select a valid source', async () => {
  const app = makeStudio();
  await app.wait();
  const file = photo().target.files[0];
  await app.get('stage').ondrop({ preventDefault() {}, dataTransfer: {files: [file]} });
  assert.equal(app.get('mode').textContent, 'Imported photo');
  app.get('sample-button').onclick();
  assert.equal(app.get('mode').textContent, 'Sample frame');
  await app.windowEvents.paste({ preventDefault() {}, clipboardData: { files: [file] } });
  assert.equal(app.get('mode').textContent, 'Imported photo');
});

test('editing a film or selector returns to graded preview, including change-only browsers', async () => {
  const app = makeStudio();
  await app.wait();
  app.get('original').onclick();
  app.get('films').children[0].onclick();
  assert.equal(app.get('original').attributes['aria-pressed'], 'false');
  app.get('original').onclick();
  app.get('ratio').onchange({ target: {value: 'square'} });
  assert.equal(app.get('original').attributes['aria-pressed'], 'false');
  assert.equal(app.get('size').textContent, '1080 × 1080');
});
