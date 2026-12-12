import test from 'node:test';
import assert from 'node:assert/strict';
import {generateQuestions} from '../scripts/school-expansion/mathematics.mjs';
const questions=generateQuestions();
const group=key=>questions.filter(q=>q.templateKey==='sx-math-'+key);
const number=label=>Number(label.replaceAll('.','').replace(',','.').replace(/[^\d.eE+\-]/g,''));
const rational=label=>{const [n,d='1']=label.split('/');return [Number(n),Number(d)];};
function checkNumber(q,expected,tolerance=1e-7){
  const matches=q.answers.map(a=>Math.abs(number(a)-expected)<=tolerance);
  assert.deepEqual(matches,[true,false,false,false],q.id);
}
function checkFraction(q,n,d){
  assert.deepEqual(q.answers.map(a=>{const [aN,aD]=rational(a);return aN*d===n*aD;}),[true,false,false,false],q.id);
}

test('4000 stable items use 48 models, balanced levels and distinct normalized prompts',()=>{
  assert.equal(questions.length,4000);assert.equal(new Set(questions.map(q=>q.id)).size,4000);
  const normalized=s=>s.normalize('NFKC').toLocaleLowerCase('de-DE').replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  assert.equal(new Set(questions.map(q=>normalized(q.prompt))).size,4000);
  const models=new Map();
  for(const q of questions){
    assert.equal(q.category,'Mathematik');assert.equal(q.basis,'school');
    assert.equal(q.answers.length,4);assert.equal(new Set(q.answers).size,4);
    assert.ok(q.explanation.length>=40);assert.ok(q.prompt.length<=500);assert.ok(q.answers.every(a=>a.length<=240));
    assert.equal(new URL(q.source.url).protocol,'https:');
    models.set(q.templateKey,(models.get(q.templateKey)||0)+1);
  }
  assert.equal(models.size,48);assert.ok([...models.values()].every(n=>n===83||n===84));
  assert.deepEqual([1,2,3].map(l=>questions.filter(q=>q.difficulty===l).length),[1344,1328,1328]);
  assert.deepEqual(generateQuestions(),questions,'generation has no random/time input');
});

test('signed operations and fractions have exactly one mathematically correct answer',()=>{
  for(const q of group('ganze-zahlen-addieren')){
    const [,signed,b]=q.prompt.match(/\((minus \d+|\d+)\) \+ (\d+)/),a=Number(signed.replace('minus ','-'));
    checkNumber(q,a+Number(b));
  }
  for(const q of group('ganze-zahlen-subtrahieren')){
    const [,signed,b]=q.prompt.match(/: (minus \d+|\d+) − \((\d+)\)/),a=Number(signed.replace('minus ','-'));
    checkNumber(q,a-Number(b));
  }
  for(const q of group('gleichnamige-brueche-addieren')){
    const [,a,d,b,e]=q.prompt.match(/(\d+)\/(\d+) \+ (\d+)\/(\d+)/).map(Number);
    checkFraction(q,a*e+b*d,d*e);
  }
  for(const q of group('bruch-vollstaendig-kuerzen')){
    const [,a,d]=q.prompt.match(/Bruch (\d+)\/(\d+)/).map(Number);checkFraction(q,a,d);
    const [n,e]=rational(q.answers[0]);
    let x=n,y=e;while(y)[x,y]=[y,x%y];assert.equal(Math.abs(x),1,'correct fraction is fully reduced');
  }
});

test('all offered equation solutions are checked by substitution, including both-side variables',()=>{
  for(const q of group('lineare-gleichung')){
    const [,a,b,c]=q.prompt.match(/: (\d+)x \+ (\d+) = (\d+)/).map(Number);
    assert.deepEqual(q.answers.map(v=>a*number(v)+b===c),[true,false,false,false],q.id);
  }
  for(const q of group('klammergleichung')){
    const [,a,b,c]=q.prompt.match(/gilt (\d+)\(x \+ (\d+)\) = (\d+)/).map(Number);
    assert.deepEqual(q.answers.map(v=>a*(number(v)+b)===c),[true,false,false,false],q.id);
  }
  for(const q of group('variable-auf-beiden-seiten')){
    const [,a,b,c,d]=q.prompt.match(/Gleichung (\d+)x \+ (\d+) = (\d+)x \+ (\d+)/).map(Number);
    assert.deepEqual(q.answers.map(v=>a*number(v)+b===c*number(v)+d),[true,false,false,false],q.id);
  }
});

test('percentage changes, geometry and geometric distances preserve units and exact values',()=>{
  for(const [key,increase] of [['preis-nach-erhoehung',true],['preis-nach-rabatt',false]])for(const q of group(key)){
    const numbers=q.prompt.match(/\d+/g).map(Number),[price,percent]=numbers;
    const discount=price*percent/100;checkNumber(q,increase?price+discount:price-discount);
  }
  for(const q of group('pythagoras-hypotenuse')){
    const [a,b]=q.prompt.match(/\d+/g).map(Number);
    assert.deepEqual(q.answers.map(v=>number(v)>0&&number(v)**2===a*a+b*b),[true,false,false,false],q.id);
  }
  for(const q of group('abstand-im-raum')){
    const [,a,b,c]=q.prompt.match(/B\((\d+)\|(\d+)\|(\d+)\)/).map(Number);
    assert.deepEqual(q.answers.map(v=>number(v)>0&&number(v)**2===a*a+b*b+c*c),[true,false,false,false],q.id);
  }
});

test('probabilities use ordered draws correctly and never offer equivalent fractions',()=>{
  for(const q of group('zweimal-ohne-zuruecklegen')){
    const [,red,blue]=q.prompt.match(/enthält (\d+) rote und (\d+) blaue/).map(Number),total=red+blue;
    // Count unordered pairs rather than repeat the generator's draw-product.
    checkFraction(q,red*(red-1)/2,total*(total-1)/2);
  }
  for(const q of group('zweimal-mit-zuruecklegen')){
    const [,red,blue]=q.prompt.match(/enthält (\d+) rote und (\d+) blaue/).map(Number),total=red+blue;
    checkFraction(q,red**2,total**2);
  }
  for(const q of questions.filter(q=>q.answers.some(a=>a.includes('/')))){
    const values=q.answers.map(a=>{const [n,d]=rational(a);return n/d;});
    assert.equal(new Set(values).size,4,q.id);
  }
});

test('compound interest rounds once at the end using an independent integer-cent oracle',()=>{
  for(const q of group('zinseszins-mehrere-jahre')){
    const [capital,years,rate]=q.prompt.match(/\d+/g).map(BigInt),den=100n**years;
    const unrounded=capital*(100n+rate)**years*100n;
    const cents=(unrounded+den/2n)/den;
    assert.equal(Math.round(number(q.answers[0])*100),Number(cents),q.id);
  }
});

test('binomial answers agree with explicit enumeration of every outcome',()=>{
  for(const q of group('binomialwahrscheinlichkeit')){
    const [n,percent,k]=q.prompt.match(/\d+/g).slice(0,3).map(Number),a=percent/10;
    let numerator=0;
    for(let mask=0;mask<2**n;mask++){
      let successes=0,weight=1;
      for(let trial=0;trial<n;trial++){const success=Boolean(mask&(1<<trial));successes+=Number(success);weight*=success?a:10-a;}
      if(successes===k)numerator+=weight;
    }
    const percentRounded=Math.round(numerator*10000/(10**n))/100;
    checkNumber(q,percentRounded);
    assert.ok(q.answers.every(a=>number(a)>=0&&number(a)<=100),q.id);
  }
});
