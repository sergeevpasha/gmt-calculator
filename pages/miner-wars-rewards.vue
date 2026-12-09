<script setup lang="ts">
import { MAINTENANCE_PATHS, REWARDS_PATHS } from '~/data/locales/routes'
import { SITE_NAME } from '~/data/site'

usePageMeta(
  `GoMining Miner Wars rewards and BTC payout calculation · ${SITE_NAME}`,
  'Calculate a settled GoMining Miner Wars BTC payout with a two-win example. See how round multipliers, your clan power share and maintenance fees affect what you receive.'
)

const rewardsDocs = 'https://docs.gomining.com/en/product/miners/rewards'
const gameRulesPdf = 'https://storage.googleapis.com/gmt-public-prod/legal/Miner_Wars_game_rules_Terms.pdf'
const gameRules = `${gameRulesPdf}#page=8`
const satsPerBtc = 100_000_000
const fund = 40_000_000
const multiplierSum = 2_000
const averageRoundPower = 200_000
const memberShare = 44 / 880
const serviceAtAveragePower = 5_000_000

// The fee inputs are hypothetical seven-day amounts expressed in sats at average round power.
const rounds = [
  { multiplier: 8, power: 220_000, electricityAtAveragePower: 30_000_000 },
  { multiplier: 4, power: 180_000, electricityAtAveragePower: 40_000_000 }
].map(({ multiplier, power, electricityAtAveragePower }) => {
  const share = (multiplier / multiplierSum) * (power / averageRoundPower) * memberShare
  const gross = Math.round(fund * share)
  const electricity = Math.round(electricityAtAveragePower * share)
  const service = Math.round(serviceAtAveragePower * share)
  return { gross, electricity, service, credited: Math.max(0, gross - electricity - service) }
})

const payoutMetrics = [
  { label: 'Gross reward', key: 'gross' },
  { label: 'Electricity fee', key: 'electricity' },
  { label: 'Service fee', key: 'service' },
  { label: 'Credited', key: 'credited' }
] as const
const payoutRows = payoutMetrics.map(({ label, key }) => {
  const values = rounds.map(round => round[key])
  return { label, amounts: [...values, values.reduce((total, value) => total + value, 0)] }
})

const btc = (sats: number) => (sats / satsPerBtc).toFixed(8)
const formatSats = new Intl.NumberFormat('en-US')
const panel = 'mt-6 rounded-2xl border border-border bg-panel px-[26px] py-[23px] to-800:p-5 to-480:p-[17px]'
const heading = 'font-display text-[20px] font-[650] tracking-[-.35px] text-text'
const link = 'transition-control focus-ring rounded-sm text-purple underline underline-offset-4 hover:text-text'
</script>

