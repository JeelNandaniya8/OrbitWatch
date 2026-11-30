import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const origin=process.env.ORBITWATCH_TEST_URL||'http://127.0.0.1:4173';
const fixture=JSON.parse(await readFile(new URL('../public/data/current-orbits.json',import.meta.url),'utf8'));
const server=process.env.ORBITWATCH_TEST_URL?null:spawn(process.execPath,['scripts/preview.mjs'],{stdio:'inherit',env:{...process.env,ORBITWATCH_PORT:'4173',ORBITWATCH_NO_OPEN:'1'}});
const out='test-artifacts';await mkdir(out,{recursive:true});
let browser,activePage,activeWidth;
const metrics=[];
try{
 for(let i=0;i<40;i++){try{if((await fetch(origin)).ok)break;}catch{}if(i===39)throw Error('Preview not ready');await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({headless:true,args:['--disable-gpu']});
 const results=[];
 for(const viewport of [{width:1440,height:900},{width:768,height:1024},{width:390,height:844}]){
  const context=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce',isMobile:viewport.width<600,hasTouch:viewport.width<600,acceptDownloads:true});
  await context.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type==='webgl'||type==='webgl2'||type==='experimental-webgl')return null;return original.call(this,type,...args);};});
  const page=await context.newPage(),errors=[];
  activePage=page;activeWidth=viewport.width;
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date(fixture.attemptedAt));
  await page.route('https://raw.githubusercontent.com/**',route=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(fixture)}));
  await page.route('https://*.execute-api.*.amazonaws.com/**',route=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({schemaVersion:1,source:'aws-lambda',checkedAt:fixture.attemptedAt,groundStation:'not-connected',archive:{status:'available',retained:303,observations:350}})}));
  const visit=async(hash,heading)=>{const start=performance.now();await page.goto(origin+'/#'+hash);await page.getByRole('heading',{name:heading,exact:false}).first().waitFor({timeout:30000});const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(overflow<=3,hash+' horizontal overflow '+overflow+'px at '+viewport.width);metrics.push({viewport:viewport.width,workspace:hash,headingReadyMs:Math.round(performance.now()-start),horizontalOverflowPx:overflow});console.log(viewport.width+'px '+hash+' ready');};
  await visit('home','Mission overview');
  assert.equal(await page.locator('.home-mission-specs>div').count(),4);
  assert.equal(await page.locator('.welcome-paths').count(),0);
  assert.equal(await page.locator('.app-header .header-reset').count(),0);
  const hero=page.locator('.welcome-copy');assert.equal(await hero.getByRole('button').count(),1);assert.equal(await hero.getByRole('button',{name:'Open mission control'}).count(),1);
  await page.getByRole('link',{name:'Watch the demo'}).waitFor();
  await page.getByText('Awaiting connection check',{exact:true}).waitFor();
  assert.equal(await page.getByText('Awaiting check',{exact:true}).count(),3);
  assert.equal(await page.getByRole('combobox',{name:'Appearance',exact:true}).count(),0);
  await page.evaluate(()=>localStorage.setItem('orbitwatch-appearance','dark'));
  await page.emulateMedia({colorScheme:'dark'});
  await page.reload();await page.getByRole('heading',{name:'Mission overview',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'light');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim()),'#f7f7f8');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=3);
  const nav=page.getByRole('navigation',{name:'Main navigation'});assert.equal(await nav.getByRole('button',{name:'Home',exact:true}).getAttribute('aria-current'),'page');
  assert.equal(await nav.getByRole('button').count(),viewport.width>=1000?8:4);
  await page.getByRole('button',{name:'Open quick navigation'}).click();await page.getByRole('heading',{name:'All workspaces'}).waitFor();assert.equal(await page.getByRole('navigation',{name:'Quick navigation',exact:true}).getByRole('button').count(),8);await page.getByRole('button',{name:'Close navigation'}).click();
  assert.equal(await page.locator('.overview-estimate').count(),1);
  assert.ok(await page.locator('.home-stage-label>span').evaluate(el=>el.getBoundingClientRect().width>100&&el.getBoundingClientRect().height<32));
  await nav.getByRole('button',{name:'Tracker',exact:true}).waitFor();
  await page.getByRole('button',{name:'AWS cloud services'}).click();assert.equal(await page.locator('#cloud-services').evaluate(el=>document.activeElement===el),true);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=3);await page.evaluate(()=>window.scrollTo(0,0));
  await page.locator('canvas.software-globe').waitFor();await page.waitForFunction(()=>document.querySelector('canvas.software-globe')?.width>100);await page.waitForTimeout(800);await page.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();window.scrollTo(0,0);});await page.screenshot({path:out+'/observatory-home-'+viewport.width+'.png',fullPage:true});
  if(viewport.width===1440){
   await page.getByRole('button',{name:'Check AWS services'}).click();await page.getByText('AWS API responded.',{exact:true}).waitFor();await page.getByText('Archive verified',{exact:true}).waitFor();await page.getByText('Historical S3 archive: 303 of 350 observations retained',{exact:true}).waitFor();
   const cloudRecord={missionId:'12345678-1234-4234-8234-123456789abc',createdAt:'2026-11-30T16:53:19Z',satellite:'NOAA-20',receiver:'Ahmedabad',payload:'Wildfire observation',missionType:'simulation',source:'OrbitWatch',groundStation:'not-connected'};
   await page.route('https://*.execute-api.*.amazonaws.com/missions/demo',route=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,mission:cloudRecord})}));
   const cloud=page.getByRole('region',{name:'Cloud mission record'});
   await cloud.getByText('Cloud mission not checked',{exact:true}).waitFor();
   await cloud.getByRole('button',{name:'Check cloud mission'}).click();
   await cloud.getByText('DynamoDB mission verified',{exact:true}).waitFor();
   await cloud.getByText(cloudRecord.missionId,{exact:true}).waitFor();
   await page.route('https://*.execute-api.*.amazonaws.com/**',route=>route.abort('failed'));
   await cloud.getByRole('button',{name:'Check cloud mission'}).click();
   await cloud.getByText('Cloud mission could not be verified',{exact:true}).waitFor();
   assert.equal(await cloud.getByText(cloudRecord.missionId,{exact:true}).count(),0);
   await page.getByRole('button',{name:'Check AWS services'}).click();await page.getByText('AWS connection could not be verified. Try again.',{exact:true}).waitFor();assert.equal(await page.getByText('Historical S3 archive: 303 of 350 observations retained',{exact:true}).count(),0);await page.getByText('Connection not verified',{exact:true}).waitFor();assert.equal(await page.getByText('Unverified',{exact:true}).count(),3);
   console.log('AWS status success and failure states passed (mocked responses).');
  }
  await page.getByRole('button',{name:'Quick start guide'}).click();await page.getByRole('heading',{name:'Start with the decision'}).waitFor();await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByRole('heading',{name:'Explore the Earth'}).waitFor();await page.getByRole('button',{name:'Skip',exact:true}).click();
  await page.getByRole('button',{name:'Places',exact:true}).click();await page.getByLabel('Find a city').fill('Tokyo');await page.getByRole('button',{name:'Tokyo Japan'}).first().click();
  await page.getByRole('button',{name:'Recenter'}).click();
  if(viewport.width===1440){
   const canvas=page.locator('canvas.software-globe');await canvas.waitFor();await page.waitForFunction(()=>document.querySelector('canvas.software-globe')?.width>100);
   await page.getByRole('button',{name:'Places',exact:true}).click();await page.getByText(/Earth texture: 4096/).waitFor({timeout:30000});await page.getByRole('button',{name:'Places',exact:true}).click();await page.waitForTimeout(500);
   const bounds=await canvas.boundingBox(),before=await canvas.evaluate(c=>c.toDataURL());assert.ok(bounds);
   await page.mouse.move(bounds.x+bounds.width*.5,bounds.y+bounds.height*.5);await page.mouse.move(bounds.x+bounds.width*.6,bounds.y+bounds.height*.5);await page.waitForTimeout(200);assert.equal(await canvas.evaluate(c=>c.toDataURL()),before,'hover must not rotate globe');
   await page.mouse.down();await page.mouse.move(bounds.x+bounds.width*.4,bounds.y+bounds.height*.5,{steps:5});await page.mouse.up();await page.waitForTimeout(400);assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),before,'drag must rotate globe');
  }
  await visit('mission','Mission control');if(viewport.width<=850){await page.getByRole('button',{name:'Go to delivery plan'}).click();assert.equal(await page.locator('#delivery-plan').evaluate(el=>document.activeElement===el),true);await page.evaluate(()=>window.scrollTo(0,0));}await page.screenshot({path:out+'/observatory-mission-'+viewport.width+'.png',fullPage:true});await page.getByRole('button',{name:'Skip to result'}).click();await page.getByRole('button',{name:'Save to history'}).click();await page.getByText('Saved to local mission history.').waitFor();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download PDF'}).click()]);const pdf=await readFile(await download.path());assert.equal(pdf.subarray(0,8).toString(),'%PDF-1.4');assert.ok(pdf.includes(Buffer.from('%%EOF')));
  if(viewport.width===1440){await page.goto(origin+'/#evidence');await page.getByRole('heading',{name:'Historical archive',exact:true}).waitFor();await page.getByRole('heading',{name:'Thermal detections'}).waitFor();await page.screenshot({path:out+'/evidence-1440.png',fullPage:true});}
  await visit('history','Mission history');await page.getByText('Camp Fire delivery exercise').waitFor();
  await visit('tracker','Satellite tracker');await page.getByText('Recent elements',{exact:true}).waitFor({timeout:30000});if(viewport.width===1440){await page.route('https://raw.githubusercontent.com/**',route=>route.abort('failed'));await page.getByRole('button',{name:'Refresh cached feed'}).click();await page.getByText('Shared feed unavailable. Using a saved orbital snapshot; check the element epoch.',{exact:true}).waitFor();await page.getByText('Recent elements',{exact:true}).waitFor();console.log('Orbital feed outage fallback passed.');}await page.getByLabel('Receiver location').selectOption('4');await page.getByLabel('Disaster exercise').selectOption('1');await page.getByRole('button',{name:/NORAD 54234/}).click();await page.getByText('SVALBARD / 10° MASK').waitFor();await page.getByRole('heading',{name:'Predicted visibility windows'}).waitFor();await page.waitForFunction(()=>!document.body.textContent.includes('Calculating visibility windows…'),null,{timeout:30000});
  await visit('presentation','The challenge');await page.getByRole('button',{name:'Sound off',exact:true}).waitFor();if(viewport.width===1440){await page.getByRole('button',{name:'Sound off',exact:true}).click();await page.getByRole('button',{name:'Sound on',exact:true}).waitFor();await page.getByRole('button',{name:'Sound on',exact:true}).click();await page.getByRole('button',{name:'Sound off',exact:true}).waitFor();}await page.getByRole('button',{name:'Next chapter'}).click();await page.getByRole('heading',{name:'Mission replay',exact:false}).waitFor();await page.getByRole('button',{name:'Show result'}).click();await page.getByText('100% simulated file transfer').waitFor();await page.getByRole('button',{name:'Next chapter'}).click();await page.getByRole('heading',{name:'Decision outcome',exact:false}).waitFor();
  await page.screenshot({path:out+'/presentation-'+viewport.width+'.png',fullPage:true});assert.deepEqual(errors,[],'browser runtime errors');results.push(viewport.width);await context.close();activePage=null;
 }
 console.log('Browser smoke passed at widths:',results.join(', '),'(software Chromium; external feeds mocked).');
}catch(error){if(activePage){try{await activePage.screenshot({path:out+'/failure-'+activeWidth+'.png',fullPage:true});await writeFile(out+'/failure.txt',String(error)+'\n'+(await activePage.locator('body').innerText()).slice(0,12000));}catch{}}throw error;}finally{await writeFile(out+'/timings.json',JSON.stringify(metrics,null,2));await browser?.close();server?.kill();}
