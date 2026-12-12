const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {chromium} = require('playwright');

(async () => {
  const port = process.env.SMOKE_PORT ?? '47391';
  const base = 'http://127.0.0.1:' + port;
  const server = spawn('python3', ['-m','http.server',port,'--bind','127.0.0.1'],{stdio:'ignore'});
  let browser;
  try {
    let ready = false;
    for(let i=0;i<30;i++){
      try {ready = (await fetch(base)).ok;} catch {}
      if(ready) break;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    assert.ok(ready,'static server should start');
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
    const page = await browser.newPage({viewport:{width:1400,height:1000}});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(base);
    await page.getByRole('status').getByText('Synthetic demo',{exact:false}).waitFor();
    assert.equal(await page.locator('tbody tr').count(),10);
    if (process.env.SCREENSHOT_PATH) await page.screenshot({path:process.env.SCREENSHOT_PATH});
    await page.getByRole('button',{name:'Next',exact:true}).click();
    assert.equal(await page.locator('#page').innerText(),'Page 2 of 2');
    await page.getByRole('searchbox').fill('brain');
    assert.ok(await page.locator('tbody tr').count() > 0);
    assert.ok(await page.locator('tbody tr').count() < 10);
    for(const term of ['D01','curiosity gap','heart']){
      await page.getByRole('searchbox').fill(term);
      assert.ok(await page.locator('tbody tr').count()>0);
    }
    await page.locator('#dimension').selectOption('seconds');
    assert.match(await page.locator('#groups').innerText(),/seconds/);
    await page.locator('#file').setInputFiles({name:'Studio.csv',mimeType:'text/csv',buffer:Buffer.from('Content,Video title,Views,Subscribers,Duration\nTotal,,200,3,\nz,A title,200,3,40')});
    await page.getByRole('status').getByText('Studio.csv',{exact:false}).waitFor();
    assert.match(await page.locator('#metrics').innerText(),/15/);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button',{name:'Export filtered CSV'}).click();
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(),'shorts-lab-filtered.csv');
    await page.locator('#file').setInputFiles({name:'Bad.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Views\n2025-01-01,3')});
    await page.getByRole('status').getByText('Import failed',{exact:false}).waitFor();
    assert.match(await page.locator('tbody').innerText(),/A title/);
    await page.setViewportSize({width:375,height:800});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= 375), 'page must not overflow on mobile');
    assert.deepEqual(errors,[]);
    console.log('Chromium smoke passed: demo, pagination, filtering, grouping, import, export, bad-file recovery, mobile width.');
  } finally { await browser?.close(); server.kill(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
