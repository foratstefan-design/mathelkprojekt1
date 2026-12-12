/** Original deterministic language exercises. Tables store inflections explicitly:
 * no external service, random rewriting, or guessed irregular morphology. */
const grammarDE={title:'IDS grammis · Deutsche Grammatik',url:'https://grammis.ids-mannheim.de/'};
const grammarEN={title:'British Council · English grammar',url:'https://learnenglish.britishcouncil.org/grammar'};
const rows=text=>text.trim().split('\n').map(line=>line.split('|'));
// article, singular, plural, English singular, English plural, a/an
const nouns=rows(`der|Hund|Hunde|dog|dogs|a
 die|Katze|Katzen|cat|cats|a
 das|Pferd|Pferde|horse|horses|a
 der|Vogel|Vögel|bird|birds|a
 der|Löwe|Löwen|lion|lions|a
 die|Maus|Mäuse|mouse|mice|a
 die|Ente|Enten|duck|ducks|a
 die|Eule|Eulen|owl|owls|an
 der|Elefant|Elefanten|elephant|elephants|an
 der|Bär|Bären|bear|bears|a
 das|Buch|Bücher|book|books|a
 der|Tisch|Tische|table|tables|a
 der|Stuhl|Stühle|chair|chairs|a
 die|Tür|Türen|door|doors|a
 das|Fenster|Fenster|window|windows|a
 die|Lampe|Lampen|lamp|lamps|a
 das|Bett|Betten|bed|beds|a
 das|Regal|Regale|shelf|shelves|a
 der|Schrank|Schränke|cupboard|cupboards|a
 der|Spiegel|Spiegel|mirror|mirrors|a
 der|Apfel|Äpfel|apple|apples|an
 die|Birne|Birnen|pear|pears|a
 die|Banane|Bananen|banana|bananas|a
 die|Orange|Orangen|orange|oranges|an
 die|Karotte|Karotten|carrot|carrots|a
 die|Kartoffel|Kartoffeln|potato|potatoes|a
 die|Tomate|Tomaten|tomato|tomatoes|a
 das|Ei|Eier|egg|eggs|an
 das|Sandwich|Sandwiches|sandwich|sandwiches|a
 die|Flasche|Flaschen|bottle|bottles|a
 der|Löffel|Löffel|spoon|spoons|a
 die|Gabel|Gabeln|fork|forks|a
 das|Messer|Messer|knife|knives|a
 der|Teller|Teller|plate|plates|a
 die|Tasse|Tassen|cup|cups|a
 die|Schüssel|Schüsseln|bowl|bowls|a
 das|Glas|Gläser|glass|glasses|a
 der|Topf|Töpfe|pot|pots|a
 die|Pfanne|Pfannen|pan|pans|a
 der|Korb|Körbe|basket|baskets|a
 das|Auto|Autos|car|cars|a
 der|Bus|Busse|bus|buses|a
 der|Zug|Züge|train|trains|a
 das|Fahrrad|Fahrräder|bicycle|bicycles|a
 das|Boot|Boote|boat|boats|a
 das|Schiff|Schiffe|ship|ships|a
 das|Flugzeug|Flugzeuge|aircraft|aircraft|an
 der|Lastwagen|Lastwagen|truck|trucks|a
 der|Motor|Motoren|engine|engines|an
 das|Rad|Räder|wheel|wheels|a
 die|Schule|Schulen|school|schools|a
 die|Universität|Universitäten|university|universities|a
 das|Museum|Museen|museum|museums|a
 das|Krankenhaus|Krankenhäuser|hospital|hospitals|a
 die|Bibliothek|Bibliotheken|library|libraries|a
 das|Büro|Büros|office|offices|an
 die|Fabrik|Fabriken|factory|factories|a
 das|Hotel|Hotels|hotel|hotels|a
 der|Bahnhof|Bahnhöfe|station|stations|a
 der|Flughafen|Flughäfen|airport|airports|an
 der|Baum|Bäume|tree|trees|a
 die|Blume|Blumen|flower|flowers|a
 das|Blatt|Blätter|leaf|leaves|a
 die|Wurzel|Wurzeln|root|roots|a
 der|Ast|Äste|branch|branches|a
 der|Berg|Berge|mountain|mountains|a
 die|Insel|Inseln|island|islands|an
 der|Fluss|Flüsse|river|rivers|a
 der|Strand|Strände|beach|beaches|a
 die|Wolke|Wolken|cloud|clouds|a
 das|Kind|Kinder|child|children|a
 der|Mann|Männer|man|men|a
 die|Frau|Frauen|woman|women|a
 die|Person|Personen|person|people|a
 der|Freund|Freunde|friend|friends|a
 der|Bruder|Brüder|brother|brothers|a
 die|Schwester|Schwestern|sister|sisters|a
 die|Familie|Familien|family|families|a
 der|Nachbar|Nachbarn|neighbour|neighbours|a
 der|Gast|Gäste|guest|guests|a
 die|Hand|Hände|hand|hands|a
 der|Fuß|Füße|foot|feet|a
 der|Zahn|Zähne|tooth|teeth|a
 das|Auge|Augen|eye|eyes|an
 das|Ohr|Ohren|ear|ears|an
 der|Arm|Arme|arm|arms|an
 das|Bein|Beine|leg|legs|a
 der|Kopf|Köpfe|head|heads|a
 die|Nase|Nasen|nose|noses|a
 die|Stimme|Stimmen|voice|voices|a
 der|Schlüssel|Schlüssel|key|keys|a
 die|Uhr|Uhren|clock|clocks|a
 der|Regenschirm|Regenschirme|umbrella|umbrellas|an
 die|Tasche|Taschen|bag|bags|a
 der|Koffer|Koffer|suitcase|suitcases|a
 das|Bild|Bilder|picture|pictures|a
 die|Kamera|Kameras|camera|cameras|a
 der|Brief|Briefe|letter|letters|a
 die|Karte|Karten|card|cards|a
 das|Heft|Hefte|notebook|notebooks|a`).map(row=>row.map(cell=>cell.trim()));
