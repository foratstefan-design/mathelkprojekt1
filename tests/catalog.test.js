import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createCatalog,CatalogPoolExhaustedError} from '../lib/catalog.js';
import {createAPI} from '../lib/api.js';
import {applyTestSchema,seedTestCatalog} from './helpers/catalog-fixture.js';

function fixture(options={}){
  const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');applyTestSchema(sqlite);
  if(options.seed!==false)seedTestCatalog(sqlite,options);
  const adapter={all:async(sql,params)=>sqlite.prepare(sql).all(...params),run:async(sql,params)=>sqlite.prepare(sql).run(...params)};
  const catalog=createCatalog(adapter),api=createAPI(adapter),device='catalog-device-123456789';
  return {sqlite,catalog,device,run(id,mode='common',asDevice=device){
    sqlite.prepare("INSERT INTO runs(id,device,mode,seed,status,started_at,content_version) VALUES(?,?,?,?, 'ready', ?,2)").run(id,asDevice,mode,'same-deterministic-seed',Date.now());
    return sqlite.prepare('SELECT * FROM runs WHERE id=?').get(id);
  },async call(path,body,asDevice=device){
    const response=await api(new Request('https://catalog.test/api/'+path+(!body?(path.includes('?')?'&':'?')+'device='+asDevice:''),body?{method:'POST',body:JSON.stringify({device:asDevice,...body})}:{}));
    return {httpStatus:response.status,...await response.json()};
  }};
}

function insertHistory(f,count,target){
  const run=f.run('historical-run');
  const statement=f.sqlite.prepare('INSERT INTO answers(run_id,position,question_id,result,received_at) VALUES(?,?,?,?,?)');
  for(let i=0;i<count;i++)statement.run(run.id,i,'old-question-'+i,JSON.stringify({familyId:i===0?target:'historical-unrelated-'+i}),i+1);
  f.sqlite.prepare("UPDATE runs SET status='crashed',question_index=?,finished_at=? WHERE id=?").run(count,Date.now(),run.id);
}

const geography=new Set(['Geografie','Erdkunde','Flächen','Meereshöhen','Längen','Bauwerkshöhen']);
const broadArea=category=>geography.has(category)?'geography':category;
function describeFamily(f,family,category,difficulty){
  f.sqlite.prepare("UPDATE question_catalog SET category=?,difficulty=?,content_json=json_set(content_json,'$.category',?,'$.difficulty',?) WHERE family_id=?").run(category,difficulty,category,difficulty,family);
}

test('free Mix treats geography properties as one area and rotates subjects inside its height band',async()=>{
  const f=fixture({freeFamilies:80,dailyFamilies:0}),realNow=Date.now;
  Date.now=()=>1234567890;
  try{
    const areas=['Film','Literatur','Kultur','Gründungen'],geo=[...geography];
    for(const {family_id} of f.sqlite.prepare("SELECT DISTINCT family_id FROM question_catalog WHERE pool='free'").all()){
      const index=Number(family_id.split(':').at(-1)),other=family_id.includes(':general:')&&index<40;
      describeFamily(f,family_id,other?areas[index%4]:geo[index%geo.length],1);
    }
    const run=f.run('geography-heavy-mix','mix'),questions=[];
    for(let position=0;position<20;position++){
      f.sqlite.prepare('UPDATE runs SET question_index=? WHERE id=?').run(position,run.id);
      const row=f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(run.id),q=await f.catalog.claimFree(row,1);
      assert.ok(q);questions.push(q);assert.equal((await f.catalog.claimFree(row,1)).id,q.id);
    }
    assert.equal(broadArea(questions[0].category),'geography','only geography has entry questions in this deliberately skewed bank');
    assert.equal(questions[1].difficulty,1,'fresh culture stays inside the easy altitude band');
    const topics=questions.map(q=>broadArea(q.category));
    assert.ok(topics.filter(area=>area==='geography').length<=5);
    assert.ok(new Set(topics).size>=4);assert.equal(new Set(questions.map(q=>q.familyId)).size,20);
    for(let i=1;i<topics.length;i++)assert.ok(!topics.slice(Math.max(0,i-3),i).includes(topics[i]),'the previous three broad areas get a genuine cooldown, even at identical timestamps');
    assert.ok(questions.every(q=>q.difficulty===1));
  }finally{Date.now=realNow;f.sqlite.close();}
});

test('Mix unlocks its expert band at6000m; named modes retain their level preference',async()=>{
  const f=fixture({freeFamilies:8,dailyFamilies:0});
  try{
    for(const {family_id} of f.sqlite.prepare("SELECT DISTINCT family_id FROM question_catalog WHERE pool='free'").all())describeFamily(f,family_id,'Geografie',1);
    const film='fixture:free:general:0';describeFamily(f,film,'Film',3);
    const run=f.run('gentle-mix','mix');
    const first=await f.catalog.claimFree(run,1);assert.equal(first.category,'Geografie');
    f.sqlite.prepare('UPDATE runs SET question_index=1 WHERE id=?').run(run.id);
    const second=await f.catalog.claimFree(f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(run.id),1);
    assert.equal(second.difficulty,1,'a locked expert topic does not replace still available gentle content');
    f.sqlite.prepare('UPDATE runs SET question_index=2,altitude=6000 WHERE id=?').run(run.id);
    const expert=await f.catalog.claimFree(f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(run.id),3);
    assert.equal(expert.familyId,film,'the fresh expert area becomes preferred once its band is requested');
    describeFamily(f,'fixture:free:quantity:0','Film',2);
    const named=f.run('named-course','common','named-course-device-123');
    assert.equal((await f.catalog.claimFree(named,1)).difficulty,1);
    f.sqlite.prepare('UPDATE runs SET question_index=1 WHERE id=?').run(named.id);
    const next=await f.catalog.claimFree(f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(named.id),1);
    assert.equal(next.difficulty,1);assert.equal(next.type,'common','the named course is not silently widened into general Mix');
  }finally{f.sqlite.close();}
});

