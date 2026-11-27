"use client";

import Link from "next/link";
import { CAMPAIGN_CONFIG, PARTNER_PAGES } from "@/config/campaign";
import { trackEvent } from "@/lib/analytics";
import { formatNaira } from "@/lib/validation";
import styles from "./ChristmasCampaign.module.css";

/** Christmas Impact Campaign hero banner (replaces the old deadline countdown). */
export function ChristmasCampaignBanner() {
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
          <p className={styles.cardEyebrow}>For Partners</p>
          <p className={styles.cardText}>
            Know UTME students? Get them into the tutorial and earn{" "}
            <strong>{formatNaira(CAMPAIGN_CONFIG.partnerShareNgn)} per student, every month.</strong>
          </p>
          <Link
            href={PARTNER_PAGES.landing}
            className={`${styles.cardButton} ${styles.cardButtonAlt}`}
            onClick={() => trackEvent("register_cta_clicked", { cta_location: "campaign_partner" })}
          >
            Become a Partner
          </Link>
        </div>
      </div>

      <p className={styles.priceLine}>
        Pay just <strong>{formatNaira(1500)}/month</strong> · Minimum{" "}
        <strong>{formatNaira(3000)}</strong> (2 months)
      </p>
      <p className={styles.mission}>{CAMPAIGN_CONFIG.missionLine}</p>
    </div>
  );
}
