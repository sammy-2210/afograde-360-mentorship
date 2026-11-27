"use client";

import Link from "next/link";
import { useState } from "react";
import { TurnstileWidget } from "@/components/registration/TurnstileWidget";
import { PARTNER_PAGES } from "@/config/campaign";
import { NIGERIAN_STATES_AND_FCT } from "@/config/programme";
import { isTurnstileConfigured } from "@/config/env";
import { applyAsPartner, type PartnerApplication } from "@/lib/api";
import { DOCUMENT_PHOTO, PASSPORT_PHOTO } from "@/lib/imageCompress";
import { normalizeWhatsAppNumber } from "@/lib/validation";
import lookup from "@/components/lookup/Lookup.module.css";
import { PhotoField } from "./PhotoField";
import styles from "./Partners.module.css";

type Errors = Partial<Record<keyof PartnerApplication | "pinConfirm" | "turnstile", string>>;

const EMPTY: PartnerApplication = {
  fullName: "",
  whatsapp: "",
  email: "",
  state: "",
  occupation: "",
  reachPlan: "",
  bankName: "",
  accountNumber: "",
  accountName: "",
  pin: "",
  agreeTerms: false,
  photo: "",
  validId: "",
};

function localErrors(v: PartnerApplication, pinConfirm: string): Errors {
  const e: Errors = {};
  if (v.fullName.trim().split(/\s+/).length < 2) e.fullName = "Enter your full name (first and last name).";
  if (!normalizeWhatsAppNumber(v.whatsapp, false).valid) e.whatsapp = "Enter your 11-digit WhatsApp number, e.g. 08012345678.";
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = "Enter a valid email, or leave it blank.";
  if (!v.state) e.state = "Select your state of residence.";
  if (v.occupation.trim().length < 2) e.occupation = "Tell us your occupation or role.";
  if (v.reachPlan.trim().length < 5) e.reachPlan = "Tell us briefly how you will reach students.";
  if (v.accountNumber && !/^\d{10}$/.test(v.accountNumber.replace(/\s+/g, ""))) e.accountNumber = "Account numbers have 10 digits.";
  if (!/^\d{4,6}$/.test(v.pin)) e.pin = "Choose a PIN of 4 to 6 digits.";
  else if (v.pin !== pinConfirm) e.pinConfirm = "The two PINs do not match.";
  if (!v.photo) e.photo = "Upload a clear passport photograph.";
  if (!v.agreeTerms) e.agreeTerms = "You must agree to the AFOGRADE Partner Terms.";
  return e;
}