test('free Mix claims exactly its current height band and never falls back to another difficulty',async()=>{
  const f=fixture({freeFamilies:32,dailyFamilies:0});
  try{
    for(const [altitude,level] of [[2999,1],[3000,2],[5999,2],[6000,3]]){
      const run=f.run('mix-boundary-'+altitude,'mix','mix-boundary-device-'+altitude);
      f.sqlite.prepare('UPDATE runs SET altitude=?,start_altitude=10000,question_index=90 WHERE id=?').run(altitude,run.id);
      const row=f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(run.id);
      const question=await f.catalog.claimFree(row,level===1?3:1);
      assert.equal(question.difficulty,level,'actual height overrides stale preferred difficulty');
      assert.equal((await f.catalog.claimFree({...row,altitude:0},1)).id,question.id,'an existing slot reservation remains frozen');
    }
    for(const [altitude,level] of [[0,1],[3000,2],[6000,3]]){
      const run=f.run('mix-exhaust-'+level,'mix','mix-exhaust-device-'+level);
      f.sqlite.prepare('UPDATE runs SET altitude=? WHERE id=?').run(altitude,run.id);
      f.sqlite.prepare('UPDATE question_catalog SET enabled=CASE WHEN difficulty=? THEN 0 ELSE 1 END').run(level);
      assert.equal(await f.catalog.claimFree(f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(run.id),level),null,'other bands cannot replace an unavailable band');
    }
  }finally{f.sqlite.close();}
});

test('new Mix uses authored lessons only; specialist courses and existing slots remain available',async()=>{
  const f=fixture({freeFamilies:32,dailyFamilies:30});
  try{
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','wikidata')").run();
    const run=f.run('no-obscure-fallback','mix');
    assert.equal(await f.catalog.claimFree(run,1),null,'a fresh Wikidata relationship is not an authored school lesson');
    assert.equal(await f.catalog.dailyAvailable('2027-06-01','mix'),false,'daily cannot fall back to obscure rows either');
    await assert.rejects(()=>f.catalog.reserveDaily('2027-06-01','mix'),CatalogPoolExhaustedError);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,0);
    const specialist=await f.catalog.claimFree(f.run('specialist-wiki','common','separate-specialist-device-123'),1);
    assert.equal(specialist.basis,'wikidata','specialist course keeps its comparison bank');
    const eligible=f.sqlite.prepare("SELECT id,family_id FROM question_catalog WHERE pool='free' AND type='general' AND difficulty=1 LIMIT 1").get();
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','school') WHERE id=?").run(eligible.id);
    const school=await f.catalog.claimFree(run,1);assert.equal(school.id,eligible.id);assert.equal(school.basis,'school');
    // A reserved slot still resumes exactly that fact after a provenance edit.
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','wikidata') WHERE id=?").run(eligible.id);
    assert.equal((await f.catalog.claimFree(run,1)).id,school.id);
  }finally{f.sqlite.close();}
});

test('Mix statistics describe selectable lessons, including alias and personal exclusions',async()=>{
  const f=fixture({freeFamilies:8,dailyFamilies:0});
  try{
    const rows=f.sqlite.prepare("SELECT id,family_id FROM question_catalog WHERE pool='free' AND type='general' ORDER BY id LIMIT 3").all();
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','wikidata')").run();
    for(const {id} of rows)f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','school') WHERE id=?").run(id);
    const initial=await f.catalog.stats(f.device);
    assert.equal(initial.mixQuestions,3);assert.equal(initial.mixFamilies,3);assert.equal(initial.remainingMixFamilies,3);
    assert.ok(initial.remainingFreeFamilies>initial.remainingMixFamilies,'specialist bank is reported separately');
    f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)').run('old-daily-family',rows[0].family_id);
    f.sqlite.prepare('INSERT INTO daily_question_slots(day,position,family_id,question_id,content_json) VALUES(?,?,?,?,?)').run('old-day',0,'old-daily-family','old-question','{}');
    f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)').run('old-personal-family',rows[1].family_id);
    f.sqlite.prepare('INSERT INTO seen_questions(device,family_id,question_id,first_seen_at,run_id,position) VALUES(?,?,?,?,?,?)').run(f.device,'old-personal-family','old-personal-question',1,'old-personal-run',0);
    const after=await f.catalog.stats(f.device);
    assert.equal(after.mixQuestions,2);assert.equal(after.mixFamilies,2);assert.equal(after.remainingMixFamilies,1);
    assert.equal((await f.catalog.stats()).remainingMixFamilies,undefined,'anonymous count does not invent a player history');
  }finally{f.sqlite.close();}
});

test('arming consumes a family permanently even when the flight is abandoned; inverse modes cannot replay it',async()=>{
  const f=fixture({freeFamilies:8});
  try{
    const a=f.run('abandoned-a'),first=await f.catalog.claimFree(a,1);
    assert.ok(first);assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM seen_questions WHERE device=?').get(f.device).n,1);
    assert.deepEqual(await f.catalog.claimFree(a,1),first,'retry of the same position recovers its reservation');
    const b=f.run('abandoned-b'),next=await f.catalog.claimFree(b,1);
    assert.notEqual(next.familyId,first.familyId);
    const c=f.run('inverse-c','rare'),inverse=await f.catalog.claimFree(c,1);
    assert.notEqual(inverse.familyId,first.familyId);assert.notEqual(inverse.familyId,next.familyId);
    const peer=f.run('separate-device','common','another-catalog-device-123');
    assert.equal((await f.catalog.claimFree(peer,1)).familyId,first.familyId,'separate devices retain separate histories');
  }finally{f.sqlite.close();}
});

test('parallel next requests reserve one family per position and two separate runs never consume the same family',async()=>{
  const f=fixture({freeFamilies:8});
  try{
    const a=await f.call('start',{mode:'common'});
    const [one,two]=await Promise.all([f.call('next',{runId:a.id}),f.call('next',{runId:a.id})]);
    assert.equal(one.status,'flying');assert.deepEqual(one.question,two.question);assert.equal(one.deadline,two.deadline);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM seen_questions WHERE run_id=?').get(a.id).n,1);
    const b=await f.call('start',{mode:'common'}),c=await f.call('start',{mode:'common'});
    const [left,right]=await Promise.all([f.call('next',{runId:b.id}),f.call('next',{runId:c.id})]);
    assert.notEqual(left.question.familyId,right.question.familyId);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM seen_questions WHERE device=?').get(f.device).n,3);
  }finally{f.sqlite.close();}
});

