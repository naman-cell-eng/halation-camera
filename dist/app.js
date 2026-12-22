'use strict';

const engine = window.HalationFilm;
const $ = id => document.getElementById(id);
const video = $('video');
const view = $('view');
const preview = view.getContext('2d', { willReadFrequently: true });
const sample = new Image();
const preferenceKey = 'halation-settings-v1';
function readPreferences() {
  try { return engine.normalizeSettings(JSON.parse(window.localStorage.getItem(preferenceKey))); }
  catch { return { ...engine.defaults }; }
}
const settings = readPreferences();
function savePreferences() {
  try { window.localStorage.setItem(preferenceKey, JSON.stringify(settings)); } catch { /* Storage may be disabled. */ }
}

let source = null;
let still = null;
let stillURL = null;
let stream = null;
let facing = 'environment';
let cameraPending = false;
let operation = 0;
let frameRequest = 0;
let previousTime = -1;
let lastRender = 0;
let showOriginal = false;
let capturing = false;
let previewReady = false;
let exportFile = null;
let exportURL = null;

function status(message, error = false) {
  $('status').textContent = message;
  $('status').dataset.error = String(error);
}

function sourceDimensions(item) {
  return {
    width: item?.videoWidth || item?.naturalWidth || 0,
    height: item?.videoHeight || item?.naturalHeight || 0,
  };
}

function render(ctx, item, options, original = false) {
  const { width, height } = ctx.canvas;
  const pixels = sourceDimensions(item);
  if (!pixels.width || !pixels.height) return false;
  const region = engine.crop(pixels.width, pixels.height, width, height, options.zoom);
  ctx.fillStyle = '#101713';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(item, region.x, region.y, region.width, region.height, 0, 0, width, height);
  if (!original) {
    const frame = ctx.getImageData(0, 0, width, height);
    engine.grade(frame.data, width, height, options);
    ctx.putImageData(frame, 0, 0);
  }
  return true;
}

function updateGrid() {
  const { width, height } = view.getBoundingClientRect();
  const grid = $('grid-overlay');
  grid.style.width = width + 'px';
  grid.style.height = height + 'px';
}

function updateCaptureButton() {
  const dimensions = sourceDimensions(source);
  const unavailable = capturing || !previewReady || !dimensions.width || !dimensions.height;
  const hint = capturing ? 'Preparing JPEG' : unavailable ? 'Start the camera or import a photo first' : 'Capture and export the current photo';
  for (const button of [$('shoot'), $('quick-shoot')]) {
    button.disabled = unavailable;
    button.title = hint;
    button.setAttribute('aria-busy', String(capturing));
  }
  $('shoot-label').textContent = capturing ? 'Preparing JPEG…' : 'Capture frame';
  $('quick-shoot').textContent = capturing ? 'Preparing…' : 'Capture';
}

function renderPreview() {
  if (!source) return;
  try {
    previewReady = render(preview, source, settings, showOriginal);
    if (previewReady) {
      $('empty-preview').hidden = true;
      const {width, height} = sourceDimensions(source);
      const label = width + ' × ' + height + ' source';
      if ($('source-size').textContent !== label) $('source-size').textContent = label;
    }
  } catch {
    previewReady = false;
    status('Could not display this image. Try another JPEG or PNG.', true);
  }
  updateCaptureButton();
}

function updateSettings() {
  const stock = engine.stocks.find(item => item.id === settings.stock);
  const frame = engine.frames[settings.frame];
  $('readout').textContent = stock.name + ' · ' + settings.zoom + '×';
  $('size').textContent = frame.width + ' × ' + frame.height;
  $('ev').textContent = (settings.exposure > 0 ? '+' : '') + settings.exposure + ' EV';
  $('grain-value').textContent = settings.grain + '%';
  $('vignette-value').textContent = settings.vignette + '%';
  const factor = (source === video ? 480 : 640) / Math.max(frame.width, frame.height);
  const width = Math.round(frame.width * factor);
  const height = Math.round(frame.height * factor);
  if (view.width !== width || view.height !== height) {
    view.width = width;
    view.height = height;
  }
  [...$('films').children].forEach(button => button.setAttribute('aria-pressed', String(button.dataset.stock === settings.stock)));
  renderPreview();
  updateGrid();
}