// German infinitive / third singular / past third / participle / subjunctive I /
// perfect auxiliary, then English infinitive / third singular / past / participle.
const verbs=rows(`sein|ist|war|gewesen|sei|sein|be|is|was|been
haben|hat|hatte|gehabt|habe|haben|have|has|had|had
werden|wird|wurde|geworden|werde|sein|become|becomes|became|become
gehen|geht|ging|gegangen|gehe|sein|go|goes|went|gone
kommen|kommt|kam|gekommen|komme|sein|come|comes|came|come
sehen|sieht|sah|gesehen|sehe|haben|see|sees|saw|seen
hören|hört|hörte|gehört|höre|haben|hear|hears|heard|heard
lesen|liest|las|gelesen|lese|haben|read|reads|read|read
schreiben|schreibt|schrieb|geschrieben|schreibe|haben|write|writes|wrote|written
sprechen|spricht|sprach|gesprochen|spreche|haben|speak|speaks|spoke|spoken
sagen|sagt|sagte|gesagt|sage|haben|say|says|said|said
erzählen|erzählt|erzählte|erzählt|erzähle|haben|tell|tells|told|told
fragen|fragt|fragte|gefragt|frage|haben|ask|asks|asked|asked
antworten|antwortet|antwortete|geantwortet|antworte|haben|answer|answers|answered|answered
lernen|lernt|lernte|gelernt|lerne|haben|learn|learns|learned|learned
lehren|lehrt|lehrte|gelehrt|lehre|haben|teach|teaches|taught|taught
verstehen|versteht|verstand|verstanden|verstehe|haben|understand|understands|understood|understood
wissen|weiß|wusste|gewusst|wisse|haben|know|knows|knew|known
denken|denkt|dachte|gedacht|denke|haben|think|thinks|thought|thought
glauben|glaubt|glaubte|geglaubt|glaube|haben|believe|believes|believed|believed
finden|findet|fand|gefunden|finde|haben|find|finds|found|found
suchen|sucht|suchte|gesucht|suche|haben|search|searches|searched|searched
verlieren|verliert|verlor|verloren|verliere|haben|lose|loses|lost|lost
gewinnen|gewinnt|gewann|gewonnen|gewinne|haben|win|wins|won|won
geben|gibt|gab|gegeben|gebe|haben|give|gives|gave|given
nehmen|nimmt|nahm|genommen|nehme|haben|take|takes|took|taken
bringen|bringt|brachte|gebracht|bringe|haben|bring|brings|brought|brought
halten|hält|hielt|gehalten|halte|haben|hold|holds|held|held
kaufen|kauft|kaufte|gekauft|kaufe|haben|buy|buys|bought|bought
verkaufen|verkauft|verkaufte|verkauft|verkaufe|haben|sell|sells|sold|sold
bezahlen|bezahlt|bezahlte|bezahlt|bezahle|haben|pay|pays|paid|paid
kosten|kostet|kostete|gekostet|koste|haben|cost|costs|cost|cost
essen|isst|aß|gegessen|esse|haben|eat|eats|ate|eaten
trinken|trinkt|trank|getrunken|trinke|haben|drink|drinks|drank|drunk
kochen|kocht|kochte|gekocht|koche|haben|cook|cooks|cooked|cooked
backen|backt|backte|gebacken|backe|haben|bake|bakes|baked|baked
schneiden|schneidet|schnitt|geschnitten|schneide|haben|cut|cuts|cut|cut
waschen|wäscht|wusch|gewaschen|wasche|haben|wash|washes|washed|washed
putzen|putzt|putzte|geputzt|putze|haben|clean|cleans|cleaned|cleaned
öffnen|öffnet|öffnete|geöffnet|öffne|haben|open|opens|opened|opened
schließen|schließt|schloss|geschlossen|schließe|haben|close|closes|closed|closed
beginnen|beginnt|begann|begonnen|beginne|haben|begin|begins|began|begun
enden|endet|endete|geendet|ende|haben|end|ends|ended|ended
aufhören|hört auf|hörte auf|aufgehört|höre auf|haben|stop|stops|stopped|stopped
warten|wartet|wartete|gewartet|warte|haben|wait|waits|waited|waited
bleiben|bleibt|blieb|geblieben|bleibe|sein|stay|stays|stayed|stayed
leben|lebt|lebte|gelebt|lebe|haben|live|lives|lived|lived
sterben|stirbt|starb|gestorben|sterbe|sein|die|dies|died|died
schlafen|schläft|schlief|geschlafen|schlafe|haben|sleep|sleeps|slept|slept
aufwachen|wacht auf|wachte auf|aufgewacht|wache auf|sein|wake|wakes|woke|woken
sitzen|sitzt|saß|gesessen|sitze|haben|sit|sits|sat|sat
stehen|steht|stand|gestanden|stehe|haben|stand|stands|stood|stood
liegen|liegt|lag|gelegen|liege|haben|lie|lies|lay|lain
legen|legt|legte|gelegt|lege|haben|lay|lays|laid|laid
laufen|läuft|lief|gelaufen|laufe|sein|walk|walks|walked|walked
rennen|rennt|rannte|gerannt|renne|sein|run|runs|ran|run
springen|springt|sprang|gesprungen|springe|sein|jump|jumps|jumped|jumped
schwimmen|schwimmt|schwamm|geschwommen|schwimme|sein|swim|swims|swam|swum
fliegen|fliegt|flog|geflogen|fliege|sein|fly|flies|flew|flown
fahren|fährt|fuhr|gefahren|fahre|sein|drive|drives|drove|driven
reisen|reist|reiste|gereist|reise|sein|travel|travels|travelled|travelled
reiten|reitet|ritt|geritten|reite|sein|ride|rides|rode|ridden
fallen|fällt|fiel|gefallen|falle|sein|fall|falls|fell|fallen
steigen|steigt|stieg|gestiegen|steige|sein|rise|rises|rose|risen
wachsen|wächst|wuchs|gewachsen|wachse|sein|grow|grows|grew|grown
bauen|baut|baute|gebaut|baue|haben|build|builds|built|built
zeichnen|zeichnet|zeichnete|gezeichnet|zeichne|haben|draw|draws|drew|drawn
malen|malt|malte|gemalt|male|haben|paint|paints|painted|painted
singen|singt|sang|gesungen|singe|haben|sing|sings|sang|sung
spielen|spielt|spielte|gespielt|spiele|haben|play|plays|played|played
arbeiten|arbeitet|arbeitete|gearbeitet|arbeite|haben|work|works|worked|worked
helfen|hilft|half|geholfen|helfe|haben|help|helps|helped|helped
retten|rettet|rettete|gerettet|rette|haben|save|saves|saved|saved
schicken|schickt|schickte|geschickt|schicke|haben|send|sends|sent|sent
empfangen|empfängt|empfing|empfangen|empfange|haben|receive|receives|received|received
tragen|trägt|trug|getragen|trage|haben|carry|carries|carried|carried
werfen|wirft|warf|geworfen|werfe|haben|throw|throws|threw|thrown
fangen|fängt|fing|gefangen|fange|haben|catch|catches|caught|caught
ziehen|zieht|zog|gezogen|ziehe|haben|pull|pulls|pulled|pulled
drücken|drückt|drückte|gedrückt|drücke|haben|push|pushes|pushed|pushed
treffen|trifft|traf|getroffen|treffe|haben|meet|meets|met|met
besuchen|besucht|besuchte|besucht|besuche|haben|visit|visits|visited|visited
verlassen|verlässt|verließ|verlassen|verlasse|haben|leave|leaves|left|left
vergessen|vergisst|vergaß|vergessen|vergesse|haben|forget|forgets|forgot|forgotten
erinnern|erinnert|erinnerte|erinnert|erinnere|haben|remember|remembers|remembered|remembered
entscheiden|entscheidet|entschied|entschieden|entscheide|haben|decide|decides|decided|decided
wählen|wählt|wählte|gewählt|wähle|haben|choose|chooses|chose|chosen
versuchen|versucht|versuchte|versucht|versuche|haben|try|tries|tried|tried
benutzen|benutzt|benutzte|benutzt|benutze|haben|use|uses|used|used
brauchen|braucht|brauchte|gebraucht|brauche|haben|need|needs|needed|needed
wollen|will|wollte|gewollt|wolle|haben|want|wants|wanted|wanted
mögen|mag|mochte|gemocht|möge|haben|like|likes|liked|liked
lieben|liebt|liebte|geliebt|liebe|haben|love|loves|loved|loved
hassen|hasst|hasste|gehasst|hasse|haben|hate|hates|hated|hated
fühlen|fühlt|fühlte|gefühlt|fühle|haben|feel|feels|felt|felt
riechen|riecht|roch|gerochen|rieche|haben|smell|smells|smelled|smelled
schmecken|schmeckt|schmeckte|geschmeckt|schmecke|haben|taste|tastes|tasted|tasted
berühren|berührt|berührte|berührt|berühre|haben|touch|touches|touched|touched
brechen|bricht|brach|gebrochen|breche|haben|break|breaks|broke|broken
verbessern|verbessert|verbesserte|verbessert|verbessere|haben|improve|improves|improved|improved`);
// Positive / comparative / opposite; English positive / comparative / opposite.
const adjectives=rows(`groß|größer|klein|big|bigger|small
klein|kleiner|groß|small|smaller|large
lang|länger|kurz|long|longer|short
kurz|kürzer|lang|short|shorter|long
alt|älter|jung|old|older|young
jung|jünger|alt|young|younger|old
heiß|heißer|kalt|hot|hotter|cold
kalt|kälter|heiß|cold|colder|hot
warm|wärmer|kühl|warm|warmer|cool
kühl|kühler|warm|cool|cooler|warm
schnell|schneller|langsam|fast|faster|slow
langsam|langsamer|schnell|slow|slower|fast
laut|lauter|leise|loud|louder|quiet
leise|leiser|laut|quiet|quieter|loud
hell|heller|dunkel|bright|brighter|dark
dunkel|dunkler|hell|dark|darker|bright
schwer|schwerer|leicht|heavy|heavier|light
leicht|leichter|schwer|light|lighter|heavy
breit|breiter|schmal|wide|wider|narrow
schmal|schmaler|breit|narrow|narrower|wide
dick|dicker|dünn|thick|thicker|thin
dünn|dünner|dick|thin|thinner|thick
hoch|höher|niedrig|high|higher|low
niedrig|niedriger|hoch|low|lower|high
tief|tiefer|flach|deep|deeper|shallow
flach|flacher|tief|shallow|shallower|deep
reich|reicher|arm|rich|richer|poor
arm|ärmer|reich|poor|poorer|rich
stark|stärker|schwach|strong|stronger|weak
schwach|schwächer|stark|weak|weaker|strong
gut|besser|schlecht|good|better|bad
schlecht|schlechter|gut|bad|worse|good
nah|näher|fern|near|nearer|distant
fern|ferner|nah|distant|more distant|near
früh|früher|spät|early|earlier|late
spät|später|früh|late|later|early
glücklich|glücklicher|traurig|happy|happier|sad
traurig|trauriger|glücklich|sad|sadder|happy
freundlich|freundlicher|unfreundlich|friendly|friendlier|unfriendly
unfreundlich|unfreundlicher|freundlich|unfriendly|more unfriendly|friendly
höflich|höflicher|unhöflich|polite|more polite|rude
unhöflich|unhöflicher|höflich|rude|ruder|polite
ruhig|ruhiger|nervös|calm|calmer|nervous
nervös|nervöser|ruhig|nervous|more nervous|calm
weich|weicher|hart|soft|softer|hard
hart|härter|weich|hard|harder|soft
sauber|sauberer|schmutzig|clean|cleaner|dirty
schmutzig|schmutziger|sauber|dirty|dirtier|clean
billig|billiger|teuer|cheap|cheaper|expensive
teuer|teurer|billig|expensive|more expensive|cheap
sicher|sicherer|gefährlich|safe|safer|dangerous
gefährlich|gefährlicher|sicher|dangerous|more dangerous|safe
einfach|einfacher|schwierig|easy|easier|difficult
schwierig|schwieriger|einfach|difficult|more difficult|easy
interessant|interessanter|langweilig|interesting|more interesting|boring
langweilig|langweiliger|interessant|boring|more boring|interesting
lustig|lustiger|ernst|funny|funnier|serious
ernst|ernster|lustig|serious|more serious|funny
fleißig|fleißiger|faul|hard-working|more hard-working|lazy
faul|fauler|fleißig|lazy|lazier|hard-working
geduldig|geduldiger|ungeduldig|patient|more patient|impatient
ungeduldig|ungeduldiger|geduldig|impatient|more impatient|patient
mutig|mutiger|ängstlich|brave|braver|fearful
ängstlich|ängstlicher|mutig|fearful|more fearful|brave
ehrlich|ehrlicher|unehrlich|honest|more honest|dishonest
unehrlich|unehrlicher|ehrlich|dishonest|more dishonest|honest
vorsichtig|vorsichtiger|unvorsichtig|careful|more careful|careless
unvorsichtig|unvorsichtiger|vorsichtig|careless|more careless|careful
nützlich|nützlicher|nutzlos|useful|more useful|useless
nutzlos|nutzloser|nützlich|useless|more useless|useful
modern|moderner|altmodisch|modern|more modern|old-fashioned
altmodisch|altmodischer|modern|old-fashioned|more old-fashioned|modern
bequem|bequemer|unbequem|comfortable|more comfortable|uncomfortable
unbequem|unbequemer|bequem|uncomfortable|more uncomfortable|comfortable
möglich|eher möglich|unmöglich|possible|more possible|impossible
wahrscheinlich|wahrscheinlicher|unwahrscheinlich|likely|more likely|unlikely
unwahrscheinlich|unwahrscheinlicher|wahrscheinlich|unlikely|more unlikely|likely
gesund|gesünder|krank|healthy|healthier|ill
krank|kränker|gesund|ill|more ill|healthy
wach|wacher|müde|alert|more alert|tired
müde|müder|wach|tired|more tired|alert
trocken|trockener|nass|dry|drier|wet
nass|nasser|trocken|wet|wetter|dry
glatt|glatter|rau|smooth|smoother|rough
rau|rauer|glatt|rough|rougher|smooth
locker|lockerer|fest|loose|looser|tight
fest|fester|locker|tight|tighter|loose
leer|leerer|voll|empty|emptier|full
voll|voller|leer|full|fuller|empty
blass|blasser|kräftig gefärbt|pale|paler|deep-coloured
klar|klarer|trüb|clear|clearer|cloudy
trüb|trüber|klar|cloudy|cloudier|clear
präzise|präziser|ungenau|precise|more precise|inaccurate
ungenau|ungenauer|präzise|inaccurate|more inaccurate|precise
stabil|stabiler|instabil|stable|more stable|unstable
instabil|instabiler|stabil|unstable|more unstable|stable
lebhaft|lebhafter|träge|lively|livelier|sluggish
träge|träger|lebhaft|sluggish|more sluggish|lively
sparsam|sparsamer|verschwenderisch|economical|more economical|wasteful
verschwenderisch|verschwenderischer|sparsam|wasteful|more wasteful|economical`);
// Active transitive clauses: German lemma / accusative object / nominative
// passive subject / English object. The object fixes the relevant verb sense.
const clauses=rows(`lesen|das Buch|Das Buch|the book
schreiben|einen Brief|Ein Brief|a letter
öffnen|die Tür|Die Tür|the door
schließen|das Fenster|Das Fenster|the window
kaufen|ein Heft|Ein Heft|a notebook
verkaufen|das Fahrrad|Das Fahrrad|the bicycle
bezahlen|die Rechnung|Die Rechnung|the bill
finden|den Schlüssel|Der Schlüssel|the key
suchen|die Tasche|Die Tasche|the bag
verlieren|die Karte|Die Karte|the card
gewinnen|das Spiel|Das Spiel|the game
nehmen|den Stift|Der Stift|the pen
bringen|das Paket|Das Paket|the parcel
halten|die Rede|Die Rede|the speech
bauen|das Haus|Das Haus|the house
zeichnen|einen Kreis|Ein Kreis|a circle
malen|das Bild|Das Bild|the picture
singen|das Lied|Das Lied|the song
waschen|das Auto|Das Auto|the car
schneiden|das Brot|Das Brot|the bread`);
const wordFamilies=rows(`act|action|active|actively|inactive
create|creation|creative|creatively|uncreative
decide|decision|decisive|decisively|indecisive
imagine|imagination|imaginative|imaginatively|unimaginative
communicate|communication|communicative|communicatively|uncommunicative
produce|production|productive|productively|unproductive
compete|competition|competitive|competitively|uncompetitive
attract|attraction|attractive|attractively|unattractive
analyse|analysis|analytical|analytically|unanalytical
educate|education|educational|educationally|uneducational
inform|information|informative|informatively|uninformative
consider|consideration|considerate|considerately|inconsiderate
respect|respect|respectful|respectfully|disrespectful
hope|hope|hopeful|hopefully|hopeless
succeed|success|successful|successfully|unsuccessful
help|help|helpful|helpfully|unhelpful
obey|obedience|obedient|obediently|disobedient
relate|relation|relative|relatively|unrelated
persuade|persuasion|persuasive|persuasively|unpersuasive
organise|organisation|organised|systematically|disorganised`);
// Original contexts disambiguate phrasal verbs, including polysemous ones.
const phrasal=rows(`give up|After three failed attempts, she decided to give up.|aufgeben
look after|I look after my little brother while our parents are out.|sich kümmern um
look for|We look for the key because nobody knows where it is.|suchen
look up|Look up the word in a dictionary.|nachschlagen
look forward to|I look forward to seeing you during the holidays.|sich freuen auf
look into|The school will look into the cause of the accident.|untersuchen
look out|Look out! A bicycle is coming towards you.|aufpassen
look back on|She can look back on a successful school year.|zurückblicken auf
look down on|Do not look down on people because they have less money.|herabsehen auf
look up to|The children look up to their helpful coach.|bewundern
turn on|Please turn on the lamp; the room is dark.|einschalten
turn off|Turn off the oven before leaving the kitchen.|ausschalten
turn down|This music is too loud; please turn it down.|leiser stellen
turn up|I cannot hear the radio; please turn it up.|lauter stellen
turn down|He turned down the invitation because he had another appointment.|ablehnen
turn into|The caterpillar will turn into a butterfly.|sich verwandeln in
turn out|The missing answer turned out to be correct after all.|sich herausstellen als
turn around|You are facing the wrong way; please turn around.|sich umdrehen
turn back|The road was blocked, so we had to turn back.|umkehren
turn over|Turn over the page to read the next question.|umblättern
put on|It is cold outside, so put on your jacket.|anziehen
put off|We had to put off the match until Friday because of rain.|verschieben
put out|The firefighters quickly put out the fire.|löschen
put away|Put away your toys when you have finished playing.|wegräumen
put up with|I cannot put up with this constant noise any longer.|ertragen
put down|Please put down the heavy box on the floor.|abstellen
put back|After reading the book, put it back on the shelf.|zurückstellen
put together|We put together the parts to make a small robot.|zusammenbauen
put aside|She puts aside some money every month for a bicycle.|beiseitelegen
put forward|At the meeting, he put forward a new proposal.|vorschlagen
pick up|Could you pick up my sister from the station?|abholen
pick up|Please pick up the pencil that has fallen on the floor.|aufheben
pick out|You may pick out one book from this box.|auswählen
pick up|She picked up some Spanish during her stay in Madrid.|nebenbei lernen
take off|The aircraft will take off in a few minutes.|abheben
take off|Please take off your muddy shoes before entering.|ausziehen
take up|I would like to take up swimming as a new hobby.|beginnen mit
take after|He takes after his father: both have the same laugh.|ähneln
take over|A new captain will take over the team next month.|übernehmen
take back|The shop let me take back the broken lamp.|zurückbringen
take apart|We will take apart the old clock to examine its parts.|auseinandernehmen
take out|Please take out the rubbish before dinner.|hinausbringen
take in|There was too much new information to take in at once.|aufnehmen und verstehen
take down|Take down the address so that you do not forget it.|aufschreiben
get up|I get up at seven every morning.|aufstehen
get on|Please get on the bus through the front door.|einsteigen
get off|We must get off the train at the next station.|aussteigen
get along with|She gets along with her classmates very well.|gut auskommen mit
get over|It took him a week to get over the flu.|sich erholen von
get back|What time will you get back from your trip?|zurückkommen
get away|We hope to get away for a short holiday.|verreisen
get through|We finally got through the difficult exam.|bestehen
get across|The teacher used a drawing to get the idea across.|verständlich vermitteln
get together|Our friends get together every Saturday to play games.|sich treffen
bring up|She did not want to bring up the difficult topic during dinner.|ansprechen
bring back|This photograph brings back happy memories.|zurückbringen
bring about|The new rule could bring about a useful change.|bewirken
bring out|The publisher will bring out a new edition in May.|veröffentlichen
bring along|Please bring along a notebook to the workshop.|mitbringen
bring down|Better insulation can bring down heating costs.|senken
break down|Our car may break down if we ignore that warning light.|eine Panne haben
break up|The band decided to break up after their final tour.|sich auflösen
break out|A fire can break out if these cables overheat.|ausbrechen
break in|Someone tried to break in through the locked back door.|einbrechen
break off|They had to break off the discussion when the alarm rang.|abbrechen
break through|The runners managed to break through the crowd.|durchbrechen
work out|We can work out the answer by drawing a diagram.|herausfinden
work out|I work out at the sports centre twice a week.|trainieren
work on|The class will work on its presentation today.|arbeiten an
work through|Let us work through the problem step by step.|durcharbeiten
find out|We need to find out when the museum opens.|herausfinden
fill in|Please fill in your name and address on the form.|ausfüllen
fill up|The driver stopped to fill up the empty fuel tank.|volltanken
run out of|We have run out of milk and need to buy more.|keinen Vorrat mehr haben an
run into|I did not expect to run into my old teacher at the market.|zufällig treffen
run away|The frightened animal tried to run away.|weglaufen
run over|We have five minutes to run over the main points again.|kurz durchgehen
come across|I came across an interesting letter while cleaning the attic.|zufällig finden
come back|Please come back tomorrow when the library is open.|zurückkommen
come up with|The group must come up with a practical solution.|sich ausdenken
come along|Would you like to come along on our walk?|mitkommen
come out|The magazine will come out next Thursday.|erscheinen
come round|After a few minutes, the patient began to come round.|wieder zu Bewusstsein kommen
carry on|Please carry on reading until the end of the paragraph.|weitermachen
carry out|Scientists will carry out the experiment under controlled conditions.|durchführen
call off|We had to call off the trip because the bridge was closed.|absagen
call back|I cannot talk now; could you call back later?|zurückrufen
call for|This difficult situation calls for patience.|erfordern
check in|Passengers should check in before the stated deadline.|sich anmelden
air out|We should air out the classroom before the next lesson.|lüften
set up|We want to set up a reading club at school.|gründen
set off|We will set off early to avoid the traffic.|aufbrechen
set aside|Please set aside ten minutes to check your answers.|reservieren
show up|All the invited guests did show up on time.|erscheinen
show off|He tried to show off by using words nobody understood.|angeben
keep on|If you keep on practising, your pronunciation can improve.|weiterhin tun
keep up with|It is difficult to keep up with a runner who is much faster.|mithalten mit
make up|She had to make up a story for the writing exercise.|erfinden
make up for|He offered to help to make up for his earlier mistake.|wiedergutmachen
hand in|Please hand in your homework before the lesson starts.|abgeben`);
const namesDE=['Lea','Nils','Mira','Tom','Amir'];
const namesEN=['Alex','Jamie','Sam','Robin','Taylor'];
const subjectsDE=['Der Schüler','Die Lehrerin','Das Kind','Die Gruppe','Der Verein'];
const groups=rows(`Bibliothek|Lesekreis|Ausweis|library|reading club|membership card
Sporthalle|Basketballgruppe|Anmeldung|sports centre|basketball group|registration
Labor|Forschungsgruppe|Schutzbrille|laboratory|research team|safety glasses
Schulgarten|Garten-AG|Werkzeug|school garden|gardening club|tools
Theater|Theatergruppe|Eintrittskarte|theatre|drama club|ticket
Museum|Ausstellung|Reservierung|museum|exhibition|reservation
Werkstatt|Technik-AG|Arbeitsplan|workshop|technology club|work plan
Jugendzentrum|Debattierclub|Mitgliedskarte|youth centre|debating club|club card
Musikraum|Schulband|Notenblatt|music room|school band|sheet of music
Atelier|Kunstgruppe|Skizzenbuch|studio|art group|sketchbook
Schulküche|Kochkurs|Rezept|school kitchen|cooking course|recipe
Turnhalle|Tanzgruppe|Zeitplan|gym|dance group|timetable
Schulhof|Umweltgruppe|Sammelkarte|school yard|environment group|collection card
Rathaus|Jugendrat|Protokoll|town hall|youth council|record
Medienraum|Filmgruppe|Drehplan|media room|film club|shooting schedule
Klassenraum|Projektgruppe|Aufgabenblatt|classroom|project team|task sheet
Vereinsheim|Schachgruppe|Teilnehmerkarte|clubhouse|chess club|participant card
Aula|Schülervertretung|Sitzungsplan|assembly hall|student council|meeting schedule
Computerraum|Programmiergruppe|Zugangscode|computer room|coding club|access code
Schwimmhalle|Schwimmgruppe|Einlasskarte|swimming pool|swimming group|admission card`);

