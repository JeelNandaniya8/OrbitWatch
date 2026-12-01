import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const required=['index.html','images/earth.jpg','images/earth-hd.jpg','images/camp-fire.jpg','data/camp-fire.json','data/current-orbits.json'];
const MAX_BYTES=100*1024*1024;
async function inventory(dir,relative=''){
  const result=[];
  for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
    const file=path.join(dir,entry.name);
    const key=relative+entry.name;
    if(entry.isSymbolicLink())throw Error('Unexpected symbolic link: '+key);
    if(entry.isDirectory())result.push(...await inventory(file,key+'/'));
    else if(entry.isFile()){
      const info=await stat(file);
      if(info.size>MAX_BYTES)throw Error('Oversized static asset: '+key);
      const bytes=await readFile(file);
      result.push({path:key,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
    }else throw Error('Unexpected filesystem entry: '+key);
  }
  return result;
}
export async function createOfflineKit(build,destination,preview){
  for(const name of required){const info=await stat(path.join(build,name));if(!info.isFile()||info.size===0)throw Error('Missing static asset: '+name);}
  const entries=await inventory(build);
  if(entries.reduce((sum,file)=>sum+file.bytes,0)>MAX_BYTES)throw Error('Offline kit exceeds 100 MiB budget');
  if(!entries.some(f=>f.path.startsWith('assets/')&&f.path.endsWith('.js')))throw Error('Compiled JS assets missing');
  await mkdir(destination,{recursive:false});
  await cp(build,path.join(destination,'dist'),{recursive:true,errorOnExist:true,force:false});
  await mkdir(path.join(destination,'scripts'));
  await cp(preview,path.join(destination,'scripts','preview.mjs'));
  await writeFile(path.join(destination,'start.mjs'),"process.env.ORBITWATCH_OFFLINE='1';\nawait import('./scripts/preview.mjs');\n");
  await writeFile(path.join(destination,'README.txt'),[
    'OrbitWatch | Team OrbitOps | Offline demonstration kit',
    '',
    'Requires Node.js 22+ installed on the laptop. Extract the entire folder.',
    'Open Terminal inside this folder and run: node start.mjs',
    'Open the printed localhost address. Keep Terminal open; Ctrl+C stops it.',
    'No npm install or internet connection is required after extraction.',
    'Local server binds 127.0.0.1. It blocks external API and image requests via CSP.',
    'Use Mission, Archive (historical evidence), Lab and Demo offline.',
    'Tracker uses its bundled snapshot if available; expired epochs block current predictions.',
    'FIRMS, SatNOGS, AWS and GIBS require online access and will not work in offline mode.',
    'Historical imagery and simulated delivery have separate dates. No real downlink.',
    'Before the event, disconnect Wi-Fi and verify the entire demonstration yourself.',
    'Manifest checksums identify the bundled dist files, not the source datasets.'
  ].join('\n')+'\n');
  await writeFile(path.join(destination,'manifest.json'),JSON.stringify({schemaVersion:1,generatedAt:new Date().toISOString(),files:entries},null,2)+'\n');
  console.log('Offline kit:',entries.length,'assets,',entries.reduce((s,f)=>s+f.bytes,0),'bytes');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const destination=process.argv[2]?path.resolve(process.argv[2]):path.join(root,'orbitwatch-offline');
  createOfflineKit(path.join(root,'dist'),destination,path.join(root,'scripts','preview.mjs')).catch(error=>{console.error(error.message);process.exitCode=1;});
}
