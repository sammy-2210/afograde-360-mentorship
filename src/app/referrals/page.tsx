import type { Metadata } from "next";
import { BRAND_CONFIG } from "@/config/programme";
import { REFERRAL_TIERS } from "@/config/campaign";
import { SubPageShell } from "@/components/layout/SubPageShell";
import { ReferralChecker } from "@/components/lookup/ReferralChecker";
import styles from "@/components/lookup/Lookup.module.css";

export const metadata: Metadata = {
  title: `Check My Referrals | ${BRAND_CONFIG.organisationName}`,
  description: "See how many friends you have invited and how many free months you have unlocked.",
};

export default function ReferralsPage() {
  return (
    <SubPageShell
      badge="Help a Friend, Help Yourself!"
      title="Check My Referrals"
      lead="Enter your WhatsApp number to see how many friends named you and what you've unlocked."
    >
      <ReferralChecker />
      <div className={styles.card}>
        <h2 className={styles.cardTitle}>Reward levels</h2>
        <ul>
          {REFERRAL_TIERS.map((t) => (
            <li key={t.friends}>
              <strong>{t.friends} friends</strong> register &amp; pay: {t.reward}
            </li>
          ))}
        </ul>
        <a href="/#referral">How the referral programme works →</a>
      </div>
    </SubPageShell>
  );
}
