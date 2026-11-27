"use client";

import { SCHEDULE_CONFIG } from "@/config/programme";
import { PRICE_RISE } from "@/config/pricing";
import { usePriceClock } from "./usePriceClock";
import { formatNaira } from "@/lib/validation";
import styles from "./PriceTags.module.css";

/**
 * Display-only pricing story: full value and the current affordable price.
 * It does not change what the backend charges.
 */
interface PriceTagsProps {
  /** "dark" sits on the green hero card; "light" sits on white sections. */
  tone?: "dark" | "light";
}

const { valueMonthlyFeeNgn } = SCHEDULE_CONFIG;

export function PriceTags({ tone = "light" }: PriceTagsProps) {
  const { monthlyNgn, risen } = usePriceClock(60_000);
  return (
    <div className={`${styles.wrap} ${tone === "dark" ? styles.dark : styles.light}`}>
      <p className={styles.worth}>
        Worth <s>{formatNaira(valueMonthlyFeeNgn)}</s> per month
      </p>

      <p className={styles.nowRow}>
        <span className={styles.nowPrice}>{formatNaira(monthlyNgn)}</span>
        <span className={styles.nowUnit}>/ month</span>
        <span className={styles.nowTag}>Affordable price now</span>
      </p>

      {risen ? null : (
        <p className={styles.worth}>
          Goes up to <strong>{formatNaira(PRICE_RISE.afterNgn)}/month</strong> on{" "}
          {PRICE_RISE.riseDayLabel}
        </p>
      )}

    </div>
  );
}
