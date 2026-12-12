/** Node-only catalog readers. Shards keep source-control objects small; checksums
 * are checked before a part can feed a local database, build or owner upload. */
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const manifestURL=new URL('../content/catalog-manifest.json',import.meta.url);
const legacyURL=new URL('../content/catalog-import.jsonl',import.meta.url);
const MAX_PART_BYTES=4*1024*1024;
export async function* iterateCatalogBatches(input){
  const url=input instanceof URL?input:input?pathToFileURL(resolve(input)):manifestURL;
  if(url.pathname.endsWith('.jsonl')){
    const text=await readFile(url,'utf8');for(const line of text.split('\n'))if(line.trim())yield JSON.parse(line);
    return;
  }
  let manifest;
  try{manifest=JSON.parse(await readFile(url,'utf8'));}
  catch(error){if(!input&&error.code==='ENOENT'){yield* iterateCatalogBatches(legacyURL);return;}throw error;}
  if(manifest.format!=='hoehenflug-catalog-shards-v1'||!Array.isArray(manifest.parts)||!manifest.parts.length)throw Error('Invalid catalog manifest.');
  const used=new Set();
  for(const part of manifest.parts){
    if(!/^catalog-parts\/[0-9]{3}\.jsonl$/.test(part.path)||used.has(part.path)||!/^[a-f0-9]{64}$/.test(part.sha256)||!Number.isSafeInteger(part.bytes)||part.bytes<=0||part.bytes>MAX_PART_BYTES)throw Error('Invalid catalog part.');
    used.add(part.path);
    const bytes=await readFile(new URL(part.path,url));
    if(bytes.length!==part.bytes||bytes.length>MAX_PART_BYTES||createHash('sha256').update(bytes).digest('hex')!==part.sha256)throw Error('Catalog part checksum mismatch: '+part.path);
    for(const line of bytes.toString('utf8').split('\n'))if(line.trim())yield JSON.parse(line);
  }
}
export async function readCatalogBatches(input){
  const batches=[];for await(const batch of iterateCatalogBatches(input))batches.push(batch);return batches;
}
