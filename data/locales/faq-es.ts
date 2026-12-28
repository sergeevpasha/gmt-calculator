import type { FaqItem, FaqValues, GOMINING_DOCS } from '../faq'
import type { MarketData } from '../gomining'
import { SITE_URL } from '../site'
import type { localeFormats } from './format'
import { LOCALES, REWARD_PROTECTION_PATHS } from './routes'

export function buildSpanishFaq (
  market: MarketData,
  { efficiency, perWatt, electricity, maintenance, net, netDiscounted, average, change, paybackDays, discountedPaybackDays }: FaqValues,
  { money, number, date: formatDate }: ReturnType<typeof localeFormats>,
  maxDiscount: number,
  docs: typeof GOMINING_DOCS
): FaqItem[] {
  const date = formatDate(market.incomeDate, { day: 'numeric', month: 'long', year: 'numeric' })
  // A day whose maintenance was higher pays zero under GoMining's reward protection, not a loss.
  const result = (value: number) => value >= 0 ? `un beneficio de ${money(value, 4)}` : 'un pago de cero'
  const payback = (days: number | null, assumption: string) => {
    if (days === null) {
      return `${assumption} no recuperarías la inversión con este pago: el mantenimiento supera la recompensa y la protección de recompensa no le paga nada al minero.`
    }
    const years = days < 730 ? '' : ` (unos ${number(days / 365, 1, 1)} años)`
    return `${assumption} recuperarías la inversión en ${number(days, 0)} días${years}.`
  }

  return [
    {
      id: 'profitable',
      question: '¿Es rentable GoMining?',
      answer: [
        { paragraph: ['Depende del precio de Bitcoin, de la dificultad de minado y de los descuentos que tengas. Los tres pueden cambiar a diario.'] },
        {
          paragraph: [
            `El ${date}, GoMining pagó ${money(market.rewardUsdPerThDay, 4)} por TH. El mantenimiento de un minero de ${efficiency} W/TH costó ${money(maintenance, 4)} por TH antes de los descuentos. `,
            `Eso dejó ${result(net)} por TH sin descuento y ${result(netDiscounted)} por TH con el ${maxDiscount} % de descuento por pagar con tokens GOMINING. `,
            ...(net < 0
              ? [
                  'Cuando el mantenimiento supera la recompensa, ',
                  { text: 'la protección de recompensa de GoMining', href: docs.rewards },
                  ` paga cero ese día en lugar de una pérdida: antes de los descuentos, el mantenimiento superó la recompensa en ${money(-net, 4)} por TH. Solo paga esa diferencia un minero sin protección, cuando el mantenimiento se paga en GOMINING sin reinvertir. `
                ]
              : []),
            'Con la protección de recompensa, un minero cuyo mantenimiento supera su recompensa no recibe nada ese día: ',
            { text: 'mira por qué y cuándo vuelve a ganar el tuyo', href: `${SITE_URL}${REWARD_PROTECTION_PATHS.es}`, hreflang: LOCALES.es.tag },
            '. Los próximos pagos pueden variar. Haz el cálculo con tus propios datos antes de comprar.'
          ]
        }
      ]
    },
    {
      id: 'daily-reward',
      question: '¿Cómo se calcula la recompensa diaria de minería?',
      answer: [
        {
          paragraph: [
            'El pool de GoMining mina Bitcoin y reparte la recompensa diaria en proporción a la potencia de minado. Para obtener la recompensa bruta del minero, multiplica el pago del pool por TH por la potencia del minero en TH. ',
            'Para calcular la recompensa neta, resta el coste de la electricidad y la tarifa de servicio tras aplicar los descuentos a ambos. Consulta ',
            { text: 'la documentación de GoMining', href: docs.maintenance },
            ' para ver la fórmula.'
          ]
        },
        {
          paragraph: [
            `El ${date}, el pago fue de ${number(market.rewardSatPerThDay, 2, 2)} sat (${money(market.rewardUsdPerThDay, 4)}) por TH. `,
            'En el modo de minería se abona una recompensa al día, aproximadamente entre las 02:00 y las 05:00 UTC. Si las tarifas superan la recompensa, ',
            { text: 'el pago de ese día es de cero', href: docs.rewards },
            '.'
          ]
        }
      ]
    },
    {
      id: 'maintenance-fees',
      question: '¿Qué tarifas de mantenimiento se pagan?',
      answer: [
        {
          paragraph: [
            'De la recompensa diaria se descuentan el coste de la electricidad y la tarifa de servicio. GoMining fija ambos importes en dólares y los convierte al precio de Bitcoin del día. ',
            { text: 'GoMining explica las dos fórmulas', href: docs.about },
            '.'
          ]
        },
        {
          list: [
            [`Coste de la electricidad = precio por kWh × 24 ÷ 1000 × W/TH × TH. GoMining cobra ${money(market.kwhPriceUsd, 3)} por kWh. Cada W/TH cuesta ${money(perWatt, 4)} por TH al día. A ${efficiency} W/TH, 1 TH cuesta ${money(electricity, 4)} al día en electricidad.`],
            [`La tarifa de servicio es fija: ${money(market.serviceUsdPerThDay, 4)} por TH al día, con cualquier nivel de eficiencia.`]
          ]
        }
      ]
    },
    {
      id: 'w-th',
      question: '¿Qué significa W/TH?',
      answer: [
        {
          paragraph: [
            'Vatios por terahash. Indican la potencia eléctrica que necesita el minero por cada TH de potencia de minado. Cuanto menor sea el valor, menos electricidad consume y ',
            { text: 'menos pagas por la electricidad', href: docs.efficiency },
            '. ',
            `Cada W/TH adicional cuesta ${money(perWatt, 4)} por TH al día. Por eso, un minero de ${efficiency + 3} W/TH paga ${money(perWatt * 3, 4)} más por TH al día que uno de ${efficiency} W/TH. `,
            `${efficiency} W/TH es el nivel más eficiente que ofrece GoMining actualmente. Puedes pagar para mejorar la eficiencia de tu minero. La calculadora de NFT estima cuándo recuperarías el coste de la mejora.`
          ]
        }
      ]
    },
    {
      id: 'discounts',
      question: '¿Cómo funcionan los descuentos de GoMining?',
      answer: [
        {
          paragraph: [
            'Los descuentos reducen el coste de la electricidad y la tarifa de servicio en el mismo porcentaje. ',
            { text: 'GoMining suma los distintos descuentos', href: docs.maintenance },
            '.'
          ]
        },
        {
          list: [
            [`Al pagar el mantenimiento con tokens GOMINING, obtienes un 1 % de descuento por cada 18 días de tarifas que cubran el saldo de tu monedero y los tokens bloqueados que cumplan los requisitos. El máximo es del ${maxDiscount} % si cubres 360 días.`],
            ['El nivel VIP Elite ofrece hasta un 6 % de descuento. Tu nivel puede depender de tu potencia de minado, tus votos de veGOMINING o tus referidos.'],
            ['Al pulsar cada día el botón de servicio de la granja de minería, el descuento sube 0,3 puntos porcentuales al día, hasta el 3 % al cabo de 10 días. Si saltas un día, la racha vuelve a empezar.'],
            ['Después del periodo de prueba, quienes usan el modo de minería reciben un descuento adicional. GoMining no publica el porcentaje.']
          ]
        },
        { paragraph: ['Introduce el descuento total en el campo de descuento de cualquiera de las dos calculadoras.'] }
      ]
    },
    {
      id: 'payback',
      question: '¿Cuánto se tarda en recuperar la inversión?',
      answer: [
        {
          paragraph: [
            'Divide el precio de compra entre el beneficio neto diario después de las tarifas de mantenimiento. ',
            `1 TH a ${efficiency} W/TH ${market.miners.some(miner => miner.power === 1) ? 'cuesta' : 'tiene un precio estimado de'} ${money(market.basePriceUsd)}. La estimación usa el pago del ${date}. ${payback(paybackDays, 'Sin descuento')} `,
            `${payback(discountedPaybackDays, `Con un ${maxDiscount} % de descuento`)} `,
            'El cálculo supone un precio de Bitcoin y una recompensa constantes. Usa la calculadora de inversión para estimar el plazo con tu presupuesto.'
          ]
        }
      ]
    },
    {
      id: 'falling-rewards',
      question: '¿Por qué bajan las recompensas de minería?',
      answer: [
        {
          paragraph: [
            'La causa más habitual es el aumento de la dificultad de minado de Bitcoin. Cuando aumenta la potencia de minado de la red, la recompensa por TH baja. ',
            { text: 'GoMining señala la dificultad de minado como el factor principal', href: docs.about },
            '. ',
            'Además, la recompensa por bloque se reduce a la mitad aproximadamente cada cuatro años. En abril de 2024 pasó de 6,25 a 3,125 BTC. ',
            'La recompensa se paga en Bitcoin y las tarifas se fijan en dólares. Si el precio de Bitcoin baja, queda menos después de pagar las tarifas.'
          ]
        },
        {
          paragraph: [
            change === 0
              ? `El ${date}, GoMining pagó ${money(market.rewardUsdPerThDay, 4)} por TH.`
              : `El ${date}, GoMining pagó ${money(market.rewardUsdPerThDay, 4)} por TH, un ${number(Math.abs(change), 0)} % ${change < 0 ? 'menos' : 'más'} que la media de ${money(average, 4)} de los últimos 365 días.`
          ]
        }
      ]
    }
  ]
}
