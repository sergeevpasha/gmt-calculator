import { EFFICIENCY_RANGE } from '~/data/efficiency'
import { priceOnLadder } from '~/data/gomining'
import type { MarketData } from '~/data/gomining'
import { electricityUsdPerThDay, minerFeeUsd } from '~/utils/minerFees'
import { addedUsd, breakevenEfficiency, isProtected, protectedPaybackDays, receivedUsd, receivesMore } from '~/utils/rewardProtection'

export const INVESTMENT_BUDGETS = [500, 1000, 5000, 10000] as const

export interface UpgradeOption {
  // Target W/TH level.
  efficiency: number
  // What the upgrade costs, USD: the list price, less any promo code applied.
  cost: number
  // GoMining's list price for the upgrade, USD.
  listCost: number
  // Electricity saved per day at the current discount, USD.
  savingPerDay: number
  // What the upgrade adds to the miner's received payout per day under reward protection, USD: received at the
  // target minus received now, at the same payout. Equal to the saving when the miner earns at both levels.
  addedPerDay: number
  // Days for what the upgrade adds to repay it, or null when it adds nothing at this payout.
  paybackDays: number | null
  // Days for the fee saving to repay the upgrade with reward protection off, or null when it never does.
  feePaybackDays: number | null
  // The miner is still under reward protection at the target efficiency.
  protectedAfter: boolean
  // GoMining-based value of this miner at the target efficiency, USD.
  minerValue: number
}

export interface MiningEstimate {
  // Satoshi per day.
  reward: number
  // USD per day after electricity and service fees, before display rounding: the margin, negative when
  // maintenance is higher than the reward. What a miner with reward protection off is left with.
  profit: number
  // USD per day GoMining credits under reward protection, which is on by default: the margin, or 0 below zero.
  received: number
  // Maintenance is higher than the reward, so reward protection holds the day at zero.
  protected: boolean
  // Electricity, USD per day.
  powerCostC1: number
  // Service fee, USD per day.
  serviceCostC2: number
  // Price of the miner, USD.
  price: number
  // Annual return on the investment with reward protection off, from the margin, %.
  rateOfInvestment: number
  // Annual return on the investment under reward protection, from what the miner receives, %.
  receivedRateOfInvestment: number
  // The W/TH below which this miner earns at this payout and discount (utils/rewardProtection.ts).
  breakeven: number
  power: number
  efficiency: number
}

export function estimatePaybackDays (price: number, dailyProfit: number) {
  return price > 0 && dailyProfit > 0 ? Math.ceil(price / dailyProfit) : null
}

const DECIMAL_BASE = BigInt(10)

function decimalProduct (exponent: number, ...factors: number[]) {
  // Represent the product as an integer times 10 to the given exponent.
  let coefficient = BigInt(1)
  for (const factor of factors) {
    const [mantissa, power = '0'] = String(factor).split('e')
    const [integer, fraction = ''] = mantissa.split('.')
    coefficient *= BigInt(integer + fraction)
    exponent += Number(power) - fraction.length
  }
  return { coefficient, exponent }
}

function discountMultiplier (discount: number) {
  const discountRate = decimalProduct(-2, discount)
  const discountExponent = Math.min(0, discountRate.exponent)
  const remaining = DECIMAL_BASE ** BigInt(-discountExponent) -
    discountRate.coefficient * DECIMAL_BASE ** BigInt(discountRate.exponent - discountExponent)
  return { coefficient: remaining, exponent: discountExponent }
}

// The list cost less `percentOff`, rounded half-up to the cent in exact decimals.
export function discountedUpgradeCost (listCost: number, percentOff: number) {
  if (!percentOff) {
    return listCost
  }
  const { coefficient, exponent } = decimalProduct(-2, listCost, 100 - percentOff)
  if (exponent >= -2) {
    return Number(`${coefficient}e${exponent}`)
  }
  const divisor = DECIMAL_BASE ** BigInt(-2 - exponent)
  return Number(`${(coefficient + divisor / BigInt(2)) / divisor}e-2`)
}

