import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {applyTestSchema,seedTestCatalog} from './helpers/catalog-fixture.js';
import { createAPI } from '../lib/api.js';
import { timeLimitMs, dailyQuestionFor } from '../lib/engine.js';
import { legacyQuestionFor } from '../lib/legacy-engine.js';

function fixture({ afterWrite } = {}) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  applyTestSchema(sqlite);seedTestCatalog(sqlite);
  const api = createAPI({
    all: async (sql, params) => sqlite.prepare(sql).all(...params),
    run: async (sql, params) => { const result = sqlite.prepare(sql).run(...params); await afterWrite?.(sql, params); return result; }
  });
  const device = 'hoehenflug-test-device-12345';
  return { sqlite, device, call: async (path, body, asDevice = device) => {
    const response = await api(new Request('https://flight.test/api/' + path + (!body ? (path.includes('?') ? '&' : '?') + 'device=' + asDevice : ''), body ? { method: 'POST', body: JSON.stringify({ device: asDevice, ...body }) } : {}));
    return { httpStatus: response.status, ...await response.json() };
  } };
}
const q = (f, flight) => JSON.parse(f.sqlite.prepare('SELECT question_json FROM runs WHERE id = ?').get(flight.id).question_json);
const post = (flight, choiceId, extra = {}) => ({ runId: flight.id, questionId: flight.question.id, questionIndex: flight.index, choiceId, ...extra });
async function start(f, mode = 'mix') { const fresh = await f.call('start', { mode }); return f.call('next', { runId: fresh.id }); }
async function right(f, flight) { return f.call('answer', post(flight, q(f, flight).correctId)); }
async function wrong(f, flight) { const full = q(f, flight); return f.call('answer', post(flight, full.options.find(option => option.id !== full.correctId).id)); }

 test('new practice flights hide future answers, persist their question, and never extend an active timer', async () => {
  const f = fixture();
  try {
    const a = await f.call('start', { mode: 'mix' }), b = await f.call('start', { mode: 'mix' });
    assert.notEqual(a.id, b.id); assert.equal(a.kind, 'free'); assert.equal(a.question, null); assert.equal(a.deadline, null); assert.equal(a.timeLimitMs, 22000);
    const before = Date.now(); const flying = await f.call('next', { runId: a.id });
    assert.ok(flying.deadline >= before + 22000 && flying.deadline <= Date.now() + 22000);
    assert.equal(flying.question.options.length, 4); assert.equal(flying.question.correctId, undefined); assert.equal(flying.question.source, undefined);
    assert.ok(flying.question.options.every(option => option.value === undefined && option.displayValue === undefined));
    assert.ok(f.sqlite.prepare('SELECT question_json FROM runs WHERE id = ?').get(a.id).question_json);
    assert.deepEqual((await f.call('run?id=' + a.id)).question, flying.question);
    assert.equal((await f.call('next', { runId: a.id })).deadline, flying.deadline);
  } finally { f.sqlite.close(); }
});

test('free Mix arms height-based questions at3000/6000m and updates its state after descent',async()=>{
  const f=fixture();
  try{
    for(const [altitude,level] of [[2999,1],[3000,2],[5999,2],[6000,3]]){
      const ready=await f.call('start',{mode:'mix'});
      f.sqlite.prepare('UPDATE runs SET altitude=?,peak_altitude=?,start_altitude=10000 WHERE id=?').run(altitude,altitude,ready.id);
      assert.equal((await f.call('run?id='+ready.id)).difficulty,level);
      const armed=await f.call('next',{runId:ready.id});
      assert.equal(armed.question.difficulty,level);assert.equal(armed.difficulty,level);
      const repeated=await f.call('next',{runId:ready.id});
      assert.deepEqual(repeated.question,armed.question);assert.equal(repeated.deadline,armed.deadline);
    }
    for(const [altitude,level,afterLevel] of [[3100,2,1],[6100,3,2]]){
      const ready=await f.call('start',{mode:'mix'});
      f.sqlite.prepare('UPDATE runs SET altitude=?,peak_altitude=? WHERE id=?').run(altitude,altitude,ready.id);
      const armed=await f.call('next',{runId:ready.id});assert.equal(armed.difficulty,level);
      const failed=await wrong(f,armed);
      assert.equal(failed.altitude,altitude-250);assert.equal(failed.difficulty,afterLevel);
      const rescued=await f.call('next',{runId:ready.id});assert.equal(rescued.question.difficulty,afterLevel);
      assert.notEqual(rescued.question.familyId,armed.question.familyId,'descent does not recycle a seen family');
    }
    const named=await f.call('start',{mode:'common'});
    f.sqlite.prepare('UPDATE runs SET altitude=6000 WHERE id=?').run(named.id);
    assert.equal((await f.call('next',{runId:named.id})).difficulty,1,'other modes preserve their former progression');
  }finally{f.sqlite.close();}
});

test('an exhausted Mix band ends safely without silently upgrading to available harder questions',async()=>{
  const f=fixture();
  try{
    f.sqlite.prepare("UPDATE question_catalog SET enabled=0 WHERE pool='free' AND difficulty=1").run();
    const ready=await f.call('start',{mode:'mix'}),ended=await f.call('next',{runId:ready.id});
    assert.equal(ended.httpStatus,200);assert.equal(ended.status,'exhausted');assert.equal(ended.poolExhausted,true);
    assert.equal(ended.question,null);assert.equal(ended.deadline,null);assert.equal(ended.crashReason,null);assert.equal(ended.altitude,0);
    assert.match(ended.exhaustionMessage,/aktuellen Höhenstufe/);
    assert.equal((await f.call('next',{runId:ready.id})).status,'exhausted');
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM seen_questions WHERE run_id=?').get(ready.id).n,0);
  }finally{f.sqlite.close();}
});

test('an already started v2 practice flight preserves two rescues and a third consecutive-error crash', async () => {
  const f = fixture();
  try {
    let flight = await start(f);
    f.sqlite.prepare('UPDATE runs SET competition_version=2 WHERE id=?').run(flight.id);
    for (let danger = 1; danger <= 3; danger++) {
      const result = await wrong(f, flight);
      assert.equal(result.danger, danger); assert.equal(result.result.danger, danger); assert.equal(result.altitude, 0); assert.equal(result.streak, 0); assert.equal(result.result.points, 0);
      assert.equal(result.result.survived, danger < 3); assert.equal(result.status, danger < 3 ? 'ready' : 'crashed');
      if (danger < 3) { assert.equal(result.recovering, true); flight = await f.call('next', { runId: result.id }); }
      else { assert.equal((await f.call('next', { runId: result.id })).status, 'crashed'); assert.ok(result.finishedAt); }
    }
  } finally { f.sqlite.close(); }
});

