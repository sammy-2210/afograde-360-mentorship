/**
 * Scheduled price rise. Keep in step with DEFAULT_PRICE_RISE_AT_ISO and
 * DEFAULT_PRICE_AFTER_RISE_NGN in apps-script/Code.gs (the backend decides
 * what is actually charged; the site only displays it).
 */
export const PRICE_RISE = {
  /** Lagos time (WAT, UTC+1). */
  atIso: "2026-11-30T00:00:00+01:00",
  beforeNgn: 1500,
  afterNgn: 2500,
  /** Last day of the old price, for copy. */
  lastDayLabel: "Sunday, 29 November",
  riseDayLabel: "30 November",
  minimumMonths: 2,
} as const;

export const PRICE_RISE_MS = Date.parse(PRICE_RISE.atIso);

export function hasPriceRisen(nowMs: number): boolean {
  return nowMs >= PRICE_RISE_MS;
}

/** Monthly price at a moment. Before mount (null) shows the current price. */
export function monthlyPriceAt(nowMs: number | null): number {
  return nowMs !== null && hasPriceRisen(nowMs) ? PRICE_RISE.afterNgn : PRICE_RISE.beforeNgn;
}

export function minimumPriceAt(nowMs: number | null): number {
  return monthlyPriceAt(nowMs) * PRICE_RISE.minimumMonths;
}

/** Days, hours, minutes, seconds left until the rise. */
export function timeLeftToRise(nowMs: number) {
  const total = Math.max(0, Math.floor((PRICE_RISE_MS - nowMs) / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}
