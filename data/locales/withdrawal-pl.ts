import type { WithdrawalCopy } from './withdrawal-en'

const plural = new Intl.PluralRules('pl-PL')
const dayWord = (count: number) => {
  const form = plural.select(count)
  return form === 'one' ? 'dzień' : form === 'other' ? 'dnia' : 'dni'
}

// Polish copy for the BTC withdrawal calculator. GoMining's app calls it wypłata ("Utworzono zlecenie wypłaty BTC").
// The app's Polish file lacks the security pause and Bonus miner strings, and GoMining's docs have no Polish version,
// so those quotes are translated from English, and the page says so.
export const pl: WithdrawalCopy = {
  title: 'Kalkulator wypłaty BTC z GoMining: minimum, opłata i dni',
  description: 'Kiedy Twoja koparka GoMining może wypłacić BTC? Sprawdź, po ilu dniach nagrody osiągną minimum wypłaty, ile kosztuje opłata i przy jakim saldzie spada do 1%.',
  headingPrefix: 'Kalkulator wypłaty BTC z GoMining:',
  heading: 'kiedy możesz wypłacić?',
  intro: 'GoMining zbiera Twoje nagrody w BTC w wirtualnym portfelu, a Ty wypłacasz je ręcznie, gdy osiągną minimum. Wpisz swoją koparkę i portfel, aby zobaczyć, ile dni to potrwa przy ostatniej wypłacie, ile kosztuje Cię opłata i przy jakiej wypłacie spada.',
  goMining: 'GoMining',
  yours: 'Twoje dane',
  miner: 'Twoja koparka',
  power: 'Moc',
  efficiency: 'Efektywność energetyczna',
  discount: 'Zniżka na utrzymanie',
  discountHint: 'Twoja łączna zniżka, tak jak pokazują ją Twoje dzienne nagrody.',
  wallet: 'Twój portfel BTC',
  balance: 'BTC w portfelu teraz',
  balanceHint: 'Saldo BTC Twojego wirtualnego portfela w sat (1 BTC = 100 000 000 sat).',
  minimum: 'Minimum wypłaty',
  fee: 'Opłata za wypłatę',
  defaultsHint: date => `Wartości GoMining z ${date}. Opłata nie jest stała, więc wpisz tę, którą pokazuje Twój ekran wypłaty.`,
  results: date => `Przy wypłacie z ${date}`,
  payoutLine: (sats, rate) => `${sats} sat/TH przy kursie BTC GoMining ${rate}`,
  receivedTile: 'Twoja koparka otrzymuje',
  receivedHint: 'Nagroda minus utrzymanie, z ochroną nagród: nigdy poniżej zera.',
  perDay: 'dziennie',
  sats: amount => `${amount} sat`,
  minimumTile: 'Dni do minimum',
  minimumHint: amount => `Aż portfel będzie miał ${amount}.`,
  days: (count, formatted) => `${formatted} ${dayWord(count)}`,
  now: 'Teraz',
  nowHint: 'Twój portfel ma już minimum.',
  never: 'Nigdy przy tej wypłacie',
  neverHint: 'Utrzymanie przewyższa nagrodę, więc ochrona nagród utrzymuje na zerze to, co otrzymuje ta koparka.',
  neverEven: 'Utrzymanie równa się nagrodzie, więc ta koparka nic nie otrzymuje.',
  protectionLink: 'Dlaczego nic nie dostaje i kiedy znów zarobi',
  feeTile: 'Opłata',
  feeShare: (share, amount) => `${share} wypłaty ${amount}`,
  feeArrives: amount => `Opłata jest potrącana z wypłacanej kwoty: dociera ${amount}.`,
  feeDays: days => `${days} wydobycia`,
  feeDaysNever: 'Dni wydobycia, które kosztuje: nigdy przy tej wypłacie',
  balanceShare: (share, amount) => `Gdy wypłacisz całe ${amount}, opłata wyniesie ${share}.`,
  stepsTitle: 'Przy jakiej wypłacie spada opłata',
  stepsTable: 'Wypłata, przy której opłata stanowi każdy z udziałów, i dni, po których portfel będzie ją miał',
  shareColumn: 'Opłata',
  amountColumn: 'Wypłata',
  usdColumn: 'W USD',
  daysColumn: 'Dni od dziś',
  belowMinimum: share => `Już minimum utrzymuje opłatę poniżej ${share}`,
  stepsHint: 'Udział opłaty = opłata ÷ wypłacana kwota. Wypłata przy danym udziale = opłata ÷ ten udział. USD po kursie BTC z dnia wypłaty.',
  assumptions: 'Dni obowiązują przy tej wypłacie, przy pozostałych warunkach bez zmian: trudność sieci i kurs BTC zmieniają to, co otrzymuje koparka, więc nie są prognozą. Zakładają, że nagrody zostają w portfelu, bo reinwestycja zamienia je na TH lub tokeny.',
  howTitle: 'Jak wypłacić nagrody w BTC',
  howIntro: 'Kroki GoMining z przewodnika „Withdraw crypto” (po angielsku):',
  howSteps: [
    'Otwórz portfel i dotknij Wypłać.',
    'Wybierz BTC i sieć Bitcoin.',
    'Wpisz adres odbiorcy i kwotę. Adres możesz zapisać jako domyślny.',
    'Sprawdź opłatę i to, co dotrze, a potem potwierdź uwierzytelnianiem dwuskładnikowym i kodem, który GoMining wysyła na Twój e-mail.'
  ],
  checkQuoteIntro: 'Przed potwierdzeniem GoMining pisze (tłumaczenie z angielskiego):',
  checkQuote: 'Sprawdź opłatę i kwotę, która faktycznie dotrze.',
  needsTitle: 'Czego potrzebujesz',
  needs: [
    { title: 'KYC i koparka utworzona w GoMining', text: 'Nagrody w BTC wypłacasz ręcznie, gdy przejdziesz KYC i masz co najmniej jedną koparkę utworzoną bezpośrednio w GoMining. Koparki kupione na rynku wtórnym lub zaimportowane się nie liczą.', quote: '', source: 'rewards' },
    { title: '2FA i kod z e-maila', text: 'Każdą wypłatę potwierdzasz uwierzytelnianiem dwuskładnikowym i kodem, który GoMining wysyła na Twój e-mail.', quote: '', source: 'withdraw' },
    { title: '12 godzin przerwy po zmianach bezpieczeństwa', text: 'Zmiana e-maila lub hasła albo wyłączenie 2FA wstrzymuje wypłaty i sprzedaż koparek na 12 godzin. Aplikacja GoMining (tłumaczenie z angielskiego):', quote: 'Jeśli zmienisz ustawienia bezpieczeństwa, wypłaty i sprzedaż będą niedostępne przez następne 12 godzin', source: 'app' },
    { title: 'Jedno zlecenie naraz', text: 'Nowa wypłata czeka, aż zakończy się ta w toku. Aplikacja GoMining:', quote: 'W danym momencie możesz mieć tylko 1 aktywne zlecenie wypłaty', source: 'app' },
    { title: 'Kontrola Travel Rule w EOG', text: 'W EOG wypłata na zewnętrzny portfel wymaga wskazania odbiorcy zgodnie z Travel Rule z MiCA i TFR. Kwota jest blokowana na czas kontroli i wraca, jeśli kontrola się nie powiedzie, a naraz przetwarzana jest tylko jedna wypłata.', quote: '', source: 'withdraw' },
    { title: 'W ciągu 1 godziny, z opłatą, która się zmienia', text: 'Dokumentacja nagród GoMining (tłumaczenie z angielskiego):', quote: 'Po potwierdzeniu wypłaty Twoje BTC docierają w ciągu 1 godziny. Opłata nie jest stała: zależy od obciążenia sieci Bitcoin, warunków rynkowych i dostawcy usług przechowywania, który obsługuje Twoje konto', source: 'rewards' },
    { title: 'Nagrody z Bonus minera są ważne 90 dni', text: 'Nagrody z Bonus minera można wypłacić dopiero po utworzeniu koparki. Aplikacja GoMining (tłumaczenie z angielskiego):', quote: 'Nagrody z Bonus minera są dostępne przez 90 dni od dnia, w którym zostały zdobyte. Utwórz koparkę, aby je zabezpieczyć i wypłacić', source: 'app' }
  ],
  historyTitle: 'Jak zmieniała się opłata',
  history: [
    { date: '2025-04-16', post: 3703, text: 'GoMining wyłączyło automatyczne wypłaty BTC. Do wyboru były szybkie wypłaty z opłatą i darmowa z oczekiwaniem:', quote: 'Fee-free option with a 24hr wait' },
    { date: '2026-07-06', post: 4484, text: 'Opłata spadła z 6000 sat do 200 sat, a darmowa opcja 24-godzinna zniknęła:', quote: 'You can now withdraw BTC from 1,200 sat with a 200 sat fee. … The free 24-hour withdrawal option has been retired' },
    { date: '2026-12-01', post: 4618, text: 'Na pytanie „Dlaczego zmieniła się moja opłata za wypłatę BTC?” GoMining odpowiedziało, że opłata zależy od obciążenia sieci i dostawcy usług przechowywania:', quote: 'Withdrawal fees are not fixed. They depend on network load and, for BTC, on the custody provider that serves your account.' }
  ],
  englishPost: 'GoMining publikuje na Telegramie tylko po angielsku, więc te cytaty są w oryginale.',
  postLink: date => `GoMining na Telegramie, ${date}`,
  scamTitle: 'Nikt nie odblokowuje wypłaty w wiadomości prywatnej',
  scamText: 'Cotygodniowe odpowiedzi GoMining o wypłacie BTC kończą się ostrzeżeniem: jeśli ktoś w wiadomości prywatnej prosi Cię o „weryfikację” konta, aby odblokować wypłatę, to nie GoMining.',
  scamQuote: 'if someone in DMs asks you to "validate" your account to unlock a withdrawal, it isn\'t us',
  appWording: 'Brzmienie aplikacji GoMining',
  rewardsDocs: 'Dokumentacja nagród GoMining (po angielsku)',
  withdrawDocs: 'Przewodnik GoMining „Withdraw crypto” (po angielsku)',
  sourcesTitle: date => `Źródła, sprawdzone ${date}`,
  sources: {
    rewards: 'Dokumentacja nagród: wypłata nagród w BTC (po angielsku)',
    withdraw: 'Withdraw crypto: kroki, opłaty, tryb bezpieczeństwa i EOG (po angielsku)',
    app: 'Brzmienie aplikacji GoMining: wypłaty, bezpieczeństwo i nagrody z Bonus minera',
    payout: 'Dzienna wypłata, cena kWh i opłata serwisowa (API)',
    history: 'Wypłaty zapisane przez gmt.guru (API)'
  },
  sourcesLanguage: 'Aplikacja GoMining nie ma polskiego brzmienia komunikatów o przerwie po zmianach bezpieczeństwa i o nagrodach z Bonus minera, więc są one przetłumaczone z jej wersji angielskiej, a dokumentacja GoMining nie ma wersji polskiej, więc jej cytaty są przetłumaczone, a linki prowadzą do dokumentacji angielskiej.',
  errors: {
    miner: (min, max, power) => `Wpisz pełne TH od 1 do ${power}, efektywność energetyczną od ${min} do ${max} W/TH i zniżkę od 0 do 100%.`,
    wallet: 'Wpisz pełne sat: saldo od 0, minimum co najmniej 1 sat i opłatę niższą niż minimum.',
    noRecords: 'Nie zapisano jeszcze żadnej wypłaty.',
    history: 'Nie udało się wczytać zapisanych wypłat. Odśwież stronę, aby spróbować ponownie.'
  }
}
