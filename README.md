# MMM-ArtReference

Show drawing references on a MagicMirror and control them from a phone on the same network.

**Status: early release.** Tested with MagicMirror 2.38.0 on a Raspberry Pi using its existing dependencies. The standalone phone upload and swipe gestures have not yet been tested on a physical phone.

## Features

- Upload several images, with individual success and error reporting. The browser resizes uploads to at most 1920 pixels on their longest side and saves JPEG copies; originals are unchanged.
- Preview the previous and next references, swipe between them, or tap an image in the thumbnail strip.
- Add direct HTTP(S) image links, change brightness and image size, flip, convert the display to grayscale, or posterize it into 2–8 colour levels per channel; add a thirds grid, and select a white or black surround.
- Posterization affects only the displayed reference and can be combined with grayscale; it never changes the saved image.
- Return to the regular mirror. References do not advance automatically. Settings and saved references persist; the mirror starts on its normal dashboard.

No external service, API key, Pinterest account, or npm installation is required for the module. Direct image URLs depend on their hosts remaining accessible. Some hosts prevent embedding or previews.

## Examples

Two drawing studies beside references displayed on the mirror:

![A portrait drawing beside its reference on the mirror](docs/examples/drawing-reference-1.png)

![A second portrait study beside its reference on the mirror](docs/examples/drawing-reference-2.png)

The photographs show reference images that may have separate rights from the module itself.

## Installation

1. On the mirror, clone the module:

   ```sh
   cd ~/MagicMirror/modules
   git clone https://github.com/Hkattelu/MMM-ArtReference.git
   ```

   If you already have a different module using `/art-reference/` routes, remove that conflict before installing.
2. Add this entry to the `modules` array in `config/config.js`:

   ```js
   { module: "MMM-ArtReference", position: "fullscreen_above" },
   ```

3. Restart MagicMirror. On a phone able to reach the mirror, open `http://YOUR_MIRROR_ADDRESS:8080/MMM-ArtReference/` (adjust the port for your setup). The mirror's existing network configuration and IP allowlist must permit that phone to connect.
4. Upload an image, select it from the thumbnails, and tap **Back to mirror** when you are finished.

The module draws a full-screen overlay while the reference is shown; it does not require MMM-pages or alter MMM-Remote-Control. This package has not yet been verified with every module, display mode, reverse proxy, or MagicMirror version.

## Configuration

The module does not require any configuration options. Add it to the `modules` array in `config/config.js`:

```js
{
  module: "MMM-ArtReference",
  position: "fullscreen_above"
},
```

## Update

From the module directory on your mirror, pull the latest version and restart MagicMirror:

```sh
cd ~/MagicMirror/modules/MMM-ArtReference
git pull --ff-only
```

Use your usual method to restart MagicMirror after updating. Your references and settings are stored separately under `~/.local/share/mirror-art/` and are not replaced by the update.

## Privacy and network access

Reference images, image links, and display state are stored under `~/.local/share/mirror-art/`. The library holds up to 100 references, including links. To remove uploaded files, move them out of its `images` directory; removing saved URL entries currently requires editing `state.json` while MagicMirror is stopped. Back up the data directory before editing it. Your uploaded images and saved URLs stay on your mirror and are not included in the module repository.

**The control page has no login.** Anyone who can reach the MagicMirror web server can view the reference list and operate the controls. Use it only on a trusted network, configure MagicMirror's network access appropriately, and do not expose it directly to the internet. The same-origin check on control requests is not authentication. HTTP does not encrypt the images or links on the local network.

## Limits and troubleshooting

- PNG, JPEG, and WebP should work in supported modern phone browsers; HEIC/HEIF depends on browser support. If an image fails to open, try a screenshot or convert it first.
- Upload files must be under 30 MB each. The browser sends a compressed JPEG; the mirror reports individual save failures, including when the library is full.
- A link must point directly to an image, not to a gallery or Pinterest board. Some sites block image loading or require login.
- If controls do not load, check the MagicMirror process, its configured address/port and IP allowlist, then refresh the page. If the phone shows success but the mirror does not change, inspect the MagicMirror logs.
- For development checks, run `npm install`, then `npm test` and `npm run lint` from this directory. The lint tools require Node.js 20.19+, 22.13+, or 24+; ordinary module use does not require installing these tools. These checks do not replace a real installation and phone test.

MIT licensed; see [LICENSE](LICENSE).
