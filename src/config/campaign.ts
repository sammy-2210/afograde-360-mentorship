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

/* Partner Programme ------------------------------------------------ */

export const PARTNER_STEPS: readonly string[] = [
  "Sign up and get your official AFOGRADE Partner ID.",
  "Register students at ₦3,000/month (minimum 2 months).",
  "Pay AFOGRADE ₦1,500/month per student and upload proof on your dashboard.",
  "Keep ₦1,500 per student, every month.",
];

export const PARTNER_EARNING_EXAMPLES: readonly { students: number; months: number }[] = [
  { students: 10, months: 2 },
  { students: 20, months: 4 },
];

/** Section 10 of the campaign brief. Keep wording in step with /partner-terms. */
export const PARTNER_TERMS: readonly string[] = [
  "Only approved partners with a valid Partner ID may register students on AFOGRADE's behalf.",
  "Partners must charge students exactly ₦3,000 per month, no more, for a minimum of 2 months.",
  "Partners must pay AFOGRADE ₦1,500 per student per month and register the student on the dashboard within 24 hours of collecting payment.",
  "Partners keep ₦1,500 per student per month as their earnings.",
  "Collecting money without registering a student, overcharging, or misrepresenting AFOGRADE leads to immediate suspension, removal and possible legal action.",
  "AFOGRADE may verify, approve, reject or suspend any partner or registration.",
  "Partners must not share students' personal details for any other purpose.",
];

export const PARTNER_DEPARTMENTS = ["Science", "Arts", "Commercial"] as const;

export const PARTNER_PAGES = {
  landing: "/partners/",
  dashboard: "/partners/dashboard/",
  terms: "/partner-terms/",
} as const;

/** WhatsApp text a partner sends to prospective students. */
export function buildPartnerShareMessage(partnerName: string, partnerId: string): string {
  const first = partnerName.trim().split(/\s+/)[0] || "I";
  return `Hello! I'm ${first}, an approved AFOGRADE Partner (Partner ID: ${partnerId}). I can register you for the AFOGRADE 360+ Mentorship Series for UTME 2027 at ₦3,000/month (minimum 2 months). Check that my Partner ID is genuine before you pay: ${CAMPAIGN_CONFIG.siteUrl}verify/`;
}