test('a correct rescue clears danger; errors reset consecutive streak but preserve total progress and peak', async () => {
  const f = fixture();
  try {
    let flight = await start(f); let result = await right(f, flight);
    const firstPeak = result.peakAltitude;
    flight = await f.call('next', { runId: result.id }); result = await wrong(f, flight);
    assert.equal(result.result.altitudeLoss, Math.min(250, firstPeak)); assert.equal(result.streak, 0); assert.equal(result.correctTotal, 1); assert.equal(result.peakAltitude, firstPeak);
    assert.equal(result.timeLimitMs, timeLimitMs(1, { recovering: true, daily: false }));
    flight = await f.call('next', { runId: result.id }); result = await right(f, flight);
    assert.equal(result.result.rescued, true); assert.equal(result.danger, 0); assert.equal(result.correctTotal, 2); assert.equal(result.streak, 1);
    assert.equal(result.timeLimitMs, timeLimitMs(2, { recovering: false, daily: false }));
    for (let index = 0; index < 2; index++) { flight = await f.call('next', { runId: result.id }); result = await wrong(f, flight); }
    assert.equal(result.status, 'crashed'); assert.equal(result.altitude, 0); assert.ok(result.peakAltitude > 0);
    assert.equal(result.errorCount,3);assert.equal(result.crashReason,'free-errors');
    const stats = await f.call('stats'); assert.equal(stats.totalCorrect, 2); assert.equal(stats.bestAltitude, result.peakAltitude); assert.equal(stats.bestStreak, 1);
    assert.equal((await f.call('history')).flights[0].peakAltitude, result.peakAltitude);
  } finally { f.sqlite.close(); }
});

test('daily competition has one fixed ten-question attempt, equal questions and windows, and never ends early at zero', async () => {
  const f = fixture(); const secondDevice = 'another-test-device-1234567';
  try {
    const day = await f.call('daily');
    assert.equal(day.available, true); assert.equal(day.questionCount, 10); assert.equal(day.mode, 'mix'); assert.equal(day.profile.name.startsWith('Pilot-'), true);
    const [a, b] = await Promise.all([f.call('start', { mode: 'daily' }), f.call('start', { mode: 'daily' })]);
    assert.equal(a.id, b.id); assert.equal(a.mode, 'daily'); assert.equal(a.dailyMode, day.mode); assert.equal(a.competitionVersion, 3); assert.equal(a.questionCount, 10); assert.equal(a.altitude, 1500); assert.equal(a.timeLimitMs, 25000);
    assert.equal(a.errorLimit,null);assert.equal(a.stabilizationRequired,false);
    const other = await f.call('start', { mode: 'daily' }, secondDevice);
    let result, otherResult;
    const ids = new Set(), families = new Set(), types = new Set(), categories = new Set();
    for (let index = 0; index < 10; index++) {
      const flying = await f.call('next', { runId: a.id });
      const otherFlying = await f.call('next', { runId: other.id }, secondDevice);
      assert.deepEqual(flying.question, otherFlying.question, 'everyone sees the same question irrespective of previous results');
      assert.equal(flying.timeLimitMs, otherFlying.timeLimitMs); assert.equal(flying.timeLimitMs, timeLimitMs(index, { daily: true }));
      types.add(flying.question.type); categories.add(flying.question.category);
      assert.equal(flying.question.difficulty,[1,1,1,2,2,2,2,3,3,3][index]);
      const full = q(f, flying); assert.equal(ids.has(full.id), false); assert.equal(families.has(full.familyId), false); ids.add(full.id); families.add(full.familyId);
      result = await wrong(f, flying);
      otherResult = await f.call('answer', post(otherFlying, q(f, otherFlying).correctId), secondDevice);
      assert.equal(result.altitude, Math.max(0, 1500 - (index + 1) * 350)); assert.equal(result.danger, 0); assert.equal(result.result.survived, true);
      assert.equal(result.stabilizationRequired,false);assert.equal(result.result.stabilizationRequired,false);
      assert.equal(result.status, index < 9 ? 'ready' : 'finished'); assert.equal(result.index, index + 1); assert.equal(result.completed, index === 9);
      if (index < 9) assert.equal((await f.call('leaderboard')).totalFinished, 0);
    }
    assert.deepEqual([...types].sort(),['common','earlier','general','later','rare']);assert.ok(categories.size>=5);
    assert.equal(result.crashReason, null); assert.equal(result.timeLimitMs,timeLimitMs(9,{daily:true})); assert.equal(result.resultCount, 10); assert.ok(result.finishedAt); assert.equal(otherResult.status, 'finished');
    const repeated = await f.call('answer', { runId: a.id, questionIndex: 9, questionId: result.latestResult.questionId, choiceId: result.latestResult.correctId });
    assert.deepEqual(repeated.result, result.latestResult); assert.equal(repeated.resultCount, 10);
    assert.equal((await f.call('next', { runId: a.id })).status, 'finished'); assert.equal((await f.call('start', { mode: 'daily' })).id, a.id);
    const done = await f.call('daily'); assert.equal(done.available, false); assert.equal(done.attempt.completed, true);
    const board = await f.call('leaderboard'); assert.equal(board.totalFinished, 2); assert.equal(board.own.rank, 2); assert.equal(board.own.altitude, 0); assert.equal(board.entries[0].altitude, otherResult.altitude);
    const stats = await f.call('stats'); assert.equal(stats.daily.completed, 1); assert.equal(stats.daily.crashes, 0); assert.equal(stats.free.flights, 0);
    const history = await f.call('history'); assert.equal(history.flights[0].status, 'finished'); assert.equal(history.flights[0].dailyMode, day.mode); assert.equal(history.flights[0].questionCount, 10);
  } finally { f.sqlite.close(); }
});

