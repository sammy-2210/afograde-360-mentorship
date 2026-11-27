/**
 * AFOGRADE 360+ Mentorship Series — Production Google Apps Script Web App
 * Implements PRD v1.1 Sections 8, 9, 10, 11, 12 & 18.
 *
 * Required Script Property (Project Settings -> Script Properties):
 *   TURNSTILE_SECRET_KEY = <Cloudflare Turnstile Secret Key>
 *   RECOVERY_PEPPER      = <Random 32+ char server secret for hashing keys>
 */

var TZ = "Africa/Lagos";
var MAX_BODY_BYTES = 16384;
var DUPLICATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes (PRD Section 11.3)
// Used when the Settings sheet has no REGISTRATION_DEADLINE_ISO row.
var DEFAULT_REGISTRATION_DEADLINE_ISO = "2026-11-26T23:59:00+01:00";
// Price rise: from this moment new registrations are charged
// DEFAULT_PRICE_AFTER_RISE_NGN per month. Staff can override both on the
// Settings sheet with PRICE_RISE_AT_ISO and PRICE_AFTER_RISE_NGN (set
// PRICE_RISE_AT_ISO to OFF to keep MONTHLY_PRICE_NGN). Keep in step with
// PRICE_RISE in src/config/pricing.ts.
var DEFAULT_PRICE_RISE_AT_ISO = "2026-11-30T00:00:00+01:00";
var DEFAULT_PRICE_AFTER_RISE_NGN = 2500;

// Christmas Impact Campaign: referral + partner columns appended after Notes (25).
var CAMPAIGN_HEADERS = ["Heard About Us", "Referrer Name", "Referrer WhatsApp", "Partner ID", "Referral Code"];
var REFERRAL_SOURCES = { friend: "Invited by a friend", partner: "Registered by an AFOGRADE Partner", social: "Social media", other: "Other" };
// Friends who registered and paid -> reward. Edit here if the tiers change.
var REFERRAL_TIERS = [
  { friends: 5, freeMonths: 1, label: "1 month FREE" },
  { friends: 10, freeMonths: 2, label: "2 months FREE" },
  { friends: 15, freeMonths: 3, label: "3 months FREE" },
  { friends: 20, freeMonths: 4, label: "FULL PROGRAMME UNLOCKED" }
];
var REFERRALS_HEADERS = ["Referrer WhatsApp", "Referrer Name", "Verified Friends", "Pending Friends", "Current Tier", "Free Months Earned", "Reward Fulfilled", "Fulfilled Date", "Fulfilment Note"];
var PARTNERS_HEADERS = ["Partner ID", "Full Name", "WhatsApp Number", "Status", "State", "Date Approved", "Notes"];

var ALLOWED_STATES_NG = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT - Abuja", "Gombe",
  "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos",
  "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto",
  "Taraba", "Yobe", "Zamfara"
];

function doGet(e) {
  var corr = Utilities.getUuid().slice(0, 8);
  try {
    var action = e && e.parameter ? String(e.parameter.action || "") : "";
    if (action !== "config") {
      return jsonResponse_({ ok: false, code: "VALIDATION", message: "Unsupported GET action." });
    }

    var cfg = readValidatedSettings_();
    if (!cfg.valid) {
      logSafeError_("doGet:config", "CONFIG_INVALID", corr);
      return jsonResponse_({
        ok: false,
        code: "CONFIG_INVALID",
        message: "Registration configuration is temporarily unavailable."
      });
    }

    return jsonResponse_({
      ok: true,
      data: {
        configVersion: cfg.configVersion,
        serverTimeIso: Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ssXXX"),
        registrationState: cfg.registrationState,
        stateMessage: cfg.stateMessage,
        openingDateLabel: cfg.openingDateLabel,
        closingDateLabel: cfg.closingDateLabel,
        programmePeriodLabel: cfg.programmePeriodLabel,
        allowInternationalCandidates: cfg.allowInternational,
        plans: cfg.plans,
        trackRecord: readTrackRecordSheets_(),
        socialLinks: cfg.socialLinks,
        utmeExamDateIso: cfg.utmeExamDateIso,
        utmeExamDateConfirmed: cfg.utmeExamDateConfirmed
      }
    });
  } catch (err) {
    logSafeError_("doGet:exception", "SERVER_ERROR", corr);
    return jsonResponse_({
      ok: false,
      code: "SERVER_ERROR",
      message: "Unexpected server error while loading configuration."
    });
  }
}

function doPost(e) {
  var corr = Utilities.getUuid().slice(0, 8);
  try {
    if (!e || !e.postData || typeof e.postData.contents !== "string") {
      return jsonResponse_({ ok: false, code: "VALIDATION", message: "Missing request body." });
    }
    if (e.postData.contents.length > MAX_BODY_BYTES) {
      return jsonResponse_({ ok: false, code: "VALIDATION", message: "Request payload exceeds size limit." });
    }

    var body = JSON.parse(e.postData.contents);
    var action = String(body.action || "");

    if (action === "status") {
      return handleStatusRecovery_(body, corr);
    }
    if (action === "register") {
      return handleRegister_(body, corr);
    }
    if (action === "verify") {
      return handleVerifyLookup_(body);
    }
    if (action === "referrals") {
      return handleReferralLookup_(body);
    }
    if (action === "partner") {
      return handlePartnerLookup_(body);
    }

    return jsonResponse_({ ok: false, code: "VALIDATION", message: "Unsupported action." });
  } catch (err) {
    logSafeError_("doPost:exception", "SERVER_ERROR", corr);
    return jsonResponse_({
      ok: false,
      code: "SERVER_ERROR",
      message: "Unexpected server error. Your submission key can be used to check status safely."
    });
  }
}

