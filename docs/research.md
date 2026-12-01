# Competitive research — November 30, 2026

## AI Content Shield

Its [FAQ](https://www.aicontentshield.app/faq) lists free YouTube filtering and a Pro tier adding AI-voice detection, channel block/allow rules, keywords, schedules, and other platform features. Listed pricing is $6/month or $4.95/month billed yearly. Claims of high accuracy are not accompanied by a reproducible benchmark on that page.

We statically inspected the public **Firefox 1.2.1** package supplied by the [Mozilla API](https://addons.mozilla.org/api/v5/addons/addon/ai-content-shield/), rather than assuming the search engine's older version listing was current. We did not run this downloaded package, bypass Pro, or copy its code or lists. Findings apply to this artifact; Chrome build parity and live service behavior are not established.

Artifact: [official XPI](https://addons.mozilla.org/firefox/downloads/file/5328978/ai_content_shield-1.2.1.xpi). SHA-256: `33C2BF6875A327A4BF6355E34360773A7E8EFDB92A4D60961881178594D43736`.

| Static finding | Evidence in bundled content.js | Implication |
|---|---|---|
| Bundled channel lists plus text-based feed rules | `hideYouTubeAIContent`, line 17839 | A previously unseen channel can escape list-based coverage. This is not proof of the user's exact failure. |
| Feed and sidebar observers ignore attributes and character data | `observeYouTubeAIContent`, line 18578; `observeYouTubeSidebar`, line 18593 | A late attribute-only/text-node-only update does not itself trigger these observers. Other triggers may still catch it later. |
| Watch disclosure matching uses specific badge and section classes | `checkForAIDisclosure`, line 17422 | Renderer variations and delayed updates warrant regression fixtures. |
| Voice path skips alternating counter values and waits for playback >=30s | `startAIVoiceDetection`, line 17716; constant at 15840 | This path is not a pre-click check of every recommendation. |
| Audio is sent in multipart requests to a worker endpoint | `makeRequest`, around 11951; endpoint at 11641; wrapper at 12151 | The inspected implementation includes remote audio processing, despite broad local-processing language on the site. No request was made to this service during research. |
| Manifest requests all-site access | `manifest.json` | Consistent with its broad product scope; a YouTube-only tool can request less. |

The endpoint is `https://ai-audio-detector.aicontentshield.workers.dev/detect`. The package also contains a background proxy for audio requests. This documents a code path, not a network audit of a paid installation. The [privacy policy](https://www.aicontentshield.app/privacy-policy) says processing is local and describes no external transmission; that wording needs reconciliation with this implementation before we rely on it.

## Other approaches

| Project | Mechanism documented or inspected | Lesson |
|---|---|---|
| [EnAIgh](https://github.com/cevvalkoala/EnAIgh/blob/main/extension/content.js) | Inspected source: DOM labels/help link, visible-card watch-page fetch, 7-day cache, 3 concurrent requests | Metadata lookup already exists. Improve negative freshness, failure semantics, and lifecycle handling; do not market lookup itself as novel. |
| [YouTube AI Hider](https://github.com/Lulubellelll/YouTube-AI-Hider) | README: optional Data API key, watch-page checks, optional community badges | Useful layered design. API availability and label parity need verification before adopting it. |
| [AI Slop Blocker](https://github.com/mrlancelot/ai-slop-blocker) | README: official disclosure badge and revealable mask | Explanation and user override are already expected features. |
| [ByebAI](https://chromewebstore.google.com/detail/byebai-ai-content-blocker/ajonngfofdfgfaddljbflcbadelgkngn) | Publisher listing: English disclosure filtering and watch/Shorts interventions | Label vocabulary and playback behavior are part of the compatibility matrix. Claims were not independently benchmarked. |

YouTube's [official disclosure guidance](https://support.google.com/youtube/answer/14328491?hl=en) distinguishes required realistic-content disclosures from exempt uses, and describes automatic labels from its tools, C2PA, and internal detection. A disclosure filter cannot claim comprehensive AI detection or classify all unlabeled videos as human-made.

## User's example

[U7946HEEC4U](https://www.youtube.com/watch?v=U7946HEEC4U), “Watch People Realize Their $49 Flight Was a HUGE Scam,” channel Second Thoughts. User reports YouTube displayed an AI label and AI Content Shield missed it.

Observed: public desktop HTML contained current video details but no matching disclosure section/label. A native Brave visit and expanded-description inspection also did not expose a label at inspection time. No competing extension was disabled, so interference remains possible. Other possibilities include label changes or YouTube experiments. None is proven. Do not claim this case fixed or silently hardcode its ID/channel as AI.

## Product direction

Working name **Now Original**. SlopSieve, SlopStop, SlopDrop, and SlopSentry already have visible uses. Exact-name search for Now Original produced no result; this is only a preliminary naming check.

The route to a stronger product is an auditable regression corpus: render variants, locales, new-upload checks, stale negatives, recommendations versus current-video scope, and card reuse. Measure precision, disclosed-video recall, latency, request volume, and CPU cost on the same pages as competitors. Keep channel controls free, expose reasons, avoid account/audio uploads by default. Add any probabilistic voice detection only after a separate evaluation with explicit consent and transparent uncertainty.
