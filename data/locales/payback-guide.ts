import { GOMINING_DOCS } from '../faq'
import type { FaqItem } from '../faq'

export const GOMINING_TERMS = 'https://gomining.com/terms'

const englishFaq: FaqItem[] = [
  {
    id: 'legit',
    question: 'Is GoMining legit?',
    answer: [{
      paragraph: [
        'GoMining identifies BMINE (BVI) Limited as the issuer of its digital miners. Its terms describe a miner as an entitlement to a specified amount of Bitcoin mining capacity. The payout figures on this page come from GoMining itself. ',
        { text: 'GoMining terms, sections 2 and 37', href: GOMINING_TERMS }
      ]
    }]
  },
  {
    id: 'withdraw-btc',
    question: 'Can you withdraw GoMining rewards?',
    answer: [{
      paragraph: [
        'GoMining says a BTC withdrawal to an external wallet requires identity verification and at least one miner created directly on the platform. You confirm the withdrawal with two-factor authentication. The fee varies and is shown before you confirm. ',
        { text: 'GoMining BTC withdrawal rules', href: GOMINING_DOCS.rewards }
      ]
    }]
  },
  {
    id: 'reward-change',
    question: 'Why can GoMining rewards go down?',
    answer: [{
      paragraph: [
        'Higher Bitcoin mining difficulty can reduce the pool reward per TH in satoshis. A lower Bitcoin price reduces the dollar value of the same satoshi payout, leaving less after dollar-denominated fees. ',
        { text: 'GoMining guide to rewards and fees', href: GOMINING_DOCS.about }
      ]
    }]
  }
]

const germanFaq: FaqItem[] = [
  {
    id: 'legit',
    question: 'Was lässt sich aus GoMining-Erfahrungen ableiten?',
    answer: [{
      paragraph: [
        'Wie viel bei einem Miner übrig bleibt, hängt unter anderem vom Kaufzeitpunkt, von der Effizienz des Miners und von den jeweiligen Rabatten ab. Die hier gezeigten Auszahlungen stammen von GoMining. Zusammen mit den Gebühren und Minerpreisen zeigen sie, unter welchen Annahmen sich der Kauf rechnen könnte. GoMining nennt BMINE (BVI) Limited als Herausgeber der digitalen Miner und beschreibt sie als Anspruch auf eine bestimmte Bitcoin-Mining-Leistung. ',
        { text: 'GoMining-Nutzungsbedingungen, Abschnitte 2 und 37', href: GOMINING_TERMS }
      ]
    }]
  },
  {
    id: 'withdraw-btc',
    question: 'Kann ich meine GoMining-Erträge auszahlen lassen?',
    answer: [{
      paragraph: [
        'Für eine BTC-Auszahlung an eine externe Wallet verlangt GoMining eine Identitätsprüfung und mindestens einen Miner, den du direkt auf der Plattform erstellt hast. Die Auszahlung bestätigst du per Zwei-Faktor-Authentifizierung. Die Gebühr kann sich ändern. GoMining zeigt sie vor der Bestätigung an. ',
        { text: 'GoMining-Dokumentation zur BTC-Auszahlung', href: GOMINING_DOCS.rewards }
      ]
    }]
  },
  {
    id: 'reward-change',
    question: 'Warum können die Mining-Erträge sinken?',
    answer: [{
      paragraph: [
        'Eine höhere Mining-Schwierigkeit kann den Pool-Ertrag pro TH in Satoshis senken. Fällt der Bitcoin-Kurs, ist dieselbe Anzahl Satoshis weniger US-Dollar wert. Dadurch bleibt nach den in US-Dollar berechneten Gebühren weniger übrig. ',
        { text: 'GoMining-Dokumentation zu Auszahlungen und Gebühren', href: GOMINING_DOCS.about }
      ]
    }]
  }
]

