import { VIP_LEVELS } from '~/utils/maintenance'

// veGOMINING locks: votes, their weekly decline and the VIP level they give.
//
// Not yet wired to a page. WEEK_MS boundaries counted from the Unix epoch and MAX_LOCK_MS of 4 × 365 days are
// working assumptions (Curve VotingEscrow style) until GoMining's app code or the veGOMINING contract settles
// the week boundary, how 4 years is counted and when the weekly step happens (GC-213).

export const DAY_MS = 86_400_000
export const WEEK_MS = 7 * DAY_MS
export const MAX_LOCK_MS = 4 * 365 * DAY_MS
export const MAX_LOCKS = 30

export interface Lock {
  // GOMINING locked.
  tokens: number
  // When the lock ends, ms since the Unix epoch, on a week boundary.
  end: number
}

// The week boundary at or before `time`.
export function weekStart (time: number) {
  return Math.floor(time / WEEK_MS) * WEEK_MS
}

// The week boundary at or after `time`.
export function weekCeil (time: number) {
  return Math.ceil(time / WEEK_MS) * WEEK_MS
}

// The end dates GoMining lets a lock pick at `now`: the next week boundary to the last one within 4 years.
export function earliestEnd (now: number) {
  return weekStart(now) + WEEK_MS
}

export function latestEnd (now: number) {
  return weekStart(now + MAX_LOCK_MS)
}

// A lock's votes at `time`: its tokens times the time left over 4 years, zero once it has ended.
export function lockVotes (lock: Lock, time: number) {
  return lock.tokens * Math.max(0, lock.end - time) / MAX_LOCK_MS
}

export function totalVotes (locks: Lock[], time: number) {
  return locks.reduce((total, lock) => total + lockVotes(lock, time), 0)
}

// The VIP level index the votes reach.
export function voteLevel (votes: number) {
  return VIP_LEVELS.reduce((level, tier, index) => votes >= tier.votes ? index : level, 0)
}