test('complete historical exposure beyond 200 answers excludes old facts and every mapped inverse family',async()=>{
  const f=fixture({freeFamilies:4});
  try{
    const targets=f.sqlite.prepare("SELECT DISTINCT family_id FROM question_catalog WHERE pool='free' AND type='common' ORDER BY family_id LIMIT 2").all();
    f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)').run('old-comparison-with-four-facts',targets[0].family_id);
    f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)').run('old-comparison-with-four-facts',targets[1].family_id);
    insertHistory(f,225,'old-comparison-with-four-facts');
    await f.catalog.backfillDevice(f.device);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM seen_questions WHERE device=?').get(f.device).n,225);
    f.sqlite.prepare("UPDATE question_catalog SET enabled=0 WHERE pool='free' AND family_id NOT IN (?,?)").run(targets[0].family_id,targets[1].family_id);
    assert.equal(await f.catalog.claimFree(f.run('new-after-long-history'),1),null);
    assert.equal(await f.catalog.claimFree(f.run('inverse-after-long-history','rare'),1),null);
    const other=f.run('new-device','common','different-catalog-device-123');
    assert.ok(await f.catalog.claimFree(other,1));
    assert.equal((await f.catalog.stats(f.device)).remainingFreeFamilies,0);
  }finally{f.sqlite.close();}
});

test('legacy armed snapshots are recorded before another flight can expose the same fact',async()=>{
  const f=fixture({freeFamilies:3});
  try{
    const row=f.sqlite.prepare("SELECT * FROM question_catalog WHERE pool='free' AND type='common' LIMIT 1").get();
    const question=JSON.parse(row.content_json),old=f.run('armed-before-upgrade');
    f.sqlite.prepare("UPDATE runs SET status='flying',question_json=?,deadline=? WHERE id=?").run(JSON.stringify({...question,_limitMs:22000}),Date.now()+22000,old.id);
    const resumed=await f.call('run?id='+old.id);
    assert.equal(resumed.question.id,question.id);
    f.sqlite.prepare("UPDATE question_catalog SET enabled=0 WHERE pool='free' AND family_id<>?").run(question.familyId);
    const fresh=await f.call('start',{mode:'common'}),next=await f.call('next',{runId:fresh.id});
    assert.equal(next.status,'exhausted');assert.equal(next.poolExhausted,true);assert.equal(next.altitude,0);assert.equal(next.crashReason,null);
    assert.equal((await f.call('run?id='+old.id)).question.id,question.id,'resume is the same active question, not a new exposure');
  }finally{f.sqlite.close();}
});

test('exhausted free courses end visibly without a crash, known question, or generated clone',async()=>{
  const f=fixture({freeFamilies:2});
  try{
    const families=new Set();
    for(let i=0;i<2;i++){
      const run=await f.call('start',{mode:'common'}),armed=await f.call('next',{runId:run.id});
      assert.equal(armed.status,'flying');families.add(armed.question.familyId);
    }
    assert.equal(families.size,2);
    const fresh=await f.call('start',{mode:'common'}),ended=await f.call('next',{runId:fresh.id});
    assert.equal(ended.httpStatus,200);assert.equal(ended.status,'exhausted');assert.equal(ended.poolExhausted,true);assert.equal(ended.question,null);assert.equal(ended.deadline,null);
    assert.equal((await f.call('next',{runId:fresh.id})).status,'exhausted');
    const history=await f.call('history');assert.ok(history.flights.some(item=>item.id===fresh.id&&item.status==='exhausted'));
    const stats=await f.call('stats');assert.equal(stats.exhausted,1);assert.equal(stats.crashes,0);
  }finally{f.sqlite.close();}
});

test('daily reservations never repeat across days or inverse modes and exhaustion reserves no partial day',async()=>{
  const f=fixture({dailyFamilies:30});
  try{
    const first=await f.catalog.reserveDaily('2026-11-19','rare');
    const second=await f.catalog.reserveDaily('2026-11-20','common');
    assert.equal(first.length,10);assert.equal(second.length,10);
    assert.deepEqual(first.map(q=>q.difficulty),[1,1,1,1,1,1,1,1,2,2]);
    const used=new Set(first.map(q=>q.familyId));assert.ok(second.every(q=>!used.has(q.familyId)));
    const count=f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n;
    assert.equal(count,20);
    assert.equal(await f.catalog.dailyAvailable('2026-11-23','rare'),true);
    const third=await f.catalog.reserveDaily('2026-11-23','rare');
    assert.equal(third.length,10);assert.ok(third.every(q=>!used.has(q.familyId)&&!second.some(other=>other.familyId===q.familyId)));
    assert.equal(await f.catalog.dailyAvailable('2026-11-24','common'),false);
    await assert.rejects(()=>f.catalog.reserveDaily('2026-11-24','common'),CatalogPoolExhaustedError);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,count+10,'insufficient pool consumes no partial day');
  }finally{f.sqlite.close();}
});

test('a crash between daily reservation and snapshot freeze recovers the exact previously reserved set',async()=>{
  const f=fixture({dailyFamilies:14});
  try{
    const first=await f.catalog.reserveDaily('2026-11-19','rare');
    assert.equal(await f.catalog.dailyAvailable('2026-11-19','rare'),true);
    assert.deepEqual(await f.catalog.reserveDaily('2026-11-19','rare'),first);
    assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM daily_question_slots WHERE day='2026-11-19'").get().n,10);
  }finally{f.sqlite.close();}
});

test('simultaneous daily starts freeze one shared set and its permanently reserved facts stay outside free games',async()=>{
  const f=fixture({freeFamilies:5,dailyFamilies:30});
  try{
    const peer='catalog-daily-peer-1234567';
    const [a,b]=await Promise.all([f.call('start',{mode:'daily'}),f.call('start',{mode:'daily'},peer)]);
    const [qa,qb]=await Promise.all([f.call('next',{runId:a.id}),f.call('next',{runId:b.id},peer)]);
    assert.deepEqual(qa.question,qb.question);assert.equal(qa.timeLimitMs,qb.timeLimitMs);
    const dailyFamily=qa.question.familyId;
    assert.equal(f.sqlite.prepare('SELECT (SELECT COUNT(*) FROM daily_challenges)+(SELECT COUNT(*) FROM daily_challenge_revisions) AS n').get().n,1);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,10);
    const free=await f.call('start',{mode:'mix'}),question=await f.call('next',{runId:free.id});
    assert.notEqual(question.question.familyId,dailyFamily);
    assert.equal(f.sqlite.prepare('SELECT pool FROM question_catalog WHERE id=?').get(question.question.id).pool,'free');
  }finally{f.sqlite.close();}
});

test('an empty daily catalog consumes no attempt and reports an explicit safe exhaustion error',async()=>{
  const f=fixture({seed:false});
  try{
    const info=await f.call('daily');assert.equal(info.available,false);assert.equal(info.poolExhausted,true);assert.equal(info.attempt,null);
    const start=await f.call('start',{mode:'daily'});assert.equal(start.httpStatus,409);assert.equal(start.code,'QUESTION_POOL_EXHAUSTED');assert.equal(start.poolExhausted,true);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM runs').get().n,0);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,0);
    const stats=await f.call('catalog');assert.equal(stats.questions,0);assert.equal(stats.families,0);
    assert.equal('content_json' in stats,false);assert.equal('question' in stats,false);
  }finally{f.sqlite.close();}
});

