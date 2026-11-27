"use client";

import { useEffect, useState } from "react";
import { CAMPAIGN_CONFIG } from "@/config/campaign";
import styles from "./UtmeCountdown.module.css";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days left until the exam (0 on exam day and after). */
export function daysUntil(examMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((examMs - nowMs) / DAY_MS));
}

interface UtmeCountdownProps {
  tone?: "dark" | "light";
  /** From the Settings sheet (UTME_EXAM_DATE_ISO); falls back to the site default. */
  examDateIso?: string;
  /** UTME_EXAM_DATE_CONFIRMED; until TRUE the strip says "estimated". */
  confirmed?: boolean;
}

/** Permanent "days to UTME 2027" urgency strip. */
export function UtmeCountdown({ tone = "light", examDateIso, confirmed }: UtmeCountdownProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const iso = examDateIso || CAMPAIGN_CONFIG.utmeExamDateIso;
  const isConfirmed = examDateIso ? Boolean(confirmed) : CAMPAIGN_CONFIG.utmeExamDateConfirmed;
  const examMs = Date.parse(iso);

  if (nowMs === null || Number.isNaN(examMs)) {
    return <div className={styles.placeholder} aria-hidden="true" />;
  }

  const days = daysUntil(examMs, nowMs);
  if (days === 0) return null;

  return (
    <p className={`${styles.strip} ${tone === "dark" ? styles.dark : styles.light}`}>
      <span className={styles.days}>{days}</span>
      <span className={styles.text}>
        <strong>{days === 1 ? "day" : "days"} to UTME 2027</strong>
        <span className={styles.sub}>
          {isConfirmed ? "Every day counts. Start now." : "Estimated date. Every day counts."}
        </span>
      </span>
    </p>
  );
}