<template>
  <article class="mx-auto max-w-[900px] pb-[34px] pt-[43px] text-[15px] leading-[1.65] text-muted from-1600:pt-[60px] to-800:pt-[30px]">
    <header class="mb-7">
      <h1 class="font-display text-[length:clamp(28px,3vw,39px)] font-[650] leading-[1.25] tracking-[-1.5px] text-text to-480:tracking-[-1.2px]">
        GoMining <span class="text-purple">Miner Wars rewards</span>
      </h1>
      <p class="mt-3 max-w-[690px] text-[16px]">
        To calculate a settled BTC payout, work out your share of each clan win, subtract that round’s BTC maintenance, and add the amounts credited. A winning round can pay zero when its fees use up the reward.
      </p>
    </header>

    <section :class="panel" aria-labelledby="settlement-title">
      <h2 id="settlement-title" :class="heading">
        Find your settled cycle in GoMining
      </h2>
      <ol class="mt-3 list-decimal space-y-2 pl-5">
        <li>Open <strong class="text-text">Rewards</strong> in GoMining. Select Miner Wars, find the completed cycle by week or cycle number, and open its BTC payout breakdown.</li>
        <li>Check the cycle’s Leaderboard for your clan’s wins. The first round to close after Tuesday 00:00 UTC is the last round of the outgoing cycle. The next round starts the new cycle. Count a win only if you were eligible in the winning clan when the round opened.</li>
        <li>Compare the cycle total with your GoMining wallet history. Processing starts after the cycle closes, and GoMining says it credits rewards automatically by 18:00 UTC on Tuesday. If the payout is missing from your BTC wallet, check your reward settings for reinvestment in TH or GOMINING.</li>
      </ol>
      <p class="mt-3">
        <strong class="text-text">Tuesday example.</strong> If the first round to close after midnight UTC opens Monday at 23:58 UTC and closes Tuesday at 00:04 UTC, it belongs to the outgoing cycle. If you joined the winning clan at 00:02 UTC, you were ineligible for that win and could take part from the following round.
      </p>
      <p class="mt-3">
        BTC goes to members of the winning clan in proportion to their mining power (TH). GOMINING goes to the personal winner from a separate prize pool weighted by round multipliers. The clan owner takes a 5% share of that token prize.
      </p>
      <p class="mt-3 text-[14px]">
        <a :href="`${rewardsDocs}#miner-wars-rewards`" :class="link">GoMining Rewards documentation</a> ·
        <a :href="`${gameRulesPdf}#page=1`" :class="link">Miner Wars game rules, section 3</a>
      </p>
    </section>

    <section :class="panel" aria-labelledby="formula-title">
      <h2 id="formula-title" :class="heading">
        Calculate your share of a winning round
      </h2>
      <p class="mt-3">
        Start with the league’s gross BTC fund for that cycle. It comes from what the players in that league would have mined in Mining mode. Apply these three factors to the fund for each eligible win.
      </p>
      <dl class="mt-4 divide-y divide-border rounded-xl border border-border bg-[#14141f] px-4">
        <div class="grid grid-cols-[1fr_2fr] gap-x-4 py-2.5 to-480:grid-cols-1">
          <dt class="font-medium text-text">
            Multiplier share
          </dt>
          <dd>Round multiplier ÷ sum of multipliers for all league rounds in the cycle</dd>
        </div>
        <div class="grid grid-cols-[1fr_2fr] gap-x-4 py-2.5 to-480:grid-cols-1">
          <dt class="font-medium text-text">
            Round power adjustment
          </dt>
          <dd>Total league power taking part in the round ÷ average round power for the cycle</dd>
        </div>
        <div class="grid grid-cols-[1fr_2fr] gap-x-4 py-2.5 to-480:grid-cols-1">
          <dt class="font-medium text-text">
            Your TH share
          </dt>
          <dd>Your eligible TH in the winning clan ÷ the clan’s total TH for that round</dd>
        </div>
      </dl>
      <p class="mt-4">
        For BTC-paid maintenance, subtract the electricity and service amounts apportioned to you for that win. The fees reflect a seven-day cycle and are allocated across rounds, with larger multipliers carrying a larger share. If the deduction would leave a negative balance, the round credits zero. Add the credited amounts after applying that floor to each round.
      </p>
      <p class="mt-3 text-[14px]">
        <a :href="`${rewardsDocs}#btc-rewards`" :class="link">GoMining’s BTC reward formula</a> ·
        <a :href="gameRules" :class="link">Miner Wars game rules, section 11</a>
      </p>
    </section>

    <section :class="panel" aria-labelledby="example-title">
      <h2 id="example-title" :class="heading">
        Worked example with two clan wins
      </h2>
      <p class="mt-3">
        Suppose the league fund is <strong class="text-text">0.40 BTC</strong>, the cycle’s multipliers total <strong class="text-text">2,000</strong>, and its rounds average <strong class="text-text">200,000 TH</strong>. You held 44 TH in an 880 TH clan for both wins, a 5% share. The ×8 win had 220,000 TH across the league, and the ×4 win had 180,000 TH.
      </p>
      <ul class="mt-3 list-disc space-y-1 pl-5 tabular-nums">
        <li><strong class="text-text">×8 gross</strong> = 0.40 BTC × (8 ÷ 2,000) × (220,000 ÷ 200,000) × 5% = 0.00008800 BTC</li>
        <li><strong class="text-text">×4 gross</strong> = 0.40 BTC × (4 ÷ 2,000) × (180,000 ÷ 200,000) × 5% = 0.00003600 BTC</li>
      </ul>
      <p class="mt-3">
        This example assumes an 8,800 sat Mining-mode threshold, BTC fee payment and no reinvestment. At average round power, take hypothetical seven-day fee inputs of 0.30 BTC for electricity at your own terms, 0.40 BTC at the league’s terms and 0.05 BTC for service in both cases. The first win reaches the threshold and the second is entirely above it.
      </p>
      <p class="mt-3">
        To illustrate the fee split, apply the same multiplier share, power adjustment and TH share to those example inputs. For the ×4 win, the electricity share is 0.40 BTC × (4 ÷ 2,000) × 0.90 × 5% = 0.00003600 BTC. Use GoMining’s recorded fee amounts to reconcile a real payout.
      </p>
      <div class="focus-ring mt-4 overflow-x-auto rounded-lg border border-border to-480:-mx-[17px] to-480:rounded-none to-480:border-x-0" role="region" aria-labelledby="example-caption" tabindex="0">
        <table class="w-full border-collapse text-right text-[14px] tabular-nums to-480:text-[12px]">
          <caption id="example-caption" class="sr-only">
            Illustrative payout breakdown in BTC and satoshis
          </caption>
          <thead class="bg-[#211a32] text-label">
            <tr>
              <th scope="col" class="px-3 py-2.5 text-left font-medium to-480:px-[3px]">
                Amount (BTC)
              </th>
              <th scope="col" class="px-3 py-2.5 font-medium to-480:px-[3px]">
                ×8 win
              </th>
              <th scope="col" class="px-3 py-2.5 font-medium to-480:px-[3px]">
                ×4 win
              </th>
              <th scope="col" class="px-3 py-2.5 font-medium to-480:px-[3px]">
                Cycle total
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in payoutRows" :key="row.label" class="border-t border-border last:bg-[#9b76f012] last:text-text">
              <th scope="row" class="px-3 py-2.5 text-left font-medium to-480:px-[3px]">
                {{ row.label }}
              </th>
              <td v-for="(amount, index) in row.amounts" :key="index" class="px-3 py-2.5 to-480:px-[3px]">
                <span class="block whitespace-nowrap font-medium text-text to-480:text-[11px]">{{ btc(amount) }}</span>
                <span class="block whitespace-nowrap text-[12px] text-muted">{{ formatSats.format(amount) }} sats</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="mt-3">
        The ×4 win’s 4,050 sats in assessed fees use up its 3,600 sat reward. Reward protection absorbs the 450 sat shortfall. The ×8 win credits 1,100 sats, which is also the cycle credit. One BTC equals 100 million sats.
      </p>
    </section>

    <section :class="panel" aria-labelledby="maintenance-title">
      <h2 id="maintenance-title" :class="heading">
        What changes the fee at settlement?
      </h2>
      <p class="mt-3">
        <strong class="text-text">The Mining-mode threshold.</strong> GoMining uses your own energy efficiency (W/TH) and maintenance discount up to the BTC your farm would have earned in Mining mode. The excess uses average terms. The Rewards docs refer to the league’s weighted efficiency, and the game rules specify the participants in the round for the efficiency average. The discount uses the league average. A round can straddle the threshold. Efficiency affects electricity, and the discount can affect both fees.
      </p>
      <p class="mt-3">
        <strong class="text-text">Payment in GOMINING.</strong> For a round settled in GOMINING, GoMining can credit the gross BTC and debit the discounted fees separately in tokens. GoMining checks the liquid token balance block by block. If it runs short, later blocks can have fees taken from BTC and lose the token-payment discount. Locked veGOMINING counts toward the discount and liquid GOMINING covers the payment. The game rules also allow a zero credit with no token debit if the fee exceeds the round reward.
      </p>
      <p class="mt-3 text-[14px]">
        <a :href="`${rewardsDocs}#maintenance-discounts-in-miner-wars`" :class="link">GoMining’s maintenance discount rules</a> ·
        <a :href="gameRules" :class="link">Miner Wars game rules, sections 11–13</a>
      </p>
    </section>

    <section :class="panel" aria-labelledby="inputs-title">
      <h2 id="inputs-title" :class="heading">
        What you need to check a real payout
      </h2>
      <ul class="mt-3 list-disc space-y-2 pl-5">
        <li><strong class="text-text">From the completed cycle:</strong> the league BTC fund, sum of multipliers, average round power and your clan’s eligible wins.</li>
        <li><strong class="text-text">For each win:</strong> its multiplier, league power, your eligible TH and clan TH for that round, and your clan membership when the round opened.</li>
        <li><strong class="text-text">From settlement:</strong> the electricity and service amounts applied per round, the fee currency and any separate token debit. To reconstruct the fees, you also need the cycle’s Mining-mode threshold, efficiency and discount values, maintenance rates and conversion rates GoMining used.</li>
      </ul>
      <p class="mt-3">
        If historical inputs are missing, use the credited BTC and any separate token charges in Rewards and wallet history. To reconcile a discrepancy, send GoMining support your account ID, cycle number and screenshots of the payout breakdown. Current league stats and today’s daily payout cannot fill in missing records from that cycle.
      </p>
      <p class="mt-3 text-[14px]">
        <a :href="REWARDS_PATHS.en" :class="link">See GoMining’s daily Mining-mode rewards</a> ·
        <a :href="MAINTENANCE_PATHS.en" :class="link">Estimate Mining-mode maintenance fees</a>
      </p>
    </section>
  </article>
</template>