test('the mixed day has the exact 3/4/3 progression, mixed subjects and quarantined knowledge',async()=>{
  const f=fixture({freeFamilies:40,dailyFamilies:40});
  try{
    const day=await f.catalog.reserveDaily('2027-02-01','mix');
    assert.equal(day.length,10);assert.equal(new Set(day.map(q=>q.familyId)).size,10);
    assert.deepEqual([...new Set(day.map(q=>q.type))].sort(),['common','earlier','general','later','rare']);
    assert.equal(day.filter(q=>q.type==='general').length,4);
    const counts=new Map();for(const q of day)counts.set(q.category,(counts.get(q.category)||0)+1);
    assert.ok(counts.size>=5);assert.ok([...counts.values()].every(n=>n<=2));
    assert.deepEqual(day.map(q=>q.difficulty),[1,1,1,2,2,2,2,3,3,3]);
    assert.deepEqual(await f.catalog.reserveDaily('2027-02-01','mix'),day);
    const second=await f.catalog.reserveDaily('2027-02-02','mix');
    assert.ok(second.every(q=>!day.some(old=>old.familyId===q.familyId)));
    f.sqlite.prepare("UPDATE question_catalog SET enabled=0 WHERE family_id NOT IN (SELECT family_id FROM daily_question_slots)").run();
    assert.equal(await f.catalog.claimFree(f.run('free-after-mixed'),1),null,'daily knowledge stays unavailable even for another device');
  }finally{f.sqlite.close();}
});

test('mixed days exclude historical exposure from every device, including legacy aliases',async()=>{
  const f=fixture({freeFamilies:30,dailyFamilies:30});
  try{
    const family=f.sqlite.prepare("SELECT family_id FROM question_catalog WHERE pool='free' AND type='general' AND difficulty=1 LIMIT 1").get().family_id;
    f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)').run('historical-author-question',family);
    insertHistory(f,225,'historical-author-question');
    const day=await f.catalog.reserveDaily('2027-03-01','mix');
    assert.equal(day.some(q=>q.familyId===family),false);
    assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM seen_questions WHERE family_id='historical-author-question'").get().n,1);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,10);
  }finally{f.sqlite.close();}
});

test('already frozen older mixed rounds keep their saved order and difficulty',async()=>{
  const f=fixture({dailyFamilies:30});
  try{
    const date='2027-03-01-old',saved=await f.catalog.reserveDaily(date,'rare');
    assert.deepEqual(saved.map(q=>q.difficulty),[1,1,1,1,1,1,1,1,2,2]);
    f.sqlite.prepare('INSERT INTO daily_challenges(day,mode,questions_json,created_at) VALUES(?,?,?,?)').run(date,'mix',JSON.stringify(saved),Date.now());
    f.sqlite.prepare('UPDATE question_catalog SET enabled=0').run();
    assert.equal(await f.catalog.dailyAvailable(date,'mix'),true);
    assert.deepEqual(await f.catalog.reserveDaily(date,'mix'),saved,'the new policy only chooses new immutable day sets');
  }finally{f.sqlite.close();}
});

test('an advertised mixed day requires all three difficulty bands and several subjects',async()=>{
  for(const shortage of ['easy','medium','hard','topics']){
    const f=fixture({freeFamilies:30,dailyFamilies:30});
    try{
      if(shortage==='topics')f.sqlite.prepare("UPDATE question_catalog SET category='Only one topic'").run();
      else f.sqlite.prepare('UPDATE question_catalog SET enabled=0 WHERE difficulty=?').run({easy:1,medium:2,hard:3}[shortage]);
      assert.equal(await f.catalog.dailyAvailable('2027-03-03','mix'),false);
      await assert.rejects(()=>f.catalog.reserveDaily('2027-03-03','mix'),CatalogPoolExhaustedError);
      assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,0);
    }finally{f.sqlite.close();}
  }
});

test('school subjects take priority without forcing comparison styles or scrambling difficulty',async()=>{
  const f=fixture({freeFamilies:40,dailyFamilies:40});
  try{
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','wikidata')").run();
    const subjects=['Mathematik','Biologie','Chemie','Physik','Deutsch','Geschichte','Informatik','Englisch'];
    // Mark an ample set of one-answer school questions at every level.
    // Daily mode must accept a subject mix made entirely of general questions.
    const families=f.sqlite.prepare("SELECT DISTINCT family_id FROM question_catalog WHERE pool='daily' ORDER BY family_id").all();
    let i=0;
    for(const {family_id} of families){
      describeFamily(f,family_id,subjects[i++%subjects.length],1+(Math.floor(i/subjects.length)%3));
      f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','school') WHERE family_id=?").run(family_id);
    }
    // Remove opposite variants rather than changing immutable IDs or families.
    f.sqlite.prepare("DELETE FROM question_catalog WHERE pool='daily' AND type IN ('rare','later')").run();
    f.sqlite.prepare("UPDATE question_catalog SET type='general',content_json=json_set(content_json,'$.type','general') WHERE pool='daily'").run();
    const day=await f.catalog.reserveDaily('2027-04-01','mix');
    assert.deepEqual(day.map(q=>q.difficulty),[1,1,1,2,2,2,2,3,3,3]);
    assert.ok(day.every(q=>q.basis==='school'));
    assert.equal(new Set(day.map(q=>q.type)).size,1);
    const counts=new Map();for(const q of day)counts.set(q.category,(counts.get(q.category)||0)+1);
    assert.ok(counts.size>=5);assert.ok([...counts.values()].every(n=>n<=2));
    assert.deepEqual(await f.catalog.reserveDaily('2027-04-01','mix'),day);
  }finally{f.sqlite.close();}
});

