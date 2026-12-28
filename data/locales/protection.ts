import { LOCALES } from './routes'
import type { Locale } from './routes'

// What the calculators say about GoMining's reward protection (utils/rewardProtection.ts), in every language. The
// name of the setting is the app's own in each language (rewardsSettings.rewardProtection.title in its strings).
export interface ProtectionCopy {
  title: string
  // Maintenance and reward per day, already formatted.
  body: (maintenance: string, reward: string) => string
  breakeven: (efficiency: string) => string
  breakevenNone: string
  off: string
  offOnly: string
  sources: string
  docs: string
  app: string
  // Homepage results: the protection-off margin, its period and its annual ROI.
  offFigures: (loss: string, period: string, roi: string) => string
  received: string
  // Returning view: the day's shortfall.
  returningProtected: (shortfall: string) => string
  // Upgrade tables.
  added: string
  never: string
  offPayback: (days: string) => string
  tableNote: string
  upgradePayout: (sats: string, rate: string) => string
  // /rewards: the efficiency table and the breakeven at 0%, 10% and 20% off.
  margin: string
  receivedSat: string
  rewardsNote: string
  breakevens: (none: string, ten: string, twenty: string) => string
  // Maintenance and lock calculators.
  addedRow: string
  addsNothing: (date: string) => string
  addsPart: (date: string) => string
  addedHint: (date: string) => string
  // The link to the reward protection page.
  pageLink: string
}

const en: ProtectionCopy = {
  title: 'Under reward protection at this payout',
  body: (maintenance, reward) => `Maintenance of ${maintenance} a day is higher than the ${reward} reward, so GoMining pays this miner nothing for the day and charges nothing.`,
  breakeven: efficiency => `At this discount it earns again below ${efficiency} W/TH, or once the payout rises.`,
  breakevenNone: 'At this payout even the service fee is higher than the reward, so no efficiency earns at this discount until the payout rises.',
  off: 'With protection off:',
  offOnly: 'This applies only when maintenance is paid in GOMINING without reinvesting, the one setting in which GoMining lets you turn protection off.',
  sources: 'Sources:',
  docs: 'GoMining’s rewards docs',
  app: 'the GoMining app’s wording',
  offFigures: (loss, period, roi) => `${loss} / ${period} · annual ROI ${roi}`,
  received: 'Received under reward protection: nothing, and nothing charged',
  returningProtected: shortfall => `Maintenance was ${shortfall} more than the reward, so GoMining paid nothing and charged nothing. With protection off, the day would have cost ${shortfall}.`,
  added: 'Adds / day',
  never: 'Never at this payout',
  offPayback: days => `${days} with protection off`,
  tableNote: 'Adds / day is what the upgrade adds to the payout this miner receives under GoMining’s reward protection, at this payout, and payback divides the cost by it. While the miner is protected, an upgrade adds only what lifts its payout above zero. The second payback line, with protection off, divides the cost by the fee saving and applies only when maintenance is paid in GOMINING without reinvesting.',
  upgradePayout: (sats, rate) => `Payout ${sats} sat/TH at ${rate} BTC`,
  margin: 'Margin / day',
  receivedSat: 'Received sat',
  rewardsNote: 'A row whose maintenance is higher than the payout receives 0 sat under GoMining’s reward protection: no payout and no charge. Its margin is the shortfall, which only a miner with protection off pays, when maintenance is paid in GOMINING without reinvesting.',
  breakevens: (none, ten, twenty) => `At this payout a miner earns below ${none} W/TH with no discount, ${ten} W/TH at 10% off and ${twenty} W/TH at 20% off. Above that it is under reward protection and receives 0 sat.`,
  addedRow: 'Adds to what you receive',
  addsNothing: date => `At the payout of ${date} this miner is under reward protection with and without the discount: maintenance stays higher than the reward, so the discount adds nothing to what it receives until the payout rises.`,
  addsPart: date => `Without the discount this miner would be under reward protection at the payout of ${date}, so the discount adds only what lifts its payout above zero.`,
  addedHint: date => `What you receive with the discount minus what you receive without it, under GoMining’s reward protection at the payout of ${date}. With protection off, the discount adds the full saving.`,
  pageLink: 'Why no reward, and when this miner earns again'
}

