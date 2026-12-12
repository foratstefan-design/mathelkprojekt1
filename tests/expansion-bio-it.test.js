import test from 'node:test';
import assert from 'node:assert/strict';
import {generateQuestions} from '../scripts/school-expansion/bio-it.mjs';
const questions=generateQuestions();
const byTemplate=key=>questions.filter(q=>q.templateKey==='bioit:'+key);
const number=label=>Number(label.match(/^-?\d+(?:,\d+)?/)[0].replace(',','.'));

test('bio/IT expansion is stable, balanced and has four different choices per input',()=>{
  assert.equal(questions.length,4000);
  assert.equal(new Set(questions.map(q=>q.id)).size,4000);
  assert.equal(new Set(questions.map(q=>q.prompt)).size,4000);
  assert.deepEqual(generateQuestions(),questions);
  for(const category of ['Biologie','Informatik'])assert.equal(questions.filter(q=>q.category===category).length,2000);
  const templates=new Map();
  for(const q of questions){
    templates.set(q.templateKey,(templates.get(q.templateKey)||0)+1);
    assert.equal(q.basis,'school');assert.ok(q.prompt.length<=500);assert.ok(q.explanation.length>=40);
    assert.equal(q.answers.length,4);assert.equal(new Set(q.answers).size,4);
    assert.ok(q.source.url.startsWith('https://'));assert.ok([1,2,3].includes(q.difficulty));
  }
  assert.equal(templates.size,50);assert.ok([...templates.values()].every(count=>count===80));
});

test('DNA and RNA keys satisfy base pairing at every position; no distractor does',()=>{
  for(const q of byTemplate('dna-komplement')){
    const input=q.prompt.match(/5′–([ACGT]+)–3′/)[1];
    const valid=answer=>answer.length===input.length&&[...input].every((base,i)=>['AT','TA','CG','GC'].includes(base+answer[i]));
    assert.equal(valid(q.answers[0]),true,q.id);
    for(const answer of q.answers.slice(1))assert.equal(valid(answer),false,q.id);
  }
  for(const q of byTemplate('rna-transkription')){
    const input=q.prompt.match(/3′–([ACGT]+)–5′/)[1];
    const valid=answer=>answer.length===input.length&&[...input].every((base,i)=>['AU','TA','CG','GC'].includes(base+answer[i]));
    assert.equal(valid(q.answers[0]),true,q.id);
    for(const answer of q.answers.slice(1))assert.equal(valid(answer),false,q.id);
  }
});

test('inheritance expected counts agree with the equally likely gamete outcomes',()=>{
  for(const q of byTemplate('dominant-erbgang-erwartung')){
    const offspring=Number(q.prompt.match(/Bei (\d+) Nachkommen/)[1]);
    const dominant=['AA','Aa','aA','aa'].filter(genotype=>genotype.includes('A')).length;
    assert.equal(number(q.answers[0]),offspring*dominant/4,q.id);
  }
  for(const q of byTemplate('unabhaengige-zwei-gene')){
    const offspring=Number(q.prompt.match(/von (\d+) Nachkommen/)[1]);
    const gametes=['AB','Ab','aB','ab'];
    assert.equal(number(q.answers[0]),offspring*gametes.filter(g=>g==='ab').length/gametes.length,q.id);
  }
  for(const q of byTemplate('allelhaeufigkeit-zaehlung')){
    const [AA,Aa,aa]=[...q.prompt.matchAll(/(\d+) (?:Individuen mit AA|mit Aa|mit aa)/g)].map(m=>Number(m[1]));
    assert.equal(number(q.answers[0]),100*(AA*2+Aa)/((AA+Aa+aa)*2),q.id);
  }
});

