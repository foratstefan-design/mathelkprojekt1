/** Original, deterministic school exercises. No answer key is shipped to Pages.
 * Every item has its own numerical givens; templateKey records its learning aim.
 */
const REVIEWED_AT='2026-12-12';
const formatter=new Intl.NumberFormat('de-DE',{useGrouping:false,maximumFractionDigits:2});
const round=n=>Number(n.toFixed(2));
const fmt=n=>formatter.format(round(n)).replace(/^-/,'−');
const shown=(n,unit)=>fmt(n)+(unit?' '+unit:'');
const wiki=topic=>{const title=decodeURIComponent(topic);return {title:'Wikipedia · '+title.replaceAll('_',' '),url:'https://de.wikipedia.org/wiki/'+encodeURI(title)};};

function exercise(key,index,category,difficulty,prompt,value,unit,reason,topic,suggestions=[]){
  if(!Number.isFinite(value))throw new Error('Non-finite science solution: '+key);
  const correct=shown(value,unit),answers=[correct];
  // Distinct rounded values prevent two labels from representing the solution.
  for(const candidate of [...suggestions,value*2,value/2,value+1,value+2,value+3,value+10]){
    if(!Number.isFinite(candidate))continue;
    const label=shown(candidate,unit);
    if(!answers.includes(label))answers.push(label);
    if(answers.length===4)break;
  }
  if(answers.length!==4)throw new Error('Not enough distinct science choices: '+key);
  const needsRounding=Math.abs(value-round(value))>1e-8;
  return {
    id:'sx-science-'+key+'-'+String(index+1).padStart(3,'0'),
    category,basis:'school',difficulty,
    prompt:prompt+(needsRounding?' Runde auf zwei Nachkommastellen.':''),
    answers,
    explanation:reason+' Das Ergebnis ist '+correct+'. Gerechnet wird mit den angegebenen Modellwerten; gerundet wird erst am Ende.',
    source:wiki(topic),templateKey:'science-'+key,reviewedAt:REVIEWED_AT
  };
}