const de: ProtectionCopy = {
  title: 'Belohnungsschutz bei dieser Auszahlung aktiv',
  body: (maintenance, reward) => `Die Wartung von ${maintenance} pro Tag ist höher als die Belohnung von ${reward}. GoMining zahlt diesem Miner für den Tag deshalb nichts aus und berechnet auch nichts.`,
  breakeven: efficiency => `Mit diesem Rabatt bringt er wieder Ertrag unter ${efficiency} W/TH oder sobald die Auszahlung steigt.`,
  breakevenNone: 'Bei dieser Auszahlung ist schon die Servicegebühr höher als die Belohnung. Mit diesem Rabatt bringt deshalb keine Effizienz Ertrag, bis die Auszahlung steigt.',
  off: 'Ohne Belohnungsschutz:',
  offOnly: 'Das gilt nur, wenn die Wartung in GOMINING ohne Reinvestition bezahlt wird. Nur dann lässt GoMining den Schutz abschalten.',
  sources: 'Quellen:',
  docs: 'GoMining-Doku zu Belohnungen',
  app: 'Texte der GoMining-App',
  offFigures: (loss, period, roi) => `${loss} / ${period} · Jahresrendite ${roi}`,
  received: 'Erhalten mit Belohnungsschutz: nichts, und nichts berechnet',
  returningProtected: shortfall => `Die Wartung war ${shortfall} höher als die Belohnung. GoMining hat deshalb nichts ausgezahlt und nichts berechnet. Ohne Schutz hätte der Tag ${shortfall} gekostet.`,
  added: 'Mehr erhalten / Tag',
  never: 'Nie bei dieser Auszahlung',
  offPayback: days => `${days} ohne Schutz`,
  tableNote: '„Mehr erhalten / Tag“ ist das, was das Upgrade bei dieser Auszahlung zu dem Betrag hinzufügt, den der Miner mit GoMinings Belohnungsschutz erhält. Die Amortisationszeit teilt die Kosten durch diesen Wert. Solange der Schutz greift, zählt nur der Teil, der die Auszahlung über null hebt. Die zweite Zeile der Amortisation, ohne Schutz, teilt die Kosten durch die Gebührenersparnis. Sie gilt nur, wenn die Wartung in GOMINING ohne Reinvestition bezahlt wird.',
  upgradePayout: (sats, rate) => `Auszahlung ${sats} sat/TH bei ${rate} BTC`,
  margin: 'Marge / Tag',
  receivedSat: 'Erhalten (sat)',
  rewardsNote: 'Eine Zeile, deren Wartung höher ist als die Auszahlung, erhält mit GoMinings Belohnungsschutz 0 sat: keine Auszahlung und keine Belastung. Ihre Marge ist der Fehlbetrag. Den zahlt nur ein Miner ohne Schutz, wenn die Wartung in GOMINING ohne Reinvestition bezahlt wird.',
  breakevens: (none, ten, twenty) => `Bei dieser Auszahlung bringt ein Miner Ertrag unter ${none} W/TH ohne Rabatt, unter ${ten} W/TH mit 10 % Rabatt und unter ${twenty} W/TH mit 20 % Rabatt. Darüber greift der Belohnungsschutz, und er erhält 0 sat.`,
  addedRow: 'Mehr erhalten',
  addsNothing: date => `Bei der Auszahlung vom ${date} greift für diesen Miner mit und ohne Rabatt der Belohnungsschutz: Die Wartung bleibt höher als die Belohnung. Der Rabatt erhöht den erhaltenen Betrag deshalb nicht, bis die Auszahlung steigt.`,
  addsPart: date => `Ohne Rabatt griffe bei der Auszahlung vom ${date} der Belohnungsschutz. Der Rabatt bringt deshalb nur den Teil, der die Auszahlung über null hebt.`,
  addedHint: date => `Erhaltener Betrag mit Rabatt minus erhaltener Betrag ohne Rabatt, mit GoMinings Belohnungsschutz bei der Auszahlung vom ${date}. Ohne Schutz bringt der Rabatt die volle Ersparnis.`,
  pageLink: 'Warum keine Belohnung, und ab wann dieser Miner wieder Ertrag bringt'
}

