/** Original, reproducible school applications. Figures labelled as fictional
 * are exercise inputs, not claims about real places, elections or archives. */
const wiki = title => ({title:'Wikipedia · '+title.replaceAll('_',' '),url:'https://de.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_'))});
const sources={history:wiki('Quellenkritik'),chronology:wiki('Chronologie'),century:wiki('Jahrhundert'),calendar:wiki('Zeitrechnung'),percent:wiki('Prozentrechnung'),interpolation:wiki('Lineare Interpolation'),scale:wiki('Maßstab (Verhältnis)'),contour:wiki('Höhenlinie'),lapse:wiki('Temperaturgradient'),zone:wiki('Zeitzone'),solar:wiki('Sonnenzeit'),density:wiki('Bevölkerungsdichte'),growth:wiki('Bevölkerungswachstum'),rain:wiki('Niederschlag'),amplitude:wiki('Temperaturamplitude'),slope:wiki('Steigung'),water:wiki('Wasserbilanz'),area:wiki('Hektar'),mix:wiki('Strommix'),direction:wiki('Himmelsrichtung'),budget:wiki('Saldo'),profit:wiki('Gewinn (Wirtschaft)'),discount:wiki('Rabatt'),majority:wiki('Mehrheit'),turnout:wiki('Wahlbeteiligung'),tax:wiki('Umsatzsteuer'),coalition:wiki('Koalition (Politik)'),trade:wiki('Handelsbilanz'),seats:wiki('Verhältniswahl'),opportunity:wiki('Opportunitätskosten'),market:wiki('Angebot und Nachfrage'),wage:wiki('Reallohn'),index:wiki('Preisindex')};
const fmt=(n,d=0)=>Number(n).toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false});
const signed=(n,d=0)=>fmt(n,d);
const numeric=(value,unit='',step=1,digits=0)=>[value,value+step,value-step,value+step*2].map(n=>fmt(n,digits)+(unit?' '+unit:''));
const money=value=>numeric(value,'€',7.25,2);
const range=(a,b)=>`${a} bis ${b}`;
const clock=(hour,day=0)=>`${String((hour%24+24)%24).padStart(2,'0')}:00 Uhr${day<0?' am Vortag':day>0?' am Folgetag':' am selben Tag'}`;
const cardinal=(x,y)=>y>0?(x>0?'Nordosten':'Nordwesten'):(x>0?'Südosten':'Südwesten');