function handleRegister_(body, corr) {
  var submissionKey = String(body.submissionKey || "").trim();
  var payloadHash = String(body.payloadHash || "").trim();

  if (!/^sub_[a-zA-Z0-9-]{16,64}$/.test(submissionKey) || !/^[a-f0-9]{64}$/i.test(payloadHash)) {
    return jsonResponse_({
      ok: false,
      code: "VALIDATION",
      message: "Invalid submission key or payload signature."
    });
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var keyHash = sha256Hex_(submissionKey);

  // Step 2 (PRD 9.4): Pre-lock idempotency check — return original result even if closed!
  var existingReplay = findIdempotentRecord_(ss, keyHash, payloadHash);
  if (existingReplay.mismatch) {
    return jsonResponse_({
      ok: false,
      code: "VALIDATION",
      message: "Submission key cannot be reused with modified registration details."
    });
  }
  if (existingReplay.found) {
    return jsonResponse_({
      ok: true,
      idempotentReplay: true,
      data: existingReplay.record
    });
  }

  // Step 3: Validate server configuration & state
  var cfg = readValidatedSettings_();
  if (!cfg.valid) {
    logSafeError_("register:config", "CONFIG_INVALID", corr);
    return jsonResponse_({
      ok: false,
      code: "CONFIG_INVALID",
      message: "Online registration is temporarily paused due to a configuration check."
    });
  }

  if (cfg.registrationState !== "OPEN") {
    return jsonResponse_({
      ok: false,
      code: cfg.registrationState,
      message: cfg.stateMessage || "Online registration is not currently open."
    });
  }

  // Step 4: Honeypot & Turnstile Siteverify
  if (String(body.honeypot || "").trim() !== "") {
    return jsonResponse_({ ok: false, code: "VALIDATION", message: "Request rejected." });
  }

  if (!checkBestEffortThrottle_(keyHash)) {
    return jsonResponse_({
      ok: false,
      code: "RATE_LIMITED",
      message: "Too many rapid attempts. Please wait 30 seconds and try again."
    });
  }

  var turnstileOk = verifyTurnstileToken_(String(body.turnstileToken || ""));
  if (!turnstileOk) {
    return jsonResponse_({
      ok: false,
      code: "TURNSTILE_FAILED",
      message: "Security challenge expired or failed. Please complete the challenge again."
    });
  }

  // Step 5 & 6: Server-side field & plan validation
  var validated = validateStudentFields_(body.student, cfg);
  if (!validated.ok) {
    return jsonResponse_({
      ok: false,
      code: validated.code || "VALIDATION",
      message: validated.message,
      fieldErrors: validated.fieldErrors
    });
  }

  var referral = validateReferral_(body.student, validated.student.whatsappCanonical, ss, cfg);
  if (!referral.ok) {
    return jsonResponse_({
      ok: false,
      code: "VALIDATION",
      message: referral.message,
      fieldErrors: referral.fieldErrors
    });
  }

  // Step 7: Acquire ScriptLock and re-verify idempotency + duplicate window inside lock
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(12000)) {
    logSafeError_("register:lock", "BUSY", corr);
    return jsonResponse_({
      ok: false,
      code: "BUSY",
      message: "High registration volume right now. Please tap retry—your submission key is preserved."
    });
  }

  try {
    var insideLockReplay = findIdempotentRecord_(ss, keyHash, payloadHash);
    if (insideLockReplay.mismatch) {
      return jsonResponse_({
        ok: false,
        code: "VALIDATION",
        message: "Submission key cannot be reused with modified details."
      });
    }
    if (insideLockReplay.found) {
      return jsonResponse_({
        ok: true,
        idempotentReplay: true,
        data: insideLockReplay.record
      });
    }

    var phonePlanFingerprint = sha256Hex_(
      validated.student.whatsappCanonical + "|" + validated.plan.id
    );

    if (!body.confirmDuplicateRecent && hasRecentDuplicate_(ss, phonePlanFingerprint)) {
      return jsonResponse_({
        ok: false,
        code: "DUPLICATE_RECENT",
        message: "A registration for this WhatsApp number and plan was recorded within the last 10 minutes. Confirm only if you intend to create a separate registration."
      });
    }

    // Step 8: Allocate unique, never-reused Registration ID and write row
    var regSheet = ss.getSheetByName("Registrations");
    var metaSheet = ss.getSheetByName("_SystemMeta");
    if (!regSheet || !metaSheet) {
      logSafeError_("register:sheets", "CONFIG_INVALID", corr);
      return jsonResponse_({
        ok: false,
        code: "CONFIG_INVALID",
        message: "Registration workbook tabs are not initialised."
      });
    }

    var registrationId = allocateUniqueRegistrationId_(regSheet);
    var now = new Date();
    var lagosTimestamp = Utilities.formatDate(now, TZ, "yyyy-MM-dd HH:mm:ss");
    var recoveryToken = "rec_" + Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
    var recoveryTokenHash = sha256Hex_(recoveryToken);
    var utm = sanitizeUtmObject_(body.utm);

    var rowValues = [
      sanitizeSheetCell_(registrationId),
      sanitizeSheetCell_(lagosTimestamp),
      sanitizeSheetCell_(validated.student.fullName),
      sanitizeSheetCell_(validated.student.whatsappCanonical),
      sanitizeSheetCell_(validated.student.telegramUsername),
      sanitizeSheetCell_(validated.student.email),
      sanitizeSheetCell_(validated.student.stateOfResidence),
      sanitizeSheetCell_(validated.student.schoolName),
      sanitizeSheetCell_(validated.student.subjectsLabel),
      sanitizeSheetCell_(validated.plan.name),
      validated.plan.months,
      sanitizeSheetCell_(validated.plan.startCycleLabel),
      sanitizeSheetCell_(validated.plan.accessEndLabel),
      validated.plan.totalAmountNgn,
      "Pending",
      "No",
      "",
      "Not Granted",
      sanitizeSheetCell_(utm.utm_source),
      sanitizeSheetCell_(utm.utm_medium),
      sanitizeSheetCell_(utm.utm_campaign),
      sanitizeSheetCell_(utm.utm_content),
      sanitizeSheetCell_(utm.utm_term),
      "",
      "",
      sanitizeSheetCell_(referral.sourceLabel),
      sanitizeSheetCell_(referral.referrerName),
      sanitizeSheetCell_(referral.referrerWhatsapp),
      sanitizeSheetCell_(referral.partnerId),
      sanitizeSheetCell_(referral.referralCode)
    ];

    ensureCampaignHeaders_(regSheet);
    regSheet.appendRow(rowValues);
    SpreadsheetApp.flush();

    // Confirm written row exists (PRD 9.4 step 8 & 9)
    var lastRow = regSheet.getLastRow();
    var writtenId = String(regSheet.getRange(lastRow, 1).getValue());
    if (writtenId !== registrationId) {
      logSafeError_("register:verifyWrite", "SERVER_ERROR", corr);
      return jsonResponse_({
        ok: false,
        code: "SERVER_ERROR",
        message: "Could not verify registration record write. Please check status before retrying."
      });
    }

    if (referral.referrerWhatsapp) {
      try { refreshReferralsSheet_(); } catch (refreshErr) { logSafeError_("register:referrals", "SERVER_ERROR", corr); }
    }

    var firstName = validated.student.fullName.split(" ")[0] || "Candidate";
    metaSheet.appendRow([
      keyHash,
      payloadHash,
      registrationId,
      recoveryTokenHash,
      phonePlanFingerprint,
      now.getTime(),
      firstName
    ]);
    SpreadsheetApp.flush();

    return jsonResponse_({
      ok: true,
      data: {
        registrationId: registrationId,
        firstName: firstName,
        planId: validated.plan.id,
        planName: validated.plan.name,
        months: validated.plan.months,
        coveredCyclesLabel: validated.plan.coveredCyclesLabel,
        accessEndLabel: validated.plan.accessEndLabel,
        expectedAmountNgn: validated.plan.totalAmountNgn,
        recordedAtLagos: lagosTimestamp,
        recoveryToken: recoveryToken,
        bankDetails: cfg.bankDetails
      }
    });
  } finally {
    lock.releaseLock();
  }
}

