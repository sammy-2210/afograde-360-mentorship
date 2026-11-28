import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_CONFIG } from "@/config/programme";
import { CAMPAIGN_CONFIG, PARTNER_PAGES, PARTNER_TERMS } from "@/config/campaign";
import { SubPageShell } from "@/components/layout/SubPageShell";
import lookup from "@/components/lookup/Lookup.module.css";
import styles from "@/components/partners/Partners.module.css";

export const metadata: Metadata = {
  title: `Partner Terms | ${BRAND_CONFIG.organisationName}`,
  description: "The rules every AFOGRADE Partner agrees to before registering students.",
};

export default function PartnerTermsPage() {
  return (
    <SubPageShell
      badge="Partner Programme"
      title="AFOGRADE Partner Terms"
      lead="Every partner agrees to these terms before they can register students."
    >
      <div className={lookup.card}>
        <ol className={styles.terms}>
          {PARTNER_TERMS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
      </div>
      <p className={lookup.notice}>
        Students: report any partner who charges more than the official AFOGRADE price, or who
        collects money without registering you, on WhatsApp {CAMPAIGN_CONFIG.proofWhatsAppDisplay}.
        Check a Partner ID on the <Link href="/verify/">Verify page</Link>.
      </p>
      <p className={lookup.privacy}>
        <Link href={PARTNER_PAGES.landing}>Back to the AFOGRADE Partnership Programme</Link>
      </p>
    </SubPageShell>
  );
}
