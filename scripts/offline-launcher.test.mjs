import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {createOfflineKit} from './make-offline-kit.mjs';

test('packaged offline launcher serves local assets and enforces restrictions', {timeout:15000}, async t=>{
  const root=await mkdtemp(path.join(tmpdir(),'ow-launcher-'));
  const build=path.join(root,'build'),kit=path.join(root,'kit');
  let child;
  t.after(async()=>{
    if(child&&child.exitCode===null&&child.signalCode===null){const exited=once(child,'exit');child.kill();await exited;}
    await rm(root,{recursive:true,force:true});
  });
  for(const name of ['index.html','images/earth.jpg','images/earth-hd.jpg','images/camp-fire.jpg','data/camp-fire.json','data/current-orbits.json','assets/app.js','_headers']){
    const file=path.join(build,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,'fixture');
  }
  await createOfflineKit(build,kit,fileURLToPath(new URL('./preview.mjs',import.meta.url)));
  child=spawn(process.execPath,[path.join(kit,'start.mjs')],{env:{...process.env,ORBITWATCH_PORT:'0',ORBITWATCH_NO_OPEN:'1'},stdio:['ignore','pipe','pipe']});
  const origin=await new Promise((resolve,reject)=>{
    let output='';const timer=setTimeout(()=>reject(Error('Launcher startup timed out: '+output)),5000);
    child.stdout.on('data',chunk=>{output+=chunk;const match=output.match(/Open (http:\/\/127\.0\.0\.1:\d+)/);if(match){clearTimeout(timer);resolve(match[1]);}});
    child.stderr.on('data',chunk=>{output+=chunk;});
    child.once('error',error=>{clearTimeout(timer);reject(error);});
    child.once('exit',code=>{clearTimeout(timer);reject(Error('Launcher exited: '+code+' '+output));});
  });
  const home=await fetch(origin);
  assert.equal(home.status,200);assert.equal(await home.text(),'fixture');
  assert.equal(home.headers.get('x-frame-options'),'DENY');
  assert.equal(home.headers.get('x-content-type-options'),'nosniff');
  const csp=home.headers.get('content-security-policy');
  assert.ok(csp.includes("connect-src 'self';"));
  assert.ok(csp.includes("img-src 'self' data: blob:;"));
  assert.ok(!csp.includes('https://'));
  const asset=await fetch(origin+'/assets/app.js',{method:'HEAD'});
  assert.equal(asset.status,200);assert.match(asset.headers.get('content-type'),/^text\/javascript/);
  assert.equal(await asset.text(),'');
  assert.equal((await fetch(origin,{method:'POST'})).status,405);
  assert.equal((await fetch(origin+'/_headers')).status,404);
  assert.equal((await fetch(origin+'/missing.js')).status,404);
  assert.equal((await fetch(origin+'/%2e%2e%2fstart.mjs')).status,403);
});