test('an ample editorial catalog combines school, literature, music and worldviews with the exact 3/4/3 lesson',async()=>{
  const f=fixture({freeFamilies:60,dailyFamilies:60});
  try{
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','wikidata')").run();
    const subjects=['Mathematik','Biologie','Chemie','Physik','Deutsch','Literatur','Musik','Religionen & Weltanschauungen','Kunst','Sport','Alltagswissenschaft'];
    const cultures=new Set(subjects.slice(5));
    const families=f.sqlite.prepare("SELECT DISTINCT family_id FROM question_catalog WHERE pool='daily' ORDER BY family_id").all();
    for(const [i,{family_id}] of families.entries()){
      const category=subjects[i%subjects.length],difficulty=1+(Math.floor(i/subjects.length)%3),basis=cultures.has(category)?'curated':'school';
      describeFamily(f,family_id,category,difficulty);
      f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis',?) WHERE family_id=?").run(basis,family_id);
    }
    f.sqlite.prepare("DELETE FROM question_catalog WHERE pool='daily' AND type IN ('rare','later')").run();
    f.sqlite.prepare("UPDATE question_catalog SET type='general',content_json=json_set(content_json,'$.type','general') WHERE pool='daily'").run();
    const seen=new Set();
    for(const date of ['2027-05-01','2027-05-02']){
      const day=await f.catalog.reserveDaily(date,'mix');
      assert.deepEqual(day.map(q=>q.difficulty),[1,1,1,2,2,2,2,3,3,3]);
      assert.ok(day.filter(q=>q.basis==='school').length>=6,'new daily Mix prefers a school majority');
      for(const category of ['Literatur','Musik','Religionen & Weltanschauungen'])assert.ok(day.some(q=>q.category===category),category);
      assert.ok(day.every(q=>['school','curated'].includes(q.basis)),'authored culture is not hidden by the Wikidata bank');
      for(const q of day){assert.equal(seen.has(q.familyId),false);seen.add(q.familyId);}
      const counts=new Map();for(const q of day)counts.set(broadArea(q.category),(counts.get(broadArea(q.category))||0)+1);
      assert.ok([...counts.values()].every(n=>n<=2));
    }
    // Six school facts from one remaining subject can still form a lesson:
    // the preferred subject cap may relax, while exact tiers never do.
    f.sqlite.prepare("UPDATE question_catalog SET category='Mathematik',content_json=json_set(content_json,'$.category','Mathematik') WHERE json_extract(content_json,'$.basis')='school'").run();
    const concentrated=await f.catalog.reserveDaily('2027-05-03','mix');
    assert.equal(concentrated.filter(q=>q.basis==='school').length,6);
    for(const category of ['Literatur','Musik','Religionen & Weltanschauungen'])assert.ok(concentrated.some(q=>q.category===category));
    assert.deepEqual(concentrated.map(q=>q.difficulty),[1,1,1,2,2,2,2,3,3,3]);
    f.sqlite.prepare("UPDATE question_catalog SET enabled=0 WHERE category='Religionen & Weltanschauungen'").run();
    const fallback=await f.catalog.reserveDaily('2027-05-04','mix');
    assert.deepEqual(fallback.map(q=>q.difficulty),[1,1,1,2,2,2,2,3,3,3]);
    assert.ok(fallback.every(q=>q.category!=='Religionen & Weltanschauungen'),'subject shortage relaxes a preference instead of a difficulty band');
    assert.ok(fallback.filter(q=>q.basis==='school').length>=6,'missing culture does not remove a feasible school majority');
  }finally{f.sqlite.close();}
});

test('3/4/3 availability checks unique families shared across difficulty variants',async()=>{
  const f=fixture({freeFamilies:0,dailyFamilies:12});
  try{
    // Leave three hard facts, four medium facts, and three easy variants. Two
    // easy variants are the same semantic facts needed by the hard band, so
    // naive per-level counts would advertise an impossible ten-question set.
    f.sqlite.prepare("UPDATE question_catalog SET enabled=0").run();
    const families=f.sqlite.prepare("SELECT DISTINCT family_id FROM question_catalog WHERE type='common' AND pool='daily' ORDER BY family_id").all().slice(0,7).map(r=>r.family_id);
    for(let i=0;i<families.length;i++){
      describeFamily(f,families[i],'Subject '+i%4,i<4?2:3);
      f.sqlite.prepare("UPDATE question_catalog SET enabled=1 WHERE family_id=?").run(families[i]);
    }
    for(const family of families.slice(4,7)){
      f.sqlite.prepare("UPDATE question_catalog SET difficulty=1,content_json=json_set(content_json,'$.difficulty',1) WHERE family_id=? AND type='rare'").run(family);
    }
    assert.equal(await f.catalog.dailyAvailable('2027-04-02','mix'),false);
    await assert.rejects(()=>f.catalog.reserveDaily('2027-04-02','mix'),CatalogPoolExhaustedError);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,0);
  }finally{f.sqlite.close();}
});

test('the planner saves easy-only facts for opening slots when shared variants are needed later',async()=>{
  const f=fixture({freeFamilies:0,dailyFamilies:12});
  try{
    f.sqlite.prepare("UPDATE question_catalog SET enabled=0").run();
    const families=f.sqlite.prepare("SELECT DISTINCT family_id FROM question_catalog WHERE type='common' AND pool='daily' ORDER BY family_id").all().slice(0,10).map(r=>r.family_id);
    for(let i=0;i<families.length;i++){
      describeFamily(f,families[i],'Subject '+i%5,i<3?1:i<7?2:3);
      f.sqlite.prepare("UPDATE question_catalog SET enabled=1 WHERE family_id=?").run(families[i]);
    }
    // The hard facts also look eligible at the easy tier. Picking them
    // now would strand the last three slots; future-family matching avoids it.
    for(const family of families.slice(7,10))f.sqlite.prepare("UPDATE question_catalog SET difficulty=1,content_json=json_set(content_json,'$.difficulty',1) WHERE family_id=? AND type='rare'").run(family);
    assert.equal(await f.catalog.dailyAvailable('2027-04-03','mix'),true);
    const day=await f.catalog.reserveDaily('2027-04-03','mix');
    assert.deepEqual(day.map(q=>q.difficulty),[1,1,1,2,2,2,2,3,3,3]);
    assert.equal(new Set(day.map(q=>q.familyId)).size,10);
    assert.deepEqual(new Set(day.slice(0,3).map(q=>q.familyId)),new Set(families.slice(0,3)));
    assert.deepEqual(new Set(day.slice(7).map(q=>q.familyId)),new Set(families.slice(7)));
  }finally{f.sqlite.close();}
});

