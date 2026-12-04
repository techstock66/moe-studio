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

  const fontName = 'MOE DejaVu Sans';
  let fontPromise, fontReady = false;
  function loadFont() {
    if (!fontPromise) {
      const font = new FontFace(fontName, 'url(./DejaVuSans.ttf)', {weight:'400'});
      fontPromise = font.load().then(loaded => { document.fonts.add(loaded); fontReady = true; });
    }
    return fontPromise;
  }

  function frameStyle(scene, localFrame) {
    const style = scene.captionStyle || {};
    const length = Math.round(scene.duration*fps);
    const enter = Math.max(0,style.enter || 0), exit = Math.max(0,style.exit || 0);
    const start = enter ? Math.min(1,(localFrame+1)/enter) : 1;
    const end = exit ? Math.min(1,(length-localFrame)/exit) : 1;
    return Math.max(0,Math.min(start,end));
  }

  function paintStyled(context, scene, caption, frame) {
    const style = scene.captionStyle;
    if (style.font === 'dejavu' && !fontReady) return null;
    const size = (scene.fontSize || 25)*4;
    const max = width * (scene.textWidth || 85)/100;
    const centerX = (scene.x ?? 50)*10.8;
    const centerY = (scene.y ?? 65)*19.2;
    const rowHeight = size*1.2 + (style.spacing || 0);
    const align = scene.align || 'center';
    context.save();
    context.globalAlpha = frameStyle(scene,frame);
    context.font = style.font === 'dejavu' ? '400 '+size+'px "'+fontName+'"' : (scene.textWeight || 800)+' '+size+'px Arial, sans-serif';
    const rows = lines(context,caption,max);
    const selected = new Set(scene.goldWords || []);
    const tokens = text => text.trim().toLocaleLowerCase().split(/\s+/).map(word => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,''));
    const authored = tokens(scene.text || ''), visible = tokens(caption);
    const matchingOffsets = authored.flatMap((_,index) => visible.every((word,i) => word === authored[index+i]) ? [index] : []);
    const tokenOffset = caption === scene.text ? 0 : matchingOffsets.length === 1 ? matchingOffsets[0] : -1;
    const top = centerY - (style.height ?? 115)/2;
    const origin = Number.isFinite(style.originOffset) ? top + style.originOffset : centerY-(rows.length-1)*rowHeight/2;
    context.textAlign = 'left';
    context.textBaseline = Number.isFinite(style.originOffset) ? 'top' : 'middle';
    context.strokeStyle = style.outline || '#0f0f0f';
    context.lineWidth = style.strokeWidth || 1;
    let previousWords = 0, left = width, right = 0;
    for (const [rowIndex,line] of rows.entries()) {
      const measured = context.measureText(line).width;
      const scale = measured > max ? max/measured : 1;
      const rowWidth = measured*scale;
      const x0 = align === 'left' ? centerX-max/2 : align === 'right' ? centerX+max/2-rowWidth : centerX-rowWidth/2;
      left = Math.min(left,x0);
      right = Math.max(right,x0+rowWidth);
      context.save();
      context.translate(x0,origin+rowIndex*rowHeight);
      context.scale(scale,1);
      let x = 0;
      for (const [index,word] of line.split(' ').entries()) {
        const token = previousWords+index;
        const gold = tokenOffset >= 0 && selected.has(token+tokenOffset);
        const onset = tokenOffset >= 0 ? scene.goldOnsets?.[token+tokenOffset] : undefined;
        const before = context.globalAlpha;
        if (gold && style.reveal && Number.isFinite(onset)) {
          const progress = Math.max(0,Math.min(1,(frame-onset+1)/style.reveal));
          context.globalAlpha *= progress*progress*(3-2*progress);
        }
        context.fillStyle = gold ? style.emphasis || '#D9B66B' : scene.textColor || style.color || '#FFFFFF';
        if (style.strokeWidth) context.strokeText(word,x,0);
        context.fillText(word,x,0);
        context.globalAlpha = before;
        x += context.measureText(word+' ').width;
      }
      previousWords += line ? line.split(' ').length : 0;
      context.restore();
    }
    context.restore();
    return {left,right,top:Math.min(top,origin-size/2),bottom:Math.max(top+(style.height ?? 115),origin+(rows.length-.5)*rowHeight)};
  }

  function paint(canvas, scene, caption, frame = 0) {
    const context = canvas.getContext('2d');
    context.clearRect(0,0,width,height);
    let bounds;
    if (scene.captionStyle && caption) bounds = paintStyled(context,scene,caption,frame);
    const layers = scene.captionStyle ? scene.layers || [] : [{...scene,text:caption,kind:'text'},...(scene.layers || [])];
    for (const layer of layers.filter(item => item.kind === 'text')) {
      if (!layer.text) continue;
      const size = (layer.fontSize || 25) * 4;
      const max = width * (layer.textWidth || 85) / 100;
      const align = ['left','right'].includes(layer.align) ? layer.align : 'center';
      const x = width * (layer.x ?? 50) / 100 + (align === 'left' ? -max / 2 : align === 'right' ? max / 2 : 0);
      const y = height * (layer.y ?? 65) / 100;
      context.save();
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
      context.restore();
    }
    return bounds;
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
    if (state.scenes.some(scene => scene.captionStyle?.font === 'dejavu')) await loadFont();
    const surface = canvas(), assets = new Map(), cues = [];
    let frame = 0;
    const captions = state.captions;
    for (const scene of state.scenes) {
      const end = frame + Math.round(scene.duration * fps);
      const boundaries = new Set([frame,end]);
      const style = scene.captionStyle || {};
      for (let i=1; i<(style.enter || 0) && frame+i<end; i++) boundaries.add(frame+i);
      for (let i=1; i<=(style.exit || 0) && end-i>frame; i++) boundaries.add(end-i);
      for (const onset of Object.values(scene.goldOnsets || {})) {
        for (let i=0; i<(style.reveal || 0); i++) {
          const target = frame+onset+i;
          if (target > frame && target < end) boundaries.add(target);
        }
      }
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
        const local = start-frame;
        const alpha = frameStyle(scene,local);
        const reveals = Object.values(scene.goldOnsets || {}).map(onset => Math.max(0,Math.min(style.reveal || 0,local-onset+1)));
        const signature = JSON.stringify([scene.id,text,alpha,reveals]);
        let asset = assets.get(signature);
        if (!asset) {
          if (assets.size >= 350) throw Error('Export supports up to 350 distinct caption states.');
          asset = 'caption'+assets.size;
          assets.set(signature,asset);
          paint(surface,scene,text,local);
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

  return {canvas, paint, captionAt, exportCaptions, loadFont};
})();
