import type { Metadata } from "next";
import { BRAND_CONFIG } from "@/config/programme";
import { SubPageShell } from "@/components/layout/SubPageShell";
import { PartnerDashboard } from "@/components/partners/PartnerDashboard";

export const metadata: Metadata = {
  title: `Partner Dashboard | ${BRAND_CONFIG.organisationName}`,
  description: "Log in to register students and track your AFOGRADE Partner earnings.",
  robots: { index: false, follow: false },
};

export default function PartnerDashboardPage() {
  return (
    <SubPageShell
      badge="Approved partners only"
      title="Partner Dashboard"
      lead="Register students, track successful payments, your earnings and your remittances to AFOGRADE."
      wide
    >
      <PartnerDashboard />
    </SubPageShell>
  );
}
