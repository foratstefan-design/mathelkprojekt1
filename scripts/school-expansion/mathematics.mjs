/** Original, reproducible mathematics exercises. Every item has its own givens;
 * templateKey lets selection distinguish exercise models from question identity.
 * Sources document the method; the prompts and solutions are written here.
 */
const fmt=n=>Number(n.toFixed(2)).toLocaleString('de-DE',{maximumFractionDigits:2});
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b)[a,b]=[b,a%b];return a||1;};
const fraction=(n,d)=>{if(d<0){n=-n;d=-d;}const g=gcd(n,d);n/=g;d/=g;return d===1?String(n):`${n}/${d}`;};
const choose=(n,k)=>{let r=1;for(let j=1;j<=k;j++)r=r*(n-j+1)/j;return Math.round(r);};
const wiki=topic=>({title:'Wikipedia · '+topic.replaceAll('_',' '),url:'https://de.wikipedia.org/wiki/'+encodeURIComponent(topic)});
function numberAnswers(value,unit='',step=1,bounds=[-Infinity,Infinity]){
  const correct=Number(value.toFixed(2)),labels=[fmt(correct)+unit];
  for(let k=1;labels.length<4;k++)for(const sign of [1,-1]){
    const n=Number((correct+sign*k*step).toFixed(2)),label=fmt(n)+unit;
    if(n>=bounds[0]&&n<=bounds[1]&&!labels.includes(label))labels.push(label);
    if(labels.length===4)break;
  }
  return labels;
}
function fractionAnswers(n,d,probability=false){
  const labels=[fraction(n,d)];
  for(let k=1;labels.length<4;k++)for(const sign of [1,-1]){
    const m=n+sign*k,label=fraction(m,d);
    if((!probability||(m>=0&&m<=d))&&!labels.includes(label))labels.push(label);
    if(labels.length===4)break;
  }
  return labels;
}
const N=(prompt,value,explanation,unit='',step=1,bounds)=>({prompt,answers:numberAnswers(value,unit,step,bounds),explanation});
const F=(prompt,n,d,explanation,probability=false)=>({prompt,answers:fractionAnswers(n,d,probability),explanation});
const templates=[];
const add=(key,difficulty,source,make)=>templates.push({key,difficulty,source:wiki(source),make});