test('a free exposure racing the mixed-day insert invalidates the whole plan and safely retries',async()=>{
  const f=fixture({freeFamilies:30,dailyFamilies:30});
  try{
    const run=f.run('racing-free'),injected=[];
    const catalog=createCatalog({all:async(sql,params)=>f.sqlite.prepare(sql).all(...params),run:async(sql,params)=>{
      if(sql.includes('WITH chosen(position,family_id,question_id,content_json)')&&!injected.length){
        for(let i=0;i<params.length-1;i+=4){
          const q=JSON.parse(params[i+3]);if(q.type!=='general')continue;
          f.sqlite.prepare('INSERT INTO seen_questions(device,family_id,question_id,first_seen_at,run_id,position) VALUES(?,?,?,?,?,?)').run(f.device,q.familyId,q.id,Date.now(),run.id,0);injected.push(q.familyId);break;
        }
      }
      return f.sqlite.prepare(sql).run(...params);
    }});
    const questions=await catalog.reserveDaily('2027-03-02','mix');
    assert.equal(injected.length,1);assert.equal(questions.length,10);
    assert.ok(questions.every(q=>q.familyId!==injected[0]));
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,10);
  }finally{f.sqlite.close();}
});

test('an import racing metadata or atomic reservation cannot change the ordered daily difficulty',async()=>{
  for(const phase of ['content','insert']){
    const f=fixture({freeFamilies:40,dailyFamilies:40});
    try{
      let edited=null,attempts=0;
      function changeDifficulty(id){
        edited=id;
        f.sqlite.prepare("UPDATE question_catalog SET difficulty=3,content_json=json_set(content_json,'$.difficulty',3) WHERE id=?").run(id);
      }
      const catalog=createCatalog({all:async(sql,params)=>{
        if(phase==='content'&&!edited&&sql.startsWith('SELECT id,content_json FROM question_catalog WHERE id IN'))changeDifficulty(params[0]);
        return f.sqlite.prepare(sql).all(...params);
      },run:async(sql,params)=>{
        if(sql.includes('WITH chosen(position,family_id,question_id,content_json)')){
          attempts++;
          if(phase==='insert'&&!edited)changeDifficulty(JSON.parse(params[3]).id);
        }
        return f.sqlite.prepare(sql).run(...params);
      }});
      const day=await catalog.reserveDaily('2027-04-04-'+phase,'mix');
      assert.ok(edited);assert.deepEqual(day.map(q=>q.difficulty),[1,1,1,2,2,2,2,3,3,3]);
      assert.equal(day.slice(0,3).some(q=>q.id===edited),false);
      assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,10);
      if(phase==='insert')assert.ok(attempts>=2,'the stale entire plan was rejected, then retried atomically');
    }finally{f.sqlite.close();}
  }
});

test('a provenance edit during daily planning never freezes an unreviewed relationship',async()=>{
  for(const phase of ['content','insert']){
    const f=fixture({freeFamilies:40,dailyFamilies:40});
    try{
      let edited=null;
      const obscure=id=>{edited=id;f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','wikidata') WHERE id=?").run(id);};
      const catalog=createCatalog({all:async(sql,params)=>{
        if(phase==='content'&&!edited&&sql.startsWith('SELECT id,content_json FROM question_catalog WHERE id IN'))obscure(params[0]);
        return f.sqlite.prepare(sql).all(...params);
      },run:async(sql,params)=>{
        if(phase==='insert'&&!edited&&sql.includes('WITH chosen(position,family_id,question_id,content_json)'))obscure(JSON.parse(params[3]).id);
        return f.sqlite.prepare(sql).run(...params);
      }});
      const day=await catalog.reserveDaily('2027-06-02-'+phase,'mix');
      assert.ok(edited);assert.equal(day.length,10);assert.ok(day.every(q=>['school','curated'].includes(q.basis)));
      assert.equal(day.some(q=>q.id===edited),false);assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,10);
    }finally{f.sqlite.close();}
  }
});

test('catalog constraints reject moving a fact or family and inconsistent stored question content',()=>{
  const f=fixture({freeFamilies:1,dailyFamilies:12});
  try{
    const row=f.sqlite.prepare("SELECT * FROM question_catalog WHERE pool='free' LIMIT 1").get();
    const content=JSON.parse(row.content_json);
    assert.throws(()=>f.sqlite.prepare('UPDATE question_fact_families SET family_id=? WHERE family_id=?').run('changed',row.family_id),/immutable/);
    assert.throws(()=>f.sqlite.prepare('UPDATE question_catalog SET pool=? WHERE id=?').run('daily',row.id),/immutable/);
    assert.throws(()=>f.sqlite.prepare('UPDATE question_catalog SET content_json=? WHERE id=?').run(JSON.stringify({...content,familyId:'wrong'}),row.id),/constraint|CHECK/i);
    assert.throws(()=>f.sqlite.prepare('UPDATE question_catalog SET content_json=? WHERE id=?').run(JSON.stringify({...content,factKeys:['unregistered-fact']}),row.id),/fact.*family/i);
  }finally{f.sqlite.close();}
});

test('catalog edits after arming never change the visible question or the grading snapshot',async()=>{
  const f=fixture({freeFamilies:4});
  try{
    const started=await f.call('start',{mode:'common'}),armed=await f.call('next',{runId:started.id});
    const full=JSON.parse(f.sqlite.prepare('SELECT question_json FROM runs WHERE id=?').get(armed.id).question_json);
    const changed={...full,prompt:'Eine später redigierte Katalogfrage.',correctId:full.options.find(o=>o.id!==full.correctId).id};
    f.sqlite.prepare('UPDATE question_catalog SET content_json=? WHERE id=?').run(JSON.stringify(changed),full.id);
    const resumed=await f.call('run?id='+armed.id);assert.equal(resumed.question.prompt,full.prompt);assert.equal(resumed.deadline,armed.deadline);
    const answered=await f.call('answer',{runId:armed.id,questionId:full.id,questionIndex:armed.index,choiceId:full.correctId});
    assert.equal(answered.result.correct,true);assert.equal(answered.result.correctId,full.correctId);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM seen_questions WHERE run_id=?').get(armed.id).n,1);
  }finally{f.sqlite.close();}
});