const pickWrong=(correct,candidates)=>{
  const values=[...new Set(candidates)].filter(value=>value!==correct);
  if(values.length<3)throw new Error('Insufficient distinct distractors: '+correct);
  return values.slice(0,3);
};
const upper=value=>value[0].toLocaleUpperCase('de-DE')+value.slice(1);
const byVerb=new Map(verbs.map(v=>[v[0],v]));
function item(language,key,index,difficulty,prompt,correct,candidates,explanation,source){
  return {id:`sx-lang-${language}-${key}-${String(index+1).padStart(3,'0')}`,category:language==='de'?'Deutsch':'Englisch',basis:'school',difficulty,prompt,answers:[correct,...pickWrong(correct,candidates)],explanation,source:source||(language==='de'?grammarDE:grammarEN),templateKey:`language-${language}-${key}`,reviewedAt:'2026-12-12'};
}
function add100(out,language,key,difficulty,make){for(let i=0;i<100;i++){const value=make(i);out.push(item(language,key,i,difficulty,...value));}}

// Explicit second-person plural forms, including separable verbs.
const ihrForms=`seid|habt|werdet|geht|kommt|seht|hört|lest|schreibt|sprecht|sagt|erzählt|fragt|antwortet|lernt|lehrt|versteht|wisst|denkt|glaubt|findet|sucht|verliert|gewinnt|gebt|nehmt|bringt|haltet|kauft|verkauft|bezahlt|kostet|esst|trinkt|kocht|backt|schneidet|wascht|putzt|öffnet|schließt|beginnt|endet|hört auf|wartet|bleibt|lebt|sterbt|schlaft|wacht auf|sitzt|steht|liegt|legt|lauft|rennt|springt|schwimmt|fliegt|fahrt|reist|reitet|fallt|steigt|wachst|baut|zeichnet|malt|singt|spielt|arbeitet|helft|rettet|schickt|empfangt|tragt|werft|fangt|zieht|drückt|trefft|besucht|verlasst|vergesst|erinnert|entscheidet|wählt|versucht|benutzt|braucht|wollt|mögt|liebt|hasst|fühlt|riecht|schmeckt|berührt|brecht|verbessert`.split('|');
const passiveActors=['von dem Schüler','von der Lehrerin','von dem Kind','von der Gruppe','von dem Verein'];
const ingForms=`reading|writing|opening|closing|buying|selling|paying|finding|searching|losing|winning|taking|bringing|giving|building|drawing|painting|singing|washing|cutting`.split('|');
const safeAdjectives=adjectives.map(row=>row[0]==='möglich'?['berühmt','berühmter','unbekannt','famous','more famous','unknown']:row);
const safeFamilies=wordFamilies.map(row=>row[0]==='relate'?['agree','agreement','agreeable','agreeably','disagreeable']:row[0]==='organise'?['care','care','careful','carefully','careless']:row);
const passiveDE=(i,tense)=>{
  const c=clauses[i%20],v=byVerb.get(c[0]),actor=Math.floor(i/20),subject=subjectsDE[actor];
  const active=tense==='present'?`${subject} ${v[1]} ${c[1]}.`:tense==='past'?`${subject} ${v[2]} ${c[1]}.`:`${subject} hat ${c[1]} ${v[3]}.`;
  const finish=`${passiveActors[actor]} ${v[3]}`;
  const choices=[`${c[2]} wird ${finish}.`,`${c[2]} wurde ${finish}.`,`${c[2]} ist ${finish} worden.`,`${c[2]} war ${finish} worden.`];
  const pos={present:0,past:1,perfect:2}[tense],time={present:'Präsens',past:'Präteritum',perfect:'Perfekt'}[tense];
  return [`Forme ins Vorgangspassiv um, behalte das ${time} und den Handelnden bei: „${active}“`,choices[pos],choices,`Im Vorgangspassiv wird das bisherige Objekt zum Subjekt. Für das ${time} lautet die Form hier: ${choices[pos]} Der Handelnde wird mit „von“ genannt.`];
};
const passiveEN=(i,tense)=>{
  const c=clauses[i%20],v=byVerb.get(c[0]==='halten'?'geben':c[0]),name=namesEN[Math.floor(i/20)];
  const active=tense==='present'?`${name} ${v[7]} ${c[3]}.`:tense==='past'?`${name} ${v[8]} ${c[3]}.`:`${name} has ${v[9]} ${c[3]}.`;
  const subject=upper(c[3]),ending=`${v[9]} by ${name}.`;
  const forms=[`${subject} is ${ending}`,`${subject} was ${ending}`,`${subject} has been ${ending}`,`${subject} had been ${ending}`];
  const pos={present:0,past:1,perfect:2}[tense],time={present:'Simple Present',past:'Simple Past',perfect:'Present Perfect'}[tense];
  return [`Setze ins englische Passiv, behalte das ${time} und nenne den Handelnden: “${active}”`,forms[pos],forms,`Das Objekt des Aktivsatzes wird zum Subjekt. Im ${time} braucht das Passiv die passende Form von „be“ und das Past Participle: ${forms[pos]}`];
};

