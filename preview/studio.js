/* Integrated project, rendition, and media services for the existing editor. */
(() => {
  const platforms = {master:'Master', fb:'Facebook', ig:'Instagram', tt:'TikTok', yt:'YouTube Shorts', sc:'Snapchat'};
  const tracks = Object.keys(audioTracks);
  const endpoint = name => new URL('../' + name, location.href);
  function clone(value) {
    if (value instanceof Blob || value == null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(clone);
    return Object.fromEntries(Object.entries(value).map(([key,item]) => [key,clone(item)]));
  }

  async function timedFetch(url, init, timeout) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try { return await fetch(url,{...init,signal:controller.signal}); }
    finally { clearTimeout(timer); }
  }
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
    if (input.type === 'file') {
      const group = document.createElement('div');
      group.className = 'studio-file-field';
      input.id ||= 'studio-file-'+crypto.randomUUID();
      const caption = document.createElement('label');
      caption.htmlFor = input.id;
      caption.textContent = label;
      group.append(caption,input);
      parent.append(group);
      return input;
    }
    const container = document.createElement('label');
    input.setAttribute('aria-label',label);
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
    heading.id = 'studio-dialog-'+crypto.randomUUID();
    element.setAttribute('aria-labelledby', heading.id);
    const close = button('Close', () => element.close());
    close.autofocus = true;
    header.append(heading,close);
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
    .studio-dialog input[type=checkbox] { width:auto; accent-color:#d0b477 }
    .studio-preset-modules { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.3rem;
      border:1px solid #64583c; border-radius:6px; margin:.75rem 0; padding:.45rem .65rem }
    .studio-preset-modules label { display:flex!important; align-items:center; justify-content:space-between; margin:0!important; min-height:32px }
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
    .studio-visual-layers,.studio-caption-canvas { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:3 }
    .studio-visual-layers img { position:absolute; transform:translate(-50%,-50%); height:auto }
    .studio-caption-handle { color:transparent!important; text-shadow:none!important }
    @media(max-height:480px) { .studio-dialog { max-height:92vh } }
    .studio-file-field input[type=file] { display:block; width:100%; min-height:44px; font-size:16px }
    .studio-file-field input::file-selector-button { min-height:32px; margin-right:.5rem }
    .studio-track-picker { position:relative; display:block; width:max-content; min-width:44px; height:100%;
      cursor:pointer; touch-action:manipulation }
    .studio-track-picker[hidden], .pro-rail button[hidden], #mixReplace[hidden] { display:none!important }
    .studio-track-picker input { position:absolute; inset:0; width:100%; height:100%; margin:0; padding:0;
      opacity:.01; cursor:pointer; z-index:1 }
    .studio-track-picker:focus-within { outline:2px solid #cdb477; outline-offset:-2px }
    .studio-track-picker svg,.studio-track-picker span { pointer-events:none }
    .studio-picker-button { position:relative; display:inline-flex; align-items:center; justify-content:center;
      min-height:40px; padding:7px 10px; border:1px solid #65583f; border-radius:8px; color:inherit;
      background:#28241d; font-size:13px; cursor:pointer }
    .studio-picker-button input { position:absolute; inset:0; width:100%; height:100%; padding:0; margin:0;
      opacity:.01; cursor:pointer }
    .studio-picker-button:focus-within { outline:2px solid #cdb477 }
    .pro-rail .studio-track-picker { position:absolute; left:2px; width:44px; height:38px; min-height:38px;
      pointer-events:auto; display:grid; place-items:center; border-radius:5px; background:#262626; color:#aaa }
    .pro-rail button { left:2px; width:44px; height:38px; touch-action:manipulation }
    .seek-shell .unified-add { display:grid; place-items:center; color:#aaa; padding:0 }
    .studio-frame-step { min-height:38px; touch-action:manipulation }
    .studio-timeline-status { font-size:11px; color:#d0b477; margin:0; min-height:0 }
    .studio-timeline-status:empty { display:none }
    @media(max-width:900px), (max-width:1100px) and (max-height:520px) {
      body.app-shell:not(.clean-preview)>.timeline { overflow-y:auto!important; overscroll-behavior-y:contain }
      body.app-shell .seek-shell .unified-lane:not(.text-lane) { height:40px!important }
      body.app-shell .seek-shell .center-needle { left:calc(48px + var(--moe-anchor, 54px))!important }
      body.app-shell .time-scroll, body.app-shell .time-scroll .clip { touch-action:pan-x pan-y }
    }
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

  const encodedFiles = new WeakMap();
  async function deviceRecord(value) {
    const assets = [], indexes = new Map();
    async function walk(item) {
      if (item instanceof File) {
        if (!encodedFiles.has(item)) encodedFiles.set(item,encode45(item));
        return {$file:[item.name,item.type,item.lastModified], data:await walk(await encodedFiles.get(item))};
      }
      if (typeof item === 'string' && item.startsWith('data:')) {
        if (!indexes.has(item)) {
          indexes.set(item,assets.length);
          assets.push(item);
        }
        return {$media:indexes.get(item)};
      }
      if (Array.isArray(item)) return Promise.all(item.map(walk));
      if (item && typeof item === 'object') {
        return Object.fromEntries(await Promise.all(Object.entries(item).map(async ([key,entry]) => [key,await walk(entry)])));
      }
      return item;
    }
    const state = await walk(value);
    return {schema:2, assets, state};
  }

  async function restoreDevice(record) {
    if (record?.schema !== 2) return record;
    const files = new Map();
    async function walk(item) {
      if (Array.isArray(item)) return Promise.all(item.map(walk));
      if (item && typeof item === 'object') {
        if (Number.isInteger(item.$media)) return record.assets[item.$media];
        if (Array.isArray(item.$file)) {
          const [name,type,lastModified] = item.$file;
          const data = await walk(item.data);
          const key = JSON.stringify([item.data.$media,name,type,lastModified]);
          if (!files.has(key)) files.set(key,(async () => {
            const blob = await (await fetch(data)).blob();
            const file = new File([blob],name,{type,lastModified});
            encodedFiles.set(file,Promise.resolve(data));
            return file;
          })());
          return files.get(key);
        }
        return Object.fromEntries(await Promise.all(Object.entries(item).map(async ([key,entry]) => [key,await walk(entry)])));
      }
      return item;
    }
    const state = await walk(record.state);
    state.version = record.version;
    return state;
  }

  let diskVersion = 0, writeQueue = Promise.resolve(), preservePrior = false;
  async function storage(value, key = 'v050-current') {
    const db = await database;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('workspace', value ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('workspace');
      const request = store.get(key);
      let result, conflict;
      request.onsuccess = () => {
        result = request.result;
        if (!value) return;
        if ((result?.version || 0) !== diskVersion) {
          conflict = Error('Another tab saved this library. Export a backup, then reopen the editor.');
          transaction.abort();
          return;
        }
        value.version = diskVersion + 1;
        try {
          if (result && !preservePrior) store.put(result,'v050-previous');
          store.put(value,'v050-current');
        } catch (error) {
          conflict = error;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => {
        if (value) { diskVersion = value.version; preservePrior = false; }
        resolve(result);
      };
      transaction.onabort = transaction.onerror = event => reject(conflict || transaction.error || event.target.error);
    });
  }

  let workspace, active, edition, ready = false, timer, revision = 0, pending = false, busy = false;
  let renditionSettings = {};
  let voiceHistory = [];
  let libraryRecords = [];
  let inspection;
  const undoStacks = new Map();
  let editingHistory, writtenSignature;
  let restoringHistory = false;
  const working = () => workspace.projects[active];

  let timingDraft;
  const timingState = () => ({words:clone(autoWords),mode:autoMode,origin:autoOrigin,offset:autoOffset});
  function snapshot(includePreview = false) {
    const audio = {};
    for (const key of tracks) {
      const player = audioTracks[key];
      if (audioFiles[key]) audio[key] = {
        file: audioFiles[key], volume: player.volume, muted: player.muted, start: player.moeStart || 0, in:player.moeIn || 0, out:player.moeOut,
      };
    }
    return {
      scenes: clone(scenes), audio,
      captions: clone(!includePreview && timingDraft ? timingDraft.original : timingState()),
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

  function signature(state) {
    return JSON.stringify(state, (_,value) => value instanceof File
      ? {file:value.name, type:value.type, bytes:value.size, changed:value.lastModified}
      : value);
  }

  function recordHistory() {
    if (!ready || restoringHistory) return;
    capture();
    const project = working();
    const current = signature(project);
    if (editingHistory.last.hash === current) { updateHistory(); return; }
    editingHistory.past.push(editingHistory.last);
    if (editingHistory.past.length > 25) editingHistory.past.shift();
    editingHistory.last = {hash:current, project:clone(project)};
    editingHistory.future.length = 0;
    updateHistory();
  }

  function bindHistory() {
    editingHistory = undoStacks.get(active);
    if (editingHistory) return;
    editingHistory = {past:[],future:[],last:{hash:signature(working()),project:clone(working())}};
    undoStacks.set(active,editingHistory);
  }

  function restoreHistory(from, to) {
    recordHistory();
    const entry = editingHistory[from].pop();
    if (!entry) return;
    restoringHistory = true;
    editingHistory[to].push(editingHistory.last);
    editingHistory.last = entry;
    workspace.projects[active] = clone(entry.project);
    loadEdition(working(),working().current);
    restoringHistory = false;
    if (projectDialog.open) paintProjects();
    if (library.open) paintLibrary();
    if (performance.open) paintPerformance();
    updateHistory();
    save();
  }

  checkpoint = recordHistory;
  updateHistory = () => {
    $('undo').disabled = !editingHistory?.past.length;
    $('redo').disabled = !editingHistory?.future.length;
  };
  $('undo').onclick = () => restoreHistory('past','future');
  $('redo').onclick = () => restoreHistory('future','past');

  async function save() {
    if (!ready) return false;
    clearTimeout(timer);
    const savedRevision = ++revision;
    recordHistory();
    capture();
    try {
      const state = clone(workspace);
      delete state.version;
      const hash = signature(state);
      const write = writeQueue.then(async () => {
        if (hash === writtenSignature) return;
        await storage(await deviceRecord(state));
        writtenSignature = hash;
      });
      writeQueue = write.catch(() => {});
      await write;
      if (revision === savedRevision) {
        recoveryStatus.textContent = 'Project and assets saved on this device.';
        pending = false;
      }
      return true;
    } catch (error) {
      recoveryStatus.textContent = error?.message?.startsWith('Another tab') ? error.message : 'Device save failed. Download a complete backup before closing.';
      return false;
    }
  }

  function queueSave() {
    if (!ready) return;
    pending = true;
    $('undo').disabled = false;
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
    player.moeIn = record?.in || 0;
    player.moeOut = record?.out;
    player.volume = record?.volume ?? 1;
    player.muted = Boolean(record?.muted);
    $(key+'Mute').textContent = player.muted ? 'Unmute' : 'Mute';
    $(key+'Status').textContent = record?.file.name ?? 'No audio';
    if (key === 'narration') {
      timingDraft = null;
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
    bindHistory();
    scenes = clone(state.scenes);
    for (const scene of scenes) scene.duration = Math.round(scene.duration*30)/30;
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
    auditioned = null;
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
  function keyboardControls(elements) {
    for (const element of elements) {
      if (element.getAttribute('role') === 'button') continue;
      element.setAttribute('role','button');
      element.tabIndex = 0;
      element.onkeydown = event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        element.click();
      };
    }
  }

  const previousRender = render;
  render = () => {
    previousRender();
    keyboardControls(document.querySelectorAll('#scenes .scene,#clips .clip,.unified-clip,.unified-text:not(button)'));
    queueSave();
  };
  $('save').onclick = () => save();
  const timelineStatus = document.createElement('p');
  timelineStatus.className = 'studio-timeline-status';
  timelineStatus.setAttribute('role','status');
  seekShell.after(timelineStatus);
  const nativeTrackControls = {};
  function putFileAtButton(trigger, picker, replacementLabel = trigger.textContent.trim()) {
    const wrapper = document.createElement('span');
    wrapper.className = 'studio-picker-button';
    wrapper.textContent = replacementLabel;
    trigger.replaceWith(wrapper);
    picker.hidden = false;
    picker.setAttribute('aria-label',replacementLabel);
    wrapper.append(picker);
  }

  function nativeTrackPicker(key, label, icon) {
    const box = document.createElement('div');
    box.className = 'studio-track-picker';
    const picker = input('file');
    picker.accept = 'audio/*';
    picker.setAttribute('aria-label',label);
    picker.onchange = importTrack(key);
    box.append(icon,picker);
    return box;
  }

  function importTrack(key) {
    return async event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file || !ready) return;
      const original = working();
      const originalEdition = edition;
      timelineStatus.textContent = 'Reading '+file.name+'…';
      try {
        await validateAudio(file);
        if (working() !== original || originalEdition !== edition) throw Error('The active edition changed. Import again in the target edition.');
        loadTrack(key, {...snapshot().audio[key], file, in:0, out:undefined});
        libraryRecords.push({id:crypto.randomUUID(), name:file.name, category:trackLabels[key], file});
        const saved = await save();
        timelineStatus.textContent = saved ? trackLabels[key]+' imported: '+file.name : trackLabels[key]+' loaded. Export a backup to keep it.';
      } catch (error) {
        timelineStatus.textContent = error.message;
        const mixerStatus = $('studio-mixer-status');
        if (mixerStatus && mixKey === key) mixerStatus.textContent = error.message;
      }
    };
  }

  for (const key of tracks) {
    const player = audioTracks[key];
    player.addEventListener('volumechange', queueSave);
    $(key+'File').onchange = importTrack(key);
    const lane = unified[key];
    const icon = document.createElement('span');
    icon.textContent = '+';
    const add = nativeTrackPicker(key,'Add '+trackLabels[key].toLowerCase(),icon);
    add.classList.add('unified-add');
    lane.add.replaceWith(add);
    lane.add = add;
    const railButton = railItems.find(([,target]) => target === lane.lane)[0];
    const railPicker = nativeTrackPicker(key,'Import '+trackLabels[key].toLowerCase()+' from track icon',
      railButton.firstElementChild.cloneNode(true));
    railButton.after(railPicker);
    railItems.push([railPicker,lane.lane]);
    nativeTrackControls[key] = {railButton,railPicker};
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
  const formatInput = field(projectDialog, 'Export format', select({server:'Master MP4 · 1080 × 1920',review:'iPhone review MP4 · 720 × 1280', browser:'Browser recording · format depends on device'}));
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
    formatInput.value = renditionSettings.format || (renditionSettings.exportPreset?.profile === 'review' ? 'review' : 'server');
  }

  projectSelect.onchange = async () => {
    recordHistory();
    active = projectSelect.value;
    loadEdition(working(), working().current);
    paintProjects();
    await save();
    refreshMetricool();
  };
  editionSelect.onchange = async () => {
    recordHistory();
    const next = editionSelect.value;
    const project = working();
    if (!project.editions[next]) project.editions[next] = clone(project.editions.master);
    loadEdition(project, next);
    paintProjects();
    await save();
    refreshMetricool();
  };
  titleInput.onchange = () => {
    working().title = titleInput.value.trim().slice(0, 100) || 'Untitled production';
    paintProjects();
    queueSave();
  };
  formatInput.onchange = () => { renditionSettings.format = formatInput.value; queueSave(); };
  projectDialog.append(button('New project', async () => {
    recordHistory();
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
  }), button('Recover previous device save as a copy', async () => {
    try {
      const previous = await restoreDevice(await storage(undefined,'v050-previous'));
      const recovered = previous?.projects?.[active] || previous?.projects?.[previous.active];
      if (!recovered) throw Error('No prior device save is available.');
      recordHistory();
      active = crypto.randomUUID();
      workspace.projects[active] = {...recovered,title:recovered.title+' (recovered)'};
      loadEdition(working(),working().current);
      paintProjects();
      projectStatus.textContent = await save() ? 'Previous save restored as a separate project.' : 'Recovered in memory. Export a backup.';
    } catch (error) { projectStatus.textContent = error.message; }
  }), projectStatus);

  function isEmbeddedData(value) {
    return typeof value === 'string' && /^data:(?:image|video|audio|application)\/[\w.+-]+[;,]/i.test(value);
  }

  function validateEdition(value) {
    if (!value || !Array.isArray(value.scenes) || !value.scenes.length || value.scenes.length > 200) throw Error('Invalid scene list.');
    for (const scene of value.scenes) {
      if (scene?.layers != null && (!Array.isArray(scene.layers) || scene.layers.length > 20 ||
          scene.layers.some(layer => !layer || !['image','text'].includes(layer.kind) ||
            (layer.kind === 'image' && !isEmbeddedData(layer.media))))) throw Error('Invalid overlay layers in backup.');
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
  putFileAtButton($('load'),$('projectFile'));
  const motionPicker = input('file');
  motionPicker.accept = 'video/*';
  motionPicker.onchange = event => $('media').onchange(event);
  putFileAtButton($('motionImport'),motionPicker);
  $('projectFile').addEventListener('change',() => { projectPopover.open = false; });
  putFileAtButton($('autoImport'),$('autoFile'));
  const narrationPicker = input('file');
  narrationPicker.accept = 'audio/*';
  putFileAtButton($('vsImport'),narrationPicker);
  narrationPicker.onchange = async event => {
    if (!event.target.files.length) return;
    await importTrack('narration')(event);
    $('vsStatus').textContent = timelineStatus.textContent;
  };

  const inspector = document.querySelector('.right');
  const captionEditor = document.createElement('details');
  captionEditor.innerHTML = '<summary>Caption styling and emphasis</summary>';
  inspector.append(captionEditor);
  const wordList = document.createElement('div');
  const captionDiagnostics = document.createElement('p');
  const captionTop = field(captionEditor,'Overlay top (1080 × 1920 pixels)',input('number'));
  const drawOrigin = field(captionEditor,'Optional text drawing origin Y (pixels)',input('number'));
  const captionSpacing = field(captionEditor,'Line spacing adjustment (pixels)',input('number'));
  const captionEnter = field(captionEditor,'Entrance frames',input('number'));
  const captionExit = field(captionEditor,'Exit frames',input('number'));
  captionEditor.append(wordList,captionDiagnostics);
  let paintedWordKey;
  function updateCaptionEditor() {
    if (!captionEditor.open) return;
    const scene = sceneAt(), style = scene.captionStyle || {};
    const top = scene.y*19.2-(style.height ?? 115)/2;
    captionTop.value = Math.round(top*100)/100;
    drawOrigin.value = Number.isFinite(style.originOffset) ? Math.round(top+style.originOffset) : '';
    captionSpacing.value = style.spacing || 0;
    captionEnter.value = style.enter || 0;
    captionExit.value = style.exit || 0;
    const words = scene.text.trim().split(/\s+/).filter(Boolean);
    const key = JSON.stringify([scene.id,words,scene.goldWords,scene.goldOnsets,style.reveal]);
    if (key !== paintedWordKey) {
      paintedWordKey = key;
      wordList.replaceChildren();
      words.forEach((word,index) => {
        const active = scene.goldWords?.includes(index) || false;
        const control = button(word,() => {
          checkpoint();
          scene.captionStyle ||= {};
          const selectedWords = new Set(scene.goldWords || []);
          if (active) selectedWords.delete(index);
          else selectedWords.add(index);
          scene.goldWords = [...selectedWords];
          updateCaptionEditor();
          paintCaption(true);
          queueSave();
        });
        control.setAttribute('aria-pressed',String(active));
        if (active) control.style.color = '#D9B66B';
        wordList.append(control);
        if (active && style.reveal) {
          const onset = field(wordList,'“'+word+'” onset in scene (seconds)',input('number'));
          onset.step = '0.033333333';
          onset.value = Number.isFinite(scene.goldOnsets?.[index]) ? (scene.goldOnsets[index]/30).toFixed(3) : '';
          onset.onchange = () => {
            checkpoint();
            scene.goldOnsets ||= {};
            if (!onset.value) delete scene.goldOnsets[index];
            else scene.goldOnsets[index] = Math.max(0,Math.min(Math.round(scene.duration*30)-1,Math.round(Number(onset.value)*30)));
            paintCaption(true);
            queueSave();
          };
        }
      });
    }
  }
  captionEditor.ontoggle = () => { paintedWordKey = null; updateCaptionEditor(); };
  for (const [control,key,low,high] of [[captionSpacing,'spacing',0,30],[captionEnter,'enter',0,30],[captionExit,'exit',0,30]]) {
    control.onchange = () => {
      checkpoint();
      (sceneAt().captionStyle ||= {})[key] = Math.max(low,Math.min(high,Math.round(Number(control.value)||0)));
      render();
    };
  }
  captionTop.onchange = () => {
    checkpoint();
    const scene = sceneAt();
    const top = Math.max(0,Math.min(1920,Number(captionTop.value)||0));
    scene.y = (top+((scene.captionStyle ||= {}).height ?? 115)/2)/19.2;
    render();
  };
  drawOrigin.onchange = () => {
    checkpoint();
    const style = sceneAt().captionStyle ||= {};
    if (!drawOrigin.value) delete style.originOffset;
    else style.originOffset = Math.max(0,Math.min(1920,Number(drawOrigin.value)||0))-(sceneAt().y*19.2-(style.height ?? 115)/2);
    render();
  };
  captionEditor.append(button('Check caption bounds', async () => {
    try {
      const scene = sceneAt();
      if (scene.captionStyle?.font === 'dejavu') await studioCompositor.loadFont();
      const bounds = studioCompositor.paint(canvas,scene,autoCaption(t,scene.text),Math.max(0,Math.floor((t-startOf(selected))*30)));
      if (!bounds) { captionDiagnostics.textContent = 'Apply a caption style and enter text to check its bounds.'; return; }
      const clipped = bounds.left<0 || bounds.right>1080 || bounds.top<0 || bounds.bottom>1920;
      const safeBottom = $('riGuide').value === 'off' ? 1920 : 1920*(1-Number($('riBottom').value)/100);
      captionDiagnostics.textContent = clipped ? 'Caption extends beyond the output canvas.' :
        bounds.bottom>safeBottom ? 'Caption crosses the active platform guide.' : 'Caption fits the canvas and active guide.';
    } catch { captionDiagnostics.textContent = 'DejaVu Sans could not be loaded.'; }
  }));
  $('add').addEventListener('click',() => {
    if (!renditionSettings.captionStyle) return;
    applyCaptionModule(sceneAt(),renditionSettings.captionStyle);
    render();
  });

  const cameraEditor = document.createElement('details');
  cameraEditor.innerHTML = '<summary>Scene camera</summary>';
  inspector.append(cameraEditor);
  const cameraFields = ['Start zoom (%)','End zoom (%)','Subject X (%)','Subject Y (%)'].map(label => field(cameraEditor,label,input('number')));
  const cameraStatus = document.createElement('p');
  function paintCameraEditor() {
    if (!cameraEditor.open) return;
    const scene = sceneAt(), camera = scene.camera;
    const values = camera ? [...camera.zoom,...camera.anchor] : [scene.zoom/100,scene.zoom/100,.5,.5];
    cameraFields.forEach((field,index) => field.value = Math.round(values[index]*10000)/100);
    cameraStatus.textContent = camera?.provenance || 'Set independent motion for this scene.';
  }
  cameraEditor.ontoggle = paintCameraEditor;
  cameraEditor.append(button('Apply scene camera',() => {
    const values = cameraFields.map(field => Number(field.value)/100);
    if (values.some((n,index)=>!Number.isFinite(n) || n<(index<2?1:0) || n>(index<2?2.5:1))) {
      cameraStatus.textContent = 'Zoom must be 100–250% and anchors 0–100%.';
      return;
    }
    checkpoint();
    sceneAt().camera = {zoom:values.slice(0,2),anchor:values.slice(2),provenance:'Manually configured'};
    render();
  }),cameraStatus);

  const sourceStart = field(inspector, 'Video source start (seconds)', input('number'));
  sourceStart.min = 0;
  sourceStart.max = 36000;
  sourceStart.step = 1 / 30;
  const fade = field(inspector, 'Fade through black at scene boundaries', input('checkbox'));
  const fadeOverlay = document.createElement('div');
  fadeOverlay.className = 'studio-video-fade';
  $('visual').after(fadeOverlay);
  const sceneAt = () => scenes[selected];
  const canvas = studioCompositor.canvas();
  const visualLayers = document.createElement('div');
  canvas.className = 'studio-caption-canvas';
  visualLayers.className = 'studio-visual-layers';
  fadeOverlay.after(visualLayers,canvas);
  $('caption').classList.add('studio-caption-handle');
  const layerControls = document.createElement('details');
  layerControls.innerHTML = '<summary>Stacked layers</summary>';
  inspector.append(layerControls);
  const layerSelect = field(layerControls,'Layer',select({}));
  const layerText = field(layerControls,'Layer text',input('text'));
  const layerX = field(layerControls,'Layer X (%)',input('number'));
  const layerY = field(layerControls,'Layer Y (%)',input('number'));
  const layerWidth = field(layerControls,'Layer width (%)',input('number'));
  const layerSize = field(layerControls,'Layer font size',input('number'));
  const layerFile = field(layerControls,'Add image layer',input('file'));
  layerFile.accept = 'image/png,image/jpeg,image/webp,image/gif';
  const selectedLayer = () => sceneAt().layers?.find(layer => layer.id === layerSelect.value);
  let paintedScene, paintedText, paintedFrame;

  function paintLayers() {
    const previous = layerSelect.value;
    const layers = sceneAt().layers || [];
    layerSelect.replaceChildren(...layers.map((layer,index) => new Option((index+1)+' · '+(layer.name || layer.text || 'Text'),layer.id)));
    if (layers.some(layer => layer.id === previous)) layerSelect.value = previous;
    const layer = selectedLayer();
    layerText.value = layer?.text || '';
    layerX.value = layer?.x ?? '';
    layerY.value = layer?.y ?? '';
    layerWidth.value = (layer?.width ?? layer?.textWidth) ?? '';
    layerSize.value = layer?.fontSize ?? '';
    layerText.disabled = layerSize.disabled = layer?.kind !== 'text';
    layerX.disabled = layerY.disabled = layerWidth.disabled = !layer;
    const images = layers.filter(item => item.kind === 'image').map(item => {
      const image = new Image();
      image.alt = '';
      image.src = item.media;
      image.style.left = item.x+'%';
      image.style.top = item.y+'%';
      image.style.width = item.width+'%';
      return image;
    });
    visualLayers.replaceChildren(...images);
    paintedScene = null;
  }

  function paintCaption(force = false) {
    const scene = sceneAt();
    const caption = autoCaption(t,scene.text);
    const frame = Math.max(0,Math.floor((t-startOf(selected))*30+1e-6));
    if (force || paintedScene !== scene || paintedText !== caption || (scene.captionStyle && paintedFrame !== frame)) {
      studioCompositor.paint(canvas,scene,caption,frame);
      paintedScene = scene;
      paintedText = caption;
      paintedFrame = frame;
    }
  }

  function addLayer(layer) {
    const max = layer.kind === 'image' ? 8 : 12;
    const layers = sceneAt().layers ||= [];
    if (layers.filter(item => item.kind === layer.kind).length >= max) {
      alert('This scene has reached its layer limit.');
      return;
    }
    checkpoint();
    layers.push({id:crypto.randomUUID(),x:50,y:50,...layer});
    paintLayers();
    layerSelect.value = layers.at(-1).id;
    paintLayers();
    paintCaption(true);
    refreshUnified();
    queueSave();
  }

  layerControls.append(button('Add text layer', () => addLayer({
    kind:'text',text:'Text layer',fontSize:25,textWidth:75,textColor:'#ffffff',textWeight:800,align:'center',
  })), button('Remove layer', () => {
    const layer = selectedLayer();
    if (!layer) return;
    checkpoint();
    sceneAt().layers = sceneAt().layers.filter(item => item !== layer);
    paintLayers();
    paintCaption(true);
    refreshUnified();
    queueSave();
  }));
  for (const direction of [-1,1]) layerControls.append(button(direction < 0 ? 'Move earlier' : 'Move later', () => {
    const layers = sceneAt().layers || [];
    const position = layers.indexOf(selectedLayer()), next = position + direction;
    if (position < 0 || next < 0 || next >= layers.length) return;
    checkpoint();
    [layers[position],layers[next]] = [layers[next],layers[position]];
    paintLayers();
    paintCaption(true);
    queueSave();
  }));
  layerSelect.onchange = paintLayers;
  layerFile.onchange = async () => {
    const file = layerFile.files[0];
    layerFile.value = '';
    if (!file) return;
    const original = sceneAt();
    try {
      if (file.size > 16*1024*1024 || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw Error('Choose a PNG, JPEG, WebP or GIF under 16 MiB.');
      await inspectMedia38(file,false);
      const media = await encode45(file);
      if (original !== sceneAt()) throw Error('The selected scene changed. Import into the target scene.');
      addLayer({kind:'image',name:file.name,media,width:35});
    } catch (error) { alert(error.message); }
  };
  for (const [control,key,min,max] of [[layerText,'text'],[layerX,'x',0,100],[layerY,'y',0,100],[layerWidth,'width',5,100],[layerSize,'fontSize',8,65]]) {
    control.onchange = () => {
      const layer = selectedLayer();
      if (!layer) return;
      checkpoint();
      const property = key === 'width' && layer.kind === 'text' ? 'textWidth' : key;
      layer[property] = key === 'text' ? control.value.slice(0,4000) : Math.min(max, Math.max(min, Number(control.value) || 0));
      paintLayers();
      paintCaption(true);
      queueSave();
    };
  }
  $('caption').addEventListener('pointermove', () => paintCaption(true));
  $('riPreview').addEventListener('click', () => studioCompositor.paint(canvas,{...sceneAt(),y:65},autoCaption(t,sceneAt().text)));

  const stage = renderStage;
  renderStage = () => {
    stage();
    sourceStart.value = sceneAt().sourceStart || 0;
    sourceStart.disabled = sceneAt().mediaType !== 'video';
    fade.checked = Boolean(sceneAt().fade);
    paintLayers();
    updateCaptionEditor();
    paintCameraEditor();
    paintCaption(true);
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
    paintCaption();
    if (playing) syncAudio();
    const scene = sceneAt();
    const length = Math.min(.3, scene.duration / 2);
    const local = t - startOf(selected);
    fadeOverlay.style.opacity = scene.fade ? Math.max(0, Math.min(1, 1 - Math.min(local, scene.duration-local) / length)) : 0;
  };

  const mixerPicker = field(mixer,'Choose replacement audio',input('file'));
  mixerPicker.accept = 'audio/*';
  mixerPicker.onchange = event => importTrack(mixKey)(event);
  $('mixReplace').hidden = true;
  const mixerStatus = document.createElement('p');
  mixerStatus.id = 'studio-mixer-status';
  mixerStatus.setAttribute('role','status');
  mixer.append(mixerStatus);
  $('mixRemove').onclick = async () => {
    const key = mixKey;
    if (!audioFiles[key] || !confirm('Remove '+trackLabels[key].toLowerCase()+' audio?')) return;
    checkpoint();
    loadTrack(key,null);
    timelineStatus.textContent = trackLabels[key]+' removed from the timeline.';
    if (activeSheet === mixer) closeSheet();
    else mixer.hidden = true;
    await save();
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
  const trimIn = field(mixer,'Source in (seconds)',input('number'));
  const trimOut = field(mixer,'Source out (seconds, blank uses end)',input('number'));
  trimIn.step = trimOut.step = '.01';
  trimIn.min = trimOut.min = '0';
  function setAudioTrim() {
    const player = audioTracks[mixKey];
    const start = Number(trimIn.value)||0;
    const end = trimOut.value === '' ? undefined : Number(trimOut.value);
    if (start < 0 || start >= player.duration || (end != null && (end <= start || end > player.duration))) {
      mixerStatus.textContent = 'Source trim must be within the file and end after its start.';
      return;
    }
    checkpoint();
    player.moeIn = start;
    player.moeOut = end;
    mixerStatus.textContent = 'Source trim applied.';
    syncAudio(true);
    refreshUnified();
    queueSave();
  }
  trimIn.onchange = trimOut.onchange = setAudioTrim;
  const previousMixer = showMixer;
  showMixer = key => {
    previousMixer(key);
    $('mixTitle').textContent = trackLabels[key];
    mixerStatus.textContent = '';
    $('mixRemove').disabled = !audioFiles[key];
    startControl.value = audioTracks[key].moeStart || 0;
    trimIn.value = audioTracks[key].moeIn || 0;
    trimOut.value = audioTracks[key].moeOut ?? '';
    trimIn.disabled = trimOut.disabled = !audioFiles[key];
    startControl.disabled = !audioFiles[key];
  };
  const layerLane = document.createElement('div');
  layerLane.className = 'unified-lane text-lane';
  layerLane.setAttribute('aria-label','Stacked layers timeline');
  textLane.after(layerLane);
  const drawTracks = refreshUnified;
  refreshUnified = () => {
    drawTracks();
    for (const key of tracks) {
      const hasAudio = Boolean(audioTracks[key].datasetUrl);
      const {railButton,railPicker} = nativeTrackControls[key];
      railButton.hidden = !hasAudio;
      railPicker.hidden = hasAudio;
    }
    alignRail();
    layerLane.replaceChildren();
    layerLane.hidden = !scenes.some(scene => scene.layers?.length);
    scenes.forEach((scene,index) => {
      if (!scene.layers?.length) return;
      const clip = button(scene.layers.length+' layers',() => {
        setSelected(index);
        layerControls.open = true;
        if (sheetMedia.matches) openSheet(inspector);
        layerControls.scrollIntoView({block:'nearest'});
      });
      clip.className = 'unified-text';
      clip.style.left = timeX(startOf(index))+'px';
      clip.style.width = timeX(scene.duration)+'px';
      layerLane.append(clip);
    });
    for (const [key, parts] of Object.entries(unified)) {
      const audio = audioTracks[key];
      const start = audio.moeStart || 0;
      const length = Math.max(0, Math.min(total()-start, Math.min(audio.duration || 0,audio.moeOut ?? Infinity)-(audio.moeIn||0)));
      parts.clip.style.left = timeX(start)+'px';
      parts.clip.style.width = Math.max(0,timeX(start+length)-timeX(start))+'px';
    }
  };

  function goToTime(seconds) {
    pauseTransport30();
    manualScrub = false;
    clearTimeout(scrubEnd);
    if (scrubFrame) cancelAnimationFrame(scrubFrame);
    scrubFrame = 0;
    seekAt(seconds);
    placeScroll();
  }
  const previousSelect = setSelected;
  setSelected = (index, seek = true) => {
    if (seek) {
      pauseTransport30();
      manualScrub = false;
      clearTimeout(scrubEnd);
      if (scrubFrame) cancelAnimationFrame(scrubFrame);
      scrubFrame = 0;
    }
    previousSelect(index,seek);
    if (seek) syncMotionFrame(true);
  };
  const previousClock = updateClock;
  updateClock = () => {
    previousClock();
    const frame = Math.round(t*30);
    const seconds = Math.floor(frame/30);
    const timecode = Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+':'+String(frame%30).padStart(2,'0');
    const clock = $('clock');
    clock.textContent = timecode+' / '+total().toFixed(2)+'s';
    clock.title = 'Minutes, seconds and frames at 30 fps';
  };
  $('reset').onclick = () => goToTime(0);
  const ruler = $('ruler');
  ruler.onclick = event => goToTime(xTime(event.clientX-ruler.getBoundingClientRect().left));
  for (const [index,phase] of [...phases.children].entries()) phase.onclick = () => {
    closeSheet();
    goToTime(index);
  };
  const directPanel = (target) => {
    if (sheetMedia.matches && $('mobilePanelHost')) {
      if (activeSheet !== target) openSheet(target);
    } else {
      target.hidden = false;
      target.scrollIntoView({block:'nearest'});
    }
  };
  railItems.find(([,target]) => target === $('clips'))[0].onclick = () => directPanel(sheetEntries[0][0]);
  railItems.find(([,target]) => target === textLane)[0].onclick = () => directPanel(sheetEntries[1][0]);

  for (const direction of [-1, 1]) {
    const step = button(direction < 0 ? '‹ Frame' : 'Frame ›', () => {
      goToTime((Math.round(t * 30) + direction) / 30);
    });
    step.className = 'studio-frame-step';
    step.setAttribute('aria-label',direction < 0 ? 'Previous frame' : 'Next frame');
    step.title = 'Step on the 30 fps output timeline';
    document.querySelector('.playbar').append(step);
  }

  async function mediaRequest(action, data) {
    let response;
    try { response = await timedFetch(endpoint('api/'+action), {method:'POST', body:data}, 290000); }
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
  const renderedVideo = document.createElement('video');
  renderedVideo.controls = renderedVideo.playsInline = true;
  renderedVideo.style.width = 'min(100%,240px)';
  renderedVideo.hidden = true;
  const exportLink = document.createElement('a');
  exportLink.textContent = 'Download verified MP4';
  exportLink.hidden = true;
  let exportedURL;
  inspectDialog.append(inspectStatus,renderedVideo,exportLink);
  inspectDialog.addEventListener('close',() => renderedVideo.pause());
  function showReport(value) {
    const available = data => data ?? 'Unavailable';
    const lines = [
      value.decoded ? 'Full stream decode passed.' : 'Inspection unavailable.',
      'Resolution: '+(value.width ? value.width+' × '+value.height : 'Unavailable'),
      'Aspect ratio: '+available(value.aspect),
      'Duration: '+(value.duration == null ? 'Unavailable' : value.duration+' s'),
      'Frame rate: '+available(value.frameRate),
      'Frames: '+available(value.frameCount),
      'Video profile / pixel format: '+available(value.profile)+' / '+available(value.pixelFormat),
      'Audio sample rate: '+available(value.sampleRate)+' Hz',
      'Integrated loudness: '+(value.integratedLufs == null ? 'Unavailable' : value.integratedLufs+' LUFS'),
      'True peak: '+(value.truePeakDbtp == null ? 'Unavailable' : value.truePeakDbtp+' dBTP'),
      ...(typeof value.signatureIncluded === 'boolean' ? ['Spoken signature track in mix: '+(value.signatureIncluded ? 'Yes ('+value.signatureCoverage+')' : 'No')] : []),
      'Video / audio codec: '+available(value.videoCodec)+' / '+available(value.audioCodec),
      'Stream starts (video / audio): '+available(value.videoStart)+' / '+available(value.audioStart),
      'Peak: '+(value.peakDbfs == null ? 'Unavailable' : value.peakDbfs+' dBFS'+(value.peakDbfs >= -.1 ? ' · review possible clipping' : '')),
      'Sampled crop: '+available(value.detectedCrop),
      'Detected black intervals: '+(value.blackIntervals?.map(pair => pair.join('–')+' s').join(', ') || 'None detected'),
      'Potential static sections start at: '+(value.freezeStarts?.join(', ') || 'None detected'),
      'Review lip sync, distortion and caption placement in playback.',
    ];
    if (renditionSettings.audioPreset && value.integratedLufs != null) {
      const target = renditionSettings.audioPreset;
      lines.push('Preset reference: '+target.lufs+' LUFS, '+target.peak+' dBTP');
    }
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
    if (renditionSettings.format === 'browser') {
      if (scenes.some(scene => scene.layers?.length)) { alert('Choose validated MP4 export to include stacked layers.'); return; }
      browserExport.call(this);
      return;
    }
    if (!ready || this.disabled) return;
    this.disabled = true;
    this.textContent = 'Validating export…';
    pauseTransport30();
    const state = snapshot();
    const name = working().title.replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0,60);
    const platform = edition;
    try {
      const data = new FormData(), audio = [], visual = new Map();
      const visualItems = state.scenes.flatMap(scene => [scene,...(scene.layers || []).filter(layer => layer.kind === 'image')]);
      for (const scene of visualItems) {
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
        audio.push({asset, volume:record.volume, mute:record.muted, start:record.start, in:record.in, out:record.out, track:key});
      }
      const narration = state.audio.narration;
      if (narration) {
        state.captions.words = state.captions.words.map(word => ({
          ...word,start:Math.max(word.start,narration.in || 0),end:Math.min(word.end,narration.out ?? Infinity),
        })).filter(word => word.end > word.start);
        state.captions.offset += (narration.start || 0)-(narration.in || 0);
      }
      const captionRasters = await studioCompositor.exportCaptions(state,data);
      const exportProfile = (state.settings.format || state.settings.exportPreset?.profile) === 'review' ? 'review' : 'master';
      data.append('manifest', JSON.stringify({scenes:state.scenes, audio, captions:state.captions, captionRasters, exportProfile}));
      const response = await mediaRequest('export', data);
      inspection = JSON.parse(response.headers.get('X-MOE-Inspection') || 'null');
      if (!inspection?.decoded) throw Error('Export verification report missing.');
      const file = await response.blob();
      if (exportedURL) URL.revokeObjectURL(exportedURL);
      exportedURL = URL.createObjectURL(file);
      const filename = (name || 'moe-studio')+'-'+platform+(exportProfile==='review' ? '-review' : '')+'.mp4';
      renderedVideo.src = exportLink.href = exportedURL;
      renderedVideo.hidden = exportLink.hidden = false;
      exportLink.download = filename;
      download(filename,file);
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
  const officialClips = field(genPanel,'Approved MOE samples',select({}));
  const officialStatus = document.createElement('p');
  genPanel.append(officialStatus);
  async function refreshCatalog() {
    try {
      const response = await timedFetch(endpoint('api/voices'),{},10000);
      if (!response.ok) throw Error('Official voice catalog unavailable.');
      const {voices} = await response.json();
      const prior = voiceChoice.value;
      for (const option of [...voiceChoice.options]) if (option.value.startsWith('official-')) option.remove();
      officialClips.replaceChildren(new Option('Select a sample',''));
      for (const voice of voices) {
        if (voice.sample) officialClips.add(new Option(voice.label,voice.id));
        if (voice.synthesis) voiceChoice.add(new Option(voice.label,voice.id));
      }
      if ([...voiceChoice.options].some(option => option.value === prior)) voiceChoice.value = prior;
      officialStatus.textContent = voices.length ? '' : 'No approved MOE voices are mounted on this deployment.';
      officialClips.disabled = !voices.some(item => item.sample);
    } catch (error) { officialStatus.textContent = error.message; }
  }
  officialClips.onchange = async () => {
    const key = officialClips.value;
    if (!key || !ready) return;
    const project = working();
    try {
      const response = await timedFetch(endpoint('api/voices/'+encodeURIComponent(key)+'/sample'),{},15000);
      if (!response.ok) throw Error('Approved sample unavailable.');
      const blob = await response.blob();
      const file = new File([blob],key+'.wav',{type:'audio/wav'});
      await validateAudio(file);
      if (working() !== project) return;
      audition({file,voice:key,recorded:true});
      $('vsStatus').textContent = 'Approved recorded sample loaded.';
    } catch (error) { $('vsStatus').textContent = error.message; }
  };
  let auditioned;
  function audition(entry) {
    if (!entry) return;
    auditioned = entry;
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
  openVS = () => { openVoice(); refreshVoices(); refreshCatalog(); };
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
      if (voice.startsWith('official-')) {
        url = endpoint('narration');
      } else if (voice.startsWith('test-')) {
        url = $('moeGenURL').value ? new URL('/narration', $('moeGenURL').value) : endpoint('narration');
        if (url.origin !== location.origin && url.protocol !== 'https:' &&
            !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) throw Error('Use an HTTPS or local speech service.');
      }
      const response = await timedFetch(url, {method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text:script,voice,speed})}, 120000);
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
    if (auditioned?.recorded) working().compliance[edition].provenance = 'Approved recorded MOE sample: '+auditioned.voice;
    else working().compliance[edition].disclosure = 'AI-generated narration inserted in Studio. Review the platform disclosure.';
    await save();
    vs.close();
  };

  const library = dialog('Production asset library');
  const category = field(library,'Category',select({
    'Original footage':'Original footage','Character reference':'Character reference',
    'MOE Girl reference':'MOE Girl reference','Narration':'Narration','Music':'Music','Sound effects':'Sound effects','Spoken signature':'Spoken signature',
    'Logo':'MOE logo','Cover':'Cover','Evidence':'Supporting evidence','Template':'Production template',
  }));
  const assetInput = field(library,'Import a file',input('file'));
  const assetAccept = {
    'Original footage':'video/*,image/*','Character reference':'image/*','MOE Girl reference':'image/*','Spoken signature':'audio/*',
    Narration:'audio/*',Music:'audio/*','Sound effects':'audio/*',Logo:'image/*',Cover:'image/*',
  };
  function setAssetAccept() { assetInput.accept = assetAccept[category.value] || ''; }
  category.onchange = setAssetAccept;
  setAssetAccept();
  const assetList = document.createElement('div');
  const libraryStatus = document.createElement('p');
  libraryStatus.setAttribute('role','status');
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
      if (asset.category === 'Cover' && asset.file.type.startsWith('image/')) row.append(button('Apply as the signature ending', async () => {
        const project = working(), target = edition, signature = audioTracks.signature;
        if (!audioFiles.signature || !Number.isFinite(signature.duration) || signature.muted) {
          libraryStatus.textContent = 'Insert and unmute a spoken signature first.';
          return;
        }
        try {
          const media = await encode45(asset.file);
          if (project !== working() || target !== edition) return;
          checkpoint();
          const ending = scenes.find(scene => scene.signatureEnding) || make('Signature ending','');
          const seconds = Math.min(signature.duration,signature.moeOut ?? Infinity)-(signature.moeIn||0);
          ending.duration = Math.max(.5,Math.ceil(seconds*30)/30);
          ending.signatureEnding = true;
          ending.media = media;
          ending.mediaType = 'image';
          scenes = scenes.filter(scene => scene !== ending);
          signature.moeStart = total();
          scenes.push(ending);
          setSelected(scenes.length-1);
          await save();
          libraryStatus.textContent = 'One signature ending synced to the spoken sign-off.';
        } catch (error) { libraryStatus.textContent = error.message; }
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
    libraryStatus.textContent = await save() ? file.name+' added to the library.' : file.name+' loaded. Export a backup to keep it.';
  };
  const openLibrary = () => {
    if (!ready) return;
    setAssetAccept();
    paintLibrary();
    if (!library.open) library.showModal();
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
        'Traffic / source: '+(record.traffic || 'Unavailable')+(record.trafficSources ? ' · '+Object.entries(record.trafficSources).map(([key,value]) => key+' '+value).join(', ') : '')].join('\n');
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
    paintPerformance();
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
  const publicationLink = field(performance,'Publication URL for automatic Metricool refresh',input('url'));
  const liveStatus = document.createElement('p');
  const livePlatforms = ['fb','tt','ig'];
  let refreshInProgress = false;
  function canonicalLink(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:') return '';
      return url.hostname.replace(/^www\./,'')+url.pathname.replace(/\/$/,'');
    } catch { return ''; }
  }

  async function refreshMetricool() {
    if (!ready || refreshInProgress || document.hidden) return;
    const project = working(), key = edition;
    const link = project.metricool?.[key];
    if (!link || !livePlatforms.includes(key)) return;
    refreshInProgress = true;
    try {
      const response = await timedFetch(endpoint('api/metricool/'+key),{},20000);
      const payload = await response.json();
      if (!response.ok) throw Error(payload.detail || 'Metricool refresh is unavailable.');
      if (working() !== project || edition !== key || project.metricool?.[key] !== link) return;
      const publication = payload.publications.find(post => canonicalLink(post.link) === canonicalLink(link));
      if (!publication) throw Error('No matching post in the latest 90 days of Metricool data.');
      project.analytics ||= {};
      const records = project.analytics[key] ||= [];
      const record = {date:payload.collected,source:'Metricool live',publication:'published',
        metrics:publication.metrics,retention:[],traffic:publication.link,
        trafficSources:publication.traffic};
      const index = records.findIndex(item => item.source === record.source && item.date === record.date &&
        canonicalLink(item.traffic) === canonicalLink(record.traffic));
      if (index < 0) records.push(record);
      else records[index] = record;
      await save();
      if (performance.open) paintPerformance();
      liveStatus.textContent = 'Metricool refreshed. Unavailable fields are left blank.';
    } catch (error) { liveStatus.textContent = error.message; }
    finally { refreshInProgress = false; }
  }

  performance.append(button('Link and refresh', async () => {
    const value = publicationLink.value.trim();
    if (!livePlatforms.includes(edition) || (value && !canonicalLink(value))) {
      liveStatus.textContent = 'Select Facebook, Instagram or TikTok and enter its HTTPS publication URL.';
      return;
    }
    working().metricool ||= {};
    if (value) working().metricool[edition] = value;
    else delete working().metricool[edition];
    await save();
    if (value) await refreshMetricool();
    else liveStatus.textContent = 'Automatic refresh disabled for this edition.';
  }),liveStatus);
  setInterval(refreshMetricool,15*60*1000);
  document.addEventListener('visibilitychange',() => { if (!document.hidden) refreshMetricool(); });
  menu39.append(button('Performance', () => {
    if (!ready) return;
    importedRecords.length = 0;
    metricoolRows.replaceChildren();
    publicationLink.value = working().metricool?.[edition] || '';
    liveStatus.textContent = '';
    refreshMetricool();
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

  function restoreTiming(state) {
    autoWords = clone(state.words);
    autoMode = state.mode;
    autoOrigin = state.origin;
    autoOffset = state.offset;
    $('autoMode').value = autoMode;
    $('autoOffset').value = autoOffset;
    paintAuto();
    updateClock();
  }
  function startTimingDraft() {
    timingDraft ||= {original:timingState()};
  }
  for (const control of [$('autoEstimate'),$('autoFile')]) {
    const event = control.type === 'file' ? 'onchange' : 'onclick';
    const action = control[event];
    control[event] = async function (inputEvent) {
      startTimingDraft();
      await action.call(this,inputEvent);
      if (timingDraft) $('autoStatus').textContent += ' · Preview draft. Commit to save or discard to restore.';
    };
  }
  const timingReviewed = field(autoPanel,'I checked these word timings against playback',input('checkbox'));
  for (const control of [$('autoEstimate'),$('autoFile')]) {
    control.addEventListener(control.type === 'file' ? 'change' : 'click',() => { timingReviewed.checked = false; });
  }
  autoPanel.append(button('Preview caption timing',() => {
    if (!autoWords.length) { $('autoStatus').textContent = 'Import or estimate timing first.'; return; }
    if (autoMode === 'off') {
      autoMode = 'word';
      $('autoMode').value = autoMode;
    }
    goToTime(Math.max(0,autoWords[0].start + autoOffset + (audioTracks.narration.moeStart||0)-(audioTracks.narration.moeIn||0)));
    closeSheet();
    if (!playing) $('play').click();
  }), button('Commit caption timing',async () => {
    if (!timingDraft) return;
    checkpoint();
    timingDraft = null;
    if (timingReviewed.checked) autoOrigin = 'Manually verified against playback';
    await save();
    $('autoStatus').textContent = 'Caption timing saved. '+autoOrigin+'. Undo restores previous timing.';
  }), button('Discard caption timing draft',() => {
    if (!timingDraft) return;
    const original = timingDraft.original;
    timingDraft = null;
    restoreTiming(original);
    $('autoStatus').textContent = 'Previous caption timing restored.';
  }));

  const presetDialog = dialog('Preset library');
  const presetChoice = field(presetDialog,'Preset',select({}));
  const presetName = field(presetDialog,'Custom preset name',input('text'));
  const presetScope = field(presetDialog,'Apply to',select({scene:'Selected scene',all:'Entire production'}));
  const motionBeat = field(presetDialog,'Motion beat',select({opening:'Opening',phone:'Phone',decision:'Decision',notebook:'Notebook'}));
  const moduleBox = document.createElement('fieldset');
  moduleBox.className = 'studio-preset-modules';
  moduleBox.innerHTML = '<legend>Settings to apply</legend>';
  const moduleChecks = Object.fromEntries(studioPresets.names.map(name => {
    const control = field(moduleBox,name[0].toUpperCase()+name.slice(1),input('checkbox'));
    control.checked = true;
    return [name,control];
  }));
  const presetMonitor = document.createElement('div');
  presetMonitor.style.cssText = 'position:relative;width:132px;aspect-ratio:9/16;overflow:hidden;border:1px solid #65583f;background:#151515';
  const presetMedia = document.createElement('div');
  presetMedia.style.cssText = 'position:absolute;inset:0;background-size:cover;background-position:center';
  const presetPreview = studioCompositor.canvas();
  presetPreview.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  presetMonitor.append(presetMedia,presetPreview);
  presetMonitor.hidden = true;
  let presetAnimation;
  presetDialog.addEventListener('close',() => {
    if (presetAnimation) cancelAnimationFrame(presetAnimation);
    presetMedia.replaceChildren();
  });
  const presetStatus = document.createElement('p');
  presetStatus.setAttribute('role','status');
  const presetFile = field(presetDialog,'Import preset JSON',input('file'));
  presetFile.accept = '.json,application/json';
  presetDialog.append(moduleBox,presetMonitor,presetStatus);
  let approvedPresets = [], presetCatalogLoaded = false, approvedSignatureAvailable = false, previewedPreset = '';
  const customPresets = () => workspace.customPresets ||= {};
  const chosenPreset = () => presetChoice.value.startsWith('approved:')
    ? approvedPresets.find(item => 'approved:'+item.revision === presetChoice.value)
    : customPresets()[presetChoice.value];
  const checkedModules = () => Object.entries(moduleChecks).filter(([,control]) => control.checked && !control.disabled).map(([name]) => name);
  const previewKey = () => JSON.stringify([presetChoice.value,presetScope.value,motionBeat.value,checkedModules(),scenes[selected].id]);

  function renderPresetChoices(selection = presetChoice.value) {
    presetChoice.replaceChildren(new Option('Choose a preset',''));
    for (const item of approvedPresets) presetChoice.add(new Option(item.name+' · Approved','approved:'+item.revision));
    for (const [id,item] of Object.entries(customPresets())) presetChoice.add(new Option(item.name,id));
    presetChoice.value = [...presetChoice.options].some(option => option.value === selection) ? selection : '';
    const preset = chosenPreset();
    presetName.value = preset?.approved ? '' : (preset?.name || '');
    for (const [name,control] of Object.entries(moduleChecks)) control.disabled = !preset?.modules[name];
    presetMonitor.hidden = true;
    if (presetAnimation) cancelAnimationFrame(presetAnimation);
    presetMedia.replaceChildren();
    previewedPreset = '';
  }

  async function refreshPresetCatalog() {
    if (presetCatalogLoaded) return;
    try {
      const response = await timedFetch(endpoint('api/presets'),{},10000);
      if (!response.ok) throw Error('Approved catalog unavailable or checksum verification failed.');
      const payload = await response.json();
      approvedPresets = payload.presets.map(item => Object.freeze({
        ...studioPresets.validate(item), revision:item.revision, approved:true,
      }));
      approvedSignatureAvailable = Boolean(payload.signature);
      presetCatalogLoaded = true;
    } catch (error) { presetStatus.textContent = error.message; }
    renderPresetChoices();
  }

  function applyCaptionModule(scene, values) {
    scene.captionStyle = {...scene.captionStyle,...values};
    if (values.top != null || values.height != null) {
      const style = scene.captionStyle;
      scene.y = ((style.top ?? 1630)+(style.height ?? 115)/2)/19.2;
    }
    if (values.size != null) scene.fontSize = values.size/4;
    if (values.align) scene.align = values.align;
    if (values.color) scene.textColor = values.color;
    if (values.x != null) scene.x = values.x/10.8;
  }

  function applyMotionModule(scene, values) {
    const beat = values.beats?.[motionBeat.value] || Object.values(values.beats || {})[0];
    if (!beat) return;
    scene.camera = {...clone(beat),provenance:values.provenance || 'Custom preset'};
  }

  async function previewPreset() {
    const preset = chosenPreset(), modules = checkedModules();
    if (!preset || !modules.length) { presetStatus.textContent = 'Choose a preset and at least one module.'; return; }
    const scene = clone(sceneAt());
    if (modules.includes('caption')) applyCaptionModule(scene,preset.modules.caption);
    if (scene.captionStyle?.font === 'dejavu') {
      try { await studioCompositor.loadFont(); }
      catch { presetStatus.textContent = 'Cannot preview: DejaVu Sans is unavailable.'; return; }
    }
    if (presetAnimation) cancelAnimationFrame(presetAnimation);
    presetMonitor.style.backgroundColor = scene.bg;
    presetMedia.replaceChildren();
    presetMedia.style.backgroundImage = 'none';
    if (modules.includes('motion')) applyMotionModule(scene,preset.modules.motion);
    if (scene.mediaType === 'image' && scene.media) {
      presetMedia.style.backgroundImage = 'url('+JSON.stringify(scene.media)+')';
    } else if (scene.mediaType === 'video' && scene.media) {
      const video = document.createElement('video');
      video.muted = video.playsInline = true;
      video.preload = 'metadata';
      video.src = scene.media;
      video.style.cssText = 'width:100%;height:100%;object-fit:cover';
      presetMedia.append(video);
      video.onloadedmetadata = () => {
        if (Number.isFinite(video.duration) && video.duration > 0) video.currentTime = (scene.sourceStart || 0)%video.duration;
      };
    }
    presetMedia.style.transformOrigin = (scene.camera?.anchor?.[0] ?? .5)*100+'% '+(scene.camera?.anchor?.[1] ?? .5)*100+'%';
    presetMonitor.hidden = false;
    const begin = window.performance.now();
    const previewDuration = Math.min(scene.duration,3);
    const draw = now => {
      const local = Math.min(Math.max(0,scene.duration-1/30),(now-begin)/1000);
      presetMedia.style.transform = 'scale('+motionScale43(scene,local)+')';
      studioCompositor.paint(presetPreview,scene,scene.text || 'Caption preview',Math.floor(local*30));
      if ((now-begin)/1000<previewDuration && presetDialog.open) presetAnimation = requestAnimationFrame(draw);
    };
    draw(begin);
    previewedPreset = previewKey();
    const effects = modules.includes('motion') ? ' Motion uses the '+motionBeat.value+' beat. '+(preset.modules.motion.provenance || '') : '';
    presetStatus.textContent = 'Previewed '+modules.join(', ')+'. Existing media and wording will be kept.'+effects;
  }

  presetDialog.append(button('Preview preset',previewPreset), button('Apply preset', async () => {
    const preset = chosenPreset(), modules = checkedModules();
    if (!preset || !modules.length || previewedPreset !== previewKey()) {
      presetStatus.textContent = 'Preview this selection before applying.';
      return;
    }
    checkpoint();
    const target = presetScope.value === 'all' ? scenes : [sceneAt()];
    for (const scene of target) {
      if (modules.includes('caption')) applyCaptionModule(scene,preset.modules.caption);
      if (modules.includes('motion')) applyMotionModule(scene,preset.modules.motion);
    }
    if (modules.includes('caption') && presetScope.value === 'all') {
      renditionSettings.captionStyle = {...renditionSettings.captionStyle,...preset.modules.caption};
    }
    for (const name of ['audio','ending','export']) {
      if (modules.includes(name)) renditionSettings[name+'Preset'] = clone(preset.modules[name]);
    }
    if (modules.includes('export')) renditionSettings.format = preset.modules.export.profile === 'review' ? 'review' : 'server';
    render();
    const saved = await save();
    presetStatus.textContent = (saved ? 'Applied and saved. ' : 'Applied in memory. ')+
      'Undo restores the entire operation. Audio targets and ending duration are reference settings.';
  }), button('Save current settings as preset', async () => {
    try {
      const scene = sceneAt();
      const caption = {...scene.captionStyle,size:scene.fontSize*4,align:scene.align,color:scene.textColor || '#FFFFFF',x:scene.x*10.8};
      caption.top = Math.max(0,Math.min(1920,scene.y*19.2-(caption.height ?? 115)/2));
      const modules = {caption};
      if (scene.camera || scene.motion43 || scene.zoom !== 100) {
        const zoom = scene.camera?.zoom || [motionScale43(scene,0),motionScale43(scene,scene.duration)];
        modules.motion = {beats:{opening:{zoom,anchor:scene.camera?.anchor || [.5,.5]}},
          provenance:scene.camera?.provenance || 'Settings from the current scene'};
      }
      for (const name of ['audio','ending','export']) if (renditionSettings[name+'Preset']) modules[name] = renditionSettings[name+'Preset'];
      const item = studioPresets.validate({schema:1,name:presetName.value,modules});
      const id = crypto.randomUUID();
      customPresets()[id] = item;
      renderPresetChoices(id);
      presetStatus.textContent = await save() ? 'Custom preset saved.' : 'Custom preset is in memory only.';
    } catch (error) { presetStatus.textContent = error.message; }
  }), button('Duplicate preset', async () => {
    const item = chosenPreset();
    if (!item) { presetStatus.textContent = 'Choose a preset to duplicate.'; return; }
    const id = crypto.randomUUID();
    customPresets()[id] = studioPresets.validate({...item,name:(item.name+' copy').slice(0,100)});
    renderPresetChoices(id);
    presetStatus.textContent = await save() ? 'Editable copy saved.' : 'Editable copy is in memory only.';
  }), button('Rename custom preset', async () => {
    const item = chosenPreset();
    if (!item || item.approved) { presetStatus.textContent = 'Choose an editable copy to rename.'; return; }
    try {
      customPresets()[presetChoice.value] = studioPresets.validate({...item,name:presetName.value});
      renderPresetChoices();
      presetStatus.textContent = await save() ? 'Preset renamed.' : 'Rename is in memory only.';
    } catch (error) { presetStatus.textContent = error.message; }
  }), button('Restore approved selection', () => {
    const baseline = approvedPresets.find(item => item.revision.startsWith('V26'));
    if (!baseline) { presetStatus.textContent = 'The approved V26 catalog is unavailable.'; return; }
    renderPresetChoices('approved:'+baseline.revision);
    for (const control of Object.values(moduleChecks)) control.checked = true;
    previewPreset();
  }), button('Export preset JSON', () => {
    const item = chosenPreset();
    if (!item) { presetStatus.textContent = 'Choose a preset to export.'; return; }
    const blob = new Blob([JSON.stringify(studioPresets.validate(item),null,2)],{type:'application/json'});
    download('moe-preset-v1.json',blob);
  }));
  const referencePlayer = document.createElement('audio');
  referencePlayer.controls = true;
  referencePlayer.preload = 'none';
  referencePlayer.hidden = true;
  referencePlayer.setAttribute('aria-label','Approved V26 reference mix');
  referencePlayer.onerror = () => { presetStatus.textContent = 'Approved reference mix could not be loaded.'; };
  presetDialog.addEventListener('close',() => referencePlayer.pause());
  presetDialog.append(button('Load approved reference mix',() => {
    referencePlayer.src = endpoint('api/presets/reference-audio/mix');
    referencePlayer.hidden = false;
    presetStatus.textContent = 'Tap Play to audition the reference mix. It will not be inserted.';
  }), referencePlayer, button('Insert approved sound bed',async () => {
    const project = working(), target = edition;
    if (audioFiles.cassette && !confirm('Replace this edition’s music track with the approved sound bed?')) return;
    try {
      const response = await timedFetch(endpoint('api/presets/reference-audio/bed'),{},10000);
      if (!response.ok) throw Error('Approved sound bed is unavailable.');
      const file = new File([await response.blob()],'MOE original sound bed.wav',{type:'audio/wav'});
      await validateAudio(file);
      if (working() !== project || target !== edition) return;
      checkpoint();
      const volume = audioFiles.cassette ? audioTracks.cassette.volume : .35; // Starting audition level, independent of V26.
      loadTrack('cassette',{file,start:t,volume,muted:false});
      libraryRecords.push({id:crypto.randomUUID(),name:file.name,category:'Music',file});
      await save();
      presetStatus.textContent = 'Sound bed inserted. Adjust the audition level against your narration.';
    } catch (error) { presetStatus.textContent = error.message; }
  }));
  presetDialog.append(button('Insert approved spoken signature',async () => {
    await refreshPresetCatalog();
    if (!approvedSignatureAvailable) { presetStatus.textContent = 'The approved signature recording is unavailable.'; return; }
    const project = working(), target = edition;
    try {
      const response = await timedFetch(endpoint('api/presets/signature'),{},10000);
      if (!response.ok) throw Error('Approved signature could not be loaded.');
      const file = new File([await response.blob()],'MOE spoken signature.wav',{type:'audio/wav'});
      await validateAudio(file);
      if (project !== working() || target !== edition) throw Error('The edition changed. Open the target edition and try again.');
      checkpoint();
      loadTrack('signature',{file,start:t,volume:1,muted:false});
      libraryRecords.push({id:crypto.randomUUID(),name:file.name,category:'Spoken signature',file});
      await save();
      presetStatus.textContent = 'Approved spoken signature inserted at the playhead.';
    } catch (error) { presetStatus.textContent = error.message; }
  }));
  presetChoice.onchange = () => renderPresetChoices();
  presetFile.onchange = async () => {
    const file = presetFile.files[0];
    presetFile.value = '';
    if (!file) return;
    try {
      if (file.size > 65536) throw Error('Preset JSON exceeds 64 KiB.');
      const item = studioPresets.validate(JSON.parse(await file.text()));
      const id = crypto.randomUUID();
      customPresets()[id] = item;
      renderPresetChoices(id);
      presetStatus.textContent = await save() ? 'Custom preset imported.' : 'Custom preset is in memory only.';
    } catch (error) { presetStatus.textContent = error.message; }
  };
  const workflow = dialog('Production workflow');
  const launchTool = action => () => { workflow.close(); action(); };
  workflow.append(
    button('1. Import scenes',launchTool(() => directPanel(sheetEntries[0][0]))),
    button('2. Add narration',launchTool(openVS)),
    button('3. Select preset',launchTool(() => {
      renderPresetChoices(); presetDialog.showModal(); refreshPresetCatalog();
    })),
    button('4. Synchronize captions',launchTool(() => {
      autoPanel.open = true;
      directPanel(autoPanel);
    })),
    button('5. Adjust audio',launchTool(() => showMixer('narration'))),
    button('6. Review playback',launchTool(() => { goToTime(0); $('play').click(); })),
    button('7. Export',launchTool(() => $('export').click())),
  );
  menu39.append(button('Production workflow',() => workflow.showModal()));
  menu39.append(button('Preset library', () => {
    if (!ready) return;
    renderPresetChoices();
    presetDialog.showModal();
    refreshPresetCatalog();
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
    try {
      const current = await storage();
      diskVersion = current?.version || 0;
      try {
        recovered = await restoreDevice(current || await storage(undefined,'rc2-current') || await storage(undefined,'library'));
      } catch {
        preservePrior = Boolean(current);
        recovered = await restoreDevice(await storage(undefined,'v050-previous'));
        if (recovered) report.textContent = 'The previous readable device save was recovered.';
      }
    } catch { recoveryStatus.textContent = 'Device storage unavailable.'; }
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
    studioCompositor.loadFont().then(() => paintCaption(true)).catch(() => {
      report.textContent = 'DejaVu Sans is unavailable. Styled captions require the bundled font.';
    });
    ready = true;
    await save();
    refreshMetricool();
    buildMark.textContent = '0.50';
    document.querySelector('.logo').title = 'MOE Studio 0.50 development';
  };
  boot().catch(error => { recoveryStatus.textContent = 'Project recovery failed: '+error.message; });
})();