function selectSource(item, label) {
  source = item;
  previewReady = false;
  $('mode').textContent = label;
  $('empty-preview').hidden = Boolean(sourceDimensions(item).width);
  $('empty-preview').textContent = 'Start camera or import a photo';
  $('source-size').textContent = 'Source not ready';
  updateCaptureButton();
  updateSettings();
}

function returnToStill() {
  selectSource(still || (sample.complete && sample.naturalWidth ? sample : null), still ? 'Imported photo' : 'Sample frame');
}

function updateCameraControls() {
  $('camera').textContent = cameraPending ? 'Cancel camera' : stream ? 'Stop camera' : 'Start camera';
  $('flip').hidden = !stream || cameraPending;
}

function closeCamera() {
  cancelAnimationFrame(frameRequest);
  const active = stream;
  stream = null;
  if (active) active.getTracks().forEach(track => track.stop());
  video.srcObject = null;
}

function stopCamera() {
  ++operation;
  cameraPending = false;
  closeCamera();
  updateCameraControls();
  if (source === video) returnToStill();
}

function loop(time) {
  if (source !== video || !stream) return;
  if (video.readyState >= 2 && previousTime !== video.currentTime && time - lastRender >= 66) {
    renderPreview();
    previousTime = video.currentTime;
    lastRender = time;
  }
  frameRequest = requestAnimationFrame(loop);
}

async function startCamera(direction) {
  const policy = document.permissionsPolicy || document.featurePolicy;
  if (policy && typeof policy.allowsFeature === 'function' && !policy.allowsFeature('camera')) {
    status('This page cannot access your camera in the current browser view. Open Halation directly in Chrome or Safari, or choose Device camera.', true);
    return;
  }
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    status('Live camera needs a secure browser with camera support. Open Halation directly in Chrome or Safari, or choose Device camera.', true);
    return;
  }
  const id = ++operation;
  if (source === video) returnToStill();
  closeCamera();
  cameraPending = true;
  updateCameraControls();
  status('Waiting for camera access. Choose Allow if prompted.');
  try {
    const opened = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: direction }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      audio: false,
    });
    if (id !== operation) {
      opened.getTracks().forEach(track => track.stop());
      return;
    }
    stream = opened;
    video.srcObject = opened;
    await video.play();
    if (id !== operation) return;
    facing = opened.getVideoTracks()[0]?.getSettings()?.facingMode || direction;
    selectSource(video, 'Live camera');
    previousTime = -1;
    lastRender = 0;
    frameRequest = requestAnimationFrame(loop);
    for (const track of opened.getVideoTracks()) {
      track.addEventListener('ended', () => {
        if (stream !== opened) return;
        stopCamera();
        status('The camera disconnected. Start it again or import a photo.', true);
      }, { once: true });
    }
    status('Camera ready. Choose your film and frame the shot.');
  } catch (error) {
    if (id !== operation) return;
    closeCamera();
    returnToStill();
    const reason = {
      NotAllowedError: 'Camera access was denied or restricted.',
      NotFoundError: 'No camera was detected.',
      NotReadableError: 'Your camera may be in use by another app.',
    }[error.name] || 'Could not start the camera.';
    status(reason + ' Check browser permissions or use Device camera or Import photo.', true);
  } finally {
    if (id === operation) {
      cameraPending = false;
      updateCameraControls();
      updateCaptureButton();
    }
  }
}

$('camera').onclick = () => {
  if (cameraPending || stream) {
    stopCamera();
    status('Camera stopped.');
  } else {
    startCamera(facing);
  }
};
$('flip').onclick = () => startCamera(facing === 'environment' ? 'user' : 'environment');

async function importPhoto(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (file) await importFile(file);
}