test('new Berlin days always get a fresh ten-question mixed competition', async () => {
  const f = fixture(); const realNow = Date.now;
  try {
    for (const date of ['2026-11-19','2026-11-20','2026-11-21','2026-11-22','2026-11-23']) {
      Date.now = () => Date.parse(date + 'T12:00:00Z');
      const day = await f.call('daily'); const run = await f.call('start', { mode: 'daily' });
      assert.equal(day.mode,'mix'); assert.equal(run.dailyMode,'mix'); assert.equal(run.questionCount,10); assert.equal(day.label.length > 0, true);
    }
  } finally { Date.now = realNow; f.sqlite.close(); }
});

test('daily day keys change at midnight in Berlin, not at UTC midnight', async () => {
  const f = fixture(); const realNow = Date.now;
  try {
    Date.now = () => Date.parse('2026-11-19T22:59:59Z');
    const a = await f.call('start', { mode: 'daily' }); assert.equal(a.dailyDate, '2026-11-19');
    Date.now = () => Date.parse('2026-11-19T23:00:01Z');
    const b = await f.call('start', { mode: 'daily' }); assert.equal(b.dailyDate, '2026-11-20'); assert.notEqual(a.id, b.id);
    assert.equal((await f.call('start', { mode: 'daily' })).id, b.id);
    Date.now = () => Date.parse('2026-07-19T21:59:59Z');
    const summerA = await f.call('start', { mode: 'daily' }); assert.equal(summerA.dailyDate, '2026-07-19');
    Date.now = () => Date.parse('2026-07-19T22:00:01Z');
    const summerB = await f.call('start', { mode: 'daily' }); assert.equal(summerB.dailyDate, '2026-07-20'); assert.notEqual(summerA.id, summerB.id);
  } finally { Date.now = realNow; f.sqlite.close(); }
});

test('no question or family repeats; the first questions are entry level and the state history stays bounded', async () => {
  const f = fixture();
  try {
    let flight = await start(f, 'common'); const ids = new Set(), families = new Set();
    for (let index = 0; index < 52; index++) {
      const full = q(f, flight); assert.equal(ids.has(full.id), false); assert.equal(families.has(full.familyId), false); ids.add(full.id); families.add(full.familyId);
      if(index<4)assert.equal(full.difficulty,1);
      const result = await right(f, flight); assert.ok(result.result.points >= 10 && result.result.points <= 30); assert.ok(result.result.altitudeGain >= 150 && result.result.altitudeGain <= 500);
      flight = await f.call('next', { runId: result.id });
    }
    assert.equal(flight.correctTotal, 52); assert.equal(flight.timeLimitMs, timeLimitMs(52)); assert.equal(flight.results.length, 20); assert.equal(flight.resultCount, 52); assert.equal(flight.latestResult.questionIndex, 51);
    let failed = await f.call('answer', post(flight, null, { expired: true })); assert.equal(failed.status, 'ready'); assert.equal(failed.results.length, 20); assert.equal(failed.resultCount, 53); assert.equal(failed.latestResult.correct, false);
    assert.equal(failed.errorCount,1);assert.equal(failed.errorsRemaining,2);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM answers WHERE run_id = ?').get(flight.id).n, 53);
    for(let mistakes=2;mistakes<=3;mistakes++){
      flight=await f.call('next',{runId:flight.id});await right(f,flight);
      flight=await f.call('next',{runId:flight.id});failed=await wrong(f,flight);
      assert.equal(failed.errorCount,mistakes);assert.equal(failed.results.length,20);
      assert.equal(failed.answeredCount,51+2*mistakes);assert.equal(failed.resultCount,51+2*mistakes);
    }
    assert.equal(failed.status,'crashed');assert.equal(failed.crashReason,'free-errors');assert.equal(failed.correctTotal,54);
  } finally { f.sqlite.close(); }
});

test('new free flights prefer unused families from the same device, including inverse questions, without leaking another device history', async () => {
  const f=fixture();
  try {
    const first=await f.call('start',{mode:'common'});
    f.sqlite.prepare('UPDATE runs SET seed = ? WHERE id = ?').run('shared-free-history-seed',first.id);
    const flying=await f.call('next',{runId:first.id}); const original=q(f,flying);
    await right(f,flying);
    const next=await f.call('start',{mode:'common'});
    f.sqlite.prepare('UPDATE runs SET seed = ? WHERE id = ?').run('shared-free-history-seed',next.id);
    const fresh=await f.call('next',{runId:next.id});
    assert.notEqual(fresh.question.familyId,original.familyId);assert.equal(fresh.question.difficulty,1);
    const reverse=await f.call('start',{mode:'rare'});
    f.sqlite.prepare('UPDATE runs SET seed = ? WHERE id = ?').run('shared-free-history-seed',reverse.id);
    const inverse=await f.call('next',{runId:reverse.id});
    assert.notEqual(inverse.question.familyId,original.familyId);
    const otherDevice='unseen-free-history-device-123';
    const untouched=await f.call('start',{mode:'common'},otherDevice);
    f.sqlite.prepare('UPDATE runs SET seed = ? WHERE id = ?').run('shared-free-history-seed',untouched.id);
    const peer=await f.call('next',{runId:untouched.id},otherDevice);
    assert.equal(peer.question.familyId,original.familyId,'a different device starts its own history');
    const dailyA=await f.call('start',{mode:'daily'}),dailyB=await f.call('start',{mode:'daily'},otherDevice);
    assert.deepEqual((await f.call('next',{runId:dailyA.id})).question,(await f.call('next',{runId:dailyB.id},otherDevice)).question,'daily competition stays common to everyone');
  } finally { f.sqlite.close(); }
});

test('armed question JSON freezes labels, correct answer and time despite later selection context changes', async () => {
  const f = fixture();
  try {
    const flight = await start(f); const full = q(f, flight);
    f.sqlite.prepare('UPDATE runs SET seed = ?, altitude = ?, correct_total = ? WHERE id = ?').run('a-different-content-seed', 9000, 80, flight.id);
    const resumed = await f.call('run?id=' + flight.id); assert.equal(resumed.question.id, full.id); assert.equal(resumed.timeLimitMs, full._limitMs);
    assert.deepEqual(resumed.question.options.map(option => option.id).sort(), full.options.map(option => option.id).sort());
    const result = await f.call('answer', post(resumed, full.correctId)); assert.equal(result.result.correct, true); assert.equal(result.result.questionId, full.id);
  } finally { f.sqlite.close(); }
});

