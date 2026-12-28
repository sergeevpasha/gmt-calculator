import type { FaqItem, FaqValues, GOMINING_DOCS } from '../faq'
import type { MarketData } from '../gomining'
import { SITE_URL } from '../site'
import type { localeFormats } from './format'
import { LOCALES, REWARD_PROTECTION_PATHS } from './routes'

export function buildPortugueseFaq (
  market: MarketData,
  { efficiency, perWatt, electricity, maintenance, net, netDiscounted, average, change, paybackDays, discountedPaybackDays }: FaqValues,
  { money, number, date: formatDate }: ReturnType<typeof localeFormats>,
  maxDiscount: number,
  docs: typeof GOMINING_DOCS
): FaqItem[] {
  const date = formatDate(market.incomeDate, { day: 'numeric', month: 'long', year: 'numeric' })
  // A day whose maintenance was higher pays zero under GoMining's reward protection, not a loss.
  const result = (value: number) => value >= 0 ? `lucro de ${money(value, 4)}` : 'zero'
  const payback = (days: number | null, assumption: string) => {
    if (days === null) {
      return `${assumption}, o investimento não se paga com este pagamento: a manutenção supera a recompensa e a proteção de recompensa não paga nada ao minerador.`
    }
    const years = days < 730 ? '' : ` (cerca de ${number(days / 365, 1, 1)} anos)`
    return `${assumption}, você recuperaria o investimento em ${number(days, 0)} dias${years}.`
  }

  return [
    {
      id: 'profitable',
      question: 'GoMining vale a pena?',
      answer: [
        { paragraph: ['Depende do preço do Bitcoin, da dificuldade de mineração e dos seus descontos. Esses três fatores podem mudar a cada dia.'] },
        {
          paragraph: [
            `Em ${date}, a GoMining pagou ${money(market.rewardUsdPerThDay, 4)} por TH. A manutenção de um minerador de ${efficiency} W/TH custou ${money(maintenance, 4)} por TH antes dos descontos. `,
            `O resultado por TH foi de ${result(net)} sem desconto e de ${result(netDiscounted)} com o desconto de ${maxDiscount}% pelo pagamento em tokens GOMINING. `,
            ...(net < 0
              ? [
                  'Quando a manutenção é maior que a recompensa, ',
                  { text: 'a proteção de recompensa da GoMining', href: docs.rewards },
                  ` paga zero no dia em vez de um prejuízo: antes dos descontos, a manutenção superou a recompensa em ${money(-net, 4)} por TH. Só um minerador sem proteção paga essa diferença, quando a manutenção é paga em GOMINING sem reinvestir. `
                ]
              : []),
            'Com a proteção de recompensa, um minerador cuja manutenção é maior que a recompensa não recebe nada naquele dia: ',
            { text: 'veja por que e quando o seu volta a render', href: `${SITE_URL}${REWARD_PROTECTION_PATHS.pt}`, hreflang: LOCALES.pt.tag },
            '. Os próximos pagamentos podem variar. Use os seus dados na calculadora antes de comprar.'
          ]
        }
      ]
    },
    {
      id: 'daily-reward',
      question: 'Como a GoMining calcula a recompensa diária de mineração?',
      answer: [
        {
          paragraph: [
            'O pool da GoMining minera Bitcoin e distribui a recompensa diária de acordo com a potência de mineração. Para calcular a recompensa bruta, multiplique o pagamento do pool por TH pela potência do minerador em TH. ',
            'Para chegar à recompensa líquida, aplique os descontos ao custo da energia elétrica e à taxa de serviço e subtraia esses custos da recompensa bruta. Veja a fórmula na ',
            { text: 'documentação da GoMining', href: docs.maintenance },
            '.'
          ]
        },
        {
          paragraph: [
            `Em ${date}, o pagamento foi de ${number(market.rewardSatPerThDay, 2, 2)} sat (${money(market.rewardUsdPerThDay, 4)}) por TH. `,
            'No modo de mineração, a GoMining credita a recompensa uma vez por dia, geralmente entre 02:00 e 05:00 UTC. Se as taxas superarem a recompensa, ',
            { text: 'o pagamento do dia fica zerado', href: docs.rewards },
            '.'
          ]
        }
      ]
    },
    {
      id: 'maintenance-fees',
      question: 'Quais são as taxas de manutenção?',
      answer: [
        {
          paragraph: [
            'A GoMining desconta da recompensa diária o custo da energia elétrica e a taxa de serviço. Os valores são definidos em dólares e convertidos pela cotação do Bitcoin do dia. ',
            { text: 'Veja como a GoMining calcula os dois valores', href: docs.about },
            '.'
          ]
        },
        {
          list: [
            [`Energia elétrica = preço por kWh × 24 ÷ 1.000 × W/TH × TH. A GoMining cobra ${money(market.kwhPriceUsd, 3)} por kWh. Cada W/TH custa ${money(perWatt, 4)} por TH ao dia. A ${efficiency} W/TH, 1 TH custa ${money(electricity, 4)} por dia em energia elétrica.`],
            [`A taxa de serviço é fixa: ${money(market.serviceUsdPerThDay, 4)} por TH ao dia, independentemente da eficiência.`]
          ]
        }
      ]
    },
    {
      id: 'w-th',
      question: 'O que significa W/TH?',
      answer: [
        {
          paragraph: [
            'Watts por terahash. É a potência elétrica que o minerador precisa para cada TH de potência de mineração. Quanto menor o valor, menos energia o minerador consome e ',
            { text: 'menor é o custo de energia elétrica', href: docs.efficiency },
            '. ',
            `Cada W/TH adicional custa ${money(perWatt, 4)} por TH ao dia. Por isso, um minerador de ${efficiency + 3} W/TH paga ${money(perWatt * 3, 4)} a mais por TH ao dia que um de ${efficiency} W/TH. `,
            `${efficiency} W/TH é o nível mais eficiente à venda na GoMining. Você pode pagar para melhorar a eficiência do seu minerador. A calculadora de NFT estima quanto tempo a economia de energia leva para cobrir o custo da melhoria.`
          ]
        }
      ]
    },
    {
      id: 'discounts',
      question: 'Como funcionam os descontos da GoMining?',
      answer: [
        {
          paragraph: [
            'Os descontos reduzem o custo da energia elétrica e a taxa de serviço na mesma proporção. ',
            { text: 'A GoMining soma os descontos aplicáveis', href: docs.maintenance },
            '.'
          ]
        },
        {
          list: [
            [`Ao pagar a manutenção em tokens GOMINING, você ganha 1% de desconto a cada 18 dias de taxas cobertos pelo saldo da carteira e pelos tokens bloqueados elegíveis. O desconto chega a ${maxDiscount}% se o saldo cobrir 360 dias.`],
            ['O nível VIP Elite dá até 6% de desconto. Seu nível pode depender da sua potência de mineração, dos seus votos de veGOMINING ou das suas indicações.'],
            ['Ao clicar no botão de serviço da fazenda de mineração, o desconto sobe 0,3 ponto percentual a cada dia consecutivo, até chegar a 3% no décimo dia. Se você pular um dia, a contagem recomeça.'],
            ['Depois do período de teste, quem usa o modo de mineração recebe um desconto adicional. A GoMining não divulga o percentual.']
          ]
        },
        { paragraph: ['Informe o desconto total no campo de desconto de qualquer uma das duas calculadoras.'] }
      ]
    },
    {
      id: 'payback',
      question: 'Quanto tempo leva para recuperar o investimento?',
      answer: [
        {
          paragraph: [
            'Divida o preço de compra pelo lucro líquido diário após as taxas de manutenção. ',
            `1 TH a ${efficiency} W/TH ${market.miners.some(miner => miner.power === 1) ? 'custa' : 'tem preço estimado de'} ${money(market.basePriceUsd)}. A estimativa usa o pagamento de ${date}. ${payback(paybackDays, 'Sem desconto')} `,
            `${payback(discountedPaybackDays, `Com ${maxDiscount}% de desconto`)} `,
            'O cálculo considera que o preço do Bitcoin e a recompensa permanecem constantes. Use a calculadora de investimento para estimar o prazo para o seu orçamento.'
          ]
        }
      ]
    },
    {
      id: 'falling-rewards',
      question: 'Por que as recompensas de mineração caem?',
      answer: [
        {
          paragraph: [
            'A causa mais comum é o aumento da dificuldade de mineração do Bitcoin. Quando a potência de mineração da rede aumenta, a recompensa por TH cai. ',
            { text: 'A GoMining aponta a dificuldade de mineração como o principal fator', href: docs.about },
            '. ',
            'A recompensa por bloco também cai pela metade aproximadamente a cada quatro anos. Em abril de 2024, ela passou de 6,25 para 3,125 BTC. ',
            'A recompensa é paga em Bitcoin e as taxas são definidas em dólares. Quando o preço do Bitcoin cai, sobra menos após pagar as taxas.'
          ]
        },
        {
          paragraph: [
            change === 0
              ? `Em ${date}, a GoMining pagou ${money(market.rewardUsdPerThDay, 4)} por TH.`
              : `Em ${date}, a GoMining pagou ${money(market.rewardUsdPerThDay, 4)} por TH, ${number(Math.abs(change), 0)}% ${change < 0 ? 'abaixo' : 'acima'} da média de ${money(average, 4)} dos últimos 365 dias.`
          ]
        }
      ]
    }
  ]
}
