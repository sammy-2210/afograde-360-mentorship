"use client";

import { useState } from "react";
import {
  buildInviteMessage,
  REFERRAL_RULES,
  REFERRAL_TIERS,
  whatsappShareUrl,
} from "@/config/campaign";
import { trackEvent } from "@/lib/analytics";
import { normalizeWhatsAppNumber } from "@/lib/validation";
import { SectionHeading } from "@/components/ui/SectionHeading";
import styles from "./ChristmasCampaign.module.css";

/** "Help a Friend, Help Yourself!" referral programme for UTME aspirants. */
export function ReferralSection() {
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");

  const phone = normalizeWhatsAppNumber(number, false);
  const shareText = buildInviteMessage(name, phone.valid ? number.trim() : "");

  return (
    <section id="referral" className="section">
      <div className="container">
        <SectionHeading
          eyebrow="Christmas Impact Campaign · Referral Programme"
          title="Help a Friend, Help Yourself!"
          lead="Can't afford a tutorial? Invite friends and learn FREE."
          centered
        />

        <ol className={styles.tiers} aria-label="Referral reward levels">
          {REFERRAL_TIERS.map((tier) => (
            <li
              key={tier.friends}
              className={`${styles.tier} ${tier.highlight ? styles.tierTop : ""}`.trim()}
            >
              <span className={styles.tierCount}>{tier.friends}</span>
              <span className={styles.tierLabel}>friends register &amp; pay</span>
              <span className={styles.tierReward}>{tier.reward}</span>
            </li>
          ))}
        </ol>

        <div className={styles.referralGrid}>
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Invite friends on WhatsApp</h3>
            <p className={styles.panelText}>
              Add your name and WhatsApp number so your friends can enter them when
              they register. That&apos;s how you get the credit.
            </p>
            <label className={styles.inlineLabel} htmlFor="invite-name">
              Your full name
            </label>
            <input
              id="invite-name"
              className={styles.inlineInput}
              type="text"
              maxLength={80}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ibrahim Musa Adebayo"
            />
            <label className={styles.inlineLabel} htmlFor="invite-number">
              Your WhatsApp number
            </label>
            <input
              id="invite-number"
              className={styles.inlineInput}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="e.g. 08012345678"
            />
            <a
              className={styles.shareButton}
              href={whatsappShareUrl(shareText)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent("whatsapp_cta_clicked", { cta_location: "referral_invite" })
              }
            >
              Invite friends on WhatsApp
            </a>
            <p className={styles.smallPrint}>
              Already registered? Your payment screen also has a personal invite
              link that credits you automatically.
            </p>
          </div>

          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>The rules</h3>
            <ul className={styles.rules}>
              {REFERRAL_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <a className={styles.checkLink} href="/referrals/">
              Check my referrals →
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
