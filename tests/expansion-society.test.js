import test from 'node:test';
import assert from 'node:assert/strict';
import {generateQuestions} from '../scripts/school-expansion/society.mjs';

const questions=generateQuestions();
const numbers=text=>[...text.matchAll(/[-−]?\d+(?:,\d+)?/g)].map(m=>Number(m[0].replace('−','-').replace(',','.')));
const firstNumber=text=>numbers(text)[0];
const key=q=>q.templateKey.replace('society-','');
const close=(actual,expected,precision=0)=>assert.ok(Math.abs(actual-expected)<=0.5*10**(-precision)+1e-8,`${actual} differs from ${expected}`);

test('society expansion has balanced complete, deterministic school tasks',()=>{
  assert.equal(questions.length,4000);
  assert.deepEqual(generateQuestions(),questions);
  const categories=Object.fromEntries(['Geschichte','Erdkunde','Politik & Wirtschaft'].map(c=>[c,questions.filter(q=>q.category===c).length]));
  assert.deepEqual(categories,{'Geschichte':1200,'Erdkunde':1400,'Politik & Wirtschaft':1400});
  assert.deepEqual([1,2,3].map(d=>questions.filter(q=>q.difficulty===d).length),[1400,1300,1300]);
  assert.equal(new Set(questions.map(q=>q.templateKey)).size,40);
  assert.equal(new Set(questions.map(q=>q.id)).size,4000);
  assert.equal(new Set(questions.map(q=>q.prompt.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim())).size,4000);
  for(const q of questions){
    assert.equal(q.answers.length,4);assert.equal(new Set(q.answers).size,4);
    assert.ok(q.prompt.length<=500);assert.ok(q.explanation.length>=40);
    assert.ok(q.source.title&&new URL(q.source.url).protocol==='https:');
    assert.ok(!/\d+,\d+\s+(?:Briefe|Personen|Anwesende|Einwohner|Beschäftigte|Sitze|Stimmen)\b/u.test(q.prompt),q.id+' has fractional people');
  }
});

test('historical numerical answers follow the supplied dates, intervals and denominators',()=>{
  const covered=new Set();
  for(const q of questions.filter(q=>q.category==='Geschichte')){
    const n=numbers(q.prompt),answer=firstNumber(q.answers[0]);covered.add(key(q));
    switch(key(q)){
      case 'archiv-zeitabstand':assert.equal(answer,n[1]-n[0]);break;
      case 'jahrhundert':assert.equal(answer,Math.ceil(n[0]/100));break;
      case 'zeitgenoessisch':assert.equal(answer,n[0]);assert.match(q.answers[0],/Tagebucheintrag eines Besuchers/);break;
      case 'vchr-reihenfolge':assert.equal(answer,Math.max(...n));break;
      case 'chronologie-ordnen':{
        const entries=[...q.prompt.matchAll(/(Brückenbau|Markteröffnung|Schulgründung|Bahnhofsbau) (\d+)/g)].map(m=>({name:m[1],year:Number(m[2])}));
        assert.equal(q.answers[0],entries.sort((a,b)=>a.year-b.year)[2].name);break;
      }
      case 'relative-datierung':assert.equal(answer,n[1]-n[0]);break;
      case 'quellen-intervalle':assert.deepEqual(numbers(q.answers[0]),[Math.max(n[0],n[2]),Math.min(n[1],n[3])]);break;
      case 'berufsstruktur':close(answer,n[1]/n[0]*100);break;
      case 'jahr-null':assert.equal(answer,n[0]+n[1]-1);break;
      case 'quellen-stichprobe':close(answer,n[1]/n[0]*100);assert.match(q.answers[0],/% der Briefe sind lesbar/);break;
      case 'untererfassung':close(answer,(n[1]-n[0])/n[1]*100);break;
      case 'historische-interpolation':close(answer,n[0]+(n[2]-n[0])*(n[4]-n[1])/(n[3]-n[1]));break;
      default:assert.fail('Unverified history template '+key(q));
    }
  }
  assert.equal(covered.size,12);
});

