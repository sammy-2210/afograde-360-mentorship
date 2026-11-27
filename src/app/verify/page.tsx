import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_CONFIG } from "@/config/programme";
import { CAMPAIGN_CONFIG } from "@/config/campaign";
import { SubPageShell } from "@/components/layout/SubPageShell";
import { PartnerCheck, RegistrationCheck } from "@/components/lookup/VerifyChecker";
import { formatNaira } from "@/lib/validation";
import styles from "@/components/lookup/Lookup.module.css";

export const metadata: Metadata = {
  title: `Verify My Registration | ${BRAND_CONFIG.organisationName}`,
  description: "Check that a student is registered, or that an AFOGRADE Partner ID is genuine.",
};

export default function VerifyPage() {
  return (
    <SubPageShell
      badge="Anti-fraud check"
      title="Verify My Registration"
      lead="Paid AFOGRADE or a partner? Confirm your registration here, and check any Partner ID before you pay."
    >
      <p className={styles.notice}>
        Partners may not charge more than {formatNaira(CAMPAIGN_CONFIG.partnerMaxChargeNgn)}
        /month. Report anyone who charges more, or who collects money without
        registering you, on WhatsApp {CAMPAIGN_CONFIG.proofWhatsAppDisplay}.
      </p>
      <RegistrationCheck />
      <PartnerCheck />
      <p className={styles.privacy}>
        This page shows only a first name, plan length and status. Full phone
        numbers and other students&apos; details are never shown. Checks are
        limited to prevent misuse.
      </p>
      <p className={styles.privacy}>
        Want to register students and earn? <Link href="/partners/">Become an AFOGRADE Partner</Link>.
      </p>
    </SubPageShell>
  );
}
