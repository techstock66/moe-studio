# MOE Studio 0.46 RC

## Repository audit and release changes

The audit covered the live root, the two preview editors, PWA cache and manifest, narration API, motion gateway, release documents, and the remote simplified branch. At baseline `e8c6aae`, the root served V0.4 while `/preview/retention.html` held the V0.45 production workflow. The preview stored visuals and audio separately and used portable backups for caption timing. Export was an in-browser recording with metadata checks. The narration service was configured separately, and the motion gateway provided quotes with generation disabled. The simplified remote branch omitted the advanced preview and backend, so this release builds on main.

The release points the main route and installed PWA at the advanced workspace, consolidates each production’s editing state into a local project record, and adds a bounded FFmpeg rendering and inspection service. It includes independent editions, a third audio lane, local voice conversion, actual Metricool report import, and publication records. The earlier editor copies and existing narration and motion-provider paths are retained. The checked-in iPhone ZIP is a historical V0.4 artifact. Build this release from the tagged source.

## Completion matrix

| Area | Delivered | Limits and verification |
|---|---|---|
| Workspace | Persistent preview, editing lanes, timeline scrub, scene split/duplicate/trim/reorder, caption positioning, easing and fades | Automated checks cover import, split/duplicate, scene undo/redo, caption coordinates, motion, and playback. Desktop drag and edge trim paths retained. Touch reordering uses explicit scene controls. Captions use scene or word timing. General-purpose stacked visual and text overlays, transitions beyond fades through black, and full mixer/project undo remain open. |
| Frame timing | 30 fps output and frame stepping on the project clock | Browser seek behavior depends on decoder and source GOP. Source-frame accuracy across all formats is unverified. |
| Retention Lab | Opening and two-second review, heuristic static and narration onset checks, word timing, platform guides, ending and motion review | Frozen-frame diagnostics run on the inspector’s selected file. Narration onset is an amplitude heuristic. Safe zones are editable approximations. TikTok supplied evidence remains visible. Facebook feed observations can be reviewed from imported data. No live retention prediction or validated platform rule is offered. |
| Voice Studio | Browser voice preview, Flite, configurable Kokoro, project history, timeline insertion, waveform and WAV/MP3 | Flite WAV, MP3 encoding and insertion verified. Normalized local output and MP3 encoding use FFmpeg loudness processing. Official MOE voice models and authorized reference samples were unavailable. References can be managed locally. Pronunciation, emotion, and pause support depends on the engine and script; there is no phoneme or voice-cloning editor. Kokoro model inference is unverified in this candidate. |
| Export and inspection | 1080 × 1920 H.264/AAC at 30 fps, full-decode validation, streams, durations, peaks, black intervals, crop/freeze heuristics, geometric upscaling indication | Output verified by independent FFprobe and FFmpeg. Source upscaling before import cannot be inferred. Semantic A/V sync, distortion, and exact rendered caption bounds require visual and listening review. Source video audio can be brought in as a separate audio file. Browser fallback has device and timing constraints. |
| Platform editions | Facebook, Instagram, TikTok, YouTube Shorts, Snapchat | TikTok independence and persistence tested. The same edition code handles all five platforms. Covers are selected and downloaded separately for publication. Export format and timeline are edition-scoped. |
| Performance | Manual entries, report import, per-edition history and publication status | Authorized Facebook and TikTok connector data was queried. The release imports reports supplied by the operator. Automatic Metricool refresh and additional connector mappings remain open. Missing measurements display as unavailable. |
| Audio provenance | Edition records for licensing, disclosure, restrictions, notices, appeals, and evidence | Manually maintained internal records. Platform approval comes from the platform. |
| Assets and recovery | IndexedDB saving, legacy migration, portable backup, visual assets, audio, categorized references and production files | Chromium verified reload and backup restoration in a fresh context. Device quotas apply. Template files can be stored and downloaded. Cross-device sync and multi-tab concurrent editing remain open. |
| Mobile | Retained black-and-gold responsive workspace and touch playback | Chromium iPhone-size portrait and landscape emulation. Physical iPhone Safari, installed PWA, handheld export/download, and accessibility testing remain open. |
| Deployment | Same-origin self-hosted service and installation guide | Local Uvicorn verified. Container recipe supplied, container build unverified here. Commercial and wider public deployment await the repository’s release gates. |

## Metricool connector import

The release report format contains `collected` as a YYYY-MM-DD date and a `reports` array. Each report contains `platform` (`fb` or `tt`), an ordered `fields` array of Metricool field IDs, and the connector’s `rows` in that order. Use the available publication link and date fields for association. In **Performance** choose the file, select the matching publication, then attach it to the active edition. Metrics are stored on the device. Treat Facebook `FBPO16` as Metricool’s video watches metric with its feed-post view threshold when comparing it with other platforms.

## Test record

- JavaScript syntax and Python compilation checks passed.
- Chromium desktop exercised video and WAV import, scene split and source offset, duplicate, undo/redo, caption placement, motion, track level and offset, isolated TikTok changes, local save and reload, voice generation and insertion, and an actual export.
- The independently probed browser export was H.264/AAC, 1080 × 1920, 30 fps, and 1.20 seconds. Full decode passed. A separate direct API fixture with trimmed-source video, a second scene, burn-in caption, fades and delayed audio produced a 1.30-second MP4.
- Chromium touch emulation reopened the complete backup in a fresh browser context. Portrait and landscape preview geometry were checked.
- An invalid media upload returned HTTP 422. Local Flite returned valid 24 kHz PCM WAV. Narration MP3 codec was checked independently.
- A genuine authorized TikTok Metricool report was imported and attached in the browser. It and a manually entered per-second retention series were present after reload. The report contains account-specific data and is delivered separately from the source.
- Chromium touch emulation exercised play, pause, and opening and closing Voice Studio.