test('daily availability uses all remaining gentle questions when entry or intermediate slots are scarce',async()=>{
  const f=fixture({dailyFamilies:30});
  try{
    // Keep only three introductory families and the seven intermediate ones.
    f.sqlite.prepare("UPDATE question_catalog SET enabled=0 WHERE pool='daily' AND type IN ('common','rare') AND difficulty=1 AND family_id NOT IN ('fixture:daily:quantity:0','fixture:daily:quantity:1','fixture:daily:quantity:2')").run();
    assert.equal(await f.catalog.dailyAvailable('2026-11-19','rare'),true);
    const day=await f.catalog.reserveDaily('2026-11-19','rare');
    assert.deepEqual(day.map(q=>q.difficulty),[1,1,1,2,2,2,2,2,2,2]);
    assert.equal(new Set(day.map(q=>q.familyId)).size,10);
    assert.deepEqual(await f.catalog.reserveDaily('2026-11-19','rare'),day);
  }finally{f.sqlite.close();}
  const entryOnly=fixture({dailyFamilies:14});
  try{
    entryOnly.sqlite.prepare("UPDATE question_catalog SET enabled=0 WHERE pool='daily' AND difficulty=2").run();
    assert.equal(await entryOnly.catalog.dailyAvailable('2026-11-19','rare'),true);
    assert.ok((await entryOnly.catalog.reserveDaily('2026-11-19','rare')).every(q=>q.difficulty===1));
  }finally{entryOnly.sqlite.close();}
});
test('daily shortage never falls back to expert difficulty or reserves a partial set',async()=>{
  const f=fixture({dailyFamilies:12});
  try{
    f.sqlite.prepare("UPDATE question_catalog SET difficulty=3,content_json=json_set(content_json,'$.difficulty',3) WHERE pool='daily' AND difficulty=2").run();
    assert.equal(await f.catalog.dailyAvailable('2026-11-19','rare'),false);
    await assert.rejects(()=>f.catalog.reserveDaily('2026-11-19','rare'),CatalogPoolExhaustedError);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM daily_question_slots').get().n,0);
  }finally{f.sqlite.close();}
});


test('Großer Mix reopens every free question type while school Mix stays editorial and height-banded',async()=>{
  const f=fixture({freeFamilies:8,dailyFamilies:0});
  try{
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','wikidata')").run();
    const school=f.run('school-stays-editorial','mix');
    assert.equal(await f.catalog.claimFree(school,1),null);
    const explore=f.run('full-bank-easy','explore'),types=new Set(),families=new Set();
    for(let position=0;position<18;position++){
      f.sqlite.prepare('UPDATE runs SET question_index=? WHERE id=?').run(position,explore.id);
      const row=f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(explore.id),q=await f.catalog.claimFree(row,3);
      assert.ok(q);assert.equal(q.difficulty,1);assert.equal(q.basis,'wikidata');
      assert.equal(families.has(q.familyId),false);families.add(q.familyId);types.add(q.type);
      assert.equal((await f.catalog.claimFree({...row,altitude:6000},3)).id,q.id,'an already reserved question stays frozen');
    }
    assert.ok(types.has('general'),'old relationship questions are playable again');
    assert.ok(types.has('common')||types.has('rare'));assert.ok(types.has('earlier')||types.has('later'));
    assert.equal(families.size,18);
  }finally{f.sqlite.close();}
});

test('Großer Mix shares seen families with school Mix and comparison courses in both directions',async()=>{
  const f=fixture({freeFamilies:32,dailyFamilies:0});
  try{
    const first=await f.catalog.claimFree(f.run('school-first','mix'),1);
    const second=await f.catalog.claimFree(f.run('full-after-school','explore'),1);
    assert.notEqual(second.familyId,first.familyId);
    const third=await f.catalog.claimFree(f.run('school-after-full','mix'),1);
    assert.ok(![first.familyId,second.familyId].includes(third.familyId));
    const common=await f.catalog.claimFree(f.run('common-after-full','common'),1);
    const fullAgain=await f.catalog.claimFree(f.run('full-after-common','explore'),1);
    assert.ok(![first.familyId,second.familyId,third.familyId,common.familyId].includes(fullAgain.familyId));
    for(const [altitude,level] of [[2999,1],[3000,2],[5999,2],[6000,3]]){
      const row=f.run('full-band-'+altitude,'explore','full-band-device-'+altitude);
      f.sqlite.prepare('UPDATE runs SET altitude=?,start_altitude=9000,question_index=100 WHERE id=?').run(altitude,row.id);
      const q=await f.catalog.claimFree(f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(row.id),1);
      assert.equal(q.difficulty,level);
    }
  }finally{f.sqlite.close();}
});

test('full-bank statistics exclude protected and personally seen aliases instead of advertising total source facts',async()=>{
  const f=fixture({freeFamilies:8,dailyFamilies:0});
  try{
    const initial=await f.catalog.stats(f.device);
    assert.equal(initial.fullBankQuestions,40);assert.equal(initial.fullBankFamilies,24);assert.equal(initial.remainingFullBankFamilies,24);
    const rows=f.sqlite.prepare("SELECT id,family_id FROM question_catalog WHERE pool='free' AND type='general' ORDER BY id LIMIT 2").all();
    f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)').run('full-old-day',rows[0].family_id);
    f.sqlite.prepare('INSERT INTO daily_question_slots(day,position,family_id,question_id,content_json) VALUES(?,?,?,?,?)').run('full-old-day',0,'full-old-day','full-old-question','{}');
    f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)').run('full-old-personal',rows[1].family_id);
    f.sqlite.prepare('INSERT INTO seen_questions(device,family_id,question_id,first_seen_at,run_id,position) VALUES(?,?,?,?,?,?)').run(f.device,'full-old-personal','full-old-personal-question',1,'full-old-personal-run',0);
    const after=await f.catalog.stats(f.device);
    assert.equal(after.fullBankQuestions,39);assert.equal(after.fullBankFamilies,23);assert.equal(after.remainingFullBankFamilies,22);
    assert.equal(after.remainingFullBankFamilies,after.remainingFreeFamilies);
    assert.equal((await f.catalog.stats()).remainingFullBankFamilies,undefined);
    const explore=f.run('full-alias-exclusions','explore');
    for(let i=0;i<16;i++){
      f.sqlite.prepare('UPDATE runs SET question_index=? WHERE id=?').run(i,explore.id);
      const q=await f.catalog.claimFree(f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(explore.id),1);
      assert.ok(q);assert.ok(!rows.some(row=>row.family_id===q.familyId));
    }
  }finally{f.sqlite.close();}
});

