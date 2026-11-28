import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import vm from "node:vm";
import { describe, it } from "node:test";

type Row = unknown[];

/** Runs apps-script/Code.gs against an in-memory workbook. */
function loadBackend() {
  const sheets: Record<string, Row[]> = {
    Registrations: [new Array(34).fill("H")],
    Partners: [],
  };
  const cache = new Map<string, string>();

  const range = (name: string, r: number, c: number, nr = 1, nc = 1) => ({
    getValues: () =>
      Array.from({ length: nr }, (_, i) =>
        Array.from({ length: nc }, (_, j) => sheets[name]![r - 1 + i]?.[c - 1 + j] ?? "")
      ),
    getValue: () => sheets[name]![r - 1]?.[c - 1] ?? "",
    setValue: (v: unknown) => {
      const row = (sheets[name]![r - 1] ??= []);
      row[c - 1] = v;
    },
    setValues: (vals: Row[]) => {
      vals.forEach((vr, i) => {
        const target = (sheets[name]![r - 1 + i] ??= []);
        vr.forEach((v, j) => (target[c - 1 + j] = v));
      });
      return { setFontWeight: () => undefined };
    },
    setDataValidation: () => undefined,
    clearContent: () => undefined,
  });
  const makeSheet = (name: string) => {
    sheets[name] ??= [];
    const sheet = {
      getName: () => name,
      getLastRow: () => sheets[name]!.length,
      getMaxColumns: () => 40,
      insertColumnsAfter: () => undefined,
      setFrozenRows: () => undefined,
      appendRow: (row: Row) => {
        sheets[name]!.push(row.map((v) => (typeof v === "string" && v.startsWith("'") ? v.slice(1) : v)));
      },
      getRange: (a: number | string, c = 1, nr = 1, nc = 1) =>
        typeof a === "string" ? range(name, 2, 4) : range(name, a, c, nr, nc),
    };
    return sheet;
  };
  const ss = {
    getSheetByName: (n: string) => (sheets[n] ? makeSheet(n) : null),
    insertSheet: makeSheet,
  };
  const validationChain: Record<string, () => unknown> = {};
  ["requireValueInList", "setAllowInvalid"].forEach((k) => (validationChain[k] = () => validationChain));
  validationChain.build = () => ({});

  const context = vm.createContext({
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss,
      flush: () => undefined,
      newDataValidation: () => validationChain,
    },
    PropertiesService: {
      getScriptProperties: () => {
        const props: Record<string, string> = { RECOVERY_PEPPER: "pepper" };
        return {
          getProperty: (k: string) => props[k] ?? null,
          setProperty: (k: string, v: string) => (props[k] = v),
        };
      },
    },
    Utilities: {
      computeDigest: (_a: unknown, text: string) =>
        Array.from(crypto.createHash("sha256").update(text).digest()).map((b) => (b > 127 ? b - 256 : b)),
      DigestAlgorithm: {},
      Charset: {},
      getUuid: () => crypto.randomUUID(),
      formatDate: (d: Date) => d.toISOString().slice(0, 19).replace("T", " "),
      base64Decode: (s: string) => Array.from(Buffer.from(s, "base64")).map((b) => (b > 127 ? b - 256 : b)),
      base64Encode: (bytes: number[]) => Buffer.from(bytes.map((b) => (b + 256) % 256)).toString("base64"),
      newBlob: (bytes: number[], mime: string, name: string) => ({ bytes, mime, name }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => undefined }) },
    CacheService: {
      getScriptCache: () => ({
        get: (k: string) => cache.get(k) ?? null,
        put: (k: string, v: string) => void cache.set(k, v),
      }),
    },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (text: string) => ({ setMimeType: () => ({ json: JSON.parse(text) }) }),
    },
  });
  vm.runInContext(fs.readFileSync("apps-script/Code.gs", "utf8"), context);
  const g = context as unknown as Record<string, unknown>;
  g.verifyTurnstileToken_ = () => true;
  g.readValidatedSettings_ = () => ({
    valid: true,
    registrationState: "OPEN",
    plans: [2, 3, 4].map((m) => ({
      id: `plan-${m}m`,
      name: `${m}-Month Plan`,
      months: m,
      monthlyPriceNgn: 1500,
      totalAmountNgn: 1500 * m,
      startCycleLabel: "Cycle 1",
      accessEndLabel: "31 March 2027",
      available: m < 4,
    })),
  });
  const post = (body: Record<string, unknown>) =>
    (g.doPost as (e: unknown) => { json: any })({ postData: { contents: JSON.stringify(body) } }).json;
  const edit = (row: number, col: number) =>
    (g.onEdit as (e: unknown) => void)({
      range: {
        getSheet: () => makeSheet("Partners"),
        getColumn: () => col,
        getNumColumns: () => 1,
        getRow: () => row,
        getNumRows: () => 1,
      },
    });
  return { post, edit, sheets };
}

