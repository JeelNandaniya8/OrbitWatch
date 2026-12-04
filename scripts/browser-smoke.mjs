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
  await page.goto(origin+'/');await page.getByRole('heading',{name:'Satellite tracker',exact:true}).waitFor();
  assert.equal(await page.getByRole('combobox',{name:'Appearance',exact:true}).count(),0);
  await page.evaluate(()=>localStorage.setItem('orbitwatch-appearance','light'));
  await page.emulateMedia({colorScheme:'light'});await page.reload();await page.getByRole('heading',{name:'Satellite tracker',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'dark');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim().toUpperCase()),'#070C17');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=3);
  const nav=page.getByRole('navigation',{name:'Main navigation'});
  assert.equal(await nav.getByRole('button',{name:'Live Tracker',exact:true}).getAttribute('aria-current'),'page');
  assert.equal(await nav.getByRole('button').count(),4);
  await page.getByRole('button',{name:'Tools'}).click();await page.getByRole('dialog',{name:'Tools'}).waitFor();await page.getByText('Other workspaces',{exact:true}).click();assert.equal(await page.getByRole('navigation',{name:'Quick navigation',exact:true}).getByRole('button').count(),8);await page.getByRole('button',{name:'Close navigation'}).click();
  await nav.getByRole('button',{name:'Replay',exact:true}).click();
  await page.getByRole('heading',{name:'Mission Lab',exact:true}).waitFor();
  assert.equal(await nav.getByRole('button',{name:'Replay',exact:true}).getAttribute('aria-current'),'page');
  const stage=page.locator('.mission-workspace .globe-stage');
  await stage.locator('canvas.software-globe').waitFor();
  await page.waitForFunction(()=>document.querySelector('.mission-workspace canvas.software-globe')?.width>100);
  const geometry=await stage.evaluate(el=>{const bounds=s=>el.querySelector(s)?.getBoundingClientRect().toJSON();return {stage:el.getBoundingClientRect().toJSON(),canvas:bounds('canvas.software-globe'),toolbar:bounds('.globe-controls')};});
  assert.ok(geometry.canvas?.height>=200,'Earth viewport must remain usable');
  assert.ok(geometry.canvas.left>=geometry.stage.left-2&&geometry.canvas.right<=geometry.stage.right+2,'Earth canvas must fit its stage');
  if(geometry.toolbar)assert.ok(geometry.toolbar.left>=geometry.stage.left-2&&geometry.toolbar.right<=geometry.stage.right+2,'Earth tools must fit the viewport');
  if(viewport.width<=1000){assert.ok(await page.locator('.orbit-workspace').evaluate(el=>el.getBoundingClientRect().top<document.querySelector('.mission-console').getBoundingClientRect().top),'Earth must precede the plan on compact screens');await page.getByRole('button',{name:'Delivery plan ↓'}).click();assert.equal(await page.locator('#delivery-plan').evaluate(el=>document.activeElement===el),true);await page.evaluate(()=>window.scrollTo(0,0));}
  const plan=page.getByRole('complementary',{name:'Delivery plan'});
  assert.equal(await plan.locator('.payload-choice').count(),2);
  await plan.locator('input[value="context"]').check();assert.equal(await plan.locator('.decision-summary>strong').innerText(),'Late');
  await plan.locator('input[value="brief"]').check();assert.equal(await plan.locator('.decision-summary>strong').innerText(),'On time');
  await nav.getByRole('button',{name:'Cloud',exact:true}).click();await page.getByRole('heading',{name:'Cloud services',exact:true}).waitFor();
  await page.getByText('Awaiting connection check',{exact:true}).waitFor();assert.equal(await page.getByText('Awaiting check',{exact:true}).count(),3);
  assert.equal(await page.locator('canvas.software-globe').count(),0);
  if(viewport.width===1440){
   await page.getByRole('button',{name:'Check AWS services'}).click();await page.getByText('Archive verified',{exact:true}).waitFor();await page.getByText('Connection details',{exact:true}).click();await page.getByText('AWS API responded.',{exact:true}).waitFor();await page.getByText('Archive verified',{exact:true}).waitFor();await page.getByText('Historical S3 archive: 303 of 350 observations retained',{exact:true}).waitFor();
   const cloudRecord={missionId:'12345678-1234-4234-8234-123456789abc',createdAt:'2026-11-30T16:53:19Z',satellite:'NOAA-20',receiver:'Ahmedabad',payload:'Wildfire observation',missionType:'simulation',source:'OrbitWatch',groundStation:'not-connected'};
   await page.route('https://*.execute-api.*.amazonaws.com/missions/demo',route=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,mission:cloudRecord})}));
   const cloud=page.getByRole('region',{name:'Cloud mission record'});
   await cloud.getByText('Cloud mission not checked',{exact:true}).waitFor();
   await cloud.getByRole('button',{name:'Check cloud mission'}).click();
   await cloud.getByText('DynamoDB mission verified',{exact:true}).waitFor();
   await cloud.getByText('Record & storage details',{exact:true}).click();
   await cloud.getByText(cloudRecord.missionId,{exact:true}).waitFor();
   await page.route('https://*.execute-api.*.amazonaws.com/**',route=>route.abort('failed'));
   await cloud.getByRole('button',{name:'Check cloud mission'}).click();
   await cloud.getByText('Cloud mission could not be verified',{exact:true}).waitFor();
   assert.equal(await cloud.getByText(cloudRecord.missionId,{exact:true}).count(),0);
   await page.getByRole('button',{name:'Check AWS services'}).click();await page.getByText('AWS connection could not be verified. Try again.',{exact:true}).waitFor();assert.equal(await page.getByText('Historical S3 archive: 303 of 350 observations retained',{exact:true}).count(),0);await page.getByText('Connection not verified',{exact:true}).waitFor();assert.equal(await page.getByText('Unverified',{exact:true}).count(),3);
   console.log('AWS status success and failure states passed (mocked responses).');
  }
  await visit('mission','Mission Lab');
  await page.locator('.mission-utility summary').click();
  const menu=page.locator('.mission-utility > div');await menu.waitFor({state:'visible'});const menuBounds=await menu.boundingBox();assert.ok(menuBounds&&menuBounds.x>=-1&&menuBounds.x+menuBounds.width<=viewport.width+1,'Mission tools must fit the viewport at '+viewport.width+'px');
  await page.getByRole('button',{name:'Quick start guide'}).click();await page.getByRole('heading',{name:'Start with the decision'}).waitFor();await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByRole('heading',{name:'Explore the Earth'}).waitFor();await page.getByRole('button',{name:'Skip',exact:true}).click();
  await page.locator('.mission-utility[open] summary').click();await menu.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Places',exact:true}).click();await page.getByLabel('Find a city').fill('Tokyo');await page.getByRole('button',{name:'Tokyo Japan'}).first().click();
  await page.getByRole('button',{name:'Recenter'}).click();
  if(viewport.width===1440){
   const canvas=page.locator('canvas.software-globe');await canvas.waitFor();await page.waitForFunction(()=>document.querySelector('canvas.software-globe')?.width>100);
   await page.getByRole('button',{name:'Places',exact:true}).click();await page.getByText(/Earth texture: 4096/).waitFor({timeout:30000});await page.getByRole('button',{name:'Places',exact:true}).click();await page.waitForTimeout(500);
   await canvas.scrollIntoViewIfNeeded();const bounds=await canvas.boundingBox(),before=await canvas.evaluate(c=>c.toDataURL());assert.ok(bounds);
   await page.mouse.move(bounds.x+bounds.width*.5,bounds.y+bounds.height*.5);await page.mouse.move(bounds.x+bounds.width*.6,bounds.y+bounds.height*.5);await page.waitForTimeout(200);assert.equal(await canvas.evaluate(c=>c.toDataURL()),before,'hover must not rotate globe');
   await page.mouse.down();await page.mouse.move(bounds.x+bounds.width*.4,bounds.y+bounds.height*.5,{steps:5});await page.mouse.up();await page.waitForTimeout(400);assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),before,'drag must rotate globe');
  }
  await visit('mission','Mission Lab');await page.evaluate(()=>window.scrollTo(0,0));await page.locator('canvas.software-globe').waitFor();await page.waitForTimeout(500);await page.screenshot({path:out+'/observatory-mission-'+viewport.width+'.png',fullPage:true});await page.getByText('More actions',{exact:true}).click();await page.getByRole('button',{name:'Skip to result'}).click();await page.getByRole('button',{name:'Save to history'}).click();await page.getByText('Saved to local mission history.').waitFor();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download PDF'}).click()]);const pdf=await readFile(await download.path());assert.equal(pdf.subarray(0,8).toString(),'%PDF-1.4');assert.ok(pdf.includes(Buffer.from('%%EOF')));
  if(viewport.width===1440){await page.goto(origin+'/#evidence');await page.getByRole('heading',{name:'Historical archive',exact:true}).waitFor();await page.getByRole('heading',{name:'Thermal detections'}).waitFor();await page.screenshot({path:out+'/evidence-1440.png',fullPage:true});}
  await visit('history','Mission history');await page.getByText('Camp Fire delivery exercise').waitFor();
  await visit('tracker','Satellite tracker');await page.getByText('Recent orbital elements',{exact:true}).waitFor({timeout:30000});if(viewport.width===1440){await page.route('https://raw.githubusercontent.com/**',route=>route.abort('failed'));await page.getByText('Orbital data source & manual import',{exact:true}).click();await page.getByRole('button',{name:'Refresh cached feed'}).click();await page.locator('.live-source').getByText('Shared feed unavailable. Using a saved orbital snapshot; check the element epoch.',{exact:true}).waitFor();await page.getByText('Recent orbital elements',{exact:true}).waitFor();console.log('Orbital feed outage fallback passed.');
   // A long-open demonstration tab must expose the restart action without opening advanced details.
   await page.clock.setFixedTime(new Date(Date.parse(fixture.attemptedAt)+3*3600*1000));
   await page.getByText('Briefing deadline passed',{exact:true}).waitFor({timeout:10000});
   await page.getByRole('button',{name:'Restart time budget',exact:true}).click();
   await page.getByText('Briefing deadline passed',{exact:true}).waitFor({state:'hidden'});
   await page.clock.setFixedTime(new Date(fixture.attemptedAt));
   console.log('Expired briefing recovery passed.');
  }await page.locator('.live-plan select:has(option:text-is("Svalbard"))').selectOption({label:'Svalbard'});await page.getByText('Scenario & contact details',{exact:true}).click();await page.locator('.live-plan select:has(option:text-is("Flood response"))').selectOption({label:'Flood response'});await page.locator('.live-plan select:has(option[value="54234"])').selectOption('54234');await page.getByText('NOAA-21 · Svalbard (fictional receiver)',{exact:true}).waitFor();await page.getByText('Predicted visibility windows',{exact:true}).click();await page.waitForFunction(()=>!document.body.textContent.includes('Calculating visibility windows…'),null,{timeout:30000});
  await visit('presentation','The challenge');await page.getByRole('button',{name:'Sound off',exact:true}).waitFor();if(viewport.width===1440){await page.getByRole('button',{name:'Sound off',exact:true}).click();await page.getByRole('button',{name:'Sound on',exact:true}).waitFor();await page.getByRole('button',{name:'Sound on',exact:true}).click();await page.getByRole('button',{name:'Sound off',exact:true}).waitFor();}await page.getByRole('button',{name:'Next chapter'}).click();await page.getByRole('heading',{name:'Mission replay',exact:false}).waitFor();await page.getByRole('button',{name:'Show result'}).click();await page.getByText('100% simulated file transfer').waitFor();await page.getByRole('button',{name:'Next chapter'}).click();await page.getByRole('heading',{name:'Decision outcome',exact:false}).waitFor();
  await page.screenshot({path:out+'/presentation-'+viewport.width+'.png',fullPage:true});assert.deepEqual(errors,[],'browser runtime errors');results.push(viewport.width);await context.close();activePage=null;
 }
 console.log('Browser smoke passed at widths:',results.join(', '),'(software Chromium; external feeds mocked).');
}catch(error){if(activePage){try{await activePage.screenshot({path:out+'/failure-'+activeWidth+'.png',fullPage:true});await writeFile(out+'/failure.txt',String(error)+'\n'+(await activePage.locator('body').innerText()).slice(0,12000));}catch{}}throw error;}finally{await writeFile(out+'/timings.json',JSON.stringify(metrics,null,2));await browser?.close();server?.kill();}
