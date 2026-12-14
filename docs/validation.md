# Release validation

## v0.2.15 Crimson Orbit

The [five store screenshots](../store/screenshots) show Filters, thumbnail options, Voice check, Channels and the playback warning. They demonstrate optional settings and a sample warning on an offline Shorts page. See [the listing](../store/listing.md) for the matching copy and asset order.

The [listing tests](../test/store-listing.test.js) compare the manifest summary with the listing, check the toolbar and store icons, and verify the PNG dimensions and color formats for all five screenshots and the small promo tile. The release changes the look of the popup and warning while retaining the v0.2.14 permissions and detection models.

## v0.2.14 thumbnail controls

A signed-out Brave Home test matched a cover using on-device artwork analysis. The extension displayed YouTube’s generated preview inside the original 366 × 206 link. The duration badge and channel avatar stayed visible. Disabling the option restored the original thumbnail. The generated frame itself contained title art, which is possible when a video uses a static background. Hide thumbnail keeps the link while suppressing both images.

## v0.2.13 popup and on-device checks

The popup uses three keyboard-accessible tabs, dark and light palettes, immediate filter saves and a separate channel-rule save. Theme preference is local to the popup. The voice meter shows time, not a live signal measurement.

Silero VAD estimates speech in 32 ms frames. Each four-second segment must pass the energy screen and contain at least two seconds of estimated speech to reach the voice classifier. At least two segments must qualify before a positive or negative verdict. These are conservative product choices. Speech screening can miss speech or mistake music for speech. Existing voice results from before this change are excluded from cache reuse. See [voice evaluation](voice-evaluation.md) for the opening narration retest.

When a maximum-resolution thumbnail is missing (HTTP 404), the optional thumbnail filter can try the standard-definition image. For images narrower than 960 pixels it requires both overlapping crops to score at least 0.95. No fallback request is made on an access denial.

## v0.2.12 experimental thumbnail filter

On December 14, 2026, an isolated Brave test used five radio links and two comparison videos on simulated Home cards with live, signed-out YouTube responses. Both public-page checks and the thumbnail hide option were enabled.

| Test cases | Public disclosure | Thumbnail result | Home |
| --- | --- | --- | --- |
| Three YouTube Mix starting videos | Present | Skipped | Hidden |
| Two other Mix starting videos | None seen | Suspected | Hidden |
| Two comparison videos | None seen | No match | Visible |

All five requested cards were hidden within about nine seconds on this run. Checking all seven took about 15 seconds. This timing varies with hardware and network speed. In separate signed-out sessions, YouTube Home showed each of the two unlabeled covers as a native card. The filter hid each and restored it when turned off. Unrelated cards had prefilled negative cache entries in the native tests to limit requests. Both covers opened without a disclosure warning.

These examples informed the crop and threshold choices. They are a regression set, not an independent benchmark. We have no verified ground truth for how the two unlabeled thumbnails were made. The model uses a 0.85 score cutoff for a crop and a second overlapping view. It checks the center and sides to account for wide artwork. The two views are correlated. This threshold does not imply 85% accuracy. Missing high-resolution artwork or an inference failure leaves the card visible unless another filter applies.

Automated coverage includes per-channel exceptions, independent cache expiry, restoring cards, color normalization, paired-crop decisions and an offline browser test that runs the packaged model with a generated JPEG. The synthetic test exercises the pipeline only.

## v0.2.11 Home checks

On December 14, 2026, isolated signed-out Brave sessions showed a watch warning for two test videos. Each session then loaded YouTube Home with 34 native cards. One card showed a Mix badge and the other showed only the duration. Neither card displayed a disclosure in its badges.

Removing the individual cached disclosure made each card visible with public checks off. With unrelated video results prefilled to limit requests, enabling **Check beyond the thumbnail** found each disclosure on its public watch page. Both native cards then had zero width and `display: none`. These tests used separate sessions and do not establish how often labels appear on personalized Home feeds.

A separate two-card fixture used the original radio URL and real public watch pages. An injected first-request failure allowed the other card to finish before the failed check retried. Both cards disappeared in about 3.8 seconds in that run. The original intermittent request failure on v0.2.10 had no recorded network error code.

The saved pages for `GovG7hacF8g` and `-vcLAuqQlFs` remained free of matches. The automated suite covers primary versus recommended video badges, scrolling, retry limits, cooldowns, opt-out and returning to Home after **Watch anyway**.

v0.2: 23 regression tests pass. Isolated Brave tests passed packaged WASM inference plus recording, Opus decoding, resampling and cancellation using generated audio, with no external requests. Actual YouTube tabCapture authorization and narration accuracy remain pending.

## Required Brave checks before release

- Load unpacked; confirm there are no service-worker/content-script errors.
- Reproduce the user's `U7946HEEC4U` label state, with competing filters separately enabled/disabled. Record where the label appears and when, without exporting account data.
- Test Home, search, subscriptions, channel pages, sidebar, watch, Shorts shelves, and Shorts viewer.
- Verify late labels, back/forward, autoplay, rapid SPA navigation, and recycled cards.
- Verify pause, Watch anyway, notice-only mode, disabling, and allow/block rules on each surface.
- Verify a human-made title containing “AI” is left visible and related-video labels do not block the current player.
- Test offline, consent, unavailable/restricted videos, 403/429 cooldown, and worker restart.
- Check that optional network requests go only to YouTube for public watch pages, thumbnail images and preview frames, without account cookies or audio uploads.
- Measure long-feed CPU/memory and cache pruning. Current implementation rescans known renderer selectors in throttled batches; optimize against a measured profile.

## Benchmark design

Voice checks still required: start from the actual browser action on a playing video at 1× after ads; confirm playback stays audible and capture ends after twelve seconds. Test closing/reopening the popup, cancellation during each phase, navigation, tab closure, denied capture, browser restart and Forget voice result. Evaluate speech with independently established human/synthetic provenance. Generated audio tests and YouTube disclosures are not voice ground truth.

Use a versioned, manually verified set of public labeled videos and controls, including labels applied after upload and multilingual labels. Record browser/version/locale/account state and competitor versions. Separate user reports from independently observed labels. Compare identical surfaces and timestamps. Publish false positives and misses, not just a total blocked counter. Do not advertise superiority until this has been run.


## v0.2.1 Shorts fix

Supports both Shorts renderer variants and the extracted AI-disclosure overlay. Blocking notices cover the player instead of being buried under its layers. The reported Short -BG4oFL-rOw was verified live in isolated Brave: disclosure detected, video paused, visible cover and Watch anyway passed. Regression tests also exclude prefetched sibling disclosures. Voice accuracy remains unvalidated.
