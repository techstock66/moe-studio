# MOE Studio 0.46 RC2

MOE Studio is an iPhone-oriented video editor with a persistent preview, multitrack timeline, Voice Studio, Retention Lab, and independent platform editions. The main entry opens the black-and-gold editor at `/preview/retention.html`. Earlier editor builds remain under `/legacy.html` and `/preview/index.html`.

## Run locally

Install Python 3.11 or newer and an FFmpeg build with FFprobe, libx264, AAC, libass, libmp3lame, and Flite. Install a font such as Liberation Sans for rendered captions. Verify encoders with `ffmpeg -encoders` and filters with `ffmpeg -filters`.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r backend/requirements.txt
python -m uvicorn studio:app --app-dir backend --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/` on the computer running the server. Local Flite synthesis works with the installed FFmpeg build. Kokoro uses separately licensed model and sample voice assets and may download them on its first use. An explicitly configured compatible Kokoro service can also supply WAV files. Device speech preview uses the voices provided by the device.

## Deploy for private access

Build the container from the repository root so the application and API ship together.

```sh
docker build -f backend/Dockerfile -t moe-studio:0.46-rc .
docker run --rm -p 127.0.0.1:8000:8000 moe-studio:0.46-rc
```

For remote or iPhone access, put the service behind an authenticated HTTPS reverse proxy on a private host. Serve the UI and API at the same origin. Configure the proxy for a request size of approximately 257 MiB and an upstream timeout of at least 300 seconds. The rendering endpoints are designed for a trusted operator. They accept up to two concurrent media jobs per process, up to 256 MiB of uploaded media per job, and up to 60 scenes or 180 seconds per export. Inputs and output use server temporary storage during processing. Provision room for intermediate renders and isolate the media service from other sensitive services.

For browser-only hosting, GitHub Pages can serve the repository root. Choose **Browser recording** in **Projects & editions** for the device-dependent fallback. Deploy the backend to use verified export, server media inspection, local synthesis, and MP3 conversion. In Safari, use **Add to Home Screen** on the editor page if you want standalone launch.

## Operate and recover

1. Open **Project › Projects & editions** to name a production, open a saved one, or create a new one.
2. Import footage in **Media**. Tap an asset to apply it to the current scene. Use the timeline to scrub, trim, split, or duplicate. Use **Earlier** and **Later** to reorder on a touch screen, or drag scene clips on a desktop.
3. Add or position text in the inspector. Use the size and width controls to resize captions. Select platform guides there, and use **Lab** to review the first three seconds, jump to the two-second checkpoint, preview motion, or apply and undo camera movement.
4. Import narration, music, and effects from their timeline lanes. Tap a clip to mix, mute, or adjust its start time. In **Voice Studio**, generate and audition a WAV, optionally download MP3, or insert at the playhead. Use **Sync** to review imported word timings or adjust the waveform-based estimates.
5. Select a platform in **Projects & editions**. Its first opening copies the master. Edit the edition’s scenes, captions, timing, ending, mix, cover, and export format there. Import a cover in **Asset library**, assign it to the edition, and download it for publication.
6. Use **Performance** to record manual measurements or attach a Facebook or TikTok publication from a Metricool connector report. Review missing fields as **Unavailable**. Use **Publication health** to save internal rights, disclosure, and appeal records. Supporting files can be imported in **Asset library**.
7. Choose **Export**. The self-hosted renderer creates a 1080 × 1920 H.264/AAC MP4 at 30 fps and shows the actual decode report. Review the finished file in playback for lip sync, caption placement, and distortion.
8. Choose **Save on this device** and verify the save status. **Export complete backup** downloads a portable project with all editions, embedded assets, narration history, captions, analytics and compliance records. **Import project backup** opens it as a separate saved project and accepts legacy v2/v3 backups.

Device storage depends on the browser, origin, available quota, and private-browsing policy. A host change, clearing site data, or browser eviction can remove local projects. Request persistent storage in **Projects & editions** if supported and keep portable backups. Work on a production in one tab at a time. Backups contain the project’s media and records, so store them with the same care as the originals.

## Verify a build

With the server running and FFmpeg/FFprobe on PATH:

```sh
npm install --no-save playwright
npx playwright install chromium
MOE_URL=http://127.0.0.1:8000 node tests/workspace.cjs
```

Set `MOE_CHROMIUM` to an installed Chromium executable when appropriate. Set `MOE_METRICOOL_REPORT` to a local connector report to include the report-import check. See [release notes and completion matrix](docs/RELEASE_0.46.md) and [commercial release gates](docs/RELEASE_GATES.md).

See [RC2 acceptance, deployment configuration, and test results](docs/RELEASE_RC2.md). The original [RC1 matrix](docs/RELEASE_0.46.md) is retained as a release record.

See the [RC3 interaction audit and physical iPhone checklist](docs/RELEASE_RC3.md) for touch controls and native file selection.

See [V0.50 private provisioning, workflow, and acceptance report](docs/RELEASE_V050.md) for the V26 and V28 catalogs, audio references and verified export profiles.