// Familiar foundations: 16 models, 84 independent input sets each.
add('ganze-zahlen-addieren',1,'Addition',i=>{const a=i-42,b=3+i%13;return N(`Addiere: (${a<0?"minus "+Math.abs(a):a}) + ${b}.`,a+b,`Beim Addieren von ${b} gehst du auf der Zahlengeraden ${b} Schritte nach rechts. Von ${a} aus erreichst du ${a+b}.`);});
add('ganze-zahlen-subtrahieren',1,'Subtraktion',i=>{const a=i-31,b=2+i%11;return N(`Subtrahiere: ${a<0?"minus "+Math.abs(a):a} − (${b}).`,a-b,`Subtrahieren bedeutet, auf der Zahlengeraden nach links zu gehen. ${a} minus ${b} ergibt ${a-b}.`);});
add('negative-zahlen-multiplizieren',1,'Multiplikation',i=>{const a=i+2,b=2+i%8;return N(`Welches Ergebnis hat (−${a}) · ${b}?`,-a*b,`Ein negativer und ein positiver Faktor ergeben ein negatives Produkt. Der Betrag ist ${a} · ${b} = ${a*b}.`);});
add('gleichnamige-brueche-addieren',1,'Bruchrechnung',i=>{const d=7+i%11,a=1+Math.floor(i/11),b=2+i%4;return F(`Berechne ${a}/${d} + ${b}/${d}.`,a+b,d,`Bei gleichem Nenner werden die Zähler addiert: (${a} + ${b})/${d} = ${fraction(a+b,d)}. Der Nenner bleibt zunächst unverändert.`);});
add('bruch-vollstaendig-kuerzen',1,'Kürzen',i=>{const a=1+i%9,d=11+Math.floor(i/9),k=2+i%5;return F(`Kürze den Bruch ${a*k}/${d*k} vollständig.`,a,d,`Zähler und Nenner haben mindestens den gemeinsamen Faktor ${k}. Nach vollständigem Kürzen erhältst du ${fraction(a,d)}.`);});
add('bruchteil-einer-menge',1,'Bruchrechnung',i=>{const d=3+i%7,a=1+i%2,m=(i+5)*d;return N(`In einer Kiste liegen ${m} Äpfel. Wie viele Äpfel sind ${a}/${d} davon?`,m/d*a,`Teile die Gesamtzahl zuerst durch den Nenner und multipliziere dann mit dem Zähler: ${m} : ${d} · ${a} = ${m/d*a}.`,' Äpfel');});
add('dezimalzahl-mal-zehner',1,'Dezimalzahl',i=>{const a=(i+11)/10,k=10**(1+i%3);return N(`Berechne ${fmt(a)} · ${k}.`,a*k,`Beim Multiplizieren mit ${k} verschiebt sich das Komma um ${String(k).length-1} Stellen nach rechts. Das Ergebnis ist ${fmt(a*k)}.`);});
add('prozentwert-bestimmen',1,'Prozentrechnung',i=>{const g=100+20*i,p=5*(1+i%10),v=g*p/100;return N(`Ein Rucksack kostet ${g} €. Wie viel Euro sind ${p} % dieses Preises?`,v,`${p} % entsprechen ${p}/100 des Grundwerts. Deshalb rechnest du ${g} · ${p}/100 = ${fmt(v)} €.`,' €');});
add('prozentanteil-erkennen',1,'Prozentrechnung',i=>{const total=100+100*Math.floor(i/20),p=5*(1+i%20),part=total*p/100;return N(`Von ${total} Eintrittskarten sind ${part} verkauft. Wie viel Prozent sind das?`,p,`Der Anteil ist verkaufte Karten geteilt durch alle Karten: ${part}/${total} · 100 = ${p} %.`, ' %',5,[0,100]);});
add('meter-in-zentimeter',1,'Meter',i=>{const cm=25*(i+1),m=cm/100;return N(`Ein Seil ist ${fmt(m)} m lang. Wie viele Zentimeter sind das?`,cm,`Ein Meter besteht aus 100 Zentimetern. Daher sind ${fmt(m)} · 100 = ${cm} cm genauso lang.`,' cm',25);});
add('rechteck-flaeche',1,'Rechteck',i=>{const a=15+i%12,b=4+Math.floor(i/12);return N(`Ein Rechteck ist ${a} cm lang und ${b} cm breit. Wie groß ist seine Fläche?`,a*b,`Die Rechteckfläche ist Länge mal Breite: A = ${a} · ${b} = ${a*b} cm². Die Flächeneinheit ist quadratisch.`,' cm²');});
add('rechteck-umfang',1,'Rechteck',i=>{const a=5+i%14,b=2+Math.floor(i/14);return N(`Ein rechteckiger Garten hat Seitenlängen von ${a} m und ${b} m. Wie lang ist der gesamte Zaun ohne Tor?`,2*(a+b),`Zum Umfang gehören beide langen und beide kurzen Seiten. U = 2 · (${a} + ${b}) = ${2*(a+b)} m.`,' m',2);});
add('dreieck-flaeche',1,'Dreieck',i=>{const g=4+2*(i%14),h=3+Math.floor(i/14);return N(`Ein Dreieck hat die Grundseite ${g} cm und die dazu senkrechte Höhe ${h} cm. Wie groß ist seine Fläche?`,g*h/2,`Die Dreiecksfläche ist die Hälfte von Grundseite mal zugehöriger Höhe: A = ${g} · ${h} : 2 = ${g*h/2} cm².`,' cm²');});
add('quader-volumen',1,'Quader',i=>{const a=2+i%7,b=3+Math.floor(i/7),c=4;return N(`Ein Quader misst ${a} cm × ${b} cm × ${c} cm. Welches Volumen hat er?`,a*b*c,`Das Volumen eines Quaders ist Länge mal Breite mal Höhe. Hier: V = ${a} · ${b} · ${c} = ${a*b*c} cm³.`,' cm³',4);});
add('mittelwert-vier-messwerte',1,'Arithmetisches_Mittel',i=>{const a=i+3,values=[a,a+2,a+4,a+6];return N(`Vier Messwerte lauten ${values.join(', ')}. Wie groß ist ihr arithmetischer Mittelwert?`,a+3,`Addiere die vier Werte und teile durch vier. Die Summe ist ${4*a+12}; ${4*a+12} : 4 = ${a+3}.`);});
add('median-fuenf-werte',1,'Median',i=>{const a=i+5,values=[a+7,a,a+3,a+1,a+9];return N(`Bestimme den Median dieser fünf Werte: ${values.join(', ')}.`,a+3,`Sortiert stehen die Werte ${a}, ${a+1}, ${a+3}, ${a+7}, ${a+9}. Bei fünf Werten ist der dritte Wert der Median: ${a+3}.`);});

