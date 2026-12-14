# Voice evaluation: opening narration regression

## December 14, 2026 · v0.2.13

The same first ten seconds of the reported narration passed the new speech screen in all three overlapping windows. The voice model scores were 0.1008, 0.0430 and 0.1337. The reported miss remains. The speech screen improves handling of non-speech input and does not retrain or recalibrate the synthetic-voice model. The overlapping windows reuse two seconds of audio in this test only. The popup uses consecutive windows.

## Earlier baseline

November 30, 2026. Video: https://www.youtube.com/watch?v=U7946HEEC4U
Title observed: Watch People Realize Their $49 Flight Was a HUGE Scam.

Test label: the user identifies the opening male narration as AI-generated. Generator/provenance was not independently established. No YouTube disclosure was used as voice ground truth.

An isolated Brave profile captured the video's audio locally from playback position 0 to 10.136 seconds at 1x, with an ad check before capture. Recorded duration was 10.2 seconds. Audio was decoded and resampled to mono 16 kHz. Three overlapping four-second windows from the first ten seconds (0–4, 3–7, 6–10) were evaluated using the packaged model/worker. This differs from the normal UI's three consecutive four-second windows so the requested test remains within ten seconds. No audio was uploaded or retained on disk; only the report was saved.

Model: Tamarillo/voice-deepfake-guard-tiny-en, revision fee436a2d9eeac932364fd7a3d46ac1709db934c. Temperature 1.9134; threshold 0.5274.

| Window | Synthetic-model score |
| --- | --- |
| 0–4 seconds | 0.100746 |
| 3–7 seconds | 0.043130 |
| 6–10 seconds | 0.133373 |

Result: no strong signal in all three windows. Against the user's supplied positive label, this is a miss. Scores are model outputs, not probabilities of real-world correctness. Do not alter the threshold solely to pass this clip. One positive example provides no estimate of false positives or overall recall. Known-provenance human controls and diverse synthetic speech remain necessary before calling the detector reliable.

Reproduction: `node scripts/evaluate-voice.mjs` (currently configured for the installed Windows Brave executable). It launches a separate profile, accesses this public video, captures transient audio and runs packaged inference. Current page/account/media changes can affect reproducibility. It does not exercise the browser-action tabCapture grant itself.