function handleStatusRecovery_(body, corr) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var cfg = readValidatedSettings_();
  var metaSheet = ss.getSheetByName("_SystemMeta");
  var regSheet = ss.getSheetByName("Registrations");

  if (!metaSheet || !regSheet || !cfg.valid) {
    return jsonResponse_({
      ok: false,
      code: "CONFIG_INVALID",
      message: "Status recovery is temporarily unavailable."
    });
  }

  var submissionKey = String(body.submissionKey || "").trim();
  var recoveryToken = String(body.recoveryToken || "").trim();
  var registrationId = String(body.registrationId || "").trim().toUpperCase();

  var keyHash = submissionKey ? sha256Hex_(submissionKey) : "";
  var tokenHash = recoveryToken ? sha256Hex_(recoveryToken) : "";

  var metaRows = metaSheet.getLastRow() > 1
    ? metaSheet.getRange(2, 1, metaSheet.getLastRow() - 1, 7).getValues()
    : [];

  var matchedRegId = "";
  for (var i = metaRows.length - 1; i >= 0; i--) {
    var row = metaRows[i];
    if (keyHash && row[0] === keyHash) {
      matchedRegId = String(row[2]);
      break;
    }
    if (tokenHash && row[3] === tokenHash && (!registrationId || String(row[2]) === registrationId)) {
      matchedRegId = String(row[2]);
      break;
    }
  }

  if (!matchedRegId) {
    return jsonResponse_({
      ok: false,
      code: "RECOVERY_NOT_FOUND",
      message: "Could not verify that session credential on this browser. Please contact AFOGRADE on WhatsApp with your Registration ID for assistance."
    });
  }

  var record = lookupRegistrationById_(regSheet, matchedRegId, cfg);
  if (!record) {
    logSafeError_("status:lookup", "SERVER_ERROR", corr);
    return jsonResponse_({
      ok: false,
      code: "RECOVERY_NOT_FOUND",
      message: "Registration record could not be loaded."
    });
  }

  return jsonResponse_({ ok: true, data: record });
}

function allocateUniqueRegistrationId_(regSheet) {
  var props = PropertiesService.getScriptProperties();
  var propCounter = parseInt(props.getProperty("LAST_REG_SEQ") || "0", 10);
  if (isNaN(propCounter) || propCounter < 0) {
    propCounter = 0;
  }

  var maxInSheet = 0;
  var existingSet = {};
  var lastRow = regSheet.getLastRow();
  if (lastRow > 1) {
    var ids = regSheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      var val = String(ids[i][0] || "").trim();
      if (val) {
        existingSet[val] = true;
        var m = /^AFO-2027-(\d+)$/.exec(val);
        if (m) {
          var n = parseInt(m[1], 10);
          if (n > maxInSheet) maxInSheet = n;
        }
      }
    }
  }

  var nextNum = Math.max(propCounter, maxInSheet) + 1;
  var candidate = formatRegId_(nextNum);
  while (existingSet[candidate]) {
    nextNum++;
    candidate = formatRegId_(nextNum);
  }

  props.setProperty("LAST_REG_SEQ", String(nextNum));
  return candidate;
}

function formatRegId_(n) {
  var padded = ("00000" + String(n)).slice(-Math.max(5, String(n).length));
  return "AFO-2027-" + padded;
}

function verifyTurnstileToken_(token) {
  var secret = PropertiesService.getScriptProperties().getProperty("TURNSTILE_SECRET_KEY");
  if (!secret) {
    // Fail closed in production if Turnstile secret has not been configured!
    return false;
  }
  if (secret === "SKIP_FOR_DEV" || secret === "skip") {
    return true;
  }
  if (!token || token.length < 10 || token.length > 2048) {
    return false;
  }

  var resp = UrlFetchApp.fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "post",
    payload: {
      secret: secret,
      response: token
    },
    muteHttpExceptions: true
  });

  if (resp.getResponseCode() !== 200) return false;
  var result = JSON.parse(resp.getContentText());
  return Boolean(result && result.success === true);
}

function validateStudentFields_(raw, cfg) {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Missing student details." };
  }

  var fieldErrors = {};
  var fullName = String(raw.fullName || "").replace(/\s+/g, " ").trim();
  if (fullName.length < 2 || fullName.length > 80 || /[<>0-9]/.test(fullName)) {
    fieldErrors.fullName = "Enter a valid full name (2–80 characters).";
  }

  var whatsapp = String(raw.whatsappCanonical || "").trim();
  var validNg = /^\+234[789][01]\d{8}$/.test(whatsapp);
  var validIntl = cfg.allowInternational && /^\+[1-9]\d{6,14}$/.test(whatsapp);
  if (!validNg && !validIntl) {
    fieldErrors.whatsappNumber = "Enter a valid WhatsApp phone number.";
  }

  var telegram = String(raw.telegramUsername || "").trim();
  if (telegram.indexOf("@") === 0) telegram = telegram.slice(1);
  if (telegram && !/^[a-zA-Z0-9_]{5,32}$/.test(telegram)) {
    fieldErrors.telegramUsername = "Telegram username must be 5–32 valid characters.";
  }

  var email = String(raw.email || "").trim().toLowerCase();
  if (email && (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email))) {
    fieldErrors.email = "Enter a valid email address.";
  }

  var state = String(raw.stateOfResidence || "").trim();
  var allowedStates = cfg.allowInternational
    ? ALLOWED_STATES_NG.concat(["Outside Nigeria"])
    : ALLOWED_STATES_NG;
  if (allowedStates.indexOf(state) === -1) {
    fieldErrors.stateOfResidence = "Select an eligible state of residence.";
  }

  var school = String(raw.schoolName || "").trim();
  if (school.length > 100 || /[<>]/.test(school) || /^[=+@\-]/.test(school)) {
    fieldErrors.schoolName = "School name must be 100 characters or fewer and cannot contain formulas or special symbols.";
  }

  var subjectsLabel = String(raw.subjectsLabel || "").trim();
  var allowedElectives = {
    "Mathematics": true, "Biology": true, "Chemistry": true, "Physics": true,
    "CRS/IRS": true, "Literature in English": true, "Economics": true, "Government": true, "Financial Accounting": true
  };
  var subjParts = subjectsLabel.split(",").map(function(s) { return s.trim(); }).filter(Boolean);
  var seenElectives = {};
  var validElectiveCount = 0;
  for (var sIdx = 1; sIdx < subjParts.length; sIdx++) {
    var el = subjParts[sIdx];
    if (allowedElectives[el] && !seenElectives[el]) {
      seenElectives[el] = true;
      validElectiveCount++;
    }
  }
  if (subjParts.length !== 4 || subjParts[0] !== "Use of English" || validElectiveCount !== 3) {
    fieldErrors.electiveSubjects = "Select Use of English plus 3 distinct subjects.";
  }

  var planId = String(raw.planId || "").trim();
  var matchedPlan = null;
  for (var i = 0; i < cfg.plans.length; i++) {
    if (cfg.plans[i].id === planId && cfg.plans[i].available) {
      matchedPlan = cfg.plans[i];
      break;
    }
  }
  if (!matchedPlan) {
    return {
      ok: false,
      code: "PLAN_UNAVAILABLE",
      message: "The selected plan is no longer available. Please select an available plan.",
      fieldErrors: { planId: "Please choose an available plan." }
    };
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please correct the highlighted fields.",
      fieldErrors: fieldErrors
    };
  }

  return {
    ok: true,
    student: {
      fullName: fullName,
      whatsappCanonical: whatsapp,
      telegramUsername: telegram,
      email: email,
      stateOfResidence: state,
      schoolName: school,
      subjectsLabel: subjectsLabel
    },
    plan: matchedPlan
  };
}

