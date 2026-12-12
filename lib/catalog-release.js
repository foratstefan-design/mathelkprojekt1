import {applyCatalogBatch} from './catalog-import.js';

const MAX_BATCH_BYTES=512*1024;

/** Decode one trusted build chunk at a time; the browser never receives it. */
export async function decodeCatalogReleaseBatch(release,index){
  if(Array.isArray(release.batches))return release.batches[index];
  const encoded=release.compressedBatches?.[index];
  if(typeof encoded!=='string')throw Error('Missing catalog release chunk.');
  const bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const pieces=[];let size=0;
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>MAX_BATCH_BYTES){await reader.cancel();throw Error('Catalog release chunk is too large.');}
      pieces.push(value);
    }
  }finally{reader.releaseLock();}
  const decoded=new Uint8Array(size);let offset=0;
  for(const piece of pieces){decoded.set(piece,offset);offset+=piece.byteLength;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
}

/** Install only trusted build data, never request data. Each batch is atomic;
 * its persistent cursor advances afterwards. An interruption can replay at most
 * that last batch. MAX keeps a slower parallel worker from regressing progress.
 * The final marker is written only after the complete prefix has been installed.
 * Bounded background steps keep the existing bank playable during a large update.
 */
export async function installCatalogRelease(db,release,{maxBatches=Infinity,maxDurationMs=Infinity,minIntervalMs=0}={}){
  if(typeof release?.id!=='string'||!release.id)throw Error('A catalog release id is required.');
  const installed=(await db.all("SELECT value FROM question_catalog_meta WHERE key='schoolRelease'",[]))[0]?.value;
  if(installed===release.id)return {skipped:true,batches:0,completed:true};
  const count=release.batches?.length??release.compressedBatches?.length;
  if(!Number.isSafeInteger(count)||count<1)throw Error('A catalog release needs import batches.');
  if(!(maxBatches===Infinity||Number.isSafeInteger(maxBatches)&&maxBatches>=0)||!(maxDurationMs>=0)||!Number.isFinite(minIntervalMs)||minIntervalMs<0)throw Error('Invalid catalog installation budget.');
  const key='schoolReleaseProgress:'+release.id+(release.planId?':'+release.planId:'');
  let retryAt=0;
  if(minIntervalMs>0&&maxBatches>0){
    const leaseKey='schoolReleaseLease:'+release.id+(release.planId?':'+release.planId:''),owner=crypto.randomUUID(),now=Date.now();
    retryAt=now+minIntervalMs;
    await db.run("INSERT INTO question_catalog_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE CAST(json_extract(question_catalog_meta.value,'$.until') AS INTEGER)<=?",[leaseKey,JSON.stringify({owner,until:retryAt}),now]);
    const lease=JSON.parse((await db.all('SELECT value FROM question_catalog_meta WHERE key=?',[leaseKey]))[0].value);
    if(lease.owner!==owner)return {skipped:false,batches:0,completed:false,throttled:true,retryAt:lease.until};
  }

  const progress=async()=>{
    const saved=(await db.all('SELECT value FROM question_catalog_meta WHERE key=?',[key]))[0]?.value;
    const position=saved===undefined?0:Number(saved);
    if(!Number.isSafeInteger(position)||position<0||position>count)throw Error('Invalid catalog installation checkpoint.');
    return position;
  };
  const start=await progress(),until=Math.min(count,start+maxBatches),started=Date.now();let applied=0;
  for(let index=start;index<until;index++){
    if(applied&&Date.now()-started>=maxDurationMs)break;
    await applyCatalogBatch(db,await decodeCatalogReleaseBatch(release,index));
    await db.run("INSERT INTO question_catalog_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=CAST(MAX(CAST(question_catalog_meta.value AS INTEGER),CAST(excluded.value AS INTEGER)) AS TEXT)",[key,String(index+1)]);
    applied++;
  }
  const nextBatch=await progress(),completed=nextBatch===count;
  if(completed)await db.run("INSERT INTO question_catalog_meta(key,value) VALUES('schoolRelease',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",[release.id]);
  return {skipped:false,batches:applied,completed,nextBatch,totalBatches:count,retryAt};
}


/** A bounded background step never holds up a playable existing catalog.
 * Without a Worker execution context, local tools await the complete import. */
// At most 600 row statements plus checkpoints leave room for gameplay under
// the managed D1 per-invocation query budget.
export function createCatalogReleaseMaintainer(release,{maxBatches=6,maxDurationMs=15000,minIntervalMs=10000,onError=error=>console.error('Catalog update did not finish.',error)}={}){
  const states=new WeakMap();
  return async function maintain(binding,db,context){
    let state=states.get(binding);
    if(!state){state={complete:false,pending:null,nextAt:0};states.set(binding,state);}
    if(state.complete)return;
    if(!context?.waitUntil){
      if(state.pending)await state.pending;
      if(!state.complete){
        state.pending=installCatalogRelease(db,release).then(result=>{state.complete=result.completed;}).finally(()=>{state.pending=null;});
        await state.pending;
      }
      return;
    }
    if(state.pending||Date.now()<state.nextAt)return;
    state.pending=installCatalogRelease(db,release,{maxBatches,maxDurationMs,minIntervalMs})
      .then(result=>{state.complete=result.completed;state.nextAt=result.retryAt||0;}).catch(error=>{state.nextAt=Date.now()+Math.max(1000,minIntervalMs);onError(error);}).finally(()=>{state.pending=null;});
    context.waitUntil(state.pending);
  };
}
