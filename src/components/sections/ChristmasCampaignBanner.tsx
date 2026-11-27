"use client";

import { CAMPAIGN_CONFIG } from "@/config/campaign";
import { PRICE_RISE } from "@/config/pricing";
import { usePriceClock } from "@/components/ui/usePriceClock";
import { trackEvent } from "@/lib/analytics";
import { formatNaira } from "@/lib/validation";
import styles from "./ChristmasCampaign.module.css";

/** Christmas Impact Campaign hero banner (replaces the old deadline countdown). */
export function ChristmasCampaignBanner() {
  const { monthlyNgn, minimumNgn, risen, left } = usePriceClock();
  return (
    <div className={styles.banner}>
      <span className={styles.dateTag}>{CAMPAIGN_CONFIG.tagLabel}</span>
      <p className={styles.headline}>
        This Christmas, give a student a <span className={styles.accent}>FOUNDATION.</span>
      </p>

      <div className={styles.cards}>
        <div className={styles.card}>
          <p className={styles.cardEyebrow}>For UTME Aspirants</p>
          <p className={styles.cardText}>
            Can&apos;t afford a tutorial? Invite friends and learn{" "}
            <strong>FREE</strong>, for up to the whole programme.
          </p>
          <a
            href="#referral"
            className={styles.cardButton}
            onClick={() => trackEvent("register_cta_clicked", { cta_location: "campaign_referral" })}
          >
            See how it works
          </a>
        </div>
        <div className={styles.card}>
          <p className={styles.cardEyebrow}>{risen ? "New price" : "Price goes up soon"}</p>
          <p className={styles.cardText}>
            {risen ? (
              <>
                The price is now <strong>{formatNaira(PRICE_RISE.afterNgn)}/month</strong>.
                Classes are running. Join now and don&apos;t fall further behind.
              </>
            ) : (
              <>
                <strong>{formatNaira(PRICE_RISE.beforeNgn)}/month</strong> ends{" "}
                {PRICE_RISE.lastDayLabel} at midnight. From {PRICE_RISE.riseDayLabel} it is{" "}
                <strong>{formatNaira(PRICE_RISE.afterNgn)}/month</strong>.
                {left ? (
                  <span className={styles.riseTimer} role="timer">
                    {" "}
                    {left.days > 0 ? `${left.days}d ` : ""}
                    {left.hours}h {String(left.minutes).padStart(2, "0")}m{" "}
                    {String(left.seconds).padStart(2, "0")}s left
                  </span>
                ) : null}
              </>
            )}
          </p>
          <a
            href="#why-pay-now"
            className={`${styles.cardButton} ${styles.cardButtonAlt}`}
            onClick={() => trackEvent("register_cta_clicked", { cta_location: "campaign_price_rise" })}
          >
            {risen ? "Why start now" : "Why pay now"}
          </a>
        </div>
      </div>

      <p className={styles.priceLine}>
        Pay {risen ? "" : "just "}<strong>{formatNaira(monthlyNgn)}/month</strong> · Minimum{" "}
        <strong>{formatNaira(minimumNgn)}</strong> (2 months)
      </p>
      <p className={styles.mission}>{CAMPAIGN_CONFIG.missionLine}</p>
    </div>
  );
}