/**
 * The monthly price to charge now: the sheet's MONTHLY_PRICE_NGN until the
 * price-rise moment, then the post-rise price. Already-recorded
 * registrations keep the amount they were given.
 */
function priceAfterRise_(map, basePrice, nowMs) {
  var riseMs = Date.parse(map.PRICE_RISE_AT_ISO || DEFAULT_PRICE_RISE_AT_ISO);
  if (isNaN(riseMs) || nowMs < riseMs) return basePrice;
  var after = parseInt(map.PRICE_AFTER_RISE_NGN || String(DEFAULT_PRICE_AFTER_RISE_NGN), 10);
  return isNaN(after) || after <= 0 ? basePrice : after;
}

function readValidatedSettings_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("Settings");
  if (!sheet || sheet.getLastRow() < 2) return { valid: false };

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var k = String(rows[i][0] || "").trim();
    if (k) map[k] = String(rows[i][1] || "").trim();
  }

  var regState = map.REGISTRATION_STATE;
  if (["NOT_OPEN", "OPEN", "PAUSED", "CLOSED"].indexOf(regState) === -1) {
    return { valid: false };
  }

  // Automatic close at the registration deadline. To reopen or extend, put
  // the new date in REGISTRATION_DEADLINE_ISO on the Settings sheet (no
  // redeploy needed), e.g. 2026-11-29T23:59:00+01:00. Set it to OFF to never
  // auto-close (OFF does not parse as a date, so the deadline is ignored).
  var deadlineIso = map.REGISTRATION_DEADLINE_ISO || DEFAULT_REGISTRATION_DEADLINE_ISO;
  var deadlineMs = Date.parse(deadlineIso);
  var closedByDeadline = regState === "OPEN" && !isNaN(deadlineMs) && Date.now() >= deadlineMs;
  if (closedByDeadline) {
    regState = "CLOSED";
  }

  var monthlyPrice = parseInt(map.MONTHLY_PRICE_NGN || "0", 10);
  if (isNaN(monthlyPrice) || monthlyPrice <= 0) return { valid: false };
  monthlyPrice = priceAfterRise_(map, monthlyPrice, Date.now());

  var accountNum = map.BANK_ACCOUNT_NUMBER || "";
  if (!/^\d{10}$/.test(accountNum) || !map.BANK_NAME || !map.BANK_ACCOUNT_NAME) {
    return { valid: false };
  }

  var nowMs = new Date().getTime();
  var cutoffs = [
    Date.parse(map.CYCLE_1_CUTOFF_ISO || ""),
    Date.parse(map.CYCLE_2_CUTOFF_ISO || ""),
    Date.parse(map.CYCLE_3_CUTOFF_ISO || ""),
    Date.parse(map.CYCLE_4_CUTOFF_ISO || "")
  ];

  // Determine earliest open cycle (1..4)
  var startCycleIdx = -1;
  for (var c = 0; c < 4; c++) {
    if (!isNaN(cutoffs[c]) && nowMs <= cutoffs[c]) {
      startCycleIdx = c; // 0-indexed -> Cycle (c + 1)
      break;
    }
  }

  var maxAvailableMonths = startCycleIdx === -1 ? 0 : (4 - startCycleIdx);
  var endLabels = [
    map.CYCLE_1_END_LABEL || "End of Cycle 1",
    map.CYCLE_2_END_LABEL || "End of Cycle 2",
    map.CYCLE_3_END_LABEL || "End of Cycle 3",
    String(map.CYCLE_4_END_LABEL || "31 March 2027").replace(/\s*\([Cc]onfirm\s*P0\)/i, "").trim()
  ];

  var plans = [];
  // The 1-month plan was withdrawn: plans now start at 2 months.
  for (var m = 2; m <= 4; m++) {
    var isAvail = m <= maxAvailableMonths;
    var startNum = startCycleIdx === -1 ? 1 : (startCycleIdx + 1);
    var endCycleIndex = Math.min(3, startNum - 1 + m - 1);
    plans.push({
      id: "plan-" + m + "m",
      name: m === 4 ? "4-Month Full Series Plan" : (m + "-Month Plan"),
      months: m,
      monthlyPriceNgn: monthlyPrice,
      totalAmountNgn: monthlyPrice * m,
      startCycleLabel: "Cycle " + startNum,
      coveredCyclesLabel: m === 1
        ? ("Cycle " + startNum)
        : ("Cycles " + startNum + "–" + (startNum + m - 1)),
      accessEndLabel: endLabels[endCycleIndex],
      available: isAvail,
      badge: m === 4 ? "Most Recommended" : undefined
    });
  }

  return {
    valid: true,
    utmeExamDateIso: map.UTME_EXAM_DATE_ISO || "",
    utmeExamDateConfirmed: map.UTME_EXAM_DATE_CONFIRMED === "TRUE",
    configVersion: map.CONFIG_VERSION || "1.0.0",
    registrationState: regState,
    stateMessage: closedByDeadline
      ? "Online registration has closed. If AFOGRADE announces an extension, the form will reopen on the website."
      : (map.STATE_MESSAGE || ""),
    openingDateLabel: map.OPENING_DATE_LABEL || "",
    closingDateLabel: map.CLOSING_DATE_LABEL || "",
    programmePeriodLabel: String(map.PROGRAMME_PERIOD_LABEL || "30 November 2026 – 31 March 2027").replace(/\s*\([Cc]onfirm\s*P0\)/i, "").trim(),
    allowInternational: map.ALLOW_INTERNATIONAL === "TRUE",
    plans: plans,
    socialLinks: {
      facebookPage: map.SOCIAL_FACEBOOK_PAGE || "",
      facebookCommunity: map.SOCIAL_FACEBOOK_COMMUNITY || "",
      instagram: map.SOCIAL_INSTAGRAM || "",
      whatsappChannel: map.SOCIAL_WHATSAPP_CHANNEL || "",
      whatsappChannel2: map.SOCIAL_WHATSAPP_CHANNEL_2 || "",
      tiktok: map.SOCIAL_TIKTOK || "",
      telegram: map.SOCIAL_TELEGRAM || "",
      xTwitter: map.SOCIAL_X_TWITTER || ""
    },
    bankDetails: {
      bankName: map.BANK_NAME,
      accountName: map.BANK_ACCOUNT_NAME,
      accountNumber: accountNum
    }
  };
}

function readTrackRecordSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var out = { scores: [], testimonials: [], gallery: [] };

  var scoresSheet = ss.getSheetByName("Scores");
  if (scoresSheet && scoresSheet.getLastRow() > 1) {
    var sRows = scoresSheet.getRange(2, 1, scoresSheet.getLastRow() - 1, 4).getValues();
    for (var i = 0; i < sRows.length; i++) {
      var scoreVal = Number(sRows[i][0]);
      var approved = sRows[i][3] === true || String(sRows[i][3]).toUpperCase() === "TRUE";
      if (approved && !isNaN(scoreVal) && scoreVal > 0 && scoreVal <= 400) {
        out.scores.push({
          id: "score-row-" + (i + 2),
          score: scoreVal,
          examYear: String(sRows[i][1] || "2026").trim(),
          note: String(sRows[i][2] || "").trim(),
          approved: true
        });
      }
    }
  }

  var testSheet = ss.getSheetByName("Testimonials");
  if (testSheet && testSheet.getLastRow() > 1) {
    var maxCols = Math.max(7, testSheet.getLastColumn());
    var tRows = testSheet.getRange(2, 1, testSheet.getLastRow() - 1, maxCols).getValues();
    var headers = testSheet.getRange(1, 1, 1, maxCols).getValues()[0].map(function(h) {
      return String(h || "").toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_");
    });

    function findCol_(nameMatches, fallbackIdx) {
      for (var m = 0; m < nameMatches.length; m++) {
        for (var c = 0; c < headers.length; c++) {
          if (headers[c].indexOf(nameMatches[m]) !== -1) return c;
        }
      }
      return fallbackIdx;
    }

    var idxName = findCol_(["display_name", "student_name", "name"], 0);
    var idxScore = findCol_(["utme_score", "score"], -1);
    var idxYear = findCol_(["utme_year", "exam_year", "year"], -1);
    var idxUni = findCol_(["university", "institution"], -1);
    var idxCourse = findCol_(["course_of_study", "course"], -1);
    var idxInst = findCol_(["institution_and_course"], 1);
    var idxPhoto = findCol_(["student_photo_url", "photo", "image"], 3);
    var idxReview = findCol_(["review_text", "quote", "review"], 2);
    var idxShot = findCol_(["feedback_screenshot", "screenshot"], 4);
    var idxConsent = findCol_(["consent_verified", "consent"], 5);
    var idxApproved = findCol_(["approved_to_publish", "approved"], 6);

    for (var t = 0; t < tRows.length; t++) {
      var row = tRows[t];
      var tConsent = idxConsent >= 0 ? (row[idxConsent] === true || String(row[idxConsent]).toUpperCase() === "TRUE") : true;
      var tApproved = idxApproved >= 0 ? (row[idxApproved] === true || String(row[idxApproved]).toUpperCase() === "TRUE") : true;
      var tName = String(row[idxName] || "").trim();
      var tScore = idxScore >= 0 && !isNaN(Number(row[idxScore])) && Number(row[idxScore]) > 0 ? Number(row[idxScore]) : undefined;
      var tYear = idxYear >= 0 ? String(row[idxYear] || "").trim() : "";
      var tUni = idxUni >= 0 ? String(row[idxUni] || "").trim() : "";
      var tCourse = idxCourse >= 0 ? String(row[idxCourse] || "").trim() : "";
      var tInst = idxInst >= 0 ? String(row[idxInst] || "").trim() : "";
      if (!tInst && (tUni || tCourse)) {
        tInst = tCourse && tUni ? (tCourse + " — " + tUni) : (tUni || tCourse);
      }
      var tReview = idxReview >= 0 ? String(row[idxReview] || "").trim() : "";
      var tPhoto = idxPhoto >= 0 ? String(row[idxPhoto] || "").trim() : "";
      var tShot = idxShot >= 0 ? String(row[idxShot] || "").trim() : "";

      if (tConsent && tApproved && tName) {
        out.testimonials.push({
          id: "scholar-row-" + (t + 2),
          displayName: tName,
          score: tScore,
          examYear: tYear || "2026",
          university: tUni,
          course: tCourse,
          institutionAndCourse: tInst,
          reviewText: tReview,
          photoUrl: tPhoto,
          feedbackScreenshotUrl: tShot,
          consentVerified: true,
          approved: true
        });
      }
    }
  }

  var galSheet = ss.getSheetByName("Gallery");
  if (galSheet && galSheet.getLastRow() > 1) {
    var gRows = galSheet.getRange(2, 1, galSheet.getLastRow() - 1, 6).getValues();
    for (var g = 0; g < gRows.length; g++) {
      var gConsent = gRows[g][4] === true || String(gRows[g][4]).toUpperCase() === "TRUE";
      var gApproved = gRows[g][5] === true || String(gRows[g][5]).toUpperCase() === "TRUE";
      var gTitle = String(gRows[g][0] || "").trim();
      var gUrl = String(gRows[g][2] || "").trim();
      if (gConsent && gApproved && gTitle && gUrl) {
        out.gallery.push({
          id: "gal-row-" + (g + 2),
          title: gTitle,
          category: String(gRows[g][1] || "Achievement").trim(),
          imageUrl: gUrl,
          caption: String(gRows[g][3] || "").trim(),
          consentVerified: true,
          approved: true
        });
      }
    }
  }

  return out;
}