export function PartnerSignupForm() {
  const [values, setValues] = useState<PartnerApplication>(EMPTY);
  const [pinConfirm, setPinConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileNonce, setTurnstileNonce] = useState(0);
  const [honeypot, setHoneypot] = useState("");

  const set = <K extends keyof PartnerApplication>(k: K, v: PartnerApplication[K]) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    setErrors((prev) => ({ ...prev, [k]: undefined }));
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = localErrors(values, pinConfirm);
    if (isTurnstileConfigured() && !turnstileToken) found.turnstile = "Complete the security check.";
    setErrors(found);
    if (Object.keys(found).length) {
      setMessage("Please correct the highlighted fields.");
      const first = Object.keys(found)[0];
      document.getElementById(`partner-${first}`)?.focus();
      return;
    }
    setBusy(true);
    setMessage("");
    const phone = normalizeWhatsAppNumber(values.whatsapp, false);
    const res = await applyAsPartner(
      {
        ...values,
        fullName: values.fullName.trim(),
        whatsapp: phone.canonical,
        email: values.email.trim(),
        accountNumber: values.accountNumber.replace(/\s+/g, ""),
        validId: values.validId || undefined,
      },
      turnstileToken,
      honeypot
    );
    setBusy(false);
    if (res.ok) {
      setDone(String(res.data.firstName || ""));
      return;
    }
    setMessage(res.message);
    if (res.fieldErrors) setErrors(res.fieldErrors as Errors);
    setTurnstileToken("");
    setTurnstileNonce((n) => n + 1);
  }

  if (done) {
    return (
      <div className={lookup.card} id="sign-up">
        <h2 className={lookup.cardTitle}>Application received</h2>
        <p className={`${lookup.result} ${lookup.ok}`} role="status">
          Thank you{done ? `, ${done}` : ""}! Your application is under review. We&apos;ll
          contact you on WhatsApp once you&apos;re approved.
        </p>
        <p className={lookup.privacy}>
          Once approved, log in to your{" "}
          <Link href={PARTNER_PAGES.dashboard}>Partner Dashboard</Link> with your WhatsApp
          number and the PIN you just chose.
        </p>
      </div>
    );
  }

  const field = (
    k: keyof PartnerApplication,
    label: string,
    input: React.ReactNode,
    opts: { full?: boolean; optional?: boolean; hint?: string } = {}
  ) => (
    <div className={`${styles.field} ${opts.full ? styles.fieldFull : ""}`}>
      <label htmlFor={`partner-${k}`} className={styles.fieldLabel}>
        {label} {opts.optional ? <span className={styles.optional}>(optional)</span> : null}
      </label>
      {input}
      {opts.hint ? <p className={styles.hint}>{opts.hint}</p> : null}
      {errors[k] ? <p className={styles.error}>{errors[k]}</p> : null}
    </div>
  );

  const text = (k: keyof PartnerApplication, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input
      id={`partner-${k}`}
      className={styles.control}
      value={String(values[k] ?? "")}
      aria-invalid={Boolean(errors[k])}
      disabled={busy}
      onChange={(e) => set(k, e.target.value as never)}
      {...extra}
    />
  );

  return (
    <form className={lookup.card} id="sign-up" onSubmit={onSubmit} noValidate>
      <h2 className={lookup.cardTitle}>Sign up as a Partner</h2>
      <div className={styles.formGrid}>
        {field("fullName", "Full name", text("fullName", { autoComplete: "name", maxLength: 80 }))}
        {field(
          "whatsapp",
          "Phone / WhatsApp number",
          text("whatsapp", { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "e.g. 08012345678" }),
          { hint: "You log in with this number. One application per number." }
        )}
        {field("email", "Email", text("email", { type: "email", autoComplete: "email" }), { optional: true })}
        {field(
          "state",
          "State of residence",
          <select
            id="partner-state"
            className={styles.control}
            value={values.state}
            aria-invalid={Boolean(errors.state)}
            disabled={busy}
            onChange={(e) => set("state", e.target.value)}
          >
            <option value="">Select one...</option>
            {NIGERIAN_STATES_AND_FCT.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}
        <PhotoField
          id="partner-photo"
          label="Passport photograph"
          hint="A clear photo of your face. JPG or PNG, up to 5 MB. It appears on your Partner ID card."
          options={PASSPORT_PHOTO}
          value={values.photo}
          error={errors.photo}
          disabled={busy}
          onChange={(v) => set("photo", v)}
        />
        <PhotoField
          id="partner-validId"
          label="Valid ID"
          optional
          hint="Recommended: NIN slip, voter's card, school ID or driver's licence. Only AFOGRADE staff can see it."
          options={DOCUMENT_PHOTO}
          value={values.validId ?? ""}
          error={errors.validId}
          wide
          disabled={busy}
          onChange={(v) => set("validId", v)}
        />
        {field(
          "occupation",
          "Occupation or role",
          text("occupation", { maxLength: 60, placeholder: "e.g. teacher, student, youth leader, parent" })
        )}
        {field(
          "reachPlan",
          "How will you reach students?",
          <textarea
            id="partner-reachPlan"
            className={styles.control}
            maxLength={300}
            value={values.reachPlan}
            aria-invalid={Boolean(errors.reachPlan)}
            disabled={busy}
            onChange={(e) => set("reachPlan", e.target.value)}
          />,
          { full: true }
        )}
        {field("bankName", "Bank name", text("bankName", { maxLength: 60 }), { optional: true })}
        {field(
          "accountNumber",
          "Account number",
          text("accountNumber", { inputMode: "numeric", maxLength: 12 }),
          { optional: true }
        )}
        {field("accountName", "Account name", text("accountName", { maxLength: 80 }), {
          optional: true,
          full: true,
          hint: "For reference and future payouts. Only AFOGRADE staff can see your bank details.",
        })}
        {field(
          "pin",
          "Create a 4–6 digit PIN",
          text("pin", { type: "password", inputMode: "numeric", autoComplete: "new-password", maxLength: 6 }),
          { hint: "You will use it with your WhatsApp number to log in." }
        )}
        <div className={styles.field}>
          <label htmlFor="partner-pinConfirm" className={styles.fieldLabel}>
            Type the PIN again
          </label>
          <input
            id="partner-pinConfirm"
            className={styles.control}
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={pinConfirm}
            aria-invalid={Boolean(errors.pinConfirm)}
            disabled={busy}
            onChange={(e) => {
              setPinConfirm(e.target.value);
              setErrors((p) => ({ ...p, pinConfirm: undefined }));
            }}
          />
          {errors.pinConfirm ? <p className={styles.error}>{errors.pinConfirm}</p> : null}
        </div>
        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label className={styles.checkRow}>
            <input
              id="partner-agreeTerms"
              type="checkbox"
              checked={values.agreeTerms}
              disabled={busy}
              onChange={(e) => set("agreeTerms", e.target.checked)}
            />
            <span>
              I agree to the{" "}
              <Link href={PARTNER_PAGES.terms} target="_blank">
                AFOGRADE Partner Terms
              </Link>
              .
            </span>
          </label>
          {errors.agreeTerms ? <p className={styles.error}>{errors.agreeTerms}</p> : null}
        </div>
        <div className={styles.honeypot} aria-hidden="true">
          <label htmlFor="partner-website">Website</label>
          <input
            id="partner-website"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>
        <div className={styles.fieldFull}>
          <TurnstileWidget
            resetNonce={turnstileNonce}
            error={errors.turnstile}
            onVerify={(t) => {
              setTurnstileToken(t);
              setErrors((p) => ({ ...p, turnstile: undefined }));
            }}
            onExpireOrError={() => setTurnstileToken("")}
          />
        </div>
      </div>
      <p className={lookup.privacy}>
        Privacy: AFOGRADE uses these details only to review your application, contact you
        and manage your partner account. Your ID and bank details are visible to AFOGRADE
        staff only. Your name and photo are shown to students who check your Partner ID on
        the Verify page.
      </p>
      {message ? (
        <p className={`${lookup.result} ${lookup.bad}`} role="alert">
          {message}
        </p>
      ) : null}
      <button className={styles.submit} type="submit" disabled={busy}>
        {busy ? "Sending application…" : "Submit application"}
      </button>
    </form>
  );
}
