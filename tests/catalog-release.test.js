import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {readCatalogBatches} from '../lib/catalog-data.js';
import {applyTestSchema,seedTestCatalog} from './helpers/catalog-fixture.js';
import {installCatalogRelease,createCatalogReleaseMaintainer} from '../lib/catalog-release.js';
import {loadSchoolCatalog} from '../scripts/school-catalog.mjs';
import {gzipSync} from 'node:zlib';
import {decodeCatalogReleaseBatch} from '../lib/catalog-release.js';

const data=await readCatalogBatches();
const batches=data.map(batch=>({...batch,rows:batch.rows.filter(row=>batch.table==='question_fact_families'?(row.fact_key.startsWith('school:')||row.fact_key.startsWith('curated:')):batch.table==='question_catalog'?(row.id.startsWith('school-')||row.id.startsWith('curated-')):batch.table==='question_family_aliases'?(row.family_id.startsWith('school:')||row.family_id.startsWith('curated:')):batch.table==='question_catalog_meta')})).filter(batch=>batch.rows.length);
const release={id:batches.find(b=>b.table==='question_catalog_meta').rows.find(r=>r.key==='version').value,batches};
const editorial=await loadSchoolCatalog();
const expectedSchool=editorial.filter(({question})=>question.basis==='school').length;
const expectedCurated=editorial.filter(({question})=>question.basis==='curated').length;
const expectedRows=batches.filter(b=>b.table==='question_catalog').reduce((n,b)=>n+b.rows.length,0);
const expectedSchoolMappings=batches.filter(b=>b.table==='question_fact_families').flatMap(b=>b.rows).filter(row=>row.fact_key.startsWith('school:')).length;
function fixture(){
  const sqlite=new DatabaseSync(':memory:');applyTestSchema(sqlite);seedTestCatalog(sqlite,{freeFamilies:4,dailyFamilies:10});
  const db={all:async(sql,args)=>sqlite.prepare(sql).all(...args),run:async(sql,args)=>sqlite.prepare(sql).run(...args),batch:async statements=>{
    sqlite.exec('BEGIN');
    try{const results=statements.map(({sql,params})=>sqlite.prepare(sql).run(...params));sqlite.exec('COMMIT');return results;}
    catch(error){sqlite.exec('ROLLBACK');throw error;}
  }};
  return {sqlite,db};
}

test('editorial release installs the complete real school and culture bank without rewriting player state or old daily sets',async()=>{
  const {sqlite,db}=fixture();
  try{
    sqlite.prepare('INSERT INTO runs(id,device,mode,seed,status,started_at) VALUES(?,?,?,?,?,?)').run('old-flight','old-player-123456789','mix','old','ready',1);
    sqlite.prepare('INSERT INTO daily_challenges(day,mode,questions_json,created_at) VALUES(?,?,?,?)').run('2026-11-20','earlier','[]',1);
    sqlite.prepare('INSERT INTO seen_questions(device,family_id,question_id,first_seen_at,run_id,position) VALUES(?,?,?,?,?,?)').run('old-player-123456789','mss-general-inflation','mss-general-inflation',1,'old-flight',0);
    const before=sqlite.prepare('SELECT * FROM runs').all(),count=sqlite.prepare('SELECT COUNT(*) AS n FROM question_catalog').get().n;
    assert.equal((await installCatalogRelease(db,release)).skipped,false);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM question_catalog').get().n,count+expectedRows);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_catalog WHERE enabled=1 AND json_extract(content_json,'$.basis')='school'").get().n,expectedSchool);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_catalog WHERE enabled=1 AND id LIKE 'curated-%'").get().n,expectedCurated);
    assert.deepEqual(sqlite.prepare('SELECT * FROM runs').all(),before);
    assert.equal(sqlite.prepare('SELECT questions_json FROM daily_challenges').get().questions_json,'[]');
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM seen_questions').get().n,1);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_family_aliases WHERE alias_family_id='mss-general-inflation' AND family_id='school:wirtschaft-inflation-grundidee'").get().n,1);
    assert.equal(sqlite.prepare("SELECT value FROM question_catalog_meta WHERE key='schoolRelease'").get().value,release.id);
    assert.equal((await installCatalogRelease({...db,batch:()=>{throw Error('an installed release must not import twice');}},release)).skipped,true);
  }finally{sqlite.close();}
});

