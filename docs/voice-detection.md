# Free AI voiceover detection: investigation and implementation decision

November 30, 2026. Product direction: all features free, open source, optional donation link. No subscription, paid detection tier, or donation-dependent accuracy.

## What AI Content Shield's client actually does

Static inspection of the same Firefox 1.2.1 artifact documented in [research](research.md):

1. On the eligible watch/Shorts path, `startAIVoiceDetection` skips alternating video-counter values and waits for at least 30 seconds of playback.
2. `youtube_captureVideoAudio` uses the video element's audio stream, not the microphone, and records approximately seven seconds. Its Firefox capture branch differs from Chromium.
3. A conversion path prepares recorded audio for the detector; the utility accepts WAV/MP3-family types, caps files at 2 MB and duration at 10 seconds.
4. A background proxy or direct request sends multipart audio to `https://ai-audio-detector.aicontentshield.workers.dev/detect`.
5. The client consumes prediction/confidence fields. The YouTube path displays its intervention for an AI prediction with confidence >=0.8.
6. Client constants specify 40 checks per 24-hour window and one per 30 seconds. Server enforcement and paid-plan behavior were not tested.

Evidence: bundled `content.js` around lines 11635–11655 (endpoint/limits), 16687–16885 (capture), 12075–12095 (response), and 17716–17835 (schedule/threshold). No audio was uploaded to their service during this investigation. No model vendor or weights were identified in these inspected paths. A Cloudflare endpoint alone does not identify its upstream provider. An 80% model output is not evidence of 80% real-world correctness.

## Recommended architecture

Keep definitive YouTube disclosure matching as one layer. Add a separate, opt-in **possible synthetic voice** layer using on-device inference. Start with a user-triggered check of the playing video; automatic scanning comes only after capture, model performance, and resource usage are validated.

Capture only the selected video's audio; preprocess to the chosen model's required sample rate and normalization; analyze several speech-containing windows; discard audio buffers after inference. Silence, unavailable capture, music-heavy sections, unsupported input, and disagreement should produce an inconclusive result. Do not claim that a voice score measures the quality of a video or proves the whole video was AI-generated.

Default to a warning for model predictions, with a user option for stricter filtering after calibration. A single doubtful window should not blacklist a channel. Do not present uncalibrated logits as percentages. Any cached model result must include model version and expiry, separately from observed YouTube labels.

Local analysis avoids a recurring per-inference server bill and sending viewing audio to a third party. It still costs CPU/RAM/battery, development time, and potentially model-download bandwidth. Capturing playback also means this layer cannot inspect every unseen feed video before the user plays it.

## Candidate assessment

| Candidate | What is established | Decision |
|---|---|---|
| [Original AASIST](https://github.com/clovaai/aasist) / [benchmark wrapper](https://huggingface.co/SpeechAntiSpoofingBenchmarks/AASIST) | MIT; small model. Wrapper reports 0.83% EER on ASVspoof2019 LA but 43.01% on InTheWild. EER is a benchmark metric, not production error probability. | Useful baseline; not a defensible default blocker based on these results. |
| [On-device browser detector paper](https://arxiv.org/abs/2606.30780) and [implementation](https://github.com/OctavianPascu97/Audio-Deepfakes-Browser-Plugin) | Research demonstrates truncated SSL backbone and browser ONNX inference. Repository contains model files and an ONNX worker. | Strong architecture reference. No top-level license was visible in the inspected listing; verify explicit code AND weight permissions before redistributing. |
| [Ishiki Deepfake 0.5](https://huggingface.co/ishiki-labs/ishiki-deepfake-0.5) | Model card lists MIT, a compact 86.8M-parameter/354 MB checkpoint, and a larger variant. Benchmark numbers are publisher-reported. | Candidate for independent evaluation; too large to call lightweight without browser profiling. Check export/operator compatibility. |

[ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/) provides a browser inference route. Package runtime code locally rather than fetching executable JavaScript from a CDN. Pin model revisions and hashes, retain licenses/notices, and verify preprocessing and score direction against reference inference.

## Next implementation gate

Build an evaluation corpus with independently established human and synthetic provenance, including modern generators, accents, languages, podcast processing, YouTube-style compression, background music, and real/synthetic mixtures. The supplied YouTube examples are label-regression cases, not automatically voice ground truth.

Separate calibration from held-out evaluation by speaker and generator. Measure false-positive rate on human speech, synthetic recall, inconclusive rate, per-window latency, peak memory, and download size. Prevent variants of the same clip from leaking across splits. Production calibration is still pending.

## v0.2 implementation

The test build bundles [Tamarillo/voice-deepfake-guard-tiny-en](https://huggingface.co/Tamarillo/voice-deepfake-guard-tiny-en), declared Apache-2.0, revision `fee436a2d9eeac932364fd7a3d46ac1709db934c`. The unchanged quantized ONNX file is 50,625,096 bytes, verified by SHA256 at build and load. ONNX Runtime Web 1.23.2 uses single-thread WASM in a module worker. No runtime downloads or audio uploads.

A user click requests tab audio through an offscreen document. It records about twelve seconds, decodes Opus, downmixes/resamples to 16 kHz, and evaluates three four-second windows. Each is mean/variance normalized with epsilon 1e-7. Low-energy windows are skipped; this is not speech or music detection. Class 0 is synthetic. Temperature 1.9134 and threshold 0.5274 come from the publisher, not our own validation. At least two audible windows must all exceed that threshold for a possible-synthetic warning; disagreement is inconclusive. Low scores do not verify a human voice. No auto-blocking uses these predictions.

Isolated Brave tests passed inference, recording, decoding, resampling and cancellation with generated audio, with no external requests. Real tabCapture authorization and narration accuracy remain unvalidated. The user must select English speech at normal speed; the implementation cannot reliably recognize music-heavy or unsupported-language audio itself.

## New user-reported label regression

Short `-BG4oFL-rOw`: user confirms YouTube's AI label was already visible while AICS initially failed to flag it, then AICS began flagging it. This supports delayed handling by AICS in that observed session, but does not isolate its mechanism. Record as user-confirmed; not independently reproduced or timed. Keep this case separate from `U7946HEEC4U`, whose label could not be reproduced during inspection.
