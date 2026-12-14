# Now Original

Now Original hides videos that YouTube labels as AI-generated. It also offers two optional on-device checks for AI-generated thumbnails and synthetic voices. Free and open source for Chromium-based browsers, including Chrome, Brave and Edge.

[![Now Original showing Use video frame for Home and the optional AI thumbnail filter](store/screenshots/02-thumbnails.png)](store/screenshots)

## Filter AI thumbnails (beta)

Some videos on YouTube Home have no AI label. To check their artwork, open **Now Original → Filters → Filter AI thumbnails**. Changes save automatically.

| Setting | What happens on YouTube Home |
| --- | --- |
| **Off** (default) | Skip thumbnail analysis. Your other filters still apply. |
| **Use video frame** | Keep the title and link. Replace the artwork with a still from YouTube. If no frame is available, hide the image. |
| **Hide thumbnail** | Show a neutral placeholder without requesting a replacement frame. The video stays clickable. |
| **Cover video** | Replace a suspected match with a notice. Choose **Show this video** to reveal the card. |
| **Hide video** | Remove suspected matches from Home without a placeholder. Switch to **Off** to restore cards hidden only by this filter. |

Choose **Use video frame** to keep videos in your feed. The frame can still contain artwork, especially on music videos with a static background. Choose **Hide thumbnail** if you want to avoid the image altogether. The model can flag human-made art or miss generated images. A thumbnail prediction says nothing about how the video, music or narration was made. It never pauses playback.

YouTube disclosures use the separate **YouTube Home** setting first. Select **Use video frame** or **Hide thumbnail** there too if you want labeled videos to remain visible. Blocked channels still stay hidden in either image-only mode. Your playback setting applies when you open a video.

The extension fetches artwork from YouTube without account cookies and runs [Detectra v3](https://huggingface.co/TensorFold/detectra-v1) on your device. YouTube sees the requested video ID and your IP address. No images or results go to the developer. On Mix cards, the filter checks the starting video's thumbnail. If **Check video pages** is on, Now Original looks for a YouTube disclosure first and skips image analysis when it finds one.

## Try v0.2.15 in Chromium-based browsers

1. Open your browser's extensions page (`chrome://extensions` in Chrome, `brave://extensions` in Brave, or `edge://extensions` in Edge), enable Developer mode, choose **Load unpacked**, and select this repository's `extension` folder. If already loaded from that same folder, click Reload. Reload does not switch to a newer ZIP extraction; use one stable folder for updates.
2. Reload YouTube. Temporarily disable competing AI filters during comparisons so they do not remove the evidence first.
3. Open Now Original from the extensions menu. Home hides videos with visible or previously detected AI labels. To catch labels that appear only on the watch page, turn on **Check video pages**. Filter changes save immediately. The Channels tab has its own **Save channel rules** button.
4. Play clear English narration at **1× speed**, after ads. Select **Voice check** and click **Check voice**.
5. Keep the same video playing for about twelve seconds plus processing time. Close/reopen the popup to see progress or results. Use **Cancel check** to stop or open Settings to clear local history.

The prepared build includes three models and the runtime, about 109 MB unpacked. Source checkouts need `npm ci` then `npm run vendor`. No model downloads occur during use.

## Behavior and limits

Home hides AI-labeled videos by default. You can show a cover or notice, replace the thumbnail with a video frame, or hide only the image. Opened videos pause behind a centered warning by default. **Watch anyway** lets you play that video without unhiding it when you return to Home. Channel allow rules take precedence over block rules.

**Check video pages** is off by default. When enabled, Now Original checks public watch pages directly with YouTube without account cookies. It looks for the current video's AI badge or disclosure section. Checks run one at a time and follow the cards near your screen as you scroll. A temporary network or server failure gets one retry. Cards can remain visible while checks run or if YouTube withholds the label. A missing disclosure is cached for five minutes and a confirmed one for 24 hours.

Voice analysis captures twelve seconds of the selected tab's audio only when requested, including other sounds in that tab. No microphone or audio uploads. Silero VAD screens each four-second window for at least two seconds of speech. The local English classifier needs two qualifying windows for a verdict. Audio buffers are released after the check. Voice predictions show a separate experimental warning and never automatically block videos or blacklist creators.

No disclosure does not establish human authorship. YouTube markup/account experiments can hide evidence. Titles/comments mentioning AI are not disclosure evidence. Shorts support is experimental. The voice model can misclassify human and synthetic speech; music, processing, accents, languages and compression affect it. The on-device speech detector can also mistake music for speech. This checks played audio, not unseen feed videos. No competitive accuracy claim has been established.

The reported U7946HEEC4U label remains unresolved; it was not reproduced in inspected pages. The user-confirmed delayed AICS handling of -BG4oFL-rOw is recorded separately, not independently timed. Neither example is hardcoded.

Isolated Brave testing ran the bundled model and recording/decode/resampling/cancellation pipeline with generated audio, with no external requests. Actual tabCapture authorization needs manual testing. The reported narration example remains a miss. Generated signals do not measure accuracy.

## Development

Run `npm ci`, `npm run vendor`, `npm test`, `npm run check`. For browser integration tests: `npx playwright install chromium`, then `npm run test:browser`. Alternatively set SLOPLATCH_BROWSER to an installed Chromium-compatible executable; tests use an isolated profile. Internal legacy identifiers remain stable. Only extension/ is distributed; .research/ and development dependencies are excluded.

Run `npm run store:brand` to export the [Crimson Orbit artwork](store/brand). Run `npm run store:screenshots` with the same browser setup to capture five 1280×800 PNGs of the popup and playback warning in `dist/store-screenshots/`.

## Free and supported by optional tips

All features remain free. No account, telemetry or donation-dependent accuracy. Optional tips: [Support Now Original](https://ko-fi.com/0xcs).

The Release workflow builds main and supports automatic Chrome Web Store submission using short-lived GitHub identity; see [publishing setup](docs/store-publishing.md). Store updates still require Google review. See [research](docs/research.md), [voice details](docs/voice-detection.md), [validation](docs/validation.md), and [privacy](PRIVACY.md). The new name has not undergone trademark clearance.


## v0.2.1 Shorts fix

Supports both Shorts renderer variants and the extracted AI-disclosure overlay. Blocking notices cover the player instead of being buried under its layers. The reported Short -BG4oFL-rOw was verified live in isolated Brave: disclosure detected, video paused, visible cover and Watch anyway passed. Regression tests also exclude prefetched sibling disclosures. Voice accuracy remains unvalidated.

## v0.2.3 local voice cache

Voice results now persist locally for seven days, capped at 200 entries. Check reuses the same video's current-model result if its captured start is within two seconds of the current playback position; it displays the saved segment and check date. Recheck current segment bypasses the cache. Clear local voice history deletes all cached voice results and the session result. Model/policy changes invalidate results. Seek/rate changes during recording cancel the check, as do detected interruptions. No audio or results are uploaded.

26 automated tests pass, including cache separation, expiry, bounded retention, forced recheck bypass and deletion. The first real narration test missed the user's synthetic-voice example: see [evaluation](docs/voice-evaluation.md). Voice analysis remains experimental and is not ready for accuracy claims or automatic blocking.
