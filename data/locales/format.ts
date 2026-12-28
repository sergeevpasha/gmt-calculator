import { LOCALES } from './routes'
import type { Locale } from './routes'

export function localeFormats (locale: Locale) {
  const language = LOCALES[locale].format
  const number = (value: number, maximumFractionDigits = 2, minimumFractionDigits = 0) =>
    new Intl.NumberFormat(language, { maximumFractionDigits, minimumFractionDigits }).format(value)
  const money = (value: number, minimumFractionDigits = 2, maximumFractionDigits = minimumFractionDigits) =>
    new Intl.NumberFormat(language, { style: 'currency', currency: 'USD', minimumFractionDigits, maximumFractionDigits }).format(value)
  const date = (value: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
    new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(new Date(value))
  const percent = (value: number, digits = 1) =>
    new Intl.NumberFormat(language, { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)

  return { language, number, money, date, percent }
}

export function parseDecimalInput (value: string, locale: Locale = 'de', preserveInvalid = false): number | string {
  const trimmed = value.trim()
  const spaceGrouping = locale === 'fr' || locale === 'pl'
  const valid = spaceGrouping
    ? /^[+-]?(?:(?:\d+|\d{1,3}(?:[ \u00A0\u202F]\d{3})+)(?:,\d*)?|,\d+)$/
    : /^[+-]?(?:(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d*)?|,\d+)$/
  const invalid = preserveInvalid ? value : ''
  if (!valid.test(trimmed)) { return invalid }
  const number = Number(trimmed.replace(spaceGrouping ? /[ \u00A0\u202F]/g : /\./g, '').replace(',', '.'))
  return Number.isFinite(number) ? number : invalid
}
