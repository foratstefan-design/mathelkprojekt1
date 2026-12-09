import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile, readdir } from 'node:fs/promises';
import {timeLimitMs,readingBonusMs} from '../lib/engine.js';
import {loadLocalCatalog} from '../lib/local-catalog-seed.js';
import worker from '../dist/server/index.js';
import {seedTestCatalog} from '../tests/helpers/catalog-fixture.js';
const sqlite = new DatabaseSync(':memory:');
sqlite.exec('PRAGMA foreign_keys = ON;');
for (const name of (await readdir(new URL('../migrations/', import.meta.url))).filter(name => name.endsWith('.sql')).sort()) sqlite.exec(await readFile(new URL('../migrations/' + name, import.meta.url), 'utf8'));
await loadLocalCatalog(sqlite);
// Catalog data is loaded separately from schema migrations, as in production.
const usingSyntheticCatalog=sqlite.prepare('SELECT COUNT(*) AS n FROM question_catalog').get().n===0;
if(usingSyntheticCatalog)seedTestCatalog(sqlite);
const env = { DB: { prepare(sql) { return { bind(...params) { return {
  async all() { return { results: sqlite.prepare(sql).all(...params) }; },
  async run() { return sqlite.prepare(sql).run(...params); }
}; } }; } } };
env.DB.batch=async statements=>{
  sqlite.exec('BEGIN IMMEDIATE');
  try{const results=[];for(const statement of statements)results.push(await statement.run());sqlite.exec('COMMIT');return results;}
  catch(error){sqlite.exec('ROLLBACK');throw error;}
};
const device = 'hoehenflug-worker-smoke-12345';
async function call(path, body) {
  const request = new Request('https://hoehenflug.test' + path + (body ? '' : (path.includes('?') ? '&' : '?') + 'device=' + device), body ? { method: 'POST', body: JSON.stringify({ device, ...body }) } : {});
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 200);
  return response;
}
assert.match((await call('/')).headers.get('content-type'), /html/);
const catalog=await (await call('/api/catalog')).json();
assert.ok(catalog.questions>0&&catalog.families>0);
assert.equal('question' in catalog,false);
let flight = await (await call('/api/start', { mode: 'mix' })).json();
assert.equal(flight.status, 'ready');
assert.equal(flight.question, null);
assert.equal(flight.timeLimitMs, 22000);
assert.equal(flight.errorLimit,5);
assert.equal(flight.competitionVersion,4);
for (let index = 0; index < 4; index++) {
  flight = await (await call('/api/next', { runId: flight.id })).json();
  assert.equal(flight.status, 'flying');
  assert.ok(flight.question.options.every(option => option.value === undefined && option.displayValue === undefined));
  assert.equal(flight.timeLimitMs,timeLimitMs(index,{question:flight.question}));
  assert.equal(flight.readingBonusMs,readingBonusMs(flight.question));
  assert.ok(['school','curated'].includes(flight.question.basis));
  const question = JSON.parse(sqlite.prepare('SELECT question_json FROM runs WHERE id = ?').get(flight.id).question_json);
  flight = await (await call('/api/answer', { runId: flight.id, questionId: question.id, questionIndex: flight.index, choiceId: question.correctId })).json();
}
assert.equal(flight.streak, 4);
assert.ok(flight.altitude >= 600 && flight.altitude <= 2000);
flight = await (await call('/api/next', { runId: flight.id })).json();
flight = await (await call('/api/answer', { runId: flight.id, questionId: flight.question.id, questionIndex: flight.index, choiceId: null, expired: true })).json();
assert.equal(flight.status, 'ready');
assert.equal(flight.danger, 2);
assert.equal(flight.stabilizationRequired,true);
assert.equal(flight.result.points, 0);
assert.equal(flight.errorCount,1);
assert.equal((await (await call('/api/run?id=' + flight.id)).json()).correctTotal, 4);
flight = await (await call('/api/next', { runId: flight.id })).json();
const rescue = JSON.parse(sqlite.prepare('SELECT question_json FROM runs WHERE id = ?').get(flight.id).question_json);
flight = await (await call('/api/answer', { runId: flight.id, questionId: flight.question.id, questionIndex: flight.index, choiceId: rescue.correctId })).json();
assert.equal(flight.result.rescued, true);
assert.equal(flight.stabilizationRequired,false);
assert.equal(flight.errorCount,1,'a rescue keeps the total error count');
for (let error = 0; error < 4; error++) {
  flight = await (await call('/api/next', { runId: flight.id })).json();
  flight = await (await call('/api/answer', { runId: flight.id, questionId: flight.question.id, questionIndex: flight.index, choiceId: null, expired: true })).json();
  if(error<3){
    assert.equal(flight.stabilizationRequired,true);
    flight=await (await call('/api/next',{runId:flight.id})).json();
    const answer=JSON.parse(sqlite.prepare('SELECT question_json FROM runs WHERE id=?').get(flight.id).question_json);
    flight=await (await call('/api/answer',{runId:flight.id,questionId:flight.question.id,questionIndex:flight.index,choiceId:answer.correctId})).json();
    assert.equal(flight.errorCount,error+2);
    assert.equal(flight.stabilizationRequired,false);
  }
}
assert.equal(flight.status, 'crashed');
assert.equal(flight.errorCount,5);
assert.equal(flight.answeredCount,13);
assert.equal(flight.crashReason,'free-errors');
assert.equal(flight.altitude, 0);
assert.ok(flight.peakAltitude > 0);
assert.equal((await (await call('/api/stats')).json()).bestStreak, 4);
assert.equal((await (await call('/api/history')).json()).flights.length, 1);
let failedRescue=await (await call('/api/start',{mode:'mix'})).json();
for(let error=0;error<2;error++){
  failedRescue=await (await call('/api/next',{runId:failedRescue.id})).json();
  failedRescue=await (await call('/api/answer',{runId:failedRescue.id,questionId:failedRescue.question.id,questionIndex:failedRescue.index,choiceId:null,expired:true})).json();
}
assert.equal(failedRescue.status,'crashed');
assert.equal(failedRescue.crashReason,'failed-stabilization');
assert.equal(failedRescue.errorCount,2);
assert.equal(failedRescue.answeredCount,2);
let daily = await (await call('/api/start', { mode: 'daily' })).json();
assert.equal(daily.dailyMode,'mix');
assert.equal(daily.altitude, 1500);
assert.ok(daily.timeLimitMs>=25000&&daily.timeLimitMs<=60000);
assert.equal((await (await call('/api/start', { mode: 'daily' })).json()).id, daily.id);
const dailyTypes=new Set(),dailyCategories=new Set(),dailyLevels=[],dailyBases=[];
for (let error = 0; error < 10; error++) {
  daily = await (await call('/api/next', { runId: daily.id })).json();
  assert.equal(daily.timeLimitMs,timeLimitMs(0,{daily:true,question:daily.question}));
  assert.equal(daily.readingBonusMs,readingBonusMs(daily.question));
  dailyTypes.add(daily.question.type);dailyCategories.add(daily.question.category);
  dailyLevels.push(daily.question.difficulty);dailyBases.push(daily.question.basis);
  daily = await (await call('/api/answer', { runId: daily.id, questionId: daily.question.id, questionIndex: daily.index, choiceId: null, expired: true })).json();
}
assert.deepEqual(dailyLevels,[1,1,1,2,2,2,2,3,3,3]);
if(!usingSyntheticCatalog)assert.ok(dailyBases.every(basis=>['school','curated'].includes(basis)),'fresh daily lessons prefer authored school and culture topics');
assert.ok(dailyCategories.size>=5);
if(!usingSyntheticCatalog){for(const topic of ['Literatur','Musik','Religionen & Weltanschauungen'])assert.ok(dailyCategories.has(topic),topic);assert.ok(dailyBases.filter(basis=>basis==='school').length>=6);}
assert.equal(daily.status, 'finished');
assert.equal(daily.index, 10);
assert.equal(daily.completed, true);
assert.equal(daily.altitude, 0);
assert.equal((await (await call('/api/start', { mode: 'daily' })).json()).id, daily.id);
assert.equal((await (await call('/api/next', { runId: daily.id })).json()).status, 'finished');
assert.equal((await (await call('/api/leaderboard')).json()).own.rank, 1);
assert.equal((await (await call('/api/profile', { name: 'Smoke Pilot' })).json()).name, 'Smoke Pilot');
assert.equal((await (await call('/api/leaderboard')).json()).own.name, 'Smoke Pilot');
assert.equal((await (await call('/api/daily')).json()).available, false);
assert.equal((await (await call('/api/stats')).json()).byMode.daily.flights, 1);
await call('/api/delete', {});
assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM runs').get().n, 0);
assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM pilots').get().n, 0);
assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM seen_questions WHERE device=?').get(device).n,0);
assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM seen_question_backfills WHERE device=?').get(device).n,0);
assert.equal((await (await call('/api/leaderboard')).json()).totalFinished, 0);
sqlite.close();
console.log('Worker smoke test passed ('+(usingSyntheticCatalog?'synthetic mechanics fixture':'imported catalog')+'): permanent reservations, frozen questions, rewards, rescue, ten-question daily competition, leaderboard, profiles, stats, history and deletion.');