export function generateQuestions(){
  const questions=[];
  function group(key,category,difficulty,source,make){
    for(let i=0;i<100;i++){
      const item=make(i);
      questions.push({id:`sx-soc-${key}-${String(i+1).padStart(3,'0')}`,category,basis:'school',difficulty,templateKey:'society-'+key,reviewedAt:'2026-12-12',...item,source});
    }
  }
  const H=(key,d,s,fn)=>group(key,'Geschichte',d,s,fn);
  const G=(key,d,s,fn)=>group(key,'Erdkunde',d,s,fn);
  const P=(key,d,s,fn)=>group(key,'Politik & Wirtschaft',d,s,fn);

  // Historical method: chronology, source proximity and careful data reading.
  H('archiv-zeitabstand',1,sources.chronology,i=>{
    const a=1420+i*3,b=a+17+(i%19)*2;
    return {prompt:`Ein fiktives Archiv besitzt einen Brief von ${a} und einen zweiten von ${b}. Wie viele Jahre liegen zwischen den Jahreszahlen?`,answers:numeric(b-a,'Jahre',2),explanation:`Für den Abstand wird die frühere Jahreszahl von der späteren abgezogen: ${b} − ${a} = ${b-a} Jahre. Es geht hier um Jahreszahlen, nicht um genaue Geburtstage oder Tagesdaten.`};
  });
  H('jahrhundert',1,sources.century,i=>{
    const year=360+i*17,c=Math.ceil(year/100);
    return {prompt:`Zu welchem Jahrhundert n. Chr. gehört das Jahr ${year}?`,answers:[c,c+1,c-1,c+2].map(n=>n+'. Jahrhundert n. Chr.'),explanation:`Das ${c}. Jahrhundert reicht von ${(c-1)*100+1} bis ${c*100} n. Chr. Das Jahr ${year} liegt in diesem Intervall; Jahrhundertnummern werden also nicht einfach aus den ersten Ziffern abgelesen.`};
  });
  H('zeitgenoessisch',1,sources.history,i=>{
    const year=1650+i*2;
    return {prompt:`Du untersuchst ein fiktives Stadtfest von ${year}. Welche Angabe bezeichnet einen zeitgenössischen Bericht über genau dieses Fest?`,answers:[`Ein Tagebucheintrag eines Besuchers von ${year}`,`Ein Schulbuchkapitel von ${year+140}`,`Eine geplante Festankündigung von ${year-1}`,`Ein Roman über das Fest von ${year+70}`],explanation:`Der Tagebucheintrag eines Besuchers stammt aus dem Ereignisjahr ${year} und berichtet aus der Teilnahme. Das macht ihn zeitgenössisch, aber nicht automatisch unvoreingenommen oder in allen Einzelheiten richtig.`};
  });
  H('vchr-reihenfolge',1,sources.calendar,i=>{
    const years=[101+i*5,115+i*5,132+i*5,149+i*5],ordered=[years[3],years[1],years[0],years[2]];
    return {prompt:`Vier fiktive Funde werden auf ${ordered.map(y=>y+' v. Chr.').join(', ')} datiert. Welche Datierung liegt zeitlich am frühesten?`,answers:[years[3]+' v. Chr.',years[0]+' v. Chr.',years[1]+' v. Chr.',years[2]+' v. Chr.'],explanation:`Vor Christi Geburt liegt die größere Jahreszahl weiter in der Vergangenheit. Deshalb ist ${years[3]} v. Chr. früher als die drei kleineren Zahlen; die Reihenfolge läuft auf 1 v. Chr. zu.`};
  });
  H('chronologie-ordnen',2,sources.chronology,i=>{
    const base=1710+i*2,labels=['Brückenbau','Markteröffnung','Schulgründung','Bahnhofsbau'],offsets=[9,2,17,5],rotation=i%4;
    const events=labels.map((label,j)=>({label,year:base+offsets[(j+rotation)%4]})),sorted=[...events].sort((a,b)=>a.year-b.year),target=sorted[2];
    return {prompt:`Fiktive Ortschronik: ${events.map(e=>e.label+' '+e.year).join('; ')}. Welches Ereignis steht zeitlich an dritter Stelle?`,answers:[target.label,...events.filter(e=>e!==target).map(e=>e.label)],explanation:`Aufsteigend geordnet lautet die Chronik: ${sorted.map(e=>e.label+' ('+e.year+')').join(', ')}. Damit steht ${target.label} an dritter Stelle.`};
  });
  H('relative-datierung',2,sources.chronology,i=>{
    const election=1800+i,years=8+(i%23),opening=election-years;
    return {prompt:`In einer fiktiven Chronik steht: „Die Schule öffnete ${years} Jahre vor der Gemeindewahl von ${election}.“ In welchem Jahr öffnete sie?`,answers:numeric(opening,'',3),explanation:`„Vor“ bedeutet hier, dass die gesuchte Jahreszahl kleiner ist. Von ${election} werden ${years} Jahre abgezogen: ${election} − ${years} = ${opening}. Die Chronikdaten sind Übungsangaben.`};
  });
  H('quellen-intervalle',2,sources.history,i=>{
    const a=90+i*4,b=a+30+(i%7),c=a+12+(i%5),d=b+14;
    return {prompt:`Zwei Quellen schätzen die Besucherzahl eines fiktiven Festes: Quelle A ${range(a,b)}, Quelle B ${range(c,d)}. Welcher Bereich ist mit beiden Angaben vereinbar?`,answers:[range(c,b)+' Personen',range(a,d)+' Personen',range(a,c-1)+' Personen',range(b+1,d)+' Personen'],explanation:`Vereinbar mit beiden Quellen ist nur die Schnittmenge der Bereiche. Die höhere Untergrenze ist ${c}, die niedrigere Obergrenze ${b}; daraus folgen ${range(c,b)} Personen, ohne damit eine genaue Zahl zu behaupten.`};
  });
  H('berufsstruktur',2,sources.percent,i=>{
    const all=1000+i*100,pct=12+i%49,workers=all*pct/100;
    return {prompt:`Eine fiktive historische Berufszählung erfasst ${all} Beschäftigte, davon ${workers} in Fabriken. Wie groß ist deren Anteil?`,answers:numeric(pct,'%',4),explanation:`Der Anteil wird auf alle erfassten Beschäftigten bezogen: ${workers} ÷ ${all} × 100 = ${pct} %. Die Zahlen beschreiben nur dieses Übungsbeispiel und keinen tatsächlichen historischen Ort.`};
  });
  H('jahr-null',3,sources.calendar,i=>{
    const before=120+i*3,after=65+i*2,elapsed=before+after-1;
    return {prompt:`Wie viele Jahre liegen zwischen dem Anfang von ${before} v. Chr. und dem Anfang von ${after} n. Chr.? Nutze die historische Zählung ohne Jahr 0.`,answers:[elapsed+' Jahre',(elapsed+1)+' Jahre',(elapsed-1)+' Jahre',Math.abs(before-after)+' Jahre'],explanation:`Zwischen 1 v. Chr. und 1 n. Chr. liegt genau ein Jahr, kein zusätzliches Jahr 0. Deshalb werden die Zahlen addiert und einmal 1 abgezogen: ${before} + ${after} − 1 = ${elapsed} Jahre.`};
  });
  H('quellen-stichprobe',3,sources.history,i=>{
    const all=1000+i*100,usable=all*(20+i%51)/100,pct=20+i%51;
    return {prompt:`Von ${all} Briefen eines fiktiven Bestands sind ${usable} lesbar. Welche Aussage ist durch diese Angaben gedeckt?`,answers:[`${pct} % der Briefe sind lesbar.`,`${pct} % aller damaligen Einwohner konnten schreiben.`,`Alle ${all} Briefe wurden im selben Jahr geschrieben.`,`Die unlesbaren Briefe vertreten sicher dieselben Meinungen.`],explanation:`${usable} ÷ ${all} × 100 ergibt ${pct} % lesbare Briefe. Über Alphabetisierung, Entstehungsjahr oder Meinungsverteilung sagen diese beiden Bestandszahlen nichts aus; solche Schlüsse würden zusätzliche Belege benötigen.`};
  });
  H('untererfassung',3,sources.history,i=>{
    const estimate=1000+i*100,missing=estimate*(5+i%36)/100,reported=estimate-missing,pct=5+i%36;
    return {prompt:`Eine fiktive Meldung nennt ${reported} Anwesende; eine spätere Untersuchung schätzt ${estimate}. Um wie viel Prozent liegt die Meldung unter dieser späteren Schätzung?`,answers:numeric(pct,'%',2),explanation:`Die Frage nennt ausdrücklich die spätere Schätzung als Bezugsgröße. Es fehlen ${missing} von ${estimate}: ${missing} ÷ ${estimate} × 100 = ${pct} %. Das beweist allein noch keine absichtliche Täuschung.`};
  });
  H('historische-interpolation',3,sources.interpolation,i=>{
    const startYear=1820+i,start=1000+i*60,growth=200+i*10,end=start+growth,year=startYear+4,result=start+growth*4/10;
    return {prompt:`Fiktives Modell: Ein Ort wächst von ${start} Einwohnern (${startYear}) auf ${end} (${startYear+10}). Bei gleichmäßigem jährlichem Zuwachs: Wie viele Einwohner wären es ${year}?`,answers:numeric(result,'Einwohner',10),explanation:`Das Modell verteilt ${growth} zusätzliche Einwohner gleichmäßig auf zehn Jahre. Nach vier Jahren sind 4/10 davon hinzugekommen: ${start} + ${growth} × 0,4 = ${result}. Reales historisches Wachstum muss nicht linear sein.`};
  });

  // Geography applications always disclose simplified models and sample data.
  G('kartenmassstab',1,sources.scale,i=>{
    const denominator=10000+(i%10)*5000,cm=2+i,km=cm*denominator/100000;
    return {prompt:`Eine Karte hat den Maßstab 1 : ${denominator}. Zwei Punkte liegen auf ihr ${cm} cm auseinander. Welche gerade Entfernung entspricht das in der Wirklichkeit?`,answers:[km,km*10,km/10,km*2].map(n=>fmt(n,2)+' km'),explanation:`Ein Zentimeter auf der Karte entspricht ${denominator} cm in der Wirklichkeit. Daher sind es ${cm} × ${denominator} ÷ 100000 = ${fmt(km,2)} km; Straßenumwege werden bei dieser geraden Kartenstrecke nicht berücksichtigt.`};
  });
  G('hoehenunterschied',1,sources.contour,i=>{
    const lower=100+i*5,upper=lower+30+(i%20)*10;
    return {prompt:`Auf einer fiktiven Wanderkarte liegt Punkt A auf ${lower} m und Punkt B auf ${upper} m Höhe. Welcher Höhenunterschied liegt zwischen ihnen?`,answers:numeric(upper-lower,'m',10),explanation:`Für den Höhenunterschied zählt nur die Differenz der beiden Höhenangaben: ${upper} − ${lower} = ${upper-lower} m. Die Länge oder Steilheit des Weges kann daraus allein noch nicht bestimmt werden.`};
  });
  G('bevoelkerungsdichte',1,sources.density,i=>{
    const area=20+i,population=area*(30+i*2),density=population/area;
    return {prompt:`Eine fiktive Gemeinde hat ${population} Einwohner auf ${area} km². Wie hoch ist ihre mittlere Bevölkerungsdichte?`,answers:numeric(density,'Einwohner/km²',10),explanation:`Die mittlere Bevölkerungsdichte ist Einwohnerzahl geteilt durch Fläche: ${population} ÷ ${area} = ${density} Einwohner/km². Sie beschreibt einen Durchschnitt, keine gleichmäßige Verteilung innerhalb der Gemeinde.`};
  });
  G('temperaturamplitude',1,sources.amplitude,i=>{
    const low=-12+i%15,high=15+i*.2,amplitude=high-low;
    return {prompt:`In einem fiktiven Klimadiagramm beträgt das kälteste Monatsmittel ${fmt(low,1)} °C, das wärmste ${fmt(high,1)} °C. Wie groß ist die jährliche Temperaturamplitude?`,answers:numeric(amplitude,'°C',2,1),explanation:`Die Temperaturamplitude ist der Abstand zwischen dem höchsten und dem niedrigsten Monatsmittel: ${fmt(high,1)} − (${fmt(low,1)}) = ${fmt(amplitude,1)} °C. Sie ist nicht die mittlere Jahrestemperatur.`};
  });
  G('himmelsrichtung',1,sources.direction,i=>{
    const x=(i%2?1:-1)*(2+i),y=(i%4<2?1:-1)*(3+i*2),direction=cardinal(x,y),all=['Nordosten','Nordwesten','Südosten','Südwesten'];
    return {prompt:`Punkt B liegt relativ zu A ${Math.abs(x)} km ${x>0?'östlich':'westlich'} und ${Math.abs(y)} km ${y>0?'nördlich':'südlich'}. In welcher groben Himmelsrichtung liegt B von A aus?`,answers:[direction,...all.filter(d=>d!==direction)],explanation:`Für die grobe Richtung werden Ost oder West mit Nord oder Süd verbunden. ${x>0?'Östlich':'Westlich'} und ${y>0?'nördlich':'südlich'} ergibt ${direction}; aus den Entfernungen folgt keine exakt diagonale Peilung.`};
  });
  G('zeitzonen',2,sources.zone,i=>{
    const from=-8+i%17,to=-7+(i*7)%19,hour=1+Math.floor(i/17),raw=hour+to-from,day=raw<0?-1:raw>=24?1:0,correct=clock(raw,day),wrong=[clock(raw+1,raw+1<0?-1:raw+1>=24?1:0),clock(raw-1,raw-1<0?-1:raw-1>=24?1:0),clock(raw,day===0?1:0)];
    return {prompt:`Vereinfachte Zeitzonen ohne Sommerzeit: In Zone UTC${from>=0?'+':''}${from} ist es ${String(hour).padStart(2,'0')}:00 Uhr. Wie spät ist es gleichzeitig in UTC${to>=0?'+':''}${to}?`,answers:[correct,...wrong],explanation:`Der Zeitunterschied ist (${to}) − (${from}) = ${to-from} Stunden. Zur Ausgangszeit ${hour}:00 werden diese addiert: ${correct}. Es gelten die angegebenen festen UTC-Abstände, keine realen Sommerzeitregeln.`};
  });
  G('bevoelkerungswachstum',2,sources.growth,i=>{
    const start=2000+i*100,pct=2+i%19,end=start*(100+pct)/100;
    return {prompt:`Eine fiktive Stadt wächst von ${start} auf ${end} Einwohner. Wie hoch ist der prozentuale Zuwachs, bezogen auf die Anfangsbevölkerung?`,answers:numeric(pct,'%',2),explanation:`Der Zuwachs beträgt ${end-start} Einwohner. Bezogen auf den Anfangswert ergibt sich (${end} − ${start}) ÷ ${start} × 100 = ${pct} %. Der Endwert wäre eine andere und hier nicht gefragte Bezugsgröße.`};
  });
  G('niederschlagssumme',2,sources.rain,i=>{
    const values=[90+i*2,110+i,140+i*3,100+i*4],total=values.reduce((a,b)=>a+b,0);
    return {prompt:`Eine fiktive Wetterstation misst in vier aufeinanderfolgenden Jahreszeiten ${values.join(', ')} mm Niederschlag. Welche Jahressumme ergibt sich?`,answers:numeric(total,'mm',25),explanation:`Die vier saisonalen Niederschlagssummen werden addiert: ${values.join(' + ')} = ${total} mm. Ein Mittelwert der vier Zahlen wäre nicht die Jahressumme.`};
  });
  G('gefaelle',2,sources.slope,i=>{
    const horizontal=1000+i*100,pct=1+i%12,height=horizontal*pct/100;
    return {prompt:`Eine fiktive Straße überwindet ${height} m Höhe auf ${horizontal} m horizontaler Strecke. Wie groß ist die mittlere Steigung in Prozent?`,answers:numeric(pct,'%',2),explanation:`Die Prozentsteigung vergleicht Höhenunterschied und horizontale Strecke: ${height} ÷ ${horizontal} × 100 = ${pct} %. Die horizontale Strecke ist dabei ausdrücklich gegeben und nicht mit der schrägen Fahrstrecke gleichzusetzen.`};
  });
  G('landwirtschaft-ertrag',2,sources.area,i=>{
    const area=12+i,yieldPer=3+i%9,total=area*yieldPer;
    return {prompt:`Ein fiktiver Betrieb erntet ${total} Tonnen auf ${area} Hektar. Welcher durchschnittliche Ertrag je Hektar ergibt sich?`,answers:numeric(yieldPer,'t/ha',1),explanation:`Der Flächenertrag ist die gesamte Erntemenge geteilt durch die genutzte Fläche: ${total} t ÷ ${area} ha = ${yieldPer} t/ha. Damit wird kein realer Ertrag einer bestimmten Kultur behauptet.`};
  });
  G('temperatur-hoehe',3,sources.lapse,i=>{
    const start=18+i*.1,metres=200+i*10,fall=.6*(metres/100),end=start-fall;
    return {prompt:`Vereinfachtes Luftmodell: Pro 100 m Aufstieg sinkt die Temperatur um 0,6 °C. Unten sind es ${fmt(start,1)} °C. Welche Temperatur folgt nach ${metres} m Aufstieg, auf 0,1 °C gerundet?`,answers:numeric(end,'°C',1,1),explanation:`Im angegebenen Modell beträgt die Abnahme ${metres} ÷ 100 × 0,6 = ${fmt(fall,2)} °C. Von ${fmt(start,1)} °C abgezogen und auf eine Nachkommastelle gerundet ergibt das ${fmt(end,1)} °C. Reale Luftschichtungen können anders verlaufen.`};
  });
  G('sonnenzeit',3,sources.solar,i=>{
    const degrees=15+i,minutes=degrees*4;
    return {prompt:`Zur vereinfachten Sonnenzeit: Die Erde dreht sich in 24 Stunden um 360°. Um wie viele Minuten unterscheidet sich die Ortszeit zweier Orte mit ${degrees}° Längenunterschied?`,answers:numeric(minutes,'Minuten',8),explanation:`360° entsprechen 24 Stunden oder 1440 Minuten. Ein Grad entspricht deshalb vier Minuten; ${degrees} × 4 = ${minutes} Minuten. Gemeint ist die Sonnenzeitdifferenz, nicht eine politische Zeitzonengrenze.`};
  });
  G('wasserbilanz',3,sources.water,i=>{
    const rain=600+i*5,inflow=80+i*2,evaporation=300+i,outflow=200+i*3,storage=rain+inflow-evaporation-outflow;
    return {prompt:`Fiktives Einzugsgebiet, alles in mm pro Jahr: Niederschlag ${rain}, Zufluss ${inflow}, Verdunstung ${evaporation}, Abfluss ${outflow}. Welche Speicheränderung folgt aus Eingängen minus Ausgängen?`,answers:numeric(storage,'mm',20),explanation:`Die Bilanz addiert Niederschlag und Zufluss und zieht Verdunstung und Abfluss ab: ${rain} + ${inflow} − ${evaporation} − ${outflow} = ${storage} mm. Ein positiver Wert bedeutet eine Speicherzunahme im Modell.`};
  });
  G('strommix',3,sources.mix,i=>{
    const total=1000+i*100,pct=15+i%61,renewable=total*pct/100;
    return {prompt:`Ein fiktives Stromsystem erzeugt ${total} GWh; ${renewable} GWh davon stammen aus erneuerbaren Quellen. Welcher Erzeugungsanteil ist das?`,answers:numeric(pct,'%',3),explanation:`Der Anteil erneuerbarer Erzeugung beträgt ${renewable} ÷ ${total} × 100 = ${pct} %. Er bezieht sich nur auf die angegebene Stromerzeugung, nicht automatisch auf den gesamten Energieverbrauch.`};
  });

  // Civics uses explicitly stated voting models, never a hidden country rule.
  P('haushaltssaldo',1,sources.budget,i=>{
    const income=800+i*15,spending=600+(i*37)%600,balance=income-spending;
    return {prompt:`Ein fiktiver Verein hat Einnahmen von ${income} € und Ausgaben von ${spending} €. Wie hoch ist der Saldo Einnahmen minus Ausgaben?`,answers:numeric(balance,'€',25),explanation:`Der Saldo wird als Einnahmen minus Ausgaben berechnet: ${income} − ${spending} = ${balance} €. Positive Werte bedeuten einen Überschuss, negative Werte ein Defizit für diesen Zeitraum.`};
  });
  P('gewinn',1,sources.profit,i=>{
    const units=20+i*2,price=15+i%7,unitCost=8+i%5,fixed=100+10*(i%8),profit=units*(price-unitCost)-fixed;
    return {prompt:`Fiktiver Verkauf: ${units} Stück zu je ${price} €. Je Stück fallen ${unitCost} € variable Kosten und zusätzlich insgesamt ${fixed} € feste Kosten an. Welcher Gewinn bleibt?`,answers:numeric(profit,'€',20),explanation:`Gewinn ist Erlös minus sämtliche genannten Kosten: ${units} × ${price} − ${units} × ${unitCost} − ${fixed} = ${profit} €. Die festen Kosten werden nur einmal abgezogen, nicht noch einmal je verkauftem Stück.`};
  });
  P('rabatt',1,sources.discount,i=>{
    const price=30+i*2,discount=10+(i%6)*5,result=price*(100-discount)/100;
    return {prompt:`Ein Artikel kostet ${price} €. Ein fiktives Angebot gewährt ${discount} % Rabatt auf diesen Preis. Welcher Preis bleibt, auf Cent angegeben?`,answers:money(result),explanation:`Nach ${discount} % Rabatt bleiben ${100-discount} % des ursprünglichen Preises. ${price} × ${(100-discount)/100} = ${fmt(result,2)} €. Ein prozentualer Rabatt wird auf den Ausgangspreis bezogen.`};
  });
  P('absolute-mehrheit',1,sources.majority,i=>{
    const seats=31+i,threshold=Math.floor(seats/2)+1;
    return {prompt:`Ein fiktives Gremium hat ${seats} Sitze. Es gilt: Absolute Mehrheit bedeutet mehr als die Hälfte aller Sitze. Wie viele Sitze sind mindestens nötig?`,answers:numeric(threshold,'Sitze',1),explanation:`Gesucht ist die kleinste ganze Zahl oberhalb von ${seats} ÷ 2 = ${fmt(seats/2,1)}. Das sind ${threshold} Sitze. Genau die Hälfte reicht bei der ausdrücklich genannten Regel nicht.`};
  });
  P('wahlbeteiligung',1,sources.turnout,i=>{
    const eligible=1000+i*100,pct=40+i%51,voters=eligible*pct/100;
    return {prompt:`Bei einer fiktiven Wahl sind ${eligible} Personen wahlberechtigt. ${voters} nehmen teil. Wie hoch ist die Wahlbeteiligung?`,answers:numeric(pct,'%',3),explanation:`Die Wahlbeteiligung bezieht sich auf alle Wahlberechtigten: ${voters} ÷ ${eligible} × 100 = ${pct} %. Die Zahl gültiger Parteistimmen ist hierfür nicht die Bezugsgröße.`};
  });
  P('umsatzsteuer',2,sources.tax,i=>{
    const net=40+i*3,rate=[5,7,10,19][i%4],gross=net*(100+rate)/100;
    return {prompt:`In einem fiktiven Rechenbeispiel beträgt der Nettopreis ${net} €, der vorgegebene Umsatzsteuersatz ${rate} %. Wie hoch ist der Bruttopreis, auf Cent angegeben?`,answers:money(gross),explanation:`Zum Nettopreis kommen ${rate} % dieses Nettopreises hinzu: ${net} × ${(100+rate)/100} = ${fmt(gross,2)} €. Der Satz ist eine Übungsangabe und keine Aussage über die Besteuerung eines bestimmten Produkts.`};
  });
  P('koalitionsmehrheit',2,sources.coalition,i=>{
    let a=20+i%16,b=18+(i*3)%14,c=15+(i*7)%11,d=100-a-b-c;
    let parts=[a,b,c,d],pairs=[];
    const make=()=>{pairs=[];for(let x=0;x<4;x++)for(let y=x+1;y<4;y++)pairs.push({label:`Partei ${'ABCD'[x]} und Partei ${'ABCD'[y]}`,sum:parts[x]+parts[y]});};
    make();if(!pairs.some(p=>p.sum>50)){parts[0]++;parts[3]--;make();}
    const winners=pairs.filter(p=>p.sum>50),losers=pairs.filter(p=>p.sum<=50),correct=winners[i%winners.length],wrong=losers.slice(0,3);
    return {prompt:`Ein fiktives Parlament hat 100 Sitze: A ${parts[0]}, B ${parts[1]}, C ${parts[2]}, D ${parts[3]}. Welche der folgenden Zweierkoalitionen hat mehr als die Hälfte aller Sitze?`,answers:[correct.label,...wrong.map(p=>p.label)],explanation:`${correct.label} kommen zusammen auf ${correct.sum} Sitze und damit auf mehr als 50. Die angebotenen anderen Koalitionen erreichen jeweils höchstens 50; für dieses Beispiel zählt ausdrücklich die absolute Sitzmehrheit.`};
  });
  P('stimmenanteil',2,sources.percent,i=>{
    const valid=2000+i*100,pct=5+(i*3)%70,votes=valid*pct/100;
    return {prompt:`Bei einer fiktiven Abstimmung gibt es ${valid} gültige Stimmen. Liste A erhält ${votes} davon. Wie hoch ist ihr Anteil an den gültigen Stimmen?`,answers:numeric(pct,'%',2),explanation:`Der Stimmenanteil von Liste A beträgt ${votes} ÷ ${valid} × 100 = ${pct} %. Hier sind die gültigen Stimmen der Nenner, nicht die Zahl aller Wahlberechtigten.`};
  });
  P('handelsbilanz',2,sources.trade,i=>{
    const exports=500+i*17,imports=650+i*11,balance=exports-imports;
    return {prompt:`Eine fiktive Volkswirtschaft exportiert Waren für ${exports} Mio. € und importiert Waren für ${imports} Mio. €. Wie hoch ist der Warenhandelsbilanzsaldo Exporte minus Importe?`,answers:numeric(balance,'Mio. €',25),explanation:`Für den angegebenen Warenhandel gilt: Exporte minus Importe = ${exports} − ${imports} = ${balance} Mio. €. Dienstleistungen und andere Teile der Leistungsbilanz sind hier ausdrücklich nicht erfasst.`};
  });
  P('proportionale-sitze',3,sources.seats,i=>{
    const seats=i%2?200:100,pct=10+i%71,result=seats*pct/100;
    return {prompt:`Fiktives Wahlmodell ohne Sperrklausel und Rundungsprobleme: ${seats} Sitze werden exakt proportional verteilt. Eine Liste erhält ${pct} % der Stimmen. Wie viele Sitze bekommt sie?`,answers:numeric(result,'Sitze',2),explanation:`Im ausdrücklich vereinfachten Modell entsprechen ${pct} % der Stimmen auch ${pct} % der Sitze: ${seats} × ${pct}/100 = ${result} Sitze. Reale Wahlsysteme können zusätzliche Regeln und Rundungsverfahren haben.`};
  });
  P('opportunitaetskosten',3,sources.opportunity,i=>{
    const chosen=100+i*3,others=[80+i*2,90+i*2,70+i*2],best=Math.max(...others);
    return {prompt:`Ein fiktiver Betrieb nutzt seine einzige Maschine für Auftrag A (${chosen} € Erlös). Stattdessen wären einzeln B (${others[0]} €), C (${others[1]} €) oder D (${others[2]} €) möglich, bei sonst gleichen Kosten. Wie hoch ist der entgangene Erlös der besten Alternative?`,answers:numeric(best,'€',5),explanation:`Es kann nur ein Auftrag gewählt werden. Die beste ausgeschlagene Alternative ist C mit ${best} € Erlös; dieser entgangene Erlös bildet hier die Opportunitätskosten. Die Erlöse aller Alternativen werden nicht addiert.`};
  });
  P('marktgleichgewicht',3,sources.market,i=>{
    const base=2+i,prices=[base,base+1,base+2,base+3],target=i%4,demand=150+i*5,rows=prices.map((p,j)=>({p,supply:demand+(j-target)*10,demand}));
    return {prompt:`Fiktiver Markt: ${rows.map(r=>`${r.p} €: Angebot ${r.supply}, Nachfrage ${r.demand}`).join('; ')}. Bei welchem aufgeführten Preis stimmen angebotene und nachgefragte Menge überein?`,answers:[String(prices[target])+' €',...prices.filter((_,j)=>j!==target).map(p=>p+' €')],explanation:`Im vereinfachten Marktgleichgewicht sind Angebotsmenge und Nachfragemenge gleich. Das ist bei ${prices[target]} € der Fall: Beide betragen ${demand} Einheiten. Bei den anderen genannten Preisen liegen die Mengen auseinander.`};
  });
  P('reallohn',3,sources.wage,i=>{
    const nominal=2100+i*7,inflation=2+i%7,real=nominal/(1+inflation/100);
    return {prompt:`Ein fiktiver Monatslohn beträgt nominal ${nominal} €. Die Preise liegen ${inflation} % über dem Basisjahr. Welcher Lohn in Preisen des Basisjahres ergibt sich, auf Cent gerundet?`,answers:money(real),explanation:`Der Nominallohn wird durch den Preisfaktor geteilt: ${nominal} ÷ ${(1+inflation/100).toFixed(2).replace('.',',')} = ${fmt(real,2)} €. Dieser Reallohn beschreibt die Kaufkraft in Preisen des Basisjahres, nicht einen zusätzlich ausgezahlten Betrag.`};
  });
  P('preisindex',3,sources.index,i=>{
    const previous=100+i,current=previous+1+i%13,change=(current-previous)/previous*100;
    return {prompt:`Ein fiktiver Preisindex steigt von ${previous} auf ${current}. Um wie viel Prozent steigt das Preisniveau gegenüber dem früheren Indexstand, auf eine Nachkommastelle gerundet?`,answers:numeric(change,'%',1,1),explanation:`Die prozentuale Veränderung bezieht sich auf den früheren Index: (${current} − ${previous}) ÷ ${previous} × 100 = ${fmt(change,1)} %. Eine Differenz in Indexpunkten ist im Allgemeinen nicht gleich der prozentualen Veränderung.`};
  });

  // Validate complete output before the central compiler accepts any item.
  const ids=new Set(),prompts=new Set();
  for(const q of questions){
    const normalized=q.prompt.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    if(ids.has(q.id)||prompts.has(normalized)||q.prompt.length>500||q.answers.length!==4||new Set(q.answers).size!==4||q.answers.some(a=>typeof a!=='string'||!a.trim()||a.length>240)||q.explanation.length<40)throw Error('Invalid society exercise: '+q.id);
    ids.add(q.id);prompts.add(normalized);
  }
  if(questions.length!==4000)throw Error('Society expansion must contain exactly4000 questions.');
  return questions;
}