const en = {
  title: 'Is GoMining worth it? Payback, fees and reward history',
  description: 'Compare GoMining miners by efficiency and budget using the latest reported payout, fees and prices. See how rewards have changed and what it takes to break even.',
  headingBefore: 'Is ',
  headingAfter: ' worth it?',
  intro: 'A digital miner pays back when its Bitcoin rewards after fees add up to the purchase price. Compare GoMining’s latest reported payout with the cost of buying and running a miner.',
  market: {
    title: 'Latest market reading',
    payoutDate: 'Payout dated',
    updated: 'Market data last updated',
    saved: 'The live market feed is unavailable. These estimates use the saved reading dated above.',
    unavailable: 'The GoMining market reading is unavailable. Payback and fee estimates appear when the reading is available.',
    gross: 'Gross pool reward per TH per day',
    btcRate: (reward: string, price: string) => `${reward} at GoMining’s rate of ${price} per BTC`,
    electricity: 'Electricity rate',
    service: 'Service fee',
    serviceUnit: '/ TH / day',
    none: 'At these rates, full maintenance fees leave no BTC payout at any efficiency shown.',
    positive: (positive: number, total: number) => `At these rates, ${positive} of ${total} efficiencies earn a positive BTC payout before discounts.`,
    source: 'GoMining market data used here'
  },
  payback: {
    title: 'Payback by budget and efficiency',
    intro: 'Each example uses the largest whole-TH size that fits the budget at that efficiency. The calculator uses GoMining’s primary-market prices and estimates unlisted combinations from its price tiers and valuation rates.',
    sources: 'Prices, inputs and formulas',
    efficiency: 'Efficiency',
    noPayback: 'No payback',
    days: (days: string) => `${days} days`,
    belowOne: 'Below 1 TH',
    formula: 'Payback divides the modeled purchase price by the daily payout after full maintenance fees. The NFT calculator uses the same formula when you enter the same payout, BTC rate and discount. Payback assumes those rates stay fixed and uses only the amount spent on the miner. Figures are rounded for display.'
  },
  fees: {
    title: 'What the fees take',
    intro: 'In Mining Mode, each TH earns the pool rate shown above. Daily electricity per TH is the kWh rate times W/TH times 24 hours, divided by 1,000. GoMining adds a service fee per TH. The table shows daily USD amounts for 1 TH before discounts. A day when fees use up the reward pays zero.',
    formulas: 'GoMining fee formulas',
    payoutFaq: 'GoMining payout FAQ',
    electricity: 'Electricity',
    total: 'Total fees',
    net: 'Net payout'
  },
  trend: {
    title: 'How the reward per TH has changed',
    intro: 'Gross pool reward before fees. The USD amounts use GoMining’s BTC rate for each payout date.',
    payoutDate: 'Payout date (UTC)',
    change: 'Change',
    archived: 'The last archived reading is dated',
    later: 'The later figure comes from the market reading above.',
    missing: 'Missing payout dates (UTC)',
    within: 'Within the archive',
    after: 'After the archive',
    through: ' to ',
    unavailable: 'A change needs two different payout dates. Too few are available to compare here right now.',
    rewards: 'Daily GoMining reward history',
    source: 'Recorded payout data'
  },
  risk: {
    title: 'What has to hold for payback?',
    exceeds: 'Rewards have to exceed fees.',
    threshold: (efficiency: number, fees: string) => `At ${efficiency} W/TH, the gross reward has to exceed ${fees} per TH per day at the shown rates before discounts.`,
    discounts: 'A lower BTC price or smaller pool payout makes that harder. Account discounts reduce maintenance while they apply.',
    discountDocs: 'GoMining maintenance and discounts',
    lasts: 'The surplus has to last.',
    costs: 'Longer payback periods give mining difficulty, exchange rates and fees more time to change. The estimates cover the miner price and daily maintenance. Any upgrades, reinvestment, taxes and costs to pay or withdraw are separate from the examples.',
    resale: 'Resale depends on a buyer.',
    resaleDetails: 'Payback here comes from mining rewards alone. GoMining’s terms set rules for which miners can be listed, and a sale depends on a buyer at the listed price.',
    terms: 'GoMining terms, section 8.7'
  },
  check: {
    title: 'Check your own numbers',
    intro: 'Use the Investment calculator to enter a budget and fee discount. For a miner you already own, select the NFT calculator and enter its TH, W/TH and discount. Both use the Bitcoin price and the reward per TH fields at the top of the calculator page, so you can try different values for either.',
    calculator: 'Open the calculators'
  },
  faq: englishFaq
}

