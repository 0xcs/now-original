# Chrome Web Store listing draft

Name: Now Original — AI Video Blocker for YouTube
Summary: Block AI-labeled YouTube videos and Shorts. Hide suspected AI thumbnails or swap them for video frames. Free and private.
Category: Tools
Language: English
Price: Free

## Description

Less AI slop. More of what you actually want to watch.

Now Original uses YouTube’s AI labels to filter your Home feed. Want to keep a video and skip the artwork? You can replace its thumbnail with a frame from the video instead.

Take back your feed

• Hide AI-labeled videos on YouTube Home by default or show a notice in their place.
• Turn on Check video pages to find labels that only appear after you open a video.
• Pause labeled videos and Shorts when you open them. Choose Watch anyway to keep watching.
• Always allow your favorite channels or block ones you don’t want to see.

Filter AI-generated thumbnails

Turn on Filter AI thumbnails to check artwork on YouTube Home, even when a video has no AI label. Choose what happens when the filter spots a possible match. Swap in a video frame, hide just the thumbnail, cover the video with a notice or hide the whole video.

If YouTube has no preview frame, the image stays hidden. A video with static artwork may show the same image in its preview.

Check a voice on your device

Start a voice check to analyze 12 seconds of English narration for signs of a synthetic voice. The check uses audio from the current tab and never accesses your microphone. Voice results never block a video or channel.

Free, private and open source

All features are free. Now Original has no ads, tracking, accounts or subscriptions. Thumbnail and voice checks run on your device. No images, audio or results go to the developer.

Optional page checks, thumbnail checks and preview frames request public pages or images from YouTube without account cookies. YouTube sees your IP address and the requested video IDs.

YouTube labels can be missing. The optional thumbnail and voice checks are experimental and can make mistakes. An AI-generated thumbnail does not tell you how the video or music was made.

Now Original is an independent project with no affiliation to YouTube or Google.

## Store artwork

Use the [128×128 icon](../extension/icons/icon128.png) and the [440×280 small promotional tile](brand/promo-440x280.png). The summary comes from the extension manifest. Only the Description section above goes in the dashboard’s description field.

## Screenshots

Use the [five 1280×800 PNGs](screenshots) in filename order. Run `npm run store:screenshots` to regenerate them from the extension into `dist/store-screenshots/`. The examples show optional settings enabled. The last image shows the extension’s playback warning on an offline Shorts test page.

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
