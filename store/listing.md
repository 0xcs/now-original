# Chrome Web Store listing draft

Name: Now Original — AI Video Blocker for YouTube
Summary: Block AI-labeled YouTube videos and Shorts. Free, private, with optional on-device voice analysis.
Category: Tools
Language: English
Price: Free

## Description

Block AI-labeled YouTube videos and Shorts with Now Original, a free, private AI video blocker.

Choose what you see on YouTube Home. Hide AI-labeled videos, cover them with a notice, hide just the thumbnail, or swap it for a frame from the video. Opened videos and Shorts can pause with a Watch anyway option. You can also allow favorite channels or block channels you choose.

Optional thumbnail filtering checks Home artwork on your device for signs of AI generation. Choose how to handle matches separately from YouTube's labels. The image check can make mistakes and says nothing about how the video or music was made. A preview frame may still include artwork. If no preview is available, the thumbnail stays hidden.

Optional page checks, thumbnail checks and video frames request public pages or images from YouTube without account cookies. YouTube sees your IP address and requested video IDs. No images or results are sent to the developer.

Start an experimental voice check to analyze about twelve seconds of tab audio locally. The check looks for speech before scoring the voice. Results can be cached locally for seven days or rechecked. No microphone access, audio uploads, account, telemetry or subscription. All features are free, with an optional Ko-fi support link.

Limitations: YouTube layouts and disclosures vary. Absence of a label is not proof of human authorship. Voice predictions can be wrong: the current model missed a user-provided synthetic narration example. Voice results never automatically block videos or blacklist channels. English voice analysis is experimental.

Independent project; not affiliated with YouTube or Google.

## Screenshots

Use the [four 1280×800 PNGs](screenshots) in filename order. Run `npm run store:screenshots` to regenerate them from the extension into `dist/store-screenshots/`. The examples show optional settings enabled.

## Single purpose

Help users filter AI content on YouTube using YouTube disclosures and optional on-device thumbnail and voice checks.

## Permission explanations

- storage: keep settings, channel rules and bounded local disclosure, thumbnail and voice caches.
- activeTab: identify the YouTube tab explicitly selected for voice analysis.
- tabCapture: capture approximately twelve seconds of that tab's audio after a user click; never microphone audio.
- offscreen: record and analyze audio locally while the popup is closed, and preserve audible playback.
- youtube.com host access: inspect disclosure UI, show reversible blocking controls and optionally fetch public watch-page metadata without account cookies.
- WebAssembly: bundled ONNX Runtime executes the bundled models locally. No remote executable code or runtime model download.

Privacy-policy URL: https://raw.githubusercontent.com/0xcs/now-original/main/PRIVACY.md
Support URL: https://github.com/0xcs/now-original/issues

## Reviewer instructions

No account required. Open a publicly available AI-labeled YouTube video or Short; labels are matched from actual YouTube UI, never from a hardcoded video list. Cover mode shows a notice and pauses playback. Watch anyway resumes; YouTube home leaves the video. Test badge-only mode and allow rules separately.

To check thumbnail controls, open Filters on YouTube Home and select Use video frame or Hide thumbnail under YouTube Home for labeled videos. To also check unlabeled artwork, enable Filter AI thumbnails and choose a separate action. In both image-only modes, keep the video link and title visible. Turn the feature off to restore artwork hidden only by the thumbnail check.

For voice analysis, reveal the video if blocked, play clear English speech at 1x after ads and open Voice check → Check voice. Capture is transient. Recheck current audio bypasses local results. Clear voice history deletes the cache. This experimental model is not a reliable authorship determination.

Complete store data-use declarations according to local website-content/audio processing and the published privacy policy; do not claim no data processing simply because no developer server exists.
