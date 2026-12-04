const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const {chromium, webkit} = require('playwright');

const url = process.env.MOE_URL || 'http://127.0.0.1:3000';
const viewport = {width:393,height:750};
const browserType = process.env.MOE_WEBKIT ? webkit : chromium;

(async () => {
  const browser = await browserType.launch(process.env.MOE_CHROMIUM
    ? {executablePath:process.env.MOE_CHROMIUM, args:['--no-sandbox']} : {});
  try {
    const page = await browser.newPage({viewport,isMobile:true,hasTouch:true,acceptDownloads:true});
    const errors = [];
    const alerts = [];
    let cancelNext = false;
    page.on('pageerror',error => errors.push(error.message));
    page.on('dialog',async dialog => {
      if (dialog.type() === 'alert') alerts.push(dialog.message());
      if (cancelNext) { cancelNext = false; await dialog.dismiss(); }
      else await dialog.accept();
    });
    await page.goto(url);
    await page.getByText(process.env.MOE_BUILD || '0.50',{exact:true}).waitFor();

    async function tap(locator) {
      await locator.scrollIntoViewIfNeeded({timeout:5000});
      assert.ok(await locator.evaluate(control => {
        const rect = control.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
        return hit && control.contains(hit);
      }), 'touch target receives the center hit: '+locator);
      await locator.tap({timeout:5000});
    }
    async function choose(locator, files) {
      const [chooser] = await Promise.all([
        page.waitForEvent('filechooser',{timeout:6000}),
        tap(locator),
      ]);
      await chooser.setFiles(files);
    }
    const tone = {name:'narration.wav',mimeType:'audio/wav',buffer:await readFile(process.env.MOE_AUDIO || '/tmp/moe-qa/tone.wav')};
    const fixture = {name:'silence.mp4',mimeType:'video/mp4',buffer:await readFile(process.env.MOE_FIXTURE_VIDEO || '/tmp/moe-official-rc2/silence.mp4')};

    const next = page.getByRole('button',{name:'Next frame'});
    const previous = page.getByRole('button',{name:'Previous frame'});
    await tap(next);
    assert.equal(await page.evaluate(() => Math.round(t*30)),1);
    await tap(next);
    assert.match(await page.locator('#clock').textContent(),/^0:00:02/);
    await tap(previous);
    assert.match(await page.locator('#clock').textContent(),/^0:00:01/);
    await tap(previous);
    await tap(previous);
    assert.equal(await page.evaluate(() => t),0);

    await tap(page.getByRole('button',{name:'Scenes',exact:true}).filter({visible:true}));
    await page.locator('#mobilePanelHost aside.left').waitFor();
    await choose(page.locator('#media'),fixture);
    await page.waitForFunction(() => scenes[0].mediaType === 'video' && videoEl?.readyState >= 2);
    await tap(page.locator('#mobilePanelHost aside.left .sheet-done'));
    await tap(next);
    await page.waitForFunction(() => Math.abs(videoEl.currentTime-1/30) < .02);
    await tap(previous);
    await page.waitForFunction(() => videoEl.currentTime < .015);
    console.log('PASS frame taps update timecode, playhead and decoded video position; scene icon imports a real video');

    await choose(page.getByLabel('Import narration from track icon'),tone);
    await page.getByText('Narration imported: narration.wav',{exact:true}).waitFor();
    await tap(page.getByRole('button',{name:'Narration',exact:true}).filter({visible:true}));
    assert.equal(await page.locator('#mixTitle').textContent(),'Narration');
    await tap(page.locator('#mixMute'));
    assert.ok(await page.evaluate(() => audioTracks.narration.muted));
    await tap(page.locator('#mixMute'));
    await choose(page.getByLabel('Choose replacement audio'),{...tone,name:'replacement.wav'});
    await page.waitForFunction(() => audioFiles.narration?.name === 'replacement.wav');
    await tap(page.locator('#mobilePanelHost .moe-sheet').filter({has:page.locator('#studio-mixer-status')}).locator('.sheet-done'));

    await choose(page.getByLabel('Add music',{exact:true}),{...tone,name:'music.wav'});
    await page.waitForFunction(() => audioFiles.cassette?.name === 'music.wav');
    await tap(page.getByRole('button',{name:'Music',exact:true}).filter({visible:true}));
    assert.equal(await page.locator('#mixTitle').textContent(),'Music');
    await tap(page.locator('#mobilePanelHost .moe-sheet').filter({has:page.locator('#studio-mixer-status')}).locator('.sheet-done'));
    await choose(page.getByLabel('Add sound effects',{exact:true}),{...tone,name:'effects.wav'});
    await page.waitForFunction(() => audioFiles.effects?.name === 'effects.wav');
    await tap(page.getByRole('button',{name:'Sound effects',exact:true}).filter({visible:true}));
    assert.equal(await page.locator('#mixTitle').textContent(),'Sound effects');
    cancelNext = true;
    await tap(page.locator('#mixRemove'));
    assert.ok(await page.evaluate(() => Boolean(audioFiles.effects)));
    assert.ok(await page.locator('#mixRemove').isVisible());
    await tap(page.locator('#mixRemove'));
    await page.waitForFunction(() => !audioFiles.effects);
    console.log('PASS native audio pickers through rail and +, real WAV import, mixer mute/replacement/removal');

    await tap(page.locator('.project-menu > summary'));
    await tap(page.getByRole('button',{name:'Asset library',exact:true}));
    const library = page.getByRole('dialog',{name:'Production asset library'});
    await library.getByLabel('Category').selectOption('MOE Girl reference');
    const picker = library.getByLabel('Import a file');
    assert.equal(await picker.getAttribute('accept'),'image/*');
    await choose(picker,{name:'test-reference.png',mimeType:'image/png',
      buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jL8sAAAAASUVORK5CYII=','base64')});
    await library.getByText('test-reference.png added to the library.',{exact:true}).waitFor();
    const [download] = await Promise.all([page.waitForEvent('download'),tap(library.getByRole('button',{name:'Download',exact:true}).last())]);
    assert.equal(download.suggestedFilename(),'test-reference.png');
    await tap(library.getByRole('button',{name:'Close',exact:true}));
    await page.reload();
    await page.getByText(process.env.MOE_BUILD || '0.50',{exact:true}).waitFor();
    assert.equal(await page.evaluate(() => audioFiles.cassette?.name),'music.wav');
    await tap(page.locator('.project-menu > summary'));
    await tap(page.getByRole('button',{name:'Asset library',exact:true}));
    await library.getByText('MOE Girl reference · test-reference.png',{exact:true}).waitFor();
    await tap(library.getByRole('button',{name:'Close',exact:true}));
    console.log('PASS native library chooser, category file filter, download, dismissal and persisted reference');

    await tap(page.getByRole('button',{name:'Edit',exact:true}));
    const edit = page.locator('#mobilePanelHost .timeline-options').filter({has:page.locator('#split')});
    await tap(edit.locator('#snap'));
    assert.equal(await edit.locator('#snap').getAttribute('aria-pressed'),'false');
    await tap(edit.locator('.sheet-done'));
    await tap(page.getByRole('button',{name:'Scenes',exact:true}).filter({visible:true}));
    await tap(page.locator('#duplicate'));
    assert.equal(await page.evaluate(() => scenes.length),4);
    await tap(page.locator('#mobilePanelHost aside.left .sheet-done'));
    await tap(page.getByRole('button',{name:'Undo',exact:true}));
    await page.waitForFunction(() => scenes.length === 3);
    await tap(page.getByRole('button',{name:'Redo',exact:true}));
    await page.waitForFunction(() => scenes.length === 4);
    await tap(page.locator('.mobile-dock').getByRole('button',{name:'Text',exact:true}));
    await tap(page.locator('.mobile-dock').getByRole('button',{name:'Edit text',exact:true}));
    await page.locator('#copy').fill('Touch caption');
    await tap(page.locator('#centerText'));
    assert.equal(await page.evaluate(() => scenes[selected].text),'Touch caption');
    assert.equal(await page.evaluate(() => scenes[selected].y),50);
    await tap(page.locator('#mobilePanelHost aside.right .sheet-done'));
    await tap(page.getByRole('button',{name:'Voice Studio',exact:true}));
    await choose(page.locator('#moeVoiceStudio input[type=file]'),{...tone,name:'voice-import.wav'});
    await page.waitForFunction(() => audioFiles.narration?.name === 'voice-import.wav');
    await tap(page.locator('#vsClose'));
    await tap(page.getByRole('button',{name:'Retention Lab',exact:true}));
    await tap(page.locator('.mobile-dock').getByRole('button',{name:'Hook',exact:true}));
    await tap(page.getByRole('button',{name:'2s · Review',exact:true}));
    assert.equal(await page.evaluate(() => t),2);
    await tap(page.locator('#play'));
    await page.waitForFunction(() => t > 2.1);
    await tap(page.locator('#play'));
    assert.equal(await page.evaluate(() => playing),false);
    console.log('PASS edit, undo/redo, caption editing, Voice Studio native import, Retention Lab checkpoint and playback');
    await tap(page.locator('.project-menu > summary'));
    await choose(page.getByLabel('Import project backup',{exact:true}),[]);
    assert.equal(await page.evaluate(() => scenes.length),4);
    await tap(page.locator('.project-menu > summary'));


    for (const size of [{width:932,height:390},viewport]) {
      await page.setViewportSize(size);
      const before = await page.evaluate(() => Math.round(t*30));
      await tap(next);
      assert.equal(await page.evaluate(() => Math.round(t*30)),before+1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(alerts,[]);
    console.log('PASS touch viewport rotation, no intercepted hits, JavaScript errors or unexpected alerts');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
