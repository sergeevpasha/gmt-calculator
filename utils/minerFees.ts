export function electricityUsdPerThDay (kwhPriceUsd: number, efficiency: number): number {
  return kwhPriceUsd * 24 * efficiency / 1000
}

export function minerFeeUsd (usdPerThDay: number, power: number, discountPercent: number): number {
  if (discountPercent === 100) { return 0 }
  return (usdPerThDay - usdPerThDay / 100 * discountPercent) * power
}