const physics=[
  {key:'physics-average-speed',level:1,make(i){
    const distance=20+3*(i%19),hours=1+Math.floor(i/19);
    return ['Ein Zug legt in '+hours+' h insgesamt '+distance+' km zurück. Wie groß ist seine Durchschnittsgeschwindigkeit? Nutze v = Strecke / Zeit.',distance/hours,'km/h',
      'Die Durchschnittsgeschwindigkeit bezieht sich auf die gesamte Strecke und die gesamte Zeit: '+distance+' km / '+hours+' h.', 'Geschwindigkeit',[distance*hours,distance/hours/3.6]];
  }},
  {key:'physics-density',level:1,make(i){
    const volume=10+5*(i%19),density=1+0.25*Math.floor(i/19),mass=volume*density;
    return ['Ein Materialstück hat '+fmt(mass)+' g Masse und '+volume+' cm³ Volumen. Welche Dichte hat es? Nutze Dichte = Masse / Volumen.',mass/volume,'g/cm³',
      'Dichte gibt an, wie viel Masse auf ein bestimmtes Volumen entfällt. Hier werden '+fmt(mass)+' g durch '+volume+' cm³ geteilt.', 'Dichte',[mass*volume,volume/mass]];
  }},
  {key:'physics-electric-energy',level:1,make(i){
    const power=15+5*(i%19),hours=1+Math.floor(i/19);
    return ['Eine Lampe nimmt konstant '+power+' W auf und leuchtet '+hours+' h. Welche elektrische Energie benötigt sie in Wh? Nutze E = Leistung · Zeit.',power*hours,'Wh',
      'Wattstunden entstehen aus Watt mal Stunden. Deshalb ist die benötigte Energie '+power+' W · '+hours+' h.', 'Elektrische_Energie',[power/hours,power*hours/1000]];
  }},
  {key:'physics-frequency',level:1,make(i){
    const oscillations=100+10*(i%19),seconds=1+Math.floor(i/19);
    return ['Ein schwingender Körper führt in '+seconds+' s genau '+oscillations+' Schwingungen aus. Wie groß ist die Frequenz? Nutze f = Anzahl / Zeit.',oscillations/seconds,'Hz',
      'Ein Hertz bedeutet eine Schwingung je Sekunde. Die Anzahl '+oscillations+' wird deshalb durch '+seconds+' s geteilt.', 'Frequenz',[oscillations*seconds,seconds/oscillations]];
  }},
  {key:'physics-series-resistance',level:1,make(i){
    const r1=10+2*(i%19),r2=5+3*Math.floor(i/19);
    return ['Zwei ideale Widerstände mit R₁ = '+r1+' Ω und R₂ = '+r2+' Ω liegen in Reihe. Wie groß ist ihr Gesamtwiderstand? Nutze R = R₁ + R₂.',r1+r2,'Ω',
      'Bei einer Reihenschaltung werden die Einzelwiderstände addiert: '+r1+' Ω + '+r2+' Ω.', 'Reihenschaltung',[r1*r2,r1*r2/(r1+r2)]];
  }},
  {key:'physics-lever',level:1,make(i){
    const force=10+5*(i%19),left=20+3*Math.floor(i/19),right=10+Math.floor(i/19);
    return ['Ein waagerechter Hebel ist im Gleichgewicht. Links wirken '+force+' N im Abstand '+left+' cm vom Drehpunkt. Welche Kraft wirkt rechts im Abstand '+right+' cm? Nutze F₁ · l₁ = F₂ · l₂.',force*left/right,'N',
      'Die Drehmomente müssen gleich sein. Nach F₂ umgestellt ergibt sich ('+force+' N · '+left+' cm) / '+right+' cm.', 'Hebel_(Physik)',[force*right/left,force*left]];
  }},
  {key:'physics-pressure',level:1,make(i){
    const force=100+25*(i%19),area=0.1+0.05*Math.floor(i/19);
    return ['Eine Kraft von '+force+' N wirkt senkrecht und gleichmäßig auf '+fmt(area)+' m² Fläche. Welcher Druck entsteht? Nutze p = Kraft / Fläche.',force/area,'Pa',
      'Druck ist die Kraft je Fläche. Es gilt '+force+' N / '+fmt(area)+' m²; ein N/m² entspricht einem Pascal.', 'Druck_(Physik)',[force*area,area/force]];
  }},
  {key:'physics-acceleration',level:2,make(i){
    const speed=5+i%19,seconds=2+Math.floor(i/19);
    return ['Ein Wagen beschleunigt gleichmäßig aus dem Stand auf '+speed+' m/s. Er braucht dafür '+seconds+' s. Welche Beschleunigung hat er? Nutze a = Geschwindigkeitsänderung / Zeit.',speed/seconds,'m/s²',
      'Weil der Wagen aus dem Stand startet, ist die Geschwindigkeitsänderung '+speed+' m/s. Diese wird durch '+seconds+' s geteilt.', 'Beschleunigung',[speed*seconds,seconds/speed]];
  }},
  {key:'physics-kinetic-energy',level:2,make(i){
    const mass=0.4+0.2*Math.floor(i/19),speed=2+i%19;
    return ['Ein Körper mit '+fmt(mass)+' kg Masse bewegt sich mit '+speed+' m/s. Welche Bewegungsenergie hat er? Nutze E = ½ · m · v².',0.5*mass*speed**2,'J',
      'Bei der Bewegungsenergie wird die Geschwindigkeit quadriert: ½ · '+fmt(mass)+' kg · ('+speed+' m/s)².', 'Kinetische_Energie',[mass*speed**2,0.5*mass*speed]];
  }},
  {key:'physics-potential-energy',level:2,make(i){
    const mass=2+i%19,height=1+0.5*Math.floor(i/19);
    return ['Eine Last mit '+mass+' kg wird um '+fmt(height)+' m angehoben. Welche Lageenergie gewinnt sie? Rechne mit g = 10 N/kg und E = m · g · h.',mass*10*height,'J',
      'Der Höhengewinn erhöht die Lageenergie um Masse mal Ortsfaktor mal Höhe: '+mass+' kg · 10 N/kg · '+fmt(height)+' m.', 'Potentielle_Energie',[mass*height,mass*10/height]];
  }},
  {key:'physics-ohm-current',level:2,make(i){
    const voltage=6+2*(i%19),resistance=2+Math.floor(i/19);
    return ['An einem ohmschen Widerstand von '+resistance+' Ω liegen '+voltage+' V an. Welche Stromstärke fließt? Nutze I = U / R.',voltage/resistance,'A',
      'Das ohmsche Gesetz U = R · I wird nach der Stromstärke umgestellt. Damit gilt I = '+voltage+' V / '+resistance+' Ω.', 'Ohmsches_Gesetz',[voltage*resistance,resistance/voltage]];
  }},
  {key:'physics-parallel-resistance',level:2,make(i){
    const r1=6+3*(i%19),r2=4+2*Math.floor(i/19);
    return ['Zwei ideale Widerstände mit '+r1+' Ω und '+r2+' Ω liegen parallel. Berechne den Ersatzwiderstand mit R = (R₁ · R₂) / (R₁ + R₂).',r1*r2/(r1+r2),'Ω',
      'Für zwei parallele Widerstände wird ihr Produkt durch ihre Summe geteilt. Das Ergebnis muss kleiner als jeder Einzelwiderstand sein.', 'Parallelschaltung',[r1+r2,(r1+r2)/2]];
  }},
  {key:'physics-heating-water',level:2,make(i){
    const mass=0.1+0.1*Math.floor(i/19),change=2+i%19;
    return ['Eine Wassermasse von '+fmt(mass)+' kg wird um '+change+' K erwärmt. Welche Wärmeenergie ist ohne Verluste nötig? Nutze c = 4200 J/(kg · K) und Q = m · c · ΔT.',mass*4200*change,'J',
      'Die Temperaturänderung wird mit Masse und spezifischer Wärmekapazität multipliziert: '+fmt(mass)+' · 4200 · '+change+'.', 'Spezifische_W%C3%A4rmekapazit%C3%A4t',[mass*4200/change,4200*change/mass]];
  }},
  {key:'physics-wavelength',level:2,make(i){
    const speed=300+20*(i%19),frequency=50+10*Math.floor(i/19);
    return ['Eine Welle breitet sich mit '+speed+' m/s aus und hat '+frequency+' Hz Frequenz. Wie groß ist ihre Wellenlänge? Nutze λ = Ausbreitungsgeschwindigkeit / Frequenz.',speed/frequency,'m',
      'Die Strecke einer Schwingung ergibt sich aus v / f. Eingesetzt werden '+speed+' m/s / '+frequency+' s⁻¹.', 'Wellenl%C3%A4nge',[speed*frequency,frequency/speed]];
  }},
  {key:'physics-isothermal-gas',level:3,make(i){
    const pressure=100+10*(i%19),v1=1+0.2*Math.floor(i/19),v2=0.4+0.15*Math.floor(i/19);
    return ['Ein ideales Gas hat '+pressure+' kPa Druck bei '+fmt(v1)+' L Volumen. Es wird bei gleicher Temperatur auf '+fmt(v2)+' L verdichtet. Welcher Enddruck ergibt sich aus p₁V₁ = p₂V₂?',pressure*v1/v2,'kPa',
      'Bei konstanter Temperatur bleibt p · V gleich. Deshalb gilt p₂ = p₁ · V₁ / V₂ = '+pressure+' · '+fmt(v1)+' / '+fmt(v2)+'.', 'Gesetz_von_Boyle-Mariotte',[pressure*v2/v1,pressure*(v1-v2)]];
  }},
  {key:'physics-transformer',level:3,make(i){
    const primary=100+10*Math.floor(i/19),secondary=40+5*(i%19),voltage=12;
    return ['Ein idealer Transformator hat primär '+primary+' Windungen und sekundär '+secondary+'. An der Primärspule liegen 12 V Wechselspannung. Wie groß ist die Sekundärspannung? Nutze U₂/U₁ = N₂/N₁.',voltage*secondary/primary,'V',
      'Beim idealen Transformator entspricht das Spannungsverhältnis dem Windungsverhältnis. Daher ist U₂ = 12 V · '+secondary+' / '+primary+'.', 'Transformator',[voltage*primary/secondary,voltage*(primary-secondary)]];
  }},
  {key:'physics-lens',level:3,make(i){
    const object=30+2*(i%19),image=15+3*Math.floor(i/19);
    return ['Eine dünne Sammellinse bildet einen Gegenstand in '+object+' cm Abstand scharf auf einen Schirm in '+image+' cm Bildweite ab. Welche Brennweite folgt aus 1/f = 1/g + 1/b?',object*image/(object+image),'cm',
      'Mit positiven Gegenstands- und Bildweiten gilt f = g · b / (g + b). Die Werte sind '+object+' cm und '+image+' cm.', 'Linsengleichung',[object+image,object*image/(object-image)]];
  }},
  {key:'physics-efficiency',level:3,make(i){
    const useful=100+10*(i%19),input=useful+100+25*Math.floor(i/19);
    return ['Eine Maschine nimmt '+input+' J auf und gibt '+useful+' J als nutzbare Energie ab. Welchen Wirkungsgrad hat sie in Prozent? Nutze η = Nutzenergie / zugeführte Energie.',100*useful/input,'%',
      'Der Wirkungsgrad ist der nutzbare Anteil der zugeführten Energie. Der Bruch '+useful+' / '+input+' wird für Prozent mit 100 multipliziert.', 'Wirkungsgrad',[100*input/useful,useful/input]];
  }},
  {key:'physics-half-life',level:3,make(i){
    const initial=800+80*(i%19),periods=1+Math.floor(i/19);
    return ['Eine radioaktive Probe startet mit '+initial+' Bq Aktivität. Wie groß ist die Aktivität nach genau '+periods+' Halbwertszeiten? Verwende A = A₀ · (½)ⁿ und vernachlässige Tochterprodukte.',initial/2**periods,'Bq',
      'Nach jeder Halbwertszeit bleibt die Hälfte. Die Anfangsaktivität wird hier '+periods+'-mal halbiert, also durch '+2**periods+' geteilt.', 'Halbwertszeit',[initial/periods,initial/(2*periods)]];
  }},
  {key:'physics-water-mixture',level:3,make(i){
    const k=Math.floor(i/19),m1=100+100*k,m2=200+50*k,t1=10+i%19,t2=50+2*k;
    return ['Ohne Wärmeverlust werden '+m1+' g Wasser mit '+t1+' °C und '+m2+' g Wasser mit '+t2+' °C gemischt. Beide Wärmekapazitäten sind gleich. Berechne T = (m₁T₁ + m₂T₂)/(m₁ + m₂).',(m1*t1+m2*t2)/(m1+m2),'°C',
      'Die Mischtemperatur ist das nach den Massen gewichtete Mittel. Dazu werden '+m1+' · '+t1+' und '+m2+' · '+t2+' addiert und durch '+(m1+m2)+' geteilt.', 'Mischtemperatur',[(t1+t2)/2,t2-t1]];
  }},
  {key:'physics-force-angle-work',level:3,make(i){
    const k=Math.floor(i/20),force=20+5*(i%20),distance=2+0.5*k,angle=[0,20,30,45,60][k];
    return ['Eine konstante Kraft von '+force+' N wirkt unter '+angle+'° zur Bewegungsrichtung. Der Weg beträgt '+fmt(distance)+' m. Welche Arbeit verrichtet sie? Nutze W = F · s · cos(α) im Gradmaß.',force*distance*Math.cos(angle*Math.PI/180),'J',
      'Nur die Kraftkomponente entlang des Weges verrichtet Arbeit. Deshalb wird '+force+' · '+fmt(distance)+' mit cos('+angle+'°) multipliziert.', 'Arbeit_(Physik)',[force*distance,force*distance*Math.sin(angle*Math.PI/180)]];
  }}
];

