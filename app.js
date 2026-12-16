/* Crew Pay Check - vanilla JS, no dependencies. */
(function (root) {
  "use strict";

  // ---------- Pure logic (also tested with node) ----------
  var Logic = {
    // Parse user input like "2,000", "2000.50", "2 000"
    parseAmount: function (raw) {
      if (raw === null || raw === undefined) return NaN;
      var s = String(raw).trim().replace(/[\s,]/g, "");
      if (!/^\d*\.?\d+$/.test(s)) return NaN;
      var n = parseFloat(s);
      return isFinite(n) ? n : NaN;
    },

    // Convert an amount in currency to USD using fixed rates (units of currency per 1 USD)
    toUSD: function (amount, currency, rates) {
      var r = rates[currency];
      if (!r || !(r > 0)) return NaN;
      return amount / r;
    },

    // Monthly USD range for a stored range (annual figures divided by 12, foreign currency converted)
    monthlyUSDRange: function (range, rates) {
      var div = range.period === "annual" ? 12 : 1;
      var conv = function (v) { return Logic.toUSD(v / div, range.currency, rates); };
      var out = { low: conv(range.low), high: conv(range.high) };
      if (typeof range.median === "number") out.median = conv(range.median);
      return out;
    },

    // below / around / above the typical range (inclusive bounds = around)
    compare: function (payUSD, low, high) {
      if (payUSD < low) return "below";
      if (payUSD > high) return "above";
      return "around";
    },

    // Percent position on a scale from 0 to max(high, pay) * 1.15
    scalePositions: function (payUSD, low, high) {
      var max = Math.max(high, payUSD) * 1.15;
      if (!(max > 0)) max = 1;
      return {
        bandStart: (low / max) * 100,
        bandWidth: ((high - low) / max) * 100,
        marker: Math.min(100, (payUSD / max) * 100)
      };
    },

    formatUSD: function (n) {
      return "$" + Math.round(n).toLocaleString("en-US");
    },

    formatMoney: function (n, cur) {
      return cur + " " + Math.round(n).toLocaleString("en-US");
    },

    rolesForDept: function (data, dept) {
      return data.roles.filter(function (r) {
        return r.dept === dept && Object.keys(r.ranges).length > 0;
      });
    },

    regionsForRole: function (data, roleId) {
      var role = data.roles.filter(function (r) { return r.id === roleId; })[0];
      if (!role) return [];
      return data.regions.filter(function (g) { return !!role.ranges[g.id]; });
    }
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = Logic;
  }
  if (typeof document === "undefined") return;

  // ---------- Page ----------
  var $ = function (id) { return document.getElementById(id); };
  var data = null;
  var lastShareUrl = location.href.split("#")[0];

  function option(value, label) {
    var o = document.createElement("option");
    o.value = value; o.textContent = label;
    return o;
  }

  function fillSelect(sel, items, keep) {
    var prev = keep ? sel.value : null;
    sel.innerHTML = "";
    items.forEach(function (it) { sel.appendChild(option(it.id, it.label)); });
    if (prev && items.some(function (it) { return it.id === prev; })) sel.value = prev;
  }

  function refreshRoles() {
    fillSelect($("role"), Logic.rolesForDept(data, $("dept").value).map(function (r) {
      return { id: r.id, label: r.label };
    }), true);
    refreshRegions();
  }

  function refreshRegions() {
    fillSelect($("region"), Logic.regionsForRole(data, $("role").value), true);
  }

  function findRole(id) {
    return data.roles.filter(function (r) { return r.id === id; })[0];
  }

  function showError(msg) {
    var e = $("form-error");
    e.textContent = msg; e.hidden = !msg;
  }

  function check(updateUrl) {
    showError("");
    var role = findRole($("role").value);
    var regionId = $("region").value;
    if (!role || !role.ranges[regionId]) { showError("Please choose a role and where you work."); return; }
    var amount = Logic.parseAmount($("pay").value);
    if (!(amount > 0)) { showError("Please enter your monthly pay as a number, for example 2000."); $("pay").focus(); return; }
    if (amount > 1e10) { showError("That amount looks too large. Please check it."); return; }

    var cur = $("currency").value;
    var rates = data.fx.rates;
    var payUSD = Logic.toUSD(amount, cur, rates);
    var range = role.ranges[regionId];
    var m = Logic.monthlyUSDRange(range, rates);
    var status = Logic.compare(payUSD, m.low, m.high);
    var region = data.regions.filter(function (g) { return g.id === regionId; })[0];
    var src = data.sources[range.source];

    $("result-context").textContent = role.label + " · " + region.label;
    var v = $("verdict");
    v.className = "verdict " + status;
    v.textContent = status === "below" ? "Below the typical range"
      : status === "above" ? "Above the typical range"
      : "Around the typical range";

    var detail;
    if (status === "below") detail = "Your pay is about " + Logic.formatUSD(m.low - payUSD) + " a month under the bottom of the typical range.";
    else if (status === "above") detail = "Your pay is about " + Logic.formatUSD(payUSD - m.high) + " a month over the top of the typical range.";
    else detail = "Your pay sits inside the typical range for this role and place.";
    $("verdict-detail").textContent = detail;

    var p = Logic.scalePositions(payUSD, m.low, m.high);
    $("scale-band").style.left = p.bandStart + "%";
    $("scale-band").style.width = p.bandWidth + "%";
    $("scale-marker").style.left = p.marker + "%";
    $("scale-low").textContent = "Typical low " + Logic.formatUSD(m.low);
    $("scale-high").textContent = "Typical high " + Logic.formatUSD(m.high);

    $("stat-you").textContent = Logic.formatUSD(payUSD) + (cur !== "USD" ? " (" + Logic.formatMoney(amount, cur) + ")" : "");
    $("stat-range").textContent = Logic.formatUSD(m.low) + " – " + Logic.formatUSD(m.high);
    $("stat-median-wrap").hidden = typeof m.median !== "number";
    if (typeof m.median === "number") $("stat-median").textContent = Logic.formatUSD(m.median);

    var div = range.period === "annual" ? 12 : 1;
    var orig = "";
    if (range.currency !== "USD" || div !== 1) {
      orig = "Source figures: " + Logic.formatMoney(range.low / div, range.currency) + " – " + Logic.formatMoney(range.high / div, range.currency) + " per month";
      if (div === 12) orig += " (published yearly, divided by 12)";
      if (range.currency !== "USD") orig += ", converted at " + rates[range.currency] + " " + range.currency + " per USD (" + data.fx.date + ")";
      orig += ".";
    }
    $("orig-range").textContent = orig;
    $("basis").textContent = "Basis: " + range.basis + ". Source: " + src.title + " (" + src.date + "). Estimates from public sources.";

    $("tip-text").textContent = role.tip;
    var expSel = $("exp");
    var expLabel = expSel.options[expSel.selectedIndex] ? expSel.options[expSel.selectedIndex].text : "";
    $("exp-note").textContent = "Experience: " + expLabel + ". Public sources rarely split pay by experience, so the range above covers all experience levels.";

    // Share link that restores the same choices
    var q = new URLSearchParams();
    q.set("d", $("dept").value); q.set("r", role.id); q.set("w", regionId);
    q.set("e", expSel.value); q.set("p", String(amount)); q.set("c", cur);
    lastShareUrl = location.href.split("#")[0].split("?")[0] + "?" + q.toString();
    if (updateUrl && history.replaceState) history.replaceState(null, "", lastShareUrl);

    var shareText = "I checked my pay on Crew Pay Check (" + role.label + ", " + region.label + "). See how yours compares:";
    $("share-wa").href = "https://wa.me/?text=" + encodeURIComponent(shareText + " " + lastShareUrl);
    $("share-status").textContent = "";

    var res = $("result");
    res.hidden = false;
    res.scrollIntoView({ block: "start" });
  }

  function copyLink() {
    var done = function () { $("share-status").textContent = "Link copied."; };
    var fail = function () { $("share-status").textContent = "Copy failed. Link: " + lastShareUrl; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lastShareUrl).then(done, function () { legacyCopy() ? done() : fail(); });
    } else { legacyCopy() ? done() : fail(); }
  }

  function legacyCopy() {
    try {
      var t = document.createElement("textarea");
      t.value = lastShareUrl; t.setAttribute("readonly", "");
      t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(t);
      return ok;
    } catch (e) { return false; }
  }

  function nativeShare() {
    var role = findRole($("role").value);
    navigator.share({
      title: "Crew Pay Check",
      text: "See how your pay compares - built by crew, for crew." + (role ? " (" + role.label + ")" : ""),
      url: lastShareUrl
    }).catch(function () {});
  }

  function restoreFromUrl() {
    var q = new URLSearchParams(location.search);
    if (!q.get("p")) return false;
    if (q.get("d")) { $("dept").value = q.get("d"); refreshRoles(); }
    if (q.get("r")) { $("role").value = q.get("r"); refreshRegions(); }
    if (q.get("w")) $("region").value = q.get("w");
    if (q.get("e")) $("exp").value = q.get("e");
    if (q.get("c")) $("currency").value = q.get("c");
    $("pay").value = q.get("p");
    return true;
  }

  function renderStatic() {
    var rl = $("reference-list");
    data.references.forEach(function (ref) {
      var li = document.createElement("li");
      li.textContent = ref.text + " ";
      var s = data.sources[ref.source];
      if (s) { var a = document.createElement("a"); a.href = s.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Source"; li.appendChild(a); }
      rl.appendChild(li);
    });
    var fx = data.fx;
    $("fx-note").textContent = "Currency conversion uses fixed rates from " + fx.date + ": 1 USD = " +
      ["SGD", "MYR", "PHP", "AED", "MMK"].map(function (c) { return fx.rates[c] + " " + c; }).join(", ") +
      ". " + fx.note;
    var sl = $("source-list");
    Object.keys(data.sources).forEach(function (k) {
      var s = data.sources[k];
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = s.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = s.title;
      li.appendChild(a);
      li.appendChild(document.createTextNode(" (" + s.date + ")"));
      sl.appendChild(li);
    });
  }

  function init(d) {
    data = d;
    fillSelect($("dept"), data.departments.filter(function (dep) {
      return Logic.rolesForDept(data, dep.id).length > 0;
    }));
    fillSelect($("exp"), data.experience);
    refreshRoles();
    renderStatic();

    $("dept").addEventListener("change", refreshRoles);
    $("role").addEventListener("change", refreshRegions);
    $("check-form").addEventListener("submit", function (ev) { ev.preventDefault(); check(true); });
    $("share-copy").addEventListener("click", copyLink);
    if (navigator.share) {
      $("share-native").hidden = false;
      $("share-native").addEventListener("click", nativeShare);
    }
    if (restoreFromUrl()) check(false);
  }

  function start() {
    fetch("data.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(init)
      .catch(function () {
        showError("Could not load the pay data. Please check your connection and reload.");
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})(this);