function findIdempotentRecord_(ss, keyHash, payloadHash) {
  var metaSheet = ss.getSheetByName("_SystemMeta");
  var regSheet = ss.getSheetByName("Registrations");
  if (!metaSheet || !regSheet || metaSheet.getLastRow() < 2) {
    return { found: false, mismatch: false };
  }

  var rows = metaSheet.getRange(2, 1, metaSheet.getLastRow() - 1, 7).getValues();
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0]) === keyHash) {
      if (String(rows[i][1]) !== payloadHash) {
        return { found: false, mismatch: true };
      }
      var cfg = readValidatedSettings_();
      var record = lookupRegistrationById_(regSheet, String(rows[i][2]), cfg);
      if (record) {
        return { found: true, mismatch: false, record: record };
      }
    }
  }
  return { found: false, mismatch: false };
}

function hasRecentDuplicate_(ss, phonePlanFingerprint) {
  var metaSheet = ss.getSheetByName("_SystemMeta");
  if (!metaSheet || metaSheet.getLastRow() < 2) return false;
  var nowMs = new Date().getTime();
  var rows = metaSheet.getRange(2, 5, metaSheet.getLastRow() - 1, 2).getValues();
  for (var i = rows.length - 1; i >= 0; i--) {
    var createdMs = Number(rows[i][1] || 0);
    if (nowMs - createdMs > DUPLICATE_WINDOW_MS) break;
    if (String(rows[i][0]) === phonePlanFingerprint) return true;
  }
  return false;
}

function lookupRegistrationById_(regSheet, regId, cfg) {
  if (regSheet.getLastRow() < 2) return null;
  // Read through column 18 so the staff-maintained Payment Status (15) and
  // Access Status (18) reach the student's payment screen.
  var rows = regSheet.getRange(2, 1, regSheet.getLastRow() - 1, 18).getValues();
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0]) === regId) {
      var fullName = String(rows[i][2] || "Candidate");
      var months = Number(rows[i][10]) || 1;
      return {
        registrationId: regId,
        firstName: fullName.split(" ")[0] || "Candidate",
        planId: "plan-" + months + "m",
        planName: String(rows[i][9]),
        months: months,
        coveredCyclesLabel: String(rows[i][11]),
        accessEndLabel: String(rows[i][12]),
        expectedAmountNgn: Number(rows[i][13]),
        recordedAtLagos: String(rows[i][1]),
        paymentStatus: String(rows[i][14] || "Pending").trim(),
        accessStatus: String(rows[i][17] || "Not Granted").trim(),
        bankDetails: cfg.bankDetails
      };
    }
  }
  return null;
}

function checkBestEffortThrottle_(keyHash) {
  try {
    var cache = CacheService.getScriptCache();
    var cacheKey = "thr_" + keyHash.slice(0, 24);
    var count = parseInt(cache.get(cacheKey) || "0", 10);
    if (count >= 6) return false;
    cache.put(cacheKey, String(count + 1), 60);
    return true;
  } catch (e) {
    return true;
  }
}

/**
 * Neutralizes CSV / Spreadsheet formula injection (CWE-1236).
 * Any cell value starting with '=', '+', '-', '@', tab, or newline will be
 * prefixed with a single quote "'" to force Google Sheets to store it strictly
 * as inert plain text, preventing malicious formula execution when opened.
 */
function sanitizeSheetCell_(val) {
  if (val === null || val === undefined) return "";
  if (typeof val === "number" || typeof val === "boolean") return val;
  var str = String(val).trim();
  if (/^[=+@\-\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function sanitizeUtmObject_(raw) {
  var out = { utm_source: "", utm_medium: "", utm_campaign: "", utm_content: "", utm_term: "" };
  if (!raw || typeof raw !== "object") return out;
  var keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    var cleaned = String(raw[k] || "").replace(/[<>="'\u0000-\u001F]/g, "").trim().slice(0, 100);
    while (/^[=+@\-]/.test(cleaned)) {
      cleaned = cleaned.slice(1).trim();
    }
    out[k] = cleaned;
  }
  return out;
}

function sha256Hex_(input) {
  var pepper = PropertiesService.getScriptProperties().getProperty("RECOVERY_PEPPER") || "afograde-default-pepper";
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    pepper + ":" + input,
    Utilities.Charset.UTF_8
  );
  var hex = "";
  for (var i = 0; i < digest.length; i++) {
    var byteVal = (digest[i] + 256) % 256;
    hex += ("0" + byteVal.toString(16)).slice(-2);
  }
  return hex;
}

function logSafeError_(stage, code, corr) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var errSheet = ss.getSheetByName("Errors");
    if (errSheet) {
      var ts = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm:ss");
      errSheet.appendRow([ts, stage, code, corr]);
    }
  } catch (e) {
    // Do not throw from error logger
  }
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}


/* ------------------------------------------------------------------ *
 * Christmas Impact Campaign: referrals, partners and public lookups
 * ------------------------------------------------------------------ */

/** Nigerian numbers in any common form -> +234XXXXXXXXXX, or "" if invalid. */
function canonicalNgPhone_(raw) {
  var s = String(raw || "").replace(/[\s\-().]/g, "");
  if (/^0[789][01]\d{8}$/.test(s)) s = "+234" + s.slice(1);
  else if (/^234[789][01]\d{8}$/.test(s)) s = "+" + s;
  else if (/^\+2340[789][01]\d{8}$/.test(s)) s = "+234" + s.slice(5);
  else if (/^2340[789][01]\d{8}$/.test(s)) s = "+234" + s.slice(4);
  return /^\+234[789][01]\d{8}$/.test(s) ? s : "";
}

function cleanName_(raw) {
  var n = String(raw || "").replace(/\s+/g, " ").trim();
  if (n.length < 2 || n.length > 80 || /[<>0-9=@]/.test(n)) return "";
  return n;
}

function ensureCampaignHeaders_(regSheet) {
  var needed = 25 + CAMPAIGN_HEADERS.length;
  if (regSheet.getMaxColumns() < needed) {
    regSheet.insertColumnsAfter(regSheet.getMaxColumns(), needed - regSheet.getMaxColumns());
  }
  var range = regSheet.getRange(1, 26, 1, CAMPAIGN_HEADERS.length);
  var current = range.getValues()[0];
  if (String(current[0] || "") !== CAMPAIGN_HEADERS[0]) {
    range.setValues([CAMPAIGN_HEADERS]).setFontWeight("bold");
  }
}

function ensureSheetWithHeaders_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
  }
  if (String(sh.getRange(1, 1).getValue() || "") !== headers[0]) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Approved partners keyed by upper-case Partner ID. */
function readPartners_(ss) {
  var sh = ensureSheetWithHeaders_(ss, "Partners", PARTNERS_HEADERS);
  var out = {};
  if (sh.getLastRow() < 2) return out;
  var rows = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues();
  for (var i = 0; i < rows.length; i++) {
    var id = String(rows[i][0] || "").trim().toUpperCase();
    if (!id) continue;
    out[id] = {
      id: id,
      fullName: String(rows[i][1] || "").trim(),
      status: String(rows[i][3] || "Pending").trim()
    };
  }
  return out;
}

