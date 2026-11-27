import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { describe, it } from "node:test";
import {
  normalizePartnerId,
  validateRegistrationForm,
} from "../src/lib/validation.ts";
import { buildInviteMessage } from "../src/config/campaign.ts";
import type { RegistrationFormValues } from "../src/types/registration.ts";

/** Loads apps-script/Code.gs with a fake spreadsheet holding `rows`. */
function loadBackend(registrationRows: unknown[][], partnerRows: unknown[][] = []) {
  const sheets: Record<string, unknown[][]> = {
    Registrations: [new Array(30).fill("H"), ...registrationRows],
    Partners: [["Partner ID", "Full Name", "WhatsApp Number", "Status"], ...partnerRows],
    Referrals: [["Referrer WhatsApp"]],
  };
  const makeSheet = (name: string) => ({
    getName: () => name,
    getLastRow: () => sheets[name]!.length,
    getLastColumn: () => 30,
    getMaxColumns: () => 30,
    insertColumnsAfter: () => undefined,
    setFrozenRows: () => undefined,
    getRange: (r: number, c: number, nr = 1, nc = 1) => ({
      getValues: () =>
        Array.from({ length: nr }, (_, i) =>
          Array.from({ length: nc }, (_, j) => sheets[name]![r - 1 + i]?.[c - 1 + j] ?? "")
        ),
      getValue: () => sheets[name]![r - 1]?.[c - 1] ?? "",
      setValues: (vals: unknown[][]) => {
        vals.forEach((row, i) => {
          const target = (sheets[name]![r - 1 + i] ??= []);
          row.forEach((v, j) => (target[c - 1 + j] = v));
        });
        return { setFontWeight: () => undefined };
      },
      clearContent: () => {
        for (let i = 0; i < nr; i++) sheets[name]![r - 1 + i] = [];
      },
    }),
  });
  const ss = { getSheetByName: (n: string) => (sheets[n] ? makeSheet(n) : null), insertSheet: makeSheet };
  const context = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => "pepper" }) },
    Utilities: {
      computeDigest: () => [1, 2, 3],
      DigestAlgorithm: {},
      Charset: {},
    },
    CacheService: { getScriptCache: () => ({ get: () => null, put: () => undefined }) },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (text: string) => ({ setMimeType: () => ({ text }) }),
    },
  });
  vm.runInContext(fs.readFileSync("apps-script/Code.gs", "utf8"), context);
  return { ctx: context as unknown as Record<string, (...a: unknown[]) => any>, ss, sheets };
}

/** A Registrations row (30 columns) for a friend referral. */
function regRow(id: string, phone: string, pay: string, months: number, referrer = "", partner = "") {
  const row = new Array(30).fill("");
  row[0] = id;
  row[2] = `Student ${id}`;
  row[3] = phone;
  row[10] = months;
  row[14] = pay;
  row[25] = referrer ? "Invited by a friend" : partner ? "Registered by an AFOGRADE Partner" : "Social media";
  row[26] = referrer ? "Ada Referrer" : "";
  row[27] = referrer;
  row[28] = partner;
  return row;
}

