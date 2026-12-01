import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';

const origin='http://127.0.0.1:4178';
const server=spawn(process.execPath,['orbitwatch-offline/start.mjs'],{stdio:'inherit',env:{...process.env,ORBITWATCH_PORT:'4178',ORBITWATCH_NO_OPEN:'1'}});
let browser,page;
await mkdir('test-artifacts',{recursive:true});
try {
 for(let i=0;i<40;i++){try{if((await fetch(origin)).ok)break;}catch{}if(i===39)throw Error('Packaged preview did not start');await new Promise(r=>setTimeout(r,250));}
 const fixture=JSON.parse(await readFile('orbitwatch-offline/dist/data/current-orbits.json','utf8'));
 browser=await chromium.launch({headless:true,args:['--disable-gpu','--disable-webgl']});
 const context=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'reduce',acceptDownloads:true});
 const external=[],errors=[];
 await context.route('**/*',route=>{const url=route.request().url();if(url.startsWith(origin+'/'))return route.continue();external.push(url);return route.abort('failed');});
 page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 // Fixed clock verifies the actual dated snapshot without pretending it remains fresh forever.
 await page.clock.setFixedTime(new Date(fixture.attemptedAt));
 await page.goto(origin+'/#presentation');
 await page.getByRole('heading',{name:'The challenge',exact:false}).waitFor();
 await page.getByRole('button',{name:'Next chapter'}).click();
 await page.getByRole('button',{name:'Show result'}).click();
 await page.getByText('100% simulated file transfer').waitFor();
 await page.goto(origin+'/#mission');
 await page.getByText('More actions',{exact:true}).click();await page.getByRole('button',{name:'Skip to result'}).click();
 await page.getByRole('button',{name:'Save to history'}).click();
 await page.getByText('Saved to local mission history.').waitFor();
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download PDF'}).click()]);
 assert.equal((await readFile(await download.path())).subarray(0,8).toString(),'%PDF-1.4');
 await page.goto(origin+'/#history');
 await page.getByText('Camp Fire delivery exercise').waitFor();
 await page.goto(origin+'/#evidence');
 await page.getByRole('heading',{name:'Historical archive',exact:true}).waitFor();
 await page.getByRole('heading',{name:'Thermal detections'}).waitFor();
 // Historical Landsat imagery is intentionally collapsed in the Archive UI.
 const historicalImagery=page.locator('details.ev-imagery');
 await historicalImagery.locator('summary').click();
 const image=historicalImagery.locator('img[src*="camp-fire.jpg"]');
 await image.waitFor({state:'visible'});
 await page.waitForFunction(()=>{const image=document.querySelector('details.ev-imagery img');return image instanceof HTMLImageElement && image.complete && image.naturalWidth>0;});
 const processed=page.getByRole('region',{name:'Processed VIIRS granule'});
 await processed.getByText('View processed image and provenance',{exact:true}).click();
 await processed.locator('img').scrollIntoViewIfNeeded();
 await page.waitForFunction(()=>{const i=document.querySelector('[aria-label="Processed VIIRS granule"] img');return i instanceof HTMLImageElement&&i.complete&&i.naturalWidth===768&&i.naturalHeight===768;});
 const receipt=await fetch(origin+'/data/viirs-i1-20261201.json');assert.equal(receipt.status,200);assert.equal((await receipt.json()).imageSha256,'8ee54887a686d0061a492eb33828f1b091b953649a66b2f0e8036b4e47a2c5de');
 await page.goto(origin+'/#tracker');
 await page.getByText('Orbital data source & manual import',{exact:true}).click();
 await page.getByText('Shared feed unavailable. Using a saved orbital snapshot; check the element epoch.',{exact:true}).waitFor({timeout:30000});
 await page.getByText('Recent orbital elements',{exact:true}).waitFor();
 const headers=(await fetch(origin)).headers.get('content-security-policy');
 assert.ok(headers&&!headers.includes('https://raw.githubusercontent.com')&&!headers.includes('https://gibs.earthdata.nasa.gov')&&!headers.includes('execute-api'),'offline CSP blocks external service requests');
 assert.ok(external.every(url=>!url.startsWith(origin+'/')));
 assert.deepEqual(errors,[]);
 await page.screenshot({path:'test-artifacts/offline-tracker.png',fullPage:true});
 console.log('Packaged offline demo passed: replay, PDF, history, archive and dated orbital fallback; all external requests blocked.');
}catch(error){if(page)try{await page.screenshot({path:'test-artifacts/offline-failure.png',fullPage:true});}catch{}throw error;}
finally{await browser?.close();server.kill();}
