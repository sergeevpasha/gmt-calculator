import type { HistoryPoint, MarketData } from '~/data/gomining'
import { checkedDay } from '~/utils/protectionCheck'
import type { CheckedDay } from '~/utils/protectionCheck'
import type { SavedMiner } from '~/utils/savedMiner'

// When a GoMining miner's BTC rewards can be withdrawn and what the withdrawal fee costs it: the withdrawal
// calculator. What the miner receives a day goes through the reward protection page's checkedDay, so through the
// homepage calculator's own margin (minerDay) and GoMining's reward protection: a protected miner receives nothing.
//
// GoMining takes the fee out of the amount withdrawn: its Withdraw crypto docs say "Check the fee and the amount that
// will actually arrive", and its July 6, 2026 post says "a 1,200 sat balance can be withdrawn instantly". So a
// 1,200 sat withdrawal with a 200 sat fee delivers 1,000 sat, and the fee's share is fee ÷ the amount withdrawn.
const SATS_PER_BTC = 100000000

// GoMining's BTC withdrawal minimum and fee from its July 6, 2026 post, the latest it published. No GoMining endpoint
// gives the current ones without a sign-in, and the fee varies, so the visitor can type what their own withdrawal
// screen shows. https://t.me/gomining/4484
export const WITHDRAWAL_DEFAULTS = { balanceSat: 0, minimumSat: 1200, feeSat: 200, date: '2026-07-06' }

// The fee shares the page shows the balance and days for, in %.
export const FEE_SHARES = [10, 5, 2, 1]

// An amount in sat, in USD at a BTC rate.
export function satToUsd (sat: number, btcPriceUsd: number) {
  return sat / SATS_PER_BTC * btcPriceUsd
}

// Whole days for a wallet holding `balance` sat to reach `amount` sat at `perDay` sat a day, rewards left in the
// wallet: ceil((amount − balance) ÷ per day). 0 when the balance already reaches it, and null when the miner
// receives nothing and so never reaches it at this payout.
export function daysToAmount (amount: number, balance: number, perDay: number) {
  if (balance >= amount) { return 0 }
  if (!(perDay > 0)) { return null }
  return Math.ceil((amount - balance) / perDay)
}

// The fee as a share of a withdrawal of `amount` sat, as a fraction: fee ÷ amount.
export function feeShare (fee: number, amount: number) {
  return amount > 0 ? fee / amount : Infinity
}

// The days of mining the fee costs at `perDay` sat a day: fee ÷ per day. null when the miner receives nothing.
export function feeDays (fee: number, perDay: number) {
  return perDay > 0 ? fee / perDay : null
}

// The withdrawal, in sat, at which the fee is `share` of it (a fraction): fee ÷ share.
export function amountForShare (fee: number, share: number) {
  return fee / share
}

export interface Wallet {
  // What the virtual wallet holds now, the withdrawal minimum and the fee, all in sat.
  balanceSat: number
  minimumSat: number
  feeSat: number
}

export interface FeeStep {
  // The fee's share, %.
  percent: number
  // The withdrawal at which the fee is that share, sat and USD at the record's BTC rate.
  amountSat: number
  amountUsd: number
  // Below the minimum: a withdrawal of the minimum already keeps the fee under this share.
  belowMinimum: boolean
  // Days from the balance to that withdrawal, null when the miner never gets there at this payout.
  days: number | null
}

export interface WithdrawalPlan {
  day: CheckedDay
  // What the miner receives a day under reward protection, sat and USD.
  perDaySat: number
  perDayUsd: number
  // Days from the balance to the minimum, null when it never gets there at this payout.
  minimumDays: number | null
  // The fee as a share of a withdrawal of the minimum, and what arrives from it, sat.
  minimumShare: number
  minimumArrivesSat: number
  // When the balance already reaches the minimum: the fee as a share of withdrawing all of it.
  balanceShare: number | null
  // The days of mining the fee costs, null when the miner receives nothing.
  feeDays: number | null
  feeUsd: number
  steps: FeeStep[]
}

// The miner's withdrawal at the latest recorded payout. `points` is the stored series, oldest first; undefined when
// it is empty.
export function withdrawalPlan (points: HistoryPoint[], miner: SavedMiner, market: MarketData, wallet: Wallet): WithdrawalPlan | undefined {
  const point = points.at(-1)
  if (!point) { return undefined }
  const day = checkedDay(point, miner, market)
  const perDay = day.receivedSat
  const { balanceSat, minimumSat, feeSat } = wallet
  const steps = FEE_SHARES.map((percent) => {
    const amount = amountForShare(feeSat, percent / 100)
    const belowMinimum = amount < minimumSat
    return {
      percent,
      amountSat: amount,
      amountUsd: satToUsd(amount, point.btcPriceUsd),
      belowMinimum,
      days: belowMinimum ? null : daysToAmount(amount, balanceSat, perDay)
    }
  })
  return {
    day,
    perDaySat: perDay,
    perDayUsd: day.receivedUsd,
    minimumDays: daysToAmount(minimumSat, balanceSat, perDay),
    minimumShare: feeShare(feeSat, minimumSat),
    minimumArrivesSat: minimumSat - feeSat,
    balanceShare: balanceSat >= minimumSat ? feeShare(feeSat, balanceSat) : null,
    feeDays: feeDays(feeSat, perDay),
    feeUsd: satToUsd(feeSat, point.btcPriceUsd),
    steps
  }
}

// The wallet fields as numbers, or null while they can't be calculated: whole sat, a minimum of at least 1 sat and a
// fee below it, so something arrives.
export function readWallet (balance: number | string, minimum: number | string, fee: number | string): Wallet | null {
  const values = [balance, minimum, fee]
  if (values.some(value => typeof value !== 'number' || !Number.isInteger(value) || value < 0)) { return null }
  const [balanceSat, minimumSat, feeSat] = values as number[]
  if (minimumSat < 1 || feeSat >= minimumSat) { return null }
  return { balanceSat, minimumSat, feeSat }
}
