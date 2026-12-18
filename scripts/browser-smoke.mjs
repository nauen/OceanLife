import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_EXECUTABLE ? {executablePath:process.env.BROWSER_EXECUTABLE}:{}),
  args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());else if(message.text().startsWith('Static reef batches'))console.log(message.text());});
  // Serve the production build directly to Playwright without a network server.
  await page.route('http://ocean.test/**',async route=>{
    const pathname=new URL(route.request().url()).pathname;
    const filename=pathname==='/'?'index.html':pathname.slice(1);
    const contentType=filename.endsWith('.js')?'application/javascript':filename.endsWith('.css')?'text/css':'text/html';
    try{await route.fulfill({body:await readFile('dist/'+filename),contentType});}
    catch{await route.fulfill({status:404});}
  });
  await page.goto('http://ocean.test/');
  await page.locator('#begin').click();
  await page.waitForFunction(()=>document.querySelector('#age')?.textContent.includes('JUVENILE'));
  await mkdir('artifacts',{recursive:true});
  await page.screenshot({path:'artifacts/reef-start.png'});
  const before=await page.locator('#depth').innerText();
  await page.keyboard.down('ArrowDown');
  await page.waitForFunction(depth=>document.querySelector('#depth').textContent!==depth,before,{timeout:15000});
  await page.keyboard.up('ArrowDown');
  const after=await page.locator('#depth').innerText();
  assert.ok(parseFloat(after.replace('DEPTH ',''))>parseFloat(before.replace('DEPTH ','')));
  await page.keyboard.press('KeyE');
  await page.waitForFunction(()=>document.querySelector('#lifeStatus').textContent.length>0,undefined,{timeout:15000});
  assert.match(await page.locator('#lifeStatus').innerText(),/Need a mature/);
  await page.waitForFunction(()=>Number(document.querySelector('#events').textContent.split(' ')[0])>0,undefined,{timeout:90000});
  const metrics=await page.evaluate(()=>new Promise(resolve=>{
    let frames=0;const start=performance.now();
    function frame(t){frames++;if(t-start>=2000)resolve({fps:Math.round(frames*1000/(t-start)*10)/10});else requestAnimationFrame(frame);}
    requestAnimationFrame(frame);
  }));
  await page.screenshot({path:'artifacts/reef-lifecycle.png'});
  assert.deepEqual(errors,[]);
  console.log({before,after,population:await page.locator('#population').innerText(),events:await page.locator('#events').innerText(),softwareRenderFPS:metrics.fps,errors});
}finally{await browser.close();}
