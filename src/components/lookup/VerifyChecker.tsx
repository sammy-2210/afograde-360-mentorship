"use client";

import { useState } from "react";
import {
  verifyPartner,
  verifyRegistration,
  type PartnerVerification,
  type RegistrationVerification,
} from "@/lib/api";
import { CAMPAIGN_CONFIG } from "@/config/campaign";
import {
  normalizePartnerId,
  normalizeWhatsAppNumber,
  PARTNER_ID_PATTERN,
} from "@/lib/validation";
import styles from "./Lookup.module.css";

export function RegistrationCheck() {
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<RegistrationVerification | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const phone = normalizeWhatsAppNumber(number, false);
    if (!phone.valid) {
      setError("Enter your 11-digit WhatsApp number, e.g. 08012345678.");
      setData(null);
      return;
    }
    setBusy(true);
    setError("");
    const res = await verifyRegistration(phone.canonical);
    setBusy(false);
    if (res.ok) setData(res.data);
    else {
      setData(null);
      setError(res.message);
    }
  }

  return (
    <div className={styles.card}>
      <h2 className={styles.cardTitle}>Am I registered?</h2>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <label className={styles.label} htmlFor="verify-number">
          Student&apos;s WhatsApp number (used at registration)
        </label>
        <input
          id="verify-number"
          className={styles.input}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="e.g. 08012345678"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
        />
        <button className={styles.button} type="submit" disabled={busy}>
          {busy ? "Checking…" : "Verify"}
        </button>
      </form>
      <div aria-live="polite">
        {error ? <p className={`${styles.result} ${styles.bad}`}>{error}</p> : null}
        {data ? <RegistrationResult data={data} /> : null}
      </div>
    </div>
  );
}

function RegistrationResult({ data }: { data: RegistrationVerification }) {
  if (!data.found) {
    return (
      <p className={`${styles.result} ${styles.bad}`}>
        ❌ No registration found for this number. If you paid someone, contact
        AFOGRADE immediately on WhatsApp{" "}
        <a href={`https://wa.me/${CAMPAIGN_CONFIG.proofWhatsAppNumber}`}>
          {CAMPAIGN_CONFIG.proofWhatsAppDisplay}
        </a>
        .
      </p>
    );
  }
  const by = data.partnerId
    ? `Registered by Partner ${data.partnerId}${
        data.partnerFirstName ? ` (${data.partnerFirstName})` : ""
      }.`
    : "Registered directly.";
  if (data.status === "verified") {
    return (
      <p className={`${styles.result} ${styles.ok}`}>
        ✅ Registered: <strong>{data.firstName}</strong>
        {data.department ? `, ${data.department}` : ""}, {data.months} months.
        Status: <strong>Verified</strong>. {by}
      </p>
    );
  }
  if (data.status === "rejected") {
    return (
      <p className={`${styles.result} ${styles.bad}`}>
        ⚠️ A registration for <strong>{data.firstName}</strong> was found, but the
        payment could not be verified. Message AFOGRADE on WhatsApp{" "}
        {CAMPAIGN_CONFIG.proofWhatsAppDisplay} with your transfer receipt.
      </p>
    );
  }
  return (
    <p className={`${styles.result} ${styles.wait}`}>
      ⏳ <strong>{data.firstName}</strong>, your registration is pending
      verification. Check again later. {by}
    </p>
  );
}

export function PartnerCheck() {
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<PartnerVerification | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const pid = normalizePartnerId(id);
    if (!PARTNER_ID_PATTERN.test(pid)) {
      setError("Enter a Partner ID like AFG-P001.");
      setData(null);
      return;
    }
    setBusy(true);
    setError("");
    const res = await verifyPartner(pid, true);
    setBusy(false);
    if (res.ok) setData(res.data);
    else {
      setData(null);
      setError(res.message);
    }
  }

  return (
    <div className={styles.card}>
      <h2 className={styles.cardTitle}>Is this partner genuine?</h2>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <label className={styles.label} htmlFor="verify-partner">
          Partner ID
        </label>
        <input
          id="verify-partner"
          className={styles.input}
          type="text"
          autoCapitalize="characters"
          placeholder="e.g. AFG-P012"
          maxLength={12}
          value={id}
          onChange={(e) => setId(e.target.value)}
        />
        <button className={styles.button} type="submit" disabled={busy}>
          {busy ? "Checking…" : "Check partner"}
        </button>
      </form>
      <div aria-live="polite">
        {error ? <p className={`${styles.result} ${styles.bad}`}>{error}</p> : null}
        {data ? (
          data.found && data.status === "approved" ? (
            <div className={`${styles.result} ${styles.ok} ${styles.partnerResult}`}>
              {data.photoDataUrl ? (
                <img src={data.photoDataUrl} alt={`Photo of ${data.displayName}`} className={styles.partnerPhoto} />
              ) : null}
              <p>
                ✅ <strong>{data.partnerId}</strong>: {data.displayName} is an
                Approved AFOGRADE Partner. Make sure the person in front of you matches
                this photo.
              </p>
            </div>
          ) : (
            <p className={`${styles.result} ${styles.bad}`}>
              ❌ <strong>{data.partnerId}</strong>:{" "}
              {data.found && data.status === "suspended"
                ? "this partner is suspended."
                : "not found."}{" "}
              Do not pay this person. Report it to AFOGRADE on WhatsApp{" "}
              {CAMPAIGN_CONFIG.proofWhatsAppDisplay}.
            </p>
          )
        ) : null}
      </div>
    </div>
  );
}