function upgradeSavings (cost: number, wattsSaved: number, kwhPrice: number, discount: number) {
  const electricity = decimalProduct(-3, wattsSaved, 24, kwhPrice)
  const multiplier = discountMultiplier(discount)
  const saving = electricity.coefficient * multiplier.coefficient
  const exponent = electricity.exponent + multiplier.exponent
  const savingPerDay = Number(`${saving}e${exponent}`)

  // Divide in matching decimal units so an exact whole day never rounds up to the next day.
  const quote = decimalProduct(0, cost)
  const unit = Math.min(quote.exponent, exponent)
  const price = quote.coefficient * DECIMAL_BASE ** BigInt(quote.exponent - unit)
  const daily = saving * DECIMAL_BASE ** BigInt(exponent - unit)
  const paybackDays = price > 0 && daily > 0 ? Number((price + daily - BigInt(1)) / daily) : null
  return { savingPerDay, paybackDays }
}

function exactMargin (reward: number, btcPrice: number, kwhPrice: number, efficiency: number, service: number, discount: number) {
  const gross = decimalProduct(-8, reward, btcPrice)
  const electricity = decimalProduct(-3, kwhPrice, 24, efficiency)
  const serviceFee = decimalProduct(0, service)
  const { coefficient: remaining, exponent: discountExponent } = discountMultiplier(discount)
  // Align gross revenue and discounted fees before subtracting their integer coefficients.
  const exponent = Math.min(gross.exponent, electricity.exponent + discountExponent, serviceFee.exponent + discountExponent)
  const scale = (value: ReturnType<typeof decimalProduct>, shift = 0) =>
    value.coefficient * DECIMAL_BASE ** BigInt(value.exponent + shift - exponent)
  const net = scale(gross) - (scale(electricity, discountExponent) + scale(serviceFee, discountExponent)) * remaining
  return Number(`${net}e${exponent}`)
}

