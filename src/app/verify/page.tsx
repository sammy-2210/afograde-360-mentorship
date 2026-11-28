import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_CONFIG } from "@/config/programme";
import { SubPageShell } from "@/components/layout/SubPageShell";
import { PartnerCheck, RegistrationCheck } from "@/components/lookup/VerifyChecker";
import styles from "@/components/lookup/Lookup.module.css";

export const metadata: Metadata = {
  title: `Verify My Registration | ${BRAND_CONFIG.organisationName}`,
  description: "Check that your AFOGRADE registration and payment have been recorded, or that a Partner ID is genuine.",
};

export default function VerifyPage() {
  return (
    <SubPageShell
      badge="Anti-fraud check"
      title="Verify My Registration"
      lead="Paid AFOGRADE or an AFOGRADE Partner? Confirm your registration and payment status, or check a Partner ID before you pay."
    >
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
