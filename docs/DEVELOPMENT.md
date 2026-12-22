# Halation Camera — developer guide

## Architecture

Halation is a static web application. Its only runtime dependencies are modern browser APIs.

```mermaid
flowchart TD
    A[Live camera] --> D[Image source]
    B[Device camera picker] --> D
    C[Imported photo] --> D
    E[Film and framing controls] --> F[Shared pixel pipeline]
    D --> F
    F --> G[Canvas viewfinder]
    F --> H[Full-size JPEG]
    H --> I[Download or system share]
```

- `dist/film.js` defines the original film stocks, camera tonal profiles, frame presets, and default settings. `crop()` calculates a centered source rectangle. `grade()` mutates RGBA data using tone, channel gains, saturation, exposure, grain and vignette. The original comparison skips color grading.
- `dist/app.js` manages DOM state, permissions and media stream lifetimes, loads image files using temporary object URLs, renders film thumbnails, updates the live preview, and uses the same image pipeline for full-size JPEG exports.
- `dist/index.html` and `dist/style.css` provide the responsive viewfinder and usable, keyboard-accessible form controls.
- The web app manifest and bundled PNG icons supply home-screen metadata. No service worker, backend, authentication SDK or server-side image-processing service is part of Halation. The deployed host handles the private Site sign-in.

## Development setup

Clone the private repo and run the local server from its root:

```bash
python3 launch.py
```

Open [http://localhost:8000](http://localhost:8000). Use `python launch.py` on Windows or double-click `launch.bat`. The launcher uses Python’s standard library, resolves assets relative to its own location, binds to loopback, and opens the browser. Source changes are served directly; refresh after pulling updates. The runtime works without npm or a bundler.

Use a valid HTTPS origin when testing media capture from a different device. Localhost is suitable for testing on the same device. Do not change the host's access policy simply to test camera behavior.

## Image rendering

The preview uses a canvas whose longest side is 640 pixels for still images and 480 pixels for live camera frames. A lower-resolution preview keeps interaction responsive. On capable devices, live rendering is limited to roughly 15 frames per second and skips unchanged video frames. The capture creates a separate canvas with the exact selected export resolution.

Center cropping and digital zoom happen before grading. The pixel pipeline calculates luminance for saturation and monochrome, applies per-channel lookup tables for exposure, gain, contrast and lift, and adds a deterministic noise pattern and radial vignette. Transparency is composited over a dark background for JPEG export. Grain is pixel-resolution dependent, so preview and output share the same parameterization but are sampled at different sizes.

Changes to the engine apply to previews and export together. Film shelf thumbnails use the same engine at thumbnail resolution. Profiles are creative color presets, with no physical lens or camera hardware emulation.

## Media and state

- Live streams request video only. No microphone permission is needed.
- A monotonically increasing operation number invalidates stale camera and image-load requests. Any late camera stream is stopped if the operation no longer matches.
- Only the active live stream and current imported image are used. Camera switches release the previous stream first. The app stops live tracks on pagehide, and returns to the latest still image when appropriate.
- Current images and captures are ephemeral. Discard revokes the capture object URL; Use sample photo revokes the imported image URL. No image data is persisted.
- The engine validates stored editing preferences against known film/body/frame IDs and numeric ranges. Storage failures are nonfatal. Reset writes default settings.
- Temporary object URLs are released when the associated image or capture is replaced. The browser frees page-local objects on unload.
- The share action is shown only if the Web Share API reports support for sharing the JPEG file. An Open JPEG link and a download link are both provided regardless of share support.
- File inputs remain visible and native; drag-and-drop and paste feed the same local image loader. Supported permissions-policy introspection detects camera restrictions before requesting access.
- Image source and film settings are deliberately separate so a permission error or unsupported image can leave the previous still usable.

## Automated checks

From the repo root with Node.js 20+:

```bash
node --check dist/film.js
node --check dist/app.js
node --test tests/*.test.cjs
python -m unittest discover -s tests -p "test_*.py"
```

The film engine tests actual pixel transformations and crop math. The workflow tests use a simulated DOM, camera, file opener and canvas encoder to exercise event handlers, state transitions and export dimensions. They do not simulate a real operating system photo picker or actual optical hardware. Python tests verify launcher path resolution, loopback binding configuration, port-error handling and argument validation.

## Manual device checklist

Run these checks on your intended release devices before broader distribution. Record browser version, operating system, result and any observed problem. Device/browser coverage is separate from the automated suite.

| Check | Expected result |
| --- | --- |
| Load on desktop and narrow mobile screen | Sample appears, no horizontally overflowing page, controls remain reachable |
| Start camera and allow permissions | Live feed begins with chosen film; stop releases the camera |
| Deny permission or use a camera-blocking embed | Explicit status with alternatives, and the app remains usable |
| Cancel while camera permission is pending | Late camera tracks are stopped and a second request can be made |
| Switch camera while live (two-camera device) | Opposite facing camera requested; quality depends on browser hardware support |
| Import a JPEG, PNG, then an invalid file | Valid images appear, invalid image produces a recoverable error |
| Take a still via Device camera (mobile) | Native picker opens when supported; selected photo appears |
| Change film, camera profile, crop, EV, grain and vignette | The live preview updates without camera restart |
| Toggle original, grid and reset | Comparison, guides and default settings behave as expected |
| Capture each export preset | Latest preview appears, image dimensions match the selected preset |
| Save JPEG, Open JPEG, then share where available | JPEG opens successfully and can be imported into Instagram |
| Change film and frame, refresh, then reset | Preferences return after refresh; reset restores defaults; photos are not restored |
| Capture using either shutter, then discard | Both shutters export the same frame; discard clears only the in-page capture |
| Launch from cloned Windows directory | Browser opens and serves the studio without a manual dist path |
| Navigate away while camera is live | Browser camera indicator turns off |

## Deployment and version control

The app is available on a private, HTTPS hosted Site. `.openai/hosting.json` records its existing project identifier and static directory (`dist`). Do not commit tokens or secrets. Commit source, documentation and tests to the repository.

To deploy on another static host, publish the contents of `dist/` at the desired HTTPS origin. Choose an appropriate access policy and avoid exposing any account credentials. A plain HTTP test server cannot provide secure-context features to remote phones.

After changing functionality, rerun the automated checks, ensure that only intended changes are committed, publish the same version, and confirm the deployment status. Keep a short entry in [CHANGELOG.md](../CHANGELOG.md) describing user-visible changes.

## Future extension points

Add a film by defining a profile in `film.js`. The shelf builds automatically and uses the shared pipeline. Add additional supported framing presets in both the frame table and frame selector, then update tests and documentation. For native iOS/Android camera controls, a separate native implementation would be required.
