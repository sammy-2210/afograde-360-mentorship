import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_CONFIG } from "@/config/programme";
import {
  PARTNER_BENEFITS,
  PARTNER_HOW_TO,
  PARTNER_INTRO,
  PARTNER_PAGES,
  PARTNER_STEPS,
  PARTNER_WHO_CAN_APPLY,
} from "@/config/campaign";
import { SubPageShell } from "@/components/layout/SubPageShell";
import { PartnerEarnings, PartnerFaq } from "@/components/partners/PartnerPriceSections";
import { PartnerSignupForm } from "@/components/partners/PartnerSignupForm";
import lookup from "@/components/lookup/Lookup.module.css";
import styles from "@/components/partners/Partners.module.css";

export const metadata: Metadata = {
  title: `AFOGRADE Partnership Programme | ${BRAND_CONFIG.organisationName}`,
  description:
    "Earn while helping UTME aspirants prepare for admission. Become an AFOGRADE Partner, register students and keep half of every payment.",
};

export default function PartnersPage() {
  return (
    <SubPageShell
      badge="AFOGRADE Partnership Programme"
      title="Earn While Helping UTME Aspirants Prepare for Admission!"
      lead="Become a registered AFOGRADE Partner. Recruit students, register them on our website and earn from every successful registration."
      wide
    >
      <div className={lookup.card}>
        <h2 className={lookup.cardTitle}>Introduction</h2>
        {PARTNER_INTRO.map((p) => (
          <p key={p} className={styles.lead}>
            {p}
          </p>
        ))}
        <div className={styles.ctaRow}>
          <a className={styles.ctaLink} href="#apply">
            Become a Partner
          </a>
          <Link className={`${styles.ctaLink} ${styles.ctaLinkAlt}`} href={PARTNER_PAGES.dashboard}>
            Partner login
          </Link>
        </div>
      </div>

      <div className={lookup.card}>
        <h2 className={lookup.cardTitle}>How the Partnership Works</h2>
        <ol className={styles.steps}>
          {PARTNER_STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>

      <PartnerEarnings />

      <div className={lookup.card}>
        <h2 className={lookup.cardTitle}>Why Become an AFOGRADE Partner?</h2>
        <ul className={styles.benefits}>
          {PARTNER_BENEFITS.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </div>

      <div className={lookup.card}>
        <h2 className={lookup.cardTitle}>Who Can Apply?</h2>
        <p className={styles.lead}>{PARTNER_WHO_CAN_APPLY}</p>
      </div>

      <div className={lookup.card}>
        <h2 className={lookup.cardTitle}>How to Become an AFOGRADE Partner</h2>
        <p className={styles.lead}>Becoming an AFOGRADE Partner is simple. Follow these steps to get started:</p>
        <ol className={styles.howTo}>
          {PARTNER_HOW_TO.map((s, i) => (
            <li key={s.title}>
              <strong>
                Step {i + 1}: {s.title}
              </strong>
              <span>{s.text}</span>
            </li>
          ))}
        </ol>
        <p className={styles.lead}>
          Become an AFOGRADE Partner today and start earning while helping students move closer
          to their admission dreams!
        </p>
      </div>

      <PartnerFaq />

      <p className={lookup.notice}>
        This is separate from the Student Referral Programme, where registered students invite
        paying friends to unlock free months. Read the{" "}
        <Link href={PARTNER_PAGES.terms}>Partner Terms</Link> before you apply.
      </p>

      <PartnerSignupForm />
    </SubPageShell>
  );
}
