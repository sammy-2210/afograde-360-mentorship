"use client";

import { useState } from "react";
import { CAMPAIGN_CONFIG, PARTNER_DEPARTMENTS } from "@/config/campaign";
import { ELECTIVE_SUBJECTS, NIGERIAN_STATES_AND_FCT } from "@/config/programme";
import { registerStudentAsPartner, type PartnerStudentInput } from "@/lib/api";
import { DOCUMENT_PHOTO } from "@/lib/imageCompress";
import { formatNaira, normalizeWhatsAppNumber } from "@/lib/validation";
import lookup from "@/components/lookup/Lookup.module.css";
import { PhotoField } from "./PhotoField";
import styles from "./Partners.module.css";

interface RegisterStudentFormProps {
  token: string;
  shareNgn: number;
  plans: { months: number; available: boolean }[];
  registrationOpen: boolean;
  onRegistered: () => void;
  onSessionEnded: (message: string) => void;
}

type Errors = Partial<Record<keyof PartnerStudentInput, string>>;

const EMPTY: PartnerStudentInput = {
  fullName: "",
  whatsapp: "",
  department: "",
  subjects: [],
  state: "",
  months: 0,
  transactionRef: "",
  screenshot: "",
  declaration: false,
};

export function RegisterStudentForm({
  token,
  shareNgn,
  plans,
  registrationOpen,
  onRegistered,
  onSessionEnded,
}: RegisterStudentFormProps) {
  const [v, setV] = useState<PartnerStudentInput>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  const monthOptions = (plans.length ? plans : [2, 3, 4].map((m) => ({ months: m, available: true }))).filter(
    (p) => p.months >= 2
  );
  const set = <K extends keyof PartnerStudentInput>(k: K, val: PartnerStudentInput[K]) => {
    setV((p) => ({ ...p, [k]: val }));
    setErrors((p) => ({ ...p, [k]: undefined }));
  };

  if (!registrationOpen) {
    return (
      <p className={`${lookup.result} ${lookup.wait}`}>
        Registration is not open right now, so new students cannot be added. Your existing
        students are still listed under My Students.
      </p>
    );
  }

  function check(): Errors {
    const e: Errors = {};
    if (v.fullName.trim().split(/\s+/).length < 2) e.fullName = "Enter the student's full name.";
    if (!normalizeWhatsAppNumber(v.whatsapp, false).valid) e.whatsapp = "Enter the student's WhatsApp number, e.g. 08012345678.";
    if (!v.department) e.department = "Choose a department.";
    if (!v.state) e.state = "Select the student's state.";
    if (!v.months) e.months = "Choose how many months were paid for.";
    if (!/^[A-Za-z0-9][A-Za-z0-9 /_.-]{3,39}$/.test(v.transactionRef.trim()))
      e.transactionRef = "Enter the transaction reference from your transfer receipt.";
    if (!v.screenshot) e.screenshot = "Upload the payment screenshot.";
    if (!v.declaration) e.declaration = "Tick the declaration to continue.";
    return e;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSuccess("");
    const found = check();
    setErrors(found);
    if (Object.keys(found).length) {
      setMessage("Please correct the highlighted fields.");
      document.getElementById(`student-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    setMessage("");
    const res = await registerStudentAsPartner(token, {
      ...v,
      fullName: v.fullName.trim(),
      transactionRef: v.transactionRef.trim(),
      whatsapp: normalizeWhatsAppNumber(v.whatsapp, false).canonical,
    });
    setBusy(false);
    if (res.ok) {
      setSuccess(
        `${res.data.firstName} is registered (${res.data.registrationId}) for ${res.data.months} months. Status: Pending verification. They can check it on the Verify page.`
      );
      setV(EMPTY);
      onRegistered();
      return;
    }
    if (res.code === "SESSION_EXPIRED" || res.code === "SUSPENDED" || res.code === "NOT_APPROVED") {
      onSessionEnded(res.message);
      return;
    }
    setMessage(res.message);
    if (res.fieldErrors) setErrors(res.fieldErrors as Errors);
  }

  const err = (k: keyof PartnerStudentInput) =>
    errors[k] ? <p className={styles.error}>{errors[k]}</p> : null;

  return (
    <form className={lookup.card} onSubmit={onSubmit} noValidate>
      <h2 className={lookup.cardTitle}>Register a Student</h2>
      {success ? (
        <p className={`${lookup.result} ${lookup.ok}`} role="status">
          ✅ {success}
        </p>
      ) : null}
      <div className={styles.formGrid}>
        <div className={styles.field}>
          <label htmlFor="student-fullName" className={styles.fieldLabel}>
            Student full name
          </label>
          <input
            id="student-fullName"
            className={styles.control}
            maxLength={80}
            value={v.fullName}
            aria-invalid={Boolean(errors.fullName)}
            disabled={busy}
            onChange={(e) => set("fullName", e.target.value)}
          />
          {err("fullName")}
        </div>
        <div className={styles.field}>
          <label htmlFor="student-whatsapp" className={styles.fieldLabel}>
            Student WhatsApp number
          </label>
          <input
            id="student-whatsapp"
            className={styles.control}
            type="tel"
            inputMode="tel"
            placeholder="e.g. 08012345678"
            value={v.whatsapp}
            aria-invalid={Boolean(errors.whatsapp)}
            disabled={busy}
            onChange={(e) => set("whatsapp", e.target.value)}
          />
          <p className={styles.hint}>Numbers already registered are blocked.</p>
          {err("whatsapp")}
        </div>
        <div className={styles.field}>
          <label htmlFor="student-department" className={styles.fieldLabel}>
            Department
          </label>
          <select
            id="student-department"
            className={styles.control}
            value={v.department}
            aria-invalid={Boolean(errors.department)}
            disabled={busy}
            onChange={(e) => set("department", e.target.value as PartnerStudentInput["department"])}
          >
            <option value="">Select one...</option>
            {PARTNER_DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          {err("department")}
        </div>
        <div className={styles.field}>
          <label htmlFor="student-state" className={styles.fieldLabel}>
            State
          </label>
          <select
            id="student-state"
            className={styles.control}
            value={v.state}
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
          {err("state")}
        </div>
        <fieldset className={`${styles.field} ${styles.fieldFull}`} style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className={styles.fieldLabel}>
            Subjects <span className={styles.optional}>(optional, up to 3 besides Use of English)</span>
          </legend>
          <div className={styles.chips}>
            {ELECTIVE_SUBJECTS.map((s) => {
              const on = v.subjects.includes(s);
              return (
                <label key={s} className={styles.chip}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={busy || (!on && v.subjects.length >= 3)}
                    onChange={() =>
                      set("subjects", on ? v.subjects.filter((x) => x !== s) : [...v.subjects, s])
                    }
                  />
                  {s}
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className={styles.field}>
          <label htmlFor="student-months" className={styles.fieldLabel}>
            Months paid for
          </label>
          <select
            id="student-months"
            className={styles.control}
            value={v.months || ""}
            aria-invalid={Boolean(errors.months)}
            disabled={busy}
            onChange={(e) => set("months", Number(e.target.value))}
          >
            <option value="">Select...</option>
            {monthOptions.map((p) => (
              <option key={p.months} value={p.months} disabled={!p.available}>
                {p.months} months{p.available ? "" : " (no longer available)"}
              </option>
            ))}
          </select>
          {err("months")}
        </div>
        <div className={styles.field}>
          <label htmlFor="student-amount" className={styles.fieldLabel}>
            Amount paid to AFOGRADE
          </label>
          <input
            id="student-amount"
            className={styles.control}
            readOnly
            value={v.months ? formatNaira(shareNgn * v.months) : "Choose months first"}
          />
          <p className={styles.hint}>
            {formatNaira(shareNgn)} × months. You keep {formatNaira(shareNgn)} per month.
          </p>
        </div>
        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label htmlFor="student-transactionRef" className={styles.fieldLabel}>
            Transaction reference
          </label>
          <input
            id="student-transactionRef"
            className={styles.control}
            maxLength={40}
            value={v.transactionRef}
            aria-invalid={Boolean(errors.transactionRef)}
            disabled={busy}
            onChange={(e) => set("transactionRef", e.target.value)}
          />
          {err("transactionRef")}
        </div>
        <PhotoField
          id="student-screenshot"
          label="Payment screenshot"
          hint="Screenshot of your transfer to AFOGRADE. JPG or PNG, up to 5 MB."
          options={DOCUMENT_PHOTO}
          value={v.screenshot}
          error={errors.screenshot}
          wide
          disabled={busy}
          onChange={(val) => set("screenshot", val)}
        />
        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label className={styles.checkRow}>
            <input
              id="student-declaration"
              type="checkbox"
              checked={v.declaration}
              disabled={busy}
              onChange={(e) => set("declaration", e.target.checked)}
            />
            <span>
              I confirm I collected no more than {formatNaira(CAMPAIGN_CONFIG.partnerMaxChargeNgn)}
              /month from this student and have paid AFOGRADE&apos;s share.
            </span>
          </label>
          {err("declaration")}
        </div>
      </div>
      <p className={lookup.privacy}>
        The student&apos;s details are used only to give them access to the programme. Do not
        share them for any other purpose.
      </p>
      {message ? (
        <p className={`${lookup.result} ${lookup.bad}`} role="alert">
          {message}
        </p>
      ) : null}
      <button className={styles.submit} type="submit" disabled={busy}>
        {busy ? "Registering…" : "Register student"}
      </button>
    </form>
  );
}
