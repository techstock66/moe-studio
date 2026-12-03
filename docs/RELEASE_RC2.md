# MOE Studio 0.46 RC2 acceptance

RC2 builds on tag `v0.46.0-rc.1` at commit `0d7cdb3`. It uses the existing editor and the same-origin FFmpeg service. RC2 reads RC1 projects and backups. Its on-device records use separate keys so an RC1 rollback can still open the pre-upgrade library. Export a portable backup to carry later RC2 edits elsewhere.

| Requirement | RC2 acceptance |
|---|---|
| Official voice assets | The administrator can mount approved recordings and Kokoro Safetensors voice embeddings. Voice Studio lists the actual contents of the mounted catalog. Approved recordings can be auditioned and inserted as recorded assets. Model inference and the official catalog contents await the owner-supplied assets. Catalog listing, delivery and path restrictions were tested with a labeled QA WAV. |
| Automatic Metricool refresh | Read-only API for linked Facebook, TikTok and Instagram publications. It refreshes on opening the active edition or Performance panel, on returning to a visible app and every 15 minutes while the app is open. Reports are matched by URL, with one live record per publication per day. Unavailable fields remain absent. Existing real connector report import is supported. A deployable account API token is required for the live path. The ChatGPT connector access remains scoped to ChatGPT. |
| Stacked visual and text layers | Add, position, resize, reorder and remove scene-scoped image and text overlays using the existing inspector and timeline. Image overlays composite above the primary scene. Added text and narration captions draw above images. The server-rendered export includes both. Image overlays remain static and scene-scoped. The primary scene still supports video, in-point trimming, motion and fades. |
| Full-project undo and redo | Bounded to 25 in-session project states. Captures edits across scenes, assets, audio, captions, edition state, title, analytics and compliance. Project switching retains each project's independent history in the open tab. Close/reopen recovers saved state and the previous on-device revision. |
| Caption positioning | Preview and export use the same 1080 × 1920 canvas geometry and glyph raster, including left/center/right alignment, width, size, color and wrapping. Caption changes are quantized to the first matching output frame at 30 fps. The browser-recording fallback remains available for projects without stacked layers. |
| Narration synchronization | Caption timing includes the narration clip start and word-timing offset. Output mixing resets media timestamps, applies track delay and verifies output duration. Browser transport checks active track state against the playhead. Autosync estimates timing from audio activity. Accurate words require imported or manually corrected timing. |
| Audio distortion prevention | Mixed export uses a headroom limiter before AAC encoding. A decoded three-track overlap fixture verified peak headroom and measured delay. The limiter controls peaks introduced by mixing. Previously distorted source recordings still need source review. |
| Mobile Safari | Browser code includes explicit post-render download and inline playback controls, user-gesture access to generated files and compatible request timeouts. Chromium touch and Linux WebKit checks do not substitute for an installed PWA and Safari on a physical iPhone. |
| Persistent recovery | Device saves are transactional, retain the preceding revision and detect saves from another tab. **Recover previous device save as a copy** preserves the current project. Backup import/export includes layers and media. Browser eviction, origin changes and device loss require the portable backup. |
| Verified export | Delivered 1080 × 1920 H.264/AAC at 30 fps with full decode and a report. The full-motion test used the existing MOE `silence.mp4` production and audio extracted from it. Voice Studio generated the separate WAV used for insertion. |
| RC1 preservation | Original GitHub tag and verified Git bundle remain available. |

## Deployment and owner-supplied inputs

Run the same local or private HTTPS deployment described in the README. RC2 keeps the editor and API under one origin.

### Approved voice catalog

Set `MOE_VOICE_CATALOG` to the absolute path of a JSON manifest on the private server. Recordings must be WAV, and compatible Kokoro embeddings must be Safetensors files with the `voice` tensor in the Kokoro shape. Keep the files beside or under the manifest, and mount the directory read-only if using Docker. Supply the assets only where you have permission to use the voice and recording.

```json
[
  {
    "id": "moe-authorized",
    "label": "MOE authorized voice",
    "sample": "approved/sample.wav",
    "embedding": "approved/voice.safetensors"
  }
]
```

Both asset fields are optional individually. A recording alone can be auditioned and inserted without model inference. An embedding additionally requires the installed Kokoro runtime and model.

### Live Metricool refresh

Configure `MOE_METRICOOL_TOKEN`, `MOE_METRICOOL_USER_ID` and `MOE_METRICOOL_BRAND_ID` as private server environment variables. In the relevant edition, open **Performance**, enter the publication URL and choose **Link and refresh**. The integration uses Metricool's first-party analytics endpoints for posts from the latest 90 days. Earlier publications, other networks and unavailable fields can use manual or imported measurements. No subscription changes are required by Studio. [Metricool API guide](https://help.metricool.com/basic-guide-for-api-integration-r97af)

### Physical iPhone acceptance

Use a physical iPhone on the private HTTPS preview. In Safari and then from **Add to Home Screen**, verify portrait and landscape layouts, Photos and Files imports, preview audio after tapping play, a delayed narration, share or download to Files, a saved project reopen, and backup recovery. Validate an exported MP4 from Files before accepting the installed workflow.

## Reproduce the checks

```sh
python -m pip install httpx
PYTHONPATH=backend python -m unittest discover -s tests -p 'test_rc2.py' -v
MOE_URL=http://127.0.0.1:8000 node tests/workspace.cjs
```

Set `MOE_FIXTURE_VIDEO` to an authorized H.264/AAC source to exercise imported production media. Set `MOE_METRICOOL_REPORT` to a local authorized connector report to exercise that import. Set `MOE_WEBKIT=1` to run the browser suite with Playwright WebKit when its runtime dependencies are installed. The test runner defaults to Chromium.

## Final test record

- **Chromium and Linux WebKit:** Both ran the end-to-end suite against the same private preview. The suites passed MOE video and audio import, stacked image and text, media-scoped changes in project undo/redo, caption cue import, Retention Lab diagnostics, local Voice Studio generation and MP3 conversion, edition isolation, compliance records, manual and authorized Metricool report persistence, device reload, previous-revision recovery, and portable backup restore. Both checked portrait and landscape touch contexts and automatic migration of an RC1 save without replacing the original record.
- **Real-media fixture:** The browser suites used `silence.mp4` from the connected MOE site repository at commit `975e655`, with a WAV excerpt decoded from its audio track. The suites also generated a new narration through the local Flite engine. The source footage and account analytics are outside the release repository.
- **Export:** The browser suites exported a two-scene 1.20-second MP4. Independent FFprobe confirmed 1080 × 1920, H.264/AAC and 30 fps. FFmpeg decoded the full file and sampled the visible image overlay at its configured position.
- **Backend suite:** Four tests passed. They verified local approved-sample delivery with a labeled QA sample, the unconfigured Metricool response and missing-data handling, the expected authorized Metricool request and cache behavior against a mocked upstream, and a render with a caption change on frame 7, a 200 ms audio onset within 12 ms, and a three-track decoded peak below −0.5 dBFS.
- **Physical iPhone:** No device was available for the installed PWA, native download/share sheet, or hardware playback/audio checks. These remain physical acceptance steps.
- **Runtime authorization:** No official MOE embedding or recording pack and no deployable Metricool token were available. Live account refresh and official synthesis remain unverified. No subscription or provider expenditure was incurred.