test('a failed school data batch leaves the completion marker absent and retries idempotently',async()=>{
  const {sqlite,db}=fixture();let number=0;
  try{
    await assert.rejects(installCatalogRelease({...db,batch:statements=>{if(++number===3)throw Error('simulated interruption');return db.batch(statements);}},release),/simulated interruption/);
    assert.equal(sqlite.prepare("SELECT value FROM question_catalog_meta WHERE key='schoolRelease'").get(),undefined);
    await installCatalogRelease(db,release);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_catalog WHERE enabled=1 AND id LIKE 'school-%'").get().n,expectedSchool);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_fact_families WHERE fact_key LIKE 'school:%'").get().n,expectedSchoolMappings);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_catalog WHERE enabled=1 AND id LIKE 'curated-%'").get().n,expectedCurated);
  }finally{sqlite.close();}
});

test('expanding the published school bank preserves old questions, pool identities and exposure claims',async()=>{
  const {sqlite,db}=fixture();
  try{
    const oldIds=new Set((await Promise.all(['school-stem.json','school-nature.json','school-humanities.json'].map(file=>readFile(new URL('../content/'+file,import.meta.url),'utf8').then(JSON.parse)))).flat().map(q=>'school-'+q.id));
    const oldFamilies=new Set([...oldIds].map(id=>'school:'+id.slice('school-'.length)));
    const oldBatches=batches.map(batch=>({...batch,rows:batch.rows.filter(row=>batch.table==='question_catalog'?oldIds.has(row.id):batch.table==='question_fact_families'||batch.table==='question_family_aliases'?oldFamilies.has(row.family_id):false)})).filter(batch=>batch.rows.length);
    await installCatalogRelease(db,{id:'previous-published-school-bank',batches:oldBatches});
    const before=sqlite.prepare("SELECT id,family_id,pool,content_json FROM question_catalog WHERE id LIKE 'school-%' ORDER BY id").all();
    assert.equal(before.length,270);
    const first=before[0];
    sqlite.prepare('INSERT INTO seen_questions(device,family_id,question_id,first_seen_at,run_id,position) VALUES(?,?,?,?,?,?)').run('returning-player-1234567',first.family_id,first.id,1,'old-lesson',0);
    await installCatalogRelease(db,release);
    for(const row of before)assert.deepEqual(sqlite.prepare('SELECT id,family_id,pool,content_json FROM question_catalog WHERE id=?').get(row.id),row);
    assert.equal(sqlite.prepare('SELECT family_id FROM seen_questions WHERE device=?').get('returning-player-1234567').family_id,first.family_id);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_catalog WHERE enabled=1 AND (id LIKE 'school-%' OR id LIKE 'curated-%')").get().n,editorial.length);
  }finally{sqlite.close();}
});

test('school and culture curriculum has balanced difficulty bands and stable identities with exactly one authored solution',async()=>{
  const entries=editorial,subjects=new Map(),positions=new Set();
  assert.ok(entries.length>=897);assert.equal(new Set(entries.map(q=>q.question.familyId)).size,entries.length);assert.equal(entries.filter(e=>e.question.basis==='school').length,expectedSchool);assert.equal(entries.filter(e=>e.question.basis==='curated').length,expectedCurated);
  for(const {question:q,pool} of entries){
    if(!subjects.has(q.category))subjects.set(q.category,[0,0,0]);subjects.get(q.category)[q.difficulty-1]++;
    assert.ok(['free','daily'].includes(pool));assert.equal(q.options.filter(o=>o.id===q.correctId).length,1);
    assert.equal(q.options.find(o=>o.id===q.correctId).value,0);positions.add(q.options.findIndex(o=>o.id===q.correctId));
  }
  assert.ok(subjects.size>=16);const levels=entries.reduce((counts,{question:q})=>{counts[q.difficulty-1]++;return counts;},[0,0,0]);assert.ok(Math.min(...levels)/Math.max(...levels)>.8,'curriculum retains balanced difficulty bands');for(const counts of subjects.values())assert.ok(counts.every(n=>n>=10));
  assert.equal(positions.size,4,'correct answers are not always in the same position');
});

