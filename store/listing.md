# Chrome Web Store listing draft

Name: Now Original — AI Video Blocker for YouTube
Summary: Block AI-labeled YouTube videos and Shorts. Free, private, with optional on-device voice analysis.
Category: Tools
Language: English
Price: Free

## Description

Block AI-labeled YouTube videos and Shorts with Now Original, a free, private AI video blocker.

Now Original reads YouTube's own AI disclosures and lets you cover labeled videos, show a notice, or continue watching. Watch and Shorts pages show an explanation with Watch anyway and YouTube home controls. Allow favorite channels or block channels you choose.

Optional public-page checks look beyond thumbnail labels. An experimental, user-triggered local voice check analyzes approximately twelve seconds of tab audio on your device. Results can be cached locally for seven days or rechecked. No microphone access, audio uploads, account, telemetry or subscription. All features are free, with an optional Ko-fi support link.

Limitations: YouTube layouts and disclosures vary. Absence of a label is not proof of human authorship. Voice predictions can be wrong: the current model missed a user-provided synthetic narration example. Voice results never automatically block videos or blacklist channels. English voice analysis is experimental.

Independent project; not affiliated with YouTube or Google.

## Single purpose

Help users control AI-disclosed YouTube videos, with an optional local voice-analysis signal.

## Permission explanations

- storage: keep settings, channel rules and bounded local disclosure/voice caches.
- activeTab: identify the YouTube tab explicitly selected for voice analysis.
- tabCapture: capture approximately twelve seconds of that tab's audio after a user click; never microphone audio.
- offscreen: record and analyze audio locally while the popup is closed, and preserve audible playback.
- youtube.com host access: inspect disclosure UI, show reversible blocking controls and optionally fetch public watch-page metadata without account cookies.
- WebAssembly: bundled ONNX Runtime executes the bundled model locally. No remote executable code or runtime model download.

Privacy-policy URL: https://raw.githubusercontent.com/0xcs/now-original/main/PRIVACY.md
Support URL: https://github.com/0xcs/now-original/issues

## Reviewer instructions

No account required. Open a publicly available AI-labeled YouTube video or Short; labels are matched from actual YouTube UI, never from a hardcoded video list. Cover mode shows a notice and pauses playback. Watch anyway resumes; YouTube home leaves the video. Test badge-only mode and allow rules separately.

For voice analysis: reveal the video if blocked, play clear English speech at 1x after ads, click the extension, then Check this video's voice. Capture is transient. Recheck current segment bypasses local results. Clear local voice history deletes the cache. This experimental model is not a reliable authorship determination.

Complete store data-use declarations according to local website-content/audio processing and the published privacy policy; do not claim no data processing simply because no developer server exists.
