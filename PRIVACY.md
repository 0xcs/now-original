# Now Original v0.2 privacy

The extension reads YouTube video/channel links and disclosure elements, modifies matching cards, and may pause playback. Host access is restricted to https://www.youtube.com/.

Preferences, channel rules, cached video IDs, results, reasons and timestamps remain in chrome.storage.local. IDs can reveal viewing interests. Expired entries are pruned on startup and periodically during writes, retaining approximately 1,500 recent entries. The popup clears the cache. Uninstalling removes extension storage.

Default filtering initiates no network requests. Enabling Check video pages requests public watch-page HTML directly from YouTube without account cookies. YouTube sees your IP address and requested IDs. In-flight checks may finish after disabling this option.

The AI thumbnails filter is optional and off by default. When enabled, it requests public artwork for videos near the visible part of Home from YouTube's image server at https://i.ytimg.com/ without cookies or a referrer. The server sees your IP address and the requested video ID. The browser runs the packaged model on your device. The extension stores no thumbnail images and uploads no images or results. It caches the video ID, prediction, revision and time locally for six hours, or ten minutes for unsuccessful checks. Periodic cleanup keeps about 300 recent predictions. Clear cached checks clears both disclosure and thumbnail results. A check already in progress may finish after you change settings.

If you select Use video frame for Home or for suspected artwork, the extension requests a preview still for each visible match from YouTube's image server without account cookies or a referrer. YouTube sees the requested video ID and your IP address. The extension does not save the image. Hide thumbnail does not request a replacement frame.

You start voice checks in the popup. activeTab and tabCapture authorize selected-tab audio. The offscreen document keeps processing running when the popup closes. No microphone is requested. Capture includes all sounds in that tab. Playback is routed back to your speakers while capturing.

Speech screening and voice classification run on your computer. Approximately twelve seconds of compressed audio and decoded samples exist transiently in memory, never uploaded or written to extension storage. Tracks stop after recording, on cancellation or error; navigation/tab closure cancel ongoing work. The model worker and offscreen document are disposed after processing. This is ordinary memory release, not forensic erasure.

The active/latest check lives in chrome.storage.session. Completed voice results also persist locally in chrome.storage.local: video ID, segment start, model revision, estimated speech duration, scores, verdict and timestamp. No audio is cached. Results expire after seven days, are pruned on cache access, and are capped at 200 entries. Clear voice history removes both the persistent cache and latest session result. These video IDs and timestamps can reveal viewing interests. Recheck bypasses saved results. No audio, transcripts or browsing history are sent to the developer. No telemetry, analytics, remote code, runtime model downloads or extension account. Browser/store updates are separate.

The popup saves the dark or light theme on your device. The popup includes an optional https://ko-fi.com/0xcs link. No Ko-fi resources are loaded until you click it; clicking opens Ko-fi in a new tab, where Ko-fi's own privacy policy applies.
