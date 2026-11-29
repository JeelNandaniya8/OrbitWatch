import {readFile,writeFile} from 'node:fs/promises';
const path=process.argv[2];if(!path)throw Error('Output file required');
const ids=[43013,37849,54234,25544], now=new Date().toISOString();
let old={records:[],attemptedAt:null,errors:{}};try{old=JSON.parse(await readFile(path,'utf8'));}catch{}
if(old.attemptedAt&&Date.now()-Date.parse(old.attemptedAt)<7200000){console.log('Feed already attempted within two hours; no requests.');process.exit(0);}
const records=new Map((old.records||[]).map(r=>[r.id,r])), errors={};
let halted=false;
for(const id of ids){
 if(halted){errors[id]='Skipped after upstream refusal';continue;}
 try{
  const url='https://celestrak.org/NORAD/elements/gp.php?CATNR='+id+'&FORMAT=JSON';
  const response=await fetch(url,{signal:AbortSignal.timeout(18000),redirect:'error',headers:{'Accept':'application/json','User-Agent':'OrbitWatch educational project (https://github.com/JeelNandaniya8/OrbitWatch)'}});
  if(!response.ok){halted=true;throw Error('HTTP '+response.status);}
  const data=await response.json(),row=Array.isArray(data)?data.find(r=>Number(r.NORAD_CAT_ID)===id):null;
  const epoch=typeof row?.EPOCH==='string'?Date.parse(row.EPOCH.endsWith('Z')?row.EPOCH:row.EPOCH+'Z'):NaN;
  if(!row||!Number.isFinite(epoch)||!['MEAN_MOTION','ECCENTRICITY','INCLINATION','RA_OF_ASC_NODE','ARG_OF_PERICENTER','MEAN_ANOMALY','BSTAR','MEAN_MOTION_DOT','MEAN_MOTION_DDOT'].every(k=>row[k]!=null&&String(row[k]).trim()!==''&&Number.isFinite(Number(row[k]))))throw Error('Invalid GP response');
  records.set(id,{id,elements:row,fetchedAt:now});console.log(id+' verified epoch '+row.EPOCH);
 }catch(error){errors[id]=String(error.message).slice(0,120);console.warn(id+': '+errors[id]);}
}
await writeFile(path,JSON.stringify({attemptedAt:now,records:[...records.values()],errors},null,2)+'\n');
console.log('Stored '+records.size+' records, '+Object.keys(errors).length+' upstream errors; previous data preserved.');