const es: ProtectionCopy = {
  title: 'Protección de recompensa activa con este pago',
  body: (maintenance, reward) => `El mantenimiento de ${maintenance} al día supera la recompensa de ${reward}, así que GoMining no le paga nada a este minero ese día y tampoco le cobra nada.`,
  breakeven: efficiency => `Con este descuento vuelve a ganar por debajo de ${efficiency} W/TH o cuando suba el pago.`,
  breakevenNone: 'Con este pago, incluso la tarifa de servicio supera la recompensa, así que ninguna eficiencia gana con este descuento hasta que suba el pago.',
  off: 'Sin protección:',
  offOnly: 'Solo se aplica si pagas el mantenimiento en GOMINING sin reinvertir, el único caso en que GoMining permite desactivar la protección.',
  sources: 'Fuentes:',
  docs: 'documentación de recompensas de GoMining',
  app: 'textos de la app de GoMining',
  offFigures: (loss, period, roi) => `${loss} / ${period} · ROI anual ${roi}`,
  received: 'Recibido con la protección de recompensa: nada, y sin cargos',
  returningProtected: shortfall => `El mantenimiento superó la recompensa en ${shortfall}, así que GoMining no pagó nada ni cobró nada. Sin protección, el día habría costado ${shortfall}.`,
  added: 'Suma / día',
  never: 'Nunca con este pago',
  offPayback: days => `${days} sin protección`,
  tableNote: 'Suma / día es lo que la mejora añade al pago que recibe este minero con la protección de recompensa de GoMining, con este pago, y la recuperación divide el coste entre esa cifra. Mientras el minero está protegido, una mejora solo suma lo que eleva su pago por encima de cero. La segunda línea de recuperación, sin protección, divide el coste entre el ahorro en tarifas y solo se aplica si el mantenimiento se paga en GOMINING sin reinvertir.',
  upgradePayout: (sats, rate) => `Pago de ${sats} sat/TH con BTC a ${rate}`,
  margin: 'Margen / día',
  receivedSat: 'Recibido (sat)',
  rewardsNote: 'Una fila cuyo mantenimiento supera el pago recibe 0 sat con la protección de recompensa de GoMining: ni pago ni cargo. Su margen es el déficit, que solo paga un minero sin protección, cuando el mantenimiento se paga en GOMINING sin reinvertir.',
  breakevens: (none, ten, twenty) => `Con este pago, un minero gana por debajo de ${none} W/TH sin descuento, de ${ten} W/TH con un 10 % de descuento y de ${twenty} W/TH con un 20 %. Por encima, entra en la protección de recompensa y recibe 0 sat.`,
  addedRow: 'Suma a lo que recibes',
  addsNothing: date => `Con el pago del ${date}, este minero está bajo la protección de recompensa con y sin el descuento: el mantenimiento sigue superando la recompensa, así que el descuento no suma nada a lo que recibe hasta que suba el pago.`,
  addsPart: date => `Sin el descuento, este minero estaría bajo la protección de recompensa con el pago del ${date}, así que el descuento solo suma lo que eleva su pago por encima de cero.`,
  addedHint: date => `Lo que recibes con el descuento menos lo que recibes sin él, con la protección de recompensa de GoMining y el pago del ${date}. Sin protección, el descuento suma todo el ahorro.`,
  pageLink: 'Por qué no hay recompensa y cuándo vuelve a ganar este minero'
}

