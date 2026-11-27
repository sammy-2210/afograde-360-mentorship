import { SCHEDULE_CONFIG } from "@/config/programme";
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

// The late-registration penalty block was removed for the Christmas Impact
// Campaign (price stays ₦1,500/month). lateMonthlyFeeNgn is kept in config.
const { valueMonthlyFeeNgn, monthlyFeeNgn } = SCHEDULE_CONFIG;

export function PriceTags({ tone = "light" }: PriceTagsProps) {
  return (
    <div className={`${styles.wrap} ${tone === "dark" ? styles.dark : styles.light}`}>
      <p className={styles.worth}>
        Worth <s>{formatNaira(valueMonthlyFeeNgn)}</s> per month
      </p>

      <p className={styles.nowRow}>
        <span className={styles.nowPrice}>{formatNaira(monthlyFeeNgn)}</span>
        <span className={styles.nowUnit}>/ month</span>
        <span className={styles.nowTag}>Affordable price now</span>
      </p>

    </div>
  );
}