test('concurrent submissions keep the first choice once; invalid choices do not consume a task', async () => {
  const f = fixture();
  try {
    const flight = await start(f); const full = q(f, flight);
    const invalid = await f.call('answer', post(flight, 'alien')); assert.equal(invalid.httpStatus, 400); assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM answers').get().n, 0);
    const bad = full.options.find(option => option.id !== full.correctId).id;
    const [a, b] = await Promise.all([f.call('answer', post(flight, full.correctId)), f.call('answer', post(flight, bad))]);
    assert.deepEqual(a.result, b.result); assert.equal(a.correctTotal, 1); assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM answers').get().n, 1);
    const old = await f.call('answer', post(flight, bad)); assert.equal(old.result.correct, true); assert.equal(old.index, 1);
    assert.equal((await f.call('next', { runId: flight.id, device: 'another-valid-device-12345' })).httpStatus, 404);
  } finally { f.sqlite.close(); }
});

test('timely receipt beats a racing expiry read, while unattended timeout consumes exactly one recovery chance', async () => {
  let release, markClaimed; const claimed = new Promise(resolve => { markClaimed = resolve; }); const hold = new Promise(resolve => { release = resolve; }); let block = false;
  const f = fixture({ afterWrite: async (sql, params) => { if (block && sql.startsWith('INSERT OR IGNORE INTO answers') && String(params[5]).includes('checking')) { markClaimed(); await hold; } } });
  const realNow = Date.now;
  try {
    const flight = await start(f); const full = q(f, flight); Date.now = () => flight.deadline - 10; block = true;
    const timely = f.call('answer', post(flight, full.correctId)); await claimed; Date.now = () => flight.deadline + 1000;
    const racing = await f.call('run?id=' + flight.id); assert.equal(racing.latestResult.correct, true); assert.equal(racing.latestResult.timedOut, false); release(); assert.equal((await timely).correctTotal, 1);
    Date.now = realNow; block = false;
    const active = await f.call('next', { runId: flight.id }); f.sqlite.prepare('UPDATE runs SET deadline = ? WHERE id = ?').run(Date.now() - 1000, active.id);
    const expired = await f.call('run?id=' + active.id); assert.equal(expired.status, 'ready'); assert.equal(expired.danger, 2); assert.equal(expired.stabilizationRequired,true); assert.equal(expired.latestResult.timedOut, true);
    assert.equal((await f.call('run?id=' + active.id)).danger, 2);
  } finally { release(); Date.now = realNow; f.sqlite.close(); }
});

test('legacy migration preserves old records and the exact previously armed question until it is graded', async () => {
  const f = fixture();
  try {
    const id = 'legacy-run-12345678', seed = 'legacy-fixed-seed';
    f.sqlite.prepare('INSERT INTO runs(id,device,mode,seed,status,question_index,streak,score,altitude,deadline,started_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id, f.device, 'mix', seed, 'flying', 2, 2, 60, 850, Date.now() + 10000, Date.now());
    const old = legacyQuestionFor(seed, 2, 'mix'); const resumed = await f.call('run?id=' + id);
    assert.equal(resumed.question.id, old.id); assert.equal(resumed.timeLimitMs, 13100); assert.equal(resumed.correctTotal, 2); assert.equal(resumed.peakAltitude, 850);
    const result = await f.call('answer', post(resumed, old.correctId)); assert.equal(result.result.correct, true); assert.equal(result.correctTotal, 3); assert.equal(result.status, 'ready');
    f.sqlite.prepare('INSERT INTO runs(id,device,mode,seed,status,streak,score,altitude,started_at,finished_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run('legacy-ended', f.device, 'mix', 'old', 'crashed', 6, 150, 5000, Date.now(), Date.now());
    const stats = await f.call('stats'); assert.equal(stats.bestAltitude, 5000); assert.equal(stats.totalCorrect, 9);
    await f.call('delete', {}); assert.equal((await f.call('stats')).flights, 0); assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM answers').get().n, 0);
  } finally { f.sqlite.close(); }
});

function insertRanked(f, { id, device, day, altitude = 2000, score = 100, elapsed = 1000, started = 1000, status = 'finished', version = 3, index = 10, mode = 'rare', revision=day==='2026-11-26'?2:day==='2026-11-25'?1:0 }) {
  f.sqlite.prepare(`INSERT INTO runs(id,device,mode,seed,status,question_index,streak,score,altitude,started_at,finished_at,flight_kind,day,start_altitude,peak_altitude,correct_total,content_version,competition_version,answer_elapsed_ms,daily_revision)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id,device,mode,day,status,index,0,score,altitude,started,status === 'finished' ? started + 10000 : null,'daily',day,1500,Math.max(1500,altitude),5,2,version,elapsed,revision);
}

test('leaderboard orders final height, points, answer time and start time while excluding all ineligible records', async () => {
  const f = fixture();
  try {
    const { date } = await f.call('daily');
    const players = [
      { id:'height-wins',device:'rank-height-device-123',altitude:5000,score:10,elapsed:9000,started:400 },
      { id:'points-win',device:'rank-points-device-123',altitude:4000,score:200,elapsed:9000,started:400 },
      { id:'time-wins',device:f.device,altitude:4000,score:100,elapsed:500,started:400 },
      { id:'start-loses',device:'rank-start-device-123',altitude:4000,score:100,elapsed:500,started:500 },
      { id:'time-loses',device:'rank-time-device-123',altitude:4000,score:100,elapsed:1000,started:100 }
    ];
    for (const player of players) insertRanked(f,{...player,day:date});
    insertRanked(f,{id:'incomplete',device:'rank-incomplete-device-123',day:date,status:'ready',altitude:99999});
    insertRanked(f,{id:'old-version',device:'rank-legacy-device-123',day:date,version:2,altitude:99999});
    insertRanked(f,{id:'only-nine',device:'rank-nine-device-123',day:date,index:9,altitude:99999});
    insertRanked(f,{id:'other-day',device:'rank-otherday-device-123',day:'2020-01-01',altitude:99999});
    const board = await f.call('leaderboard');
    assert.equal(board.totalFinished,5); assert.equal(board.entries.length,5); assert.deepEqual(board.entries.map(entry=>entry.altitude),[5000,4000,4000,4000,4000]);
    assert.equal(board.entries[0].score,10); assert.equal(board.entries[1].score,200); assert.equal(board.entries[2].isYou,true); assert.equal(board.own.rank,3); assert.equal(board.entries[3].answerElapsedMs,500); assert.equal(board.entries[4].answerElapsedMs,1000);
    assert.equal(JSON.stringify(board).includes(f.device),false); assert.equal('device' in board.own,false); assert.equal('id' in board.own,false);
    assert.equal((await f.call('leaderboard?date=2026-02-30')).httpStatus,400); assert.equal((await f.call('leaderboard?date=invalid')).httpStatus,400);
  } finally { f.sqlite.close(); }
});

test('own daily position is computed over the complete field beyond the twenty returned leaders', async () => {
  const f = fixture();
  try {
    const {date}=await f.call('daily');
    for(let index=0;index<25;index++) insertRanked(f,{id:'large-field-'+index,device:index===24?f.device:'large-field-device-'+index,day:date,altitude:5000-index*100,started:1000+index});
    const board=await f.call('leaderboard'); assert.equal(board.entries.length,20); assert.equal(board.totalFinished,25); assert.equal(board.own.rank,25); assert.equal(board.own.altitude,2600); assert.equal(board.entries.some(entry=>entry.isYou),false);
  } finally { f.sqlite.close(); }
});

test('rufnames are optional, validated, persistent and never allow markup; deleting data removes the profile and ranking', async () => {
  const f = fixture();
  try {
    const initial=await f.call('profile'); assert.match(initial.name,/^Pilot-[A-Z0-9]+$/); assert.deepEqual(await f.call('profile'),initial);
    for(const name of ['', 'A','<img src=x>', 'Name\u200Bhidden','x'.repeat(21),'----','🛩️ Pilot']) assert.equal((await f.call('profile',{name})).httpStatus,400,name);
    const saved=await f.call('profile',{name:'  Überflieger   13  '}); assert.equal(saved.name,'Überflieger 13'); assert.equal((await f.call('profile')).name,'Überflieger 13');
    const {date}=await f.call('daily'); insertRanked(f,{id:'named-result',device:f.device,day:date}); assert.equal((await f.call('leaderboard')).own.name,'Überflieger 13');
    await f.call('profile',{name:'Neue Crew'}); assert.equal((await f.call('leaderboard')).own.name,'Neue Crew');
    await f.call('delete',{}); assert.equal((await f.call('leaderboard')).own,null); assert.equal((await f.call('leaderboard')).totalFinished,0); assert.equal((await f.call('profile')).name,initial.name); assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM pilots').get().n,0);
  } finally { f.sqlite.close(); }
});

test('an old v2 daily attempt retains the original buffer rule and cannot be replaced or ranked as a ten-question attempt', async () => {
  const realNow=Date.now;Date.now=()=>Date.parse('2026-11-24T12:00:00Z');
  const f=fixture();
  try {
    const {date}=await f.call('daily'); const id='old-v2-daily';
    f.sqlite.prepare(`INSERT INTO runs(id,device,mode,seed,status,started_at,flight_kind,day,start_altitude,altitude,peak_altitude,content_version,competition_version)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id,f.device,'mix',date,'ready',Date.now(),'daily',date,1500,1500,1500,2,2);
    const existing=await f.call('start',{mode:'daily'}); assert.equal(existing.id,id); assert.equal(existing.competitionVersion,2); assert.equal(existing.questionCount,null);
    let last;
    for(let index=0;index<5;index++) { const flying=await f.call('next',{runId:id}); last=await wrong(f,flying); assert.equal(last.status,index<4?'ready':'crashed'); }
    assert.equal((await f.call('start',{mode:'daily'})).id,id); assert.equal((await f.call('leaderboard')).totalFinished,0); assert.equal(last.completed,false);
  } finally { Date.now=realNow;f.sqlite.close(); }
});