const pt: ProtectionCopy = {
  title: 'Proteção de recompensa ativa com este pagamento',
  body: (maintenance, reward) => `A manutenção de ${maintenance} por dia é maior que a recompensa de ${reward}, então a GoMining não paga nada a este minerador no dia e também não cobra nada.`,
  breakeven: efficiency => `Com este desconto, ele volta a render abaixo de ${efficiency} W/TH ou quando o pagamento subir.`,
  breakevenNone: 'Com este pagamento, até a taxa de serviço é maior que a recompensa, então nenhuma eficiência rende com este desconto até o pagamento subir.',
  off: 'Sem proteção:',
  offOnly: 'Vale só quando a manutenção é paga em GOMINING sem reinvestir, o único caso em que a GoMining permite desligar a proteção.',
  sources: 'Fontes:',
  docs: 'documentação de recompensas da GoMining',
  app: 'textos do app da GoMining',
  offFigures: (loss, period, roi) => `${loss} / ${period} · ROI anual ${roi}`,
  received: 'Recebido com a proteção de recompensa: nada, e nada cobrado',
  returningProtected: shortfall => `A manutenção foi ${shortfall} maior que a recompensa, então a GoMining não pagou nem cobrou nada. Sem proteção, o dia teria custado ${shortfall}.`,
  added: 'Acrescenta / dia',
  never: 'Nunca com este pagamento',
  offPayback: days => `${days} sem proteção`,
  tableNote: 'Acrescenta / dia é o que a melhoria soma ao pagamento que este minerador recebe com a proteção de recompensa da GoMining, com este pagamento, e o retorno divide o custo por esse valor. Enquanto o minerador está protegido, uma melhoria só soma o que eleva o pagamento acima de zero. A segunda linha do retorno, sem proteção, divide o custo pela economia nas taxas e vale só quando a manutenção é paga em GOMINING sem reinvestir.',
  upgradePayout: (sats, rate) => `Pagamento de ${sats} sat/TH com o BTC a ${rate}`,
  margin: 'Margem / dia',
  receivedSat: 'Recebido (sat)',
  rewardsNote: 'Uma linha cuja manutenção é maior que o pagamento recebe 0 sat com a proteção de recompensa da GoMining: nem pagamento, nem cobrança. A margem é o déficit, que só um minerador sem proteção paga, quando a manutenção é paga em GOMINING sem reinvestir.',
  breakevens: (none, ten, twenty) => `Com este pagamento, um minerador rende abaixo de ${none} W/TH sem desconto, de ${ten} W/TH com 10% de desconto e de ${twenty} W/TH com 20%. Acima disso, fica na proteção de recompensa e recebe 0 sat.`,
  addedRow: 'Acrescenta ao que você recebe',
  addsNothing: date => `Com o pagamento de ${date}, este minerador fica na proteção de recompensa com e sem o desconto: a manutenção continua maior que a recompensa, então o desconto não acrescenta nada ao que ele recebe até o pagamento subir.`,
  addsPart: date => `Sem o desconto, este minerador ficaria na proteção de recompensa com o pagamento de ${date}, então o desconto só acrescenta o que eleva o pagamento acima de zero.`,
  addedHint: date => `O que você recebe com o desconto menos o que recebe sem ele, com a proteção de recompensa da GoMining e o pagamento de ${date}. Sem proteção, o desconto acrescenta toda a economia.`,
  pageLink: 'Por que não há recompensa e quando este minerador volta a render'
}

