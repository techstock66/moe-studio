# MOE Studio 0.46 RC3 interaction acceptance

RC3 is based on `v0.46.0-rc.2`. It keeps the editor layout, project formats, backend routes, and verified FFmpeg export pipeline. It advances the service-worker cache so a refreshed or relaunched installation can load the updated controls. The RC2 tag, source and recovery bundle remain available.

## Findings and changes

| Area | Findings and RC3 behavior |
|---|---|
| Preview, playhead and frame buttons | RC2 displayed a whole-second clock, left the paused playhead behind and could ignore a 30 fps step because its seek tolerance was greater than one frame. RC3 displays frame timecode, cancels queued scrub work on a targeted seek, updates the paused timeline, and retries the latest target after an in-flight video seek. Reset, ruler and Retention Lab shortcuts use the same transport. |
| Timeline gestures and editing | Scrubbing no longer starts on independent controls. Touch clip selection waits for the native tap before rendering the scene. The inspector updates when the active scene changes during seek or playback. The rail and playhead use the same timeline origin. Trim respects Snap and clears its drag handler on cancellation. Keyboard activation is available for scene and clip controls. |
| Timeline rail, add-media and mixer | Empty audio positions expose native file inputs at the rail icon and in the lane. Populated track icons open the mixer. The visual and text icons open their panels directly. The mobile timeline can scroll vertically to clipped rows. The mixer has a native replacement picker. Keep/cancel leaves the clip and panel in place. Successful import and removal produce status feedback. |
| Production library and remaining file routes | The production library uses an explicitly associated, visible native file input with category-specific media filters and save feedback. Project backup, Motion Picture video import, Voice Studio, and caption timing use native input surfaces. Photo Library and Files are chosen through the operating system browser picker. The app does not require a capture permission prompt to display a picker. |
| Navigation, fields and modal dismissal | Audited workspace navigation, editor sheets and context tools, frame and playback buttons, project/edition settings, library, export inspector, voice, retention and analytics inputs. Modal interactions are excluded from the workspace outside-tap dismissal logic. Dialogs have accessible names and a close-button focus target. Short landscape screens retain the mobile workspace even when wider than 900 CSS pixels. |
| Persistence and output | Imports retain their normal validation and project/edition save paths. Existing audio, layer, caption, backup migration and export tests remain in place. Export still validates 1080 × 1920 H.264/AAC at 30 fps and decodes the entire result. |

## Physical iPhone acceptance checklist

Open the private HTTPS preview in Safari and confirm **0.46 RC3**. If you already installed MOE Studio, refresh Safari and then relaunch the Home Screen app. Use a short H.264/AAC video, a WAV or MP3, and a reference PNG or JPEG.

1. **Frame and playback** — On a paused video, tap Next three times and Previous twice. Confirm the clock changes to frame 1, the playhead moves and the video changes on moving material. Tap Play, Pause, and Reset. Tap the ruler, scrub, and choose a different scene. Confirm the clock, preview and inspector agree.
2. **Timeline media** — Tap the video rail icon and import once from Photo Library and once from Files. Tap an empty narration icon, then an empty music/effects **+**. Confirm the picker opens each time. After import, tap each populated rail icon and its clip. Confirm the mixer opens on the correct lane. Mute/unmute, replace audio, cancel removal, and then confirm removal.
3. **Asset library** — Open Project → Asset library, choose **MOE Girl reference**, tap **Choose File**, and pick a reference from Photo Library. Repeat from Files, cancel a picker once, and import the same file again. Confirm the success message, asset list, download, and close behavior. Repeat with a generic Files category if needed.
4. **Editing and dialogs** — Try scene add, duplicate, split, trim, reorder, undo and redo. Edit and position a caption, apply motion, toggle guides, and jump to the Retention Lab two-second checkpoint. Open/close Voice Studio, the project edition dialog, Performance, Publication health, and the media inspector. Verify that a modal tap never acts on the workspace behind it.
5. **Recovery** — Save, reload Safari, then quit and reopen the Home Screen app. Confirm clips, track settings, and the reference return. Export a complete backup to Files and import it as a separate project.
6. **Orientation and export** — Test portrait and landscape, including vertically reaching sound effects and text on the timeline. Export a short MP4, use the editor’s inline preview, and save the output to Files. Play it from Files with sound and verify expected picture, captions and narration.

Playwright intercepts native chooser activation and supplies real files. The device checklist covers operating-system chooser options, native Photos/Files handoff, installed PWA behavior and hardware playback, which Linux browser automation cannot verify.

## Run the touch regression

With Playwright and its browser dependencies installed, run:

```sh
MOE_WEBKIT=1 MOE_URL=http://127.0.0.1:3000 \
  MOE_FIXTURE_VIDEO=/path/to/authorized/video.mp4 \
  MOE_AUDIO=/path/to/narration.wav node tests/touch.cjs
```

Omit `MOE_WEBKIT` for Chromium. The existing `tests/workspace.cjs` covers the broader editor and verified export path. The backend checks are in `tests/test_rc2.py`.

## Actual test results

- **Touch-enabled Linux WebKit and Chromium:** Both passed the RC3 touch suite. The tests hit-tested visible targets and tapped them through the browser. They verified forward/back stepping on a decoded source, real file-chooser events through rail and **+** inputs, mixer import/mute/replace/remove and cancellation, asset library picker/download/reopen, caption editing, undo/redo, Voice Studio import, Retention Lab checkpoint, playback and rotation between 393 × 750 and 932 × 390. No unexpected alerts or JavaScript errors were recorded.
- **Broader Linux WebKit workflow:** Passed layers, audio and narration timing, analysis and publication records, motion, project and edition persistence, backup recovery, and RC1 migration. A browser-triggered export using the existing MOE video passed independent FFprobe and full FFmpeg decode at **1080 × 1920, H.264/AAC, 30 fps**, including the image overlay check.
- **Backend regression:** Four checks passed for frame-index accuracy, delayed limited audio, authorized-sample delivery, and Metricool response and error handling.
- **Physical iPhone:** RC3 remains pending on the device. Linux WebKit automation observed chooser activation. It supplied the files itself and did not navigate iOS system screens.
