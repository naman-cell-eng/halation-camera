# Halation Camera

**A pocket film studio for Android, iPhone and desktop browsers.**

Current release: **1.1.0**

[Open Halation Camera](https://halation-pocket-darkroom.nicedaffodil16.chatgpt.site) · [User guide](docs/USER_GUIDE.md) · [Developer guide](docs/DEVELOPMENT.md) · [Release notes](CHANGELOG.md)

Halation lets you see a film-inspired look before you capture or export an image. Choose a film stock, camera profile, digital lens crop and exposure, add texture, and save a high-quality JPEG in an Instagram-friendly aspect ratio.

## Features

| Feature | Description |
| --- | --- |
| Live viewfinder | Real-time color grading from your device camera, with front/rear switching where supported |
| Import and device camera | Process an existing photo or take a still using the device's camera picker |
| Eight original film profiles | Daylight, Honey, Tide, Silver (monochrome), Rose, Moss, Amber and Mist |
| Camera profiles and lens crops | Classic, Soft matte and Vivid contrast, with 1×, 1.45× and 2× centered digital cropping |
| Image adjustments | Exposure from −2 to +2 EV, grain and vignette, with an in-viewfinder original comparison |
| Framing | Composition grid and presets for square, portrait, landscape and vertical exports |
| Capture and export | Quick shutter, JPEG preview with size, download, open-image fallback and file sharing when supported |
| Preferences | Remembers film and editing settings locally, never photographs |
| Privacy | Image processing runs in the browser, with no app-side photo uploads or account database |

## Quick start

1. Open the [live app](https://halation-pocket-darkroom.nicedaffodil16.chatgpt.site) and sign in to the owning ChatGPT account if prompted.
2. Choose **Start camera**, **Device camera**, or **Import photo**.
3. Select a film and tune the camera profile, crop, exposure and texture.
4. Select the export frame and tap **Capture frame**.
5. Tap **Save JPEG**, **Open JPEG** if download is blocked, or **Share photo** when supported; then select the resulting image in Instagram.

The camera permission prompt and file picker belong to the browser or operating system. Use the visible native file pickers, or drop/paste an image on desktop. If a control is unavailable in an embedded browser, open the app directly in your browser. See the [troubleshooting guide](docs/USER_GUIDE.md#troubleshooting).

## Instagram export sizes

| Frame | Aspect ratio | JPEG resolution |
| --- | --- | --- |
| Portrait post | 4:5 | 1080 × 1350 |
| Square post | 1:1 | 1080 × 1080 |
| Landscape post | 1.91:1 (approx.) | 1080 × 566 |
| Story | 9:16 | 1080 × 1920 |

The output uses a centered crop and JPEG quality setting of 0.94. A larger output size does not restore details missing from the source photo or camera stream.

## Run locally

This project has no runtime dependencies, no build step, and no API keys.

Prerequisites: Git and Python 3. Node.js 20+ is needed only for running JavaScript tests. Because the repository is private, sign in to your authorized GitHub account when Git asks.

### Windows (PowerShell) — Downloads folder

First-time installation:

```powershell
cd "$HOME\Downloads"
git clone https://github.com/naman-cell-eng/halation-camera.git
cd halation-camera
python launch.py
```

Already cloned? Update and launch:

```powershell
cd "$HOME\Downloads\halation-camera"
git pull origin main
python launch.py
```

You can also double-click **launch.bat** inside Downloads/halation-camera. It uses Python 3 and opens the browser for you. If `python` is not recognized, try `py -3 launch.py`.

### macOS / Linux

```bash
cd ~/Downloads
git clone https://github.com/naman-cell-eng/halation-camera.git
cd halation-camera
python3 launch.py
```

### Manual launch (all platforms)

From the repository root:

```bash
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Use `python3` or `py -3` if that is how Python is installed.

Visit [http://127.0.0.1:8000](http://127.0.0.1:8000). Keep the terminal open and press Ctrl+C to stop. The bundled launcher resolves the correct `dist/` directory regardless of your working directory and binds only to your local computer.

If port 8000 is already occupied, stop the earlier server or run `python launch.py --port 8001`, then open [http://127.0.0.1:8001](http://127.0.0.1:8001). Add `--no-open` to skip automatic browser opening.

**404 or file not found?** Check that you are in `Downloads/halation-camera` (with a hyphen), not a similarly named folder. Run `Get-ChildItem dist` in PowerShell to confirm `index.html` exists.

For iPhone and Android, open the [HTTPS hosted app](https://halation-pocket-darkroom.nicedaffodil16.chatgpt.site) from your regular browser. A phone's localhost is the phone itself, and a plain HTTP LAN address generally cannot use live camera APIs.

## Testing

```bash
node --check dist/film.js
node --check dist/app.js
node --test tests/*.test.cjs
python -m unittest discover -s tests -p "test_*.py"
```

The automated tests cover crop geometry, color rendering, original comparison, texture, camera state, import, export and failure recovery using simulated browser interfaces. Follow the [manual device checklist](docs/DEVELOPMENT.md#manual-device-checklist) before a wider release.

## Project structure

| Path | Purpose |
| --- | --- |
| `dist/index.html` | Accessible camera studio and help dialog |
| `dist/style.css` | Responsive layout and styling |
| `dist/film.js` | Shared film profiles, crop geometry and pixel processing |
| `dist/app.js` | Camera, file import, viewfinder, capture and share workflow |
| `dist/manifest.webmanifest` | Home-screen metadata and icons |
| `dist/sample.jpg` | Licensed demo photo for evaluating film looks |
| `launch.py`, `launch.bat` | Safe local server and Windows one-click launcher |
| `tests/` | Dependency-free regression tests |
| `docs/` | Usage, architecture, troubleshooting and test instructions |
| `.openai/hosting.json` | Existing private Site deployment configuration |

## Compatibility and privacy

Halation targets modern Chrome/Edge/Firefox on Android and desktop, and Safari on iPhone and Mac. Camera, sharing, and home-screen behavior vary by browser and device. The hosted app requires internet access and the owner's sign-in. It is a browser application, with no native app-store package or offline availability promised.

The app uses browser camera and file APIs, and processes pixels locally through Canvas. Imported images and the latest capture are held in memory until the page is closed or refreshed. Film settings are stored on the browser origin only and Reset returns them to defaults. Save your photo before leaving. Device permissions and operating-system sharing remain under your control.

Read the [developer guide](docs/DEVELOPMENT.md) for design details, deployment and supported limitations.

## Credits

Halation's code, interface and film profiles are original. The sample photograph, `china.jpg`, is by [Daniel Buechele](https://www.flickr.com/photos/danielbuechele/6061409035/) and was distributed with scikit-learn under [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). The preview and film cards display cropped, color-graded versions.
