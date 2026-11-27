import type { Metadata } from "next";
import { BRAND_CONFIG } from "@/config/programme";
import { SubPageShell } from "@/components/layout/SubPageShell";
import { RegistrationCheck } from "@/components/lookup/VerifyChecker";
import styles from "@/components/lookup/Lookup.module.css";

export const metadata: Metadata = {
  title: `Verify My Registration | ${BRAND_CONFIG.organisationName}`,
  description: "Check that your AFOGRADE registration and payment have been recorded.",
};

export default function VerifyPage() {
  return (
    <SubPageShell
      badge="Anti-fraud check"
      title="Verify My Registration"
      lead="Paid AFOGRADE? Confirm your registration and payment status here."
    >
      <RegistrationCheck />
      <p className={styles.privacy}>
        This page shows only a first name, plan length and status. Full phone
        numbers and other students&apos; details are never shown. Checks are
        limited to prevent misuse.
      </p>
    </SubPageShell>
  );
}