test('geography answers respect scale, signed time zones, climate models and units',()=>{
  const covered=new Set();
  for(const q of questions.filter(q=>q.category==='Erdkunde')){
    const n=numbers(q.prompt),answer=firstNumber(q.answers[0]);covered.add(key(q));
    switch(key(q)){
      case 'kartenmassstab':close(answer,n[1]*n[2]/100000,2);assert.ok(q.answers.every(a=>firstNumber(a)>0));break;
      case 'hoehenunterschied':assert.equal(answer,n[1]-n[0]);break;
      case 'bevoelkerungsdichte':assert.equal(answer,n[0]/n[1]);break;
      case 'temperaturamplitude':close(answer,n[1]-n[0],1);break;
      case 'himmelsrichtung':{
        const east=q.prompt.includes('östlich'),north=q.prompt.includes('nördlich');
        assert.equal(q.answers[0],north?(east?'Nordosten':'Nordwesten'):(east?'Südosten':'Südwesten'));break;
      }
      case 'zeitzonen':{
        const zones=[...q.prompt.matchAll(/UTC([+-]\d+)/g)].map(m=>Number(m[1]));
        const hour=Number(q.prompt.match(/ist es (\d+):00/)[1]),raw=hour+zones[1]-zones[0],normalized=(raw%24+24)%24;
        assert.equal(answer,normalized);assert.ok(q.answers[0].includes(raw<0?'am Vortag':raw>=24?'am Folgetag':'am selben Tag'));break;
      }
      case 'bevoelkerungswachstum':close(answer,(n[1]-n[0])/n[0]*100);break;
      case 'niederschlagssumme':assert.equal(answer,n.reduce((a,b)=>a+b,0));break;
      case 'gefaelle':close(answer,n[0]/n[1]*100);break;
      case 'landwirtschaft-ertrag':assert.equal(answer,n[0]/n[1]);break;
      case 'temperatur-hoehe':close(answer,n[2]-n[3]/n[0]*n[1],1);break;
      case 'sonnenzeit':assert.equal(answer,n[2]*n[0]*60/n[1]);break;
      case 'wasserbilanz':assert.equal(answer,n[0]+n[1]-n[2]-n[3]);break;
      case 'strommix':close(answer,n[1]/n[0]*100);break;
      default:assert.fail('Unverified geography template '+key(q));
    }
  }
  assert.equal(covered.size,14);
});

test('civic and economic answers follow the explicit voting and accounting models',()=>{
  const covered=new Set();
  for(const q of questions.filter(q=>q.category==='Politik & Wirtschaft')){
    const n=numbers(q.prompt),answer=firstNumber(q.answers[0]);covered.add(key(q));
    switch(key(q)){
      case 'haushaltssaldo':assert.equal(answer,n[0]-n[1]);break;
      case 'gewinn':assert.equal(answer,n[0]*(n[1]-n[2])-n[3]);break;
      case 'rabatt':close(answer,n[0]*(1-n[1]/100),2);break;
      case 'absolute-mehrheit':assert.equal(answer,Math.floor(n[0]/2)+1);break;
      case 'wahlbeteiligung':close(answer,n[1]/n[0]*100);break;
      case 'umsatzsteuer':close(answer,n[0]*(1+n[1]/100),2);break;
      case 'koalitionsmehrheit':{
        const parties=Object.fromEntries([...q.prompt.matchAll(/\b([ABCD]) (\d+)/g)].map(m=>[m[1],Number(m[2])]));
        const majority=q.answers.map(a=>[...a.matchAll(/Partei ([ABCD])/g)].reduce((sum,m)=>sum+parties[m[1]],0)>50);
        assert.deepEqual(majority,[true,false,false,false]);break;
      }
      case 'stimmenanteil':close(answer,n[1]/n[0]*100);break;
      case 'handelsbilanz':assert.equal(answer,n[0]-n[1]);break;
      case 'proportionale-sitze':assert.equal(answer,n[0]*n[1]/100);break;
      case 'opportunitaetskosten':assert.equal(answer,Math.max(...n.slice(1)));break;
      case 'marktgleichgewicht':{
        const rows=[...q.prompt.matchAll(/(\d+) €: Angebot (\d+), Nachfrage (\d+)/g)].filter(m=>m[2]===m[3]);
        assert.equal(rows.length,1);assert.equal(answer,Number(rows[0][1]));break;
      }
      case 'reallohn':close(answer,n[0]/(1+n[1]/100),2);break;
      case 'preisindex':close(answer,(n[1]-n[0])/n[0]*100,1);break;
      default:assert.fail('Unverified civic template '+key(q));
    }
  }
  assert.equal(covered.size,14);
});
