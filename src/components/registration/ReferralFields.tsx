"use client";

import { useEffect, useRef, useState } from "react";
import { verifyPartner } from "@/lib/api";
import { normalizePartnerId, PARTNER_ID_PATTERN } from "@/lib/validation";
import type {
  FieldValidationErrors,
  ReferralSource,
  RegistrationFieldName,
  RegistrationFormValues,
} from "@/types/registration";
import styles from "./Registration.module.css";

interface ReferralFieldsProps {
  values: RegistrationFormValues;
  errors: FieldValidationErrors;
  disabled: boolean;
  updateField: <K extends keyof RegistrationFormValues>(
    field: K,
    value: RegistrationFormValues[K]
  ) => void;
  validateBlurField: (field: RegistrationFieldName) => void;
}

/** Partner programme is paused; set true to bring the Partner ID option back. */
const PARTNERS_ENABLED = false;

const SOURCE_OPTIONS: { value: Exclude<ReferralSource, "">; label: string }[] = [
  { value: "friend", label: "Invited by a friend" },
  ...(PARTNERS_ENABLED
    ? [{ value: "partner" as const, label: "Registered by an AFOGRADE Partner" }]
    : []),
  { value: "social", label: "Social media" },
  { value: "other", label: "Other" },
];

type PartnerCheck =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "approved"; name: string }
  | { state: "invalid"; message: string };