// Import aliases are an overlap graph: a renamed/split historical family may
// connect current families through several edges, including cycles.
test('Big Mix excludes connected aliases in either direction across modes and later alias imports',async()=>{
  const f=fixture({freeFamilies:4,dailyFamilies:0});
  try{
    const families=[0,1,2].map(i=>'fixture:free:general:'+i),[a,b,c]=families;
    f.sqlite.prepare('UPDATE question_catalog SET enabled=CASE WHEN family_id=? THEN 1 ELSE 0 END').run(a);
    const run=f.run('alias-abandoned-explore','explore'),first=await f.catalog.claimFree(run,1);
    assert.equal(first.familyId,a);
    const alias=f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)');
    // Neither legacy id is a catalog row. A one-way or one-hop join misses B/C.
    for(const edge of [[a,'legacy-one'],['legacy-two','legacy-one'],['legacy-two',b],[b,c],[c,b]])alias.run(...edge);
    f.sqlite.prepare('UPDATE question_catalog SET enabled=CASE WHEN family_id IN (?,?,?) THEN 1 ELSE 0 END').run(...families);
    assert.deepEqual(await f.catalog.claimFree(run,1),first,'the same abandoned slot remains resumable');
    assert.equal(await f.catalog.claimFree(f.run('alias-new-explore','explore'),1),null);
    assert.equal(await f.catalog.claimFree(f.run('alias-switched-mix','mix'),1),null,'changing modes cannot bypass an alias');
    const state=await f.catalog.stats(f.device);
    assert.equal(state.fullBankFamilies,3);assert.equal(state.remainingFullBankFamilies,0);assert.equal(state.remainingMixFamilies,0);
    const dailyRun=f.run('alias-daily-seen-check');
    const question=JSON.parse(f.sqlite.prepare('SELECT content_json FROM question_catalog WHERE family_id=? LIMIT 1').get(c).content_json);
    assert.equal(await f.catalog.markDailySeen(dailyRun,question),false,'daily exposure uses the same complete personal alias graph');
    const peer=await f.catalog.claimFree(f.run('alias-peer-explore','explore','alias-other-device-123'),1);
    assert.ok(peer,'one device never consumes another device\'s free history');
  }finally{f.sqlite.close();}
});

test('a frozen day quarantines every connected alias from Big Mix and its available counts',async()=>{
  const f=fixture({freeFamilies:4,dailyFamilies:0});
  try{
    const families=[0,1,2].map(i=>'fixture:free:general:'+i),[a,b,c]=families;
    f.sqlite.prepare('UPDATE question_catalog SET enabled=CASE WHEN family_id IN (?,?,?) THEN 1 ELSE 0 END').run(...families);
    const alias=f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)');
    for(const edge of [[a,'retired-day-one'],['retired-day-two','retired-day-one'],['retired-day-two',b],[c,b]])alias.run(...edge);
    const saved=f.sqlite.prepare('SELECT id,content_json FROM question_catalog WHERE family_id=? LIMIT 1').get(a);
    f.sqlite.prepare('INSERT INTO daily_question_slots(day,position,family_id,question_id,content_json) VALUES(?,?,?,?,?)').run('alias-frozen-day',0,a,saved.id,saved.content_json);
    assert.equal(await f.catalog.claimFree(f.run('alias-day-explore','explore'),1),null);
    const state=await f.catalog.stats(f.device);
    assert.equal(state.fullBankFamilies,0);assert.equal(state.freeFamilies,0);assert.equal(state.dailyFamilies,3);
    assert.equal(state.remainingFullBankFamilies,0);assert.equal(state.remainingMixFamilies,0);
    assert.equal(f.sqlite.prepare('SELECT content_json FROM daily_question_slots WHERE day=?').get('alias-frozen-day').content_json,saved.content_json,'the saved daily question is untouched');
  }finally{f.sqlite.close();}
});

test('a free claim atomically rejects an alias exposed after selection and before the insert',async()=>{
  const f=fixture({freeFamilies:4,dailyFamilies:0});
  try{
    const a='fixture:free:general:0',b='fixture:free:general:1';
    f.sqlite.prepare('UPDATE question_catalog SET enabled=CASE WHEN family_id=? THEN 1 ELSE 0 END').run(b);
    f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)').run(a,'race-retired');
    f.sqlite.prepare('INSERT INTO question_family_aliases(alias_family_id,family_id) VALUES(?,?)').run('race-retired',b);
    const other=f.run('alias-raced-exposure','explore'),run=f.run('alias-raced-claim','explore');
    let raced=false;
    const racing=createCatalog({
      all:async(sql,params)=>f.sqlite.prepare(sql).all(...params),
      run:async(sql,params)=>{
        if(!raced&&sql.includes('INSERT OR IGNORE INTO seen_questions')&&sql.includes("WHERE EXISTS(SELECT 1 FROM runs WHERE id=? AND device=? AND question_index=? AND status='ready')")){
          raced=true;
          f.sqlite.prepare('INSERT INTO seen_questions(device,family_id,question_id,first_seen_at,run_id,position) VALUES(?,?,?,?,?,?)').run(f.device,a,a+':general',Date.now(),other.id,0);
        }
        return f.sqlite.prepare(sql).run(...params);
      }
    });
    assert.equal(await racing.claimFree(run,1),null,'the stale candidate must not become a second semantic exposure');
    assert.equal(raced,true);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM seen_questions WHERE device=?').get(f.device).n,1);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM seen_questions WHERE run_id=?').get(run.id).n,0);
  }finally{f.sqlite.close();}
});


test('school Mix rotates exercise models before reusing a model, without inventing exhaustion',async()=>{
  const f=fixture({freeFamilies:5,dailyFamilies:0});
  try{
    f.sqlite.prepare("UPDATE question_catalog SET enabled=0 WHERE type<>'general'").run();
    f.sqlite.prepare("UPDATE question_catalog SET category='Mathematik',difficulty=1,content_json=json_set(content_json,'$.category','Mathematik','$.difficulty',1,'$.basis','school','$.provenance.templateKey','model-a') WHERE pool='free' AND type='general'").run();
    const run=f.run('exercise-model-rotation','mix');
    const first=await f.catalog.claimFree(run,1);
    const alternative=f.sqlite.prepare("SELECT family_id FROM question_catalog WHERE pool='free' AND type='general' AND family_id<>? ORDER BY family_id LIMIT 1").get(first.familyId).family_id;
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.provenance.templateKey','model-b') WHERE family_id=?").run(alternative);
    f.sqlite.prepare('UPDATE runs SET question_index=1 WHERE id=?').run(run.id);
    const second=await f.catalog.claimFree(f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(run.id),1);
    assert.equal(second.familyId,alternative,'a fresh model wins even when the subject cooldown must relax');
    f.sqlite.prepare('UPDATE runs SET question_index=2 WHERE id=?').run(run.id);
    const third=await f.catalog.claimFree(f.sqlite.prepare('SELECT * FROM runs WHERE id=?').get(run.id),1);
    assert.ok(third,'seen models are allowed again when all unexposed exercises use those models');
    assert.equal(third.difficulty,1);
    assert.ok(![first.familyId,second.familyId].includes(third.familyId));
  }finally{f.sqlite.close();}
});