export function generateQuestions(){
  if(nouns.length!==100||verbs.length!==100||safeAdjectives.length!==100||phrasal.length!==100||ihrForms.length!==100)throw Error('Incomplete language tables.');
  const out=[];
  add100(out,'de','plural',1,i=>{const [a,n,p]=nouns[i];return [`Wie lautet der Nominativ Plural von „${a} ${n}“?`,p,[n,n+'e',n+'s',n+'en',...nouns.slice((i+1)%90,(i+1)%90+5).map(x=>x[2])],`Die übliche Pluralform von „${n}“ ist „${p}“. Im Nominativ Plural steht dazu der bestimmte Artikel „die“.`];});
  for(const [key,difficulty,caseName,map,wrong] of [
    ['dativ-artikel',1,'Dativ',{der:'dem',die:'der',das:'dem'},['dem','der','den','des','das','die']],
    ['akkusativ-artikel',1,'Akkusativ',{der:'den',die:'die',das:'das'},['den','die','das','dem','des','der']],
    ['genitiv-artikel',2,'Genitiv',{der:'des',die:'der',das:'des'},['des','der','dem','den','das','die']]
  ])add100(out,'de',key,difficulty,i=>{const [a,n]=nouns[i],answer=map[a];return [`Welcher bestimmte Artikel gehört im ${caseName} Singular zum Nomen „${a} ${n}“?`,answer,wrong,`„${n}“ hat im Nominativ Singular den Artikel „${a}“. Im ${caseName} Singular steht der bestimmte Artikel „${answer}“. Eine nötige Endung des Nomens wird hier nicht abgefragt.`];});
  add100(out,'de','relativ-nominativ',2,i=>{const [a,n]=nouns[i];return [`Ergänze das Relativpronomen: „Dies ist ${a} ${n}, ___ im Text beschrieben wird.“`,a,['der','die','das','den','dem'],`Das Relativpronomen ist Subjekt des Relativsatzes und steht deshalb im Nominativ. Sein Genus richtet sich nach „${a} ${n}“: richtig ist „${a}“.`];});
  add100(out,'de','relativ-dativ',3,i=>{const [a,n]=nouns[i],answer=a==='die'?'der':'dem';return [`Ergänze das Relativpronomen: „Dies ist ${a} ${n}, ___ der Text einen Namen gibt.“`,answer,['der','die','das','den','dem'],`Im Relativsatz erhält das beschriebene Nomen einen Namen. Es ist das Dativobjekt zu „geben“; bei „${a} ${n}“ lautet das Relativpronomen deshalb „${answer}“.`];});
  const deForms=[['praesens',1,1,'Präsens im Indikativ'],['praeteritum',2,2,'Präteritum im Indikativ'],['partizip-zwei',1,3,'Partizip II'],['konjunktiv-eins',3,4,'Konjunktiv I, dritte Person Singular']];
  for(const [key,difficulty,pos,label] of deForms)add100(out,'de',key,difficulty,i=>{const v=verbs[i],person=pos===3?'':', dritte Person Singular („er/sie/es“)';return [`Welche Form hat „${v[0]}“ im ${label}${person}?`,v[pos],[v[0],v[1],v[2],v[3],v[4],'zu '+v[0],'würde '+v[0]],`Für das Verb „${v[0]}“ ist hier die Form „${v[pos]}“ gesucht. Die Aufgabe verlangt ausdrücklich ${label}${person}; andere Zeit- oder Aussageformen passen nicht.`];});
  add100(out,'de','zweite-person-plural',2,i=>{const v=verbs[i],answer=ihrForms[i];return [`Wie lautet die Verbform von „${v[0]}“ im Präsens bei „ihr“?`,answer,[v[1],v[2],v[3],v[0],'werdet '+v[0],'würdet '+v[0]],`Zum Personalpronomen „ihr“ gehört im Präsens die Form „${answer}“. Sie kann sich von der dritten Person Singular unterscheiden, beispielsweise ohne deren Stammvokalwechsel.`];});
  add100(out,'de','wuerde-form',3,i=>{const v=verbs[i],answer='würde '+v[0];return [`Bilde ausdrücklich die würde-Umschreibung im Konjunktiv II bei „er“ für das Verb „${v[0]}“.`,answer,['würden '+v[0],'werde '+v[0],'hat '+v[3],'wird '+v[0]],`Die verlangte Umschreibung besteht aus „würde“ für die dritte Person Singular und dem Infinitiv „${v[0]}“. Andere Formen des Konjunktivs II werden in dieser Aufgabe nicht verlangt.`];});
  add100(out,'de','komparativ',1,i=>{const [a,c]=safeAdjectives[i];return [`Welche Komparativform gehört zum Adjektiv „${a}“?`,c,[a,'sehr '+a,'nicht '+a,'zu '+a],`Der Komparativ dient einem Vergleich, häufig mit „als“. Die passende Steigerungsform von „${a}“ ist „${c}“. Ein bloßes „sehr“ bildet keinen Komparativ.`];});
  add100(out,'de','gegensatzpaar',1,i=>{const [a,c,o]=safeAdjectives[i],answer=a+' – '+o;return [`Welches Wortpaar bildet einen Bedeutungsgegensatz zum Grundwort „${a}“?`,answer,[a+' – '+a,a+' – sehr '+a,a+' – '+c],`„${a}“ und „${o}“ bilden das gesuchte Gegensatzpaar. Die übrigen Möglichkeiten wiederholen oder verstärken das Ausgangswort beziehungsweise steigern es.`];});
  add100(out,'de','wortart-adjektiv',1,i=>{const [a]=safeAdjectives[i];return [`Im Satz „Die beschriebene Eigenschaft ist ${a}“: Welche Wortart hat „${a}“?`,'Adjektiv',['Nomen','Präposition','Konjunktion'],`„${a}“ bezeichnet in diesem Satz eine Eigenschaft und wird prädikativ verwendet. Es ist ein Adjektiv; die Position nach „ist“ verändert diese Wortart nicht.`];});
  for(const [key,difficulty,tense] of [['passiv-praesens',2,'present'],['passiv-praeteritum',2,'past'],['passiv-perfekt',3,'perfect']])add100(out,'de',key,difficulty,i=>passiveDE(i,tense));
  add100(out,'de','akkusativobjekt',2,i=>{const c=clauses[i%20],v=byVerb.get(c[0]),subject=subjectsDE[Math.floor(i/20)];return [`Welcher Ausdruck ist das Akkusativobjekt in „${subject} ${v[1]} ${c[1]}“?`,c[1],[subject,v[1],'kein Akkusativobjekt'],`Der Satz beschreibt, wen oder was ${subject.toLocaleLowerCase('de-DE')} ${v[1]}. Der Ausdruck „${c[1]}“ ist das Akkusativobjekt; „${subject}“ ist dagegen das Subjekt.`];});
  add100(out,'de','lesen-bedingung',3,i=>{const g=groups[i%20],variant=Math.floor(i/20),name=namesDE[variant],rule=`Für „${g[1]}“ gilt ohne Ausnahme: Wer teilnimmt, legt „${g[2]}“ vor. Alle halten die Regel ein. `;
    const facts=[`${name} nimmt teil.`,`${name} legt „${g[2]}“ nicht vor.`,`${name} legt „${g[2]}“ vor.`,`${name} nimmt nicht teil.`,`${name} nimmt teil; eine andere Person legt „${g[2]}“ vor.`];
    const answers=[`${name} legt „${g[2]}“ vor.`,`${name} nimmt nicht teil.`,`Ob ${name} teilnimmt, bleibt offen.`,`Ob ${name} „${g[2]}“ vorlegt, bleibt offen.`,`${name} legt „${g[2]}“ vor; die Teilnahme der anderen Person bleibt offen.`];
    const wrong=[`${name} darf die Regel ignorieren.`,`Die Regel gilt für niemanden.`,variant===1?`${name} nimmt sicher teil.`:`${name} legt „${g[2]}“ sicher nicht vor.`];
    return [rule+facts[variant]+' Welche Aussage folgt sicher?',answers[variant],wrong,`Die Regel verlangt nur: Teilnahme führt zum Vorlegen. Aus dem Vorlegen allein folgt keine Teilnahme. Wer nicht vorlegt, kann bei ausnahmslos eingehaltenen Regeln nicht teilnehmen. Daher gilt: ${answers[variant]}`];});

  add100(out,'en','plural',1,i=>{const n=nouns[i],answer=n[4],alternatives=new Set(n[3]==='person'?['persons']:n[3]==='mouse'?['mouses']:[]);return [`Wie lautet im üblichen Standardenglisch der Plural von „${n[3]}“?`,answer,[n[3],n[3]+'s',n[3]+'es',n[3]+'ies','a '+n[3],...nouns.slice((i+1)%90,(i+1)%90+4).map(n=>n[4])].filter(word=>!alternatives.has(word)),`Die gebräuchliche Pluralform von „${n[3]}“ lautet „${answer}“. Manche englischen Plurale sind unregelmäßig oder stimmen in Einzahl und Mehrzahl überein.`];});
  add100(out,'en','a-an',1,i=>{const n=nouns[i],answer=n[5];return [`Welcher unbestimmte Artikel passt vor „${n[3]}“ im Singular: a oder an?`,answer,['a','an','many','some'],`Vor „${n[3]}“ steht im Singular „${answer}“. Entscheidend ist der folgende Laut, nicht allein der Buchstabe; beispielsweise beginnt „university“ mit einem gesprochenen j-Laut.`];});
  add100(out,'en','possessiv-singular',2,i=>{const n=nouns[i],answer=n[3]+"'s";return [`Welche Form mit Apostroph-s drückt Besitz eines einzelnen „${n[3]}“ aus?`,answer,[n[3]+'s',n[3]+"s'",n[3]+"'s'"],`Ein einzelner Besitzer wird in der hier ausdrücklich verlangten Apostroph-s-Form mit „${answer}“ gekennzeichnet. Bei einem Pluralbesitzer wäre die Bildung anders.`];});
  add100(out,'en','comparative',2,i=>{const [, , ,a,c]=safeAdjectives[i];return [`Welche der Formen ist ein korrekter englischer Komparativ von „${a}“?`,c,[a,'very '+a,'most '+a,'not '+a],`Für einen Vergleich ist „${c}“ eine korrekte Komparativform von „${a}“. Die Grundform mit „very“ oder „not“ bildet keinen Komparativ; „most“ bezeichnet einen Superlativ.`];});
  add100(out,'en','opposite-pair',1,i=>{const [,,,a,c,o]=safeAdjectives[i],answer=a+' – '+o;return [`Welches englische Wortpaar enthält den passenden Bedeutungsgegensatz zu „${a}“?`,answer,[a+' – '+a,a+' – very '+a,a+' – '+c],`Das Wortpaar „${a} – ${o}“ enthält den gesuchten Bedeutungsgegensatz. Die anderen Paare wiederholen, verstärken oder steigern das Ausgangswort.`];});
  for(const [key,difficulty,pos,label] of [['simple-present',1,7,'Simple Present, dritte Person Singular'],['simple-past',2,8,'Simple Past'],['past-participle',2,9,'Past Participle']])add100(out,'en',key,difficulty,i=>{const v=verbs[i],answer=v[pos];return [`Welche Form hat das englische Verb „${v[6]}“ im ${label}?`,answer,[v[6],v[7],v[8],v[9],v[6]+'ing','to '+v[6],'will '+v[6]],`Für „${v[6]}“ ist in der hier genannten Form „${label}“ die Antwort „${answer}“ korrekt. Gleiche Schreibweisen mehrerer Stammformen werden nicht als verschiedene Antworten angeboten.`];});
  add100(out,'en','present-perfect',2,i=>{const v=verbs[i],answer='He has '+v[9];return [`Welche Verbgruppe bildet das Present Perfect bei „he“ mit „${v[6]}“?`,answer,['He have '+v[9],'He had '+v[9],'He will '+v[6]],`Das Present Perfect wird mit „has“ bei he/she/it und dem Past Participle gebildet. Für „${v[6]}“ lautet die verlangte Verbgruppe deshalb „${answer}“.`];});
  add100(out,'en','negative-present',1,i=>{const v=verbs[i],answer=v[6]==='be'?'He is not':'He does not '+v[6];return [`Welche Verbgruppe verneint „he“ mit „${v[6]}“ im Simple Present korrekt?`,answer,['He do not '+v[6],'He not '+v[7],'He did not '+v[6]],`Im Simple Present braucht die Verneinung bei „he“ normalerweise „does not“ und den Infinitiv ohne -s. „Be“ bildet die Verneinung direkt. Richtig ist hier „${answer}“.`];});
  add100(out,'en','question-present',1,i=>{const v=verbs[i],answer=v[6]==='be'?'Is he …?':'Does he '+v[6]+' …?';return [`Welche Wortstellung bildet die gewöhnliche Entscheidungsfrage im Simple Present mit vorangestelltem Verb oder Hilfsverb bei „he“ und „${v[6]}“?`,answer,['Do he '+v[6]+' …?','Did he '+v[6]+' …?','He '+v[7]+' …?'],`Bei Fragen steht „does“ vor „he“, gefolgt vom Infinitiv. „Be“ wird selbst vor das Subjekt gestellt. Die gefragte Wortstellung lautet hier „${answer}“.`];});
  for(const [key,difficulty,tense] of [['passive-present',2,'present'],['passive-past',3,'past'],['passive-perfect',3,'perfect']])add100(out,'en',key,difficulty,i=>passiveEN(i,tense));
  add100(out,'en','word-family',3,i=>{const row=safeFamilies[i%20],role=Math.floor(i/20),labels=['Nomen','positives Adjektiv','Adverb','Adjektiv mit verneinter Bedeutung','Grundform des Verbs'],positions=[1,2,3,4,0],pos=positions[role],answer=row[pos],reference=role===4?row[1]:row[0];
    const wrong=role===0?[row[2],row[3],row[4]]:role===1?[row[1],row[3],row[4]]:role===2?[row[1],row[2],row[4]]:role===3?[row[0],row[1],row[3],'act']: [row[2],row[3],row[4]];
    return [`Gesucht ist in der Wortfamilie zu „${reference}“ ausdrücklich: ${labels[role]}. Welche Form passt?`,answer,wrong,`Die Wortfamilie umfasst ${row.join(', ')}. Als ${labels[role]} ist hier „${answer}“ gesucht. Wortart und verneinte beziehungsweise nicht verneinte Bedeutung müssen zur Aufgabe passen.`];});
  add100(out,'en','phrasal-context',3,i=>{const [verb,sentence,answer]=phrasal[i],wrong=['einschalten','aufgeben','ausziehen','sich erholen von','aufschreiben','volltanken'];return [`Was bedeutet „${verb}“ in diesem Zusammenhang? “${sentence}”`,answer,wrong,`Der Satz legt die Bedeutung des mehrteiligen Verbs fest. Hier bedeutet „${verb}“: „${answer}“. Andere Situationen können beim gleichen Verb zu anderen Bedeutungen führen.`];});
  add100(out,'en','relative-whose',3,i=>{const n=nouns[i];return [`Ergänze das besitzanzeigende Relativwort: “This is the ${n[3]} ___ picture we saw.”`,'whose',['who','which','whom'],`Das folgende Nomen „picture“ braucht hier ein besitzanzeigendes Relativwort. „Whose“ kann sich auf Personen, Tiere und Dinge beziehen; „who“, „which“ und „whom“ zeigen in dieser Konstruktion keinen Besitz an.`];});
  add100(out,'en','present-progressive',2,i=>{const c=clauses[i%20],name=namesEN[Math.floor(i/20)],ing=ingForms[i%20],v=byVerb.get(c[0]==='halten'?'geben':c[0]),answer=`${name} is ${ing} ${c[3]}.`;return [`Welche Form setzt “${name} ${v[7]} ${c[3]}” ins Present Progressive?`,answer,[`${name} are ${ing} ${c[3]}.`,`${name} is ${v[6]} ${c[3]}.`,`${name} was ${ing} ${c[3]}.`],`Im Present Progressive steht für eine einzelne Person „is“ vor der -ing-Form. Die passende Form lautet „${answer}“. „Was“ würde die Vergangenheit markieren.`];});
  add100(out,'en','direct-object',1,i=>{const c=clauses[i%20],v=byVerb.get(c[0]==='halten'?'geben':c[0]),name=namesEN[Math.floor(i/20)];return [`Welcher Ausdruck ist das direkte Objekt in “${name} ${v[7]} ${c[3]}”?`,c[3],[name,v[7],'kein direktes Objekt'],`Das direkte Objekt bezeichnet hier, worauf die Handlung gerichtet ist: „${c[3]}“. „${name}“ ist das Subjekt und „${v[7]}“ das Verb.`];});
  add100(out,'en','conditional-would',3,i=>{const v=verbs[i],answer='he would '+v[6];return [`Ergänze ausdrücklich mit „would + Infinitiv“ für eine hypothetische Situation: “If he could, ___.” (Verb: ${v[6]})`,answer,['he would '+v[7],'he will '+v[6],'he has '+v[9]],`Die verlangte Konstruktion besteht aus „would“ und dem Infinitiv ohne „to“. Für „${v[6]}“ ist daher „${answer}“ richtig; ein -s am Vollverb entfällt nach „would“.`];});
  const ids=new Set(),prompts=new Set();
  for(const q of out){
    const key=q.prompt.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    if(ids.has(q.id)||prompts.has(key)||new Set(q.answers).size!==4||q.answers.length!==4)throw Error('Duplicate or malformed language exercise: '+q.id);
    ids.add(q.id);prompts.add(key);
  }
  if(out.length!==4000)throw Error('Incomplete language expansion: '+out.length);
  return out;
}
