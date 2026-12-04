# MOE Studio V0.50 development acceptance report

Development branch: `release/moe-studio-v050`. The verified remote RC3 branch and peeled tag `v0.46.0-rc.3` both point to `6642849`. Remote main pointed to V0.45 at `e8c6aae`. Main was not used as a development baseline. The verified RC3 Git bundle remains recoverable.

## Verified private source material

Both attached archives passed ZIP CRC validation. The independent V26 and V28 JSON attachments were byte-identical to their matching archive entries. Both masters matched the SHA-256 declared in the corresponding JSON. The four supplied MP4 files passed full FFmpeg decoding. Their 170-frame video streams are H.264 at 30 fps, YUV420p, with 44.1 kHz AAC. The masters are 1080 × 1920 High profile. The reviews are 720 × 1280 Main profile. The masters’ copied AAC packet stream SHA-256 hashes match. The V26 supplied mix measured −16.1 LUFS integrated and −1.9 dBTP using EBU R128. The application does not claim the original gain, EQ, or compressor chain was recovered.

| Input | SHA-256 |
|---|---|
| V26 preset JSON | `add98dbcb28a266785b460da1e28d1b1df8eb5869dd5650cd59ae01fb411f0d7` |
| V26 production kit ZIP | `9bde24067205f39ca77f5ad0ea0975f3c2a228ed439def386a6a156ee18f57a5` |
| V26 master | `9c2d0bf3cc503fe010cfb80a5b5b7bb071d1f110e746d2e97a2948b354177bf8` |
| V26 iPhone review | `277f0f024e39cc45075d9c1a44fcdbeb13e703de27225017bfe4c7f053996ef4` |
| V28 progressive reveal JSON | `bb72dab8b1446efca56ede7865fdf720e8952f81f79c230cb76ec44fa5ad11e7` |
| V28 release kit ZIP | `6974f2d808d5a495a3a63b7785a0ed86ceb556fd89cf4dfc8a2600a02d9fe0a1` |
| V28 master | `3e6eb8e6573f924e35ff443558c9abae5330beffb56dadb08d2c83ae2d85188a` |
| V28 iPhone review | `66712f699baaacdebd99f13aa78f5896276d6c8bbc3af30de2fa21ac731f9f0b` |

The final narration remains part of the private reference. No approved production video, narration, signature, sound bed, cover, or private analytics was added to Git. The approved sources were opened read-only. Extracted copies are mounted privately. The reference videos and example narration are not downloadable through application routes. Authorized operators can explicitly insert the checksum-verified signature or sound bed, or play the privately mounted reference mix.

## Milestone ledger

| Milestone | Implementation and touched areas | Acceptance and next action |
|---|---|---|
| RC3 baseline | `6642849`. Read RC3 editing, compositor, project, API, and test paths. Verified the RC3 bundle and compared GitHub branches and tags. | Original touch and workspace suites passed in Chromium and Linux WebKit. Four backend checks passed. Physical iPhone RC3 result remains open. |
| V0.47 | `f527ee7`. `backend/preset_catalog.py`, `backend/studio.py`, `preview/presets.js`, `preview/studio.js`, `preview/retention.html`, service worker. Private approved catalog, preview before apply, selective modules, selected scene or edition-wide application, one-step undo/redo, custom save/import/export, duplication, rename, and reselecting the approved reference. | Covered in the final preset suite. Supported import format is asset-free Studio preset schema 1; original V26 and V28 spec bytes are mounted separately and verified by hash. Experimental slots use the same schema and stay unseeded. A library screenshot is delivered separately. |
| V0.48 | `40784cc`. Shared compositor, caption controls, DejaVu Sans and license, static routes and cache. Individual gold word selection, inherited styles, pixel-based alternate drawing origin, independently animated captions, manual word onset, and working canvas and safe-guide diagnostics. | Final suite samples the gold pixels and compares the caption canvas before and after changing the camera. V28 uses an eight-frame smoothstep ramp within the supplied seven-to-eight-frame range. The exact original V28 curve and onsets were unavailable. The provided decision origin at 1638 px is independently editable from the 1630 px overlay top. |
| V0.49 | `7141a9f`. Studio audio and AutoSync controls, legacy transport, FFmpeg audio inputs and loudness diagnostics. Independent spoken signature, source trims, caption timing draft preview/commit/discard, and measured output. | Final suite replaces narration with the private approved source and verifies that the sign-off remains on its own track after reload. Timing can be imported or estimated, edited, and marked manually checked after listening. Automatic speech-to-word alignment is still unavailable. Official MOE Girl voice models or recordings were absent from the kits. |
| V0.50 | `7d02df9`. Workflow dialog, subject anchors, scene camera, caption and preset refinements, production-specific ending, private reference audio, separate device recovery keys, export profiles, and frontend tests. | Full test record below. Reference media can be used explicitly. The supplied title cover is flattened, so a new production needs its own title-specific artwork. The app uses one cover ending and aligns it to the sign-off without adding a second logo scene. |