const application = {
  fullName: "Bola Partner",
  phone: "08031234678",
  whatsapp: "08031234678",
  email: "bola@example.com",
  businessName: "",
  address: "12 School Road, Ikeja",
  lga: "Ikeja",
  state: "Lagos",
  occupation: "Teacher",
  birthDay: 14,
  birthMonth: 2,
  pin: "4821",
  agreeTerms: true,
};

function approvedPartner() {
  const b = loadBackend();
  assert.equal(b.post({ action: "partnerApply", application, turnstileToken: "t" }).ok, true);
  b.sheets.Partners![1]![3] = "Approved";
  b.edit(2, 4);
  const login = b.post({ action: "partnerLogin", whatsapp: "0803 123 4678", pin: "4821" });
  assert.equal(login.ok, true, JSON.stringify(login));
  return { ...b, token: login.data.token as string };
}

const student = {
  fullName: "Chidi Student",
  whatsapp: "08051112222",
  department: "Science",
  subjects: ["Physics", "Chemistry", "Biology"],
  state: "Oyo",
  months: 3,
  transactionRef: "TRX-889912",
  declaration: true,
};

describe("Partner sign-up and approval (Apps Script)", () => {
  it("saves an application as Pending with the brief's fields and a hashed PIN", () => {
    const b = loadBackend();
    const res = b.post({ action: "partnerApply", application, turnstileToken: "t" });
    assert.equal(res.ok, true);
    const row = b.sheets.Partners![1]!;
    assert.equal(row[0], "");
    assert.equal(row[2], "+2348031234678");
    assert.equal(row[3], "Pending");
    assert.equal(row[9], "bola@example.com");
    assert.equal(row[12], "Ikeja");
    assert.equal(row[14], "14 February");
    assert.match(String(row[17]), /^v1\$[a-f0-9]{16}\$[a-f0-9]{64}$/);
    assert.ok(!JSON.stringify(row).includes("4821"));
  });

  it("refuses a second application from the same number", () => {
    const b = loadBackend();
    b.post({ action: "partnerApply", application, turnstileToken: "t" });
    const again = b.post({ action: "partnerApply", application, turnstileToken: "t" });
    assert.equal(again.ok, false);
    assert.equal(again.code, "DUPLICATE");
  });

  it("requires email, address, LGA, a real birthday and the terms tick", () => {
    const b = loadBackend();
    const res = b.post({
      action: "partnerApply",
      application: { ...application, email: "", address: "", lga: "", birthDay: 30, birthMonth: 2, agreeTerms: false },
      turnstileToken: "t",
    });
    assert.equal(res.ok, false);
    for (const k of ["email", "address", "lga", "birthDay", "agreeTerms"]) assert.ok(res.fieldErrors[k], k);
    assert.equal(b.sheets.Partners!.length <= 1, true);
  });

  it("gives sequential Partner IDs when staff set Status to Approved", () => {
    const b = loadBackend();
    b.post({ action: "partnerApply", application, turnstileToken: "t" });
    b.post({ action: "partnerApply", application: { ...application, whatsapp: "08039998888" }, turnstileToken: "t" });
    b.sheets.Partners![2]![3] = "Approved";
    b.edit(3, 4);
    assert.equal(b.sheets.Partners![2]![0], "AFG-P001");
    assert.match(String(b.sheets.Partners![2]![16]), /^https:\/\/wa\.me\/2348039998888\?text=.*AFG-P001/);
    assert.equal(b.sheets.Partners![1]![0], "");
    b.sheets.Partners![1]![3] = "Approved";
    b.edit(2, 4);
    assert.equal(b.sheets.Partners![1]![0], "AFG-P002");
  });
});

