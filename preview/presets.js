/* Versioned, asset-free preset documents. Approved documents arrive from the private catalog. */
const studioPresets = (() => {
  const names = ['caption','motion','audio','ending','export'];
  const numeric = {
    size:[12,260], top:[0,1920], height:[30,1920], x:[0,1080], enter:[0,30], exit:[0,30],
    reveal:[0,30], strokeWidth:[0,20], spacing:[0,30], originOffset:[-1920,1920], lufs:[-70,0], peak:[-30,0], duration:[.5,30],
  };
  const fields = {
    caption:['font','size','color','emphasis','outline','strokeWidth','align','top','height','x','enter','exit','spacing','reveal','originOffset'],
    motion:['beats','provenance'], audio:['lufs','peak'], ending:['duration'], export:['profile'],
  };
  function fail() { throw Error('Invalid preset schema or module settings.'); }
  function range(value, low, high) {
    if (!Number.isFinite(value) || value < low || value > high) fail();
    return value;
  }
  function beats(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail();
    return Object.fromEntries(Object.entries(value).map(([key,beat]) => {
      if (!['opening','phone','decision','notebook'].includes(key) ||
          !beat || !Array.isArray(beat.zoom) || !Array.isArray(beat.anchor) ||
          beat.zoom.length !== 2 || beat.anchor.length !== 2) fail();
      return [key,{zoom:beat.zoom.map(n=>range(n,1,2.5)),anchor:beat.anchor.map(n=>range(n,0,1))}];
    }));
  }
  function validate(raw) {
    if (!raw || raw.schema !== 1 || typeof raw.name !== 'string' || !raw.name.trim() ||
        raw.name.length > 100 || !raw.modules || typeof raw.modules !== 'object') fail();
    const modules = {};
    for (const [name, settings] of Object.entries(raw.modules)) {
      if (!names.includes(name) || !settings || typeof settings !== 'object' || Array.isArray(settings)) fail();
      const entries = Object.entries(settings);
      if (!entries.length) fail();
      modules[name] = Object.fromEntries(entries.map(([key,value]) => {
        if (!fields[name].includes(key)) fail();
        if (Object.hasOwn(numeric,key)) range(value,...numeric[key]);
        else if (key === 'beats') value = beats(value);
        else if (['color','outline','emphasis'].includes(key) && !/^#[0-9a-f]{6}$/i.test(value)) fail();
        else if (key === 'font' && value !== 'dejavu') fail();
        else if (key === 'align' && !['left','center','right'].includes(value)) fail();
        else if (key === 'profile' && !['master','review'].includes(value)) fail();
        else if (key === 'provenance' && (typeof value !== 'string' || value.length > 500)) fail();
        return [key,value];
      }));
    }
    if (!Object.keys(modules).length) fail();
    return {schema:1,name:raw.name.trim(),modules};
  }
  return {names,validate};
})();
