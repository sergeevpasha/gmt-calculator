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
    terms: 'Condiciones de GoMining, apartado 8.7'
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
    terms: 'Termos da GoMining, seção 8.7'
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

export const paybackGuide = { en, de, es, pt }
