# Halation Camera
A browser-based film camera for Android, iPhone and laptops. Open the app, allow camera access, use the native camera option, or import a photo, then choose a stock, body profile, lens crop and exposure. Capture a frame and save the JPEG, or use the system share sheet when available. Select the saved photo in Instagram.

## Run locally
Run `python3 -m http.server 8000 --directory dist` and visit http://localhost:8000 on the same computer. For mobile camera access, host the contents of dist on HTTPS. No dependencies or build step. Camera access depends on browser permission, device availability and embedding policies.

## Image processing
Preview and export use identical centered crop and color transforms. Body profiles change contrast and shadow lift. Lens choices are digital crops. Square posts export at 1080 × 1080, portraits at 1080 × 1350 and Stories at 1080 × 1920. Images stay in browser memory until you save or share them. The latest capture replaces the preceding unsaved capture.

## Sample photograph
china.jpg by Daniel Buechele, distributed via scikit-learn under CC BY 2.0. Source and license linked in the app footer. Displayed with cropping and color grading.

If the live camera is blocked inside an embedded view, open the HTTPS app directly in Chrome or Safari and grant camera permission. The native camera and photo picker are also available.