const fr: ProtectionCopy = {
  title: 'Protection des récompenses active à ce paiement',
  body: (maintenance, reward) => `La maintenance de ${maintenance} par jour dépasse la récompense de ${reward}\u00A0: GoMining ne verse donc rien à ce mineur pour la journée et ne prélève rien.`,
  breakeven: efficiency => `Avec cette réduction, il redevient rentable en dessous de ${efficiency}\u00A0W/TH ou quand le paiement remonte.`,
  breakevenNone: 'À ce paiement, même les frais de service dépassent la récompense\u00A0: aucune efficacité n’est rentable avec cette réduction tant que le paiement ne remonte pas.',
  off: 'Sans protection\u00A0:',
  offOnly: 'Cela ne vaut que si la maintenance est payée en GOMINING sans réinvestissement, le seul cas où GoMining permet de désactiver la protection.',
  sources: 'Sources\u00A0:',
  docs: 'documentation GoMining sur les récompenses',
  app: 'textes de l’application GoMining',
  offFigures: (loss, period, roi) => `${loss} / ${period} · ROI annuel ${roi}`,
  received: 'Reçu avec la protection des récompenses\u00A0: rien, et rien de prélevé',
  returningProtected: shortfall => `La maintenance a dépassé la récompense de ${shortfall}, GoMining n’a donc rien versé ni rien prélevé. Sans protection, la journée aurait coûté ${shortfall}.`,
  added: 'Ajout / jour',
  never: 'Jamais à ce paiement',
  offPayback: days => `${days} sans protection`,
  tableNote: 'Ajout / jour est ce que l’amélioration ajoute au paiement que ce mineur reçoit avec la protection des récompenses de GoMining, à ce paiement, et le délai de récupération divise le coût par ce montant. Tant que le mineur est protégé, une amélioration n’ajoute que ce qui fait passer son paiement au-dessus de zéro. La seconde ligne du délai, sans protection, divise le coût par l’économie de frais\u00A0; elle ne vaut que si la maintenance est payée en GOMINING sans réinvestissement.',
  upgradePayout: (sats, rate) => `Paiement de ${sats}\u00A0sat/TH avec un BTC à ${rate}`,
  margin: 'Marge / jour',
  receivedSat: 'Reçu (sat)',
  rewardsNote: 'Une ligne dont la maintenance dépasse le paiement reçoit 0\u00A0sat avec la protection des récompenses de GoMining\u00A0: ni paiement ni prélèvement. Sa marge est le manque, que seul un mineur sans protection paie, quand la maintenance est payée en GOMINING sans réinvestissement.',
  breakevens: (none, ten, twenty) => `À ce paiement, un mineur est rentable en dessous de ${none}\u00A0W/TH sans réduction, de ${ten}\u00A0W/TH avec 10\u00A0% de réduction et de ${twenty}\u00A0W/TH avec 20\u00A0%. Au-delà, la protection des récompenses s’applique et il reçoit 0\u00A0sat.`,
  addedRow: 'Ajout à ce que vous recevez',
  addsNothing: date => `Au paiement du ${date}, la protection des récompenses s’applique à ce mineur avec et sans la réduction\u00A0: la maintenance reste supérieure à la récompense, la réduction n’ajoute donc rien à ce qu’il reçoit tant que le paiement ne remonte pas.`,
  addsPart: date => `Sans la réduction, la protection des récompenses s’appliquerait à ce mineur au paiement du ${date}\u00A0: la réduction n’ajoute donc que ce qui fait passer son paiement au-dessus de zéro.`,
  addedHint: date => `Ce que vous recevez avec la réduction moins ce que vous recevez sans elle, avec la protection des récompenses de GoMining au paiement du ${date}. Sans protection, la réduction ajoute toute l’économie.`,
  pageLink: 'Pourquoi aucune récompense, et quand ce mineur redevient rentable'
}

