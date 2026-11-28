import { monthlyPriceAt } from "./pricing.ts";
import { formatNaira } from "../lib/validation.ts";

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
  utmeExamDateIso: "2027-03-15T00:00:00+01:00",
  utmeExamDateConfirmed: false,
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
  "A friend only counts after they pay for at least 2 months and AFOGRADE verifies the payment.",
  "Each friend can only count once, for one person.",
  "Your friend must choose “Invited by a friend” and enter your name and WhatsApp number (or use your invite link).",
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
  return `Join me in the AFOGRADE 360+ Mentorship Series for UTME 2027! Just ${formatNaira(monthlyPriceAt(Date.now()))}/month. ${howTo}`;
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/* Partner Programme ------------------------------------------------ */
/*
 * Separate from the Student Referral Programme. Partners recruit students,
 * register them on their dashboard, collect the normal price, keep half and
 * remit AFOGRADE's half. Keep the split in step with partnerShareOf_ in
 * apps-script/Code.gs.
 */

/** AFOGRADE's half of a payment; the partner keeps the rest. */
export function partnerSplit(amountNgn: number): { partnerNgn: number; afogradeNgn: number } {
  const afogradeNgn = Math.floor(amountNgn / 2);
  return { partnerNgn: amountNgn - afogradeNgn, afogradeNgn };
}

export const PARTNER_INTRO: readonly string[] = [
  "AFOGRADE is offering an opportunity for individuals to partner with us in reaching more UTME aspirants across Nigeria.",
  "As an AFOGRADE Partner, you can help students access affordable UTME preparation while earning money for every successful student registration you facilitate.",
];

/** "How the Partnership Works", four steps. */
export const PARTNER_STEPS: readonly string[] = [
  "Apply to become an AFOGRADE Partner.",
  "Get approved and receive your unique Partner ID.",
  "Log in to your partner dashboard and register students through our website.",
  "Collect payments, earn your commission and remit AFOGRADE's share.",
];

export const PARTNER_BENEFITS: readonly string[] = [
  "Earn money through student recruitment.",
  "Work remotely from anywhere.",
  "No teaching or tutoring responsibilities.",
  "Access a personal partner dashboard.",
  "Track your registrations and earnings.",
  "Become part of an educational initiative helping UTME aspirants.",
];

export const PARTNER_WHO_CAN_APPLY =
  "Students, graduates, campus ambassadors, content creators, educational consultants, tutorial operators and anyone with the ability to reach UTME aspirants.";

/** "How to Become an AFOGRADE Partner", seven steps. */
export const PARTNER_HOW_TO: readonly { title: string; text: string }[] = [
  {
    title: "Complete the Application Form",
    text: "Click the Become a Partner button and fill out the partnership application form with your correct details.",
  },
  {
    title: "Submit Your Application",
    text: "Submit your application for review by the AFOGRADE management team.",
  },
  {
    title: "Get Approved",
    text: "Once your application is reviewed and approved, you will receive confirmation from AFOGRADE.",
  },
  {
    title: "Receive Your Unique Partner ID",
    text: "You will be assigned a unique AFOGRADE Partner ID and given access to your personal partner dashboard.",
  },
  {
    title: "Start Registering Students",
    text: "Log in to your dashboard, access the student registration section and register interested UTME aspirants using their correct details.",
  },
  {
    title: "Collect Payments and Earn",
    text: "Collect the required registration fees from students, retain your commission and remit AFOGRADE's agreed share.",
  },
  {
    title: "Track Your Performance",
    text: "Monitor your registered students, successful payments, earnings and remittances directly from your dashboard.",
  },
];

/** Partner FAQ. `monthlyNgn` is the current monthly price. */
export function buildPartnerFaq(monthlyNgn: number): { question: string; answer: string }[] {
  const minimum = monthlyNgn * 2;
  const { partnerNgn } = partnerSplit(minimum);
  return [
    { question: "Who can become a partner?", answer: `${PARTNER_WHO_CAN_APPLY} You must be able to receive WhatsApp messages and follow the Partner Terms.` },
    { question: "Is there a registration fee?", answer: "No. Applying and becoming an AFOGRADE Partner is free." },
    {
      question: "How do I receive my Partner ID?",
      answer: "After you submit the application form, the AFOGRADE management team reviews it. If you are approved, we send your unique Partner ID (for example AFG-P001) to your WhatsApp, with the link to your partner dashboard.",
    },
    {
      question: "How do I register students?",
      answer: "Log in to your partner dashboard with your Partner ID (or WhatsApp number) and PIN, open Register a Student and enter the student's correct details, the number of months they paid for and the reference of your transfer of AFOGRADE's share.",
    },
    {
      question: "How much do I earn per student?",
      answer: `You keep half of what each student pays. The minimum registration is ${formatNaira(minimum)} for two months, so you earn ${formatNaira(partnerNgn)} on it. Students who pay for 3 or 4 months earn you more, and you can earn more by registering more students.`,
    },
    {
      question: "How do I remit AFOGRADE's share?",
      answer: `Transfer AFOGRADE's half to the official AFOGRADE account shown on your dashboard, enter the transfer reference when you register the student, and send the screenshot on WhatsApp to ${CAMPAIGN_CONFIG.proofWhatsAppDisplay} with the student's Registration ID. The student is verified once AFOGRADE confirms it.`,
    },
    {
      question: "Can I recruit students from any state?",
      answer: "Yes. Classes hold online, so you can register UTME aspirants from any state in Nigeria.",
    },
    {
      question: "How do I track my earnings?",
      answer: "Your dashboard shows every student you registered, which payments are verified, what you have earned, and what you have remitted to AFOGRADE.",
    },
  ];
}

/** Keep wording in step with /partner-terms. */
export const PARTNER_TERMS: readonly string[] = [
  "Only approved partners with a valid Partner ID may register students on AFOGRADE's behalf.",
  "Partners must charge students exactly the official AFOGRADE price shown on the partner dashboard (minimum 2 months), and never more.",
  "Partners keep half of each student's payment as their commission and must remit AFOGRADE's half within 24 hours of collecting it.",
  "Partners must register every paying student on the dashboard with correct details, and send AFOGRADE the transfer screenshot on WhatsApp.",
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
  const monthly = monthlyPriceAt(Date.now());
  return `Hello! I'm ${first}, an approved AFOGRADE Partner (Partner ID: ${partnerId}). I can register you for the AFOGRADE 360+ Mentorship Series for UTME 2027 at ${formatNaira(monthly)}/month (minimum 2 months). Check that my Partner ID is genuine before you pay: ${CAMPAIGN_CONFIG.siteUrl}verify/`;
}
