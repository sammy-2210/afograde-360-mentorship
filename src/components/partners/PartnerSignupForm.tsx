"use client";

import Link from "next/link";
import { useState } from "react";
import { TurnstileWidget } from "@/components/registration/TurnstileWidget";
import { PARTNER_PAGES } from "@/config/campaign";
import { NIGERIAN_STATES_AND_FCT } from "@/config/programme";
import { isTurnstileConfigured } from "@/config/env";
import { applyAsPartner, type PartnerApplication } from "@/lib/api";
import { normalizeWhatsAppNumber } from "@/lib/validation";
import lookup from "@/components/lookup/Lookup.module.css";
import styles from "./Partners.module.css";

type Errors = Partial<Record<keyof PartnerApplication | "pinConfirm" | "turnstile", string>>;

const EMPTY: PartnerApplication = {
  fullName: "",
  phone: "",
  whatsapp: "",
  email: "",
  businessName: "",
  address: "",
  lga: "",
  state: "",
  occupation: "",
  birthDay: 0,
  birthMonth: 0,
  pin: "",
  agreeTerms: false,
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const OCCUPATIONS = [
  "Student",
  "Graduate",
  "Campus ambassador",
  "Content creator",
  "Educational consultant",
  "Tutorial operator",
  "Teacher",
  "Business owner",
  "Other",
];

function localErrors(v: PartnerApplication, pinConfirm: string): Errors {
  const e: Errors = {};
  if (v.fullName.trim().split(/\s+/).length < 2) e.fullName = "Enter your full name (first and last name).";
  if (!normalizeWhatsAppNumber(v.phone, false).valid) e.phone = "Enter your 11-digit phone number, e.g. 08012345678.";
  if (!normalizeWhatsAppNumber(v.whatsapp, false).valid) e.whatsapp = "Enter your 11-digit WhatsApp number, e.g. 08012345678.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = "Enter a valid email address.";
  if (v.address.trim().length < 8) e.address = "Enter your full residential address.";
  if (v.lga.trim().length < 2) e.lga = "Enter your Local Government Area.";
  if (!v.state) e.state = "Select your state of residence.";
  if (v.occupation.trim().length < 2) e.occupation = "Choose your occupation or current status.";
  if (!v.birthMonth || !v.birthDay || v.birthDay > MONTH_DAYS[v.birthMonth - 1]!) {
    e.birthDay = "Choose the day and month of your birthday.";
  }
  if (!/^\d{4,6}$/.test(v.pin)) e.pin = "Choose a PIN of 4 to 6 digits.";
  else if (v.pin !== pinConfirm) e.pinConfirm = "The two PINs do not match.";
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
  const [sameAsPhone, setSameAsPhone] = useState(true);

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
    const res = await applyAsPartner(
      {
        ...values,
        fullName: values.fullName.trim(),
        phone: normalizeWhatsAppNumber(values.phone, false).canonical,
        whatsapp: normalizeWhatsAppNumber(values.whatsapp, false).canonical,
        email: values.email.trim(),
        businessName: values.businessName.trim(),
        address: values.address.trim(),
        lga: values.lga.trim(),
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
      <div className={lookup.card} id="apply">
        <h2 className={lookup.cardTitle}>Application received</h2>
        <p className={`${lookup.result} ${lookup.ok}`} role="status">
          Thank you{done ? `, ${done}` : ""}! Your application is under review. We&apos;ll
          contact you on WhatsApp once you&apos;re approved.
        </p>
        <p className={lookup.privacy}>
          Once approved, log in to your{" "}
          <Link href={PARTNER_PAGES.dashboard}>Partner Dashboard</Link> with your Partner ID
          (or WhatsApp number) and the PIN you just chose.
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

  const setPhone = (v: string) => {
    set("phone", v);
    if (sameAsPhone) set("whatsapp", v);
  };

  const select = (k: "state" | "occupation", options: readonly string[]) => (
    <select
      id={`partner-${k}`}
      className={styles.control}
      value={values[k]}
      aria-invalid={Boolean(errors[k])}
      disabled={busy}
      onChange={(e) => set(k, e.target.value)}
    >
      <option value="">Select one...</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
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
    <form className={lookup.card} id="apply" onSubmit={onSubmit} noValidate>
      <h2 className={lookup.cardTitle}>Become a Partner: application form</h2>
      <p className={lookup.privacy}>Fill in your correct details. Fields marked optional can be left blank.</p>
      <div className={styles.formGrid}>
        {field("fullName", "Full name", text("fullName", { autoComplete: "name", maxLength: 80 }), { full: true })}
        {field(
          "phone",
          "Phone number",
          <input
            id="partner-phone"
            className={styles.control}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="e.g. 08012345678"
            value={values.phone}
            aria-invalid={Boolean(errors.phone)}
            disabled={busy}
            onChange={(e) => setPhone(e.target.value)}
          />
        )}
        {field(
          "whatsapp",
          "WhatsApp number",
          text("whatsapp", {
            type: "tel",
            inputMode: "tel",
            placeholder: "e.g. 08012345678",
            readOnly: sameAsPhone,
          }),
          { hint: "We contact you here. You can also log in with it." }
        )}
        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label className={styles.checkRow}>
            <input
              type="checkbox"
              checked={sameAsPhone}
              disabled={busy}
              onChange={(e) => {
                setSameAsPhone(e.target.checked);
                if (e.target.checked) set("whatsapp", values.phone);
              }}
            />
            <span>My WhatsApp number is the same as my phone number</span>
          </label>
        </div>
        {field("email", "Email address", text("email", { type: "email", autoComplete: "email", maxLength: 254 }))}
        {field("businessName", "Business name", text("businessName", { autoComplete: "organization", maxLength: 80 }), {
          optional: true,
        })}
        {field(
          "address",
          "Full residential address",
          text("address", { autoComplete: "street-address", maxLength: 200, placeholder: "House number, street, town" }),
          { full: true }
        )}
        {field("lga", "Local Government Area (LGA)", text("lga", { maxLength: 60 }))}
        {field("state", "State of residence", select("state", NIGERIAN_STATES_AND_FCT))}
        {field("occupation", "Occupation / current status", select("occupation", OCCUPATIONS))}
        <div className={styles.field}>
          <span className={styles.fieldLabel} id="partner-birthday-label">
            Date of birth (day and month only)
          </span>
          <div className={styles.inlinePair} role="group" aria-labelledby="partner-birthday-label">
            <select
              id="partner-birthDay"
              className={styles.control}
              aria-label="Day"
              value={values.birthDay || ""}
              aria-invalid={Boolean(errors.birthDay)}
              disabled={busy}
              onChange={(e) => set("birthDay", Number(e.target.value))}
            >
              <option value="">Day</option>
              {Array.from({ length: values.birthMonth ? MONTH_DAYS[values.birthMonth - 1]! : 31 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
            <select
              id="partner-birthMonth"
              className={styles.control}
              aria-label="Month"
              value={values.birthMonth || ""}
              aria-invalid={Boolean(errors.birthDay)}
              disabled={busy}
              onChange={(e) => set("birthMonth", Number(e.target.value))}
            >
              <option value="">Month</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          {errors.birthDay ? <p className={styles.error}>{errors.birthDay}</p> : null}
        </div>
        {field(
          "pin",
          "Create a 4–6 digit PIN",
          text("pin", { type: "password", inputMode: "numeric", autoComplete: "new-password", maxLength: 6 }),
          { hint: "Once approved, you log in with your Partner ID (or WhatsApp number) and this PIN." }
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
        and manage your partner account. Your address, phone number, email and birthday
        are visible to AFOGRADE staff only. Students who check your Partner ID on the
        Verify page see only your name and whether you are approved.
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