const de: typeof en = {
  title: 'Lohnt sich GoMining? Amortisation, Gebühren und Erträge',
  description: 'Vergleiche GoMining-Miner nach Budget und Effizienz. Die gemeldeten Mining-Erträge, Gebühren und Preise zeigen, wann sich ein Miner unter diesen Annahmen amortisiert.',
  headingBefore: 'Lohnt sich ',
  headingAfter: '?',
  intro: 'Ein digitaler Miner hat sich amortisiert, sobald seine Bitcoin-Erträge nach Gebühren den Kaufpreis decken. Mit den von GoMining gemeldeten Erträgen und den Kosten für Kauf und Betrieb kannst du abschätzen, wie lange das dauern würde. Alle Geldbeträge sind in US-Dollar (USD) angegeben.',
  market: {
    title: 'Letzter verfügbarer Datenstand',
    payoutDate: 'Auszahlung vom',
    updated: 'Marktdaten zuletzt aktualisiert am',
    saved: 'Die Live-Daten sind derzeit nicht verfügbar. Die Schätzungen beruhen auf dem oben datierten gespeicherten Stand.',
    unavailable: 'Die GoMining-Marktdaten sind derzeit nicht verfügbar. Sobald sie wieder vorliegen, erscheinen hier die Schätzungen zu Amortisation und Gebühren.',
    gross: 'Bruttoertrag des Pools pro TH und Tag',
    btcRate: (reward, price) => `${reward} bei einem GoMining-Kurs von ${price} pro BTC`,
    electricity: 'Strompreis',
    service: 'Servicegebühr',
    serviceUnit: '/ TH / Tag',
    none: 'Zu diesen Sätzen bleibt bei keiner der gezeigten Effizienzstufen ein BTC-Ertrag nach Abzug der vollen Wartungsgebühren übrig.',
    positive: (positive, total) => `Zu diesen Sätzen bleibt bei ${positive} von ${total} Effizienzstufen auch ohne Rabatt ein BTC-Ertrag übrig.`,
    source: 'Verwendete GoMining-Marktdaten'
  },
  payback: {
    title: 'Amortisation nach Budget und Effizienz',
    intro: 'Jedes Beispiel zeigt die größte Miner-Leistung in ganzen TH, die bei der jeweiligen Effizienz ins Budget passt. Grundlage sind die Preise auf dem GoMining-Primärmarkt. Für Kombinationen ohne Angebot schätzt der Rechner den Preis anhand der Preisstufen und Bewertungsfaktoren.',
    sources: 'Preise, Eingabewerte und Formeln',
    efficiency: 'Effizienz',
    noPayback: 'Keine Amortisation',
    days: days => `${days} Tage`,
    belowOne: 'Unter 1 TH',
    formula: 'Die Amortisationszeit ergibt sich aus dem Kaufpreis geteilt durch den täglichen Ertrag nach Abzug der vollen Wartungsgebühren. Der NFT-Rechner verwendet bei gleichem Pool-Ertrag, BTC-Kurs und Rabatt dieselbe Formel. Die Beispiele gehen von gleichbleibenden Werten aus. Die angezeigten Zahlen sind gerundet.'
  },
  fees: {
    title: 'Wie viel Strom und Service kosten',
    intro: 'Im Mining-Modus gilt pro TH der oben gezeigte Pool-Ertrag. Für die täglichen Stromkosten pro TH wird der Strompreis pro kWh mit dem Verbrauch in W/TH und mit 24 Stunden multipliziert und durch 1.000 geteilt. Dazu kommt die Servicegebühr pro TH. Die Tabelle zeigt Tageswerte für 1 TH in USD ohne Rabatt. Wenn die Gebühren den gesamten Ertrag aufzehren, beträgt die Auszahlung für diesen Tag null.',
    formulas: 'GoMining-Formeln für Gebühren',
    payoutFaq: 'GoMining-FAQ zu Auszahlungen',
    electricity: 'Strom',
    total: 'Gebühren',
    net: 'Nettoertrag'
  },
  trend: {
    title: 'Wie sich der Ertrag pro TH verändert hat',
    intro: 'Gezeigt wird der Bruttoertrag des Pools vor Gebühren. Die USD-Beträge beruhen auf dem GoMining-Bitcoin-Kurs am jeweiligen Auszahlungstag.',
    payoutDate: 'Auszahlung (UTC)',
    change: 'Änderung',
    archived: 'Der letzte archivierte Wert stammt vom',
    later: 'Der neuere Wert stammt aus dem oben gezeigten Datenstand.',
    missing: 'Fehlende Auszahlungstage (UTC)',
    within: 'Im Archiv',
    after: 'Nach dem letzten Archiveintrag',
    through: ' bis ',
    unavailable: 'Für einen Vergleich braucht es zwei verschiedene Auszahlungstage. Derzeit liegen dafür zu wenige Daten vor.',
    rewards: 'Verlauf der täglichen GoMining-Auszahlungen',
    source: 'Aufgezeichnete Auszahlungsdaten'
  },
  risk: {
    title: 'Wann kann sich der Kauf rechnen?',
    exceeds: 'Die Erträge müssen höher sein als die Gebühren.',
    threshold: (efficiency, fees) => `Bei ${efficiency} W/TH muss der Bruttoertrag zu den gezeigten Sätzen über ${fees} pro TH und Tag liegen, damit ohne Rabatt etwas übrig bleibt.`,
    discounts: 'Ein niedrigerer Bitcoin-Kurs oder ein geringerer Pool-Ertrag erschwert das. Rabatte senken die Wartungsgebühren, solange sie gelten.',
    discountDocs: 'GoMining-Dokumentation zu Wartung und Rabatten',
    lasts: 'Der Überschuss muss lange genug anhalten.',
    costs: 'Je länger die Amortisation dauert, desto mehr Zeit bleibt für Änderungen der Mining-Schwierigkeit, des Bitcoin-Kurses oder der Gebühren. Die Schätzungen rechnen mit dem Kaufpreis und den täglichen Wartungsgebühren. Upgrades, Reinvestitionen, Steuern sowie Kosten für Zahlung und Auszahlung kommen gegebenenfalls hinzu.',
    resale: 'Ein Wiederverkauf setzt einen Käufer voraus.',
    resaleDetails: 'Die Beispiele berechnen die Amortisation allein aus den Mining-Erträgen. Welche Miner du zum Verkauf anbieten darfst, steht in den Nutzungsbedingungen von GoMining.',
    terms: 'GoMining-Nutzungsbedingungen, Abschnitt 8.7'
  },
  check: {
    title: 'Rechne mit deinen eigenen Zahlen',
    intro: 'Gib im Investitionsrechner dein Budget und deinen Rabatt auf die Wartungsgebühren ein. Für einen Miner, den du bereits besitzt, wähle den NFT-Rechner und gib TH, W/TH und Rabatt ein. Den Bitcoin-Kurs und den täglichen Mining-Ertrag pro TH kannst du oben auf der Rechnerseite für beide Rechner ändern.',
    calculator: 'Zu den GoMining-Rechnern'
  },
  faq: germanFaq
}

export const paybackGuide = { en, de }
