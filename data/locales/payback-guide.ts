import { GOMINING_DOCS } from '../faq'
import type { FaqItem } from '../faq'
import { SITE_URL } from '../site'
import { LOCALES, WITHDRAWAL_PATHS } from './routes'

const GOMINING_TERMS = 'https://gomining.com/terms'
const frenchSources = {
  about: 'https://docs.gomining.com/fr/product/miners/about',
  maintenance: 'https://docs.gomining.com/fr/product/miners/maintenance-fees-and-discounts',
  rewards: 'https://docs.gomining.com/fr/product/miners/rewards',
  faq: 'https://gomining.com/fr/faq',
  terms: 'https://gomining.com/fr/terms-eu'
}
const italianSources = {
  about: 'https://docs.gomining.com/it/product/miners/about',
  maintenance: 'https://docs.gomining.com/it/product/miners/maintenance-fees-and-discounts',
  rewards: 'https://docs.gomining.com/it/product/miners/rewards',
  faq: 'https://gomining.com/it/faq',
  terms: 'https://gomining.com/it/terms-eu'
}
const polishSources = {
  ...GOMINING_DOCS,
  faq: 'https://gomining.com/en/faq',
  terms: 'https://gomining.com/terms-eu'
}

export const paybackSources = {
  en: { ...GOMINING_DOCS, faq: 'https://gomining.com/faq', terms: GOMINING_TERMS },
  fr: frenchSources,
  it: italianSources,
  pl: polishSources
}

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
    }, {
      paragraph: [
        'How many days your miner takes to reach the withdrawal minimum, and what the fee costs it: ',
        { text: 'GoMining BTC withdrawal calculator', href: `${SITE_URL}${WITHDRAWAL_PATHS.en}`, hreflang: 'en' }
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
    }, {
      paragraph: [
        'Wie viele Tage dein Miner bis zum Auszahlungsminimum braucht und was ihn die Gebühr kostet: ',
        { text: 'GoMining BTC-Auszahlungsrechner', href: `${SITE_URL}${WITHDRAWAL_PATHS.de}`, hreflang: LOCALES.de.tag }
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

const spanishFaq: FaqItem[] = [
  {
    id: 'legit',
    question: '¿Qué compras al adquirir un minero digital de GoMining?',
    answer: [{
      paragraph: [
        'Según las condiciones de GoMining, BMINE (BVI) Limited emite los mineros digitales. Cada minero da derecho a una capacidad determinada de minado de Bitcoin. Los pagos que mostramos proceden de GoMining y permiten comprobar cuánto habría quedado tras descontar las tarifas de cada ejemplo. ',
        { text: 'Condiciones de GoMining, apartados 2 y 37', href: GOMINING_TERMS }
      ]
    }]
  },
  {
    id: 'withdraw-btc',
    question: '¿Puedo retirar mis recompensas de GoMining?',
    answer: [{
      paragraph: [
        'Para retirar BTC a un monedero externo, GoMining exige verificar tu identidad y tener al menos un minero creado directamente en la plataforma. El retiro se confirma con la autenticación de dos factores. La comisión es variable y aparece en pantalla antes de confirmar. ',
        { text: 'Requisitos de GoMining para retirar BTC', href: GOMINING_DOCS.rewards }
      ]
    }, {
      paragraph: [
        'Cuántos días tarda tu minero en llegar al mínimo de retiro y cuánto le cuesta la comisión: ',
        { text: 'calculadora de retiro de BTC de GoMining', href: `${SITE_URL}${WITHDRAWAL_PATHS.es}`, hreflang: LOCALES.es.tag }
      ]
    }]
  },
  {
    id: 'reward-change',
    question: '¿Por qué pueden bajar las recompensas de minado?',
    answer: [{
      paragraph: [
        'Si aumenta la dificultad de minado de Bitcoin, el pool puede pagar menos satoshis por TH. Si baja el precio de Bitcoin, esos mismos satoshis valen menos en dólares y queda menos tras descontar las tarifas, que se calculan en USD. ',
        { text: 'Documentación de GoMining sobre recompensas y tarifas', href: GOMINING_DOCS.about }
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
    terms: 'GoMining terms, section 8.7',
    marketplace: 'What a sale brings after GoMining’s 5% commission'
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
    terms: 'GoMining-Nutzungsbedingungen, Abschnitt 8.7',
    marketplace: 'Was ein Verkauf nach der GoMining-Provision von 5 % bringt'
  },
  check: {
    title: 'Rechne mit deinen eigenen Zahlen',
    intro: 'Gib im Investitionsrechner dein Budget und deinen Rabatt auf die Wartungsgebühren ein. Für einen Miner, den du bereits besitzt, wähle den NFT-Rechner und gib TH, W/TH und Rabatt ein. Den Bitcoin-Kurs und den täglichen Mining-Ertrag pro TH kannst du oben auf der Rechnerseite für beide Rechner ändern.',
    calculator: 'Zu den GoMining-Rechnern'
  },
  faq: germanFaq
}

const es: typeof en = {
  title: '¿Es rentable GoMining? Plazos de recuperación, tarifas y recompensas',
  description: 'Compara los mineros de GoMining por presupuesto y eficiencia. Consulta los últimos pagos, las tarifas y el historial para estimar cuándo recuperarías tu inversión.',
  headingBefore: '¿Es rentable ',
  headingAfter: '?',
  intro: 'Recuperas lo que pagaste por un minero digital cuando las recompensas de Bitcoin, una vez descontadas las tarifas, cubren el precio de compra. Compara el último pago publicado por GoMining con el coste de comprar y mantener un minero. Todos los importes se expresan en dólares estadounidenses (USD).',
  market: {
    title: 'Últimos datos de mercado',
    payoutDate: 'Pago del',
    updated: 'Datos actualizados el',
    saved: 'Los datos en tiempo real no están disponibles. Las estimaciones usan los datos guardados con la fecha indicada arriba.',
    unavailable: 'Los datos de GoMining no están disponibles. Las estimaciones de plazos y tarifas aparecerán cuando se puedan consultar de nuevo.',
    gross: 'Recompensa bruta del pool por TH y día',
    btcRate: (reward, price) => `${reward} al precio de ${price} por BTC que usa GoMining`,
    electricity: 'Precio de la electricidad',
    service: 'Tarifa de servicio',
    serviceUnit: '/ TH / día',
    none: 'Con estas tarifas y sin descuentos, el mantenimiento consume toda la recompensa en BTC en todos los niveles de eficiencia de la tabla.',
    positive: (positive, total) => `Con estas tarifas, ${positive} de los ${total} niveles de eficiencia generan un pago en BTC después de restar el coste íntegro del mantenimiento.`,
    source: 'Datos de GoMining usados en la estimación'
  },
  payback: {
    title: 'Plazo de recuperación según el presupuesto y la eficiencia',
    intro: 'Cada ejemplo usa la mayor potencia de minado en TH enteros que permite el presupuesto para ese nivel de eficiencia. El cálculo parte de los precios del mercado primario de GoMining. Si una combinación no figura en el catálogo, se estima su precio a partir de los tramos de precios y los factores de valoración de GoMining.',
    sources: 'Precios, datos y fórmulas',
    efficiency: 'Eficiencia',
    noPayback: 'Sin recuperación',
    days: days => `${days} días`,
    belowOne: 'Menos de 1 TH',
    formula: 'Para estimar el plazo, se divide el precio del minero por la recompensa diaria tras restar el mantenimiento sin descuentos. La calculadora de NFT usa la misma fórmula con la misma recompensa, el mismo precio de BTC y el mismo descuento. El cálculo usa el importe gastado en el minero y supone que los valores diarios se mantienen constantes. Las cifras de la tabla están redondeadas.'
  },
  fees: {
    title: 'Cuánto cuestan la electricidad y el servicio',
    intro: 'En el modo de minado, cada TH genera la recompensa del pool indicada arriba. Para calcular el coste diario de electricidad por TH, multiplica la tarifa por kWh por el consumo en W/TH y por 24 horas, y divide el resultado entre 1000. A eso se suma la tarifa de servicio por TH. La tabla muestra los importes diarios en USD para 1 TH sin descuentos. Si las tarifas igualan o superan la recompensa, el pago neto del ejemplo es cero.',
    formulas: 'Fórmulas de GoMining para calcular las tarifas',
    payoutFaq: 'Preguntas frecuentes de GoMining sobre los pagos',
    electricity: 'Electricidad',
    total: 'Tarifas totales',
    net: 'Pago neto'
  },
  trend: {
    title: 'Cómo ha cambiado la recompensa por TH',
    intro: 'La tabla compara la recompensa bruta del pool antes de descontar las tarifas. Los importes en USD usan el precio de BTC que aplicó GoMining en cada fecha de pago.',
    payoutDate: 'Fecha de pago (UTC)',
    change: 'Variación',
    archived: 'El último dato del historial corresponde al',
    later: 'El valor más reciente corresponde a la actualización de mercado indicada arriba.',
    missing: 'Fechas de pago sin datos (UTC)',
    within: 'En el historial',
    after: 'Después del último dato del historial',
    through: ' al ',
    unavailable: 'Para calcular la variación hacen falta datos de dos fechas de pago distintas. Ahora mismo hay muy pocos datos para hacer la comparación.',
    rewards: 'Historial diario de recompensas de GoMining',
    source: 'Datos de pagos registrados'
  },
  risk: {
    title: '¿Qué tiene que pasar para recuperar la inversión?',
    exceeds: 'La recompensa tiene que superar las tarifas.',
    threshold: (efficiency, fees) => `Para un minero de ${efficiency} W/TH, con las tarifas indicadas y sin descuentos, la recompensa bruta debe superar ${fees} por TH y día.`,
    discounts: 'Una caída del precio de BTC o de la recompensa del pool reduce el margen. Los descuentos reducen el coste de mantenimiento mientras estén vigentes.',
    discountDocs: 'Tarifas de mantenimiento y descuentos de GoMining',
    lasts: 'El margen tiene que mantenerse en el tiempo.',
    costs: 'Cuanto más largo sea el plazo, más pueden variar la dificultad de minado, el precio de BTC y las tarifas. Los ejemplos incluyen el precio del minero y el mantenimiento diario. Las mejoras, la reinversión, los impuestos y las comisiones por pagar o retirar fondos se calculan aparte.',
    resale: 'La reventa depende de que encuentres comprador.',
    resaleDetails: 'Los plazos de esta guía se calculan solo con las recompensas de minado. Las condiciones de GoMining indican qué mineros puedes poner a la venta, y el precio final depende de lo que alguien esté dispuesto a pagar.',
    terms: 'Condiciones de GoMining, apartado 8.7',
    marketplace: 'Cuánto deja una venta tras la comisión del 5 % de GoMining'
  },
  check: {
    title: 'Calcula tu propio caso',
    intro: 'En la calculadora de inversión, indica tu presupuesto y el descuento de mantenimiento. Si ya tienes un minero, abre la calculadora de NFT e introduce su potencia en TH, su consumo en W/TH y tu descuento. Puedes cambiar el precio de Bitcoin y la recompensa diaria por TH en la parte superior de la página. Esos valores se aplican a ambas calculadoras.',
    calculator: 'Abrir la calculadora de GoMining'
  },
  faq: spanishFaq
}

const pt: typeof en = {
  title: 'GoMining vale a pena? Prazo de retorno, taxas e recompensas',
  description: 'Compare mineradores da GoMining por orçamento e eficiência. Veja como as taxas e o histórico de recompensas afetam o prazo para recuperar o valor da compra.',
  headingBefore: '',
  headingAfter: ' vale a pena?',
  intro: 'Um minerador digital se paga quando as recompensas em Bitcoin, depois das taxas, somam o preço de compra. Compare o último pagamento divulgado pela GoMining com o custo de comprar e manter um minerador. Todos os valores em dinheiro estão em dólares americanos (USD).',
  market: {
    title: 'Últimos dados de mercado disponíveis',
    payoutDate: 'Pagamento de',
    updated: 'Dados atualizados em',
    saved: 'A consulta aos dados atuais está indisponível. As estimativas usam os dados salvos na data indicada acima.',
    unavailable: 'Os dados de mercado da GoMining estão indisponíveis. As estimativas de prazo e taxas aparecem quando os dados voltarem.',
    gross: 'Recompensa bruta do pool por TH por dia',
    btcRate: (reward, price) => `${reward} com a cotação de ${price} por BTC usada pela GoMining`,
    electricity: 'Preço da energia',
    service: 'Taxa de serviço',
    serviceUnit: '/ TH / dia',
    none: 'Com essas tarifas e sem descontos, as taxas de manutenção consomem toda a recompensa em BTC em todas as faixas de eficiência da tabela.',
    positive: (positive, total) => `Com a cobrança integral da manutenção, ${positive} de ${total} níveis de eficiência geram uma recompensa líquida em BTC.`,
    source: 'Dados da GoMining usados na estimativa'
  },
  payback: {
    title: 'Prazo de retorno por orçamento e eficiência',
    intro: 'Para cada nível de eficiência, o exemplo usa a maior potência em TH inteiros que cabe no orçamento. O cálculo usa os preços do mercado primário da GoMining. Para combinações fora do catálogo, a calculadora estima o preço com base nas faixas de preço e nos fatores de avaliação da GoMining.',
    sources: 'Preços, dados e fórmulas',
    efficiency: 'Eficiência',
    noPayback: 'Sem prazo de retorno',
    days: days => `${days} dias`,
    belowOne: 'Menos de 1 TH',
    formula: 'Para estimar o prazo em dias, divida o preço do minerador pela recompensa líquida diária após descontar a manutenção integral. A calculadora de NFT usa a mesma fórmula com a mesma recompensa, cotação do BTC e desconto de manutenção. Os exemplos supõem que os valores diários se mantêm constantes. Os números da tabela são arredondados.'
  },
  fees: {
    title: 'Quanto custam a energia e o serviço',
    intro: 'No modo Mineração, cada TH gera a recompensa bruta mostrada acima. Para obter o custo diário de energia por TH, multiplique o preço do kWh pelo consumo em W/TH e por 24 horas, e divida por 1.000. Some a taxa de serviço por TH. A tabela mostra os valores diários em USD para 1 TH sem descontos. Quando as taxas igualam ou superam a recompensa, o pagamento líquido no exemplo é zero.',
    formulas: 'Fórmulas da GoMining para as taxas',
    payoutFaq: 'Perguntas frequentes da GoMining sobre pagamentos',
    electricity: 'Energia',
    total: 'Total de taxas',
    net: 'Valor líquido'
  },
  trend: {
    title: 'Como a recompensa por TH mudou',
    intro: 'A tabela compara a recompensa bruta do pool antes das taxas. Os valores em USD usam a cotação do BTC que a GoMining aplicou em cada data de pagamento.',
    payoutDate: 'Data do pagamento (UTC)',
    change: 'Variação',
    archived: 'O último registro do histórico é de',
    later: 'O valor mais recente vem dos dados de mercado acima.',
    missing: 'Datas de pagamento sem registro (UTC)',
    within: 'No histórico',
    after: 'Após o último registro',
    through: ' a ',
    unavailable: 'Para calcular a variação, são necessários dados de duas datas de pagamento diferentes. Ainda não há dados suficientes para essa comparação.',
    rewards: 'Histórico diário de recompensas da GoMining',
    source: 'Dados de pagamentos registrados'
  },
  risk: {
    title: 'O que precisa acontecer para recuperar o investimento?',
    exceeds: 'A recompensa precisa superar as taxas.',
    threshold: (efficiency, fees) => `A ${efficiency} W/TH e com as tarifas da tabela, a recompensa bruta precisa passar de ${fees} por TH por dia para sobrar algum valor sem descontos.`,
    discounts: 'Uma queda na cotação do BTC ou na recompensa do pool reduz a margem. Os descontos diminuem o custo de manutenção enquanto estiverem vigentes.',
    discountDocs: 'Taxas de manutenção e descontos da GoMining',
    lasts: 'O excedente precisa se manter ao longo do tempo.',
    costs: 'Quanto maior o prazo, mais tempo há para a dificuldade de mineração, a cotação do BTC e as taxas mudarem. As estimativas incluem o preço do minerador e a manutenção diária. Melhorias, reinvestimento, impostos e custos de pagamento ou saque ficam fora da conta.',
    resale: 'A revenda depende de encontrar comprador.',
    resaleDetails: 'As estimativas contam apenas as recompensas de mineração. Os termos da GoMining definem quais mineradores podem ser anunciados, e o preço da venda depende do que um comprador aceita pagar.',
    terms: 'Termos da GoMining, seção 8.7',
    marketplace: 'Quanto rende uma venda depois da comissão de 5% da GoMining'
  },
  check: {
    title: 'Faça as contas com seus próprios dados',
    intro: 'Na calculadora de investimento, informe seu orçamento e o desconto de manutenção. Se você já tem um minerador, abra a calculadora de NFT e informe a potência em TH, o consumo em W/TH e o desconto. A cotação do BTC e a recompensa diária por TH podem ser alteradas no topo da página e valem para as duas calculadoras.',
    calculator: 'Abrir a calculadora da GoMining'
  },
  faq: [
    {
      id: 'legit',
      question: 'O que você compra ao adquirir um minerador digital da GoMining?',
      answer: [{
        paragraph: [
          'Segundo os termos da GoMining, a BMINE (BVI) Limited emite os mineradores digitais. Cada minerador dá direito a uma capacidade específica de mineração de Bitcoin. Os pagamentos mostrados nesta página são divulgados pela GoMining. ',
          { text: 'Termos da GoMining sobre mineradores digitais', href: GOMINING_TERMS }
        ]
      }]
    },
    {
      id: 'withdraw-btc',
      question: 'Posso sacar minhas recompensas da GoMining?',
      answer: [{
        paragraph: [
          'Para sacar BTC para uma carteira externa, a GoMining exige verificação de identidade e pelo menos um minerador criado diretamente na plataforma. Você confirma o saque com autenticação de dois fatores. A taxa varia e aparece antes da confirmação. ',
          { text: 'Regras da GoMining para saques de BTC', href: GOMINING_DOCS.rewards }
        ]
      }, {
        paragraph: [
          'Em quantos dias seu minerador chega ao mínimo de saque e quanto a taxa custa: ',
          { text: 'calculadora de saque de BTC da GoMining', href: `${SITE_URL}${WITHDRAWAL_PATHS.pt}`, hreflang: LOCALES.pt.tag }
        ]
      }]
    },
    {
      id: 'reward-change',
      question: 'Por que as recompensas de mineração podem diminuir?',
      answer: [{
        paragraph: [
          'Quando a dificuldade de mineração do Bitcoin aumenta, o pool pode pagar menos satoshis por TH. Se o preço do Bitcoin cair, a mesma quantidade de satoshis vale menos em dólares. Assim, sobra menos depois de descontar as taxas calculadas em USD. ',
          { text: 'Documentação da GoMining sobre recompensas e taxas', href: GOMINING_DOCS.about }
        ]
      }]
    }
  ]
}

const fr: typeof en = {
  title: 'GoMining est-il rentable\u202F? Frais, récompenses et délai de récupération',
  description: 'Comparez les mineurs GoMining selon votre budget et leur efficacité. Voyez comment les frais et les variations des récompenses influent sur le délai de récupération.',
  headingBefore: '',
  headingAfter: ' est-il rentable\u202F?',
  intro: 'Pour récupérer le prix d’achat d’un mineur numérique GoMining, il faut que les récompenses en Bitcoin, après déduction des frais, atteignent ce montant. Comparez le dernier versement publié par GoMining avec le coût d’achat et de fonctionnement d’un mineur. Les montants sont exprimés en dollars américains (USD).',
  market: {
    title: 'Dernières données de marché disponibles',
    payoutDate: 'Versement du',
    updated: 'Données de marché mises à jour le',
    saved: 'Les données en direct sont indisponibles. Les estimations reposent sur le relevé enregistré à la date indiquée ci-dessus.',
    unavailable: 'Les données de marché de GoMining sont indisponibles. Les estimations de frais et de délai de récupération s’afficheront dès qu’elles seront disponibles.',
    gross: 'Récompense brute du pool par TH et par jour',
    btcRate: (reward, price) => `${reward} au cours de ${price} par BTC utilisé par GoMining`,
    electricity: 'Prix de l’électricité',
    service: 'Frais de service',
    serviceUnit: '/ TH / jour',
    none: 'À ces tarifs et sans réduction, les frais de maintenance absorbent toute la récompense en BTC à chaque niveau d’efficacité du tableau.',
    positive: (positive, total) => `Sans réduction, le versement net en BTC est positif pour ${positive} des ${total} niveaux d’efficacité du tableau.`,
    source: 'Données de GoMining utilisées pour le calcul'
  },
  payback: {
    title: 'Délai de récupération selon le budget et l’efficacité',
    intro: 'Pour chaque niveau d’efficacité, le tableau indique la puissance maximale que le budget permet d’acheter, en TH entiers. Les prix proviennent du catalogue GoMining. Pour les configurations qui n’y figurent pas, le calculateur estime le prix à partir des paliers tarifaires et des coefficients de valorisation de GoMining.',
    sources: 'Prix, données et formules',
    efficiency: 'Efficacité',
    noPayback: 'Non estimable',
    days: days => `${days} jours`,
    belowOne: 'Moins de 1 TH',
    formula: 'Pour estimer le délai en jours, divisez le prix du mineur par le versement net quotidien après déduction de la totalité des frais de maintenance. Si le versement net est nul, aucun délai de récupération ne peut être calculé. L’onglet Mineur NFT applique la même formule à récompense, cours du BTC et réduction identiques. Le calcul suppose que ces valeurs restent constantes. Les chiffres du tableau sont arrondis.'
  },
  fees: {
    title: 'Ce que coûtent l’électricité et le service',
    intro: 'En mode Minage, chaque TH rapporte la récompense brute indiquée plus haut. Pour obtenir le coût quotidien de l’électricité par TH, multipliez le prix du kWh par la valeur en W/TH et par 24 heures, puis divisez par 1\u202F000. Ajoutez les frais de service par TH. Le tableau présente les montants quotidiens en USD pour 1 TH sans réduction. Lorsque les frais atteignent ou dépassent la récompense brute, le versement net est nul.',
    formulas: 'Formules de calcul des frais de GoMining',
    payoutFaq: 'FAQ de GoMining sur les récompenses',
    electricity: 'Électricité',
    total: 'Frais totaux',
    net: 'Versement net'
  },
  trend: {
    title: 'Évolution de la récompense par TH',
    intro: 'Le tableau compare la récompense brute du pool avant déduction des frais. Les montants en USD sont calculés au cours du BTC utilisé par GoMining à la date de chaque versement.',
    payoutDate: 'Date du versement (UTC)',
    change: 'Variation',
    archived: 'Le dernier relevé de l’historique date du',
    later: 'Le chiffre le plus récent provient du relevé de marché présenté plus haut.',
    missing: 'Dates sans relevé (UTC)',
    within: 'Dans l’historique',
    after: 'Après le dernier relevé',
    through: ' au ',
    unavailable: 'Il faut des relevés de deux dates différentes pour mesurer l’évolution. Les données disponibles ne permettent pas encore de faire cette comparaison.',
    rewards: 'Historique des récompenses quotidiennes GoMining',
    source: 'Données des versements enregistrés'
  },
  risk: {
    title: 'À quelles conditions peut-on récupérer le prix d’achat\u202F?',
    exceeds: 'La récompense doit dépasser les frais.',
    threshold: (efficiency, fees) => `À ${efficiency} W/TH et aux tarifs indiqués, la récompense brute doit dépasser ${fees} par TH et par jour pour dégager un revenu net sans réduction.`,
    discounts: 'Une baisse du cours du BTC ou de la récompense du pool réduit ce revenu. Les réductions diminuent les frais de maintenance tant qu’elles s’appliquent.',
    discountDocs: 'Frais de maintenance et réductions chez GoMining',
    lasts: 'Le revenu net doit se maintenir dans le temps.',
    costs: 'Sur une période plus longue, les variations de la difficulté de minage, du cours du BTC et des frais peuvent faire évoluer le délai estimé. Le calcul tient compte du prix du mineur et des frais de maintenance quotidiens. Il exclut les améliorations, le réinvestissement, les impôts et les frais de paiement ou de retrait.',
    resale: 'La revente dépend de la présence d’un acheteur.',
    resaleDetails: 'Le délai de récupération repose uniquement sur les récompenses de minage. Les conditions de GoMining précisent quels mineurs peuvent être mis en vente. Le prix affiché est celui que demande le vendeur. La vente dépend de l’acceptation de ce prix par un acheteur.',
    terms: 'Conditions d’utilisation de GoMining pour l’UE, section 8.7 (en anglais)',
    marketplace: 'Ce que rapporte une vente après la commission de 5\u202F% de GoMining'
  },
  check: {
    title: 'Faites le calcul avec vos propres chiffres',
    intro: 'Dans l’onglet Investissement, indiquez votre budget et votre réduction sur les frais de maintenance. Si vous avez déjà un mineur, ouvrez l’onglet Mineur NFT et renseignez sa puissance en TH, son efficacité en W/TH et votre réduction. Les deux onglets utilisent le cours du Bitcoin et la récompense quotidienne par TH indiqués en haut de la page. Modifiez ces valeurs pour voir comment le délai évolue.',
    calculator: 'Ouvrir le calculateur GoMining'
  },
  faq: [
    {
      id: 'legit',
      question: 'Qu’achète-t-on avec un mineur numérique GoMining\u202F?',
      answer: [{
        paragraph: [
          'Selon les conditions de GoMining, les mineurs numériques sont émis par BMINE (BVI) Limited. Chaque mineur donne accès à une puissance de minage de Bitcoin définie. Les chiffres de versement présentés ici proviennent de GoMining. ',
          { text: 'Conditions d’utilisation de GoMining pour l’UE (en anglais)', href: frenchSources.terms }
        ]
      }]
    },
    {
      id: 'withdraw-btc',
      question: 'Peut-on retirer ses récompenses GoMining\u202F?',
      answer: [{
        paragraph: [
          'Pour retirer des BTC vers un portefeuille externe, GoMining demande de vérifier votre identité et de détenir au moins un mineur créé directement sur la plateforme. Le retrait se confirme par authentification à deux facteurs. Les frais varient et s’affichent avant la confirmation. ',
          { text: 'Modalités de retrait des BTC chez GoMining', href: frenchSources.rewards, hreflang: 'fr' }
        ]
      }, {
        paragraph: [
          'Combien de jours votre mineur met à atteindre le minimum de retrait, et ce que les frais lui coûtent\u202F: ',
          { text: 'calculateur de retrait BTC GoMining', href: `${SITE_URL}${WITHDRAWAL_PATHS.fr}`, hreflang: LOCALES.fr.tag }
        ]
      }]
    },
    {
      id: 'reward-change',
      question: 'Pourquoi les récompenses de minage peuvent-elles baisser\u202F?',
      answer: [{
        paragraph: [
          'Quand la difficulté de minage du Bitcoin augmente, la récompense du pool par TH peut baisser en satoshis. Si le cours du Bitcoin baisse, le même nombre de satoshis vaut moins en dollars. Il reste alors moins de BTC après déduction des frais calculés en USD. ',
          { text: 'Documentation GoMining sur les récompenses et les frais', href: frenchSources.about, hreflang: 'fr' }
        ]
      }]
    }
  ]
}

const it: typeof en = {
  title: 'Quanto si guadagna con GoMining? Ricompense, costi e tempi di recupero',
  description: 'Scopri quanto resta delle ricompense GoMining dopo i costi giornalieri. Confronta i tempi di recupero del prezzo di acquisto per budget ed efficienza.',
  headingBefore: 'Quanto si guadagna con ',
  headingAfter: '?',
  intro: 'Il guadagno giornaliero dipende da quanto resta della ricompensa in Bitcoin dopo aver pagato elettricità e servizio. Recuperi il prezzo del miner quando la somma di queste ricompense nette raggiunge quanto hai speso. Qui puoi confrontare l’ultima ricompensa pubblicata da GoMining con i costi di acquisto e manutenzione. Gli importi sono in dollari statunitensi (USD).',
  market: {
    title: 'Ultimi dati di mercato disponibili',
    payoutDate: 'Pagamento del',
    updated: 'Dati di mercato aggiornati il',
    saved: 'I dati in tempo reale non sono disponibili. Le stime si basano sui dati salvati alla data indicata qui sopra.',
    unavailable: 'I dati di mercato di GoMining non sono disponibili. Le stime dei costi e dei tempi di recupero compariranno quando i dati saranno disponibili.',
    gross: 'Ricompensa lorda del pool per TH al giorno',
    btcRate: (reward, price) => `${reward} al cambio GoMining di ${price} per BTC`,
    electricity: 'Prezzo dell’elettricità',
    service: 'Commissione di servizio',
    serviceUnit: '/ TH / giorno',
    none: 'Ai costi indicati, senza sconti, l’intera ricompensa in BTC viene assorbita dalla manutenzione a tutti i livelli di efficienza mostrati.',
    positive: (positive, total) => `Senza sconti, la ricompensa netta in BTC è positiva in ${positive} dei ${total} livelli di efficienza mostrati.`,
    source: 'Dati GoMining usati per il calcolo'
  },
  payback: {
    title: 'Tempo di recupero per budget ed efficienza',
    intro: 'Per ogni livello di efficienza, la tabella mostra il miner con più TH interi che rientra nel budget. I prezzi si basano sul catalogo GoMining. Per le configurazioni non presenti in catalogo, il calcolatore stima il prezzo a partire dalle fasce di prezzo e dai valori per TH di GoMining.',
    sources: 'Fonti dei prezzi e formule',
    efficiency: 'Efficienza',
    noPayback: 'Non stimabile',
    days: days => days === '1' ? '1 giorno' : `${days} giorni`,
    belowOne: 'Meno di 1 TH',
    formula: 'Per stimare quanti giorni servono, dividi il prezzo del miner per la ricompensa netta giornaliera. Se la ricompensa netta è zero, il prezzo di acquisto non si recupera a queste condizioni. Le stime usano i costi di manutenzione senza sconti e assumono che ricompensa lorda, cambio BTC e costi restino costanti. La scheda Miner NFT applica lo stesso calcolo a parità di dati. I valori in tabella sono arrotondati.'
  },
  fees: {
    title: 'Quanto costano elettricità e servizio',
    intro: 'In modalità Mining, moltiplica la ricompensa lorda per TH per la potenza del tuo miner. Per calcolare il costo giornaliero dell’elettricità per TH, moltiplica il prezzo al kWh per il valore in W/TH e per 24 ore, poi dividi per 1.000. Aggiungi la commissione di servizio per TH. La tabella mostra i valori giornalieri in USD per 1 TH senza sconti. Se i costi raggiungono o superano la ricompensa lorda, il pagamento netto è zero.',
    formulas: 'Formule GoMining per i costi di manutenzione',
    payoutFaq: 'FAQ GoMining sulle ricompense',
    electricity: 'Elettricità',
    total: 'Costi totali',
    net: 'Netto'
  },
  trend: {
    title: 'Come è cambiata la ricompensa per TH',
    intro: 'La tabella confronta le ricompense lorde del pool, prima di sottrarre i costi. Gli importi in USD usano il cambio BTC applicato da GoMining alla data di ciascun pagamento.',
    payoutDate: 'Data del pagamento (UTC)',
    change: 'Variazione',
    archived: 'L’ultimo dato dello storico risale al',
    later: 'Il valore più recente proviene dai dati di mercato mostrati qui sopra.',
    missing: 'Date senza dati registrati (UTC)',
    within: 'Nello storico',
    after: 'Dopo l’ultimo dato registrato',
    through: ' al ',
    unavailable: 'Per misurare la variazione servono dati di almeno due giorni diversi. Al momento i dati disponibili non bastano.',
    rewards: 'Storico delle ricompense giornaliere GoMining',
    source: 'Dati dei pagamenti registrati'
  },
  risk: {
    title: 'Da cosa dipende il recupero del prezzo di acquisto?',
    exceeds: 'La ricompensa deve superare i costi.',
    threshold: (efficiency, fees) => `A ${efficiency} W/TH e con i costi indicati, la ricompensa lorda deve superare ${fees} per TH al giorno perché resti un guadagno senza sconti.`,
    discounts: 'Un calo del prezzo del BTC o della ricompensa del pool riduce il margine. Gli sconti riducono i costi di manutenzione finché si applicano.',
    discountDocs: 'Costi di manutenzione e sconti GoMining',
    lasts: 'Il guadagno netto deve durare nel tempo.',
    costs: 'La difficoltà di mining, il prezzo del Bitcoin e i costi possono cambiare prima che il miner si ripaghi. Le stime includono il prezzo del miner e la manutenzione giornaliera. Escludono gli upgrade, il reinvestimento, le imposte e i costi di pagamento o prelievo.',
    resale: 'Per rivendere il miner serve un acquirente.',
    resaleDetails: 'Il calcolo del recupero conta solo le ricompense del mining. I termini di GoMining stabiliscono quali miner si possono mettere in vendita. Il prezzo dell’annuncio è quello chiesto dal venditore. La vendita si conclude se un acquirente accetta quel prezzo.',
    terms: 'Termini GoMining per l’UE, sezione 8.7 (in inglese)',
    marketplace: 'Quanto rende una vendita dopo la commissione del 5% di GoMining'
  },
  check: {
    title: 'Prova il calcolo con i tuoi dati',
    intro: 'Nella scheda Investimento, inserisci il tuo budget e lo sconto sui costi di manutenzione. Se hai già un miner, usa la scheda Miner NFT e indica la potenza in TH, l’efficienza in W/TH e lo sconto. Modifica il prezzo del Bitcoin e la ricompensa giornaliera nella parte alta del calcolatore per vedere come cambia la stima in entrambe le schede.',
    calculator: 'Apri il calcolatore GoMining'
  },
  faq: [
    {
      id: 'legit',
      question: 'Che cosa acquisti con un miner digitale GoMining?',
      answer: [{
        paragraph: [
          'Secondo i termini di GoMining, BMINE (BVI) Limited emette i miner digitali. Ciascun miner dà diritto a una quota definita della potenza di calcolo usata per il mining di Bitcoin. ',
          { text: 'Termini GoMining per l’UE, sezione 2 (in inglese)', href: italianSources.terms, hreflang: 'en' }
        ]
      }]
    },
    {
      id: 'withdraw-btc',
      question: 'Puoi prelevare le ricompense di GoMining?',
      answer: [{
        paragraph: [
          'Per prelevare BTC verso un portafoglio esterno devi verificare la tua identità e avere almeno un miner creato direttamente su GoMining. Il prelievo richiede l’autenticazione a due fattori. La commissione varia e viene mostrata prima della conferma. ',
          { text: 'Istruzioni GoMining per il prelievo di BTC', href: italianSources.rewards, hreflang: 'it' }
        ]
      }, {
        paragraph: [
          'In quanti giorni il tuo miner arriva al minimo di prelievo e quanto gli costa la commissione: ',
          { text: 'calcolatore prelievo BTC GoMining', href: `${SITE_URL}${WITHDRAWAL_PATHS.it}`, hreflang: LOCALES.it.tag }
        ]
      }]
    },
    {
      id: 'reward-change',
      question: 'Perché le ricompense del mining possono diminuire?',
      answer: [{
        paragraph: [
          'Quando aumenta la difficoltà di mining della rete Bitcoin, il pool può distribuire meno satoshi per TH. Quando scende il prezzo del Bitcoin, gli stessi satoshi valgono meno in dollari. Per coprire i costi di manutenzione, calcolati in USD, serve quindi una quota maggiore della ricompensa in BTC. ',
          { text: 'Documentazione GoMining su ricompense e costi', href: italianSources.about, hreflang: 'it' }
        ]
      }]
    }
  ]
}

const pl: typeof en = {
  title: 'GoMining – czy warto? Dzienne nagrody, koszty i czas zwrotu',
  description: 'Sprawdź, ile zostaje z dziennej nagrody GoMining po odjęciu opłat. Porównaj szacowany czas zwrotu ceny koparki dla różnych budżetów i poziomów efektywności.',
  headingBefore: '',
  headingAfter: ' – czy warto kupić koparkę?',
  intro: 'Zakup koparki GoMining zwraca się, gdy suma nagród za kopanie bitcoina po odjęciu opłat pokryje cenę zakupu. Poniżej porównasz najnowszą nagrodę opublikowaną przez GoMining z kosztami prądu, serwisu i zakupu koparki. Poradnik dotyczy trybu wydobycia (Mining Mode), w którym GoMining nalicza nagrody w BTC raz dziennie. Kwoty podajemy w dolarach amerykańskich (USD).',
  market: {
    title: 'Najnowsze dostępne dane rynkowe',
    payoutDate: 'Wypłata z',
    updated: 'Dane zaktualizowano',
    saved: 'Bieżące dane są niedostępne. Szacunki opierają się na zapisanych danych z podanej wyżej daty.',
    unavailable: 'Dane rynkowe GoMining są niedostępne. Szacunki kosztów i czasu zwrotu pojawią się po ich pobraniu.',
    gross: 'Dzienna nagroda brutto z puli za 1 TH',
    btcRate: (reward, price) => `${reward} przy kursie GoMining wynoszącym ${price} za 1 BTC`,
    electricity: 'Cena prądu',
    service: 'Opłata serwisowa',
    serviceUnit: '/ TH / dzień',
    none: 'Przy podanych kosztach i bez rabatów wypłata netto wynosi zero dla wszystkich pokazanych poziomów efektywności.',
    positive: (positive, total) => `Przy podanych kosztach i bez rabatów wypłata netto jest dodatnia dla ${positive} z ${total} poziomów efektywności.`,
    source: 'Dane GoMining użyte w obliczeniach'
  },
  payback: {
    title: 'Czas zwrotu według budżetu i efektywności energetycznej',
    intro: 'Dla każdego poziomu efektywności tabela pokazuje największą moc w pełnych TH, jaką można kupić w ramach danego budżetu. Ceny pochodzą z katalogu GoMining. Gdy w katalogu brakuje danej konfiguracji, kalkulator szacuje jej cenę na podstawie progów cenowych i stawek za TH.',
    sources: 'Źródła cen i wzory',
    efficiency: 'Efektywność',
    noPayback: 'Brak zwrotu',
    days: days => days === '1' ? '1 dzień' : `${days} dni`,
    belowOne: 'Poniżej 1 TH',
    formula: 'Aby oszacować czas zwrotu w dniach, podziel cenę koparki przez dzienną wypłatę netto. Przy zerowej wypłacie netto zakup się nie zwraca przy tych założeniach. Szacunki zakładają stałą nagrodę brutto, stały kurs BTC i stałe opłaty bez rabatów. Karta „Koparka NFT” stosuje ten sam wzór dla tych samych danych. Kwoty w tabeli są zaokrąglone, a liczbę dni zaokrąglamy w górę.'
  },
  fees: {
    title: 'Ile kosztują prąd i serwis',
    intro: 'Pomnóż nagrodę brutto za 1 TH przez moc koparki w TH. Aby obliczyć dzienny koszt prądu za 1 TH, pomnóż cenę za kWh przez wartość w W/TH i przez 24 godziny, a następnie podziel przez 1000. Do kosztu prądu dodaj opłatę serwisową za 1 TH. Tabela pokazuje dzienne kwoty za 1 TH w USD bez rabatów. W tym zestawieniu wypłata netto wynosi zero, gdy opłaty są równe nagrodzie brutto lub ją przekraczają.',
    formulas: 'Wzory opłat GoMining (po angielsku)',
    payoutFaq: 'FAQ GoMining o nagrodach (po angielsku)',
    electricity: 'Prąd',
    total: 'Suma opłat',
    net: 'Netto'
  },
  trend: {
    title: 'Jak zmieniała się nagroda za 1 TH',
    intro: 'Tabela porównuje najstarszą i najnowszą dostępną nagrodę z puli przed odjęciem opłat. Do przeliczenia na dolary używamy kursu BTC, który GoMining zastosował w dniu danej wypłaty.',
    payoutDate: 'Data wypłaty (UTC)',
    change: 'Zmiana',
    archived: 'Ostatni zapis w historii pochodzi z',
    later: 'Nowsza wartość pochodzi z danych rynkowych pokazanych powyżej.',
    missing: 'Daty bez zapisanych danych (UTC)',
    within: 'Luki w historii',
    after: 'Po ostatnim zapisie',
    through: ' – ',
    unavailable: 'Do obliczenia zmiany potrzebne są dane z co najmniej dwóch dni. Obecnie nie ma ich wystarczająco dużo.',
    rewards: 'Historia dziennych nagród GoMining',
    source: 'Zapisane dane o wypłatach'
  },
  risk: {
    title: 'Od czego zależy zwrot kosztu zakupu?',
    exceeds: 'Nagroda musi przewyższać opłaty.',
    threshold: (efficiency, fees) => `Przy ${efficiency} W/TH i podanych kosztach, bez rabatów, dzienna nagroda brutto za 1 TH musi przekroczyć ${fees}, żeby wypłata netto była dodatnia.`,
    discounts: 'Spadek kursu BTC lub nagrody z puli zmniejsza wypłatę netto. Rabaty obniżają opłaty, dopóki spełniasz warunki ich naliczania.',
    discountDocs: 'Opłaty i rabaty GoMining (po angielsku)',
    lasts: 'Wypłata netto musi wystarczyć na pokrycie ceny zakupu.',
    costs: 'Trudność wydobycia, kurs bitcoina i opłaty mogą się zmienić, zanim zakup się zwróci. Szacunki uwzględniają cenę koparki i dzienne opłaty za prąd i serwis. Pomijają ulepszenia, reinwestycję, podatki oraz opłaty za płatności i wypłaty.',
    resale: 'Odsprzedaż zależy od tego, czy znajdzie się kupujący.',
    resaleDetails: 'Czas zwrotu szacujemy na podstawie samych nagród z wydobycia. Regulamin GoMining określa, które koparki można wystawić na sprzedaż. Cena w ogłoszeniu to kwota, jakiej oczekuje sprzedający. Do transakcji dochodzi, gdy kupujący zaakceptuje cenę.',
    terms: 'Regulamin GoMining dla UE, sekcja 8.7 (po angielsku)',
    marketplace: 'Ile przynosi sprzedaż po 5% prowizji GoMining'
  },
  check: {
    title: 'Sprawdź wynik dla swoich danych',
    intro: 'W karcie „Inwestycja” podaj budżet i rabat na koszty utrzymania. Jeśli masz już koparkę, w karcie „Koparka NFT” wpisz jej moc w TH, efektywność w W/TH i rabat. Kurs bitcoina i dzienną nagrodę możesz zmienić u góry kalkulatora, żeby zobaczyć, jak wpływają na wynik w obu kartach.',
    calculator: 'Otwórz kalkulator GoMining'
  },
  faq: [
    {
      id: 'legit',
      question: 'Co kupujesz, wybierając cyfrową koparkę GoMining?',
      answer: [{
        paragraph: [
          'Zgodnie z regulaminem GoMining cyfrowe koparki emituje BMINE (BVI) Limited. Każda koparka daje prawo do określonej mocy obliczeniowej fizycznego sprzętu używanego do wydobywania bitcoina. ',
          { text: 'Regulamin GoMining dla UE, sekcje 2 i 38 (po angielsku)', href: polishSources.terms, hreflang: 'en' }
        ]
      }]
    },
    {
      id: 'withdraw-btc',
      question: 'Czy można wypłacić nagrody z GoMining?',
      answer: [{
        paragraph: [
          'Aby wypłacić BTC na zewnętrzny portfel, musisz zweryfikować tożsamość i mieć co najmniej jedną koparkę utworzoną bezpośrednio na platformie GoMining. Wypłatę potwierdzasz za pomocą uwierzytelniania dwuskładnikowego. Opłata jest zmienna i zobaczysz ją przed zatwierdzeniem wypłaty. ',
          { text: 'Zasady wypłat BTC w GoMining (po angielsku)', href: polishSources.rewards, hreflang: 'en' }
        ]
      }, {
        paragraph: [
          'Po ilu dniach Twoja koparka osiągnie minimum wypłaty i ile kosztuje ją opłata: ',
          { text: 'kalkulator wypłaty BTC z GoMining', href: `${SITE_URL}${WITHDRAWAL_PATHS.pl}`, hreflang: LOCALES.pl.tag }
        ]
      }]
    },
    {
      id: 'reward-change',
      question: 'Dlaczego nagrody za wydobycie mogą spadać?',
      answer: [{
        paragraph: [
          'Gdy rośnie trudność wydobycia bitcoina, pula może wypłacać mniej satoshi za 1 TH. Gdy spada kurs bitcoina, ta sama liczba satoshi jest warta mniej w dolarach. Opłaty za prąd i serwis są wyliczane w USD, więc pochłaniają wtedy większą część nagrody w BTC. ',
          { text: 'Dokumentacja GoMining o nagrodach i opłatach (po angielsku)', href: polishSources.about, hreflang: 'en' }
        ]
      }]
    }
  ]
}

export const paybackGuide = { en, de, es, pt, fr, it, pl }