const oxygenCompounds=[['H₂O',1],['CO₂',2],['SO₂',2],['SO₃',3],['NO',1],['NO₂',2],['N₂O',1],['N₂O₃',3],['N₂O₅',5],['H₂O₂',2],['H₂SO₄',4],['HNO₃',3],['H₃PO₄',4],['CaCO₃',3],['Na₂CO₃',3],['NaHCO₃',3],['MgO',1],['CaO',1],['Al₂O₃',3]];
const molarMasses=[['Wasser',18],['Kohlenstoffdioxid',44],['Natriumchlorid',58.5],['Sauerstoff',32],['Stickstoff',28],['Wasserstoff',2],['Ammoniak',17],['Methan',16],['Ethan',30],['Propan',44],['Ethanol',46],['Glucose',180],['Calciumcarbonat',100],['Natriumhydroxid',40],['Schwefeldioxid',64],['Schwefelsäure',98],['Salpetersäure',63],['Magnesiumoxid',40],['Natriumcarbonat',106]];
const subscripts=n=>String(n).split('').map(d=>'₀₁₂₃₄₅₆₇₈₉'[Number(d)]).join('');
const superscripts=n=>String(n).split('').map(d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]).join('');

const chemistry=[
  {key:'chemistry-mass-number',level:1,make(i){
    const protons=1+i%19,neutrons=protons+Math.floor(i/19);
    return ['Ein Atomkern wird mit '+protons+' Protonen und '+neutrons+' Neutronen beschrieben. Welche Massenzahl hat er? Die Massenzahl zählt beide Kernteilchen zusammen.',protons+neutrons,'',
      'Die Massenzahl A ist die Summe aus Protonenzahl Z und Neutronenzahl N. Hier gilt A = '+protons+' + '+neutrons+'.', 'Massenzahl',[protons,neutrons]];
  }},
  {key:'chemistry-ion-electrons',level:1,make(i){
    const protons=10+i%19,charge=Math.floor(i/19)-2,chargeLabel=charge===0?'0':charge>0?'plus '+charge:'minus '+Math.abs(charge);
    return ['Ein Teilchen hat '+protons+' Protonen und die Ladungszahl '+chargeLabel+'. Wie viele Elektronen besitzt es? Es gilt: Ladungszahl = Protonenzahl − Elektronenzahl.',protons-charge,'',
      'Die Elektronenzahl ergibt sich aus Protonenzahl minus Ladungszahl. Eine negative Ladungszahl bedeutet einen Elektronenüberschuss.', 'Ion',[protons+charge,protons*2]];
  }},
  {key:'chemistry-alkane-atoms',level:1,make(i){
    const n=1+i%19,molecules=1+Math.floor(i/19),hydrogens=2*n+2,formula='C'+(n===1?'':subscripts(n))+'H'+subscripts(hydrogens);
    return ['Ein Alkan hat die Molekülformel '+formula+'. Wie viele Atome enthält eine Gruppe aus '+molecules+' solchen Molekülen insgesamt? Ein fehlender Index bedeutet 1.',molecules*(n+hydrogens),'Atome',
      'Jedes Molekül enthält '+n+' Kohlenstoff- und '+hydrogens+' Wasserstoffatome, zusammen '+(n+hydrogens)+'. Für '+molecules+' Moleküle wird diese Summe multipliziert.', 'Alkane',[n+hydrogens,molecules*n*hydrogens]];
  }},
  {key:'chemistry-mass-conservation',level:1,make(i){
    const a=5+2*(i%19),b=3+Math.floor(i/19);
    return ['In einem geschlossenen Gefäß reagieren '+a+' g eines Stoffes und '+b+' g eines zweiten Stoffes vollständig zu einem einzigen Produkt. Welche Masse hat das Produkt? Es geht kein Stoff verloren.',a+b,'g',
      'In einem geschlossenen System bleibt die Gesamtmasse erhalten. Deshalb werden die Massen der vollständig umgesetzten Ausgangsstoffe addiert.', 'Massenerhaltungssatz',[a*b,Math.abs(a-b)]];
  }},
  {key:'chemistry-mass-fraction',level:1,make(i){
    const solute=2+i%19,water=50+20*Math.floor(i/19);
    return ['Für eine Lösung werden '+solute+' g Salz und '+water+' g Wasser gemischt. Welchen Massenanteil hat das Salz in Prozent? Nutze Salzmasse / Gesamtmasse · 100.',100*solute/(solute+water),'%',
      'Die Gesamtmasse beträgt '+(solute+water)+' g. Der Salzanteil ist somit '+solute+' / '+(solute+water)+'; für Prozent wird mit 100 multipliziert.', 'Massenanteil',[100*solute/water,solute/(solute+water)]];
  }},
  {key:'chemistry-dilution',level:1,make(i){
    const concentration=5+i%19,k=Math.floor(i/19),v1=50+10*k,v2=250+20*k;
    return ['Eine Lösung mit '+concentration+' g/L wird von '+v1+' mL auf '+v2+' mL verdünnt. Die Stoffmasse bleibt erhalten. Berechne c₂ = c₁ · V₁ / V₂.',concentration*v1/v2,'g/L',
      'Beim Verdünnen bleibt die gelöste Stoffmasse gleich. Daher wird die Ausgangskonzentration mit dem Verhältnis '+v1+' / '+v2+' multipliziert.', 'Verd%C3%BCnnung',[concentration*v2/v1,concentration*(v2-v1)/v2]];
  }},
  {key:'chemistry-oxygen-formula-count',level:1,make(i){
    const [formula,oxygen]=oxygenCompounds[i%19],units=1+Math.floor(i/19);
    return ['Wie viele Sauerstoffatome werden durch '+units+' Formeleinheiten '+formula+' dargestellt? Zähle den O-Index je Einheit; ohne Index steht O für ein Sauerstoffatom.',oxygen*units,'Sauerstoffatome',
      'Eine Formeleinheit '+formula+' enthält '+oxygen+' Sauerstoffatome. Bei '+units+' Formeleinheiten ist die Anzahl '+oxygen+' · '+units+'.', 'St%C3%B6chiometrie',[oxygen,oxygen+units]];
  }},
  {key:'chemistry-amount-from-mass',level:2,make(i){
    const [substance,molarMass]=molarMasses[i%19],amount=(1+Math.floor(i/19))*0.25,mass=molarMass*amount;
    return ['Eine Probe '+substance+' hat '+fmt(mass)+' g Masse. Verwende die angegebene molare Masse M = '+fmt(molarMass)+' g/mol. Welche Stoffmenge folgt aus n = m / M?',mass/molarMass,'mol',
      'Die molare Masse gibt Gramm je Mol an. Deshalb werden '+fmt(mass)+' g durch '+fmt(molarMass)+' g/mol geteilt.', 'Stoffmenge',[mass*molarMass,molarMass/mass]];
  }},
  {key:'chemistry-avogadro',level:2,make(i){
    const amount=(i+1)/10;
    return ['Eine Probe enthält '+fmt(amount)+' mol Teilchen. Nutze N = n · Nₐ mit Nₐ = 6,02 · 10²³ mol⁻¹. Gib die Teilchenzahl als Vielfaches von 10²³ an.',amount*6.02,'× 10²³ Teilchen',
      'Ein Mol entspricht hier 6,02 · 10²³ Teilchen. Der Zahlenfaktor vor 10²³ ist daher '+fmt(amount)+' · 6,02.', 'Avogadro-Konstante',[amount/6.02,amount*6.02*10]];
  }},
  {key:'chemistry-gas-molar-volume',level:2,make(i){
    const amount=(i+1)/10;
    return ['Für ein ideales Gas sei das molare Volumen bei den betrachteten Bedingungen 22,4 L/mol. Welches Volumen haben '+fmt(amount)+' mol? Nutze V = n · Vₘ.',amount*22.4,'L',
      'Das molare Volumen beschreibt das Volumen eines Mols bei den festgelegten Bedingungen. Es wird mit '+fmt(amount)+' mol multipliziert.', 'Molares_Volumen',[22.4/amount,amount/22.4]];
  }},
  {key:'chemistry-molar-concentration',level:2,make(i){
    const amount=(1+i%19)/20,volume=0.1+0.1*Math.floor(i/19);
    return ['In '+fmt(volume)+' L fertiger Lösung befinden sich '+fmt(amount)+' mol eines gelösten Stoffes. Welche Stoffmengenkonzentration ergibt sich aus c = n / V?',amount/volume,'mol/L',
      'Die Stoffmengenkonzentration ist die Stoffmenge je Liter fertiger Lösung. Hier wird '+fmt(amount)+' mol durch '+fmt(volume)+' L geteilt.', 'Stoffmengenkonzentration',[amount*volume,volume/amount]];
  }},
  {key:'chemistry-stoichiometric-product',level:2,make(i){
    const hydrogen=(i+1)/10;
    return ['Im Rechenmodell gilt H₂ + Cl₂ → 2 HCl. Chlor ist im Überschuss vorhanden. Welche Stoffmenge HCl entsteht bei vollständiger Umsetzung von '+fmt(hydrogen)+' mol H₂?',2*hydrogen,'mol',
      'Die Koeffizienten der Reaktionsgleichung zeigen das Stoffmengenverhältnis. Aus einem Mol H₂ entstehen zwei Mol HCl, daher wird '+fmt(hydrogen)+' mit 2 multipliziert.', 'St%C3%B6chiometrie',[hydrogen,hydrogen/2]];
  }},
  {key:'chemistry-limiting-reagent',level:2,make(i){
    const hydrogen=(2+i%19)/2,oxygen=1+1.5*Math.floor(i/19);
    return ['Für 2 H₂ + O₂ → 2 H₂O stehen '+fmt(hydrogen)+' mol H₂ und '+fmt(oxygen)+' mol O₂ bereit. Wie viel H₂O kann höchstens entstehen? Nutze min(n(H₂), 2 · n(O₂)).',Math.min(hydrogen,2*oxygen),'mol',
      'Wasserstoff liefert höchstens '+fmt(hydrogen)+' mol Wasser, Sauerstoff höchstens '+fmt(2*oxygen)+' mol. Die kleinere dieser Grenzen bestimmt die Ausbeute.', 'St%C3%B6chiometrie',[hydrogen+oxygen,Math.max(hydrogen,2*oxygen)]];
  }},
  {key:'chemistry-yield',level:2,make(i){
    const theoretical=50+5*(i%19),fraction=0.5+0.1*Math.floor(i/19),actual=theoretical*fraction;
    return ['Eine Rechnung sagt '+theoretical+' g Produkt voraus; tatsächlich werden '+fmt(actual)+' g erhalten. Wie groß ist die prozentuale Ausbeute? Nutze tatsächliche / theoretische Masse · 100.',100*actual/theoretical,'%',
      'Die Ausbeute setzt die erhaltene Masse ins Verhältnis zur theoretisch möglichen Masse. Es gilt '+fmt(actual)+' / '+theoretical+' · 100.', 'Ausbeute_(Chemie)',[100*theoretical/actual,actual/theoretical]];
  }},
  {key:'chemistry-ph-concentration',level:3,make(i){
    const factor=1+i%19,exponent=3+Math.floor(i/19),ph=exponent-Math.log10(factor);
    return ['In einer Lösung beträgt die gemessene Oxoniumionenkonzentration '+factor+' · 10⁻'+superscripts(exponent)+' mol/L. Berechne pH = −log₁₀(c/(mol/L)).',ph,'',
      'Mit der Logarithmusregel folgt pH = '+exponent+' − log₁₀('+factor+'). Die angegebene Konzentration ist bereits die Oxoniumionenkonzentration.', 'PH-Wert',[exponent+Math.log10(factor),factor*exponent]];
  }},
  {key:'chemistry-ph-poh',level:3,make(i){
    const poh=(i+1)/10;
    return ['Für eine wässrige Lösung bei 25 °C gilt in diesem Modell pH + pOH = 14. Welcher pH-Wert gehört zu pOH = '+fmt(poh)+'?',14-poh,'',
      'Die angegebene Beziehung wird nach pH umgestellt: pH = 14 − pOH. Somit wird hier '+fmt(poh)+' von 14 abgezogen.', 'PH-Wert',[14+poh,poh]];
  }},
  {key:'chemistry-equilibrium',level:3,make(i){
    const a=0.1+0.05*(i%19),b=0.2+0.1*Math.floor(i/19),c=0.3+0.02*(i%19);
    return ['Für A + B ⇌ C sind die Gleichgewichtskonzentrationen [A] = '+fmt(a)+', [B] = '+fmt(b)+' und [C] = '+fmt(c)+' mol/L gegeben. Berechne den Zahlenwert K = [C] / ([A] · [B]) mit diesen Konzentrationszahlen.',c/(a*b),'',
      'Nach dem angegebenen Massenwirkungsausdruck steht die Konzentration des Produkts über dem Produkt der Eduktkonzentrationen: '+fmt(c)+' / ('+fmt(a)+' · '+fmt(b)+').', 'Massenwirkungsgesetz',[(a*b)/c,c/(a+b)]];
  }},
  {key:'chemistry-bond-energy-balance',level:3,make(i){
    const broken=200+5*(i%19),formed=300+20*Math.floor(i/19);
    return ['Bei einer Modellreaktion werden zum Bindungsbruch '+broken+' kJ/mol benötigt. Beim Bilden neuer Bindungen werden '+formed+' kJ/mol frei. Welche Reaktionsenthalpie folgt aus ΔH = benötigte − frei werdende Energie?',broken-formed,'kJ/mol',
      'Bindungsbruch benötigt Energie; Bindungsbildung gibt Energie ab. Die Bilanz ist '+broken+' − '+formed+' kJ/mol. Ein negatives Ergebnis bedeutet hier exotherm.', 'Reaktionsenthalpie',[formed-broken,broken+formed]];
  }},
  {key:'chemistry-faraday',level:3,make(i){
    const charge=(2+i%19)*96485/10,z=1+Math.floor(i/19);
    return ['Bei vollständiger Stromausbeute werden aus Ionen der Ladungszahl z = '+z+' Metallatome abgeschieden. Die Ladung beträgt '+fmt(charge)+' C. Berechne n = Q / (z · F) mit F = 96485 C/mol.',charge/(z*96485),'mol',
      'Für ein Mol dieses Metalls werden z Mol Elektronen benötigt. Daher wird die Ladung '+fmt(charge)+' C durch '+z+' · 96485 C/mol geteilt.', 'Faradaysche_Gesetze',[charge/96485,charge*z/96485]];
  }},
  {key:'chemistry-hess',level:3,make(i){
    const h1=-50-5*(i%19),h2=10+3*Math.floor(i/19);
    return ['Im Modell gilt A → 2 B mit ΔH₁ = '+fmt(h1)+' kJ/mol und 3 B → C mit ΔH₂ = '+fmt(h2)+' kJ/mol. Die Zielreaktion 3 A → 2 C ist 3-mal Reaktion 1 plus 2-mal Reaktion 2. Wie groß ist ihre Enthalpie?',3*h1+2*h2,'kJ/mol',
      'Nach dem Satz von Hess werden Reaktionsenthalpien mit ihren Gleichungsfaktoren multipliziert und addiert: 3 · ('+fmt(h1)+') + 2 · '+fmt(h2)+'.', 'Satz_von_Hess',[h1+h2,2*h1+3*h2]];
  }},
  {key:'chemistry-titration-model',level:3,make(i){
    const acidVolume=10+2*(i%20),baseVolume=5+2*Math.floor(i/20),baseConcentration=0.1;
    return ['Eine einprotonige Säure reagiert im Stoffmengenverhältnis 1:1 mit einer Base. Am Äquivalenzpunkt gehören '+acidVolume+' mL Säure zu '+baseVolume+' mL Base mit c = 0,1 mol/L. Berechne c(Säure) = c(Base) · V(Base) / V(Säure).',baseConcentration*baseVolume/acidVolume,'mol/L',
      'Am Äquivalenzpunkt sind die Stoffmengen wegen des Verhältnisses 1:1 gleich. Es gilt c(Säure) = 0,1 · '+baseVolume+' / '+acidVolume+' mol/L; beide Volumina dürfen in mL eingesetzt werden.', 'Titration',[baseConcentration*acidVolume/baseVolume,baseConcentration*(acidVolume+baseVolume)/acidVolume]];
  }}
];

/** 21 models ×95 tasks plus five extra tasks in the final model =2000/subject. */
export function generateQuestions(){
  const questions=[];
  for(const [category,templates] of [['Physik',physics],['Chemie',chemistry]]){
    for(let t=0;t<templates.length;t++){
      const template=templates[t],count=t===templates.length-1?100:95;
      for(let i=0;i<count;i++){
        const [prompt,value,unit,reason,topic,wrong]=template.make(i);
        questions.push(exercise(template.key,i,category,template.level,prompt,value,unit,reason,topic,wrong));
      }
    }
  }
  return questions;
}