## Operate the private preview

Use **Project → Production workflow** to step through the existing editor. In **Preset library**, select V26, choose modules and a motion beat where appropriate, preview, then apply. Selecting V28 applies only its caption reveal setting. Use **Text → Edit text → Caption styling and emphasis** to set gold words and optional reveal times. At a partial guide or clipping conflict, adjust the overlay top or the separate text drawing origin.

Add narration from the timeline or Voice Studio. Use **Sync** to import or estimate word timings, then play them before committing a draft. Trim and place source audio in its lane’s mixer. The approved sound bed’s suggested initial audition level is an app default. The V26 reference contains no recovered stem gain. Use the production’s own cover in **Asset library → Cover → Apply as the signature ending** after adding the sign-off. The Impulse title and narration do not come with preset application.

Choose Master or iPhone review under **Projects & editions**. FFprobe and full decode validate server output. The inspector displays measured loudness, true peak, and signature coverage. Browser recording remains a device-dependent fallback. After an origin change or device loss, restore a portable backup. V0.50 uses its own current and previous device-save keys and reads RC3/RC2 data on first open.

## Deployment and privacy

Set `MOE_PRESET_DIR` to an approved **private** read-only mount containing the original named preset JSON files and optional extracted WAV and M4A assets. The server verifies the official JSON and supported audio asset SHA-256 values against pinned values. Serve this app and rendering API only behind authenticated private access. The checked-in font is DejaVu Sans under its included license. Approved artwork, source media, embedding files, and account credentials must remain outside the repository.

Metricool report import and publication health remain available. The existing live API route keeps its token server-side. The original backend regression exercises the authenticated request contract against a mock; the browser exercised a genuine supplied connector report. A deployable authorized API token remains necessary for live refresh. No additional expenses were incurred.

## Physical acceptance still open

Run [the physical iPhone checklist](RELEASE_RC3.md#physical-iphone-acceptance-checklist) in Safari and installed PWA, checking the new V0.50 build marker. Also audition a preset on-device, compare DejaVu typography in preview and Files playback, verify caption and sign-off sync by listening, and export each profile to Files. Desktop WebKit is browser coverage. Production readiness remains pending physical acceptance, editorial placement and mix review, the official voice asset if it is to be used, and live Metricool credentials if refresh is required.

## Actual test record

- **Baseline:** Chromium and Linux WebKit each passed the RC3 touch and workspace suites. Backend regression completed 4/4. The recoverable milestone commits were tested together in the integrated build. The original suites were not separately replayed at each intermediate commit.
- **Integrated V0.50:** Chromium and Linux WebKit each passed the touch, workspace, and new preset suites. The preset suite checked invalid imports, editable copies, immutable selection, selective and full application, single-operation undo and redo, persistence, real footage replacement, captured gold pixels, independent camera and typography, the V28 reveal before and after its authored onset, and narration replacement with the approved sign-off still present. Existing tests passed edition isolation, project recovery, backup restore, and migration.
- **Actual V0.50 exports:** Each browser produced and independently probed and fully decoded the master and iPhone review export from the existing MOE video fixture, the supplied V26 narration file, and the checksum-verified spoken signature. The tested renders were 75 frames and 2.50 seconds, at 30 fps with YUV420p and AAC at 44.1 kHz. The master was 1080 × 1920 High and the review was 720 × 1280 Main. Both placed the MP4 metadata before media and reported full signature coverage. Complete playback of the benchmark source is a separate verification from the new fixture exports.
- **Backend:** The final four backend checks passed, including caption frame boundaries, audio delay and limiting, voice catalog handling, and the server-side Metricool request contract. Peak and border measurements are diagnostics. A publishable production still requires listening and visual review on the target device.
- **Physical device and expenses:** Physical iPhone Safari and installed PWA acceptance remain unverified. Additional expenditure was zero.
