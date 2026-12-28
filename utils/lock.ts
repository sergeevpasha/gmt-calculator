import type { MarketData } from '~/data/gomining'
import { estimateMaintenance, VIP_LEVELS } from '~/utils/maintenance'

// veGOMINING locks: votes, their decline, the VIP level they give and what it takes to keep one.
//
// GoMining's sources, read on December 28, 2026:
// - Docs: a lock lasts 1 week to 4 years, "measured in weeks, so you can choose only specific dates"; votes fall
//   to zero at the end and a lock can be extended up to "4 years from today". Up to 30 GoMining wallet locks and
//   one per Ethereum wallet, all counted toward VIP.
//   https://docs.gomining.com/en/product/gomining-token/tokenomics/vegomining-and-locks
// - The veGOMINING contract, proxy 0x2ccDC4432F10cF8605833500d3151073686E1FE4 on Ethereum, implementation
//   VEGoMiningTokenV6 (Sourcify exact match): WEEK = 1 weeks, MAX_TIME = 4 * 365 days, ends rounded down to
//   whole weeks since the Unix epoch (a Thursday 00:00 UTC) and no later than now + MAX_TIME, votes
//   amount / MAX_TIME × (end − now). https://repo.sourcify.dev/1/0xe5165ba329c3ef46812aa1ba713c5f51fcbdfdae
// - The app's lock form: YEAR = 365, MAX_DURATION = YEAR * 4 + 1, VE_CONTRACT_WEEK_DAY = 4 (Thursday). Only
//   Thursdays can be picked, from 7 days ahead to MAX_DURATION days ahead; a date snaps to the nearest Thursday
//   00:00 UTC, and the form shows votes as tokens × days left ÷ MAX_DURATION. The 7 days are the form's minimum for
//   opening a lock: a lock already held runs through its last week, so it can end on any coming Thursday.
//
// Where they differ, the calculator takes the rule that gives the earlier date, so a miner never tops up late:
// votes divide by the app's 1461 days (fewer votes than the contract's 1460) and fall in a straight line, which
// crosses a threshold no later than the weekly steps the docs describe. The latest end is the contract's.

export const DAY_MS = 86_400_000
export const WEEK_MS = 7 * DAY_MS
// The app's MAX_DURATION, which its votes divide by.
export const VOTE_DAYS = 4 * 365 + 1
const VOTE_MS = VOTE_DAYS * DAY_MS
// The contract's MAX_TIME, the latest end it accepts.
export const MAX_LOCK_MS = 4 * 365 * DAY_MS
export const MAX_LOCKS = 30

export interface Lock {
  // GOMINING locked.
  tokens: number
  // When the lock ends, ms since the Unix epoch, a Thursday 00:00 UTC.
  end: number
}

// The Unix epoch began on a Thursday, so whole weeks since it end on Thursdays at 00:00 UTC, like the contract's.
export function weekStart (time: number) {
  return Math.floor(time / WEEK_MS) * WEEK_MS
}

export function weekCeil (time: number) {
  return Math.ceil(time / WEEK_MS) * WEEK_MS
}

// The soonest a lock already held can end: the next Thursday 00:00 UTC after now, since a lock runs through its
// last week.
export function nextEnd (now: number) {
  return weekCeil(now + 1)
}

// The first end the app's form offers for a new lock, at least 7 days ahead, and the last one the contract accepts.
export function earliestEnd (now: number) {
  return weekCeil(now + WEEK_MS)
}

export function latestEnd (now: number) {
  return weekStart(now + MAX_LOCK_MS)
}

// The end a picked date gives, the way the app's form snaps it: the nearest Thursday 00:00 UTC, the one before
// when the nearest is past the latest end, and no later than the latest end. null when that Thursday is now or
// already past: the lock has ended, and the date isn't moved forward.
export function snapEnd (time: number, now: number): number | null {
  const day = Math.floor(time / DAY_MS) * DAY_MS
  let offset = Math.round(day / DAY_MS) % 7
  if (offset < 0) { offset += 7 }
  if (offset > 3) { offset -= 7 }
  let end = day - offset * DAY_MS
  if (end <= now) { return null }
  if (end > latestEnd(now)) { end -= WEEK_MS }
  return Math.min(latestEnd(now), end)
}

// A lock's votes at `time`: its tokens times the days left over 1461, zero once it has ended.
export function lockVotes (lock: Lock, time: number) {
  return lock.tokens * Math.max(0, lock.end - time) / VOTE_MS
}

export function totalVotes (locks: Lock[], time: number) {
  return locks.reduce((total, lock) => total + lockVotes(lock, time), 0)
}

