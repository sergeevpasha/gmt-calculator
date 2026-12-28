import type { FaqItem, FaqValues, GOMINING_DOCS } from '../faq'
import type { MarketData } from '../gomining'
import { SITE_URL } from '../site'
import type { localeFormats } from './format'
import { LOCALES, REWARD_PROTECTION_PATHS } from './routes'

export function buildFrenchFaq (
  market: MarketData,
  { efficiency, perWatt, electricity, maintenance, net, netDiscounted, average, change, paybackDays, discountedPaybackDays }: FaqValues,
  { money, number, date: formatDate }: ReturnType<typeof localeFormats>,
  maxDiscount: number,
  docs: typeof GOMINING_DOCS
): FaqItem[] {
  const date = formatDate(market.incomeDate, { day: 'numeric', month: 'long', year: 'numeric' })
  // A day whose maintenance was higher pays zero under GoMining's reward protection, not a loss.
  const result = (value: number) => value >= 0 ? `un bénéfice de ${money(value, 4)}` : 'un versement nul'
  const payback = (days: number | null, assumption: string) => {
    if (days === null) {
      return `${assumption}, l’investissement ne peut pas être récupéré à ce paiement\u00A0: la maintenance dépasse la récompense et la protection des récompenses ne verse rien au mineur.`
    }
    const years = days < 730 ? '' : ` (environ ${number(days / 365, 1, 1)} ans)`
    return `${assumption}, il faudrait ${number(days, 0)} jours${years} pour récupérer l’investissement.`
  }

  return [
    {
      id: 'profitable',
      question: 'GoMining est-il rentable\u202F?',
      answer: [
        { paragraph: ['La rentabilité dépend du cours du Bitcoin, de la difficulté de minage et de vos réductions. Ces trois facteurs peuvent évoluer d’un jour à l’autre.'] },
        {
          paragraph: [
            `Le ${date}, GoMining a versé ${money(market.rewardUsdPerThDay, 4)} par TH. Les frais de maintenance d’un mineur à ${efficiency} W/TH étaient de ${money(maintenance, 4)} par TH avant réduction. `,
            `Cela représente ${result(net)} par TH sans réduction et ${result(netDiscounted)} par TH avec la réduction de ${maxDiscount}\u00A0% liée au paiement en jetons GOMINING. `,
            ...(net < 0
              ? [
                  'Quand la maintenance dépasse la récompense, ',
                  { text: 'la protection des récompenses de GoMining', href: docs.rewards },
                  ` verse zéro pour la journée au lieu d’une perte\u00A0: avant réduction, la maintenance dépassait la récompense de ${money(-net, 4)} par TH. Seul un mineur sans protection paie cette différence, quand la maintenance est payée en GOMINING sans réinvestissement. `
                ]
              : []),
            'Avec la protection des récompenses, un mineur dont la maintenance dépasse la récompense ne reçoit rien ce jour-là\u00A0: ',
            { text: 'voyez pourquoi, et quand le vôtre redevient rentable', href: `${SITE_URL}${REWARD_PROTECTION_PATHS.fr}`, hreflang: LOCALES.fr.tag },
            '. Les prochains versements peuvent varier. Saisissez vos propres données dans le calculateur avant d’acheter.'
          ]
        }
      ]
    },
    {
      id: 'daily-reward',
      question: 'Comment GoMining calcule-t-il la récompense de minage quotidienne\u202F?',
      answer: [
        {
          paragraph: [
            'Le pool GoMining mine du bitcoin et répartit la récompense quotidienne selon la puissance de minage. Pour calculer la récompense brute, multipliez le versement par TH par la puissance du mineur en TH. ',
            'Pour obtenir la récompense nette, appliquez les réductions au coût de l’électricité et aux frais de service, puis déduisez ces frais de la récompense brute. La formule figure dans la ',
            { text: 'documentation GoMining', href: docs.maintenance },
            '.'
          ]
        },
        {
          paragraph: [
            `Le ${date}, le versement était de ${number(market.rewardSatPerThDay, 2, 2)} sat (${money(market.rewardUsdPerThDay, 4)}) par TH. `,
            'En mode minage, GoMining crédite la récompense une fois par jour, généralement entre 02:00 et 05:00 UTC. Si les frais dépassent la récompense, ',
            { text: 'le versement du jour est nul', href: docs.rewards },
            '.'
          ]
        }
      ]
    },
    {
      id: 'maintenance-fees',
      question: 'À quoi correspondent les frais de maintenance\u202F?',
      answer: [
        {
          paragraph: [
            'GoMining déduit le coût de l’électricité et les frais de service de la récompense quotidienne. Les montants sont fixés en dollars et convertis au cours du Bitcoin du jour. ',
            { text: 'Voyez comment GoMining calcule ces frais', href: docs.about },
            '.'
          ]
        },
        {
          list: [
            [`Coût de l’électricité = prix par kWh × 24 ÷ 1\u202F000 × W/TH × TH. GoMining facture ${money(market.kwhPriceUsd, 3)} par kWh. Chaque W/TH coûte ${money(perWatt, 4)} par TH et par jour. À ${efficiency} W/TH, l’électricité coûte ${money(electricity, 4)} par TH et par jour.`],
            [`Les frais de service sont fixes\u202F: ${money(market.serviceUsdPerThDay, 4)} par TH et par jour, quelle que soit l’efficacité énergétique.`]
          ]
        }
      ]
    },
    {
      id: 'w-th',
      question: 'Que signifie W/TH\u202F?',
      answer: [
        {
          paragraph: [
            'Watts par térahash. Cette unité indique la puissance électrique nécessaire pour chaque TH de puissance de minage. Plus la valeur est basse, plus ',
            { text: 'le mineur économise de l’électricité', href: docs.efficiency },
            '. ',
            `Chaque W/TH supplémentaire coûte ${money(perWatt, 4)} par TH et par jour. Un mineur à ${efficiency + 3} W/TH paie donc ${money(perWatt * 3, 4)} de plus par TH et par jour qu’un mineur à ${efficiency} W/TH. `,
            `Les mineurs les plus efficaces en vente sur GoMining affichent ${efficiency} W/TH. Vous pouvez payer pour améliorer l’efficacité de votre mineur. L’onglet Mineur NFT estime le temps nécessaire pour couvrir le coût de l’amélioration grâce aux économies d’électricité.`
          ]
        }
      ]
    },
    {
      id: 'discounts',
      question: 'Comment fonctionnent les réductions GoMining\u202F?',
      answer: [
        {
          paragraph: [
            'Les réductions s’appliquent dans la même proportion au coût de l’électricité et aux frais de service. ',
            { text: 'GoMining additionne les réductions applicables', href: docs.maintenance },
            '.'
          ]
        },
        {
          list: [
            [`Si vous payez les frais de maintenance en jetons GOMINING, vous obtenez 1\u00A0% de réduction par tranche de 18 jours de frais couverts par le solde du portefeuille et les jetons bloqués éligibles. La réduction atteint ${maxDiscount}\u00A0% à partir de 360 jours couverts.`],
            ['Le niveau VIP Elite donne droit à une réduction pouvant atteindre 6\u00A0%. Votre niveau peut dépendre de votre puissance de minage, de vos votes veGOMINING ou de vos parrainages.'],
            ['En cliquant sur le bouton de service de la ferme de minage, vous augmentez la réduction de 0,3 point de pourcentage par jour consécutif, jusqu’à 3\u00A0% le dixième jour. Si vous sautez un jour, le compteur repart de zéro.'],
            ['Après la période d’essai, les utilisateurs du mode minage bénéficient d’une réduction supplémentaire. GoMining ne communique pas son taux.']
          ]
        },
        { paragraph: ['Saisissez la réduction totale dans le champ Réduction GoMining de l’un ou l’autre onglet.'] }
      ]
    },
    {
      id: 'payback',
      question: 'Combien de temps faut-il pour récupérer son investissement\u202F?',
      answer: [
        {
          paragraph: [
            'Divisez le prix d’achat par le bénéfice net quotidien après les frais de maintenance. ',
            `À ${efficiency} W/TH, ${market.miners.some(miner => miner.power === 1) ? 'le prix de 1 TH est de' : 'le prix de 1 TH est estimé à'} ${money(market.basePriceUsd)}. L’estimation repose sur le versement du ${date}. ${payback(paybackDays, 'Sans réduction')} `,
            `${payback(discountedPaybackDays, `Avec une réduction de ${maxDiscount}\u00A0%`)} `,
            'Le calcul suppose que le cours du Bitcoin et la récompense restent constants. Utilisez l’onglet Investissement pour estimer le délai correspondant à votre budget.'
          ]
        }
      ]
    },
    {
      id: 'falling-rewards',
      question: 'Pourquoi les récompenses de minage diminuent-elles\u202F?',
      answer: [
        {
          paragraph: [
            'La cause la plus fréquente est la hausse de la difficulté de minage du Bitcoin. Quand la puissance de minage du réseau augmente, la récompense par TH baisse. ',
            { text: 'GoMining cite la difficulté de minage comme facteur principal', href: docs.about },
            '. ',
            'La récompense par bloc est aussi divisée par deux environ tous les quatre ans. En avril 2024, elle est passée de 6,25 à 3,125 BTC. ',
            'La récompense est versée en bitcoins et les frais sont fixés en dollars. Quand le cours du Bitcoin baisse, il reste moins après déduction des frais.'
          ]
        },
        {
          paragraph: [
            change === 0
              ? `Le ${date}, GoMining a versé ${money(market.rewardUsdPerThDay, 4)} par TH.`
              : `Le ${date}, GoMining a versé ${money(market.rewardUsdPerThDay, 4)} par TH, soit ${number(Math.abs(change), 0)}\u00A0% ${change < 0 ? 'en dessous' : 'au-dessus'} de la moyenne sur 365 jours (${money(average, 4)}).`
          ]
        }
      ]
    }
  ]
}
