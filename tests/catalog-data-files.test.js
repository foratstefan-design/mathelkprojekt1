import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {readCatalogBatches} from '../lib/catalog-data.js';
async function fixture(){
  const root=await mkdtemp(join(tmpdir(),'school-catalog-parts-'));await mkdir(join(root,'catalog-parts'));
  const parts=[];
  for(let i=0;i<2;i++){
    const body=JSON.stringify({table:'test-'+i,rows:[{index:i}]})+'\n',path='catalog-parts/'+String(i).padStart(3,'0')+'.jsonl';
    await writeFile(join(root,path),body);parts.push({path,bytes:Buffer.byteLength(body),sha256:createHash('sha256').update(body).digest('hex')});
  }
  const manifest=join(root,'catalog-manifest.json');
  const save=async records=>writeFile(manifest,JSON.stringify({format:'hoehenflug-catalog-shards-v1',parts:records}));
  return {root,parts,manifest,save,clean:()=>rm(root,{recursive:true,force:true})};
}
test('sharded catalog preserves manifest order and supports owner supplied legacy JSONL',async()=>{
  const f=await fixture();
  try{
    await f.save([...f.parts].reverse());
    assert.deepEqual((await readCatalogBatches(f.manifest)).map(b=>b.rows[0].index),[1,0]);
    const legacy=join(f.root,'legacy.jsonl');await writeFile(legacy,'{"table":"legacy","rows":[1]}\n');
    assert.equal((await readCatalogBatches(legacy))[0].table,'legacy');
  }finally{await f.clean();}
});
test('corrupt parts are rejected before exposing their rows',async()=>{
  const f=await fixture();
  try{
    await f.save(f.parts);await writeFile(join(f.root,f.parts[0].path),'modified');
    await assert.rejects(readCatalogBatches(f.manifest),/checksum mismatch/);
  }finally{await f.clean();}
});
test('catalog manifests reject traversal, duplicate parts and oversized objects',async()=>{
  const f=await fixture();
  try{
    for(const parts of [[{...f.parts[0],path:'../other.jsonl'}],[f.parts[0],f.parts[0]],[{...f.parts[0],bytes:4*1024*1024+1}]]){
      await f.save(parts);await assert.rejects(readCatalogBatches(f.manifest),/Invalid catalog part/);
    }
  }finally{await f.clean();}
});