const it: ProtectionCopy = {
  title: 'Protezione del premio attiva con questo pagamento',
  body: (maintenance, reward) => `La manutenzione di ${maintenance} al giorno supera la ricompensa di ${reward}, quindi GoMining non paga nulla a questo miner per la giornata e non addebita nulla.`,
  breakeven: efficiency => `Con questo sconto torna a guadagnare sotto ${efficiency} W/TH o quando il pagamento sale.`,
  breakevenNone: 'Con questo pagamento anche il costo del servizio supera la ricompensa, quindi nessuna efficienza guadagna con questo sconto finché il pagamento non sale.',
  off: 'Senza protezione:',
  offOnly: 'Vale solo se la manutenzione è pagata in GOMINING senza reinvestire, l’unico caso in cui GoMining consente di disattivare la protezione.',
  sources: 'Fonti:',
  docs: 'documentazione GoMining sulle ricompense',
  app: 'testi dell’app GoMining',
  offFigures: (loss, period, roi) => `${loss} / ${period} · ROI annuo ${roi}`,
  received: 'Ricevuto con la protezione del premio: nulla, e nulla addebitato',
  returningProtected: shortfall => `La manutenzione ha superato la ricompensa di ${shortfall}, quindi GoMining non ha pagato né addebitato nulla. Senza protezione, la giornata sarebbe costata ${shortfall}.`,
  added: 'Aggiunge / giorno',
  never: 'Mai con questo pagamento',
  offPayback: days => `${days} senza protezione`,
  tableNote: 'Aggiunge / giorno è quanto l’upgrade aggiunge al pagamento che questo miner riceve con la protezione del premio di GoMining, con questo pagamento, e il tempo di recupero divide il costo per questo valore. Finché il miner è protetto, un upgrade aggiunge solo ciò che porta il pagamento sopra lo zero. La seconda riga del recupero, senza protezione, divide il costo per il risparmio sui costi e vale solo se la manutenzione è pagata in GOMINING senza reinvestire.',
  upgradePayout: (sats, rate) => `Pagamento di ${sats} sat/TH con BTC a ${rate}`,
  margin: 'Margine / giorno',
  receivedSat: 'Ricevuto (sat)',
  rewardsNote: 'Una riga la cui manutenzione supera il pagamento riceve 0 sat con la protezione del premio di GoMining: né pagamento né addebito. Il suo margine è l’ammanco, che paga solo un miner senza protezione, quando la manutenzione è pagata in GOMINING senza reinvestire.',
  breakevens: (none, ten, twenty) => `Con questo pagamento un miner guadagna sotto ${none} W/TH senza sconto, sotto ${ten} W/TH con il 10% di sconto e sotto ${twenty} W/TH con il 20%. Oltre, scatta la protezione del premio e riceve 0 sat.`,
  addedRow: 'Aggiunge a ciò che ricevi',
  addsNothing: date => `Con il pagamento del ${date} questo miner è sotto la protezione del premio con e senza lo sconto: la manutenzione resta superiore alla ricompensa, quindi lo sconto non aggiunge nulla a ciò che riceve finché il pagamento non sale.`,
  addsPart: date => `Senza lo sconto questo miner sarebbe sotto la protezione del premio con il pagamento del ${date}, quindi lo sconto aggiunge solo ciò che porta il pagamento sopra lo zero.`,
  addedHint: date => `Ciò che ricevi con lo sconto meno ciò che ricevi senza, con la protezione del premio di GoMining e il pagamento del ${date}. Senza protezione, lo sconto aggiunge tutto il risparmio.`,
  pageLink: 'Perché nessuna ricompensa, e quando questo miner torna a guadagnare'
}

