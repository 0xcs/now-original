# Release validation

v0.2: 23 regression tests pass. Isolated Brave tests passed packaged WASM inference plus recording, Opus decoding, resampling and cancellation using generated audio, with no external requests. Actual YouTube tabCapture authorization and narration accuracy remain pending.

## Required Brave checks before release

- Load unpacked; confirm there are no service-worker/content-script errors.
- Reproduce the user's `U7946HEEC4U` label state, with competing filters separately enabled/disabled. Record where the label appears and when, without exporting account data.
- Test Home, search, subscriptions, channel pages, sidebar, watch, Shorts shelves, and Shorts viewer.
- Verify late labels, back/forward, autoplay, rapid SPA navigation, and recycled cards.
- Verify pause, Watch anyway, notice-only mode, disabling, and allow/block rules on each surface.
- Verify a human-made title containing “AI” is left visible and related-video labels do not block the current player.
- Test offline, consent, unavailable/restricted videos, 403/429 cooldown, and worker restart.
- Check optional requests in DevTools: only YouTube watch-page HTML, no cookies/audio/third parties.
- Measure long-feed CPU/memory and cache pruning. Current implementation rescans known renderer selectors in throttled batches; optimize against a measured profile.

## Benchmark design

Voice checks still required: start from the actual browser action on a playing video at 1× after ads; confirm playback stays audible and capture ends after twelve seconds. Test closing/reopening the popup, cancellation during each phase, navigation, tab closure, denied capture, browser restart and Forget voice result. Evaluate speech with independently established human/synthetic provenance. Generated audio tests and YouTube disclosures are not voice ground truth.

Use a versioned, manually verified set of public labeled videos and controls, including labels applied after upload and multilingual labels. Record browser/version/locale/account state and competitor versions. Separate user reports from independently observed labels. Compare identical surfaces and timestamps. Publish false positives and misses, not just a total blocked counter. Do not advertise superiority until this has been run.


## v0.2.1 Shorts fix

Supports both Shorts renderer variants and the extracted AI-disclosure overlay. Blocking notices cover the player instead of being buried under its layers. The reported Short -BG4oFL-rOw was verified live in isolated Brave: disclosure detected, video paused, visible cover and Watch anyway passed. Regression tests also exclude prefetched sibling disclosures. Voice accuracy remains unvalidated.