describe("Partner login and dashboard (Apps Script)", () => {
  it("keeps pending partners out and rejects a wrong PIN", () => {
    const b = loadBackend();
    b.post({ action: "partnerApply", application, turnstileToken: "t" });
    assert.equal(b.post({ action: "partnerLogin", whatsapp: "08031234678", pin: "4821" }).code, "PENDING");
    b.sheets.Partners![1]![3] = "Approved";
    b.edit(2, 4);
    assert.equal(b.post({ action: "partnerLogin", whatsapp: "08031234678", pin: "1111" }).code, "BAD_LOGIN");
    assert.equal(b.post({ action: "partnerLogin", login: "afg-p001", pin: "4821" }).ok, true);
  });

  it("ends the session when a partner is suspended", () => {
    const b = approvedPartner();
    b.sheets.Partners![1]![3] = "Suspended";
    assert.equal(b.post({ action: "partnerDashboard", token: b.token }).code, "SUSPENDED");
  });

  it("registers a student as Pending and blocks the same number again", () => {
    const b = approvedPartner();
    const res = b.post({ action: "partnerRegisterStudent", token: b.token, student });
    assert.equal(res.ok, true, JSON.stringify(res));
    assert.equal(res.data.amountNgn, 4500);
    assert.equal(res.data.afogradeShareNgn, 2250);
    assert.equal(res.data.partnerEarningsNgn, 2250);
    const row = b.sheets.Registrations![1]!;
    assert.equal(row[3], "+2348051112222");
    assert.equal(row[13], 4500);
    assert.equal(row[14], "Pending");
    assert.equal(row[28], "AFG-P001");
    assert.equal(row[30], "Science");
    assert.equal(row[31], "TRX-889912");
    assert.equal(row[32], 2250);
    assert.equal(row[33], "Partner dashboard");
    const dup = b.post({ action: "partnerRegisterStudent", token: b.token, student });
    assert.equal(dup.code, "DUPLICATE");
  });

  it("refuses unavailable plans and a missing declaration", () => {
    const b = approvedPartner();
    const res = b.post({
      action: "partnerRegisterStudent",
      token: b.token,
      student: { ...student, months: 4, declaration: false },
    });
    assert.equal(res.ok, false);
    assert.ok(res.fieldErrors.months);
    assert.ok(res.fieldErrors.declaration);
  });

  it("shows only this partner's students, masked, with half of each verified payment as earnings", () => {
    const b = approvedPartner();
    b.post({ action: "partnerRegisterStudent", token: b.token, student });
    b.post({ action: "partnerRegisterStudent", token: b.token, student: { ...student, whatsapp: "08051113333", months: 2 } });
    const other = new Array(34).fill("");
    other[0] = "AFO-2027-09999";
    other[3] = "+2348051114444";
    other[28] = "AFG-P077";
    b.sheets.Registrations!.push(other);
    b.sheets.Registrations![1]![14] = "Paid";

    const dash = b.post({ action: "partnerDashboard", token: b.token });
    assert.equal(dash.ok, true);
    assert.equal(dash.data.totals.registered, 2);
    assert.equal(dash.data.totals.verified, 1);
    assert.equal(dash.data.totals.pending, 1);
    assert.equal(dash.data.totals.earnedNgn, 2250);
    assert.equal(dash.data.totals.remittedNgn, 2250);
    assert.equal(dash.data.totals.awaitingNgn, 1500);
    assert.equal(dash.data.totals.collectedNgn, 7500);
    assert.equal(dash.data.students[1].maskedWhatsapp, "0805****222");
    assert.equal(dash.data.plans[0].afogradeShareNgn, 1500);
    assert.ok(!JSON.stringify(dash).includes("2348051114444"));
  });

  it("rejects a forged session token", () => {
    const b = loadBackend();
    const res = b.post({ action: "partnerDashboard", token: `pt_${"a".repeat(64)}` });
    assert.equal(res.code, "SESSION_EXPIRED");
  });
});
