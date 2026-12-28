import type { FaqItem, FaqValues, GOMINING_DOCS } from '../faq'
import type { MarketData } from '../gomining'
import { SITE_URL } from '../site'
import type { localeFormats } from './format'
import { LOCALES, REWARD_PROTECTION_PATHS } from './routes'

export function buildGermanFaq (
  market: MarketData,
  { efficiency, perWatt, electricity, maintenance, net, netDiscounted, average, change, paybackDays, discountedPaybackDays }: FaqValues,
  { money, number, date: formatDate }: ReturnType<typeof localeFormats>,
  maxDiscount: number,
  docs: typeof GOMINING_DOCS
): FaqItem[] {
  const date = formatDate(market.incomeDate, { day: 'numeric', month: 'long', year: 'numeric' })
  // A day whose maintenance was higher pays zero under GoMining's reward protection, not a loss.
  const result = (value: number) => value >= 0 ? `einen Gewinn von ${money(value, 4)}` : 'keine Auszahlung'
  const payback = (days: number | null, assumption: string) => {
    if (days === null) {
      return `${assumption} amortisiert sich der Miner bei dieser Auszahlung nicht: Die Wartung ist höher als der Ertrag, und der Belohnungsschutz zahlt ihm nichts aus.`
    }
    const years = days < 730 ? '' : ` (etwa ${number(days / 365, 1, 1)} Jahre)`
    return `${assumption} amortisiert sich der Miner in ${number(days, 0)} Tagen${years}.`
  }

  return [
    {
      id: 'profitable',
      question: 'Ist GoMining profitabel?',
      answer: [
        { paragraph: ['Das hängt vom Bitcoin-Kurs, der Mining-Schwierigkeit und deinen Rabatten ab. Alle drei können sich täglich ändern.'] },
        {
          paragraph: [
            `Am ${date} zahlte GoMining ${money(market.rewardUsdPerThDay, 4)} pro TH. Die Wartungsgebühren für einen Miner mit ${efficiency} W/TH betrugen vor Rabatten ${money(maintenance, 4)} pro TH. `,
            `Das ergab an diesem Tag pro TH ${result(net)} beziehungsweise ${result(netDiscounted)} mit ${maxDiscount} % Rabatt für die Zahlung in GOMINING-Token. `,
            ...(net < 0
              ? [
                  'Ist die Wartung höher als die Belohnung, zahlt ',
                  { text: 'GoMinings Belohnungsschutz', href: docs.rewards },
                  ` für den Tag nichts aus, statt einen Verlust zu buchen: Vor Rabatten lag die Wartung ${money(-net, 4)} pro TH über der Belohnung. Diesen Betrag zahlt nur ein Miner ohne Schutz, wenn die Wartung in GOMINING ohne Reinvestition bezahlt wird. `
                ]
              : []),
            'Mit Belohnungsschutz erhält ein Miner, dessen Wartung höher ist als seine Belohnung, an diesem Tag nichts: ',
            { text: 'sieh nach, warum, und ab wann deiner wieder Ertrag bringt', href: `${SITE_URL}${REWARD_PROTECTION_PATHS.de}`, hreflang: LOCALES.de.tag },
            '. Künftige Auszahlungen können abweichen. Rechne vor dem Kauf mit deinen eigenen Werten.'
          ]
        }
      ]
    },
    {
      id: 'daily-reward',
      question: 'Wie berechnet sich die tägliche Mining-Belohnung?',
      answer: [
        {
          paragraph: [
            'Der GoMining-Pool schürft Bitcoin und verteilt seine Tagesbelohnung nach Mining-Leistung. Die Bruttobelohnung eines Miners entspricht der Pool-Auszahlung pro TH multipliziert mit seiner Leistung in TH. ',
            'Für die Netto-Belohnung ziehst du von der Pool-Belohnung die Stromkosten und die Servicegebühr ab, jeweils nach Rabatt. Das erläutert ',
            { text: 'die GoMining-Dokumentation', href: docs.maintenance },
            '.'
          ]
        },
        {
          paragraph: [
            `Am ${date} betrug die Auszahlung ${number(market.rewardSatPerThDay, 2, 2)} sat (${money(market.rewardUsdPerThDay, 4)}) pro TH. `,
            'Im Mining-Modus erfolgt die Gutschrift einmal täglich, ungefähr zwischen 02:00 und 05:00 Uhr UTC. Übersteigen die Gebühren die Belohnung, beträgt ',
            { text: 'die Auszahlung für den jeweiligen Tag null', href: docs.rewards },
            '.'
          ]
        }
      ]
    },
    {
      id: 'maintenance-fees',
      question: 'Welche Wartungsgebühren fallen an?',
      answer: [
        {
          paragraph: [
            'Von der Tagesbelohnung gehen die Stromkosten und die Servicegebühr ab. GoMining legt beide in US-Dollar fest und rechnet sie zum aktuellen Bitcoin-Kurs um. ',
            { text: 'GoMining erklärt beide Formeln', href: docs.about },
            '.'
          ]
        },
        {
          list: [
            [`Die Stromkosten berechnen sich nach Preis pro kWh × 24 ÷ 1.000 × W/TH × TH. GoMining berechnet ${money(market.kwhPriceUsd, 3)} pro kWh. Das ergibt pro W/TH täglich ${money(perWatt, 4)} je TH. Bei ${efficiency} W/TH kostet der Strom für 1 TH also ${money(electricity, 4)} am Tag.`],
            [`Die Servicegebühr beträgt pauschal ${money(market.serviceUsdPerThDay, 4)} pro TH und Tag, unabhängig von der Effizienz.`]
          ]
        }
      ]
    },
    {
      id: 'w-th',
      question: 'Was bedeutet W/TH?',
      answer: [
        {
          paragraph: [
            'Watt pro Terahash gibt an, wie viel elektrische Leistung ein Miner je TH Mining-Leistung benötigt. Je niedriger der Wert, desto weniger Strom verbraucht er und ',
            { text: 'desto niedriger sind die Stromkosten', href: docs.efficiency },
            '. ',
            `Jedes zusätzliche W/TH kostet täglich ${money(perWatt, 4)} je TH. Ein Miner mit ${efficiency + 3} W/TH zahlt also pro TH und Tag ${money(perWatt * 3, 4)} mehr als ein Miner mit ${efficiency} W/TH. `,
            `${efficiency} W/TH ist derzeit die effizienteste Stufe im GoMining-Angebot. Du kannst die Effizienz deines Miners gegen eine Gebühr verbessern. Der NFT-Rechner zeigt dir, wann sich ein Upgrade amortisiert.`
          ]
        }
      ]
    },
    {
      id: 'discounts',
      question: 'Wie funktionieren die Rabatte?',
      answer: [
        {
          paragraph: [
            'Rabatte senken die Stromkosten und die Servicegebühr um denselben Prozentsatz. ',
            { text: 'GoMining addiert die einzelnen Rabatte', href: docs.maintenance },
            '.'
          ]
        },
        {
          list: [
            [`Für die Zahlung der Wartungsgebühren in GOMINING-Token gibt es 1 % Rabatt für jeweils 18 Tage, deren Gebühren dein Wallet-Guthaben und anrechenbare gesperrte Token decken. Der Höchstrabatt beträgt ${maxDiscount} % bei 360 Tagen.`],
            ['Auf der VIP-Stufe Elite sind bis zu 6 % Rabatt möglich. Deine Stufe kann von deiner Mining-Leistung, veGOMINING-Stimmen oder Empfehlungen abhängen.'],
            ['Drückst du in der Mining-Farm täglich die Service-Schaltfläche, steigt der Rabatt um 0,3 Prozentpunkte pro Tag, bis zu 3 % nach 10 Tagen. Wenn du einen Tag auslässt, beginnt die Serie von vorn.'],
            ['Außerhalb der Testphase erhalten alle im Mining-Modus einen zusätzlichen Rabatt. GoMining veröffentlicht die Höhe nicht.']
          ]
        },
        { paragraph: ['Trage deinen Gesamtrabatt in das Rabattfeld des jeweiligen Rechners ein.'] }
      ]
    },
    {
      id: 'payback',
      question: 'Wann amortisiert sich ein Miner?',
      answer: [
        {
          paragraph: [
            'Die Amortisationszeit ergibt sich aus dem Kaufpreis geteilt durch den täglichen Nettoertrag nach Wartungsgebühren. ',
            `1 TH bei ${efficiency} W/TH ${market.miners.some(miner => miner.power === 1) ? 'kostet' : 'kostet schätzungsweise'} ${money(market.basePriceUsd)}. Die Rechnung verwendet die Auszahlung vom ${date}. ${payback(paybackDays, 'Ohne Rabatt')} `,
            `${payback(discountedPaybackDays, `Mit ${maxDiscount} % Rabatt`)} `,
            'Für diese Schätzung bleiben Bitcoin-Kurs und Auszahlung konstant. Der Investitionsrechner berechnet die Amortisationszeit für dein Budget.'
          ]
        }
      ]
    },
    {
      id: 'falling-rewards',
      question: 'Warum sinken die Mining-Belohnungen?',
      answer: [
        {
          paragraph: [
            'Der Hauptgrund ist meist die steigende Mining-Schwierigkeit im Bitcoin-Netzwerk. Kommt mehr Mining-Leistung hinzu, sinkt der Anteil pro TH. ',
            { text: 'GoMining nennt die Mining-Schwierigkeit als wichtigsten Faktor', href: docs.about },
            '. ',
            'Etwa alle vier Jahre halbiert sich zudem die Blockbelohnung. Bei der letzten Halbierung im April 2024 sank sie von 6,25 auf 3,125 BTC. ',
            'Da die Belohnung in Bitcoin ausgezahlt wird und die Gebühren in US-Dollar feststehen, lässt ein niedrigerer Bitcoin-Kurs weniger Nettoertrag übrig.'
          ]
        },
        {
          paragraph: [
            change === 0
              ? `Am ${date} zahlte GoMining ${money(market.rewardUsdPerThDay, 4)} pro TH.`
              : `Am ${date} zahlte GoMining ${money(market.rewardUsdPerThDay, 4)} pro TH. Das sind ${number(Math.abs(change), 0)} % ${change < 0 ? 'weniger' : 'mehr'} als der Schnitt von ${money(average, 4)} in den letzten 365 Tagen.`
          ]
        }
      ]
    }
  ]
}
