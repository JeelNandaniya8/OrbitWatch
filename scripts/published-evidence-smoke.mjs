import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';

const origin='http://127.0.0.1:4179';
const api='https://po6bftxlcj.execute-api.ap-south-1.amazonaws.com';
const fixture=JSON.parse(await readFile('public/data/current-orbits.json','utf8'));
const retrieved='2026-12-01T11:00:00Z';
const firms={schemaVersion:1,source:'NASA FIRMS',dataset:'VIIRS_NOAA20_NRT',satellite:'NOAA-20',instrument:'VIIRS',bounds:[68,7,98,37],dayRange:1,fetchedAt:retrieved,totalObservations:1,returnedObservations:1,rejectedRows:0,groundStation:'not-connected',observations:[{latitude:20,longitude:70,acquiredAt:'2026-12-01T06:29:00Z',confidence:'h',frpMW:5}]};
const observation={id:1,noradId:43013,stationId:1,stationName:'Fixture station',latitude:20,longitude:70,start:'2026-11-29T01:00:00Z',end:'2026-11-29T01:10:00Z',status:'good',maxElevationDeg:30,hasWaterfall:true,hasDecodedData:false};
const stations={schemaVersion:1,source:'SatNOGS Network',groundStation:'not-connected',scope:'public community observation records',datasets:[{noradId:43013,filter:'all',fetchedAt:retrieved,returnedObservations:1,rejectedRows:0,observations:[observation]}],unavailableNoradIds:[25544]};
const server=spawn(process.execPath,['scripts/preview.mjs'],{stdio:'inherit',env:{...process.env,ORBITWATCH_PORT:'4179',ORBITWATCH_NO_OPEN:'1'}});
await mkdir('test-artifacts',{recursive:true});
let browser,page;
try{
  for(let i=0;i<40;i++){try{if((await fetch(origin)).ok)break;}catch{}if(i===39)throw Error('Preview not ready');await new Promise(r=>setTimeout(r,250));}
  browser=await chromium.launch({headless:true,args:['--disable-gpu','--disable-webgl']});
  const context=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'reduce',acceptDownloads:true});
  const errors=[];let failFirms=false,firmsCalls=0,stationCalls=0;
  const json=(route,body)=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)});
  await context.route('**/*',route=>{
    const url=route.request().url();
    if(url.startsWith(origin+'/'))return route.continue();
    if(url.startsWith('https://raw.githubusercontent.com/'))return json(route,fixture);
    if(url===api+'/observations/firms'){firmsCalls++;return failFirms?route.abort('failed'):json(route,firms);}
    if(url===api+'/observations/satnogs'){stationCalls++;return json(route,stations);}
    return route.abort('failed');
  });
  page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+'/#evidence');
  await page.getByRole('heading',{name:'Recent satellite observations'}).waitFor();
  const processed=page.getByRole('region',{name:'Processed VIIRS granule'});
  await processed.getByRole('heading',{name:'Processed VIIRS granule'}).waitFor();
  await processed.getByText('View processed image and provenance',{exact:true}).click();
  const image=processed.locator('img');
  await image.scrollIntoViewIfNeeded();
  await image.waitFor({state:'visible'});
  await page.waitForFunction(()=>{const i=document.querySelector('[aria-label="Processed VIIRS granule"] img');return i instanceof HTMLImageElement&&i.complete&&i.naturalWidth===768&&i.naturalHeight===768;});
  const [provenanceDownload]=await Promise.all([page.waitForEvent('download'),processed.getByRole('link',{name:'Download scientific provenance'}).click()]);
  const provenance=JSON.parse(await readFile(await provenanceDownload.path(),'utf8'));
  assert.equal(provenance.imageSha256,'8ee54887a686d0061a492eb33828f1b091b953649a66b2f0e8036b4e47a2c5de');
  assert.equal(provenance.processing.validFraction,45177/(768*768));
  assert.equal(firmsCalls,0);
  await page.getByRole('button',{name:'Load observations',exact:true}).click();
  await page.getByText('1 of 1 records returned',{exact:true}).waitFor();
  failFirms=true;
  await page.getByRole('button',{name:'Refresh observations',exact:true}).click();
  await page.getByText('Refresh failed. Previous snapshot retained; check its timestamps.',{exact:true}).waitFor();
  await page.getByText('1 of 1 records returned',{exact:true}).waitFor();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Live Tracker',exact:true}).click();
  await page.getByRole('heading',{name:'Satellite tracker'}).waitFor();
  assert.equal(stationCalls,0);
  await page.getByRole('button',{name:'Load station observations'}).click();
  await page.getByText('Unavailable: ISS. Retry to retrieve missing records.',{exact:true}).waitFor();
  await page.getByText('Mission intelligence brief',{exact:true}).click();
  await page.getByRole('heading',{name:'1 returned detections'}).waitFor();
  await page.getByRole('heading',{name:'1 NOAA-20 records'}).waitFor();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export intelligence brief'}).click()]);
  const exported=JSON.parse(await readFile(await download.path(),'utf8'));
  assert.equal(exported.groundStation,'not-connected');
  assert.equal(exported.evidence.latestAcquisition,firms.observations[0].acquiredAt);
  assert.equal(exported.stationEvidence.latestGood.id,1);
  assert.equal(exported.imagery,null);
  await page.getByRole('button',{name:'Open Archive',exact:true}).click();
  await page.getByText('1 of 1 records returned',{exact:true}).waitFor();
  assert.equal(firmsCalls,2,'navigation must reuse evidence rather than fetch again');
  assert.equal(stationCalls,1);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'test-artifacts/published-evidence.png',fullPage:true});
  console.log('Published evidence smoke passed (mocked): manual loading, refresh failure retention, partial datasets, navigation reuse, JSON export.');
}catch(error){if(page)await page.screenshot({path:'test-artifacts/published-evidence-failure.png',fullPage:true}).catch(()=>{});throw error;}
finally{await browser?.close();server.kill();}