test('bounded release steps persist progress and finish after an isolate restart',async()=>{
  const {sqlite,db}=fixture();
  try{
    const before=sqlite.prepare('SELECT COUNT(*) AS n FROM question_fact_families').get().n;
    const untouched=await installCatalogRelease(db,release,{maxBatches:0});
    assert.equal(untouched.completed,false);assert.equal(untouched.nextBatch,0);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM question_fact_families').get().n,before);
    const first=await installCatalogRelease(db,release,{maxBatches:2});
    assert.equal(first.batches,2);assert.equal(first.nextBatch,2);assert.equal(first.completed,false);
    assert.equal(sqlite.prepare("SELECT value FROM question_catalog_meta WHERE key='schoolRelease'").get(),undefined);
    // A new call has no in-memory state, just as after a Worker isolate restart.
    const rest=await installCatalogRelease(db,release);
    assert.equal(rest.batches,batches.length-2);assert.equal(rest.completed,true);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_catalog WHERE enabled=1 AND id LIKE 'school-%'").get().n,expectedSchool);
  }finally{sqlite.close();}
});

test('a failed cursor write replays its committed batch without duplicating data',async()=>{
  const {sqlite,db}=fixture();let failed=false;
  try{
    const interrupted={...db,run:async(sql,args)=>{
      if(!failed&&sql.includes('CAST(MAX(')){failed=true;throw Error('checkpoint unavailable');}
      return db.run(sql,args);
    }};
    await assert.rejects(installCatalogRelease(interrupted,release,{maxBatches:1}),/checkpoint unavailable/);
    assert.equal(sqlite.prepare("SELECT value FROM question_catalog_meta WHERE key='schoolRelease'").get(),undefined);
    const firstTable=batches[0].table,before=sqlite.prepare('SELECT COUNT(*) AS n FROM '+firstTable).get().n;
    await installCatalogRelease(db,release,{maxBatches:1});
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM '+firstTable).get().n,before);
    assert.equal(sqlite.prepare('SELECT value FROM question_catalog_meta WHERE key=?').get('schoolReleaseProgress:'+release.id).value,'1');
  }finally{sqlite.close();}
});

test('a slower concurrent installer cannot move the durable cursor backwards',async()=>{
  const {sqlite,db}=fixture();let unblock,started;
  const gate=new Promise(resolve=>{unblock=resolve;}),entered=new Promise(resolve=>{started=resolve;});
  try{
    const stale=installCatalogRelease({...db,batch:async statements=>{started();await gate;return db.batch(statements);}},release,{maxBatches:1});
    await entered;
    const fast=await installCatalogRelease(db,release,{maxBatches:2});
    assert.equal(fast.nextBatch,2);
    unblock();const slow=await stale;
    assert.equal(slow.nextBatch,2);
    assert.equal(sqlite.prepare('SELECT value FROM question_catalog_meta WHERE key=?').get('schoolReleaseProgress:'+release.id).value,'2');
    assert.equal(sqlite.prepare("SELECT value FROM question_catalog_meta WHERE key='schoolRelease'").get(),undefined);
  }finally{unblock();sqlite.close();}
});

test('compressed trusted chunks install with the same validation and checkpoints',async()=>{
  const {sqlite,db}=fixture();
  const packed={id:'compressed-test-release',compressedBatches:batches.map(batch=>gzipSync(JSON.stringify(batch)).toString('base64'))};
  try{
    assert.deepEqual(await decodeCatalogReleaseBatch(packed,0),batches[0]);
    const first=await installCatalogRelease(db,packed,{maxBatches:2});
    assert.equal(first.completed,false);assert.equal(first.nextBatch,2);
    await installCatalogRelease(db,packed);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_catalog WHERE enabled=1 AND id LIKE 'school-%'").get().n,expectedSchool);
    assert.equal(sqlite.prepare("SELECT value FROM question_catalog_meta WHERE key='schoolRelease'").get().value,packed.id);
  }finally{sqlite.close();}
  const oversized={compressedBatches:[gzipSync(' '.repeat(512*1024+1)).toString('base64')]};
  await assert.rejects(decodeCatalogReleaseBatch(oversized,0),/too large/);
});


