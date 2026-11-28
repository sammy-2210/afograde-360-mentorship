"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CopyField } from "@/components/ui/CopyField";
import { buildPartnerShareMessage, CAMPAIGN_CONFIG, PARTNER_PAGES, whatsappShareUrl } from "@/config/campaign";
import {
  loadPartnerDashboard,
  partnerLogin,
  type PartnerDashboardData,
  type PartnerStudentRow,
} from "@/lib/api";
import { formatNaira, normalizeWhatsAppNumber } from "@/lib/validation";
import lookup from "@/components/lookup/Lookup.module.css";
import { RegisterStudentForm } from "./RegisterStudentForm";
import styles from "./Partners.module.css";

const TOKEN_KEY = "afograde_partner_session";
type Tab = "home" | "register" | "students";

function readToken(): string {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeToken(token: string) {
  try {
    if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
    else window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // private mode: session lasts for this page only
  }
}

export function PartnerDashboard() {
  const [token, setToken] = useState("");
  const [data, setData] = useState<PartnerDashboardData | null>(null);
  const [booting, setBooting] = useState(true);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<Tab>("home");

  const endSession = useCallback((message: string) => {
    writeToken("");
    setToken("");
    setData(null);
    setNotice(message);
  }, []);

  const refresh = useCallback(
    async (t: string) => {
      const res = await loadPartnerDashboard(t);
      if (res.ok) setData(res.data);
      else if (res.code === "SESSION_EXPIRED" || res.code === "SUSPENDED" || res.code === "NOT_APPROVED") endSession(res.message);
      else setNotice(res.message);
    },
    [endSession]
  );

  useEffect(() => {
    const saved = readToken();
    if (!saved) {
      setBooting(false);
      return;
    }
    setToken(saved);
    refresh(saved).finally(() => setBooting(false));
  }, [refresh]);

  if (booting) return <p className={lookup.privacy}>Loading your dashboard…</p>;

  if (!token || !data) {
    return (
      <LoginCard
        notice={notice}
        onLoggedIn={(t, d) => {
          writeToken(t);
          setToken(t);
          setData(d);
          setNotice("");
        }}
      />
    );
  }

  const { partner, totals } = data;
  const share = buildPartnerShareMessage(partner.fullName, partner.partnerId);

  return (
    <>
      <div className={lookup.card}>
        <div className={styles.dashHead}>
          <div className={styles.profile}>
            <div>
              <p className={styles.profileName}>{partner.fullName}</p>
              <p className={styles.profileMeta}>
                Partner ID <strong>{partner.partnerId}</strong>
                <span className={styles.badgeApproved}>Approved</span>
              </p>
            </div>
          </div>
          <button type="button" className={styles.linkButton} onClick={() => endSession("You have logged out.")}>
            Log out
          </button>
        </div>
        <div className={styles.tabs} role="group" aria-label="Dashboard sections">
          {(
            [
              ["home", "Dashboard"],
              ["register", "Register a Student"],
              ["students", `My Students (${totals.registered})`],
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={styles.tab}
              aria-pressed={tab === key}
              onClick={() => {
                setTab(key);
                if (key !== "register") void refresh(token);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice ? <p className={`${lookup.result} ${lookup.wait}`}>{notice}</p> : null}

      {tab === "home" ? (
        <>
          <div className={styles.summary}>
            <Summary label="Students registered" value={String(totals.registered)} />
            <Summary label="Successful payments (verified)" value={String(totals.verified)} />
            <Summary label="Pending verification" value={String(totals.pending)} />
            <Summary label="Your earnings" value={formatNaira(totals.earnedNgn)} />
          </div>
          <div className={lookup.card}>
            <h2 className={lookup.cardTitle}>Remittances to AFOGRADE</h2>
            <div className={styles.summary}>
              <Summary label="Collected from students" value={formatNaira(totals.collectedNgn)} />
              <Summary label="Remitted and confirmed" value={formatNaira(totals.remittedNgn)} />
              <Summary label="Awaiting confirmation" value={formatNaira(totals.awaitingNgn)} />
            </div>
            <p className={lookup.privacy}>
              You keep half of what each student pays and remit the other half to AFOGRADE.
              A student becomes Verified, and your half counts as earnings, once AFOGRADE
              confirms your remittance. Send each transfer screenshot on WhatsApp to{" "}
              {CAMPAIGN_CONFIG.proofWhatsAppDisplay} with the student&apos;s Registration ID.
            </p>
          </div>
          <div className={lookup.card}>
            <h2 className={lookup.cardTitle}>Your message for students</h2>
            <p className={styles.shareBox}>{share}</p>
            <div className={styles.ctaRow}>
              <a className={styles.ctaLink} href={whatsappShareUrl(share)} target="_blank" rel="noopener noreferrer">
                Share on WhatsApp
              </a>
              <CopyField label="Partner ID" value={partner.partnerId} copyAnnouncementLabel="Partner ID" />
            </div>
          </div>
        </>
      ) : null}

      {tab === "register" ? (
        <RegisterStudentForm
          token={token}
          plans={data.plans}
          bankDetails={data.bankDetails}
          registrationOpen={data.registrationOpen}
          onRegistered={() => void refresh(token)}
          onSessionEnded={endSession}
        />
      ) : null}

      {tab === "students" ? <StudentsTable students={data.students} /> : null}

      <p className={lookup.privacy}>
        Need help, or forgot your PIN? Message AFOGRADE on WhatsApp{" "}
        <a href={`https://wa.me/${CAMPAIGN_CONFIG.proofWhatsAppNumber}`}>{CAMPAIGN_CONFIG.proofWhatsAppDisplay}</a>.
        Read the <Link href={PARTNER_PAGES.terms}>Partner Terms</Link>.
      </p>
    </>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.summaryCard}>
      <span className={styles.summaryValue}>{value}</span>
      <span className={styles.summaryLabel}>{label}</span>
    </div>
  );
}

function LoginCard({
  notice,
  onLoggedIn,
}: {
  notice: string;
  onLoggedIn: (token: string, data: PartnerDashboardData) => void;
}) {
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = phone.trim();
    const isPartnerId = /^AFG-P\d{3,}$/i.test(raw);
    const n = normalizeWhatsAppNumber(raw, false);
    if ((!isPartnerId && !n.valid) || !/^\d{4,6}$/.test(pin)) {
      setError("Enter your Partner ID (e.g. AFG-P001) or WhatsApp number, and your 4–6 digit PIN.");
      return;
    }
    setBusy(true);
    setError("");
    setInfo("");
    const res = await partnerLogin(isPartnerId ? raw.toUpperCase() : n.canonical, pin);
    setBusy(false);
    if (res.ok) {
      onLoggedIn(res.data.token, res.data.dashboard);
      return;
    }
    if (res.code === "PENDING") setInfo(res.message);
    else setError(res.message);
  }

  return (
    <form className={lookup.card} onSubmit={onSubmit} noValidate>
      <h2 className={lookup.cardTitle}>Partner login</h2>
      {notice ? <p className={`${lookup.result} ${lookup.wait}`}>{notice}</p> : null}
      <div className={styles.formGrid}>
        <div className={styles.field}>
          <label htmlFor="login-phone" className={styles.fieldLabel}>
            Partner ID or WhatsApp number
          </label>
          <input
            id="login-phone"
            className={styles.control}
            type="text"
            autoComplete="username"
            autoCapitalize="characters"
            placeholder="e.g. AFG-P001 or 08012345678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="login-pin" className={styles.fieldLabel}>
            PIN
          </label>
          <input
            id="login-pin"
            className={styles.control}
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
        </div>
      </div>
      <div aria-live="polite">
        {error ? <p className={`${lookup.result} ${lookup.bad}`}>{error}</p> : null}
        {info ? <p className={`${lookup.result} ${lookup.wait}`}>⏳ {info}</p> : null}
      </div>
      <div className={styles.ctaRow}>
        <button className={styles.submit} type="submit" disabled={busy}>
          {busy ? "Logging in…" : "Log in"}
        </button>
        <a
          className={styles.linkButton}
          href={`https://wa.me/${CAMPAIGN_CONFIG.proofWhatsAppNumber}?text=${encodeURIComponent(
            "Hello AFOGRADE, I am a partner and I forgot my dashboard PIN. Please help me reset it."
          )}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Forgot PIN?
        </a>
      </div>
      <p className={lookup.privacy}>
        Not a partner yet? <Link href={`${PARTNER_PAGES.landing}#apply`}>Apply here</Link>.
      </p>
    </form>
  );
}

function StudentsTable({ students }: { students: PartnerStudentRow[] }) {
  const [filter, setFilter] = useState<"all" | PartnerStudentRow["status"]>("all");
  const [q, setQ] = useState("");
  const shown = useMemo(
    () =>
      students.filter(
        (s) =>
          (filter === "all" || s.status === filter) &&
          s.fullName.toLowerCase().includes(q.trim().toLowerCase())
      ),
    [students, filter, q]
  );
  const statusClass = {
    verified: styles.statusVerified,
    pending: styles.statusPending,
    rejected: styles.statusRejected,
  };
  const statusLabel = { verified: "Verified", pending: "Pending", rejected: "Rejected" };

  return (
    <div className={lookup.card}>
      <h2 className={lookup.cardTitle}>My Students</h2>
      <div className={styles.tools}>
        <input
          className={styles.control}
          type="search"
          placeholder="Search by name"
          aria-label="Search students by name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className={styles.control}
          aria-label="Filter by status"
          value={filter}
          onChange={(e) => setFilter(e.target.value as typeof filter)}
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      {shown.length === 0 ? (
        <p className={lookup.privacy}>
          {students.length === 0 ? "No students yet. Use Register a Student to add your first one." : "No students match."}
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">WhatsApp</th>
                <th scope="col">Department</th>
                <th scope="col">Months</th>
                <th scope="col">Registered</th>
                <th scope="col">Paid</th>
                <th scope="col">AFOGRADE&apos;s share</th>
                <th scope="col">Status</th>
                <th scope="col">Your earnings</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.registrationId}>
                  <td>{s.fullName}</td>
                  <td>{s.maskedWhatsapp}</td>
                  <td>{s.department || "–"}</td>
                  <td>{s.months}</td>
                  <td>{s.dateRegistered}</td>
                  <td>{s.amountNgn ? formatNaira(s.amountNgn) : "–"}</td>
                  <td>{s.afogradeShareNgn ? formatNaira(s.afogradeShareNgn) : "–"}</td>
                  <td>
                    <span className={`${styles.status} ${statusClass[s.status]}`}>{statusLabel[s.status]}</span>
                    {s.reason ? <span className={styles.reason}>{s.reason}</span> : null}
                  </td>
                  <td>{s.earningsNgn ? formatNaira(s.earningsNgn) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