test('a stored shared day set controls every player and later position instead of reselecting from the current bank', async () => {
  const realNow=Date.now;Date.now=()=>Date.parse('2026-11-24T12:00:00Z');
  const f=fixture(); const other='saved-set-device-1234567';
  try {
    const {date,mode}=await f.call('daily');
    const saved=Array.from({length:10},(_,index)=>structuredClone(dailyQuestionFor(date,index)));
    saved[0].prompt='Eine bereits gespeicherte erste Tagesfrage.'; saved[1].prompt='Eine bereits gespeicherte zweite Tagesfrage.';
    const json=JSON.stringify(saved);
    f.sqlite.prepare('INSERT INTO daily_challenges(day,mode,questions_json,created_at) VALUES(?,?,?,?)').run(date,mode,json,123);
    const a=await f.call('start',{mode:'daily'}); const b=await f.call('start',{mode:'daily'},other);
    const first=await f.call('next',{runId:a.id}); const peer=await f.call('next',{runId:b.id},other);
    assert.equal(first.question.prompt,saved[0].prompt); assert.deepEqual(first.question,peer.question);
    assert.equal(first.timeLimitMs,20000,'pre-update day sets retain their common original clock');
    const result=await right(f,first); const next=await f.call('next',{runId:result.id}); assert.equal(next.question.prompt,saved[1].prompt);
    assert.equal(next.timeLimitMs,19750);
    const unchanged=f.sqlite.prepare('SELECT questions_json,created_at FROM daily_challenges WHERE day=?').get(date);
    assert.equal(unchanged.questions_json,json); assert.equal(unchanged.created_at,123);
  } finally {Date.now=realNow;f.sqlite.close();}
});

function longCatalogText(f){
  for(const row of f.sqlite.prepare('SELECT id,content_json FROM question_catalog').all()){
    const question=JSON.parse(row.content_json);
    question.prompt='Ein ausführliches Unterrichtsszenario: '+ 'Text zum Lesen. '.repeat(22);
    question.options=question.options.map((option,index)=>({...option,label:'Antwort '+(index+1)+': '+ 'Eine mögliche Erklärung. '.repeat(3)}));
    f.sqlite.prepare('UPDATE question_catalog SET content_json=? WHERE id=?').run(JSON.stringify(question),row.id);
  }
}