describe("Referral counting (Apps Script)", () => {
  const REF = "+2348011111111";
  it("counts verified (Paid, 2+ months) and pending friends once each", () => {
    const { ctx, ss } = loadBackend([
      regRow("AFO-2027-00001", "+2348020000001", "Paid", 2, REF),
      regRow("AFO-2027-00002", "+2348020000002", "Paid", 4, REF),
      regRow("AFO-2027-00003", "+2348020000003", "Pending", 2, REF),
      // same friend registering twice: counts once, as verified
      regRow("AFO-2027-00004", "+2348020000003", "Paid", 2, REF),
      // rejected payment: ignored
      regRow("AFO-2027-00005", "+2348020000005", "Rejected", 2, REF),
      // friend already credited to REF cannot be re-credited to someone else
      regRow("AFO-2027-00006", "+2348020000001", "Paid", 2, "+2348099999999"),
      // self-referral ignored
      regRow("AFO-2027-00007", REF, "Paid", 2, REF),
      // partner registration never counts
      regRow("AFO-2027-00008", "+2348020000008", "Paid", 2, REF, "AFG-P001"),
    ]);
    const stats = ctx.computeReferralStats_!(ss);
    assert.deepEqual({ ...stats[REF] }, { name: "Ada Referrer", verified: 3, pending: 0 });
    assert.equal(stats["+2348099999999"], undefined);
  });

  it("reports tiers and friends needed for the next tier", () => {
    const rows = Array.from({ length: 6 }, (_, i) =>
      regRow(`AFO-2027-0001${i}`, `+234803000000${i}`, i < 5 ? "Paid" : "Pending", 2, REF)
    );
    const { ctx } = loadBackend(rows);
    const out = JSON.parse(ctx.handleReferralLookup_!({ whatsapp: "08011111111" }).text);
    assert.equal(out.ok, true);
    assert.deepEqual(out.data, {
      verified: 5,
      pending: 1,
      currentTier: "1 month FREE",
      freeMonths: 1,
      nextTier: "2 months FREE",
      friendsToNextTier: 5,
    });
  });

  it("validates friend and partner answers", () => {
    const { ctx, ss } = loadBackend(
      [regRow("AFO-2027-00001", REF, "Paid", 2)],
      [["AFG-P001", "Bola Partner", "+2348050000000", "Approved"], ["AFG-P002", "X", "", "Suspended"]]
    );
    const own = "+2348077777777";
    const cfg = {};
    const friend = ctx.validateReferral_!({ referralSource: "friend", referrerName: "Ada Obi", referrerWhatsapp: "0801 111 1111" }, own, ss, cfg);
    assert.equal(friend.ok, true);
    assert.equal(friend.referrerWhatsapp, REF);

    const viaCode = ctx.validateReferral_!({ referralSource: "friend", referralCode: "AFO-2027-00001" }, own, ss, cfg);
    assert.equal(viaCode.ok, true);
    assert.equal(viaCode.referrerWhatsapp, REF);

    const badCode = ctx.validateReferral_!({ referralSource: "friend", referralCode: "AFO-2027-09999" }, own, ss, cfg);
    assert.equal(badCode.ok, false);

    const self = ctx.validateReferral_!({ referralSource: "friend", referrerName: "Me", referrerWhatsapp: "08077777777" }, own, ss, cfg);
    assert.equal(self.ok, false);

    assert.equal(ctx.validateReferral_!({ referralSource: "partner", partnerId: "AFG-P001" }, own, ss, cfg).ok, true);
    assert.equal(ctx.validateReferral_!({ referralSource: "partner", partnerId: "AFG-P002" }, own, ss, cfg).ok, false);
    assert.equal(ctx.validateReferral_!({ referralSource: "partner", partnerId: "AFG-P404" }, own, ss, cfg).ok, false);
    // older cached pages send nothing: allowed, recorded blank
    assert.equal(ctx.validateReferral_!({}, own, ss, cfg).ok, true);
  });

  it("rewrites the Referrals tab but keeps staff fulfilment columns", () => {
    const { ctx, sheets } = loadBackend([
      regRow("AFO-2027-00001", "+2348020000001", "Paid", 2, REF),
    ]);
    sheets.Referrals!.push(["'" + REF, "", 0, 0, "", 0, "Yes", "2026-12-20", "credited"]);
    sheets.Referrals!.push([REF, "", 0, 0, "", 0, "Yes", "2026-12-20", "credited"]);
    ctx.refreshReferralsSheet_!();
    const row = sheets.Referrals![1]!;
    assert.equal(row[0], "'" + REF);
    assert.equal(row[2], 1);
    assert.equal(row[6], "Yes");
  });
});

describe("Referral form validation", () => {
  const base: RegistrationFormValues = {
    fullName: "Chika Obi",
    whatsappNumber: "08012345678",
    telegramUsername: "",
    email: "",
    stateOfResidence: "Lagos",
    schoolName: "",
    electiveSubjects: ["Mathematics", "Chemistry", "Physics"],
    planId: "plan-2m",
    referralSource: "",
    referrerName: "",
    referrerWhatsapp: "",
    partnerId: "",
    referralCode: "",
    privacyAcknowledged: true,
    honeypot: "",
    turnstileToken: "",
  };
  const opts = {
    availablePlans: [
      { id: "plan-2m", name: "2", months: 2 as const, monthlyPriceNgn: 1500, totalAmountNgn: 3000, startCycleLabel: "", coveredCyclesLabel: "", accessEndLabel: "", available: true },
    ],
  };

  it("requires an answer and the friend's details", () => {
    assert.ok(validateRegistrationForm(base, opts).errors.referralSource);
    const friend = validateRegistrationForm({ ...base, referralSource: "friend" }, opts).errors;
    assert.ok(friend.referrerName && friend.referrerWhatsapp);
    const ok = validateRegistrationForm(
      { ...base, referralSource: "friend", referrerName: "Ada Obi", referrerWhatsapp: "08011111111" },
      opts
    );
    assert.equal(ok.isValid, true);
    const self = validateRegistrationForm(
      { ...base, referralSource: "friend", referrerName: "Ada Obi", referrerWhatsapp: "+2348012345678" },
      opts
    );
    assert.ok(self.errors.referrerWhatsapp);
  });

  it("accepts an invite code instead of friend details", () => {
    const r = validateRegistrationForm(
      { ...base, referralSource: "friend", referralCode: "AFO-2027-00034" },
      opts
    );
    assert.equal(r.isValid, true);
  });

  it("normalises Partner IDs", () => {
    assert.equal(normalizePartnerId("afg-p1"), "AFG-P001");
    assert.equal(normalizePartnerId("AFG P012"), "AFG-P012");
    assert.ok(validateRegistrationForm({ ...base, referralSource: "partner", partnerId: "P12" }, opts).errors.partnerId);
    assert.equal(validateRegistrationForm({ ...base, referralSource: "partner", partnerId: "afg-p12" }, opts).isValid, true);
  });

  it("builds the WhatsApp invite text", () => {
    assert.match(buildInviteMessage("Ada", "08011111111"), /put my name: Ada and my WhatsApp number: 08011111111/);
    assert.match(buildInviteMessage("Ada", "", "https://x/?ref=AFO-2027-00001"), /invite link: https:\/\/x\/\?ref=AFO-2027-00001/);
  });
});
