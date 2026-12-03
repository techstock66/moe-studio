/* Caption geometry uses the same 1080×1920 drawing surface in preview and export. */
const studioCompositor = (() => {
  const width = 1080, height = 1920, fps = 30;

  function lines(context, text, maxWidth) {
    return String(text).split('\n').flatMap(paragraph => {
      const wrapped = [];
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? line + ' ' + word : word;
        if (line && context.measureText(next).width > maxWidth) {
          wrapped.push(line);
          line = word;
        } else line = next;
      }
      wrapped.push(line);
      return wrapped;
    });
  }

  function paint(canvas, scene, caption) {
    const context = canvas.getContext('2d');
    context.clearRect(0,0,width,height);
    for (const layer of [{...scene, text:caption}, ...(scene.layers || []).filter(item => item.kind === 'text')]) {
      if (!layer.text) continue;
      const size = (layer.fontSize || 25) * 4;
      const max = width * (layer.textWidth || 85) / 100;
      const align = ['left','right'].includes(layer.align) ? layer.align : 'center';
      const x = width * (layer.x ?? 50) / 100 + (align === 'left' ? -max / 2 : align === 'right' ? max / 2 : 0);
      const y = height * (layer.y ?? 65) / 100;
      context.font = (layer.textWeight || 800) + ' ' + size + 'px Arial, sans-serif';
      context.textAlign = align;
      context.textBaseline = 'middle';
      context.fillStyle = layer.textColor || '#ffffff';
      context.shadowColor = '#000';
      context.shadowBlur = 12;
      const wrapped = lines(context, layer.text, max);
      for (const [index, line] of wrapped.entries()) {
        context.fillText(line, x, y + (index - (wrapped.length - 1) / 2) * size * 1.2, max);
      }
    }
  }

  function captionAt(captions, time, fallback) {
    if (!['word','phrase'].includes(captions.mode) || !captions.words.length) return fallback;
    const position = time - captions.offset;
    const index = captions.words.findIndex(word => position >= word.start && position < word.end);
    if (index < 0) return '';
    if (captions.mode === 'word') return captions.words[index].text;
    const start = Math.floor(index / 3) * 3;
    return captions.words.slice(start,start+3).map(word => word.text).join(' ');
  }

  function canvas() {
    const output = document.createElement('canvas');
    output.width = width;
    output.height = height;
    return output;
  }

  async function exportCaptions(state, payload) {
    const surface = canvas(), assets = new Map(), cues = [];
    let frame = 0;
    const captions = state.captions;
    for (const scene of state.scenes) {
      const end = frame + Math.round(scene.duration * fps);
      const boundaries = new Set([frame,end]);
      if (['word','phrase'].includes(captions.mode)) {
        for (const word of captions.words) {
          for (const time of [word.start,word.end]) {
            const boundary = Math.ceil((time + captions.offset) * fps - 1e-7);
            if (boundary > frame && boundary < end) boundaries.add(boundary);
          }
        }
      }
      const sorted = [...boundaries].sort((a,b) => a-b);
      for (let index = 0; index < sorted.length - 1; index++) {
        const start = sorted[index];
        const text = captionAt(captions, start / fps + 1e-8, scene.text);
        const signature = JSON.stringify([scene.id, text]);
        let asset = assets.get(signature);
        if (!asset) {
          if (assets.size >= 350) throw Error('Export supports up to 350 distinct caption states.');
          asset = 'caption'+assets.size;
          assets.set(signature,asset);
          paint(surface,scene,text);
          const blob = await new Promise(resolve => surface.toBlob(resolve,'image/png'));
          if (!blob) throw Error('Caption rasterization failed.');
          payload.append(asset,blob);
        }
        const frames = sorted[index+1] - start;
        if (cues.at(-1)?.asset === asset) cues.at(-1).frames += frames;
        else cues.push({asset,frames});
      }
      frame = end;
    }
    return cues;
  }

  return {canvas, paint, captionAt, exportCaptions};
})();
