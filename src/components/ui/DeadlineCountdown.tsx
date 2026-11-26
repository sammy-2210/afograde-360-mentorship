"use client";

import { useEffect, useState } from "react";
import { SCHEDULE_CONFIG, isCountdownOver } from "@/config/programme";
import styles from "./DeadlineCountdown.module.css";

const DEADLINE_MS = Date.parse(SCHEDULE_CONFIG.registrationDeadlineIso);

/** Whole hours, minutes and seconds left until the registration deadline. */
export function timeLeftUntil(deadlineMs: number, nowMs: number) {
  const totalSeconds = Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));
  return {
    closed: nowMs >= deadlineMs,
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

interface DeadlineCountdownProps {
  /** "dark" sits on the green hero; "light" sits on white sections. */
  tone?: "dark" | "light";
}

/**
 * The current time, ticking every second; null until mounted, because the
 * page is statically exported and the time must come from the browser.
 */
function useNowMs(): number | null {
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return nowMs;
}

/** True once the countdown has hit zero (false before mount). */
export function useCountdownOver(): boolean {
  const nowMs = useNowMs();
  return nowMs !== null && isCountdownOver(nowMs);
}

export function DeadlineCountdown({ tone = "light" }: DeadlineCountdownProps) {
  const nowMs = useNowMs();

  if (nowMs === null) {
    return <div className={styles.placeholder} aria-hidden="true" />;
  }

  const { closed, hours, minutes, seconds } = timeLeftUntil(DEADLINE_MS, nowMs);
  const toneClass = tone === "dark" ? styles.dark : styles.light;

  if (closed && !SCHEDULE_CONFIG.autoCloseAtDeadline) {
    return (
      <p className={`${styles.countdown} ${toneClass} ${styles.closedText}`} role="status">
        Registration is still open. Register now.
      </p>
    );
  }

  if (closed) {
    return (
      <p className={`${styles.countdown} ${toneClass} ${styles.closedText}`} role="status">
        Registration has closed.
      </p>
    );
  }

  return (
    <div
      className={`${styles.countdown} ${toneClass}`}
      role="timer"
      // Screen readers get a minute-level label; reading out every second
      // would be noisy.
      aria-label={`Registration closes in ${hours} hours and ${minutes} minutes`}
    >
      <span className={styles.label}>
        {SCHEDULE_CONFIG.registrationExtensionLabel
          ? `${SCHEDULE_CONFIG.registrationExtensionLabel} closes in`
          : "Closes in"}
      </span>
      <span className={styles.tile}>
        <span className={styles.value}>{hours}</span>
        <span className={styles.unit}>{hours === 1 ? "Hour" : "Hours"}</span>
      </span>
      <span className={styles.separator} aria-hidden="true">
        :
      </span>
      <span className={styles.tile}>
        <span className={styles.value}>{String(minutes).padStart(2, "0")}</span>
        <span className={styles.unit}>{minutes === 1 ? "Minute" : "Minutes"}</span>
      </span>
      <span className={styles.separator} aria-hidden="true">
        :
      </span>
      <span className={styles.tile} aria-hidden="true">
        <span className={styles.value}>{String(seconds).padStart(2, "0")}</span>
        <span className={styles.unit}>{seconds === 1 ? "Second" : "Seconds"}</span>
      </span>
    </div>
  );
}
