/**
 * Christmas Impact Campaign + referral programme settings.
 * Staff-editable values (UTME date) also live in the Settings sheet; the
 * sheet wins when it has them.
 */

export const CAMPAIGN_CONFIG = {
  tagLabel: "1ST – 31ST DECEMBER",
  startIso: "2026-12-01T00:00:00+01:00",
  endIso: "2026-12-31T23:59:59+01:00",
  missionLine:
    "Building 5,000 UTME Aspirants to score high in the 2027 UTME. Be part of the Pacesetters today!",
  /** Estimate until JAMB announces it; staff override via UTME_EXAM_DATE_ISO. */
  utmeExamDateIso: "2027-04-17T08:00:00+01:00",
  utmeExamDateConfirmed: false,
  /** What partners earn per student per month (display only). */
  partnerShareNgn: 1500,
  /** What partners may charge per month (display only). */
  partnerMaxChargeNgn: 3000,
  siteUrl: "https://www.afogradementorshipseries.com/",
  proofWhatsAppNumber: "2348066402077",
  proofWhatsAppDisplay: "0806 640 2077",
} as const;

export interface ReferralTier {
  friends: number;
  reward: string;
  highlight?: boolean;
}

/** Keep in step with REFERRAL_TIERS in apps-script/Code.gs. */
export const REFERRAL_TIERS: readonly ReferralTier[] = [
  { friends: 5, reward: "1 month FREE" },
  { friends: 10, reward: "2 months FREE" },
  { friends: 15, reward: "3 months FREE" },
  { friends: 20, reward: "FULL PROGRAMME UNLOCKED (4 months)", highlight: true },
];

export const REFERRAL_RULES: readonly string[] = [
  "A friend only counts after they pay for at least 2 months (₦3,000) and AFOGRADE verifies the payment.",
  "Each friend can only count once, for one person.",
  "Your friend must choose “Invited by a friend” and enter your name and WhatsApp number (or use your invite link).",
  "Students registered by an AFOGRADE Partner do not count as friend referrals.",
  "AFOGRADE contacts you on WhatsApp to apply your free months once you reach a reward level.",
];

/** WhatsApp text a student sends to invite friends. */
export function buildInviteMessage(referrerName: string, referrerWhatsapp: string, link?: string): string {
  const name = referrerName.trim() || "[your name]";
  const number = referrerWhatsapp.trim();
  const howTo = link
    ? `Register with my invite link: ${link}`
    : `Register here and choose 'Invited by a friend', then put my name: ${name}${
        number ? ` and my WhatsApp number: ${number}` : ""
      }. ${CAMPAIGN_CONFIG.siteUrl}`;
  return `Join me in the AFOGRADE 360+ Mentorship Series for UTME 2027! Just ₦1,500/month. ${howTo}`;
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
