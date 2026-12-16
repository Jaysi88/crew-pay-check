// Run: node test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const L = require("./app.js");
const data = JSON.parse(fs.readFileSync(path.join(__dirname, "data.json"), "utf8"));
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok", name); };

t("parseAmount accepts commas and spaces", () => {
  assert.strictEqual(L.parseAmount("2,000"), 2000);
  assert.strictEqual(L.parseAmount(" 1500.50 "), 1500.5);
  assert.strictEqual(L.parseAmount("2 000"), 2000);
});
t("parseAmount rejects junk", () => {
  ["", "abc", "-5", "1.2.3", null, "12$", "."].forEach(x => assert.ok(Number.isNaN(L.parseAmount(x)), String(x)));
});
t("toUSD converts with fixed rates", () => {
  const r = data.fx.rates;
  assert.ok(Math.abs(L.toUSD(1300.123, "SGD", r) - 1000) < 1e-9);
  assert.strictEqual(L.toUSD(500, "USD", r), 500);
  assert.ok(Math.abs(L.toUSD(2099.481814, "MMK", r) - 1) < 1e-9);
  assert.ok(Number.isNaN(L.toUSD(1, "XXX", r)));
});
t("compare below/around/above with inclusive bounds", () => {
  assert.strictEqual(L.compare(1199, 1200, 2500), "below");
  assert.strictEqual(L.compare(1200, 1200, 2500), "around");
  assert.strictEqual(L.compare(2500, 1200, 2500), "around");
  assert.strictEqual(L.compare(2501, 1200, 2500), "above");
});
t("annual ranges are divided by 12", () => {
  const r = data.roles.find(x => x.id === "dealer").ranges.lv;
  const m = L.monthlyUSDRange(r, data.fx.rates);
  assert.strictEqual(Math.round(m.low), 2080);
  assert.strictEqual(Math.round(m.high), 2188);
  assert.strictEqual(Math.round(m.median), 2141);
});
t("SGD range converts to USD", () => {
  const r = data.roles.find(x => x.id === "dealer").ranges.sg;
  const m = L.monthlyUSDRange(r, data.fx.rates);
  assert.ok(Math.abs(m.low - 3491 / 1.300123) < 1e-6);
  assert.ok(m.low < m.median && m.median < m.high);
});
t("scale positions stay within 0-100", () => {
  [[500, 1200, 2500], [1800, 1200, 2500], [9000, 1200, 2500]].forEach(([p, lo, hi]) => {
    const s = L.scalePositions(p, lo, hi);
    [s.bandStart, s.bandWidth, s.marker].forEach(v => assert.ok(v >= 0 && v <= 100));
  });
});
t("roles without any range are hidden (slot technician)", () => {
  const casino = L.rolesForDept(data, "casino").map(r => r.id);
  assert.ok(!casino.includes("slot"));
  assert.ok(casino.includes("dealer"));
});
t("regions only listed where data exists", () => {
  assert.deepStrictEqual(L.regionsForRole(data, "deck").map(r => r.id), ["cruise"]);
  assert.deepStrictEqual(L.regionsForRole(data, "cashier").map(r => r.id), ["sg"]);
});
t("every range has a valid source, URL, date and ordered bounds", () => {
  let count = 0;
  data.roles.forEach(role => {
    assert.ok(role.tip && role.tip.length > 20, role.id + " tip");
    Object.entries(role.ranges).forEach(([region, r]) => {
      count++;
      const s = data.sources[r.source];
      assert.ok(s, role.id + "/" + region + " source");
      assert.ok(/^https:\/\//.test(s.url) && s.date, r.source + " url/date");
      assert.ok(data.fx.rates[r.currency], r.currency);
      assert.ok(r.low > 0 && r.high >= r.low, role.id + "/" + region + " bounds");
      if (r.median !== undefined) assert.ok(r.median >= r.low && r.median <= r.high, "median");
      assert.ok(data.regions.some(g => g.id === region), region);
    });
  });
  assert.ok(count >= 30, "range count " + count);
});
t("page has required elements and no emoji", () => {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  ["See how your pay compares — built by crew, for crew.", "A Next Wave Fusion project",
   "mailto:jaytun2025@gmail.com?subject=CV%20review", "Get your CV and promotion plan reviewed by a casino Pit Manager",
   "Future ad unit", "wa.me"].forEach(s => { if (s !== "wa.me") assert.ok(html.includes(s), s); });
  const app = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
  assert.ok(app.includes("wa.me/?text="));
  assert.ok(!/\p{Extended_Pictographic}/u.test(html + app), "emoji found");
  const css = fs.readFileSync(path.join(__dirname, "style.css"), "utf8");
  assert.ok(!/purple|glassmorphism|backdrop-filter/i.test(css));
});
console.log(n + " tests passed");
