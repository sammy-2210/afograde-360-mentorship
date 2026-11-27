import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { describe, it } from "node:test";
import { PRICE_RISE, PRICE_RISE_MS, minimumPriceAt, monthlyPriceAt, timeLeftToRise } from "../src/config/pricing.ts";

const before = Date.parse("2026-11-29T23:59:59+01:00");
const after = Date.parse("2026-11-30T00:00:00+01:00");

function backend() {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync("apps-script/Code.gs", "utf8"), context);
  return context as unknown as {
    priceAfterRise_: (map: Record<string, string>, base: number, now: number) => number;
    DEFAULT_PRICE_RISE_AT_ISO: string;
    DEFAULT_PRICE_AFTER_RISE_NGN: number;
  };
}

describe("Price rise to ₦2,500 on 30 November", () => {
  it("site shows ₦1,500 until midnight Lagos time, then ₦2,500", () => {
    assert.equal(monthlyPriceAt(null), 1500);
    assert.equal(monthlyPriceAt(before), 1500);
    assert.equal(minimumPriceAt(before), 3000);
    assert.equal(monthlyPriceAt(after), 2500);
    assert.equal(minimumPriceAt(after), 5000);
  });

  it("counts down to the rise", () => {
    assert.deepEqual(timeLeftToRise(PRICE_RISE_MS - (86400 + 3600 + 60 + 1) * 1000), {
      days: 1,
      hours: 1,
      minutes: 1,
      seconds: 1,
    });
    assert.deepEqual(timeLeftToRise(after + 5000), { days: 0, hours: 0, minutes: 0, seconds: 0 });
  });

  it("backend switches at the same moment as the site", () => {
    const b = backend();
    assert.equal(Date.parse(b.DEFAULT_PRICE_RISE_AT_ISO), PRICE_RISE_MS);
    assert.equal(b.DEFAULT_PRICE_AFTER_RISE_NGN, PRICE_RISE.afterNgn);
    assert.equal(b.priceAfterRise_({}, 1500, before), 1500);
    assert.equal(b.priceAfterRise_({}, 1500, after), 2500);
  });

  it("backend honours Settings sheet overrides", () => {
    const b = backend();
    assert.equal(b.priceAfterRise_({ PRICE_RISE_AT_ISO: "OFF" }, 1500, after), 1500);
    assert.equal(b.priceAfterRise_({ PRICE_AFTER_RISE_NGN: "2000" }, 1500, after), 2000);
    assert.equal(b.priceAfterRise_({ PRICE_RISE_AT_ISO: "2026-12-05T00:00:00+01:00" }, 1500, after), 1500);
  });
});
