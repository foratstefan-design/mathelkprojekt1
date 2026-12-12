import test from 'node:test';
import assert from 'node:assert/strict';
import {generateQuestions} from '../scripts/school-expansion/languages.mjs';
const items=generateQuestions();
const get=(language,template,index)=>items.find(q=>q.id===`sx-lang-${language}-${template}-${String(index).padStart(3,'0')}`);
test('language expansion is reproducible and spreads practice over forty models',()=>{
  assert.equal(items.length,4000);assert.deepEqual(generateQuestions(),items);
  assert.equal(new Set(items.map(q=>q.id)).size,4000);
  assert.equal(new Set(items.map(q=>q.prompt.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim())).size,4000);
  for(const category of ['Deutsch','Englisch'])assert.equal(items.filter(q=>q.category===category).length,2000);
  assert.equal(new Set(items.map(q=>q.templateKey)).size,40);
  for(const q of items){assert.equal(new Set(q.answers).size,4);assert.ok(q.prompt.length<=500);assert.ok(q.explanation.length>=40);}
});
test('irregular forms and article sounds use explicit language facts',()=>{
  assert.equal(get('de','plural',6).answers[0],'Mäuse');
  assert.equal(get('en','plural',6).answers[0],'mice');assert.ok(!get('en','plural',6).answers.includes('mouses'));
  assert.equal(get('en','plural',74).answers[0],'people');assert.ok(!get('en','plural',74).answers.includes('persons'));
  assert.equal(get('en','a-an',52).answers[0],'a');
  assert.equal(get('en','a-an',9).answers[0],'an');
  assert.equal(get('de','zweite-person-plural',1).answers[0],'seid');
  assert.equal(get('de','zweite-person-plural',6).answers[0],'seht');
  assert.equal(get('de','zweite-person-plural',44).answers[0],'hört auf');
  assert.equal(get('en','negative-present',1).answers[0],'He is not');
  assert.equal(get('en','question-present',1).answers[0],'Is he …?');
});
test('passive exercises keep the requested tense and the agent',()=>{
  assert.equal(get('de','passiv-praesens',1).answers[0],'Das Buch wird von dem Schüler gelesen.');
  assert.equal(get('de','passiv-perfekt',1).answers[0],'Das Buch ist von dem Schüler gelesen worden.');
  assert.equal(get('en','passive-past',1).answers[0],'The book was read by Alex.');
  assert.equal(get('en','passive-perfect',14).answers[0],'The speech has been given by Alex.');
  assert.equal(get('en','present-progressive',20).answers[0],'Alex is cutting the bread.');
});
test('reading conditions distinguish the converse from the contrapositive',()=>{
  for(let i=1;i<=100;i++){
    const q=get('de','lesen-bedingung',i),variant=Math.floor((i-1)/20);
    if(variant===0||variant===4)assert.match(q.answers[0],/legt .* vor/);
    if(variant===1)assert.match(q.answers[0],/nimmt nicht teil/);
    if(variant===2)assert.match(q.answers[0],/teilnimmt, bleibt offen/);
    if(variant===3)assert.match(q.answers[0],/vorlegt, bleibt offen/);
  }
  assert.equal(get('en','phrasal-context',35).answers[0],'abheben');
  assert.ok(get('en','phrasal-context',35).answers.includes('ausziehen'),'a second meaning is wrong in the explicit aircraft context');
});
