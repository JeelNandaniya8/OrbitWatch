import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
const origin='http://127.0.0.1:4174';
const server=spawn(process.execPath,['scripts/preview.mjs'],{stdio:'inherit',env:{...process.env,ORBITWATCH_PORT:'4174',ORBITWATCH_NO_OPEN:'1'}});
let browser,page;
await mkdir('test-artifacts',{recursive:true});
try{
 for(let i=0;i<40;i++){try{if((await fetch(origin)).ok)break;}catch{}if(i===39)throw Error('Preview not ready');await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/#mission');
 await page.locator('.globe-wrapper[data-renderer=webgl] canvas[role=img]').waitFor({timeout:30000});
 await page.getByRole('button',{name:'Places',exact:true}).click();
 await page.getByText(/Earth texture: 4096/).waitFor({timeout:30000});
 await page.getByLabel('Find a city').fill('Tokyo');await page.getByRole('button',{name:'Tokyo Japan'}).first().click();
 await page.getByRole('button',{name:'Recenter'}).click();
 await page.getByRole('button',{name:'Places',exact:true}).click();
 await page.getByLabel('Show orbit guide').uncheck();
 await page.getByLabel('Show orbit guide').check();
 await page.getByRole('button',{name:'Places',exact:true}).click();
 await page.screenshot({path:'test-artifacts/webgl-replay.png',fullPage:true});
 assert.deepEqual(errors,[],'WebGL runtime errors');
 console.log('WebGL renderer smoke passed using Chromium SwiftShader (not physical GPU).');
}catch(error){if(page)try{await page.screenshot({path:'test-artifacts/webgl-failure.png',fullPage:true});await writeFile('test-artifacts/webgl-failure.txt',String(error));}catch{}throw error;}finally{await browser?.close();server.kill();}