/**
 * Validates "How did you hear about us?" and its follow-up fields.
 * A friend referral is given either by a referral code (the referrer's
 * Registration ID, from their invite link) or by name + WhatsApp number.
 */
function validateReferral_(raw, ownWhatsapp, ss, cfg) {
  raw = raw || {};
  var source = String(raw.referralSource || "").trim();
  var fieldErrors = {};
  var out = { ok: true, sourceLabel: "", referrerName: "", referrerWhatsapp: "", partnerId: "", referralCode: "" };

  // Older cached pages do not send the field: record it as blank, do not block.
  if (!source) return out;
  if (!REFERRAL_SOURCES[source]) {
    fieldErrors.referralSource = "Select how you heard about us.";
  }
  out.sourceLabel = REFERRAL_SOURCES[source] || "";

  if (source === "friend") {
    var code = String(raw.referralCode || "").trim().toUpperCase();
    if (code) {
      if (!/^AFO-2027-\d{5,}$/.test(code)) {
        fieldErrors.referrerWhatsapp = "That invite link is not valid. Enter your friend's name and WhatsApp number instead.";
      } else {
        var refRow = findRegistrationRowById_(ss.getSheetByName("Registrations"), code);
        if (!refRow) {
          fieldErrors.referrerWhatsapp = "That invite link is not valid. Enter your friend's name and WhatsApp number instead.";
        } else {
          out.referralCode = code;
          out.referrerName = String(refRow[2] || "").trim();
          out.referrerWhatsapp = String(refRow[3] || "").trim();
        }
      }
    } else {
      var rName = cleanName_(raw.referrerName);
      var rPhone = canonicalNgPhone_(raw.referrerWhatsapp);
      if (!rName) fieldErrors.referrerName = "Enter your friend's full name.";
      if (!rPhone) fieldErrors.referrerWhatsapp = "Enter your friend's WhatsApp number (e.g. 08012345678).";
      out.referrerName = rName;
      out.referrerWhatsapp = rPhone;
    }
    if (out.referrerWhatsapp && out.referrerWhatsapp === ownWhatsapp) {
      fieldErrors.referrerWhatsapp = "Your friend's number must be different from your own.";
    }
  }

  if (source === "partner") {
    var pid = String(raw.partnerId || "").trim().toUpperCase();
    var partners = readPartners_(ss);
    if (!/^AFG-P\d{3,}$/.test(pid)) {
      fieldErrors.partnerId = "Enter the Partner ID in the format AFG-P001.";
    } else if (!partners[pid] || partners[pid].status !== "Approved") {
      fieldErrors.partnerId = "Partner ID not found. Only approved AFOGRADE partners can register students.";
    }
    out.partnerId = pid;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: fieldErrors };
  }
  return out;
}

function findRegistrationRowById_(regSheet, regId) {
  if (!regSheet || regSheet.getLastRow() < 2) return null;
  var rows = regSheet.getRange(2, 1, regSheet.getLastRow() - 1, 4).getValues();
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0]).trim() === regId) return rows[i];
  }
  return null;
}

function readRegistrationRows_(ss) {
  var regSheet = ss.getSheetByName("Registrations");
  if (!regSheet || regSheet.getLastRow() < 2) return [];
  var width = Math.min(30, regSheet.getMaxColumns());
  var rows = regSheet.getRange(2, 1, regSheet.getLastRow() - 1, width).getValues();
  // Pad short rows so the campaign columns (26-30) always exist as "".
  for (var i = 0; i < rows.length; i++) {
    while (rows[i].length < 30) rows[i].push("");
  }
  return rows;
}

function tierFor_(verified) {
  var current = null;
  var next = REFERRAL_TIERS[0];
  for (var i = 0; i < REFERRAL_TIERS.length; i++) {
    if (verified >= REFERRAL_TIERS[i].friends) {
      current = REFERRAL_TIERS[i];
      next = REFERRAL_TIERS[i + 1] || null;
    }
  }
  return { current: current, next: next };
}

/**
 * Referral counts per referrer WhatsApp number. Rules:
 * - each friend (by WhatsApp number) counts once, for the first referrer named;
 * - partner registrations never count;
 * - verified = Payment Status "Paid" on a plan of 2+ months;
 * - "Rejected" registrations are ignored; anything else is pending.
 */
function computeReferralStats_(ss) {
  var rows = readRegistrationRows_(ss);
  var friendReferrer = {};   // friend phone -> referrer phone (first wins)
  var friendBest = {};       // friend phone -> "verified" | "pending"
  var names = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var friend = String(r[3] || "").trim();
    var referrer = String(r[27] || "").trim();
    var source = String(r[25] || "").trim();
    if (!friend || !referrer || source !== REFERRAL_SOURCES.friend || String(r[28] || "").trim()) continue;
    if (friend === referrer) continue;
    if (friendReferrer[friend] && friendReferrer[friend] !== referrer) continue;
    friendReferrer[friend] = referrer;
    if (!names[referrer] && String(r[26] || "").trim()) names[referrer] = String(r[26]).trim();

    var pay = String(r[14] || "").trim().toLowerCase();
    var months = Number(r[10]) || 0;
    if (pay === "rejected") continue;
    var state = pay === "paid" && months >= 2 ? "verified" : "pending";
    if (friendBest[friend] !== "verified") friendBest[friend] = state;
  }

  var stats = {};
  Object.keys(friendBest).forEach(function(friend) {
    var ref = friendReferrer[friend];
    if (!stats[ref]) stats[ref] = { name: names[ref] || "", verified: 0, pending: 0 };
    stats[ref][friendBest[friend]]++;
  });
  return stats;
}

/** Rewrites the computed columns of the Referrals tab, keeping staff columns. */
function refreshReferralsSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ensureSheetWithHeaders_(ss, "Referrals", REFERRALS_HEADERS);
  var stats = computeReferralStats_(ss);

  var staff = {};
  if (sh.getLastRow() > 1) {
    var old = sh.getRange(2, 1, sh.getLastRow() - 1, REFERRALS_HEADERS.length).getValues();
    for (var i = 0; i < old.length; i++) {
      var key = String(old[i][0] || "").trim();
      if (key) staff[key] = [old[i][6], old[i][7], old[i][8]];
    }
    sh.getRange(2, 1, sh.getLastRow() - 1, REFERRALS_HEADERS.length).clearContent();
  }

  var phones = Object.keys(stats).sort(function(a, b) {
    return (stats[b].verified - stats[a].verified) || (stats[b].pending - stats[a].pending);
  });
  var out = phones.map(function(phone) {
    var st = stats[phone];
    var tier = tierFor_(st.verified).current;
    var kept = staff[phone] || ["", "", ""];
    return [
      "'" + phone,
      st.name,
      st.verified,
      st.pending,
      tier ? tier.label : "None yet",
      tier ? tier.freeMonths : 0,
      kept[0], kept[1], kept[2]
    ];
  });
  if (out.length) {
    sh.getRange(2, 1, out.length, REFERRALS_HEADERS.length).setValues(out);
  }
}

