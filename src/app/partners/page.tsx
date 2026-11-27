import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_CONFIG } from "@/config/programme";
import {
  CAMPAIGN_CONFIG,
  PARTNER_EARNING_EXAMPLES,
  PARTNER_PAGES,
  PARTNER_STEPS,
} from "@/config/campaign";
import { SubPageShell } from "@/components/layout/SubPageShell";
import { PartnerSignupForm } from "@/components/partners/PartnerSignupForm";
import { formatNaira } from "@/lib/validation";
import lookup from "@/components/lookup/Lookup.module.css";
import styles from "@/components/partners/Partners.module.css";

export const metadata: Metadata = {
  title: `Become an AFOGRADE Partner | ${BRAND_CONFIG.organisationName}`,
  description:
    "Get UTME students into the AFOGRADE 360+ Mentorship Series and earn ₦1,500 per student, every month.",
};

export default function PartnersPage() {
  const share = CAMPAIGN_CONFIG.partnerShareNgn;
  return (
    <SubPageShell
      badge="Christmas Impact Campaign"
      title="Earn This Christmas, Without Stress."
      lead={`Get UTME students into the tutorial. Earn ${formatNaira(share)} per student, every month.`}
      wide
    >
      <div className={lookup.card}>
        <h2 className={lookup.cardTitle}>How it works</h2>
        <ol className={styles.steps}>
          {PARTNER_STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>

      <div className={styles.examples}>
        {PARTNER_EARNING_EXAMPLES.map((ex) => (
          <div key={`${ex.students}-${ex.months}`} className={styles.example}>
            {ex.students} students × {ex.months} months
            <span className={styles.exampleSum}>{formatNaira(ex.students * ex.months * share)}</span>
          </div>
        ))}
      </div>

      <p className={styles.lead}>
        🏅 Top partners receive certificates and are honoured publicly.
      </p>

      <p className={lookup.notice}>
        Only REGISTERED AFOGRADE partners with a valid Partner ID can register students.
        Students can check any Partner ID on the{" "}
        <Link href="/verify/">Verify page</Link>.
      </p>

      <div className={styles.ctaRow}>
        <a className={styles.ctaLink} href="#sign-up">
          Sign up as a Partner
        </a>
        <Link className={`${styles.ctaLink} ${styles.ctaLinkAlt}`} href={PARTNER_PAGES.dashboard}>
          Partner login
        </Link>
        <Link href={PARTNER_PAGES.terms}>Read the Partner Terms</Link>
      </div>

      <PartnerSignupForm />
    </SubPageShell>
  );
}