async function importFile(file) {
  if (!file) return;
  const id = ++operation;
  if (cameraPending) {
    cameraPending = false;
    closeCamera();
    updateCameraControls();
  }
  const image = new Image();
  const url = URL.createObjectURL(file);
  status('Opening your photo…');
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    if (id !== operation) return;
    closeCamera();
    updateCameraControls();
    if (stillURL) URL.revokeObjectURL(stillURL);
    still = image;
    stillURL = url;
    selectSource(image, 'Imported photo');
    status('Photo imported. Choose a film and frame, then capture it.');
  } catch {
    if (id === operation) status('This file could not be opened. Try a JPEG or PNG.', true);
  } finally {
    if (stillURL !== url) URL.revokeObjectURL(url);
  }
}

$('file').onchange = importPhoto;
$('native-camera').onchange = importPhoto;
$('stage').ondragover = event => {
  event.preventDefault();
  $('stage').dataset.drag = 'true';
};
$('stage').ondragleave = () => { $('stage').dataset.drag = 'false'; };
$('stage').ondrop = event => {
  event.preventDefault();
  $('stage').dataset.drag = 'false';
  const file = event.dataTransfer?.files?.[0];
  if (file) return importFile(file);
};
window.addEventListener('paste', event => {
  const files = Array.from(event.clipboardData?.files || []);
  const photo = files.find(file => file.type.startsWith('image/'));
  if (photo) {
    event.preventDefault();
    return importFile(photo);
  }
});
$('sample-button').onclick = () => {
  if (!sample.complete || !sample.naturalWidth) {
    status('Sample photo is not available yet. Import a JPEG or PNG instead.', true);
    return;
  }
  stopCamera();
  if (stillURL) URL.revokeObjectURL(stillURL);
  still = null;
  stillURL = null;
  selectSource(sample, 'Sample frame');
  status('Sample loaded. Choose a film and capture a frame.');
};

for (const stock of engine.stocks) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stock';
  button.dataset.stock = stock.id;
  button.setAttribute('aria-label', stock.name + ', ' + stock.description);
  const thumbnail = document.createElement('canvas');
  thumbnail.width = 128;
  thumbnail.height = 96;
  thumbnail.setAttribute('aria-hidden', 'true');
  const title = document.createElement('b');
  title.textContent = stock.name;
  const note = document.createElement('small');
  note.textContent = stock.description;
  button.append(thumbnail, title, note);
  button.onclick = () => {
    settings.stock = stock.id;
    savePreferences();
    if (showOriginal) setOriginal(false, false);
    updateSettings();
  };
  $('films').append(button);
}
$('stock-count').textContent = engine.stocks.length + ' films';

sample.onload = () => {
  [...$('films').children].forEach(button => {
    const options = { ...engine.defaults, stock: button.dataset.stock, zoom: 1 };
    render(button.firstChild.getContext('2d'), sample, options);
  });
  if (!source) selectSource(sample, 'Sample frame');
};
sample.onerror = () => {
  if (!source) {
    $('empty-preview').textContent = 'Start camera or import a photo';
    status('Sample unavailable. You can still select a photo or start the camera.', true);
  }
};
sample.src = 'sample.jpg';

const controls = {
  body: ['body', String],
  zoom: ['zoom', Number],
  ratio: ['frame', String],
  exposure: ['exposure', Number],
  grain: ['grain', Number],
  vignette: ['vignette', Number],
};
Object.entries(controls).forEach(([id, [key, convert]]) => {
  $(id).value = settings[key];
  $(id).oninput = event => {
    settings[key] = convert(event.target.value);
    if (showOriginal) setOriginal(false, false);
    updateSettings();
  };
  $(id).onchange = event => {
    $(id).oninput(event);
    savePreferences();
  };
});

