const assert = require('node:assert/strict');
const {mkdtemp, readFile, rm, writeFile} = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {chromium, webkit} = require('playwright');

(async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'moe-qa-'));
  const engine = process.env.MOE_WEBKIT ? webkit : chromium;
  const browser = await engine.launch(process.env.MOE_CHROMIUM ? {executablePath:process.env.MOE_CHROMIUM,args:['--no-sandbox']} : {});
  try {
    const clip = process.env.MOE_FIXTURE_VIDEO || path.join(tmp, 'clip.mp4'), tone = path.join(tmp,'tone.wav');
    if (!process.env.MOE_FIXTURE_VIDEO) execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=s=270x480:r=30:d=3','-c:v','libx264','-pix_fmt','yuv420p',clip]);
    if (process.env.MOE_FIXTURE_VIDEO) execFileSync('ffmpeg',['-v','error','-i',clip,'-vn','-t','3',tone]);
    else execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=f=440:d=3',tone]);
    const image = path.join(tmp,'overlay.png');
    execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=c=red:s=100x100','-frames:v','1','-threads','1',image]);
    const page = await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.log('Page error:',error.message); });
    page.on('dialog', dialog => { if (dialog.type() === 'alert') console.log('Browser alert:',dialog.message()); return dialog.accept(); });
    await page.goto(process.env.MOE_URL || 'http://127.0.0.1:3100');
    await page.getByText(process.env.MOE_BUILD || '0.50',{exact:true}).waitFor();
    await page.locator('#media').setInputFiles({name:path.basename(clip),mimeType:'video/mp4',buffer:await readFile(clip)});
    await page.waitForFunction(() => document.querySelector('#visual video')?.readyState >= 2).catch(async error => {
      console.log('Visual import:', await page.evaluate(() => ({recovery:recoveryStatus.textContent,
        state:document.querySelector('#visual video')?.readyState,errors:document.querySelector('#visual video')?.error?.message})));
      throw error;
    });
    await page.locator('#narrationFile').setInputFiles(tone);
    await page.locator('#effectsFile').setInputFiles(tone);
    await page.waitForFunction(() => audioFiles.narration && audioFiles.effects);
    await page.waitForTimeout(450);
    await page.evaluate(() => $('undo').click());
    assert.ok(!await page.evaluate(() => Boolean(audioFiles.effects)));
    await page.evaluate(() => $('redo').click());
    assert.ok(await page.evaluate(() => Boolean(audioFiles.effects)));
    await page.getByText('Stacked layers',{exact:true}).evaluate(element => element.parentElement.open = true);
    await page.getByLabel('Add image layer',{exact:true}).setInputFiles(image);
    await page.waitForFunction(() => scenes[0].layers?.[0]?.kind === 'image');
    await page.getByRole('button',{name:'Add text layer',exact:true}).evaluate(button => button.click());
    await page.waitForFunction(() => scenes[0].layers?.length === 2);
    assert.ok(await page.locator('.studio-visual-layers img').count());
    console.log('PASS full-project media undo/redo and stacked image/text layers');
    const timing = path.join(tmp,'captions.json');
    await writeFile(timing,JSON.stringify([{text:'Exact cue',start:.1,end:.4}]));
    await page.locator('#autoFile').setInputFiles(timing);
    await page.waitForFunction(() => autoWords[0]?.text === 'Exact cue');
    await page.evaluate(() => {
      $('autoMode').value = 'word';
      $('autoMode').dispatchEvent(new Event('change',{bubbles:true}));
      seekAt(.2);
    });
    assert.equal(await page.evaluate(() => autoCaption(t,'fallback')),'Exact cue');
    await page.evaluate(() => {
      phases.children[2].click();
      $('riGuide').value='tt';
      $('riGuide').onchange();
      $('riHookCheck').click();
      $('riCheck').click();
      $('captionCheck44').click();
      $('autoMode').value = 'off';
      $('autoMode').dispatchEvent(new Event('change',{bubbles:true}));
      setSelected(0);
    });
    assert.ok(await page.locator('#riHookResult').textContent());
    assert.ok(await page.locator('#riResults').textContent());
    assert.ok(await page.locator('#captionResults44').textContent());
    console.log('PASS imported narration cues, two-second review, safe guides and Retention Lab diagnostics');


    await page.evaluate(() => {
      $('copy').value = 'Master caption';
      $('copy').dispatchEvent(new Event('input',{bubbles:true}));
      $('posX').value = '47';
      $('posX').dispatchEvent(new Event('change',{bubbles:true}));
      $('motionApply43').click();
      $('duplicate').click();
      seekAt(startOf(selected)+1);
      $('split').click();
      $('undo').click();
      $('redo').click();
      showMixer('effects');
      $('mixVolume').value = '37';
      $('mixVolume').dispatchEvent(new Event('input',{bubbles:true}));
      const start = document.querySelector('.studio-position');
      start.value = '1';
      start.dispatchEvent(new Event('change',{bubbles:true}));
      $('mixDone').click();
    });
    assert.equal(await page.evaluate(() => scenes.length),5);
    assert.equal(await page.evaluate(() => scenes[0].motion43.mode), 'off');
    assert.equal(await page.evaluate(() => scenes[0].x),47);
    assert.equal(await page.evaluate(() => scenes[2].sourceStart),1);
    await page.evaluate(() => document.querySelector('.project-menu summary').click());
    await page.getByRole('button',{name:'Projects & editions'}).click();
    await page.getByLabel('Platform edition').selectOption('tt');
    await page.getByRole('button',{name:'Close',exact:true}).click();
    await page.evaluate(() => document.querySelector('.project-menu summary').click());
    await page.getByRole('button',{name:'Performance',exact:true}).click();
    await page.getByRole('dialog').getByLabel('Views',{exact:true}).fill('7');
    await page.getByLabel('Second-by-second retention (%)').fill('100,84,65');
    await page.getByLabel('Measurement date').evaluate(input => { input.value = '2026-12-03'; });
    await page.getByRole('button',{name:'Save measurement'}).evaluate(button => button.click());
    await page.getByText('Measurement saved.',{exact:true}).waitFor({timeout:5000}).catch(async error => {
      console.log('Performance dialog:', await page.getByRole('dialog').innerText(), errors,
        await page.evaluate(() => ({recovery:recoveryStatus.textContent, value:document.querySelector('dialog[open] input[type=date]')?.value, hash:document.querySelector('dialog[open]').textContent.includes('Unavailable')})));
      throw error;
    });
    if (process.env.MOE_METRICOOL_REPORT) {
      await page.getByLabel('Import a Metricool connector report').setInputFiles(process.env.MOE_METRICOOL_REPORT);
      await page.getByText('Select the matching publication and attach it to this edition.').waitFor();
      await page.getByRole('button',{name:'Attach Metricool measurement'}).click();
      await page.getByText('Metricool measurement attached.').waitFor();
    }
    await page.getByRole('button',{name:'Close',exact:true}).click();
    await page.evaluate(() => {
      $('copy').value = 'TikTok caption';
      $('copy').dispatchEvent(new Event('input',{bubbles:true}));
      $('motionMode43').value='in';
      $('motionApply43').click();
      $('save').click();
    });
    await page.waitForTimeout(500);
    await page.reload();
    await page.getByText(process.env.MOE_BUILD || '0.50',{exact:true}).waitFor();
    assert.equal(await page.evaluate(() => scenes[0].text),'TikTok caption');
    assert.equal(await page.evaluate(() => scenes[0].motion43.mode),'in');
    assert.ok(Math.abs(await page.evaluate(() => audioTracks.effects.volume) - .37) < 1e-6);
    assert.equal(await page.evaluate(() => audioTracks.effects.moeStart),1);
    assert.equal(await page.evaluate(() => scenes[0].layers.length),2);
    assert.ok(await page.evaluate(() => audioFiles.narration.size > 44 && scenes[0].media.includes('video/mp4')));
    await page.evaluate(() => document.querySelector('.project-menu summary').click());
    await page.getByRole('button',{name:'Performance',exact:true}).click();
    await page.getByText(/2s 65%/).waitFor();
    if (process.env.MOE_METRICOOL_REPORT) await page.getByText(/Metricool connector · published/).waitFor();
    await page.getByRole('button',{name:'Close',exact:true}).click();
    console.log('PASS historical analytics and measured retention persisted after reload');
    await page.evaluate(() => document.querySelector('.project-menu summary').click());
    await page.getByRole('button',{name:'Projects & editions'}).click();
    await page.getByLabel('Platform edition').selectOption('master');
    await page.getByRole('button',{name:'Close',exact:true}).click();
    assert.equal(await page.evaluate(() => scenes[0].text),'Master caption');
    await page.evaluate(() => document.querySelector('.project-menu summary').click());
    await page.getByRole('button',{name:'Publication health',exact:true}).click();
    await page.getByLabel('Original or licensed audio and rights holder').fill('QA fixture provenance');
    await page.getByRole('button',{name:'Save records',exact:true}).evaluate(button => button.click());
    await page.getByText(/Internal records saved/).waitFor();
    await page.getByRole('button',{name:'Close',exact:true}).click();
    console.log('PASS edition publication records');
    console.log('PASS import, scene duplication/split/undo/redo, captions, motion, track mix, independent edition and reload');
    await page.evaluate(() => { openVS(); $('vsScript').value='Discipline begins with a decision.'; });
    await page.locator('#moeGenerate').click();
    await page.getByText('Narration ready to audition or insert.').waitFor();
    const mp3 = page.waitForEvent('download');
    await page.getByRole('button',{name:'Download normalized MP3'}).click();
    const mp3Path = path.join(tmp,'voice.mp3');
    await (await mp3).saveAs(mp3Path);
    assert.match(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name','-of','csv',mp3Path]).toString(),/mp3/);
    await page.locator('#moeInsert').click();
    assert.equal(await page.evaluate(() => audioFiles.narration.name),'moe-narration.wav');
    console.log('PASS local narration generation, MP3 conversion and timeline insertion');
    await page.evaluate(() => {
      // Keep the browser export fixture short while retaining a visual cut and audio mix.
      scenes = scenes.slice(0,2);
      scenes.forEach(scene => { scene.duration=.6; scene.fade=true; });
      setSelected(0);
      $('play').click();
    });
    await page.waitForFunction(() => t > .1);
    await page.evaluate(() => pauseTransport30());
    const exported = page.waitForEvent('download', {timeout:90000});
    await page.locator('#export').click();
    const output = path.join(tmp,'export.mp4');
    await (await exported).saveAs(output);
    await page.getByText('Full stream decode passed.', {exact:false}).waitFor();
    const result = JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',output]));
    assert.deepEqual(result.streams.map(s => s.codec_name),['h264','aac']);
    assert.equal(result.streams[0].width,1080);
    assert.equal(result.streams[0].height,1920);
    assert.equal(result.streams[0].avg_frame_rate,'30/1');
    assert.equal(Number(result.format.duration),1.2);
    execFileSync('ffmpeg',['-v','error','-xerror','-i',output,'-f','null','-']);
    const pixel = execFileSync('ffmpeg',['-v','error','-ss','0.2','-i',output,
      '-vf','crop=2:2:460:870,format=rgb24','-frames:v','1','-f','rawvideo','-']);
    assert.ok(pixel[0] > pixel[1] + 30 && pixel[0] > pixel[2] + 30, 'verify exported red visual layer at its configured coordinates');
    await page.getByRole('button',{name:'Close',exact:true}).click();
    console.log('PASS playback and exported 1080×1920 H.264/AAC at 30 fps with full decode');
    await page.evaluate(() => document.querySelector('.project-menu summary').click());
    const backup = page.waitForEvent('download');
    await page.getByRole('button',{name:'Export complete backup'}).click();
    const backupPath = path.join(tmp,'backup.json');
    await (await backup).saveAs(backupPath);
    const mobile = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    mobile.on('pageerror', error => errors.push(error.message));
    await mobile.goto(process.env.MOE_URL || 'http://127.0.0.1:3100');
    await mobile.getByText(process.env.MOE_BUILD || '0.50',{exact:true}).waitFor();
    await mobile.locator('#projectFile').setInputFiles(backupPath);
    await mobile.waitForFunction(() => audioFiles.narration?.name === 'moe-narration.wav');
    assert.equal(await mobile.evaluate(() => scenes[0].layers.length),2);
    assert.equal(await mobile.evaluate(() => scenes[0].text),'Master caption');
    for (const viewport of [{width:390,height:844},{width:844,height:390}]) {
      await mobile.setViewportSize(viewport);
      const stage = await mobile.locator('#stage').boundingBox();
      assert.ok(stage.width > 0 && stage.height > 0 && stage.y + stage.height <= viewport.height);
      assert.ok(await mobile.locator('#play').isVisible());
      assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await mobile.setViewportSize({width:390,height:844});
    await mobile.locator('#play').tap();
    await mobile.waitForFunction(() => t > .08);
    await mobile.locator('#play').tap();
    await mobile.getByRole('button',{name:'Voice Studio',exact:true}).tap();
    assert.ok(await mobile.locator('#moeVoiceStudio').isVisible());
    await mobile.locator('#vsClose').tap();
    assert.deepEqual(errors,[]);
    console.log('PASS complete backup into a fresh touch context; portrait and landscape preview fit; no JavaScript errors');
    await page.evaluate(() => document.querySelector('.project-menu summary').click());
    await page.getByRole('button',{name:'Projects & editions',exact:true}).click();
    await page.getByRole('button',{name:'Recover previous device save as a copy',exact:true}).evaluate(button => button.click());
    await page.getByText('Previous save restored as a separate project.').waitFor();
    assert.match(await page.getByLabel('Project name',{exact:true}).inputValue(),/\(recovered\)$/);
    console.log('PASS previous device revision recovered as a separate project');
    const migration = await browser.newPage();
    const origin = new URL(process.env.MOE_URL || 'http://127.0.0.1:3100').origin;
    await migration.route(origin+'/migration-test',route => route.fulfill({body:'<!doctype html><title>Migration fixture</title>',contentType:'text/html'}));
    await migration.goto(origin+'/migration-test');
    await migration.evaluate(() => new Promise((resolve,reject) => {
      const request = indexedDB.open('moe-studio-release',1);
      request.onupgradeneeded = () => request.result.createObjectStore('workspace');
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('workspace','readwrite');
        const scene = {id:'old-scene',name:'RC1 opening',text:'RC1 saved caption',duration:2,bg:'#181827',
          zoom:100,fontSize:25,x:50,y:65,align:'center',media:null,mediaType:null};
        tx.objectStore('workspace').put({active:'old',projects:{old:{title:'RC1 saved project',
          current:'master',library:[],assets:[],voices:[],editions:{master:{scenes:[scene],audio:{},captions:{}}}}}},'library');
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
      request.onerror = () => reject(request.error);
    }));
    await migration.goto(origin);
    await migration.getByText(process.env.MOE_BUILD || '0.50',{exact:true}).waitFor();
    assert.equal(await migration.evaluate(() => scenes[0].text),'RC1 saved caption');
    assert.ok(await migration.evaluate(() => new Promise(resolve => {
      const req = indexedDB.open('moe-studio-release',1);
      req.onsuccess = () => {
        const tx = req.result.transaction('workspace');
        const old = tx.objectStore('workspace').get('library');
        const current = tx.objectStore('workspace').get('v050-current');
        tx.oncomplete = () => { req.result.close(); resolve(old.result?.active === 'old' && current.result?.schema === 2); };
      };
    })));
    console.log('PASS automatic RC1 device migration with the original recovery key retained');


  } finally {
    await browser.close();
    await rm(tmp,{recursive:true,force:true});
  }
})().catch(error => { console.error(error); process.exitCode=1; });