test('new long free questions freeze their reading bonus, deadline and reward denominator across resumes and retries',async()=>{
  const f=fixture(),realNow=Date.now;let now=Date.parse('2027-02-01T12:00:00Z');Date.now=()=>now;
  try{
    longCatalogText(f);
    const ready=await f.call('start',{mode:'mix'});assert.equal(ready.readingBonusMs,0);
    const armed=await f.call('next',{runId:ready.id}),full=q(f,armed);
    assert.equal(armed.timeLimitMs,57000);assert.equal(full._limitMs,57000);assert.equal(armed.readingBonusMs,35000);assert.equal(full._readingBonusMs,35000);
    assert.equal(armed.deadline,now+57000);assert.equal(armed.question._limitMs,undefined);assert.equal(armed.question._readingBonusMs,undefined);
    f.sqlite.prepare('UPDATE runs SET correct_total=500,danger=2 WHERE id=?').run(armed.id);
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.prompt','Kurz?')").run();
    const resumed=await f.call('run?id='+armed.id),retriedNext=await f.call('next',{runId:armed.id});
    for(const same of [resumed,retriedNext]){
      assert.deepEqual(same.question,armed.question);assert.equal(same.deadline,armed.deadline);assert.equal(same.timeLimitMs,57000);assert.equal(same.readingBonusMs,35000);
    }
    now=armed.deadline-28500;
    const submission=post(armed,full.correctId),answered=await f.call('answer',submission);
    assert.equal(answered.result.correct,true);assert.equal(answered.result.timeLimitMs,57000);assert.equal(answered.result.elapsedMs,28500);assert.equal(answered.result.points,20);assert.equal(answered.result.altitudeGain,275);
    assert.equal(answered.deadline,null);assert.equal(answered.question,null);assert.equal(answered.readingBonusMs,0);
    const replay=await f.call('answer',submission);assert.deepEqual(replay.result,answered.result);assert.equal(replay.index,answered.index);assert.equal(replay.altitude,answered.altitude);
  }finally{Date.now=realNow;f.sqlite.close();}
});

test('a fast late-flight recovery cannot compress the extra reading time of a long question',async()=>{
  const f=fixture();
  try{
    longCatalogText(f);const ready=await f.call('start',{mode:'mix'});
    f.sqlite.prepare('UPDATE runs SET correct_total=1000,danger=2 WHERE id=?').run(ready.id);
    const armed=await f.call('next',{runId:ready.id});
    assert.equal(armed.recovering,true);assert.equal(armed.readingBonusMs,35000);assert.equal(armed.timeLimitMs,41000);
    const resumed=await f.call('run?id='+ready.id);assert.equal(resumed.timeLimitMs,41000);assert.equal(resumed.deadline,armed.deadline);
  }finally{f.sqlite.close();}
});

test('new shared daily questions store equal text-aware windows for every player and position',async()=>{
  const f=fixture(),realNow=Date.now;Date.now=()=>Date.parse('2027-02-02T12:00:00Z');
  const peer='long-reading-daily-peer-12345';
  try{
    longCatalogText(f);const first=await f.call('start',{mode:'daily'}),other=await f.call('start',{mode:'daily'},peer);
    const saved=f.sqlite.prepare('SELECT questions_json FROM daily_challenges WHERE day=?').get(first.dailyDate).questions_json;
    const questions=JSON.parse(saved);assert.equal(questions.length,10);assert.ok(questions.every(question=>question._limitMs===60000&&question._readingBonusMs===35000));
    const armed=await f.call('next',{runId:first.id}),peerArmed=await f.call('next',{runId:other.id},peer);
    assert.deepEqual(armed.question,peerArmed.question);assert.equal(armed.timeLimitMs,60000);assert.equal(peerArmed.timeLimitMs,60000);assert.equal(armed.readingBonusMs,35000);
    await wrong(f,armed);await f.call('answer',post(peerArmed,q(f,peerArmed).correctId),peer);
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.prompt','Kurz?')").run();
    const second=await f.call('next',{runId:first.id}),peerSecond=await f.call('next',{runId:other.id},peer);
    assert.deepEqual(second.question,peerSecond.question);assert.equal(second.timeLimitMs,60000);assert.equal(peerSecond.timeLimitMs,60000);assert.equal(second.readingBonusMs,35000);
    assert.equal(f.sqlite.prepare('SELECT questions_json FROM daily_challenges WHERE day=?').get(first.dailyDate).questions_json,saved,'a catalog change cannot rewrite the shared day');
  }finally{Date.now=realNow;f.sqlite.close();}
});

test('previously saved daily windows and active free snapshots receive no retroactive reading-time change',async()=>{
  const f=fixture(),realNow=Date.now;let now=Date.parse('2027-02-03T12:00:00Z');Date.now=()=>now;
  try{
    const active=await start(f),full=q(f,active);
    full.prompt='Ein bereits laufender, sehr langer Aufgabentext. '.repeat(12);full._limitMs=17300;delete full._readingBonusMs;
    f.sqlite.prepare('UPDATE runs SET question_json=?,deadline=? WHERE id=?').run(JSON.stringify(full),now+17300,active.id);
    const resumed=await f.call('run?id='+active.id);assert.equal(resumed.timeLimitMs,17300);assert.equal(resumed.readingBonusMs,0);assert.equal(resumed.deadline,now+17300);
    for(const [date,limit] of [['2027-02-03',25000],['2027-02-04',undefined]]){
      now=Date.parse(date+'T12:00:00Z');
      const saved=Array.from({length:10},(_,index)=>({...dailyQuestionFor(date,index),prompt:'Eine lange, bereits gemeinsam gespeicherte Tagesfrage. '.repeat(10),...(limit?{_limitMs:limit}:{})}));
      const json=JSON.stringify(saved);
      f.sqlite.prepare('INSERT INTO daily_challenges(day,mode,questions_json,created_at) VALUES(?,?,?,?)').run(date,'mix',json,123);
      const ready=await f.call('start',{mode:'daily'}),armed=await f.call('next',{runId:ready.id});
      assert.equal(armed.timeLimitMs,limit||20000);assert.equal(armed.readingBonusMs,0);
      assert.equal(f.sqlite.prepare('SELECT questions_json FROM daily_challenges WHERE day=?').get(date).questions_json,json);
    }
  }finally{Date.now=realNow;f.sqlite.close();}
});