// Connections and multi-step work: 16 models, 83 input sets each.
add('lineare-gleichung',2,'Lineare_Gleichung',i=>{const a=2+i%7,x=3+Math.floor(i/7),b=5+i%9,c=a*x+b;return N(`Löse nach x auf: ${a}x + ${b} = ${c}.`,x,`Subtrahiere zuerst ${b} auf beiden Seiten: ${a}x = ${c-b}. Teile danach durch ${a}: x = ${x}.`);});
add('klammergleichung',2,'Distributivgesetz',i=>{const a=2+i%6,x=2+Math.floor(i/6),b=1+i%5,c=a*(x+b);return N(`Für welche Zahl x gilt ${a}(x + ${b}) = ${c}?`,x,`Teile zunächst durch ${a}: x + ${b} = ${c/a}. Ziehe dann ${b} ab. Die gesuchte Lösung ist x = ${x}.`);});
add('variable-auf-beiden-seiten',2,'Äquivalenzumformung',i=>{const a=4+i%7,c=1+i%3,x=2+Math.floor(i/7),b=3+i%5,d=(a-c)*x+b;return N(`Löse die Gleichung ${a}x + ${b} = ${c}x + ${d}.`,x,`Bringe die x-Terme auf eine Seite: (${a} − ${c})x = ${d} − ${b}. Also ${a-c}x = ${d-b} und damit x = ${x}.`);});
add('rezept-proportional',2,'Direkte_Proportionalität',i=>{const persons=3+i%7,amount=persons*(40+5*Math.floor(i/7)),target=persons+2;return N(`Ein Rezept für ${persons} Personen braucht ${amount} g Reis. Wie viel Reis brauchst du bei gleicher Portionsgröße für ${target} Personen?`,amount/persons*target,`Eine Portion benötigt ${amount} : ${persons} = ${amount/persons} g. Für ${target} Personen sind das ${amount/persons} · ${target} = ${amount/persons*target} g.`,' g',10);});
add('arbeiter-antiproportional',2,'Antiproportionalität',i=>{const workers=2+i%7,newWorkers=workers*2,hours=4+Math.floor(i/7);return N(`${workers} gleich schnelle Arbeitskräfte brauchen ${hours} Stunden. Wie lange brauchen ${newWorkers} Arbeitskräfte für dieselbe Arbeit, wenn alle gleichzeitig arbeiten können?`,hours/2,`Bei fester Arbeit ist Arbeitskräftezahl mal Zeit konstant. Doppelt so viele Arbeitskräfte benötigen die halbe Zeit: ${hours} : 2 = ${fmt(hours/2)} Stunden.`,' h',0.5);});
add('preis-nach-erhoehung',2,'Prozentrechnung',i=>{const old=80+20*(i%14),p=5*(1+Math.floor(i/14)),value=old*(100+p)/100;return N(`Ein Fahrradhelm kostet ${old} €. Sein Preis steigt um ${p} %. Wie hoch ist der neue Preis?`,value,`Der neue Preis entspricht ${100+p} % des alten Preises. Rechne ${old} · ${fmt((100+p)/100)} = ${fmt(value)} €.`,' €');});
add('preis-nach-rabatt',2,'Rabatt',i=>{const old=100+20*(i%14),p=5*(1+Math.floor(i/14)),value=old*(100-p)/100;return N(`Eine Jacke kostet vor dem Rabatt ${old} €. Sie wird um ${p} % reduziert. Wie viel zahlst du?`,value,`Nach ${p} % Rabatt bleiben ${100-p} % des Preises übrig. ${old} · ${fmt((100-p)/100)} = ${fmt(value)} €.`,' €');});
add('einfache-jahreszinsen',2,'Zinsrechnung',i=>{const capital=500+100*(i%14),p=1+Math.floor(i/14),interest=capital*p/100;return N(`Auf ${capital} € Guthaben gibt es für genau ein Jahr ${p} % Zinsen. Wie hoch sind die Zinsen ohne Gebühren und Steuern?`,interest,`Für ein Jahr lautet die Rechnung Z = Kapital · Zinssatz/100. Also Z = ${capital} · ${p}/100 = ${fmt(interest)} €.`,' €');});
add('proportionale-funktion-auswerten',2,'Proportionale_Zuordnung',i=>{const m=2+i%9,x=3+Math.floor(i/9);return N(`Eine proportionale Zuordnung lautet y = ${m}x. Welcher y-Wert gehört zu x = ${x}?`,m*x,`Bei y = ${m}x wird jeder x-Wert mit ${m} multipliziert. Einsetzen ergibt y = ${m} · ${x} = ${m*x}.`);});
add('lineare-funktion-auswerten',2,'Lineare_Funktion',i=>{const m=2+i%7,x=3+Math.floor(i/7),b=1+i%5;return N(`Gegeben ist f(x) = ${m}x + ${b}. Wie groß ist f(${x})?`,m*x+b,`Setze ${x} für x ein und beachte Punkt vor Strich: f(${x}) = ${m} · ${x} + ${b} = ${m*x+b}.`);});
add('steigung-zwei-punkte',2,'Steigung',i=>{const x1=1+i%7,x2=x1+2,m=2+Math.floor(i/7),y1=3+i%5,y2=y1+2*m;return N(`Eine Gerade verläuft durch A(${x1}|${y1}) und B(${x2}|${y2}). Wie groß ist ihre Steigung?`,m,`Die Steigung ist die Änderung von y geteilt durch die Änderung von x: m = (${y2} − ${y1})/(${x2} − ${x1}) = ${m}.`);});
add('achsenabschnitt-aus-punkt',2,'Lineare_Funktion',i=>{const m=2+i%7,x=2+Math.floor(i/7),b=i%13-6,y=m*x+b;return N(`Eine Gerade hat die Form y = ${m}x + b und geht durch P(${x}|${y}). Welchen Wert hat b?`,b,`Setze die Koordinaten des Punktes ein: ${y} = ${m} · ${x} + b. Daher b = ${y} − ${m*x} = ${b}.`);});
add('pythagoras-hypotenuse',2,'Satz_des_Pythagoras',i=>{const k=i+2;return N(`Ein rechtwinkliges Dreieck hat Katheten von ${3*k} cm und ${4*k} cm. Wie lang ist die Hypotenuse?`,5*k,`Nach Pythagoras gilt c² = (${3*k})² + (${4*k})² = ${25*k*k}. Die positive Quadratwurzel ist ${5*k} cm.`,' cm');});
add('kreisumfang-mit-pi',2,'Kreis',i=>{const r=(i+2)/2,u=2*3.14*r;return N(`Ein Kreis hat den Radius ${fmt(r)} cm. Berechne seinen Umfang mit π = 3,14.`,u,`Der Kreisumfang ist U = 2 · π · r. Mit dem vorgegebenen Wert erhältst du 2 · 3,14 · ${fmt(r)} = ${fmt(u)} cm.`,' cm',0.5);});
add('zweimal-ohne-zuruecklegen',2,'Hypergeometrische_Verteilung',i=>{const red=3+i%9,blue=4+Math.floor(i/9),total=red+blue;return F(`Ein Beutel enthält ${red} rote und ${blue} blaue Kugeln. Du ziehst zweimal ohne Zurücklegen. Wie groß ist die Wahrscheinlichkeit für zweimal Rot?`,red*(red-1),total*(total-1),`Zuerst ist die Wahrscheinlichkeit ${red}/${total}. Danach bleiben ${red-1} rote von ${total-1} Kugeln. Das Produkt ist ${fraction(red*(red-1),total*(total-1))}.`,true);});
add('zweimal-mit-zuruecklegen',2,'Bernoulli-Prozess',i=>{const red=2+i%9,blue=3+Math.floor(i/9),total=red+blue;return F(`Ein Beutel enthält ${red} rote und ${blue} blaue Kugeln. Nach jedem Zug legst du die Kugel zurück. Wie groß ist die Wahrscheinlichkeit für zweimal Rot bei zwei Zügen?`,red*red,total*total,`Durch Zurücklegen bleibt die Wahrscheinlichkeit bei beiden Zügen ${red}/${total}. Multiplizieren ergibt (${red}/${total})² = ${fraction(red*red,total*total)}.`,true);});