const pl: ProtectionCopy = {
  title: 'Przy tej wypłacie działa ochrona nagród',
  body: (maintenance, reward) => `Utrzymanie za ${maintenance} dziennie przewyższa nagrodę ${reward}, więc GoMining nic tej koparce za ten dzień nie wypłaca i nic nie pobiera.`,
  breakeven: efficiency => `Przy tej zniżce znów zarabia poniżej ${efficiency} W/TH albo gdy wypłata wzrośnie.`,
  breakevenNone: 'Przy tej wypłacie nawet opłata serwisowa przewyższa nagrodę, więc przy tej zniżce żadna efektywność nie zarabia, dopóki wypłata nie wzrośnie.',
  off: 'Bez ochrony:',
  offOnly: 'Dotyczy to tylko opłacania utrzymania w GOMINING bez reinwestycji. Tylko wtedy GoMining pozwala wyłączyć ochronę.',
  sources: 'Źródła:',
  docs: 'dokumentacja GoMining o nagrodach',
  app: 'teksty aplikacji GoMining',
  offFigures: (loss, period, roi) => `${loss} / ${period} · roczny ROI ${roi}`,
  received: 'Otrzymano przy ochronie nagród: nic, i nic nie pobrano',
  returningProtected: shortfall => `Utrzymanie było o ${shortfall} wyższe niż nagroda, więc GoMining nic nie wypłaciło i nic nie pobrało. Bez ochrony ten dzień kosztowałby ${shortfall}.`,
  added: 'Dodaje / dzień',
  never: 'Nigdy przy tej wypłacie',
  offPayback: days => `${days} bez ochrony`,
  tableNote: 'Dodaje / dzień to kwota, o jaką ulepszenie zwiększa wypłatę otrzymywaną przez koparkę przy ochronie nagród GoMining i tej wypłacie. Czas zwrotu dzieli koszt przez tę kwotę. Dopóki działa ochrona, ulepszenie dodaje tylko to, co podnosi wypłatę ponad zero. Druga linia czasu zwrotu, bez ochrony, dzieli koszt przez oszczędność na opłatach i dotyczy tylko opłacania utrzymania w GOMINING bez reinwestycji.',
  upgradePayout: (sats, rate) => `Wypłata ${sats} sat/TH przy kursie BTC ${rate}`,
  margin: 'Marża / dzień',
  receivedSat: 'Otrzymano (sat)',
  rewardsNote: 'Wiersz, w którym utrzymanie przewyższa wypłatę, otrzymuje 0 sat przy ochronie nagród GoMining: bez wypłaty i bez opłaty. Jego marża to niedobór, który płaci tylko koparka bez ochrony, gdy utrzymanie jest opłacane w GOMINING bez reinwestycji.',
  breakevens: (none, ten, twenty) => `Przy tej wypłacie koparka zarabia poniżej ${none} W/TH bez zniżki, poniżej ${ten} W/TH przy 10% zniżki i poniżej ${twenty} W/TH przy 20%. Powyżej działa ochrona nagród i otrzymuje 0 sat.`,
  addedRow: 'Dodaje do tego, co otrzymujesz',
  addsNothing: date => `Przy wypłacie z ${date} ta koparka jest objęta ochroną nagród ze zniżką i bez niej: utrzymanie wciąż przewyższa nagrodę, więc zniżka nic nie dodaje do otrzymywanej kwoty, dopóki wypłata nie wzrośnie.`,
  addsPart: date => `Bez zniżki ta koparka byłaby objęta ochroną nagród przy wypłacie z ${date}, więc zniżka dodaje tylko to, co podnosi wypłatę ponad zero.`,
  addedHint: date => `Kwota otrzymywana ze zniżką minus kwota otrzymywana bez niej, przy ochronie nagród GoMining i wypłacie z ${date}. Bez ochrony zniżka dodaje całą oszczędność.`,
  pageLink: 'Dlaczego brak nagrody i kiedy ta koparka znów zarobi'
}

export const protectionCopy: Record<Locale, ProtectionCopy> = { en, de, es, pt, fr, it, pl }

// GoMining's rewards docs in the visitor's language (Polish has none) and the app's strings in it, which name the
// setting and say what it does: rewardsSettings.rewardProtection.desc.
const DOCS_PATHS: Record<Locale, string> = { en: 'en', de: 'de', es: 'es', pt: 'pt-BR', fr: 'fr', it: 'it', pl: 'en' }

export function protectionSources (locale: Locale) {
  const tag = LOCALES[locale].tag
  return {
    docs: { href: `https://docs.gomining.com/${DOCS_PATHS[locale]}/product/miners/rewards`, hreflang: DOCS_PATHS[locale] === 'en' ? 'en' : tag },
    app: { href: `https://app.gomining.com/assets/i18n/${locale}.json`, hreflang: tag }
  }
}
