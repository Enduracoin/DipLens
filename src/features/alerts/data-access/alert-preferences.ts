import type { MarketAlert } from './market-alerts'
export const ALERT_KINDS = ['decline', 'rise', 'volume', 'recovery'] as const
export type AlertKind = typeof ALERT_KINDS[number]
export type AlertPreferences = { watchedOnly: boolean; kinds: AlertKind[] }
export function normalizeAlertPreferences(value: unknown): AlertPreferences {
  if (!value || typeof value !== 'object') return { watchedOnly: false, kinds: [...ALERT_KINDS] }
  const v = value as Partial<AlertPreferences>
  const kinds = v.kinds
  return { watchedOnly: v.watchedOnly === true, kinds: Array.isArray(kinds) ? ALERT_KINDS.filter(k => kinds.includes(k)) : [...ALERT_KINDS] }
}
export function filterAlerts(alerts: readonly MarketAlert[], preferences: AlertPreferences, watchlist: readonly string[]) {
  return alerts.filter(a => preferences.kinds.includes(a.kind) && (!preferences.watchedOnly || watchlist.includes(a.asset)))
}
