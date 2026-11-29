import {createHash} from 'node:crypto';
import {readFile,writeFile,rename,rm} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

// Same imagery family as the existing Blue Marble basemap. Pin both the
// source revision and its Git blob identity, not a mutable master URL.
export const SOURCE='https://raw.githubusercontent.com/turban/webgl-earth/7a97cb3f7ed917540d13959ad904e0116a7bffd8/images/2_no_clouds_4k.jpg';
export const SOURCE_SHA='ae8a1c8373bd9814ec14ed938edff05a8fa774b0';
export const SOURCE_BYTES=1392914;
const target=new URL('../public/images/earth-hd.jpg',import.meta.url);
const temp=new URL('../public/images/earth-hd.jpg.tmp',import.meta.url);
const fallback=new URL('../public/images/earth.jpg',import.meta.url);
export function dimensions(bytes) {
 if(bytes.length<4||bytes[0]!==255||bytes[1]!==216)throw Error('Not a JPEG');
 for(let i=2;i+3<bytes.length;){
  if(bytes[i++]!==255)throw Error('Malformed JPEG marker');
  while(bytes[i]===255)i++;
  const marker=bytes[i++];
  if(marker===217||marker===218)break;
  if(marker===1||(marker>=208&&marker<=215))continue;
  if(i+2>bytes.length)break;
  const length=bytes.readUInt16BE(i);
  if(length<2||i+length>bytes.length)throw Error('Malformed JPEG segment');
  if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){
   if(length<8)throw Error('Invalid JPEG frame');
   const height=bytes.readUInt16BE(i+3),width=bytes.readUInt16BE(i+5);
   if(!width||!height)throw Error('Invalid JPEG dimensions');
   return {width,height};
  }
  i+=length;
 }
 throw Error('JPEG frame missing');
}
export function verifyHD(bytes){
 if(bytes.length!==SOURCE_BYTES)throw Error('Unexpected source size');
 const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(hash!==SOURCE_SHA)throw Error('Source checksum mismatch');
 const d=dimensions(bytes);
 if(d.width<4096||d.width!==2*d.height)throw Error('Unexpected Earth texture dimensions');
 return d;
}
async function publish(bytes){
 await writeFile(temp,bytes);
 await rename(temp,target);
}
async function prepare(requireHD){
 try{
  const cached=await readFile(target);
  const d=verifyHD(cached);
  console.log('Earth imagery: verified cached '+d.width+' x '+d.height);
  return;
 }catch{/* A missing or fallback asset is not a verified HD image. */}
 try{
  const response=await fetch(SOURCE,{signal:AbortSignal.timeout(12000),redirect:'error'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const bytes=Buffer.from(await response.arrayBuffer()),d=verifyHD(bytes);
  await publish(bytes);
  console.log('Earth imagery: verified '+d.width+' x '+d.height+' (NASA Blue Marble / WebGL Earth)');
 }catch(error){
  if(requireHD)throw error;
  const bytes=await readFile(fallback),d=dimensions(bytes);
  await publish(bytes);
  console.warn('HD unavailable; using bundled '+d.width+' x '+d.height+' fallback: '+error.message);
 }finally{
  await rm(temp,{force:true});
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 prepare(process.argv.includes('--require-hd')).catch(error=>{console.error('HD imagery verification failed:',error.message);process.exitCode=1;});
}