// Upper-secondary applications: 16 models, 83 independent input sets each.
add('quadratische-funktion-minimum',3,'Scheitelpunktform',i=>{const a=1+i%4,h=2+Math.floor(i/4),k=i%9-4,b=-2*a*h,c=a*h*h+k;return N(`Für alle reellen x gilt f(x) = ${a}x² − ${-b}x + ${c}. Welchen kleinsten Funktionswert nimmt f an?`,k,`Quadratische Ergänzung ergibt f(x) = ${a}(x − ${h})² + (${k}). Der quadratische Term ist nie negativ und wird bei x = ${h} null. Das Minimum ist ${k}.`);});
add('quadratische-gleichung-groessere-loesung',3,'Quadratische_Gleichung',i=>{const r=1+i%9,s=10+Math.floor(i/9);return N(`Die Gleichung x² − ${r+s}x + ${r*s} = 0 hat zwei reelle Lösungen. Welche ist größer?`,s,`Die linke Seite lässt sich in (x − ${r})(x − ${s}) zerlegen. Nach dem Nullprodukt sind die Lösungen ${r} und ${s}; die größere ist ${s}.`);});
add('exponentielles-verdoppeln',3,'Exponentielles_Wachstum',i=>{const start=20+5*(i%14),steps=2+Math.floor(i/14),result=start*2**steps;return N(`Eine idealisierte Zellkultur startet mit ${start} Zellen und verdoppelt sich pro Stunde. Wie viele Zellen erwartet das Modell nach ${steps} Stunden?`,result,`Nach jeder Stunde wird mit zwei multipliziert. Nach ${steps} Stunden gilt N = ${start} · 2^${steps} = ${result}. Das ist eine Modellrechnung ohne weitere Begrenzungen.`,' Zellen',10);});
add('zinseszins-mehrere-jahre',3,'Zinseszins',i=>{const capital=1000+100*(i%10),p=1+Math.floor(i/10),years=2+i%3,value=capital*((100+p)/100)**years;return N(`${capital} € werden ${years} Jahre zu ${p} % jährlich angelegt; Zinsen werden mitverzinst. Wie groß ist das Endkapital ohne Gebühren, auf Cent gerundet?`,value,`Mit Zinseszins lautet die Formel K = ${capital} · (${fmt(1+p/100)})^${years}. Erst das Endergebnis wird gerundet: ${fmt(value)} €.`,' €',10);});
add('ableitung-an-einer-stelle',3,'Potenzregel',i=>{const a=1+i%5,b=1+Math.floor(i/5),x=1+i%4,value=3*a*x*x+2*b*x;return N(`Für f(x) = ${a}x³ + ${b}x² gilt f′(x) = ${3*a}x² + ${2*b}x. Wie groß ist f′(${x})?`,value,`Setze die Stelle ${x} in die Ableitungsfunktion ein: ${3*a} · ${x}² + ${2*b} · ${x} = ${value}. Die Ableitung beschreibt dort die momentane Steigung.`);});
add('tangente-prognose',3,'Tangente',i=>{const a=1+i%7,x=1+Math.floor(i/7),f=a*x*x,m=2*a*x,target=x+1,value=f+m;return N(`Für f(x) = ${a}x² hat die Tangente bei x = ${x} die Steigung ${m} und geht durch (${x}|${f}). Welchen y-Wert hat diese Tangente bei x = ${target}?`,value,`Auf der Tangente erhöht sich y bei einem Schritt nach rechts um die Steigung ${m}. Daher ist y = ${f} + ${m} · (${target} − ${x}) = ${value}.`);});
add('integral-lineare-funktion',3,'Bestimmtes_Integral',i=>{const a=1+i%7,b=2+Math.floor(i/7),n=2+2*(i%6),value=a*n*n/2+b*n;return N(`Berechne das bestimmte Integral von f(x) = ${a}x + ${b} von 0 bis ${n}. Eine Stammfunktion ist F(x) = ${fmt(a/2)}x² + ${b}x.`,value,`Nach dem Hauptsatz ist das Integral F(${n}) − F(0). Also ${fmt(a/2)} · ${n}² + ${b} · ${n} − 0 = ${value}.`);});
add('gewinnmaximum-menge',3,'Extremwertproblem',i=>{const a=1+i%6,h=20+Math.floor(i/6),k=1000+20*i;return N(`Der Gewinn eines Modells lautet G(x) = −${a}(x − ${h})² + ${k}. Welche Produktionsmenge x maximiert den Gewinn?`,h,`Das Quadrat (x − ${h})² ist mindestens null. Wegen des negativen Vorzeichens wird G genau dann maximal, wenn das Quadrat null ist, also bei x = ${h}.`);});
add('bedingte-wahrscheinlichkeit-tabelle',3,'Bedingte_Wahrscheinlichkeit',i=>{const sport=20+i%10,both=1+Math.floor(i/10),total=80+i;return F(`Von ${total} Jugendlichen treiben ${sport} Vereinssport. Von diesen ${sport} fahren ${both} mit dem Bus zur Schule. Wie groß ist P(Bus | Vereinssport)?`,both,sport,`Die Bedingung beschränkt die Bezugsgruppe auf die ${sport} Jugendlichen im Vereinssport. Davon fahren ${both} Bus; die gesuchte Wahrscheinlichkeit ist ${fraction(both,sport)}.`,true);});
add('totale-wahrscheinlichkeit',3,'Satz_der_totalen_Wahrscheinlichkeit',i=>{const a=1+i%9,b=1+Math.floor(i/9),n=a+3*b;return F(`Ein Zufallsversuch wählt Gruppe A mit 1/4 und Gruppe B mit 3/4 Wahrscheinlichkeit. Die Erfolgsquoten sind ${10*a} % in A und ${10*b} % in B. Wie groß ist die gesamte Erfolgswahrscheinlichkeit?`,n,40,`Gewichte die beiden Erfolgsquoten: (1/4) · ${a}/10 + (3/4) · ${b}/10 = (${a} + ${3*b})/40 = ${fraction(n,40)}.`,true);});
add('erwarteter-nettogewinn',3,'Erwartungswert',i=>{const a=1+i%10,fee=1+Math.floor(i/10),payout=4*a;return N(`Ein Spiel zahlt mit Wahrscheinlichkeit 1/4 genau ${payout} € aus, sonst 0 €. Der Einsatz beträgt ${fee} €. Wie groß ist der erwartete Nettogewinn pro Spiel?`,a-fee,`Die erwartete Auszahlung beträgt (1/4) · ${payout} + (3/4) · 0 = ${a} €. Nach Abzug des Einsatzes bleiben im Mittel ${a} − ${fee} = ${a-fee} €.`,' €');});
add('varianz-zwei-werte',3,'Varianz',i=>{const v=2*(i+1),mean=v/2,result=(v*v)/4;return N(`Eine Zufallsgröße X ist mit gleicher Wahrscheinlichkeit 0 oder ${v}. Berechne Var(X) mit Var(X) = E(X²) − E(X)².`,result,`Es gilt E(X) = ${mean} und E(X²) = ${v*v/2}. Daher ist Var(X) = ${v*v/2} − ${mean}² = ${result}.`);});
add('binomialwahrscheinlichkeit',3,'Binomialverteilung',i=>{const p=1+i%9,k=1+Math.floor(i/9)%3,n=3+Math.floor(i/27),numerator=choose(n,k)*p**k*(10-p)**(n-k),value=Math.round(numerator*10000/(10**n))/100;return N(`Bei ${n} unabhängigen Versuchen beträgt die Erfolgswahrscheinlichkeit ${p*10} %. Wie groß ist die Wahrscheinlichkeit für genau ${k} Erfolge, in Prozent auf zwei Nachkommastellen? Nutze P = C(${n},${k}) · p^${k} · (1−p)^${n-k}; C(${n},${k}) = ${choose(n,k)}.`,value,`Setze p = ${fmt(p/10)} in die Binomialformel ein: ${choose(n,k)} · (${fmt(p/10)})^${k} · (${fmt(1-p/10)})^${n-k}. Das ergibt gerundet ${fmt(value)} %.`,' %',1,[0,100]);});
add('skalarprodukt-drei-dimensional',3,'Skalarprodukt',i=>{const a=i+1,b=2+i%4,value=2*a-3*b-5;return N(`Berechne das Skalarprodukt der Vektoren (${a}; ${b}; −1) und (2; −3; 5).`,value,`Multipliziere jeweils die passenden Koordinaten und addiere: ${a} · 2 + ${b} · (−3) + (−1) · 5 = ${value}.`);});
add('abstand-im-raum',3,'Euklidischer_Abstand',i=>{const k=i+1;return N(`Wie groß ist der Abstand zwischen A(0|0|0) und B(${3*k}|${4*k}|${12*k}) in einem kartesischen Koordinatensystem?`,13*k,`Nach der Abstandsformel ist d = √[(${3*k})² + (${4*k})² + (${12*k})²] = √${169*k*k} = ${13*k}.`);});
add('arithmetische-summe',3,'Arithmetische_Reihe',i=>{const a=2+i%9,d=1+Math.floor(i/9),n=10+i%7,last=a+(n-1)*d,value=n*(a+last)/2;return N(`Eine arithmetische Folge beginnt mit ${a} und wächst je Schritt um ${d}. Wie groß ist die Summe der ersten ${n} Glieder? Nutze S = n · (erstes + letztes Glied)/2.`,value,`Das ${n}. Glied ist ${a} + (${n} − 1) · ${d} = ${last}. Daher S = ${n} · (${a} + ${last})/2 = ${fmt(value)}.`);});

export function generateQuestions(){
  const result=[];
  for(const [index,template] of templates.entries()){
    const count=index<16?84:83;
    for(let i=0;i<count;i++){
      const item=template.make(i);
      result.push({id:`sx-math-${template.key}-${String(i+1).padStart(3,'0')}`,category:'Mathematik',basis:'school',difficulty:template.difficulty,...item,source:template.source,templateKey:'sx-math-'+template.key,reviewedAt:'2026-12-12'});
    }
  }
  return result;
}