test('background installation returns immediately and resumes in bounded steps',async()=>{
  const {sqlite,db}=fixture(),binding={},tasks=[];
  const small={id:'background-release-test',batches:[1,2].map(n=>({table:'question_fact_families',rows:[{fact_key:'school:background-'+n,family_id:'school:background-'+n}]}))};
  let unblock,entered;const gate=new Promise(resolve=>{unblock=resolve;}),started=new Promise(resolve=>{entered=resolve;});
  let block=true;
  const slow={...db,batch:async statements=>{if(block){entered();await gate;block=false;}return db.batch(statements);}};
  const maintain=createCatalogReleaseMaintainer(small,{maxBatches:1,minIntervalMs:0});
  const context={waitUntil:promise=>tasks.push(promise)};
  try{
    await maintain(binding,slow,context);
    await started;
    assert.equal(tasks.length,1);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_fact_families WHERE fact_key LIKE 'school:background-%'").get().n,0,'caller returned while the write is still blocked');
    await maintain(binding,slow,context);assert.equal(tasks.length,1,'one task per live binding');
    unblock();await tasks[0];
    assert.equal(sqlite.prepare("SELECT value FROM question_catalog_meta WHERE key='schoolRelease'").get(),undefined);
    await maintain(binding,db,context);await tasks[1];
    assert.equal(sqlite.prepare("SELECT value FROM question_catalog_meta WHERE key='schoolRelease'").get().value,small.id);
    await maintain(binding,db,context);assert.equal(tasks.length,2,'a completed live binding does not schedule another import');
  }finally{unblock();sqlite.close();}
});

test('a changed installation plan cannot reuse a cursor from another chunk layout',async()=>{
  const {sqlite,db}=fixture();
  const small={id:'same-content-different-plan',planId:'plan-a',batches:[1,2].map(n=>({table:'question_fact_families',rows:[{fact_key:'school:layout-'+n,family_id:'school:layout-'+n}]}))};
  try{
    assert.equal((await installCatalogRelease(db,small,{maxBatches:1})).nextBatch,1);
    const other={...small,planId:'plan-b'};
    assert.equal((await installCatalogRelease(db,other,{maxBatches:0})).nextBatch,0);
    assert.equal((await installCatalogRelease(db,other)).completed,true);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_fact_families WHERE fact_key LIKE 'school:layout-%'").get().n,2);
  }finally{sqlite.close();}
});


test('a persistent import lease throttles separate workers without losing the resume position',async()=>{
  const {sqlite,db}=fixture(),realNow=Date.now;
  const small={id:'shared-lease-release',batches:[1,2].map(n=>({table:'question_fact_families',rows:[{fact_key:'school:lease-'+n,family_id:'school:lease-'+n}]}))};
  let clock=10000;Date.now=()=>clock;
  try{
    const first=await installCatalogRelease(db,small,{maxBatches:1,minIntervalMs:1000});
    assert.equal(first.nextBatch,1);assert.equal(first.retryAt,11000);
    const waiting=await installCatalogRelease(db,small,{maxBatches:1,minIntervalMs:1000});
    assert.equal(waiting.throttled,true);assert.equal(waiting.batches,0);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM question_fact_families WHERE fact_key LIKE 'school:lease-%'").get().n,1);
    clock=11001;
    const resumed=await installCatalogRelease(db,small,{maxBatches:1,minIntervalMs:1000});
    assert.equal(resumed.completed,true);assert.equal(resumed.nextBatch,2);
  }finally{Date.now=realNow;sqlite.close();}
});

test('two workers at the same timestamp cannot both acquire the installation lease',async()=>{
  const {sqlite,db}=fixture(),realNow=Date.now;Date.now=()=>20000;
  const small={id:'racing-lease-release',batches:[1,2].map(n=>({table:'question_fact_families',rows:[{fact_key:'school:race-lease-'+n,family_id:'school:race-lease-'+n}]}))};
  try{
    const results=await Promise.all([installCatalogRelease(db,small,{maxBatches:1,minIntervalMs:1000}),installCatalogRelease(db,small,{maxBatches:1,minIntervalMs:1000})]);
    assert.deepEqual(results.map(r=>r.batches).sort(),[0,1]);
    assert.equal(results.filter(r=>r.throttled).length,1);
  }finally{Date.now=realNow;sqlite.close();}
});
