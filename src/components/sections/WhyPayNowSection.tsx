"use client";

import { CAMPAIGN_CONFIG } from "@/config/campaign";
import { PRICE_RISE } from "@/config/pricing";
import { navigateToRegistrationForm } from "@/lib/navigation";
import { formatNaira } from "@/lib/validation";
import { Button } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { daysUntil } from "@/components/ui/UtmeCountdown";
import { usePriceClock } from "@/components/ui/usePriceClock";
import styles from "./WhyPayNow.module.css";

interface WhyPayNowSectionProps {
  utmeExamDateIso?: string;
}

const SAVING_4_MONTHS = (PRICE_RISE.afterNgn - PRICE_RISE.beforeNgn) * 4;

/** "Why pay now?" reasons, driven by the price rise and the UTME date. */
export function WhyPayNowSection({ utmeExamDateIso }: WhyPayNowSectionProps) {
  const { nowMs, risen, left } = usePriceClock();
  const examMs = Date.parse(utmeExamDateIso || CAMPAIGN_CONFIG.utmeExamDateIso);
  const utmeDays = nowMs === null || Number.isNaN(examMs) ? null : daysUntil(examMs, nowMs);

  const reasons = [
    risen
      ? {
          tag: "Price",
          title: `It is now ${formatNaira(PRICE_RISE.afterNgn)}/month`,
          text: "The early price has ended. Every month you wait is a month of classes you pay for and miss.",
        }
      : {
          tag: "Save money",
          title: `${formatNaira(PRICE_RISE.beforeNgn)}/month ends ${PRICE_RISE.lastDayLabel}`,
          text: `From ${PRICE_RISE.riseDayLabel} the price goes up to ${formatNaira(
            PRICE_RISE.afterNgn
          )}/month. Pay now and save ${formatNaira(SAVING_4_MONTHS)} on the 4-month plan.`,
        },
    risen
      ? {
          tag: "Classes",
          title: "Classes have started",
          text: "Cycle 1 began on 30 November. Join now and catch up while it is still early.",
        }
      : {
          tag: "Classes",
          title: "Classes start 30 November",
          text: "Cycle 1 begins on 30 November. Pay now so you start on day one with everyone else.",
        },
    {
      tag: "Plans",
      title: "Missed months don't come back",
      text: "Plans cover fixed monthly cycles. Once a cycle's cutoff passes, that month is gone and the longer plans close.",
    },
    {
      tag: "UTME 2027",
      title: utmeDays ? `${utmeDays} days to UTME 2027` : "UTME 2027 is coming",
      text: "The students who score high start early. More time means more topics, more practice and more past questions.",
    },
  ];

  return (
    <section id="why-pay-now" className="section">
      <div className="container">
        <SectionHeading
          eyebrow="Don't wait"
          title={risen ? "Why start now?" : "Why pay now?"}
          lead={
            risen
              ? "Every day before the UTME counts. Here is why today is the best day to join."
              : `The price goes up on ${PRICE_RISE.riseDayLabel}, the same day classes begin.`
          }
          centered
        />

        {!risen && left ? (
          <div className={styles.timer} role="timer" aria-label={`${left.days} days and ${left.hours} hours left at ${formatNaira(PRICE_RISE.beforeNgn)}`}>
            <span className={styles.timerLabel}>{formatNaira(PRICE_RISE.beforeNgn)}/month ends in</span>
            {[
              [left.days, "Days"],
              [left.hours, "Hours"],
              [left.minutes, "Minutes"],
              [left.seconds, "Seconds"],
            ].map(([v, u]) => (
              <span key={u} className={styles.tile} aria-hidden="true">
                <span className={styles.value}>{String(v).padStart(2, "0")}</span>
                <span className={styles.unit}>{u}</span>
              </span>
            ))}
          </div>
        ) : null}

        <div className={styles.grid}>
          {reasons.map((r, i) => (
            <article key={r.tag} className={styles.card}>
              <span className={styles.num}>{i + 1}</span>
              <p className={styles.tag}>{r.tag}</p>
              <h3 className={styles.title}>{r.title}</h3>
              <p className={styles.text}>{r.text}</p>
            </article>
          ))}
        </div>

        {!risen ? (
          <div className={styles.compare}>
            <p>
              <span>Pay by {PRICE_RISE.lastDayLabel}</span>
              <strong>{formatNaira(PRICE_RISE.beforeNgn * 4)}</strong>
              <small>4 months</small>
            </p>
            <p className={styles.compareLater}>
              <span>Pay from {PRICE_RISE.riseDayLabel}</span>
              <strong>{formatNaira(PRICE_RISE.afterNgn * 4)}</strong>
              <small>4 months</small>
            </p>
          </div>
        ) : null}

        <div className={styles.cta}>
          <Button variant="primary" onClick={() => navigateToRegistrationForm("why_pay_now")}>
            {risen ? "Register now" : `Register now at ${formatNaira(PRICE_RISE.beforeNgn)}/month`}
          </Button>
        </div>
      </div>
    </section>
  );
}
