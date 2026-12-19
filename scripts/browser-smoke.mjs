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
  await page.goto('http://ocean.test/?profile=1');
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
  console.log({before,after,population:await page.locator('#population').innerText(),events:await page.locator('#events').innerText(),softwareRenderFPS:metrics.fps,renderInfo:await page.evaluate(()=>window.oceanProfile),errors});
  // Play the other archetypes, including surfacing and sensory controls.
  for(const [id,title] of [['shark','REEF SHARK'],['dolphin','BOTTLENOSE DOLPHIN']]){
    await page.reload();
    await page.locator('input[value="'+id+'"]').check();
    await page.locator('#begin').click();
    await page.waitForFunction(title=>document.querySelector('#species').textContent===title,title);
    await page.waitForFunction(()=>document.querySelector('#age').textContent.includes('JUVENILE'));
    await page.keyboard.press('KeyQ');
    await page.waitForFunction(()=>document.querySelector('#sense').textContent.length>0,undefined,{timeout:15000});
    assert.match(await page.locator('#sense').innerText(),id==='dolphin'?/ECHOLOCATION/:/PREY SENSE/);
    await page.screenshot({path:'artifacts/'+id+'-start.png'});
    await page.keyboard.press('KeyC');
    await page.waitForTimeout(500);
    await page.screenshot({path:'artifacts/'+id+'-perspective.png'});
    await page.keyboard.press('KeyC');
    if(id==='dolphin'){
      await page.waitForFunction(()=>parseInt(document.querySelector('#oxygenText').textContent)<98,undefined,{timeout:15000});
      const oxygenBefore=parseInt(await page.locator('#oxygenText').innerText());
      await page.keyboard.down('ArrowUp');
      await page.waitForFunction(()=>parseFloat(document.querySelector('#depth').textContent.replace('DEPTH ',''))<.7,undefined,{timeout:20000});
      await page.keyboard.up('ArrowUp');
      await page.waitForFunction(value=>parseInt(document.querySelector('#oxygenText').textContent)>value,oxygenBefore,{timeout:15000});
      await page.screenshot({path:'artifacts/dolphin-breathing.png'});
    }else{
      assert.equal(await page.locator('#oxygen').isVisible(),false);
    }
    console.log({species:title,depth:await page.locator('#depth').innerText(),oxygen:await page.locator('#oxygenText').innerText()});
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