/** "How did you hear about us?" plus the friend / Partner ID follow-ups. */
export function ReferralFields({
  values,
  errors,
  disabled,
  updateField,
  validateBlurField,
}: ReferralFieldsProps) {
  const [partnerCheck, setPartnerCheck] = useState<PartnerCheck>({ state: "idle" });
  const lastChecked = useRef("");

  // Look the Partner ID up as soon as it is complete, so the student sees the
  // partner's name (or "not found") before submitting.
  useEffect(() => {
    if (!PARTNERS_ENABLED || values.referralSource !== "partner") return;
    const id = normalizePartnerId(values.partnerId);
    if (!PARTNER_ID_PATTERN.test(id)) {
      lastChecked.current = "";
      setPartnerCheck({ state: "idle" });
      return;
    }
    if (id === lastChecked.current) return;
    lastChecked.current = id;
    setPartnerCheck({ state: "checking" });
    const timer = window.setTimeout(async () => {
      const res = await verifyPartner(id);
      if (lastChecked.current !== id) return;
      if (!res.ok) {
        setPartnerCheck({ state: "invalid", message: res.message });
      } else if (res.data.found && res.data.status === "approved") {
        setPartnerCheck({ state: "approved", name: res.data.displayName ?? "" });
      } else {
        setPartnerCheck({
          state: "invalid",
          message:
            res.data.status === "suspended"
              ? "This Partner ID is suspended. Do not pay this person; contact AFOGRADE on WhatsApp."
              : "Partner ID not found. Only approved AFOGRADE partners can register students.",
        });
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [values.referralSource, values.partnerId]);

  const inputClass = (filled: boolean, invalid: boolean) =>
    `${styles.input} ${filled ? styles.inputFilled : ""} ${
      invalid ? styles.inputInvalid : ""
    }`.trim();

  const usingInviteCode = values.referralSource === "friend" && Boolean(values.referralCode);

  return (
    <div className={styles.referralBox}>
      <div className={styles.fieldGroup}>
        <label htmlFor="field-referralSource" className={styles.label}>
          How did you hear about us?
          <span className={styles.requiredMark} aria-hidden="true">
            *
          </span>
        </label>
        <select
          id="field-referralSource"
          name="referralSource"
          required
          disabled={disabled}
          value={values.referralSource}
          aria-invalid={Boolean(errors.referralSource)}
          aria-describedby={errors.referralSource ? "err-referralSource" : undefined}
          className={`${styles.select} ${values.referralSource ? styles.inputFilled : ""} ${
            errors.referralSource ? styles.inputInvalid : ""
          }`.trim()}
          onChange={(e) => updateField("referralSource", e.target.value as ReferralSource)}
          onBlur={() => validateBlurField("referralSource")}
        >
          <option value="">Select one...</option>
          {SOURCE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {errors.referralSource ? (
          <p id="err-referralSource" className={styles.fieldError}>
            {errors.referralSource}
          </p>
        ) : null}
      </div>

      {usingInviteCode ? (
        <div className={styles.referralNote} role="status">
          <p>
            ✅ You came from a friend&apos;s invite link (code{" "}
            <strong>{values.referralCode}</strong>). Your friend will be credited
            automatically.
          </p>
          <button
            type="button"
            className={styles.linkButton}
            disabled={disabled}
            onClick={() => updateField("referralCode", "")}
          >
            Enter my friend&apos;s details instead
          </button>
          {errors.referrerWhatsapp ? (
            <p className={styles.fieldError} role="alert">
              {errors.referrerWhatsapp}
            </p>
          ) : null}
        </div>
      ) : null}

      {values.referralSource === "friend" && !usingInviteCode ? (
        <div className={`${styles.fieldGrid} ${styles.fieldGridTwo}`}>
          <div className={styles.fieldGroup}>
            <label htmlFor="field-referrerName" className={styles.label}>
              Friend&apos;s Full Name
              <span className={styles.requiredMark} aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="field-referrerName"
              name="referrerName"
              type="text"
              autoComplete="off"
              maxLength={80}
              placeholder="The friend who invited you"
              disabled={disabled}
              value={values.referrerName}
              aria-invalid={Boolean(errors.referrerName)}
              aria-describedby={errors.referrerName ? "err-referrerName" : undefined}
              className={inputClass(Boolean(values.referrerName), Boolean(errors.referrerName))}
              onChange={(e) => updateField("referrerName", e.target.value)}
              onBlur={() => validateBlurField("referrerName")}
            />
            {errors.referrerName ? (
              <p id="err-referrerName" className={styles.fieldError}>
                {errors.referrerName}
              </p>
            ) : null}
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="field-referrerWhatsapp" className={styles.label}>
              Friend&apos;s WhatsApp Number
              <span className={styles.requiredMark} aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="field-referrerWhatsapp"
              name="referrerWhatsapp"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="e.g. 08012345678"
              disabled={disabled}
              value={values.referrerWhatsapp}
              aria-invalid={Boolean(errors.referrerWhatsapp)}
              aria-describedby={`hint-referrerWhatsapp${
                errors.referrerWhatsapp ? " err-referrerWhatsapp" : ""
              }`}
              className={inputClass(
                Boolean(values.referrerWhatsapp),
                Boolean(errors.referrerWhatsapp)
              )}
              onChange={(e) => updateField("referrerWhatsapp", e.target.value)}
              onBlur={() => validateBlurField("referrerWhatsapp")}
            />
            <p id="hint-referrerWhatsapp" className={styles.hint}>
              This is how your friend gets credit for inviting you.
            </p>
            {errors.referrerWhatsapp ? (
              <p id="err-referrerWhatsapp" className={styles.fieldError}>
                {errors.referrerWhatsapp}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {PARTNERS_ENABLED && values.referralSource === "partner" ? (
        <div className={styles.fieldGroup}>
          <label htmlFor="field-partnerId" className={styles.label}>
            Partner ID
            <span className={styles.requiredMark} aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="field-partnerId"
            name="partnerId"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            maxLength={12}
            placeholder="e.g. AFG-P001"
            disabled={disabled}
            value={values.partnerId}
            aria-invalid={Boolean(errors.partnerId) || partnerCheck.state === "invalid"}
            aria-describedby="status-partnerId"
            className={inputClass(
              Boolean(values.partnerId),
              Boolean(errors.partnerId) || partnerCheck.state === "invalid"
            )}
            onChange={(e) => updateField("partnerId", e.target.value)}
            onBlur={() => validateBlurField("partnerId")}
          />
          <div id="status-partnerId" aria-live="polite">
            {errors.partnerId ? (
              <p className={styles.fieldError}>{errors.partnerId}</p>
            ) : partnerCheck.state === "checking" ? (
              <p className={styles.hint}>Checking Partner ID…</p>
            ) : partnerCheck.state === "approved" ? (
              <p className={styles.partnerFound}>
                ✅ Approved AFOGRADE Partner
                {partnerCheck.name ? `: ${partnerCheck.name}` : ""}
              </p>
            ) : partnerCheck.state === "invalid" ? (
              <p className={styles.fieldError}>{partnerCheck.message}</p>
            ) : (
              <p className={styles.hint}>
                Ask your partner for their ID, or check it on the{" "}
                <a href="/verify/">Verify page</a>.
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