test('observation tasks respect supplied measurements and explicit model balances',()=>{
  for(const q of byTemplate('enzyme-messmaximum')){
    const observations=[...q.prompt.matchAll(/(\d+) °C: (\d+) Einheiten/g)].map(m=>({temperature:+m[1],activity:+m[2]}));
    const best=observations.reduce((a,b)=>a.activity>b.activity?a:b);
    assert.equal(number(q.answers[0]),best.temperature,q.id);
  }
  for(const q of byTemplate('populationsbilanz')){
    const [start,birth,death,arrivals,departures]=[...q.prompt.matchAll(/\d+/g)].map(m=>+m[0]);
    assert.equal(number(q.answers[0]),start+birth+arrivals-death-departures,q.id);
  }
  for(const q of byTemplate('keimrate-auszaehlen')){
    const [total,germinated]=[...q.prompt.matchAll(/\d+/g)].map(m=>+m[0]);
    assert.equal(number(q.answers[0]),100*germinated/total,q.id);
  }
});

test('binary, fixed-point and parity results independently match their specifications',()=>{
  for(const q of byTemplate('dezimal-binaer')){
    const expected=Number(q.prompt.match(/Dezimalzahl (\d+)/)[1]);
    assert.equal(parseInt(q.answers[0],2),expected,q.id);
    assert.ok(q.answers.slice(1).every(a=>parseInt(a,2)!==expected),q.id);
  }
  for(const q of byTemplate('binaer-dezimal'))assert.equal(number(q.answers[0]),parseInt(q.prompt.match(/[01]{8}/)[0],2),q.id);
  for(const q of byTemplate('festkomma-vier-bits')){
    const word=q.prompt.match(/[01]{8}/)[0];
    let decoded=0;for(let i=0;i<8;i++)decoded+=Number(word[i])*2**(3-i);
    assert.equal(number(q.answers[0]),decoded,q.id);
  }
  for(const q of byTemplate('paritaetsbit')){
    const input=q.prompt.match(/[01]{8}/)[0];
    const valid=word=>word.slice(0,8)===input&&word.length===9&&[...word].filter(bit=>bit==='1').length%2===0;
    assert.equal(valid(q.answers[0]),true,q.id);assert.ok(q.answers.slice(1).every(a=>!valid(a)),q.id);
  }
});

test('bit operations are evaluated by truth tables, not by stored expected outputs',()=>{
  const rules={
    'bitweises-und':(a,b)=>a==='1'&&b==='1',
    'bitweises-oder':(a,b)=>a==='1'||b==='1',
    'bitweises-xor':(a,b)=>a!==b
  };
  for(const [key,rule] of Object.entries(rules))for(const q of byTemplate(key)){
    const [a,b]=q.prompt.match(/[01]{8}/g);
    const output=[...a].map((bit,i)=>Number(rule(bit,b[i]))).join('');
    assert.equal(number(q.answers[0]),parseInt(output,2),q.id);
    assert.ok(q.answers.slice(1).every(answer=>number(answer)!==parseInt(output,2)),q.id);
  }
});

test('algorithm traces, list indices and RLE can be replayed independently',()=>{
  for(const q of byTemplate('schleife-addition')){
    const [,initial,repetitions,step]=q.prompt.match(/x = (\d+)\. Wiederhole genau (\d+)-mal: x = x \+ (\d+)/);
    let x=+initial;for(let j=0;j<+repetitions;j++)x+=+step;
    assert.equal(number(q.answers[0]),x,q.id);
  }
  for(const q of byTemplate('array-index')){
    const values=q.prompt.match(/\[([\d, ]+)\]/)[1].split(',').map(Number);
    const index=Number(q.prompt.match(/liste\[(\d+)\]/)[1]);
    assert.equal(number(q.answers[0]),values[index],q.id);
  }
  for(const q of byTemplate('lauflaengen-codierung')){
    const input=q.prompt.match(/Das Wort ([ABC]+)/)[1];
    const valid=answer=>answer.replace(/(\d+)([ABC])/g,(_,n,c)=>c.repeat(Number(n)))===input;
    assert.equal(valid(q.answers[0]),true,q.id);assert.ok(q.answers.slice(1).every(a=>!valid(a)),q.id);
  }
});
