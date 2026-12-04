const assert = require('node:assert/strict');
const {mkdtemp,readFile,rm} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {execFileSync} = require('node:child_process');
const {chromium,webkit} = require('playwright');

(async () => {
  const root = await mkdtemp(join(tmpdir(),'moe-presets-'));
  const engine = process.env.MOE_WEBKIT ? webkit : chromium;
  const browser = await engine.launch(process.env.MOE_CHROMIUM ? {executablePath:process.env.MOE_CHROMIUM,args:['--no-sandbox']} : {});
  try {
    const config = {viewport:{width:393,height:820},isMobile:true,hasTouch:true,acceptDownloads:true};
    const page = await browser.newPage(config);
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    page.on('dialog', dialog => { if (dialog.type()==='alert') console.log('Studio alert:',dialog.message()); return dialog.accept(); });
    const url = process.env.MOE_URL || 'http://127.0.0.1:3000';
    await page.goto(url);
    await page.getByText('0.50',{exact:true}).waitFor();

    const dialog = page.getByRole('dialog',{name:'Preset library'});
    const open = async () => {
      await page.locator('.project-menu summary').tap();
      await page.getByRole('button',{name:'Preset library',exact:true}).tap();
      await dialog.getByRole('option',{name:/MOE Signature 01/}).waitFor({state:'attached'});
    };
    const close = () => dialog.getByRole('button',{name:'Close',exact:true}).tap();
    const command = name => dialog.getByRole('button',{name,exact:true}).evaluate(button => button.click());
    await open();
    const choice = dialog.getByLabel('Preset',{exact:true});
    await choice.selectOption('approved:V26-LOCK-1');
    await command('Apply preset');
    await dialog.getByText('Preview this selection before applying.').waitFor();
    await dialog.getByLabel('Motion',{exact:true}).uncheck();
    await command('Preview preset');
    await dialog.getByText(/Previewed caption/).waitFor();
    if (process.env.MOE_SCREENSHOT_DIR) {
      await dialog.locator('canvas').scrollIntoViewIfNeeded();
      await page.screenshot({path:join(process.env.MOE_SCREENSHOT_DIR,'preset-library.png'),animations:'disabled'});
    }
    await command('Apply preset');
    await dialog.getByText(/Applied and saved/).waitFor();
    assert.deepEqual(await page.evaluate(() => ({
      text:scenes[0].text,size:scenes[0].fontSize*4,top:scenes[0].captionStyle.top,zoom:scenes[0].camera,
      second:scenes[1].captionStyle
    })),{text:'MIND OVER EMOTION',size:68,top:1630,zoom:undefined,second:undefined});
    await close();
    await page.locator('#undo').tap();
    await page.waitForFunction(() => !scenes[0].captionStyle);
    await page.locator('#redo').tap();
    await page.waitForFunction(() => scenes[0].captionStyle?.top === 1630);
    await open();
    await choice.selectOption('approved:V26-LOCK-1');
    await command('Rename custom preset');
    await dialog.getByText('Choose an editable copy to rename.').waitFor();
    await command('Duplicate preset');
    await dialog.getByText('Editable copy saved.').waitFor();
    await dialog.getByLabel('Custom preset name').fill('QA alternate');
    await command('Rename custom preset');
    await dialog.getByText('Preset renamed.').waitFor();
    await dialog.getByLabel('Import preset JSON').setInputFiles({
      name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{ "schema": 999 }'),
    });
    await dialog.getByText('Invalid preset schema or module settings.').waitFor();
    await dialog.getByLabel('Import preset JSON').setInputFiles({
      name:'valid.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({schema:1,name:'QA review preset',approved:true,modules:{export:{profile:'review'}}})),
    });
    await dialog.getByText('Custom preset imported.').waitFor();
    assert.ok(await dialog.getByRole('option',{name:'QA review preset',exact:true}).count());
    await command('Restore approved selection');
    await dialog.getByText(/Previewed caption/).waitFor();
    await dialog.getByLabel('Apply to').selectOption('all');
    await command('Preview preset');
    await command('Apply preset');
    await dialog.getByText(/Applied and saved/).waitFor();
    assert.ok(await page.evaluate(() => scenes.every(scene => scene.captionStyle?.top === 1630 && scene.camera?.zoom.length === 2)));
    await command('Insert approved spoken signature');
    await dialog.getByText('Approved spoken signature inserted at the playhead.').waitFor();
    await close();
    console.log('PASS private approved catalog, selective scene and whole production application, immutable baseline, undo/redo, import validation');

    const source = process.env.MOE_FIXTURE_VIDEO;
    if (source) {
      await page.locator('#media').setInputFiles({name:'footage.mp4',mimeType:'video/mp4',buffer:await readFile(source)});
      await page.waitForFunction(() => scenes[0].mediaType === 'video');
      assert.ok(await page.evaluate(() => scenes[0].captionStyle.top === 1630 && scenes[0].camera.zoom[0] > 1));
    }
    const actual = process.env.MOE_APPROVED_AUDIO;
    const narration = actual ? await readFile(actual) : await readFile('/tmp/moe-qa/tone.wav');
    await page.locator('#narrationFile').setInputFiles({name:actual?'replacement.mp3':'replacement.wav',mimeType:actual?'audio/mpeg':'audio/wav',buffer:narration});
    await page.waitForFunction(() => audioFiles.narration?.name.startsWith('replacement'));
    assert.equal(await page.evaluate(() => audioFiles.signature.name),'MOE spoken signature.wav');
    await page.evaluate(() => {
      $('copy').value='Private production sample';
      $('copy').dispatchEvent(new Event('input',{bubbles:true}));
      openSheet(document.querySelector('aside.right'));
      document.querySelector('aside.right details').open=true;
    });
    const styling = page.locator('details').filter({has:page.getByText('Caption styling and emphasis',{exact:true})});
    await styling.evaluate(element => element.open=true);
    await styling.getByRole('button',{name:'production',exact:true}).evaluate(button => button.click());
    const palette = await page.evaluate(async () => {
      await studioCompositor.loadFont();
      const scene = scenes[selected], surface = studioCompositor.canvas();
      studioCompositor.paint(surface,scene,scene.text,15);
      const ctx = surface.getContext('2d'), first = ctx.getImageData(0,1570,1080,190).data;
      scene.camera.zoom = [1.2,1.6];
      studioCompositor.paint(surface,scene,scene.text,15);
      const second = ctx.getImageData(0,1570,1080,190).data;
      let gold=0,differences=0;
      for (let i=0;i<first.length;i+=4) {
        if (first[i]===217 && first[i+1]===182 && first[i+2]===107 && first[i+3]>200) gold++;
        if (first[i]!==second[i] || first[i+1]!==second[i+1] || first[i+2]!==second[i+2] || first[i+3]!==second[i+3]) differences++;
      }
      return {gold,differences};
    });
    assert.ok(palette.gold > 10);
    assert.equal(palette.differences,0);
    await page.evaluate(() => closeSheet());
    await open();
    await choice.selectOption('approved:V28-LOCK-1');
    await command('Preview preset');
    await dialog.getByText(/Previewed caption/).waitFor();
    await command('Apply preset');
    await dialog.getByText(/Applied and saved/).waitFor();
    await close();
    const reveal = await page.evaluate(() => {
      const scene = scenes[selected], canvas = studioCompositor.canvas();
      scene.goldOnsets = {1:10};
      function goldAt(frame) {
        studioCompositor.paint(canvas,scene,scene.text,frame);
        const pixels = canvas.getContext('2d').getImageData(0,1570,1080,190).data;
        let count=0;
        for (let i=0;i<pixels.length;i+=4) {
          if (pixels[i]===217 && pixels[i+1]===182 && pixels[i+2]===107 && pixels[i+3]>200) count++;
        }
        return count;
      }
      return [scene.captionStyle.reveal,goldAt(9),goldAt(17)];
    });
    assert.equal(reveal[0],8);
    assert.equal(reveal[1],0);
    assert.ok(reveal[2]>10);

    if (process.env.MOE_SCREENSHOT_DIR) {
      await page.evaluate(() => {
        openSheet(document.querySelector('aside.right'));
        [...document.querySelectorAll('aside.right details')].find(el=>el.querySelector('summary')?.textContent.includes('Caption styling')).open = true;
      });
      await page.screenshot({path:join(process.env.MOE_SCREENSHOT_DIR,'caption-editor.png'),animations:'disabled'});
    }
    await page.evaluate(() => { closeSheet(); $('save').click(); });
    await page.waitForTimeout(600);
    await page.reload();
    await page.getByText('0.50',{exact:true}).waitFor();
    assert.equal(await page.evaluate(() => audioFiles.signature.name),'MOE spoken signature.wav');
    await open();
    assert.ok(await dialog.getByRole('option',{name:'QA alternate',exact:true}).count());
    await close();
    console.log('PASS gold pixel output, screen-space typography, footage replacement, signature isolation, and preset recovery');

    await page.evaluate(() => { scenes = scenes.slice(0,1); scenes[0].duration=2.5; setSelected(0); });
    async function exportAs(profile) {
      await page.locator('.project-menu summary').tap();
      await page.getByRole('button',{name:'Projects & editions',exact:true}).tap();
      await page.getByLabel('Export format').selectOption(profile);
      await page.getByRole('dialog',{name:'Projects and editions'}).getByRole('button',{name:'Close',exact:true}).tap();
      const [file] = await Promise.all([page.waitForEvent('download',{timeout:90000}),page.locator('#export').tap()]);
      const path = join(root,profile+'.mp4');
      await file.saveAs(path);
      const result = JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',path]));
      execFileSync('ffmpeg',['-v','error','-xerror','-i',path,'-f','null','-']);
      const video=result.streams[0], audio=result.streams[1];
      assert.equal(video.codec_name,'h264');
      assert.equal(video.profile,profile==='review'?'Main':'High');
      assert.equal(video.width,profile==='review'?720:1080);
      assert.equal(video.height,profile==='review'?1280:1920);
      assert.equal(video.avg_frame_rate,'30/1');
      assert.equal(video.pix_fmt,'yuv420p');
      assert.equal(video.nb_frames,'75');
      assert.equal(audio.codec_name,'aac');
      assert.equal(audio.sample_rate,'44100');
      assert.equal(Number(result.format.duration),2.5);
      const bytes=await readFile(path);
      assert.ok(bytes.indexOf('moov') > 0 && bytes.indexOf('moov') < bytes.indexOf('mdat'));
      const inspector=page.getByRole('dialog',{name:/Media and export inspector/});
      await inspector.getByText(/Spoken signature track in mix: Yes \(full\)/).waitFor();
      if (process.env.MOE_SCREENSHOT_DIR && profile === 'server') {
        await page.screenshot({path:join(process.env.MOE_SCREENSHOT_DIR,'verified-export.png'),animations:'disabled'});
      }
      await inspector.getByRole('button',{name:'Close',exact:true}).tap();
    }
    await exportAs('server');
    await exportAs('review');
    assert.deepEqual(errors,[]);
    console.log('PASS independently probed and decoded master and iPhone review exports with the signature track and measured audio');
  } finally {
    await browser.close();
    await rm(root,{recursive:true,force:true});
  }
})().catch(error => { console.error(error); process.exitCode=1; });