test('Großer Mix is a supported free mode with reading time, frozen retries and full-bank status',async()=>{
  const f=fixture();
  try{
    f.sqlite.prepare("UPDATE question_catalog SET content_json=json_set(content_json,'$.basis','wikidata')").run();
    const fresh=await f.call('start',{mode:'explore'});
    assert.equal(fresh.httpStatus,200);assert.equal(fresh.mode,'explore');assert.equal(fresh.kind,'free');assert.equal(fresh.question,null);
    const armed=await f.call('next',{runId:fresh.id});assert.equal(armed.status,'flying');assert.equal(armed.question.basis,'wikidata');assert.equal(armed.question.difficulty,1);
    assert.equal(armed.question.correctId,undefined);assert.equal(armed.question.source,undefined);
    assert.equal(armed.timeLimitMs,timeLimitMs(0,{question:armed.question}));
    const resumed=await f.call('run?id='+fresh.id);assert.deepEqual(resumed.question,armed.question);assert.equal(resumed.deadline,armed.deadline);
    const correctId=q(f,armed).correctId;
    const answered=await right(f,armed);assert.equal(answered.result.correct,true);assert.equal(answered.question,null);assert.equal(answered.deadline,null);
    const replay=await f.call('answer',post(armed,correctId));
    assert.deepEqual(replay.result,answered.result);
    const catalog=await f.call('catalog');assert.ok(catalog.fullBankFamilies>0);assert.ok(catalog.remainingFullBankFamilies<catalog.fullBankFamilies);assert.equal(catalog.mixFamilies,0);
    const stats=await f.call('stats');assert.equal(stats.byMode.explore.flights,1);
    f.sqlite.prepare('UPDATE runs SET altitude=6000 WHERE id=?').run(fresh.id);
    const expert=await f.call('next',{runId:fresh.id});assert.equal(expert.question.difficulty,3);
    assert.notEqual(expert.question.familyId,armed.question.familyId);
    let falling=expert;
    for(let i=0;i<2;i++){
      falling=await wrong(f,falling);
      if(i<1)falling=await f.call('next',{runId:fresh.id});
    }
    assert.equal(falling.status,'crashed');assert.equal(falling.crashReason,'failed-stabilization');
    const history=await f.call('history');assert.equal(history.flights[0].mode,'explore');
  }finally{f.sqlite.close();}
});

test('new free flights count three total errors across rescues and settle the final answer exactly once',async()=>{
  const f=fixture();
  try{
    let run=await f.call('start',{mode:'mix'});
    assert.equal(run.competitionVersion,5);assert.equal(run.errorLimit,3);assert.equal(run.errorCount,0);assert.equal(run.errorsRemaining,3);assert.equal(run.answeredCount,0);assert.equal(run.stabilizationRequired,false);
    let mistakes=0,lastBody;
    for(let i=0;i<5;i++){
      const armed=await f.call('next',{runId:run.id}),full=q(f,armed);
      lastBody=post(armed,i%2===0?full.options.find(o=>o.id!==full.correctId).id:full.correctId);
      if(i===4){
        const [first,retry]=await Promise.all([f.call('answer',lastBody),f.call('answer',lastBody)]);
        assert.deepEqual(first.result,retry.result);run=first;
      }else run=await f.call('answer',lastBody);
      if(i%2===0)mistakes++;
      assert.equal(run.errorCount,mistakes);assert.equal(run.errorsRemaining,3-mistakes);
      if(i%2===0&&mistakes<3)assert.equal(run.result.altitudeLoss,Math.min(250,armed.altitude));
      assert.equal(run.answeredCount,i+1);assert.equal(run.resultCount,i+1);assert.equal(run.index,i+1);
      assert.equal(run.result.errorCount,mistakes);assert.equal(run.result.errorLimit,3);
      if(mistakes<3){
        assert.equal(run.status,'ready');assert.equal(run.recovering,i%2===0);
        assert.equal(run.danger,i%2===0?2:0);assert.equal(run.stabilizationRequired,i%2===0);assert.equal(run.result.stabilizationRequired,i%2===0);
        if(i%2===1)assert.equal(run.result.rescued,true,'a correct rescue clears instability but does not restore an error');
      }
    }
    assert.equal(run.status,'crashed');assert.equal(run.crashReason,'free-errors');assert.equal(run.altitude,0);assert.ok(run.peakAltitude>0);assert.equal(run.stabilizationRequired,false);assert.equal(run.result.stabilizationRequired,false);
    assert.equal(run.correctTotal,2);assert.equal(run.result.survived,false);assert.equal(run.completed,false);assert.equal(run.question,null);assert.equal(run.deadline,null);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM answers WHERE run_id=?').get(run.id).n,5);
    const replay=await f.call('answer',lastBody);assert.deepEqual(replay.result,run.result);assert.equal(replay.errorCount,3);assert.equal(replay.resultCount,5);
    const ended=await f.call('next',{runId:run.id});assert.equal(ended.status,'crashed');assert.equal(ended.answeredCount,5);
    assert.equal((await f.call('answer',{...lastBody,questionIndex:5})).httpStatus,409);
    const history=await f.call('history');assert.equal(history.flights[0].errorCount,3);assert.equal(history.flights[0].errorLimit,3);assert.equal(history.flights[0].answeredCount,5);
    const fresh=await f.call('start',{mode:'mix'});assert.notEqual(fresh.id,run.id);assert.equal(fresh.errorCount,0);
    let reserve=fresh;
    for(let mistakes=1;mistakes<=2;mistakes++){
      reserve=await wrong(f,await f.call('next',{runId:reserve.id}));
      if(mistakes<2)reserve=await right(f,await f.call('next',{runId:reserve.id}));
    }
    assert.equal(reserve.errorCount,2);assert.equal(reserve.stabilizationRequired,true);
    const lastRescue=await f.call('next',{runId:reserve.id});
    reserve=await f.call('answer',post(lastRescue,null,{expired:true}));
    assert.equal(reserve.errorCount,3);assert.equal(reserve.status,'crashed');assert.equal(reserve.crashReason,'free-errors','third-error quota takes priority over failed stabilization');
    assert.equal(reserve.answeredCount,4);assert.equal(reserve.latestResult.timedOut,true);
  }finally{f.sqlite.close();}
});