// The votes a week takes off while every lock still runs: tokens × 7 ÷ 1461.
export function weeklyDecrease (locks: Lock[], time: number) {
  return locks.reduce((total, lock) => total + (lock.end > time ? lock.tokens * WEEK_MS / VOTE_MS : 0), 0)
}

// The VIP level index the votes reach.
export function voteLevel (votes: number) {
  return VIP_LEVELS.reduce((level, tier, index) => votes >= tier.votes ? index : level, 0)
}

// VIP status is the highest of the levels from mining power, veGOMINING votes and referral activity.
// https://docs.gomining.com/en/product/promos/vip-program
export function combinedLevel (baseLevel: number, votes: number) {
  return Math.max(baseLevel, voteLevel(votes))
}

// When the votes fall below `threshold`, at or after `now`: `now` if they are already below, null if they never are.
// The total falls in straight lines between lock ends, so each stretch is solved exactly.
export function dropTime (locks: Lock[], threshold: number, now: number) {
  if (threshold <= 0) { return null }
  if (totalVotes(locks, now) < threshold) { return now }
  const ends = [...new Set(locks.map(lock => lock.end).filter(end => end > now))].sort((a, b) => a - b)
  let from = now
  for (const to of ends) {
    if (totalVotes(locks, to) < threshold) {
      const active = locks.filter(lock => lock.end > from)
      const tokens = active.reduce((total, lock) => total + lock.tokens, 0)
      const weighted = active.reduce((total, lock) => total + lock.tokens * lock.end, 0)
      return Math.min(to, Math.max(from, (weighted - threshold * VOTE_MS) / tokens))
    }
    from = to
  }
  return null
}

// The date the votes fall below each level they reach now, from the highest down to Bronze II.
export function levelDrops (locks: Lock[], now: number) {
  const top = voteLevel(totalVotes(locks, now))
  const drops = []
  for (let level = top; level > 0; level--) {
    const at = dropTime(locks, VIP_LEVELS[level].votes, now)
    if (at !== null) { drops.push({ level, at }) }
  }
  return drops
}

// The votes at each Thursday 00:00 UTC from the next one until the last lock ends.
export function weeklyVotes (locks: Lock[], now: number) {
  const last = Math.max(0, ...locks.map(lock => lock.end))
  const rows = []
  for (let time = weekCeil(now + 1); time <= last; time += WEEK_MS) {
    rows.push({ time, votes: totalVotes(locks, time) })
  }
  return rows
}

// What keeps the votes at or above `threshold` until `until`, chosen at `now`. Votes only fall, so the votes at
// `until` decide. Three ways, each on its own: add GOMINING to the lock that ends last, open a new lock to the
// latest end, or extend one lock to a later Thursday, at most 4 years from today.
export function keepLevel (locks: Lock[], threshold: number, until: number, now: number) {
  const votes = totalVotes(locks, until)
  const missing = Math.max(0, threshold - votes)
  if (missing === 0) { return { votes, missing, addTo: null, newLock: null, extensions: [] } }

  const latest = latestEnd(now)
  const longest = locks.reduce<number | null>((best, lock, index) =>
    lock.end > until && (best === null || lock.end > locks[best].end) ? index : best, null)
  const addTo = longest === null
    ? null
    : { index: longest, tokens: missing * VOTE_MS / (locks[longest].end - until) }
  // A new lock only beats adding to the longest one when it can end later.
  const newLock = latest > until && (longest === null || latest > locks[longest].end)
    ? { end: latest, tokens: missing * VOTE_MS / (latest - until) }
    : null
  const extensions = locks.map((lock, index) => {
    const others = votes - lockVotes(lock, until)
    const end = weekCeil(until + (threshold - others) * VOTE_MS / lock.tokens)
    return { index, end: end > latest ? null : Math.max(end, lock.end) }
  })
  return { votes, missing, addTo, newLock, extensions }
}

type FeeRates = Pick<MarketData, 'kwhPriceUsd' | 'serviceUsdPerThDay'>

// What a VIP discount saves per day on a miner, at today's electricity and service rates, through the
// maintenance calculator's own estimate with no other discount.
export function discountSaving (rates: FeeRates, power: number, efficiency: number, discountPercent: number) {
  const estimate = estimateMaintenance(rates, {
    farmEfficiency: efficiency,
    tokenPayment: false,
    coveredDays: 0,
    streakDays: 0,
    vipPercent: discountPercent,
    miningModePercent: 0,
    platinumPlus: false,
    avatar: 'none'
  })
  if (!estimate) { return null }
  const perThDay = estimate.discountBasis - estimate.netElectricity - estimate.netService
  return { perThDay, perDay: perThDay * power, perMonth: perThDay * power * 30, fullPerDay: estimate.discountBasis * power }
}