/** Public, rate-limited lookups: keep responses to counts and first names. */
function lookupAllowed_(kind, key) {
  try {
    var cache = CacheService.getScriptCache();
    var g = "lk_all_" + kind;
    var gCount = parseInt(cache.get(g) || "0", 10);
    if (gCount >= 120) return false;
    cache.put(g, String(gCount + 1), 60);
    var k = "lk_" + kind + "_" + sha256Hex_(key).slice(0, 24);
    var count = parseInt(cache.get(k) || "0", 10);
    if (count >= 8) return false;
    cache.put(k, String(count + 1), 300);
    return true;
  } catch (e) {
    return true;
  }
}

function rateLimited_() {
  return jsonResponse_({ ok: false, code: "RATE_LIMITED", message: "Too many checks. Please wait a few minutes and try again." });
}

function handleReferralLookup_(body) {
  var phone = canonicalNgPhone_(body.whatsapp);
  if (!phone) {
    return jsonResponse_({ ok: false, code: "VALIDATION", message: "Enter a valid Nigerian WhatsApp number." });
  }
  if (!lookupAllowed_("ref", phone)) return rateLimited_();
  var st = computeReferralStats_(SpreadsheetApp.getActiveSpreadsheet())[phone] || { verified: 0, pending: 0 };
  var tier = tierFor_(st.verified);
  return jsonResponse_({
    ok: true,
    data: {
      verified: st.verified,
      pending: st.pending,
      currentTier: tier.current ? tier.current.label : "",
      freeMonths: tier.current ? tier.current.freeMonths : 0,
      nextTier: tier.next ? tier.next.label : "",
      friendsToNextTier: tier.next ? Math.max(0, tier.next.friends - st.verified) : 0
    }
  });
}

function handleVerifyLookup_(body) {
  var phone = canonicalNgPhone_(body.whatsapp);
  if (!phone) {
    return jsonResponse_({ ok: false, code: "VALIDATION", message: "Enter a valid Nigerian WhatsApp number." });
  }
  if (!lookupAllowed_("ver", phone)) return rateLimited_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var rows = readRegistrationRows_(ss);
  var best = null;
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][3] || "").trim() !== phone) continue;
    var pay = String(rows[i][14] || "Pending").trim();
    if (!best || (pay.toLowerCase() === "paid" && best.pay.toLowerCase() !== "paid")) {
      best = { row: rows[i], pay: pay };
    }
  }
  if (!best) {
    return jsonResponse_({ ok: true, data: { found: false } });
  }
  var r = best.row;
  var partnerId = String(r[28] || "").trim();
  var partnerFirstName = "";
  if (partnerId) {
    var p = readPartners_(ss)[partnerId.toUpperCase()];
    partnerFirstName = p ? (p.fullName.split(" ")[0] || "") : "";
  }
  var payLower = best.pay.toLowerCase();
  return jsonResponse_({
    ok: true,
    data: {
      found: true,
      firstName: String(r[2] || "").split(" ")[0] || "Candidate",
      months: Number(r[10]) || 0,
      status: payLower === "paid" ? "verified" : (payLower === "rejected" ? "rejected" : "pending"),
      partnerId: partnerId,
      partnerFirstName: partnerFirstName
    }
  });
}

function handlePartnerLookup_(body) {
  var pid = String(body.partnerId || "").trim().toUpperCase();
  if (!/^AFG-P\d{3,}$/.test(pid)) {
    return jsonResponse_({ ok: false, code: "VALIDATION", message: "Enter a Partner ID like AFG-P001." });
  }
  if (!lookupAllowed_("par", pid)) return rateLimited_();
  var p = readPartners_(SpreadsheetApp.getActiveSpreadsheet())[pid];
  if (!p) return jsonResponse_({ ok: true, data: { found: false, partnerId: pid } });
  return jsonResponse_({
    ok: true,
    data: {
      found: true,
      partnerId: pid,
      displayName: p.fullName,
      status: p.status === "Approved" ? "approved" : (p.status === "Suspended" ? "suspended" : "not_approved")
    }
  });
}

/** Simple trigger: staff changing Payment Status updates the Referrals tab. */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    var sh = e.range.getSheet();
    if (sh.getName() !== "Registrations") return;
    var c1 = e.range.getColumn();
    var c2 = c1 + e.range.getNumColumns() - 1;
    if ((c1 <= 15 && c2 >= 15) || (c1 <= 11 && c2 >= 11) || (c1 <= 30 && c2 >= 26)) {
      refreshReferralsSheet_();
    }
  } catch (err) {
    // never block staff edits
  }
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("AFOGRADE")
    .addItem("Refresh referral counts", "refreshReferralCountsFromMenu")
    .addItem("Set up campaign tabs", "setUpCampaignTabs")
    .addToUi();
}

function refreshReferralCountsFromMenu() {
  refreshReferralsSheet_();
  SpreadsheetApp.getActiveSpreadsheet().toast("Referral counts updated.");
}

/** Creates the Referrals and Partners tabs, campaign columns and settings rows. */
function setUpCampaignTabs() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureCampaignHeaders_(ss.getSheetByName("Registrations"));
  var partners = ensureSheetWithHeaders_(ss, "Partners", PARTNERS_HEADERS);
  partners.getRange("D2:D1000").setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(["Pending", "Approved", "Rejected", "Suspended"], true)
      .setAllowInvalid(false)
      .build()
  );
  var referrals = ensureSheetWithHeaders_(ss, "Referrals", REFERRALS_HEADERS);
  referrals.getRange("G2:G1000").setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(["No", "Yes"], true).build()
  );
  var settings = ss.getSheetByName("Settings");
  var keys = settings.getRange(1, 1, settings.getLastRow(), 1).getValues().map(function(r) { return String(r[0]); });
  var wanted = [
    ["UTME_EXAM_DATE_ISO", "2027-04-17T08:00:00+01:00", "Date used by the 'days to UTME' countdown (Lagos time)."],
    ["UTME_EXAM_DATE_CONFIRMED", "FALSE", "TRUE once JAMB announces the date; until then the site says 'estimated'."]
  ];
  wanted.forEach(function(w) {
    if (keys.indexOf(w[0]) === -1) settings.appendRow(w);
  });
  refreshReferralsSheet_();
}
