import type { FaqItem, FaqValues, GOMINING_DOCS } from '../faq'
import type { MarketData } from '../gomining'
import { SITE_URL } from '../site'
import type { localeFormats } from './format'
import { LOCALES, REWARD_PROTECTION_PATHS } from './routes'

export function buildPolishFaq (
  market: MarketData,
  { efficiency, perWatt, electricity, maintenance, net, netDiscounted, average, change, paybackDays, discountedPaybackDays }: FaqValues,
  { money, number, date: formatDate }: ReturnType<typeof localeFormats>,
  maxDiscount: number,
  docs: typeof GOMINING_DOCS
): FaqItem[] {
  const date = formatDate(market.incomeDate, { day: 'numeric', month: 'long', year: 'numeric' })
  // A day whose maintenance was higher pays zero under GoMining's reward protection, not a loss.
  const result = (value: number) => value >= 0 ? `zysk ${money(value, 4)}` : 'zerową wypłatę'
  const payback = (days: number | null, assumption: string) => {
    if (days === null) {
      return `${assumption} inwestycja się nie zwróci przy tej wypłacie: utrzymanie przewyższa nagrodę, a ochrona nagród nic koparce nie wypłaca.`
    }
    const years = days < 730 ? '' : ` (ok. ${number(days / 365, 1, 1)} roku)`
    return `${assumption} inwestycja zwróciłaby się po ${number(days, 0)} dniach${years}.`
  }

  return [
    {
      id: 'profitable',
      question: 'Czy GoMining się opłaca?',
      answer: [
        { paragraph: ['Zysk zależy od kursu bitcoina, trudności wydobycia i dostępnych zniżek. Wszystkie te czynniki mogą się zmieniać z dnia na dzień.'] },
        {
          paragraph: [
            `W dniu ${date} pula GoMining wypłaciła ${money(market.rewardUsdPerThDay, 4)} za TH. Koszty utrzymania koparki o efektywności ${efficiency} W/TH wynosiły przed zniżką ${money(maintenance, 4)} za TH. `,
            `W przeliczeniu na 1 TH dawało to ${result(net)} bez zniżki oraz ${result(netDiscounted)} przy zniżce ${maxDiscount}% za opłacanie kosztów w tokenach GOMINING. `,
            ...(net < 0
              ? [
                  'Gdy utrzymanie przewyższa nagrodę, ',
                  { text: 'ochrona nagród GoMining', href: docs.rewards },
                  ` wypłaca za ten dzień zero zamiast straty: przed zniżką utrzymanie było o ${money(-net, 4)} na TH wyższe niż nagroda. Tę różnicę płaci tylko koparka bez ochrony, gdy utrzymanie jest opłacane w GOMINING bez reinwestycji. `
                ]
              : []),
            'Przy ochronie nagród koparka, której utrzymanie przewyższa nagrodę, nie otrzymuje tego dnia nic: ',
            { text: 'zobacz dlaczego i kiedy Twoja znów zarobi', href: `${SITE_URL}${REWARD_PROTECTION_PATHS.pl}`, hreflang: LOCALES.pl.tag },
            '. Przyszłe wypłaty mogą się różnić. Przed zakupem podstaw własne dane do kalkulatora.'
          ]
        }
      ]
    },
    {
      id: 'daily-reward',
      question: 'Jak obliczyć dzienną nagrodę za wydobycie?',
      answer: [
        {
          paragraph: [
            'Pula GoMining wydobywa bitcoiny i dzieli dzienną nagrodę proporcjonalnie do mocy wydobywczej. Aby obliczyć nagrodę brutto, pomnóż wypłatę za TH przez moc koparki w TH. ',
            'Aby obliczyć nagrodę netto, pomniejsz koszt prądu i opłatę serwisową o zniżki, po czym odejmij te koszty od nagrody brutto. Wzór znajdziesz w ',
            { text: 'dokumentacji GoMining', href: docs.maintenance },
            '.'
          ]
        },
        {
          paragraph: [
            `W dniu ${date} wypłata wyniosła ${number(market.rewardSatPerThDay, 2, 2)} sat (${money(market.rewardUsdPerThDay, 4)}) za TH. `,
            'W trybie Mining GoMining nalicza nagrody raz dziennie, zwykle między 02:00 a 05:00 UTC. Gdy koszty przewyższają nagrodę, ',
            { text: 'wypłata za ten dzień wynosi zero', href: docs.rewards },
            '.'
          ]
        }
      ]
    },
    {
      id: 'maintenance-fees',
      question: 'Co składa się na koszty utrzymania?',
      answer: [
        {
          paragraph: [
            'GoMining potrąca z dziennej nagrody koszt energii elektrycznej i opłatę serwisową. Obie stawki są ustalane w USD i przeliczane według kursu bitcoina z danego dnia. ',
            { text: 'Sprawdź, jak GoMining nalicza te opłaty', href: docs.about },
            '.'
          ]
        },
        {
          list: [
            [`Koszt prądu = cena za kWh × 24 ÷ 1000 × W/TH × TH. GoMining nalicza ${money(market.kwhPriceUsd, 3)} za kWh. Każdy W/TH kosztuje dziennie ${money(perWatt, 4)} za TH. Przy ${efficiency} W/TH prąd kosztuje ${money(electricity, 4)} za TH dziennie.`],
            [`Opłata serwisowa wynosi ${money(market.serviceUsdPerThDay, 4)} za TH dziennie, niezależnie od efektywności koparki.`]
          ]
        }
      ]
    },
    {
      id: 'w-th',
      question: 'Co oznacza W/TH?',
      answer: [
        {
          paragraph: [
            'Waty na terahasz to miara mocy elektrycznej potrzebnej do uzyskania 1 TH mocy wydobywczej. Im niższa wartość, tym ',
            { text: 'mniej prądu zużywa koparka', href: docs.efficiency },
            '. ',
            `Każdy dodatkowy W/TH podnosi dzienny koszt o ${money(perWatt, 4)} za TH. Prąd dla koparki o efektywności ${efficiency + 3} W/TH kosztuje więc o ${money(perWatt * 3, 4)} więcej za TH dziennie niż dla koparki o efektywności ${efficiency} W/TH. `,
            `Najefektywniejsze koparki w sprzedaży GoMining mają ${efficiency} W/TH. Efektywność posiadanej koparki można poprawić, kupując ulepszenie. Karta „Koparka NFT” pozwala oszacować, kiedy oszczędność na prądzie pokryje jego koszt.`
          ]
        }
      ]
    },
    {
      id: 'discounts',
      question: 'Jak działają zniżki GoMining?',
      answer: [
        {
          paragraph: [
            'Zniżki obniżają koszt prądu i opłatę serwisową o ten sam procent. ',
            { text: 'GoMining sumuje przysługujące zniżki', href: docs.maintenance },
            '.'
          ]
        },
        {
          list: [
            [`Przy płatności tokenami GOMINING otrzymujesz 1% zniżki za każde 18 dni kosztów pokrytych z salda portfela i kwalifikujących się zablokowanych tokenów. Zniżka sięga ${maxDiscount}% przy pokryciu co najmniej 360 dni.`],
            ['Poziom VIP Elite daje zniżkę do 6%. Poziom VIP zależy między innymi od mocy wydobywczej lub głosów veGOMINING.'],
            ['Za każdy kolejny dzień UTC, w którym naciśniesz przycisk Service na farmie wydobywczej, zniżka rośnie o 0,3 punktu procentowego. Po 10 dniach sięga 3%. Pominięcie dnia zeruje licznik.'],
            ['Użytkownicy trybu Mining otrzymują po okresie próbnym dodatkową zniżkę. Jej wysokość zależy od cykli Burn & Mint i wyników głosowań veGOMINING.']
          ]
        },
        { paragraph: ['Wpisz łączną zniżkę w polu „Zniżka GoMining” w dowolnej karcie kalkulatora.'] }
      ]
    },
    {
      id: 'payback',
      question: 'Ile trwa zwrot inwestycji?',
      answer: [
        {
          paragraph: [
            'Podziel cenę zakupu przez dzienny zysk netto po odjęciu kosztów utrzymania. ',
            `Przy ${efficiency} W/TH ${market.miners.some(miner => miner.power === 1) ? 'cena' : 'szacowana cena'} za 1 TH to ${money(market.basePriceUsd)}. Szacunek opiera się na wypłacie z ${date}. ${payback(paybackDays, 'Bez zniżki')} `,
            `${payback(discountedPaybackDays, `Przy zniżce ${maxDiscount}%`)} `,
            'Obliczenia zakładają stały kurs bitcoina i stałą nagrodę. W karcie „Inwestycja” możesz oszacować czas zwrotu dla swojego budżetu.'
          ]
        }
      ]
    },
    {
      id: 'falling-rewards',
      question: 'Dlaczego nagrody za wydobycie spadają?',
      answer: [
        {
          paragraph: [
            'Gdy rośnie łączna moc wydobywcza sieci, na 1 TH przypada mniejsza część nagród z wydobycia bloków. ',
            { text: 'GoMining wskazuje trudność wydobycia jako główny czynnik', href: docs.about },
            '. ',
            'Nagroda za blok spada o połowę mniej więcej co cztery lata. W kwietniu 2024 r. zmalała z 6,25 do 3,125 BTC. ',
            'GoMining wypłaca nagrody w bitcoinie, a opłaty ustala w dolarach. Przy niższym kursie bitcoina po odjęciu kosztów utrzymania zostaje mniej.'
          ]
        },
        {
          paragraph: [
            change === 0
              ? `W dniu ${date} pula GoMining wypłaciła ${money(market.rewardUsdPerThDay, 4)} za TH.`
              : `W dniu ${date} pula GoMining wypłaciła ${money(market.rewardUsdPerThDay, 4)} za TH, o ${number(Math.abs(change), 0)}% ${change < 0 ? 'mniej' : 'więcej'} od średniej z ostatnich 365 dni (${money(average, 4)}).`
          ]
        }
      ]
    }
  ]
}
