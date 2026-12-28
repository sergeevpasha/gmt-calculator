import type { FaqItem, FaqValues, GOMINING_DOCS } from '../faq'
import type { MarketData } from '../gomining'
import { SITE_URL } from '../site'
import type { localeFormats } from './format'
import { LOCALES, REWARD_PROTECTION_PATHS } from './routes'

export function buildItalianFaq (
  market: MarketData,
  { efficiency, perWatt, electricity, maintenance, net, netDiscounted, average, change, paybackDays, discountedPaybackDays }: FaqValues,
  { money, number, date: formatDate }: ReturnType<typeof localeFormats>,
  maxDiscount: number,
  docs: typeof GOMINING_DOCS
): FaqItem[] {
  const date = formatDate(market.incomeDate, { day: 'numeric', month: 'long', year: 'numeric' })
  // A day whose maintenance was higher pays zero under GoMining's reward protection, not a loss.
  const result = (value: number) => value >= 0 ? `un profitto di ${money(value, 4)}` : 'pari a zero'
  const payback = (days: number | null, assumption: string) => {
    if (days === null) {
      return `${assumption}, l’investimento non si ripaga con questo pagamento: la manutenzione supera la ricompensa e la protezione del premio non paga nulla al miner.`
    }
    const years = days < 730 ? '' : ` (circa ${number(days / 365, 1, 1)} anni)`
    return `${assumption}, servirebbero ${number(days, 0)} giorni${years} per recuperare l’investimento.`
  }

  return [
    {
      id: 'profitable',
      question: 'Quanto si guadagna con GoMining?',
      answer: [
        { paragraph: ['Il guadagno dipende dal prezzo del Bitcoin, dalla difficoltà di mining e dagli sconti applicati. Questi fattori possono cambiare di giorno in giorno.'] },
        {
          paragraph: [
            `Il ${date} GoMining ha pagato ${money(market.rewardUsdPerThDay, 4)} per TH. Per un miner a ${efficiency} W/TH, i costi di manutenzione prima dello sconto erano di ${money(maintenance, 4)} per TH. `,
            `Il risultato giornaliero per TH era ${result(net)} senza sconto e ${result(netDiscounted)} con lo sconto del ${maxDiscount}% per il pagamento in token GOMINING. `,
            ...(net < 0
              ? [
                  'Quando la manutenzione supera la ricompensa, ',
                  { text: 'la protezione del premio di GoMining', href: docs.rewards },
                  ` paga zero per la giornata invece di una perdita: prima dello sconto, la manutenzione superava la ricompensa di ${money(-net, 4)} per TH. Solo un miner senza protezione paga questa differenza, quando la manutenzione è pagata in GOMINING senza reinvestire. `
                ]
              : []),
            'Con la protezione del premio, un miner la cui manutenzione supera la ricompensa non riceve nulla quel giorno: ',
            { text: 'scopri perché e quando il tuo torna a guadagnare', href: `${SITE_URL}${REWARD_PROTECTION_PATHS.it}`, hreflang: LOCALES.it.tag },
            '. Le ricompense future possono variare. Prima di acquistare, prova il calcolatore con i tuoi dati.'
          ]
        }
      ]
    },
    {
      id: 'daily-reward',
      question: 'Come si calcola la ricompensa giornaliera di mining?',
      answer: [
        {
          paragraph: [
            'Il pool GoMining estrae bitcoin e ripartisce la ricompensa giornaliera in base alla potenza di mining. Per calcolare la ricompensa lorda, moltiplica il pagamento per TH per la potenza del miner espressa in TH. ',
            'Per ottenere la ricompensa netta, applica gli sconti al costo dell’elettricità e alla commissione di servizio, poi sottrai questi costi dalla ricompensa lorda. La formula è nella ',
            { text: 'documentazione GoMining', href: docs.maintenance },
            '.'
          ]
        },
        {
          paragraph: [
            `Il ${date} la ricompensa era di ${number(market.rewardSatPerThDay, 2, 2)} sat (${money(market.rewardUsdPerThDay, 4)}) per TH. `,
            'In modalità Mining, GoMining accredita la ricompensa una volta al giorno, di solito tra le 02:00 e le 05:00 UTC. Se i costi superano la ricompensa, ',
            { text: 'il pagamento del giorno è pari a zero', href: docs.rewards },
            '.'
          ]
        }
      ]
    },
    {
      id: 'maintenance-fees',
      question: 'Cosa comprendono i costi di manutenzione?',
      answer: [
        {
          paragraph: [
            'GoMining detrae il costo dell’elettricità e la commissione di servizio dalla ricompensa giornaliera. Gli importi sono fissati in dollari e convertiti al cambio BTC del giorno. ',
            { text: 'Scopri come GoMining calcola questi costi', href: docs.about },
            '.'
          ]
        },
        {
          list: [
            [`Costo dell’elettricità = prezzo per kWh × 24 ÷ 1.000 × W/TH × TH. GoMining addebita ${money(market.kwhPriceUsd, 3)} per kWh. Ogni W/TH costa ${money(perWatt, 4)} per TH al giorno. A ${efficiency} W/TH, l’elettricità costa ${money(electricity, 4)} per TH al giorno.`],
            [`La commissione di servizio è fissa: ${money(market.serviceUsdPerThDay, 4)} per TH al giorno, a prescindere dall’efficienza energetica.`]
          ]
        }
      ]
    },
    {
      id: 'w-th',
      question: 'Che cosa significa W/TH?',
      answer: [
        {
          paragraph: [
            'Watt per terahash. Questa unità indica quanta potenza elettrica serve per ogni TH di potenza di mining. Più il valore è basso, ',
            { text: 'meno elettricità consuma il miner', href: docs.efficiency },
            '. ',
            `Ogni W/TH in più costa ${money(perWatt, 4)} per TH al giorno. Un miner a ${efficiency + 3} W/TH spende quindi ${money(perWatt * 3, 4)} in più per TH al giorno rispetto a uno a ${efficiency} W/TH. `,
            `I miner più efficienti in vendita su GoMining sono da ${efficiency} W/TH. Puoi acquistare un upgrade per migliorare l’efficienza del tuo miner. La scheda Miner NFT stima quanto tempo serve per ripagare l’upgrade con il risparmio sull’elettricità.`
          ]
        }
      ]
    },
    {
      id: 'discounts',
      question: 'Come funzionano gli sconti GoMining?',
      answer: [
        {
          paragraph: [
            'Gli sconti riducono della stessa percentuale il costo dell’elettricità e la commissione di servizio. ',
            { text: 'GoMining somma gli sconti applicabili', href: docs.maintenance },
            '.'
          ]
        },
        {
          list: [
            [`Se paghi la manutenzione in token GOMINING, ottieni l’1% di sconto ogni 18 giorni di costi coperti dal saldo del portafoglio e dai token bloccati idonei. Lo sconto arriva al ${maxDiscount}% con almeno 360 giorni coperti.`],
            ['Il livello VIP Elite offre uno sconto fino al 6%. Il livello dipende dalla potenza di mining, dai voti veGOMINING o dagli inviti.'],
            ['Premendo il pulsante di servizio della mining farm, aumenti lo sconto di 0,3 punti percentuali per ogni giorno consecutivo, fino al 3% al decimo giorno. Se salti un giorno, il conteggio riparte da zero.'],
            ['Dopo il periodo di prova, chi usa la modalità Mining ha diritto a uno sconto aggiuntivo. GoMining non ne pubblica la percentuale.']
          ]
        },
        { paragraph: ['Inserisci lo sconto totale nel campo Sconto GoMining di una delle due schede.'] }
      ]
    },
    {
      id: 'payback',
      question: 'Quanto tempo serve per recuperare l’investimento?',
      answer: [
        {
          paragraph: [
            'Dividi il prezzo di acquisto per il profitto netto giornaliero dopo i costi di manutenzione. ',
            `A ${efficiency} W/TH, ${market.miners.some(miner => miner.power === 1) ? 'il prezzo di 1 TH è' : 'il prezzo stimato di 1 TH è'} di ${money(market.basePriceUsd)}. La stima si basa sul pagamento del ${date}. ${payback(paybackDays, 'Senza sconto')} `,
            `${payback(discountedPaybackDays, `Con uno sconto del ${maxDiscount}%`)} `,
            'Il calcolo presume che il prezzo del Bitcoin e la ricompensa restino costanti. Usa la scheda Investimento per stimare il tempo di recupero in base al tuo budget.'
          ]
        }
      ]
    },
    {
      id: 'falling-rewards',
      question: 'Perché diminuiscono le ricompense di mining?',
      answer: [
        {
          paragraph: [
            'La causa più frequente è l’aumento della difficoltà di mining del Bitcoin. Quando cresce la potenza di mining della rete, la ricompensa per TH scende. ',
            { text: 'GoMining indica la difficoltà di mining come fattore principale', href: docs.about },
            '. ',
            'Inoltre, la ricompensa per blocco si dimezza circa ogni quattro anni. Ad aprile 2024 è passata da 6,25 a 3,125 BTC. ',
            'La ricompensa viene pagata in bitcoin e i costi sono fissati in dollari. Quando il prezzo del Bitcoin scende, resta meno dopo aver detratto i costi.'
          ]
        },
        {
          paragraph: [
            change === 0
              ? `Il ${date} GoMining ha pagato ${money(market.rewardUsdPerThDay, 4)} per TH.`
              : `Il ${date} GoMining ha pagato ${money(market.rewardUsdPerThDay, 4)} per TH, il ${number(Math.abs(change), 0)}% in ${change < 0 ? 'meno' : 'più'} rispetto alla media degli ultimi 365 giorni (${money(average, 4)}).`
          ]
        }
      ]
    }
  ]
}
