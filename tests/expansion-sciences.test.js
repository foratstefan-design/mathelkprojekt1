import test from 'node:test';
import assert from 'node:assert/strict';
import {generateQuestions} from '../scripts/school-expansion/sciences.mjs';

const questions=generateQuestions();
const number='([−-]?\\d+(?:,\\d+)?)';
const value=s=>Number(s.replace('−','-').replace(',','.'));
const numbers=(q,pattern)=>{
  const found=q.prompt.match(new RegExp(pattern));
  assert.ok(found,'Could not read the givens in '+q.id);
  return found.slice(1).map(value);
};
const answer=s=>value(s.match(/^([−-]?\d+(?:,\d+)?)/)[1]);
const formulaAtoms=formula=>{
  const counts={};
  for(const [,element,digits] of formula.matchAll(/([A-Z][a-z]?)([₀₁₂₃₄₅₆₇₈₉]*)/g)){
    const n=digits?Number([...digits].map(d=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(d)).join('')):1;
    counts[element]=(counts[element]||0)+n;
  }
  return counts;
};

// Recompute each answer from the rendered question, rather than the generator's
// loop variables. This catches wrong units, omitted coefficients and rounding.
const expected={
  'physics-average-speed':q=>{const [t,s]=numbers(q,'in '+number+' h insgesamt '+number+' km');return s/t;},
  'physics-density':q=>{const [m,v]=numbers(q,'hat '+number+' g Masse und '+number+' cm³');return m/v;},
  'physics-electric-energy':q=>{const [p,t]=numbers(q,'konstant '+number+' W auf und leuchtet '+number+' h');return p*t;},
  'physics-frequency':q=>{const [t,n]=numbers(q,'in '+number+' s genau '+number+' Schwingungen');return n/t;},
  'physics-series-resistance':q=>{const [a,b]=numbers(q,'R₁ = '+number+' Ω und R₂ = '+number+' Ω');return a+b;},
  'physics-lever':q=>{const [f,l1,l2]=numbers(q,'Links wirken '+number+' N im Abstand '+number+' cm.*rechts im Abstand '+number+' cm');return f*l1/l2;},
  'physics-pressure':q=>{const [f,a]=numbers(q,'Kraft von '+number+' N.*auf '+number+' m²');return f/a;},
  'physics-acceleration':q=>{const [v,t]=numbers(q,'auf '+number+' m/s.*dafür '+number+' s');return v/t;},
  'physics-kinetic-energy':q=>{const [m,v]=numbers(q,'mit '+number+' kg Masse bewegt sich mit '+number+' m/s');return m*v*v/2;},
  'physics-potential-energy':q=>{const [m,h]=numbers(q,'Last mit '+number+' kg wird um '+number+' m');return m*h*10;},
  'physics-ohm-current':q=>{const [r,u]=numbers(q,'Widerstand von '+number+' Ω liegen '+number+' V');return u/r;},
  'physics-parallel-resistance':q=>{const [a,b]=numbers(q,'Widerstände mit '+number+' Ω und '+number+' Ω');return 1/(1/a+1/b);},
  'physics-heating-water':q=>{const [m,t]=numbers(q,'Wassermasse von '+number+' kg wird um '+number+' K');return m*t*4200;},
  'physics-wavelength':q=>{const [v,f]=numbers(q,'mit '+number+' m/s aus und hat '+number+' Hz');return v/f;},
  'physics-isothermal-gas':q=>{const [p,v1,v2]=numbers(q,'Gas hat '+number+' kPa Druck bei '+number+' L.*auf '+number+' L');return p*v1/v2;},
  'physics-transformer':q=>{const [a,b]=numbers(q,'primär '+number+' Windungen und sekundär '+number);return 12*b/a;},
  'physics-lens':q=>{const [g,b]=numbers(q,'in '+number+' cm Abstand.*in '+number+' cm Bildweite');return 1/(1/g+1/b);},
  'physics-efficiency':q=>{const [input,output]=numbers(q,'nimmt '+number+' J auf und gibt '+number+' J');return 100*output/input;},
  'physics-half-life':q=>{const [a,n]=numbers(q,'startet mit '+number+' Bq.*genau '+number+' Halbwertszeiten');return a*0.5**n;},
  'physics-water-mixture':q=>{const [m1,t1,m2,t2]=numbers(q,'werden '+number+' g Wasser mit '+number+' °C und '+number+' g Wasser mit '+number+' °C');return (m1*t1+m2*t2)/(m1+m2);},
  'physics-force-angle-work':q=>{const [f,angle,s]=numbers(q,'Kraft von '+number+' N wirkt unter '+number+'°.*Weg beträgt '+number+' m');return f*s*Math.cos(angle*Math.PI/180);},
  'chemistry-mass-number':q=>{const [p,n]=numbers(q,'mit '+number+' Protonen und '+number+' Neutronen');return p+n;},
  'chemistry-ion-electrons':q=>{
    const m=q.prompt.match(/hat (\d+) Protonen und die Ladungszahl (?:(plus|minus) )?(\d+)/);
    const charge=Number(m[3])*(m[2]==='minus'?-1:1);return Number(m[1])-charge;
  },
  'chemistry-alkane-atoms':q=>{
    const m=q.prompt.match(/Molekülformel ([CH₀₁₂₃₄₅₆₇₈₉]+).*Gruppe aus (\d+)/);
    return Object.values(formulaAtoms(m[1])).reduce((sum,n)=>sum+n,0)*Number(m[2]);
  },
  'chemistry-mass-conservation':q=>{const [a,b]=numbers(q,'Gefäß reagieren '+number+' g.*und '+number+' g');return a+b;},
  'chemistry-mass-fraction':q=>{const [salt,water]=numbers(q,'werden '+number+' g Salz und '+number+' g Wasser');return 100*salt/(salt+water);},
  'chemistry-dilution':q=>{const [c,v1,v2]=numbers(q,'Lösung mit '+number+' g/L wird von '+number+' mL auf '+number+' mL');return c*v1/v2;},
  'chemistry-oxygen-formula-count':q=>{
    const m=q.prompt.match(/durch (\d+) Formeleinheiten ([A-Za-z₀₁₂₃₄₅₆₇₈₉]+) dargestellt/);
    return Number(m[1])*formulaAtoms(m[2]).O;
  },
  'chemistry-amount-from-mass':q=>{const [m,molar]=numbers(q,'hat '+number+' g Masse.*M = '+number+' g/mol');return m/molar;},
  'chemistry-avogadro':q=>{const [n]=numbers(q,'enthält '+number+' mol');return n*6.02;},
  'chemistry-gas-molar-volume':q=>{const [n]=numbers(q,'haben '+number+' mol');return n*22.4;},
  'chemistry-molar-concentration':q=>{const [v,n]=numbers(q,'In '+number+' L fertiger Lösung befinden sich '+number+' mol');return n/v;},
  'chemistry-stoichiometric-product':q=>{const [n]=numbers(q,'von '+number+' mol H₂');return n*2;},
  'chemistry-limiting-reagent':q=>{const [h,o]=numbers(q,'stehen '+number+' mol H₂ und '+number+' mol O₂');return Math.min(h,2*o);},
  'chemistry-yield':q=>{const [theory,actual]=numbers(q,'sagt '+number+' g Produkt.*werden '+number+' g erhalten');return 100*actual/theory;},
  'chemistry-ph-concentration':q=>{
    const m=q.prompt.match(/konzentration (\d+) · 10⁻([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/);
    const exponent=Number([...m[2]].map(d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d)).join(''));
    return -Math.log10(Number(m[1])*10**(-exponent));
  },
  'chemistry-ph-poh':q=>{const [poh]=numbers(q,'pOH = '+number+'\\?');return 14-poh;},
  'chemistry-equilibrium':q=>{const [a,b,c]=numbers(q,'\\[A\\] = '+number+', \\[B\\] = '+number+' und \\[C\\] = '+number+' mol/L');return c/a/b;},
  'chemistry-bond-energy-balance':q=>{const [broken,formed]=numbers(q,'Bindungsbruch '+number+' kJ/mol.*Bindungen werden '+number+' kJ/mol');return broken-formed;},
  'chemistry-faraday':q=>{const [z,charge]=numbers(q,'z = '+number+'.*Ladung beträgt '+number+' C');return charge/96485/z;},
  'chemistry-hess':q=>{const [a,b]=numbers(q,'ΔH₁ = '+number+' kJ/mol.*ΔH₂ = '+number+' kJ/mol');return 3*a+2*b;},
  'chemistry-titration-model':q=>{const [va,vb,c]=numbers(q,'gehören '+number+' mL Säure zu '+number+' mL Base mit c = '+number+' mol/L');return c*vb/va;}
};

test('science expansion has 4000 stable, distinct, bounded school exercises across 42 learning aims',()=>{
  assert.equal(questions.length,4000);
  assert.equal(new Set(questions.map(q=>q.id)).size,4000);
  const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  assert.equal(new Set(questions.map(q=>normalize(q.prompt))).size,4000);
  assert.equal(questions.filter(q=>q.category==='Physik').length,2000);
  assert.equal(questions.filter(q=>q.category==='Chemie').length,2000);
  assert.deepEqual([1,2,3].map(d=>questions.filter(q=>q.difficulty===d).length),[1330,1330,1340]);
  assert.equal(new Set(questions.map(q=>q.templateKey)).size,42);
  assert.equal(JSON.stringify(generateQuestions()),JSON.stringify(questions),'rebuilds cannot reshuffle IDs or answers');
  for(const q of questions){
    assert.ok(q.prompt.length<=500,q.id);
    assert.ok(q.explanation.length>=40,q.id);
    assert.equal(q.answers.length,4,q.id);
    assert.equal(new Set(q.answers.map(answer)).size,4,q.id);
    assert.ok(q.source.url.startsWith('https://de.wikipedia.org/wiki/'),q.id);
    assert.ok(!q.source.url.includes('%25'),'topic URL must not be double encoded: '+q.id);
  }
});

test('all 4000 science answers agree with independent calculations from the displayed givens',()=>{
  assert.equal(Object.keys(expected).length,42);
  for(const q of questions){
    const key=q.templateKey.replace(/^science-/,'');
    assert.ok(expected[key],q.id);
    const solution=expected[key](q),correct=answer(q.answers[0]);
    assert.ok(Number.isFinite(solution),q.id);
    assert.ok(Math.abs(correct-solution)<=0.005001,q.id+': '+correct+' vs '+solution);
    for(const wrong of q.answers.slice(1))assert.ok(Math.abs(answer(wrong)-correct)>0.009,q.id);
  }
});