export const useInvest = (getMarket: () => MarketData) => {
  const round = (value: number) => parseFloat(value.toFixed(2))

  function minEfficiency () {
    return EFFICIENCY_RANGE.min
  }

  function maxEfficiency () {
    return EFFICIENCY_RANGE.max
  }

  function ladders () {
    return getMarket().ladders
  }

  // Efficiencies GoMining lists miner prices for.
  function publishedEfficiencies () {
    return ladders().map(ladder => ladder.efficiency)
  }

  function maxPower () {
    return Math.max(...ladders().map(ladder => ladder.presets[ladder.presets.length - 1].power))
  }

  function readMinerInputs (efficiency: number | '', power: number | '', discount: number | '') {
    if (efficiency === '' || !Number.isInteger(efficiency) || efficiency < minEfficiency() || efficiency > maxEfficiency()) {
      return null
    }
    if (power === '' || !Number.isInteger(power) || power < 1 || power > maxPower()) {
      return null
    }
    if (discount === '' || !Number.isFinite(discount) || discount < 0 || discount > 100) {
      return null
    }
    return { efficiency, power, discount }
  }

  // Sum of the per-TH valuation steps between two W/TH levels, from GoMining's powerUpgradePriceConfig.
  function stepSum (fromEfficiency: number, toEfficiency: number) {
    const steps = getMarket().powerUpgradeSteps
    let total = 0
    for (let level = fromEfficiency; level < toEfficiency; level++) {
      total += steps.find(step => step.toLevel === level)?.priceUsd ?? 0
    }
    return total
  }

  // GoMining publishes ladders for some efficiencies. A level it publishes is priced from that
  // ladder exactly. A level between two published ones is interpolated between them at the same power. A level
  // worse than every published one steps down from the least efficient ladder using GoMining's valuation steps.
  function priceAt (power: number, efficiency: number) {
    const list = ladders()
    const exact = list.find(ladder => ladder.efficiency === efficiency)
    if (exact) {
      return priceOnLadder(exact, power)
    }
    const lower = [...list].reverse().find(ladder => ladder.efficiency < efficiency)
    const upper = list.find(ladder => ladder.efficiency > efficiency)
    if (lower && upper) {
      const a = priceOnLadder(lower, power)
      const b = priceOnLadder(upper, power)
      return a + (b - a) * (efficiency - lower.efficiency) / (upper.efficiency - lower.efficiency)
    }
    if (lower) {
      return priceOnLadder(lower, power) - stepSum(lower.efficiency, efficiency) * power
    }
    return priceOnLadder(list[0], power) + stepSum(efficiency, list[0].efficiency) * power
  }

  // GoMining's getUpgradeEEPrice: what one TH is worth at `efficiency` relative to the efficiency it sells.
  // Negative for a worse (higher W/TH) miner. Fractional levels are interpolated the way GoMining does.
  function energyBonus (efficiency: number) {
    const market = getMarket()
    if (efficiency === market.referenceEfficiency) {
      return 0
    }
    const steps = market.powerUpgradeSteps
    const reference = steps.filter(step => step.toLevel >= market.referenceEfficiency).reduce((total, step) => total + step.priceUsd, 0)
    const atEfficiency = steps.filter(step => step.toLevel >= Math.floor(efficiency)).reduce((total, step) => {
      if (step.toLevel < efficiency) {
        return total + step.priceUsd * (1 - (efficiency - step.toLevel))
      }
      return total + step.priceUsd
    }, 0)
    return atEfficiency - reference
  }

  function minerPrice (power: number, efficiency: number) {
    return round(priceAt(power, efficiency))
  }

  // GoMining's published cost to improve a miner's efficiency, summed over the W/TH steps crossed.
  function efficiencyUpgradeCost (fromEfficiency: number, toEfficiency: number, power: number) {
    const perTerahash = getMarket().efficiencyUpgradeSteps
      .filter(step => step.toLevel >= toEfficiency && step.toLevel < fromEfficiency)
      .reduce((total, step) => total + step.priceUsd, 0)
    return round(perTerahash * power)
  }

  // Every efficiency upgrade open to this miner, what it costs with `percentOff` taken off GoMining's list
  // price, what it saves on fees each day and what it adds to the payout the miner receives under reward
  // protection. `payout` is the sat reward per TH and BTC rate to price that at; it defaults to the market's.
  function upgradeOptions (efficiency: number, power: number, userDiscount: number, percentOff = 0, payout?: { satoshiReward: number, btcPrice: number }) {
    const options: UpgradeOption[] = []
    const market = getMarket()
    const satoshiReward = payout?.satoshiReward ?? market.rewardSatPerThDay
    const btcPrice = payout?.btcPrice ?? market.btcPriceUsd
    const marginNow = estimate(efficiency, power, userDiscount, satoshiReward, btcPrice).profit
    for (let target = efficiency - 1; target >= minEfficiency(); target--) {
      const listCost = efficiencyUpgradeCost(efficiency, target, power)
      const cost = discountedUpgradeCost(listCost, percentOff)
      const wattsSaved = (efficiency - target) * power
      const { savingPerDay, paybackDays: feePaybackDays } = upgradeSavings(cost, wattsSaved, market.kwhPriceUsd, userDiscount)
      const marginAfter = estimate(target, power, userDiscount, satoshiReward, btcPrice).profit
      // A miner that earns before and after gains exactly the fee saving, so it keeps the exact decimal payback.
      const earnsThroughout = !isProtected(marginNow) && !isProtected(marginAfter)
      const addedPerDay = earnsThroughout ? savingPerDay : addedUsd(marginNow, marginAfter)
      options.push({
        efficiency: target,
        cost,
        listCost,
        savingPerDay,
        addedPerDay,
        paybackDays: earnsThroughout ? feePaybackDays : protectedPaybackDays(cost, addedPerDay),
        feePaybackDays,
        protectedAfter: isProtected(marginAfter),
        minerValue: minerPrice(power, target)
      })
    }
    return options
  }

  function rateOfInvestment (moneyToSpend: number, potentialProfit: number) {
    // A miner that receives nothing returns 0%, also when it costs nothing.
    if (potentialProfit === 0) { return 0 }
    return round(365 / (moneyToSpend / potentialProfit) * 100)
  }

  function estimate (efficiency: number, power: number, userDiscount: number, satoshiReward: number, btcPrice: number, investment?: number): MiningEstimate {
    const price = minerPrice(power, efficiency)
    const { kwhPriceUsd, serviceUsdPerThDay } = getMarket()
    const rewardUsd = satoshiReward / 100000000 * btcPrice
    const electricityPerTh = electricityUsdPerThDay(kwhPriceUsd, efficiency)
    const electricityUsd = minerFeeUsd(electricityPerTh, 1, userDiscount)
    const serviceUsd = minerFeeUsd(serviceUsdPerThDay, 1, userDiscount)
    const feesUsd = electricityUsd + serviceUsd
    let margin = rewardUsd - feesUsd
    // Near break-even, resolve the sign using the original decimal inputs. The error budget
    // includes fees before discount because subtracting the discount can magnify relative error.
    const roundingScale = Math.max(Math.abs(rewardUsd), electricityPerTh + serviceUsdPerThDay)
    if (Number.isFinite(roundingScale) && Math.abs(margin) <= 8 * Number.EPSILON * roundingScale) {
      margin = exactMargin(satoshiReward, btcPrice, kwhPriceUsd, efficiency, serviceUsdPerThDay, userDiscount)
    }
    const profit = margin * power
    const received = receivedUsd(profit)

    return {
      reward: satoshiReward * power,
      profit,
      received,
      protected: isProtected(profit),
      powerCostC1: electricityUsd * power,
      serviceCostC2: serviceUsd * power,
      price,
      rateOfInvestment: rateOfInvestment(investment ?? price, profit),
      receivedRateOfInvestment: rateOfInvestment(investment ?? price, received),
      breakeven: breakevenEfficiency({ rewardUsdPerTh: rewardUsd, kwhPriceUsd, serviceUsdPerThDay, discount: userDiscount }),
      power,
      efficiency
    }
  }

  function nftProfitCalculator (efficiency: number, power: number, userDiscount: number, satoshiReward: number, btcPrice: number) {
    return estimate(efficiency, power, userDiscount, satoshiReward, btcPrice)
  }

  // The least bestOption can spend: 1 TH at `efficiency`, or at the cheapest level when an efficiency of 0 compares
  // them all. A smaller budget buys nothing.
  function cheapestTerahash (efficiency: number) {
    const levels = efficiency ? [efficiency] : Array.from({ length: maxEfficiency() - minEfficiency() + 1 }, (_, index) => minEfficiency() + index)
    return levels
      .map(level => ({ efficiency: level, price: minerPrice(1, level) }))
      .reduce((cheapest, option) => option.price < cheapest.price ? option : cheapest)
  }

  // Finds the miner that receives the most each day for the budget. An efficiency of 0 compares 12 to 20 W/TH.
  // Miners that all receive zero under reward protection are ranked by their margin, so a less efficient one is
  // never picked for flooring to the same zero, and equal figures prefer the cheaper miner.
  function bestOption (moneyToSpend: number, btcPrice: number, satoshiReward: number, userDiscount: number, efficiency: number = 0): MiningEstimate {
    const efficiencies = efficiency ? [efficiency] : Array.from({ length: maxEfficiency() - minEfficiency() + 1 }, (_, index) => maxEfficiency() - index)
    const powerLimit = maxPower()
    let best: MiningEstimate | null = null

    for (const level of efficiencies) {
      for (let power = 1; power <= powerLimit; power++) {
        const cost = minerPrice(power, level)
        if (cost > moneyToSpend) {
          break
        }

        const candidate = estimate(level, power, userDiscount, satoshiReward, btcPrice, moneyToSpend)
        if (!best || receivesMore({ margin: candidate.profit, price: cost }, { margin: best.profit, price: best.price })) {
          best = candidate
        }
      }
    }

    return best ?? {
      reward: 0,
      profit: 0,
      received: 0,
      protected: false,
      powerCostC1: 0,
      serviceCostC2: 0,
      price: 0,
      rateOfInvestment: 0,
      receivedRateOfInvestment: 0,
      breakeven: Infinity,
      power: 0,
      efficiency: efficiencies[0]
    }
  }

  return { nftProfitCalculator, bestOption, cheapestTerahash, minerPrice, priceAt, energyBonus, efficiencyUpgradeCost, upgradeOptions, readMinerInputs, publishedEfficiencies, minEfficiency, maxEfficiency, maxPower }
}
