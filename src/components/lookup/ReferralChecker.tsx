"use client";

import { useState } from "react";
import { lookupReferrals, type ReferralSummary } from "@/lib/api";
import { normalizeWhatsAppNumber } from "@/lib/validation";
import styles from "./Lookup.module.css";

/** Counts only: never shows friends' names or numbers. */
export function ReferralChecker() {
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<ReferralSummary | null>(null);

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
    const res = await lookupReferrals(phone.canonical);
    setBusy(false);
    if (res.ok) setData(res.data);
    else {
      setData(null);
      setError(res.message);
    }
  }

  const total = data ? data.verified + data.pending : 0;

  return (
    <div className={styles.card}>
      <h2 className={styles.cardTitle}>Check my referrals</h2>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <label className={styles.label} htmlFor="ref-number">
          Your WhatsApp number (the one your friends entered)
        </label>
        <input
          id="ref-number"
          className={styles.input}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="e.g. 08012345678"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
        />
        <button className={styles.button} type="submit" disabled={busy}>
          {busy ? "Checking…" : "Check"}
        </button>
      </form>

      <div aria-live="polite">
        {error ? <p className={`${styles.result} ${styles.bad}`}>{error}</p> : null}
        {data ? (
          total === 0 ? (
            <p className={`${styles.result} ${styles.wait}`}>
              No friends have named you yet. Share your invite on WhatsApp: 5 friends
              who register and pay = 1 month FREE.
            </p>
          ) : (
            <>
              <p className={`${styles.result} ${styles.ok}`}>
                You&apos;ve invited <strong>{total}</strong>{" "}
                {total === 1 ? "friend" : "friends"}: {data.verified} verified ✅,{" "}
                {data.pending} pending ⏳.{" "}
                {data.currentTier ? (
                  <>
                    🎉 <strong>{data.currentTier}</strong> unlocked!{" "}
                  </>
                ) : null}
                {data.nextTier
                  ? `${data.friendsToNextTier} more verified ${
                      data.friendsToNextTier === 1 ? "friend" : "friends"
                    } for ${data.nextTier}.`
                  : "You've reached the top reward!"}
              </p>
              <div className={styles.stats}>
                <div className={styles.stat}>
                  <span className={styles.statValue}>{data.verified}</span>
                  Verified friends
                </div>
                <div className={styles.stat}>
                  <span className={styles.statValue}>{data.pending}</span>
                  Pending verification
                </div>
              </div>
            </>
          )
        ) : null}
      </div>
      <p className={styles.privacy}>
        We only show counts. Your friends&apos; names and numbers are never shown
        here. A friend is verified once AFOGRADE confirms their payment.
      </p>
    </div>
  );
}
