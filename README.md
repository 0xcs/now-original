# <img src="extension/icons/icon48.png" alt="" width="32" height="32"> Now Original

Hide AI-labeled videos on YouTube Home. Keep a video and swap out its thumbnail, or choose **Watch anyway** when you open a labeled video or Short.

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/gfnodaenjcpfjnkpeehpggcdnocdamih)** · [Privacy](PRIVACY.md) · [Report a problem](https://github.com/0xcs/now-original/issues)

Free and open source for desktop Chromium-based browsers, including Chrome, Brave and Edge. Works on `www.youtube.com`. YouTube Music and the mobile site are outside its scope.

[![Now Original in dark mode showing the YouTube Home and playback controls](store/screenshots/01-filters.png)](store/screenshots/01-filters.png)

[Thumbnail options](store/screenshots/02-thumbnails.png) · [Voice check](store/screenshots/03-voice.png) · [Channel rules](store/screenshots/04-channels.png) · [Playback warning](store/screenshots/05-watch.png)

**New in v0.2.15** — The [Crimson Orbit design](store/brand) brings a folded N icon, light and dark popup themes with a crimson horizon, and a matching playback warning. Filtering defaults and permissions are unchanged. The store may show an earlier version during Google review.

## Choose what you see

Open Now Original from your browser’s extensions menu. Changes in **Filters** save automatically.

- **YouTube Home** hides videos with a visible or previously detected YouTube AI label by default. To keep the video in your feed, choose **Show notice**, **Cover video**, **Use video frame** or **Hide thumbnail**.
- **Videos & other feeds** controls how labeled videos appear elsewhere. By default, opening a labeled video or Short pauses it behind a warning. **Watch anyway** plays it without changing your Home filter. Choose **Show notice** to keep playback going.
- **Check video pages** looks for disclosures missing from feed cards. It’s off by default. When enabled, it checks public watch pages one at a time as you scroll. A card can appear briefly before the check finishes. YouTube can also show different labels on public and signed-in pages.
- **Channels** lets you always allow or block a creator. Enter one @handle, channel ID or channel URL per line, then click **Save channel rules**. Allow rules take priority.

## Keep the video, change the thumbnail

To check artwork even when YouTube hasn’t labeled a video, open **Filters → Filter AI thumbnails**. This optional beta feature runs [Detectra](https://huggingface.co/TensorFold/detectra-v1) on your device. On a Mix, it checks the starting video’s artwork.

| Setting | What happens on YouTube Home |
| --- | --- |
| **Off** (default) | Skip artwork analysis. Other filters still apply. |
| **Use video frame** | Keep the title and link. Show a YouTube preview frame, or hide the image if no frame is available. |
| **Hide thumbnail** | Keep the video clickable and show a placeholder without fetching a frame. |
| **Cover video** | Show a cover you can dismiss with **Show this video**. |
| **Hide video** | Remove the card from Home. Turn the filter off to restore cards hidden only by this check. |

YouTube’s own labels use the separate **YouTube Home** setting first. To keep both kinds of matches visible, choose an image-only option in both settings. A frame from a static music video may look identical to the thumbnail.

The model can flag human-made artwork or miss generated images. A thumbnail prediction can’t tell you how the video or music was made and never pauses playback.

## Check a voice on your device

1. Play clear English narration at **1×** after any ads.
2. Open **Voice check → Check voice**. Keep the same video playing for about 12 seconds, then allow time for processing. You can close and reopen the popup.
3. Choose **Recheck current audio** to bypass a saved result, or **Cancel check** to stop an active recording.

The experimental check uses audio from the selected tab, including background sounds. It screens for speech before estimating whether the voice sounds synthetic. The model [missed a reported synthetic narration](docs/voice-evaluation.md). Results never block videos or channels.

## Privacy

Default filtering makes no extra requests. Optional page checks, artwork checks and preview frames request public pages or images from YouTube without account cookies. YouTube sees your IP address and the requested video IDs.

Voice checks never use your microphone. Audio is discarded after analysis. No audio, images or results are sent to the developer. There’s no account, subscription or telemetry.

Under **Settings**, use **Clear cached checks** for page and thumbnail results or **Clear voice history** for voice results. Up to 200 voice results are kept locally for up to seven days. [Read the privacy policy](PRIVACY.md).

## Run from source

Use Node.js 22, as in CI. From the repository root, install dependencies and prepare the bundled models and runtime before loading the extension.

```sh
npm ci
npm run vendor
```

Open `chrome://extensions`, `brave://extensions` or `edge://extensions`. Enable **Developer mode**, click **Load unpacked** and select the `extension` folder. Disable any other copy of Now Original and refresh YouTube. **Reload** reads the same folder each time. If you extracted an update elsewhere, select the new folder.

### Test and package

```sh
npm test
npm run check
npx playwright install chromium
npm run test:browser
npm run package
```

You can set `SLOPLATCH_BROWSER` to an installed Chromium-compatible executable instead of installing Playwright’s Chromium. The browser tests use an isolated profile. Only the contents of `extension/` go into the versioned ZIP in `dist/`.

See [release validation](docs/validation.md), [voice model notes](docs/voice-detection.md) and [research](docs/research.md). The [publishing guide](docs/store-publishing.md) covers artwork, screenshots and automatic submission from `main`.

All features are free. If you’d like to support development, [buy me a coffee](https://ko-fi.com/0xcs).