test('already started v3 free courses keep their five-error reserve without a mandatory rescue',async()=>{
  const f=fixture();
  try{
    for(const mode of ['mix','explore','common','rare','earlier','later']){
      let run=await f.call('start',{mode});
      f.sqlite.prepare('UPDATE runs SET competition_version=3,altitude=5000,peak_altitude=5000 WHERE id=?').run(run.id);
      for(let mistakes=1;mistakes<=5;mistakes++){
        const armed=await f.call('next',{runId:run.id});
        run=await wrong(f,armed);
        assert.equal(run.errorCount,mistakes,mode);assert.equal(run.errorsRemaining,5-mistakes,mode);
        assert.equal(run.status,mistakes<5?'ready':'crashed',mode);
        assert.equal(run.competitionVersion,3);assert.equal(run.stabilizationRequired,false);assert.equal(run.result.stabilizationRequired,false);
        assert.equal(run.result.altitudeLoss,mistakes<4?250:mistakes===4?400:3850,mode);
      }
      assert.equal(run.altitude,0,mode);assert.equal(run.peakAltitude,5000,mode);assert.equal(run.crashReason,'free-errors',mode);
      assert.equal(run.index,5,mode);assert.equal(run.answeredCount,5,mode);assert.equal(run.resultCount,5,mode);
    }
  }finally{f.sqlite.close();}
});

test('already armed v4 flights keep five total errors and mandatory stabilization without changing their snapshot',async()=>{
  const f=fixture();
  try{
    for(const pattern of ['WCWCWCWCW','WW']){
      let run=await start(f),first=run;
      f.sqlite.prepare('UPDATE runs SET competition_version=4 WHERE id=?').run(run.id);
      const saved=f.sqlite.prepare('SELECT question_json FROM runs WHERE id=?').get(run.id).question_json;
      const resumed=await f.call('run?id='+run.id);
      assert.equal(resumed.competitionVersion,4);assert.equal(resumed.errorLimit,5);assert.equal(resumed.deadline,first.deadline);assert.equal(resumed.timeLimitMs,first.timeLimitMs);assert.deepEqual(resumed.question,first.question);
      assert.equal(f.sqlite.prepare('SELECT question_json FROM runs WHERE id=?').get(run.id).question_json,saved);
      let mistakes=0;
      for(let i=0;i<pattern.length;i++){
        const armed=i===0?first:await f.call('next',{runId:run.id});
        run=pattern[i]==='W'?await wrong(f,armed):await right(f,armed);
        mistakes+=Number(pattern[i]==='W');
        assert.equal(run.errorLimit,5);assert.equal(run.errorCount,mistakes);assert.equal(run.errorsRemaining,5-mistakes);
        if(i<pattern.length-1){assert.equal(run.status,'ready');assert.equal(run.stabilizationRequired,pattern[i]==='W');}
      }
      assert.equal(run.status,'crashed');assert.equal(run.crashReason,pattern==='WW'?'failed-stabilization':'free-errors');assert.equal(run.answeredCount,pattern.length);
      const archive=(await f.call('history')).flights.find(item=>item.id===run.id);
      assert.equal(archive.errorLimit,5);assert.equal(archive.errorCount,mistakes);
    }
  }finally{f.sqlite.close();}
});

test('a timeout during mandatory free stabilization crashes once and includes the final answer',async()=>{
  const f=fixture();
  try{
    let run=await start(f);run=await wrong(f,run);
    assert.equal(run.status,'ready');assert.equal(run.altitude,0);assert.equal(run.errorCount,1);assert.equal(run.stabilizationRequired,true);
    const armed=await f.call('next',{runId:run.id});assert.equal(armed.stabilizationRequired,true);
    f.sqlite.prepare('UPDATE runs SET deadline=? WHERE id=?').run(Date.now()-501,run.id);
    run=await f.call('run?id='+run.id);assert.equal(run.errorCount,2);assert.equal(run.status,'crashed');assert.equal(run.altitude,0);assert.equal(run.latestResult.timedOut,true);
    assert.equal(run.crashReason,'failed-stabilization');assert.equal(run.resultCount,2);assert.equal(run.index,2);assert.equal(run.answeredCount,2);assert.equal(run.errorsRemaining,1);assert.equal(run.stabilizationRequired,false);
    const again=await f.call('run?id='+run.id);assert.equal(again.errorCount,2);assert.equal(again.answeredCount,2);
    assert.deepEqual((await f.call('answer',post(armed,run.latestResult.correctId))).latestResult,run.latestResult);
  }finally{f.sqlite.close();}
});

test('all new free courses require one correct rescue after an error; a second error crashes once',async()=>{
  const f=fixture();
  try{
    for(const mode of ['mix','explore','common','rare','earlier','later']){
      let run=await f.call('start',{mode});
      f.sqlite.prepare('UPDATE runs SET altitude=5000,peak_altitude=5000 WHERE id=?').run(run.id);
      const first=await f.call('next',{runId:run.id});run=await wrong(f,first);
      assert.equal(run.competitionVersion,5);assert.equal(run.status,'ready');assert.equal(run.errorCount,1);assert.equal(run.errorsRemaining,2);
      assert.equal(run.altitude,4750);assert.equal(run.danger,2);assert.equal(run.stabilizationRequired,true);assert.equal(run.result.stabilizationRequired,true);
      const rescue=await f.call('next',{runId:run.id}),full=q(f,rescue);
      assert.equal(rescue.stabilizationRequired,true);
      const bad=full.options.find(o=>o.id!==full.correctId).id;
      const [failed,lateCorrection]=await Promise.all([f.call('answer',post(rescue,bad)),f.call('answer',post(rescue,full.correctId))]);
      assert.deepEqual(failed.result,lateCorrection.result);assert.equal(failed.result.correct,false);
      assert.equal(failed.status,'crashed');assert.equal(failed.crashReason,'failed-stabilization');assert.equal(failed.result.crashReason,'failed-stabilization');
      assert.equal(failed.altitude,0);assert.equal(failed.peakAltitude,5000);assert.equal(failed.errorCount,2);assert.equal(failed.errorsRemaining,1);
      assert.equal(failed.index,2);assert.equal(failed.answeredCount,2);assert.equal(failed.resultCount,2);assert.equal(failed.danger,3);assert.equal(failed.stabilizationRequired,false);
      assert.equal((await f.call('next',{runId:run.id})).status,'crashed');
      assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM answers WHERE run_id=?').get(run.id).n,2);
      const archive=(await f.call('history')).flights.find(item=>item.id===run.id);
      assert.equal(archive.stabilizationRequired,false);assert.equal(archive.crashReason,'failed-stabilization');assert.equal(archive.answeredCount,2);
    }
  }finally{f.sqlite.close();}
});
