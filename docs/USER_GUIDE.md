# Halation Camera — user guide

## Open your studio

Open the [live app](https://halation-pocket-darkroom.nicedaffodil16.chatgpt.site) in a regular browser on your phone or laptop. Sign in to the owning ChatGPT account if prompted. You can try all film looks with the included sample immediately.

### Windows laptop

In the cloned folder, double-click `launch.bat`, or run `python launch.py` in PowerShell. Open the displayed local URL and keep the terminal running. Use the hosted HTTPS app on a phone. See [README setup](../README.md#run-locally) for the full commands.

## Choose an image source

| Control | Use it for |
| --- | --- |
| Start camera | Live video with the current film look. Choose Allow when the browser asks for camera permission. |
| Stop camera / Cancel camera | End the camera stream or cancel the app's pending camera request. |
| Device camera | Ask your phone to open its native camera capture picker. Some browsers may show a camera or photo chooser instead. |
| Import photo | Open an existing JPEG, PNG or other image that your browser can decode. |
| Switch camera | Request the opposite facing camera during live shooting. The actual lens depends on available hardware and browser behavior. |

Use the visible file pickers under the live camera controls. Desktop users can also drop a photo into the viewfinder or paste a copied image. **Use sample photo** restores the demo and releases the previously imported photo without requiring camera or gallery access.

## Build your look

### Film shelf

| Film | Character |
| --- | --- |
| Daylight 100 | Balanced color and slightly crisp contrast |
| Honey 200 | Warm reds and golden highlights |
| Tide 400 | Cooler colors with deeper contrast |
| Silver 800 | Bold black-and-white |
| Rose 160 | Gentle pink tones and lower contrast |
| Moss 400 | Muted, earthy greens |
| Amber 800 | Rich copper tones and contrast |
| Mist 320 | Lifted shadows and soft, desaturated colors |

Film names and visual presets are original. The numbers are creative film names and do not set the physical camera's ISO.

### Camera profile and digital lens crop

Choose **Classic** for the default tonal curve, **Soft matte** for a softer shadow response, or **Vivid contrast** for deeper tones. Wide (1×), Normal (1.45×) and Portrait (2×) crop the current source. Cropping can reduce available detail, especially with low-resolution sources.

Use **Exposure** to change brightness by up to two exposure values in either direction. **Grain** adds a stable monochromatic noise pattern, and **Vignette** subtly darkens the edges. These settings affect the rendered image only. The last film and editing settings are remembered on this browser when local storage is available. Use **Reset** to restore and save the initial film and adjustments.

### Composition

- Select a square, portrait, Story or landscape export frame. The viewfinder uses the same aspect ratio and centered framing as the saved JPEG.
- Tap **Grid** to show thirds guides during composition. They are omitted from the saved image.
- Tap **View original** to inspect the cropped source without the color treatment. **View film** restores the processed preview. Capture always exports the selected film look.

## Capture and share

1. Compose your picture and choose the desired frame.
2. Tap **Capture** under the viewfinder or **Capture frame** in the controls to render the full-sized JPEG. A preview, resolution and file size appear beneath the viewfinder. Source resolution is also shown in the viewfinder, separately from export resolution.
3. Tap **Save JPEG**. The browser may save to Files, Downloads or another location.
4. If downloading fails, tap **Open JPEG** and use your browser’s save-image command. When **Share photo** is available, tap it to open the system share sheet and choose an app. Availability depends on your device.
5. In Instagram, create a post or Story and select the saved photo. You can still apply Instagram's own cropping and compression.

Halation keeps only the latest capture in the page. **Discard** clears it from the studio but does not remove any file already downloaded. Keep any shots you want by saving them before capturing again or closing the page.

## Add to your home screen

On a supported mobile browser, use its menu and look for **Add to Home Screen** or **Install app**. On iPhone Safari, this is usually available through the Share menu. This creates a convenient shortcut or standalone experience, subject to browser support. The hosted app still needs an internet connection and may require account sign-in.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| Start camera says access denied or restricted | Open the app in a standalone browser, open the site's permission settings, allow Camera and try again. Camera access can be restricted inside an embedded view. |
| No camera detected / camera busy | Confirm that your device has a working webcam, close another app using the camera and retry. Use Device camera or Import photo as a fallback. |
| Device camera opens a photo picker | Some browsers ignore the capture hint. Select a photo there, or use Start camera if the browser supports it. |
| Import picker does not open | Open the live app directly in Chrome or Safari instead of an in-app browser. On desktop, drop a photo into the viewfinder or paste a copied image. |
| Import fails | Try a JPEG or PNG saved on your device. RAW files and some HEIC photos may require OS or app conversion first. |
| Share button absent | Save the JPEG using the download button and upload or share it from your device manually. If download fails, use Open JPEG and save the displayed image. |
| Film preview looks different from the saved picture | Preview and export share the same color and crop pipeline. Texture is applied at each resolution, and the device display or Instagram may introduce additional color or compression differences. |
| Local app returns 404 | Use `python launch.py` from the cloned `halation-camera` folder or double-click `launch.bat`. Confirm that `dist/index.html` exists. |
| Local port is in use | Stop the other server or run `python launch.py --port 8001` and open the displayed URL. |
| Page does not open | Confirm the internet connection and sign in with the authorized account. The hosted Site is private. |

## Photo quality

Film profiles change tone, color, grain and framing. Shoot with adequate light and focus correctly before applying the film look. Low-resolution or blurred source images cannot recover missing detail by exporting them at 1080 pixels.

## Photo privacy

Halation processes the images on your device and does not send your camera stream or imported photo to its app server. It uses local browser memory for photos and browser local storage only for editing preferences, and stops the live camera when you stop it or leave the page. Exporting and sharing give control of the resulting file to your device or chosen sharing destination.