function setOriginal(value, repaint = true) {
  showOriginal = value;
  $('original').setAttribute('aria-pressed', String(showOriginal));
  $('original').textContent = showOriginal ? 'View film' : 'View original';
  if (repaint) renderPreview();
}
$('original').onclick = () => setOriginal(!showOriginal);
$('grid').onclick = () => {
  const overlay = $('grid-overlay');
  overlay.hidden = !overlay.hidden;
  $('grid').setAttribute('aria-pressed', String(!overlay.hidden));
  updateGrid();
};

$('reset').onclick = () => {
  Object.assign(settings, engine.defaults);
  savePreferences();
  Object.entries(controls).forEach(([id, [key]]) => { $(id).value = settings[key]; });
  setOriginal(false);
  updateSettings();
  status('Film and settings reset.');
};

$('quick-shoot').onclick = $('shoot').onclick = async () => {
  if (capturing || !source || !previewReady) return;
  capturing = true;
  updateCaptureButton();
  status('Preparing your full-resolution JPEG…');
  const options = { ...settings };
  try {
    const frame = engine.frames[options.frame];
    const stock = engine.stocks.find(item => item.id === options.stock);
    const canvas = document.createElement('canvas');
    canvas.width = frame.width;
    canvas.height = frame.height;
    if (!render(canvas.getContext('2d'), source, options)) throw new Error('No image');
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .94));
    if (!blob) throw new Error('JPEG encoding failed');
    const name = 'halation-' + stock.id + '-' + Date.now() + '.jpg';
    if (exportURL) URL.revokeObjectURL(exportURL);
    exportURL = URL.createObjectURL(blob);
    exportFile = typeof File === 'function' ? new File([blob], name, { type: 'image/jpeg' }) : null;
    $('capture-preview').src = exportURL;
    const size = blob.size >= 1048576 ? (blob.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(blob.size / 1024)) + ' KB';
    $('capture-info').textContent = stock.name + ' · ' + frame.width + ' × ' + frame.height + ' · ' + size;
    $('save').href = exportURL;
    $('save').download = name;
    $('open-jpeg').href = exportURL;
    $('result').hidden = false;
    try {
      $('share').hidden = !(exportFile && navigator.share && navigator.canShare?.({ files: [exportFile] }));
    } catch {
      $('share').hidden = true;
    }
    status('Frame captured. Save JPEG, open the image, or share if supported.');
    $('result').scrollIntoView({ block: 'nearest' });
  } catch {
    status('Could not capture this frame. Please try again.', true);
  } finally {
    capturing = false;
    updateCaptureButton();
  }
};

$('discard').onclick = () => {
  if (exportURL) URL.revokeObjectURL(exportURL);
  exportURL = null;
  exportFile = null;
  $('capture-preview').removeAttribute('src');
  $('save').removeAttribute('href');
  $('open-jpeg').removeAttribute('href');
  $('result').hidden = true;
  status('Capture discarded from the studio. Previously downloaded files are unchanged.');
};

$('share').onclick = async () => {
  if (!exportFile || typeof navigator.share !== 'function') {
    status('Sharing is unavailable in this browser. Use Save JPEG or Open JPEG.', true);
    return;
  }
  try {
    await navigator.share({ files: [exportFile] });
  } catch (error) {
    if (error.name !== 'AbortError') status('Sharing is unavailable. Use Save JPEG or Open JPEG.', true);
  }
};

$('guide').onclick = () => {
  const help = $('help');
  if (typeof help.showModal === 'function') {
    if (!help.open) help.showModal();
  } else {
    help.setAttribute('open', '');
    help.scrollIntoView({ block: 'nearest' });
  }
};
$('close-help').onclick = () => {
  const help = $('help');
  if (typeof help.close === 'function') help.close();
  else help.removeAttribute('open');
};
window.addEventListener('resize', updateGrid);
if (typeof ResizeObserver === 'function') new ResizeObserver(updateGrid).observe(view);
window.addEventListener('pagehide', stopCamera);
updateSettings();
status(window.top && window.top !== window
  ? 'If camera or import is blocked in this preview, use Open in browser.'
  : 'Start camera, use Device camera, or import a photo.');
$('status').dataset.ready = 'true';
