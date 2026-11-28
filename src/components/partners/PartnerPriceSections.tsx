"use client";

import { buildPartnerFaq, partnerSplit } from "@/config/campaign";
import { PRICE_RISE } from "@/config/pricing";
import { usePriceClock } from "@/components/ui/usePriceClock";
import { formatNaira } from "@/lib/validation";
import lookup from "@/components/lookup/Lookup.module.css";
import styles from "./Partners.module.css";

/** "How Much Can You Earn?" at the current price. */
export function PartnerEarnings() {
  const { monthlyNgn, risen } = usePriceClock(60_000);
  const rows = [2, 3, 4].map((months) => ({ months, total: monthlyNgn * months, ...partnerSplit(monthlyNgn * months) }));
  const minimum = rows[0]!;
  return (
    <div className={lookup.card}>
      <h2 className={lookup.cardTitle}>How Much Can You Earn?</h2>
      <p className={styles.lead}>
        Students pay you the normal AFOGRADE price. You keep half as your commission and remit
        the other half to AFOGRADE.
      </p>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Student&apos;s payment</th>
              <th scope="col">Your earnings</th>
              <th scope="col">AFOGRADE&apos;s share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.months}>
                <td>
                  <strong>{formatNaira(r.total)}</strong> ({r.months} months)
                </td>
                <td>
                  <strong>{formatNaira(r.partnerNgn)}</strong>
                </td>
                <td>{formatNaira(r.afogradeNgn)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className={styles.benefits}>
        <li>
          The minimum registration is {formatNaira(minimum.total)}, covering two months of
          mentorship.
        </li>
        <li>You can earn more by registering more students.</li>
        {risen ? null : (
          <li>
            From {PRICE_RISE.riseDayLabel} the price is {formatNaira(PRICE_RISE.afterNgn)}/month, so
            the minimum becomes {formatNaira(PRICE_RISE.afterNgn * 2)} and you earn{" "}
            {formatNaira(partnerSplit(PRICE_RISE.afterNgn * 2).partnerNgn)} on it.
          </li>
        )}
      </ul>
    </div>
  );
}

export function PartnerFaq() {
  const { monthlyNgn } = usePriceClock(60_000);
  return (
    <div className={lookup.card}>
      <h2 className={lookup.cardTitle}>Frequently Asked Questions</h2>
      <div className={styles.faq}>
        {buildPartnerFaq(monthlyNgn).map((f) => (
          <details key={f.question}>
            <summary>{f.question}</summary>
            <p>{f.answer}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
