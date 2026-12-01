import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createOfflineKit} from './make-offline-kit.mjs';
async function fixture(t){
  const root=await mkdtemp(path.join(tmpdir(),'orbitwatch-kit-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const dist=path.join(root,'dist');await mkdir(dist);
  for(const name of ['index.html','images/earth.jpg','images/earth-hd.jpg','images/camp-fire.jpg','data/camp-fire.json','data/current-orbits.json','assets/app.js']){
    const target=path.join(dist,name);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,'fixture');
  }
  const preview=path.join(root,'preview.mjs');await writeFile(preview,'// fixture');
  return {root,dist,preview,out:path.join(root,'kit')};
}
test('packages a complete build and manifest without dependencies',async t=>{const f=await fixture(t);await createOfflineKit(f.dist,f.out,f.preview);const m=JSON.parse(await readFile(path.join(f.out,'manifest.json'),'utf8'));assert.equal(m.files.length,7);assert.ok(m.files.every(e=>/^[a-f0-9]{64}$/.test(e.sha256)));assert.match(await readFile(path.join(f.out,'start.mjs'),'utf8'),/ORBITWATCH_OFFLINE/);});
test('rejects incomplete evidence bundle',async t=>{const f=await fixture(t);await rm(path.join(f.dist,'data/camp-fire.json'));await assert.rejects(createOfflineKit(f.dist,f.out,f.preview));});
test('does not overwrite existing kit',async t=>{const f=await fixture(t);await mkdir(f.out);await assert.rejects(createOfflineKit(f.dist,f.out,f.preview));});
