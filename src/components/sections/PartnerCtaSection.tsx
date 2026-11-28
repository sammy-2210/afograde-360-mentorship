"use client";

import Link from "next/link";
import { PARTNER_PAGES } from "@/config/campaign";
import { trackEvent } from "@/lib/analytics";
import styles from "./PartnerCta.module.css";

/** Home-page teaser only; the programme details live on /partners. */
export function PartnerCtaSection() {
  return (
    <section aria-labelledby="partner-cta-heading" className="section">
      <div className="container">
        <div className={styles.card}>
          <h2 id="partner-cta-heading" className={styles.title}>
            Ready to Partner With AFOGRADE?
          </h2>
          <p className={styles.text}>
            Help more students prepare for their UTME while earning from every successful
            registration.
          </p>
          <Link
            href={PARTNER_PAGES.landing}
            className={styles.button}
            onClick={() => trackEvent("register_cta_clicked", { cta_location: "home_partner_cta" })}
          >
            Become a Partner
          </Link>
          <p className={styles.note}>Applications are subject to approval by AFOGRADE.</p>
        </div>
      </div>
    </section>
  );
}
