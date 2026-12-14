# Now Original

Free, open-source AI video blocker for YouTube on Chromium-based browsers, including Chrome, Brave and Edge. Blocks videos with YouTube AI disclosures and offers optional, experimental on-device voice analysis.

## Filter AI thumbnails (v0.2.13 preview)

This feature is available in the [v0.2.13 preview](https://github.com/0xcs/now-original/tree/codex/thumbnail-filter#filter-ai-thumbnails-beta). The v0.2.10 build on this branch does not include it. To try it, use the preview branch, run `npm ci` and `npm run vendor`, then load its `extension` folder unpacked.

Some videos on YouTube Home have no AI label. To check their artwork, open **Now Original → Filters → Filter AI thumbnails**. Changes save automatically.

| Setting | What happens on YouTube Home |
| --- | --- |
| **Off** (default) | Skip thumbnail analysis. Your other filters still apply. |
| **Cover video** | Replace a suspected match with a notice. Choose **Show this video** to reveal the card. |
| **Hide video** | Remove suspected matches from Home without a placeholder. Switch to **Off** to restore cards hidden only by this filter. |

Start with **Cover video** to review matches. The model can flag human-made art or miss generated images. A thumbnail prediction says nothing about how the video, music or narration was made. It never pauses playback.

The extension fetches artwork from YouTube without account cookies and runs [Detectra v3](https://huggingface.co/TensorFold/detectra-v1) on your device. YouTube sees the requested video ID and your IP address. No images or results go to the developer. On Mix cards, the filter checks the starting video's thumbnail. If **Check video pages** is on, Now Original looks for a YouTube disclosure first and skips image analysis when it finds one.

## Try v0.2.10 in Chromium-based browsers

1. Open your browser's extensions page (`chrome://extensions` in Chrome, `brave://extensions` in Brave, or `edge://extensions` in Edge), enable Developer mode, choose **Load unpacked**, and select this repository's `extension` folder. If already loaded from that same folder, click Reload. Reload does not switch to a newer ZIP extraction; use one stable folder for updates.
2. Reload YouTube. Temporarily disable competing AI filters during comparisons so they do not remove the evidence first.
3. Open Now Original from the extensions menu. Disclosure filtering is automatic; public-page checks and channel rules are optional.
4. Play clear English narration at **1× speed**, after ads. Scroll to **Local voice check** and click **Check this video's voice**.
5. Keep the same video playing for about twelve seconds plus processing time. Close/reopen the popup to see progress or results. Cancel check stops processing; Clear local voice history removes saved results.

The prepared build includes the model and runtime, about 63 MB unpacked. Source checkouts need `npm ci` then `npm run vendor`. No model downloads occur during use.

## Behavior and limits

Watches added cards, edited text/accessibility labels, recycled video links and YouTube navigation. Hides detected videos completely on the home page by default, without replacement notices. The popup can switch home filtering to a cover or notice. Opened videos retain the centered Watch anyway control and pause by default; other feeds retain covers or notices. Exact channel allow rules take precedence over block rules. Optional anonymous public-page requests run one at a time; missing disclosures expire after five minutes and positives after 24 hours.

Voice analysis captures twelve seconds of the selected tab's audio only when requested, including other sounds in that tab. No microphone or audio uploads. A bundled English model runs locally, then capture and audio buffers are released. Voice predictions show a separate experimental warning and never automatically block videos or blacklist creators.

No disclosure does not establish human authorship. YouTube markup/account experiments can hide evidence. Titles/comments mentioning AI are not disclosure evidence. Shorts support is experimental. The voice model can misclassify human and synthetic speech; music, processing, accents, languages and compression affect it. Energy screening is not speech detection. This checks played audio, not unseen feed videos. No competitive accuracy claim has been established.

The reported U7946HEEC4U label remains unresolved; it was not reproduced in inspected pages. The user-confirmed delayed AICS handling of -BG4oFL-rOw is recorded separately, not independently timed. Neither example is hardcoded.

35 automated tests pass. Isolated Brave testing ran the bundled model and recording/decode/resampling/cancellation pipeline with generated audio, with no external requests. Actual tabCapture authorization and real narration need user testing. Generated signals do not measure accuracy.

## Development

Run `npm ci`, `npm run vendor`, `npm test`, `npm run check`. For browser integration tests: `npx playwright install chromium`, then `npm run test:browser`. Alternatively set SLOPLATCH_BROWSER to an installed Chromium-compatible executable; tests use an isolated profile. Internal legacy identifiers remain stable. Only extension/ is distributed; .research/ and development dependencies are excluded.

## Free and supported by optional tips

All features remain free. No account, telemetry or donation-dependent accuracy. Optional tips: [Support Now Original](https://ko-fi.com/0xcs).

The Release workflow builds main and supports automatic Chrome Web Store submission using short-lived GitHub identity; see [publishing setup](docs/store-publishing.md). Store updates still require Google review. See [research](docs/research.md), [voice details](docs/voice-detection.md), [validation](docs/validation.md), and [privacy](PRIVACY.md). The new name has not undergone trademark clearance.


## v0.2.1 Shorts fix

Supports both Shorts renderer variants and the extracted AI-disclosure overlay. Blocking notices cover the player instead of being buried under its layers. The reported Short -BG4oFL-rOw was verified live in isolated Brave: disclosure detected, video paused, visible cover and Watch anyway passed. Regression tests also exclude prefetched sibling disclosures. Voice accuracy remains unvalidated.

## v0.2.3 local voice cache

Voice results now persist locally for seven days, capped at 200 entries. Check reuses the same video's current-model result if its captured start is within two seconds of the current playback position; it displays the saved segment and check date. Recheck current segment bypasses the cache. Clear local voice history deletes all cached voice results and the session result. Model/policy changes invalidate results. Seek/rate changes during recording cancel the check, as do detected interruptions. No audio or results are uploaded.

26 automated tests pass, including cache separation, expiry, bounded retention, forced recheck bypass and deletion. The first real narration test missed the user's synthetic-voice example: see [evaluation](docs/voice-evaluation.md). Voice analysis remains experimental and is not ready for accuracy claims or automatic blocking.
