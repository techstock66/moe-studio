/* Integrated project, rendition, and media services for the existing editor. */
(() => {
  const platforms = {master:'Master', fb:'Facebook', ig:'Instagram', tt:'TikTok', yt:'YouTube Shorts', sc:'Snapchat'};
  const tracks = Object.keys(audioTracks);
  const endpoint = name => new URL('../' + name, location.href);
  const clone = value => structuredClone(value);
  const report = document.createElement('p');
  report.setAttribute('role', 'status');
  recoveryStatus.after(report);

  function button(label, action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.onclick = action;
    return element;
  }

  function field(parent, label, input) {
    const container = document.createElement('label');
    container.append(label, input);
    parent.append(container);
    return input;
  }

  function select(values) {
    const input = document.createElement('select');
    for (const [key, label] of Object.entries(values)) input.add(new Option(label, key));
    return input;
  }

  function input(type, placeholder = '') {
    const element = document.createElement('input');
    element.type = type;
    element.placeholder = placeholder;
    return element;
  }

  function dialog(title) {
    const element = document.createElement('dialog');
    element.className = 'studio-dialog';
    const heading = document.createElement('h2');
    heading.textContent = title;
    const header = document.createElement('header');
    header.append(heading, button('Close', () => element.close()));
    element.append(header);
    document.body.append(element);
    return element;
  }

  const style = document.createElement('style');
  style.textContent = `
    .studio-dialog { background:#191816; color:#f1ede3; border:1px solid #806e48;
      width:min(94vw,560px); max-height:85dvh; overflow:auto; border-radius:12px; padding:1rem }
    .studio-dialog::backdrop { background:#000a }
    .studio-dialog header { display:flex; align-items:center; justify-content:space-between; gap:1rem }
    .studio-dialog h2 { font-size:1.1rem; margin:0 }
    .studio-dialog h3 { margin:1rem 0 .4rem }
    .studio-dialog label { display:grid; gap:.3rem; margin:.55rem 0 }
    .studio-dialog button { margin:.25rem .25rem .25rem 0; min-height:40px }
    .studio-dialog input,.studio-dialog select,.studio-dialog textarea { width:100%; min-width:0;
      color:inherit; background:#25231f; border:1px solid #64583c; border-radius:5px; padding:.45rem }
    .studio-dialog pre { white-space:pre-wrap; overflow-wrap:anywhere }
    .studio-dialog audio,.studio-dialog img { max-width:100% }
    .studio-dialog .studio-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(135px,1fr)); gap:.35rem }
    .studio-position { width:6rem; margin:.35rem }
    .studio-video-fade { position:absolute; inset:0; background:black; z-index:2; pointer-events:none }
  `;
  document.head.append(style);

  $('riGuide').add(new Option('Snapchat', 'sc'));

  const database = new Promise((resolve, reject) => {
    const request = indexedDB.open('moe-studio-release', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('workspace');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  async function storage(value) {
    const db = await database;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('workspace', value ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('workspace');
      const request = value ? store.put(value, 'library') : store.get('library');
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error);
    });
  }

  let workspace, active, edition, ready = false, timer, revision = 0, pending = false, busy = false;
  let renditionSettings = {};
  let voiceHistory = [];
  let libraryRecords = [];
  let inspection;
  const working = () => workspace.projects[active];

  function snapshot() {
    const audio = {};
    for (const key of tracks) {
      const player = audioTracks[key];
      if (audioFiles[key]) audio[key] = {
        file: audioFiles[key], volume: player.volume, muted: player.muted, start: player.moeStart || 0,
      };
    }
    return {
      scenes: clone(scenes), audio,
      captions: {words: clone(autoWords), mode: autoMode, origin: autoOrigin, offset: autoOffset},
      settings: clone(renditionSettings),
    };
  }

  function capture() {
    const project = working();
    project.editions[edition] = snapshot();
    project.current = edition;
    project.library = mediaLibrary.slice();
    project.assets = libraryRecords.slice();
    project.voices = voiceHistory.slice();
    workspace.active = active;
  }

  async function save() {
    if (!ready) return false;
    clearTimeout(timer);
    const savedRevision = ++revision;
    capture();
    try {
      await storage(workspace);
      if (revision === savedRevision) {
        recoveryStatus.textContent = 'Project and assets saved on this device.';
        pending = false;
      }
      return true;
    } catch {
      recoveryStatus.textContent = 'Device save failed. Download a complete backup before closing.';
      return false;
    }
  }

  function queueSave() {
    if (!ready) return;
    pending = true;
    revision++;
    clearTimeout(timer);
    timer = setTimeout(save, 350);
  }

  function loadTrack(key, record) {
    const player = audioTracks[key];
    player.pause();
    if (player.datasetUrl) URL.revokeObjectURL(player.datasetUrl);
    player.removeAttribute('src');
    player.datasetUrl = '';
    delete audioFiles[key];
    const canvas = audioWave[key];
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    player.moeStart = record?.start || 0;
    player.volume = record?.volume ?? 1;
    player.muted = Boolean(record?.muted);
    $(key+'Mute').textContent = player.muted ? 'Unmute' : 'Mute';
    $(key+'Status').textContent = record?.file.name ?? 'No audio';
    if (key === 'narration') {
      autoWords = [];
      autoMode = 'off';
      autoPeaks = [];
      autoDuration = 0;
      autoOrigin = '';
      $('autoMode').value = 'off';
      paintAuto();
    }
    if (record?.file) {
      audioFiles[key] = record.file;
      player.datasetUrl = URL.createObjectURL(record.file);
      player.src = player.datasetUrl;
      waveform(key, record.file).catch(() => {});
    }
    player.load();
    refreshUnified();
  }

  function loadEdition(project, key) {
    pauseTransport30();
    const state = project.editions[key];
    edition = key;
    scenes = clone(state.scenes);
    renditionSettings = clone(state.settings || {});
    mediaLibrary.splice(0, mediaLibrary.length, ...(project.library || []));
    libraryRecords = project.assets || [];
    voiceHistory = project.voices || [];
    for (const track of tracks) loadTrack(track, state.audio?.[track]);
    const captions = state.captions || {};
    autoWords = clone(captions.words || []);
    autoMode = captions.mode || 'off';
    autoOrigin = captions.origin || '';
    autoOffset = captions.offset || 0;
    $('autoOffset').value = autoOffset;
    $('autoMode').value = autoMode;
    $('riGuide').value = key === 'master' ? 'off' : key;
    $('riGuide').onchange();
    selected = 0;
    t = 0;
    history = [];
    future = [];
    generated33 = null;
    if (generatedURL33) URL.revokeObjectURL(generatedURL33);
    generatedURL33 = null;
    $('moeAudition').removeAttribute('src');
    $('moeAudition').hidden = true;
    $('moeInsert').disabled = $('moeDownload').disabled = mp3.disabled = true;
    paintMediaLibrary();
    paintAuto();
    render();
    updateHistory();
  }

  // Existing recovery stores are used once as the migration source.
  persistMotion = save;
  queueMotionSave = queueSave;
  persistTrack = async () => { await save(); };
  const legacyAudioStore = audioStore;
  audioStore = (key, value) => value === undefined ? legacyAudioStore(key) : Promise.resolve();
  document.addEventListener('input', queueSave);
  document.addEventListener('change', queueSave);
  document.addEventListener('pointerup', queueSave);
  document.addEventListener('visibilitychange', () => { if (document.hidden && pending) save(); });
  const previousRender = render;
  render = () => { previousRender(); queueSave(); };
  $('save').onclick = () => save();
  for (const key of tracks) {
    const player = audioTracks[key];
    player.addEventListener('volumechange', queueSave);
    $(key+'File').onchange = async event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file || !ready) return;
      const original = working();
      const originalEdition = edition;
      try {
        await validateAudio(file);
        if (working() !== original || originalEdition !== edition) throw Error('The active edition changed. Import again in the target edition.');
        loadTrack(key, {...snapshot().audio[key], file});
        libraryRecords.push({id:crypto.randomUUID(), name:file.name, category:trackLabels[key], file});
        await save();
      } catch (error) {
        $(key+'Status').textContent = error.message;
      }
    };
    player.addEventListener('emptied', queueSave);
  }

  async function validateAudio(file) {
    if (!file.size || file.size > 64 * 1024 * 1024) throw Error('Audio must be between 1 byte and 64 MiB.');
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw Error('Audio decoding unavailable.');
    const context = new AudioContext();
    try { await context.decodeAudioData(await file.arrayBuffer()); }
    finally { await context.close(); }
  }

  const projectDialog = dialog('Projects and editions');
  const projectSelect = field(projectDialog, 'Saved projects', select({}));
  const editionSelect = field(projectDialog, 'Platform edition', select(platforms));
  const titleInput = field(projectDialog, 'Project name', input('text'));
  const formatInput = field(projectDialog, 'Export format', select({server:'Validated vertical MP4 · 1080 × 1920', browser:'Browser recording · format depends on device'}));
  const projectStatus = document.createElement('p');
  const projectTools = button('Projects & editions', () => {
    if (!ready) return;
    paintProjects();
    projectDialog.showModal();
  });
  reopen39.replaceWith(projectTools);

  function paintProjects() {
    projectSelect.replaceChildren(...Object.entries(workspace.projects).map(([id, project]) => new Option(project.title, id)));
    projectSelect.value = active;
    editionSelect.value = edition;
    titleInput.value = working().title;
    formatInput.value = renditionSettings.format || 'server';
  }

  projectSelect.onchange = async () => {
    capture();
    active = projectSelect.value;
    loadEdition(working(), working().current);
    paintProjects();
    await save();
  };
  editionSelect.onchange = async () => {
    capture();
    const next = editionSelect.value;
    const project = working();
    if (!project.editions[next]) project.editions[next] = clone(project.editions.master);
    loadEdition(project, next);
    paintProjects();
    await save();
  };
  titleInput.onchange = () => {
    working().title = titleInput.value.trim().slice(0, 100) || 'Untitled production';
    paintProjects();
    queueSave();
  };
  formatInput.onchange = () => { renditionSettings.format = formatInput.value; queueSave(); };
  projectDialog.append(button('New project', async () => {
    capture();
    active = crypto.randomUUID();
    workspace.projects[active] = {
      title:'Untitled production', current:'master', library:[], assets:[], voices:[],
      editions:{master:{scenes:[make('Opening','')], audio:{}, captions:{}}},
    };
    loadEdition(working(), 'master');
    paintProjects();
    await save();
  }), button('Request persistent device storage', async () => {
    try {
      const granted = await navigator.storage?.persist?.();
      projectStatus.textContent = granted ? 'Persistent storage granted. Keep a portable backup.' : 'The browser did not grant persistent storage. Keep a portable backup.';
    } catch { projectStatus.textContent = 'Persistent storage is unavailable.'; }
  }), projectStatus);

  function isEmbeddedData(value) {
    return typeof value === 'string' && /^data:(?:image|video|audio|application)\/[\w.+-]+[;,]/i.test(value);
  }

  function validateEdition(value) {
    if (!value || !Array.isArray(value.scenes) || !value.scenes.length || value.scenes.length > 200) throw Error('Invalid scene list.');
    for (const scene of value.scenes) {
      if (!Number.isFinite(scene?.duration) || scene.duration < .5 || scene.duration > 120 ||
          typeof scene.name !== 'string' || typeof scene.text !== 'string' ||
          (scene.media && !isEmbeddedData(scene.media))) throw Error('Invalid scene in backup.');
    }
    if (value.captions?.words && (!Array.isArray(value.captions.words) || value.captions.words.some(word =>
      typeof word?.text !== 'string' || !Number.isFinite(word.start) || !Number.isFinite(word.end) || word.end <= word.start))) {
      throw Error('Invalid caption timing in backup.');
    }
  }

  async function unpack(record) {
    if (!isEmbeddedData(record?.data) || typeof record.name !== 'string') throw Error('Invalid embedded asset.');
    const blob = await (await fetch(record.data)).blob();
    if (!blob.size) throw Error('Empty embedded asset.');
    return new File([blob], record.name, {type:record.type || blob.type});
  }

  async function pack(file) {
    return {name:file.name, type:file.type, data:await encode45(file)};
  }

  backupButton39.onclick = async () => {
    if (!ready || busy) return;
    busy = true;
    try {
      capture();
      const project = clone(working());
      for (const value of Object.values(project.editions)) {
        for (const audio of Object.values(value.audio)) audio.file = await pack(audio.file);
      }
      for (const asset of [...(project.assets || []), ...(project.voices || [])]) asset.file = await pack(asset.file);
      download('moe-studio-backup.json', new Blob([JSON.stringify({version:4, project})], {type:'application/json'}));
      report.textContent = 'Portable backup created. Confirm it was saved in Files.';
    } catch (error) { alert('Backup failed: '+error.message); }
    finally { busy = false; }
  };

  $('projectFile').onchange = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !ready || busy) return;
    busy = true;
    try {
      const data = JSON.parse(await file.text());
      if (![2,3,4].includes(data.version) && !Array.isArray(data.scenes)) throw Error('Unrecognized backup format.');
      const project = data.version === 4 ? data.project : {
        title:file.name.replace(/\.json$/i,''), current:'master', library:data.library || [],
        editions:{master:{scenes:data.scenes, audio:data.audio || {}, captions:data.captions || {}}},
      };
      if (!project?.editions?.master || !Array.isArray(project.library) ||
          project.library.some(x => !isEmbeddedData(x?.data))) throw Error('Invalid project library.');
      for (const [key, value] of Object.entries(project.editions)) {
        if (!Object.hasOwn(platforms, key)) throw Error('Unrecognized platform edition.');
        validateEdition(value);
        for (const [track, audio] of Object.entries(value.audio || {})) {
          if (!tracks.includes(track) || !Number.isFinite(audio.volume) || audio.volume < 0 || audio.volume > 1 ||
              !Number.isFinite(audio.start ?? 0) || (audio.start ?? 0) < 0 || (audio.start ?? 0) > 180) throw Error('Invalid audio track.');
          audio.file = await unpack(data.version === 4 ? audio.file : audio);
          await validateAudio(audio.file);
        }
      }
      for (const asset of [...(project.assets || []), ...(project.voices || [])]) asset.file = await unpack(asset.file);
      capture();
      active = crypto.randomUUID();
      workspace.projects[active] = project;
      loadEdition(project, Object.hasOwn(project.editions, project.current) ? project.current : 'master');
      await save();
    } catch (error) { alert('Backup could not be opened: '+error.message); }
    finally { busy = false; }
  };

  // Editing controls share the existing transport and scene undo history.
  const inspector = document.querySelector('.right');
  const sourceStart = field(inspector, 'Video source start (seconds)', input('number'));
  sourceStart.min = 0;
  sourceStart.max = 36000;
  sourceStart.step = 1 / 30;
  const fade = field(inspector, 'Fade through black at scene boundaries', input('checkbox'));
  const fadeOverlay = document.createElement('div');
  fadeOverlay.className = 'studio-video-fade';
  $('visual').after(fadeOverlay);
  const sceneAt = () => scenes[selected];
  const stage = renderStage;
  renderStage = () => {
    stage();
    sourceStart.value = sceneAt().sourceStart || 0;
    sourceStart.disabled = sceneAt().mediaType !== 'video';
    fade.checked = Boolean(sceneAt().fade);
  };
  sourceStart.onchange = () => {
    checkpoint();
    sceneAt().sourceStart = Math.max(0, Math.min(36000, Number(sourceStart.value) || 0));
    syncMotionFrame(true);
    queueSave();
  };
  fade.onchange = () => { checkpoint(); sceneAt().fade = fade.checked; render(); };
  const clock = updateClock;
  updateClock = () => {
    clock();
    const scene = sceneAt();
    const length = Math.min(.3, scene.duration / 2);
    const local = t - startOf(selected);
    fadeOverlay.style.opacity = scene.fade ? Math.max(0, Math.min(1, 1 - Math.min(local, scene.duration-local) / length)) : 0;
  };

  const startControl = field(mixer, 'Start time (seconds)', input('number'));
  startControl.className = 'studio-position';
  startControl.min = 0;
  startControl.max = 180;
  startControl.step = 1 / 30;
  startControl.onchange = () => {
    audioTracks[mixKey].moeStart = Math.max(0, Math.min(180, Number(startControl.value) || 0));
    syncAudio(true);
    refreshUnified();
    queueSave();
  };
  const previousMixer = showMixer;
  showMixer = key => {
    previousMixer(key);
    $('mixTitle').textContent = trackLabels[key];
    startControl.value = audioTracks[key].moeStart || 0;
    startControl.disabled = !audioFiles[key];
  };
  const drawTracks = refreshUnified;
  refreshUnified = () => {
    drawTracks();
    for (const [key, parts] of Object.entries(unified)) {
      const audio = audioTracks[key];
      const start = audio.moeStart || 0;
      const length = Math.max(0, Math.min(total()-start, audio.duration || 0));
      parts.clip.style.left = timeX(start)+'px';
      parts.clip.style.width = timeX(length)+'px';
    }
  };

  for (const direction of [-1, 1]) {
    const step = button(direction < 0 ? '‹ Frame' : 'Frame ›', () => {
      pauseTransport30();
      seekAt((Math.round(t * 30) + direction) / 30);
    });
    step.title = 'Step on the 30 fps output timeline';
    document.querySelector('.playbar').append(step);
  }

  async function mediaRequest(action, data) {
    let response;
    try { response = await fetch(endpoint('api/'+action), {method:'POST', body:data, signal:AbortSignal.timeout(290000)}); }
    catch { throw Error('Media service unreachable. Use the self-hosted Studio deployment.'); }
    if (!response.ok) {
      const details = await response.json().catch(() => ({}));
      throw Error(typeof details.detail === 'string' ? details.detail : 'Media service returned HTTP '+response.status);
    }
    return response;
  }

  const inspectDialog = dialog('Media and export inspector');
  const inspectStatus = document.createElement('pre');
  inspectStatus.setAttribute('role','status');
  const inspectFile = field(inspectDialog, 'Inspect a local media file', input('file'));
  inspectFile.accept = 'image/*,audio/*,video/*';
  inspectDialog.append(inspectStatus);
  function showReport(value) {
    const available = data => data ?? 'Unavailable';
    const lines = [
      value.decoded ? 'Full stream decode passed.' : 'Inspection unavailable.',
      'Resolution: '+(value.width ? value.width+' × '+value.height : 'Unavailable'),
      'Aspect ratio: '+available(value.aspect),
      'Duration: '+(value.duration == null ? 'Unavailable' : value.duration+' s'),
      'Frame rate: '+available(value.frameRate),
      'Video / audio codec: '+available(value.videoCodec)+' / '+available(value.audioCodec),
      'Stream starts (video / audio): '+available(value.videoStart)+' / '+available(value.audioStart),
      'Peak: '+(value.peakDbfs == null ? 'Unavailable' : value.peakDbfs+' dBFS'+(value.peakDbfs >= -.1 ? ' · review possible clipping' : '')),
      'Sampled crop: '+available(value.detectedCrop),
      'Detected black intervals: '+(value.blackIntervals?.map(pair => pair.join('–')+' s').join(', ') || 'None detected'),
      'Potential static sections start at: '+(value.freezeStarts?.join(', ') || 'None detected'),
      'Review lip sync, distortion and caption placement in playback.',
    ];
    if (value.sources) lines.push(...value.sources.map(source => 'Scene '+source.scene+': '+(source.requiresUpscaling == null ?
      'generated background' : source.requiresUpscaling ? 'source pixels require enlargement' : 'source dimensions support output crop')));
    inspectStatus.textContent = lines.join('\n');
  }
  menu39.append(button('Media inspector', () => {
    if (inspection) showReport(inspection);
    inspectDialog.showModal();
  }));
  inspectFile.onchange = async () => {
    if (!inspectFile.files[0]) return;
    const data = new FormData();
    data.append('file', inspectFile.files[0]);
    inspectStatus.textContent = 'Decoding media…';
    try {
      inspection = await (await mediaRequest('inspect', data)).json();
      showReport(inspection);
    } catch (error) { inspectStatus.textContent = error.message; }
  };

  const browserExport = $('export').onclick;
  $('export').onclick = async function () {
    if (renditionSettings.format === 'browser') { browserExport.call(this); return; }
    if (!ready || this.disabled) return;
    this.disabled = true;
    this.textContent = 'Validating export…';
    pauseTransport30();
    const state = snapshot();
    const name = working().title.replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0,60);
    const platform = edition;
    try {
      const data = new FormData(), audio = [], visual = new Map();
      for (const scene of state.scenes) {
        if (!scene.media) continue;
        let key = visual.get(scene.media);
        if (!key) {
          key = 'visual'+visual.size;
          visual.set(scene.media, key);
          data.append(key, await (await fetch(scene.media)).blob());
        }
        scene.asset = key;
        delete scene.media;
      }
      for (const [key, record] of Object.entries(state.audio)) {
        const asset = 'audio'+audio.length;
        data.append(asset, record.file);
        audio.push({asset, volume:record.volume, mute:record.muted, start:record.start, track:key});
      }
      state.captions.offset += state.audio.narration?.start || 0;
      data.append('manifest', JSON.stringify({scenes:state.scenes, audio, captions:state.captions}));
      const response = await mediaRequest('export', data);
      inspection = JSON.parse(response.headers.get('X-MOE-Inspection') || 'null');
      if (!inspection?.decoded) throw Error('Export verification report missing.');
      download((name || 'moe-studio')+'-'+platform+'.mp4', await response.blob());
      showReport(inspection);
      if (!inspectDialog.open) inspectDialog.showModal();
    } catch (error) { alert('Export failed: '+error.message); }
    finally { this.textContent = 'Export'; this.disabled = false; }
  };

  const historySelect = field(genPanel, 'Saved narration', select({}));
  const voiceChoice = $('moeGenVoice');
  voiceChoice.replaceChildren(...Object.entries({
    slt:'Local Flite · SLT', kal:'Local Flite · KAL',
    'test-female':'Kokoro · sample female', 'test-male':'Kokoro · sample male',
  }).map(([key,label]) => new Option(label,key)));
  $('moeGenURL').placeholder = 'Optional authorized Kokoro service URL';
  function audition(entry) {
    if (!entry) return;
    generated33 = entry.file;
    if (generatedURL33) URL.revokeObjectURL(generatedURL33);
    generatedURL33 = URL.createObjectURL(entry.file);
    $('moeAudition').src = generatedURL33;
    $('moeAudition').hidden = false;
    $('moeInsert').disabled = $('moeDownload').disabled = mp3.disabled = false;
  }
  function refreshVoices() {
    historySelect.replaceChildren(new Option('Select a narration',''), ...voiceHistory.map(v => new Option(v.name,v.id)));
  }
  historySelect.onchange = () => {
    const entry = voiceHistory.find(v => v.id === historySelect.value);
    if (entry) { $('vsScript').value = entry.script; audition(entry); }
  };
  const openVoice = openVS;
  openVS = () => { openVoice(); refreshVoices(); };
  if (audioDock) audioDock.onclick = openVS;
  const mp3 = button('Download normalized MP3', async () => {
    if (!generated33) return;
    mp3.disabled = true;
    const data = new FormData();
    data.append('file', generated33);
    try {
      const response = await mediaRequest('mp3', data);
      download('moe-narration.mp3', await response.blob());
    } catch (error) { $('vsStatus').textContent = error.message; }
    finally { mp3.disabled = false; }
  });
  mp3.disabled = true;
  genPanel.append(mp3);
  $('moeGenerate').onclick = async () => {
    if (!ready) return;
    const project = working();
    const script = $('vsScript').value.trim(), voice = voiceChoice.value;
    const speed = Number($('vsSpeed').value);
    if (!script || script.length > 2000) { $('vsStatus').textContent = 'Enter 1–2000 characters.'; return; }
    const button = $('moeGenerate');
    button.disabled = true;
    $('vsStatus').textContent = 'Generating narration…';
    try {
      let url = endpoint('api/voice/local');
      if (voice.startsWith('test-')) {
        url = $('moeGenURL').value ? new URL('/narration', $('moeGenURL').value) : endpoint('narration');
        if (url.origin !== location.origin && url.protocol !== 'https:' &&
            !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) throw Error('Use an HTTPS or local speech service.');
      }
      const response = await fetch(url, {method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text:script,voice,speed}), signal:AbortSignal.timeout(120000)});
      if (!response.ok) throw Error('Speech service returned HTTP '+response.status);
      const blob = await response.blob();
      const file = new File([blob],'moe-narration.wav',{type:'audio/wav'});
      await validateAudio(file);
      const entry = {id:crypto.randomUUID(), name:script.slice(0,65), script, voice, speed, file};
      if (working() !== project) throw Error('The active project changed. Generate again in the target project.');
      voiceHistory.push(entry);
      refreshVoices();
      historySelect.value = entry.id;
      audition(entry);
      await save();
      $('vsStatus').textContent = 'Narration ready to audition or insert.';
    } catch (error) { $('vsStatus').textContent = error.message; }
    finally { button.disabled = false; }
  };
  $('moeInsert').onclick = async () => {
    if (!generated33) return;
    loadTrack('narration', {file:generated33, volume:1, start:Math.min(t,180)});
    working().compliance ||= {};
    working().compliance[edition] ||= {};
    working().compliance[edition].disclosure = 'AI-generated narration inserted in Studio. Review the platform disclosure.';
    await save();
    vs.close();
  };

  const library = dialog('Production asset library');
  const category = field(library,'Category',select({
    'Original footage':'Original footage','Character reference':'Character reference',
    'MOE Girl reference':'MOE Girl reference','Narration':'Narration','Music':'Music','Sound effects':'Sound effects',
    'Logo':'MOE logo','Cover':'Cover','Evidence':'Supporting evidence','Template':'Production template',
  }));
  const assetInput = field(library,'Import a file',input('file'));
  const assetList = document.createElement('div');
  const libraryStatus = document.createElement('p');
  library.append(libraryStatus, assetList);
  function paintLibrary() {
    assetList.replaceChildren();
    for (const asset of mediaLibrary) {
      const item = document.createElement('p');
      item.textContent = 'Visual · '+asset.name;
      assetList.append(item);
    }
    for (const asset of libraryRecords) {
      const row = document.createElement('div');
      const title = document.createElement('span');
      title.textContent = asset.category+' · '+asset.name;
      row.append(title, button('Download', () => download(asset.name, asset.file)));
      const key = tracks.find(track => trackLabels[track] === asset.category);
      if (key) row.append(button('Insert at playhead', async () => {
        try {
          await validateAudio(asset.file);
          loadTrack(key, {file:asset.file, volume:1, start:Math.min(t,180)});
          await save();
        } catch (error) { libraryStatus.textContent = error.message; }
      }));
      if (asset.category === 'Logo' && asset.file.type.startsWith('image/')) row.append(button('Use in selected scene', async () => {
        const scene = sceneAt();
        const data = await encode45(asset.file);
        if (scene !== sceneAt()) return;
        checkpoint();
        scene.media = data;
        scene.mediaType = 'image';
        scene.brandAsset = asset.id;
        render();
        library.close();
      }));
      if (asset.category === 'Cover'  && asset.file.type.startsWith('image/')) row.append(button('Use as edition cover', () => {
        renditionSettings.cover = asset.id;
        libraryStatus.textContent = 'Cover assigned to '+platforms[edition]+'. Download it for platform publication.';
        queueSave();
      }));
      assetList.append(row);
    }
  }
  assetInput.onchange = async () => {
    const file = assetInput.files[0];
    assetInput.value = '';
    if (!file || !ready) return;
    if (!file.size || file.size > 128 * 1024 * 1024) { libraryStatus.textContent = 'Choose a file between 1 byte and 128 MiB.'; return; }
    libraryRecords.push({id:crypto.randomUUID(), category:category.value, name:file.name, file});
    paintLibrary();
    await save();
  };
  const openLibrary = () => {
    if (!ready) return;
    paintLibrary();
    library.showModal();
  };
  menu39.append(button('Asset library',openLibrary));
  genPanel.append(button('Manage MOE Girl references', () => {
    vs.close();
    category.value = 'MOE Girl reference';
    openLibrary();
  }));

  const performance = dialog('Performance and publication');
  const metrics = {views:'Views', reach:'Reach', watch:'Average watch time (s)', retention:'Average retention (%)',
    completion:'Completion (%)', shares:'Shares', saves:'Saves', comments:'Comments', followers:'Follower conversions'};
  const source = field(performance,'Data source',select({manual:'Manual platform entry',metricool:'Metricool report transcription'}));
  const date = field(performance,'Measurement date',input('date'));
  const publication = field(performance,'Publication status',select({draft:'Draft',scheduled:'Scheduled',published:'Published',removed:'Removed'}));
  const metricsGrid = document.createElement('div');
  metricsGrid.className = 'studio-grid';
  performance.append(metricsGrid);
  const metricInputs = Object.fromEntries(Object.entries(metrics).map(([key,label]) => {
    const element = field(metricsGrid,label,input('number','Unavailable'));
    element.min = 0;
    element.step = 'any';
    return [key, element];
  }));
  const traffic = field(performance,'Traffic sources or report reference',document.createElement('textarea'));
  const retention = field(performance,'Second-by-second retention (%)',input('text','Comma-separated from 0s'));
  const performanceStatus = document.createElement('p');
  const comparisons = document.createElement('pre');
  function paintPerformance() {
    const records = working().analytics?.[edition] || [];
    comparisons.textContent = records.slice().reverse().map(record => {
      const measured = Object.entries(metrics).map(([key,label]) => label+': '+(record.metrics[key] ?? 'Unavailable'));
      return [record.date+' · '+record.source+' · '+record.publication,...measured,
        'Retention series: '+(record.retention?.map((v,i) => i+'s '+v+'%').join(', ') || 'Unavailable'),
        'Traffic / source: '+(record.traffic || 'Unavailable')].join('\n');
    }).join('\n\n') || 'No recorded measurements for '+platforms[edition]+'.';
  }
  performance.append(button('Save measurement', async () => {
    const measured = {};
    for (const [key, element] of Object.entries(metricInputs)) {
      if (!element.value) continue;
      const value = element.valueAsNumber;
      if (!Number.isFinite(value) || value < 0 || (['retention','completion'].includes(key) && value > 100)) {
        performanceStatus.textContent = 'Check metric ranges.';
        return;
      }
      measured[key] = value;
    }
    const entries = retention.value.trim() ? retention.value.split(',').map(part => part.trim()) : [];
    const series = entries.map(Number);
    if (!date.value || series.some((v,i) => !entries[i] || !Number.isFinite(v) || v < 0 || v > 100)) {
      performanceStatus.textContent = 'Choose a date and enter retention percentages from 0 to 100.';
      return;
    }
    working().analytics ||= {};
    working().analytics[edition] ||= [];
    working().analytics[edition].push({date:date.value, source:source.selectedOptions[0].text,
      publication:publication.value, measured:date.value, metrics:measured, retention:series, traffic:traffic.value});
    const saved = await save();
    performanceStatus.textContent = saved ? 'Measurement saved.' : 'Measurement is in memory. Device save failed.';
    paintPerformance();
  }),performanceStatus,comparisons);
  const metricoolFile = field(performance,'Import a Metricool connector report',input('file'));
  metricoolFile.accept = '.json,application/json';
  const metricoolRows = field(performance,'Publication from imported report',select({}));
  const importedRecords = [];
  const metricoolFields = {
    FBPO01:'published', FBPO06:'link', FBPO08:'comments', FBPO12:'reach', FBPO14:'shares', FBPO16:'views',
    TKPO01:'published', TKPO03:'link', TKPO07:'views', TKPO09:'comments', TKPO10:'shares',
    TKPO11:'reach', TKPO13:'completion', TKPO15:'watch', TKPO16:'forYou',
  };
  metricoolFile.onchange = async () => {
    const file = metricoolFile.files[0];
    metricoolFile.value = '';
    if (!file) return;
    importedRecords.length = 0;
    metricoolRows.replaceChildren();
    try {
      if (file.size > 2 * 1024 * 1024) throw Error('Report exceeds 2 MiB.');
      const data = JSON.parse(await file.text());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.collected) || !Array.isArray(data.reports)) throw Error('Expected a dated connector report.');
      for (const dataset of data.reports.filter(x => x.platform === edition)) {
        for (const row of dataset.rows) {
          if (!Array.isArray(row) || row.length !== dataset.fields.length) throw Error('Report row does not match its fields.');
          const values = Object.fromEntries(dataset.fields.filter(key => Object.hasOwn(metricoolFields,key))
            .map(key => [metricoolFields[key],row[dataset.fields.indexOf(key)]]));
          if (!/^\d{8}$/.test(values.published) || !/^https:\/\//.test(values.link)) continue;
          const measured = {};
          for (const key of Object.keys(metrics)) {
            const value = Number(values[key]);
            if (values[key] != null && values[key] !== '' && Number.isFinite(value) && value >= 0) measured[key] = value;
          }
          const published = values.published.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
          importedRecords.push({date:data.collected, source:'Metricool connector', publication:'published',
            platform:dataset.platform, metrics:measured, retention:[],
            traffic:[values.link,'Published '+published, values.forYou == null ? '' : 'For You: '+values.forYou].filter(Boolean).join(' · ')});
          metricoolRows.add(new Option(published+' · '+values.link,String(importedRecords.length-1)));
        }
      }
      performanceStatus.textContent = importedRecords.length ? 'Select the matching publication and attach it to this edition.' : 'No report rows for this edition.';
    } catch (error) { performanceStatus.textContent = error.message; }
  };
  performance.append(button('Attach Metricool measurement', async () => {
    const record = importedRecords[Number(metricoolRows.value)];
    if (!record || record.platform !== edition) return;
    working().analytics ||= {};
    working().analytics[edition] ||= [];
    const records = working().analytics[edition];
    if (!records.some(item => item.date === record.date && item.source === record.source && item.traffic === record.traffic)) records.push(record);
    performanceStatus.textContent = await save() ? 'Metricool measurement attached.' : 'Device save failed.';
    paintPerformance();
  }));
  menu39.append(button('Performance', () => {
    if (!ready) return;
    importedRecords.length = 0;
    metricoolRows.replaceChildren();
    performanceStatus.textContent = '';
    date.value = new Date().toISOString().slice(0,10);
    for (const element of [...Object.values(metricInputs), traffic, retention]) element.value = '';
    publication.value = working().analytics?.[edition]?.at(-1)?.publication || 'draft';
    paintPerformance();
    performance.showModal();
  }));

  const compliance = dialog('Audio provenance and publication health');
  const complianceFields = Object.fromEntries(Object.entries({
    provenance:'Original or licensed audio and rights holder', disclosure:'AI narration disclosure',
    restrictions:'Platform restrictions', copyright:'Copyright notices', guidelines:'Community Guidelines notices',
    appeal:'Appeal status', evidence:'Supporting files or references',
  }).map(([key,label]) => [key,field(compliance,label,document.createElement('textarea'))]));
  const complianceStatus = document.createElement('p');
  compliance.append(button('Save records', async () => {
    working().compliance ||= {};
    working().compliance[edition] = Object.fromEntries(Object.entries(complianceFields).map(([key,element]) => [key,element.value]));
    complianceStatus.textContent = await save() ? 'Internal records saved. Platform approval is determined by the platform.' : 'Device save failed.';
  }), complianceStatus);
  menu39.append(button('Publication health', () => {
    if (!ready) return;
    const current = working().compliance?.[edition] || {};
    for (const [key,element] of Object.entries(complianceFields)) element.value = current[key] || '';
    complianceStatus.textContent = '';
    compliance.showModal();
  }));

  const reviewStatus = document.createElement('p');
  reviewStatus.setAttribute('role','status');
  hook.append(button('Check narration onset and ending', async () => {
    const track = audioTracks.narration;
    const ending = scenes.at(-1);
    const branded = /mind\s+over\s+emotion|\bmoe\b/i.test(ending.text || '') || Boolean(ending.brandAsset);
    const branding = branded ? 'Brand text or tagged logo found in ending.' : 'Review ending for MOE branding.';
    if (!track.datasetUrl || track.muted) {
      reviewStatus.textContent = 'No active narration track. '+branding;
      return;
    }
    try {
      const speech = await analyzeNarration();
      if (!speech.length) throw Error('No voice activity detected');
      const onset = speech[0] + (track.moeStart || 0);
      reviewStatus.textContent = 'Approximate narration onset: '+onset.toFixed(2)+' s. '+branding;
    } catch (error) { reviewStatus.textContent = error.message+'. '+branding; }
  }),reviewStatus);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../service-worker.js').catch(() => {});
  const boot = async () => {
    const legacyProject = motionStore().catch(() => null);
    const legacyTracks = Promise.all(tracks.map(async key => [key, await legacyAudioStore(key).catch(() => null)]));
    let recovered;
    try { recovered = await storage(); } catch { recoveryStatus.textContent = 'Device storage unavailable.'; }
    const [old, oldAudio] = await Promise.all([legacyProject,legacyTracks]);
    if (recovered?.active && recovered.projects?.[recovered.active]) {
      workspace = recovered;
      active = recovered.active;
    } else {
      active = crypto.randomUUID();
      const initial = snapshot();
      if (old?.scenes?.length) initial.scenes = old.scenes;
      for (const [key,record] of oldAudio) if (record?.file) initial.audio[key] = record;
      workspace = {active, projects:{[active]:{title:'MOE production', current:'master',
        library:old?.library || mediaLibrary.slice(), assets:[], voices:[], editions:{master:initial}}}};
    }
    loadEdition(working(), working().current);
    ready = true;
    await save();
    buildMark.textContent = '0.46 RC';
    document.querySelector('.logo').title = 'MOE Studio 0.46 release candidate';
  };
  boot().catch(error => { recoveryStatus.textContent = 'Project recovery failed: '+error.message; });
})();
