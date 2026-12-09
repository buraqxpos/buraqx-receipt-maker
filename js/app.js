/* BuraqX Receipt Maker — free, offline, no-login receipt & invoice maker.
 * Built by BuraqX POS (https://buraqx.com/pos). Pure vanilla JS, no backend.
 *
 * FREE-TIER MODEL (by design):
 *   - Business profile + settings are SAVED in your browser (localStorage).
 *   - Line items are NOT saved — refresh clears them.
 *   - Want to save your menu/stock, run offline on a real terminal, KDS,
 *     auto-cut & cash drawer? That's the full BuraqX POS (one-time licence).
 */
(function () {
  "use strict";

  var LS_PROFILE = "bx_profile_v1";
  var LS_SETTINGS = "bx_settings_v1";
  var POS_URL = "https://buraqx.com/pos";
  var ZERO_DECIMAL = { JPY: 1, KRW: 1, VND: 1, IDR: 1 };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------------- State ---------------- */
  var profile = loadJSON(LS_PROFILE, {
    name: "", logo: "", address: "", phone: "", email: "",
    taxNumberLabel: "TRN", taxNumber: "", footer: "Thank you — please come again!"
  });
  var settings = loadJSON(LS_SETTINGS, {
    country: "AE", currency: "AED", symbol: "AED", taxLabel: "VAT",
    taxRate: 5, taxInclusive: false, paper: "80", showLogo: true
  });
  // NOT persisted — resets on refresh (free-tier gate).
  var doc = {
    type: "receipt", // receipt | invoice
    number: autoNumber(),
    date: new Date().toISOString().slice(0, 10),
    customer: "",
    items: [],
    discountType: "none", // none | percent | flat
    discountValue: 0,
    servicePct: 0,
    delivery: 0,
    note: ""
  };

  function loadJSON(k, fallback) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v && typeof v === "object" ? Object.assign({}, fallback, v) : fallback; }
    catch (e) { return fallback; }
  }
  function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function autoNumber() {
    var d = new Date();
    return d.getFullYear().toString().slice(2) +
      String(d.getMonth() + 1).padStart(2, "0") +
      String(d.getDate()).padStart(2, "0") + "-" +
      String(Math.floor(Math.random() * 900) + 100);
  }

  /* ---------------- Money ---------------- */
  function dp() { return ZERO_DECIMAL[settings.currency] ? 0 : 2; }
  function round(n) { var f = Math.pow(10, dp()); return Math.round((+n || 0) * f) / f; }
  function money(n) {
    var d = dp();
    var num = (+n || 0).toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (settings.symbol || "") + " " + num;
  }

  /* ---------------- Totals ---------------- */
  function totals() {
    var sub = 0;
    doc.items.forEach(function (it) { sub += (+it.qty || 0) * (+it.price || 0); });
    sub = round(sub);

    var disc = 0;
    if (doc.discountType === "percent") disc = round(sub * (+doc.discountValue || 0) / 100);
    else if (doc.discountType === "flat") disc = round(+doc.discountValue || 0);
    if (disc > sub) disc = sub;

    var afterDisc = round(sub - disc);
    var service = round(afterDisc * (+doc.servicePct || 0) / 100);
    var delivery = round(+doc.delivery || 0);
    var taxable = round(afterDisc + service);

    var rate = +settings.taxRate || 0;
    var tax, grand, net;
    if (settings.taxInclusive) {
      // prices already include tax (delivery added on top, untaxed)
      tax = round(taxable - taxable / (1 + rate / 100));
      net = round(taxable - tax);
      grand = round(taxable + delivery);
    } else {
      tax = round(taxable * rate / 100);
      net = taxable;
      grand = round(taxable + tax + delivery);
    }
    return { sub: sub, disc: disc, service: service, delivery: delivery, net: net, tax: tax, grand: grand, rate: rate };
  }

  /* ---------------- Items editor ---------------- */
  function renderItems() {
    var tb = $("#itemsBody");
    tb.innerHTML = "";
    doc.items.forEach(function (it, i) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        '<td><input class="it-desc" data-i="' + i + '" value="' + esc(it.desc) + '" placeholder="Item name"></td>' +
        '<td><input class="it-qty" type="number" min="0" step="1" data-i="' + i + '" value="' + it.qty + '"></td>' +
        '<td><input class="it-price" type="number" min="0" step="0.01" data-i="' + i + '" value="' + it.price + '"></td>' +
        '<td class="right lineamt">' + money((+it.qty || 0) * (+it.price || 0)) + '</td>' +
        '<td><button class="icon-btn it-del" data-i="' + i + '" title="Remove">&times;</button></td>';
      tb.appendChild(tr);
    });
    $("#itemCount").textContent = doc.items.length;
    renderPreview();
  }

  function addItem(desc, qty, price) {
    doc.items.push({ desc: desc || "", qty: qty == null ? 1 : qty, price: price == null ? 0 : price });
    renderItems();
  }

  /* ---------------- Preview ---------------- */
  function renderPreview() {
    var t = totals();
    var root = $("#print-root");
    if (doc.type === "invoice") root.innerHTML = invoiceHTML(t);
    else root.innerHTML = receiptHTML(t);
    root.className = doc.type === "invoice" ? "paper paper-a4" : "paper paper-thermal w" + settings.paper;
    // mirror totals in the side summary
    $("#sumSub").textContent = money(t.sub);
    $("#sumDisc").textContent = "-" + money(t.disc);
    $("#sumService").textContent = money(t.service);
    $("#sumDelivery").textContent = money(t.delivery);
    $("#sumTax").textContent = money(t.tax);
    $("#sumTaxLabel").textContent = settings.taxLabel + " (" + t.rate + "%)" + (settings.taxInclusive ? " incl." : "");
    $("#sumGrand").textContent = money(t.grand);
  }

  function bizBlock() {
    var p = profile;
    var logo = (settings.showLogo && p.logo) ? '<img class="r-logo" src="' + p.logo + '" alt="">' : "";
    return logo +
      '<div class="r-name">' + esc(p.name || "Your Business Name") + '</div>' +
      (p.address ? '<div class="r-line">' + esc(p.address) + '</div>' : "") +
      (p.phone ? '<div class="r-line">' + esc(p.phone) + '</div>' : "") +
      (p.email ? '<div class="r-line">' + esc(p.email) + '</div>' : "") +
      (p.taxNumber ? '<div class="r-line">' + esc(p.taxNumberLabel || "Tax No") + ': ' + esc(p.taxNumber) + '</div>' : "");
  }

  // NOTE: the "Powered by BuraqX POS" credit (.r-brand) added at the end of the
  // receipt and invoice is required by the licence — please keep it visible.
  function receiptHTML(t) {
    var rows = doc.items.map(function (it) {
      var amt = (+it.qty || 0) * (+it.price || 0);
      return '<tr><td>' + esc(it.desc || "-") + '<span class="r-qp">' + it.qty + ' x ' + money(it.price) + '</span></td>' +
        '<td class="right">' + money(amt) + '</td></tr>';
    }).join("");
    if (!rows) rows = '<tr><td colspan="2" class="r-empty">No items yet — add some on the left.</td></tr>';

    return '<div class="r-head">' + bizBlock() + '</div>' +
      '<div class="r-meta">' +
        '<div>Receipt #: ' + esc(doc.number) + '</div>' +
        '<div>Date: ' + esc(doc.date) + '</div>' +
        (doc.customer ? '<div>Customer: ' + esc(doc.customer) + '</div>' : "") +
      '</div>' +
      '<table class="r-items"><tbody>' + rows + '</tbody></table>' +
      '<div class="r-tot">' +
        line("Subtotal", money(t.sub)) +
        (t.disc ? line("Discount", "-" + money(t.disc)) : "") +
        (t.service ? line("Service", money(t.service)) : "") +
        (t.delivery ? line("Delivery", money(t.delivery)) : "") +
        line(settings.taxLabel + " " + t.rate + "%" + (settings.taxInclusive ? " (incl)" : ""), money(t.tax)) +
        '<div class="r-grand"><span>TOTAL</span><span>' + money(t.grand) + '</span></div>' +
      '</div>' +
      (doc.note ? '<div class="r-note">' + esc(doc.note) + '</div>' : "") +
      '<div class="r-foot">' + esc(profile.footer || "") + '</div>' +
      '<div class="r-brand">Powered by BuraqX POS · buraqx.com/pos</div>';
  }

  function line(l, v) { return '<div class="r-l"><span>' + esc(l) + '</span><span>' + v + '</span></div>'; }

  function invoiceHTML(t) {
    var rows = doc.items.map(function (it, i) {
      var amt = (+it.qty || 0) * (+it.price || 0);
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(it.desc || "-") + '</td>' +
        '<td class="right">' + it.qty + '</td><td class="right">' + money(it.price) + '</td>' +
        '<td class="right">' + money(amt) + '</td></tr>';
    }).join("");
    if (!rows) rows = '<tr><td colspan="5" class="r-empty">No items yet — add some on the left.</td></tr>';

    return '<div class="inv-top">' +
        '<div class="inv-biz">' + bizBlock() + '</div>' +
        '<div class="inv-title"><h1>INVOICE</h1>' +
          '<div>#' + esc(doc.number) + '</div>' +
          '<div>Date: ' + esc(doc.date) + '</div>' +
        '</div>' +
      '</div>' +
      (doc.customer ? '<div class="inv-billto"><strong>Bill to:</strong> ' + esc(doc.customer) + '</div>' : "") +
      '<table class="inv-items"><thead><tr><th>#</th><th>Description</th><th class="right">Qty</th><th class="right">Price</th><th class="right">Amount</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<div class="inv-sum">' +
        line("Subtotal", money(t.sub)) +
        (t.disc ? line("Discount", "-" + money(t.disc)) : "") +
        (t.service ? line("Service", money(t.service)) : "") +
        (t.delivery ? line("Delivery", money(t.delivery)) : "") +
        line(settings.taxLabel + " (" + t.rate + "%)" + (settings.taxInclusive ? " incl." : ""), money(t.tax)) +
        '<div class="r-grand"><span>Total Due</span><span>' + money(t.grand) + '</span></div>' +
      '</div>' +
      (doc.note ? '<div class="inv-note">' + esc(doc.note) + '</div>' : "") +
      '<div class="inv-foot">' + esc(profile.footer || "") +
        '<div class="r-brand">Made with BuraqX POS · buraqx.com/pos</div></div>';
  }

  /* ---------------- Printing (thermal + A4) ---------------- */
  function printDoc() {
    if (!doc.items.length) { toast("Add at least one item first"); return; }
    // Copy the live preview into a top-level print container (a direct child of
    // <body>) so hiding the rest of the page can't hide the receipt.
    var root = $("#print-root");
    var mount = $("#print-mount");
    mount.className = root.className;      // carry the paper-thermal/w80/a4 classes
    mount.innerHTML = root.innerHTML;      // carry the rendered receipt/invoice
    var size = doc.type === "invoice" ? "A4" : settings.paper + "mm auto";
    var margin = doc.type === "invoice" ? "14mm" : "3mm";
    var st = $("#print-size") || document.createElement("style");
    st.id = "print-size";
    st.textContent = "@page{size:" + size + ";margin:" + margin + ";}";
    document.head.appendChild(st);
    window.print();
  }

  /* ---------------- Recipe / dish cost calculator ---------------- */
  var recipe = []; // not persisted (free tier)

  function renderRcItems() {
    var tb = $("#rcBody");
    tb.innerHTML = "";
    recipe.forEach(function (it, i) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        '<td><input class="rc-name" data-i="' + i + '" value="' + esc(it.name) + '" placeholder="e.g. Chicken"></td>' +
        '<td><input class="rc-qty" type="number" min="0" step="any" data-i="' + i + '" value="' + it.qty + '"></td>' +
        '<td><input class="rc-unit" data-i="' + i + '" value="' + esc(it.unit) + '" placeholder="kg"></td>' +
        '<td><input class="rc-cost" type="number" min="0" step="0.01" data-i="' + i + '" value="' + it.cost + '"></td>' +
        '<td class="right rc-line">' + money((+it.qty || 0) * (+it.cost || 0)) + '</td>' +
        '<td><button class="icon-btn rc-del" data-i="' + i + '" title="Remove">&times;</button></td>';
      tb.appendChild(tr);
    });
    calcRecipe();
  }
  function addRcItem(name, qty, unit, cost) {
    recipe.push({ name: name || "", qty: qty == null ? 1 : qty, unit: unit || "", cost: cost == null ? 0 : cost });
    renderRcItems();
  }
  function singular(s) { s = (s || "").trim(); return s.slice(-1) === "s" ? s.slice(0, -1) : (s || "portion"); }

  function calcRecipe() {
    var sum = 0;
    recipe.forEach(function (it) { sum += (+it.qty || 0) * (+it.cost || 0); });
    var other = +$("#rcOther").value || 0;
    var total = round(sum + other);
    var yld = +$("#rcYield").value || 0;
    var unitName = ($("#rcYieldUnit").value || "portions").trim() || "portions";
    var target = +$("#rcTarget").value || 0;
    var out = $("#rcOut");
    if (total <= 0 || yld <= 0) {
      out.innerHTML = '<p class="muted">Add ingredients and set how many ' + esc(unitName) + ' this batch makes.</p>';
      return;
    }
    var one = singular(unitName);
    var perPortion = round(total / yld);
    var rows = [["Total batch cost", money(total), false],
                ["Cost per " + one, money(perPortion), false]];
    if (target > 0) {
      var price = round(perPortion / (target / 100));
      rows.push(["Suggested price per " + one, money(price), true]);
      rows.push(["Profit per " + one, money(round(price - perPortion)), false]);
      rows.push(["Gross margin", (100 - target).toFixed(0) + "%", false]);
      rows.push(["Whole batch revenue", money(round(price * yld)), false]);
      rows.push(["Whole batch profit", money(round(price * yld - total)), false]);
    }
    var yourPrice = +$("#rcYourPrice").value || 0;
    if (yourPrice > 0) {
      rows.push(["Food cost % at your price", (perPortion / yourPrice * 100).toFixed(1) + "%", false]);
      rows.push(["Profit per " + one + " at your price", money(round(yourPrice - perPortion)), false]);
    }
    out.innerHTML = rows.map(function (r) {
      return '<div class="fc-row' + (r[2] ? " fc-hl" : "") + '"><span>' + esc(r[0]) + '</span><strong>' + r[1] + '</strong></div>';
    }).join("");
  }
  function calcYieldHelper() {
    var raw = +$("#rcRaw").value || 0, portion = +$("#rcPortion").value || 0;
    var el = $("#rcYieldCalc"), btn = $("#rcApplyYield");
    var unitName = ($("#rcYieldUnit").value || "portions").trim() || "portions";
    if (raw > 0 && portion > 0) {
      var pieces = Math.floor(raw / portion);
      el.innerHTML = '= <strong>' + pieces + '</strong> ' + esc(unitName) + ' from this batch';
      btn.disabled = false; btn.setAttribute("data-pieces", pieces);
    } else {
      el.textContent = "Enter both to see how many portions."; btn.disabled = true;
    }
  }

  /* ---------------- Settings & Profile forms ---------------- */
  function fillCountrySelect() {
    var sel = $("#setCountry");
    sel.innerHTML = window.COUNTRIES.map(function (c) {
      return '<option value="' + c.code + '">' + c.name + '</option>';
    }).join("") + '<option value="CUSTOM">Other / Custom…</option>';
    sel.value = settings.country || "AE";
  }
  function applyCountry(code) {
    if (code === "CUSTOM") { settings.country = "CUSTOM"; return; }
    var c = window.COUNTRIES.find(function (x) { return x.code === code; });
    if (!c) return;
    settings.country = c.code; settings.currency = c.cur; settings.symbol = c.sym;
    settings.taxLabel = c.taxLabel; settings.taxRate = c.rate;
    syncSettingsForm();
  }
  function syncSettingsForm() {
    $("#setCurrency").value = settings.currency;
    $("#setSymbol").value = settings.symbol;
    $("#setTaxLabel").value = settings.taxLabel;
    $("#setTaxRate").value = settings.taxRate;
    $("#setTaxIncl").checked = !!settings.taxInclusive;
    $("#setShowLogo").checked = settings.showLogo !== false;
    $$('input[name="paper"]').forEach(function (r) { r.checked = r.value === settings.paper; });
  }
  function readSettingsForm() {
    settings.currency = $("#setCurrency").value.trim() || settings.currency;
    settings.symbol = $("#setSymbol").value.trim() || settings.symbol;
    settings.taxLabel = $("#setTaxLabel").value.trim() || "Tax";
    settings.taxRate = +$("#setTaxRate").value || 0;
    settings.taxInclusive = $("#setTaxIncl").checked;
    settings.showLogo = $("#setShowLogo").checked;
    var p = $$('input[name="paper"]').filter(function (r) { return r.checked; })[0];
    if (p) settings.paper = p.value;
    saveJSON(LS_SETTINGS, settings);
    renderPreview();
    toast("Settings saved ✓");
  }
  function syncProfileForm() {
    $("#pfName").value = profile.name; $("#pfAddress").value = profile.address;
    $("#pfPhone").value = profile.phone; $("#pfEmail").value = profile.email;
    $("#pfTaxLabel").value = profile.taxNumberLabel; $("#pfTaxNo").value = profile.taxNumber;
    $("#pfFooter").value = profile.footer;
    $("#pfLogoPrev").innerHTML = profile.logo ? '<img src="' + profile.logo + '" alt="logo">' : '<span class="muted">No logo</span>';
  }
  function readProfileForm() {
    profile.name = $("#pfName").value.trim(); profile.address = $("#pfAddress").value.trim();
    profile.phone = $("#pfPhone").value.trim(); profile.email = $("#pfEmail").value.trim();
    profile.taxNumberLabel = $("#pfTaxLabel").value.trim() || "Tax No";
    profile.taxNumber = $("#pfTaxNo").value.trim(); profile.footer = $("#pfFooter").value.trim();
    saveJSON(LS_PROFILE, profile);
    renderPreview();
    toast("Business profile saved ✓");
  }

  /* ---------------- Misc UI ---------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.focus(); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }
  var toastT;
  function toast(msg) {
    var el = $("#toast"); el.textContent = msg; el.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove("show"); }, 1800);
  }
  function switchTab(name) {
    $$(".tab").forEach(function (b) { b.classList.toggle("active", b.dataset.tab === name); });
    $$(".panel").forEach(function (p) { p.classList.toggle("active", p.id === "tab-" + name); });
  }

  /* ---------------- Events ---------------- */
  function bind() {
    $$(".tab").forEach(function (b) { b.addEventListener("click", function () { switchTab(b.dataset.tab); }); });

    // doc type + fields
    $$('input[name="doctype"]').forEach(function (r) {
      r.addEventListener("change", function () { doc.type = r.value; $("#thermalOnly").style.display = r.value === "receipt" ? "" : "none"; renderPreview(); });
    });
    $("#docNumber").addEventListener("input", function () { doc.number = this.value; renderPreview(); });
    $("#docDate").addEventListener("input", function () { doc.date = this.value; renderPreview(); });
    $("#docCustomer").addEventListener("input", function () { doc.customer = this.value; renderPreview(); });
    $("#docNote").addEventListener("input", function () { doc.note = this.value; renderPreview(); });

    // items (event delegation)
    $("#itemsBody").addEventListener("input", function (e) {
      var i = e.target.dataset.i; if (i == null) return; i = +i;
      if (e.target.classList.contains("it-desc")) doc.items[i].desc = e.target.value;
      if (e.target.classList.contains("it-qty")) doc.items[i].qty = e.target.value;
      if (e.target.classList.contains("it-price")) doc.items[i].price = e.target.value;
      // update line amount + totals without full re-render (keep focus)
      var tr = e.target.closest("tr");
      if (tr) $(".lineamt", tr).textContent = money((+doc.items[i].qty || 0) * (+doc.items[i].price || 0));
      renderPreview();
    });
    $("#itemsBody").addEventListener("click", function (e) {
      if (e.target.classList.contains("it-del")) { doc.items.splice(+e.target.dataset.i, 1); renderItems(); }
    });
    $("#addItem").addEventListener("click", function () { addItem("", 1, 0); var last = $$("#itemsBody .it-desc").pop(); if (last) last.focus(); });

    // extras
    $("#discType").addEventListener("change", function () { doc.discountType = this.value; $("#discValue").disabled = this.value === "none"; renderPreview(); });
    $("#discValue").addEventListener("input", function () { doc.discountValue = this.value; renderPreview(); });
    $("#servicePct").addEventListener("input", function () { doc.servicePct = this.value; renderPreview(); });
    $("#deliveryCharge").addEventListener("input", function () { doc.delivery = this.value; renderPreview(); });

    // actions
    $("#printBtn").addEventListener("click", printDoc);
    $("#clearBtn").addEventListener("click", function () {
      if (!doc.items.length || confirm("Clear all items on this document?")) { doc.items = []; doc.number = autoNumber(); $("#docNumber").value = doc.number; renderItems(); }
    });

    // settings
    $("#setCountry").addEventListener("change", function () { applyCountry(this.value); });
    $("#saveSettings").addEventListener("click", readSettingsForm);

    // profile
    $("#saveProfile").addEventListener("click", readProfileForm);
    $("#pfLogo").addEventListener("change", function (e) {
      var f = e.target.files[0]; if (!f) return;
      if (f.size > 500 * 1024) { toast("Logo too big (max 500 KB)"); return; }
      var rd = new FileReader();
      rd.onload = function () { profile.logo = rd.result; saveJSON(LS_PROFILE, profile); syncProfileForm(); renderPreview(); toast("Logo added ✓"); };
      rd.readAsDataURL(f);
    });
    $("#pfLogoClear").addEventListener("click", function () { profile.logo = ""; saveJSON(LS_PROFILE, profile); syncProfileForm(); renderPreview(); });

    // recipe calculator
    $("#rcBody").addEventListener("input", function (e) {
      var i = e.target.dataset.i; if (i == null) return; i = +i;
      if (e.target.classList.contains("rc-name")) recipe[i].name = e.target.value;
      if (e.target.classList.contains("rc-qty")) recipe[i].qty = e.target.value;
      if (e.target.classList.contains("rc-unit")) recipe[i].unit = e.target.value;
      if (e.target.classList.contains("rc-cost")) recipe[i].cost = e.target.value;
      var tr = e.target.closest("tr");
      if (tr) $(".rc-line", tr).textContent = money((+recipe[i].qty || 0) * (+recipe[i].cost || 0));
      calcRecipe();
    });
    $("#rcBody").addEventListener("click", function (e) {
      if (e.target.classList.contains("rc-del")) { recipe.splice(+e.target.dataset.i, 1); renderRcItems(); }
    });
    $("#rcAdd").addEventListener("click", function () { addRcItem("", 1, "", 0); var last = $$("#rcBody .rc-name").pop(); if (last) last.focus(); });
    ["rcOther", "rcYield", "rcYieldUnit", "rcTarget", "rcYourPrice"].forEach(function (id) { $("#" + id).addEventListener("input", calcRecipe); });
    ["rcRaw", "rcPortion", "rcYieldUnit"].forEach(function (id) { $("#" + id).addEventListener("input", calcYieldHelper); });
    $("#rcApplyYield").addEventListener("click", function () { $("#rcYield").value = this.getAttribute("data-pieces") || ""; calcRecipe(); });

    // copy buttons (kiosk command, etc.)
    $$(".cmd-copy").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var el = document.querySelector(btn.getAttribute("data-copy"));
        if (!el) return;
        var text = el.textContent.trim();
        function done() {
          var old = btn.getAttribute("data-label") || "Copy";
          btn.classList.add("copied"); btn.textContent = "Copied ✓";
          setTimeout(function () { btn.classList.remove("copied"); btn.textContent = old; }, 1500);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
        } else { fallbackCopy(text); done(); }
      });
    });
  }

  /* ---------------- Init ---------------- */
  function init() {
    fillCountrySelect();
    syncSettingsForm();
    syncProfileForm();
    $("#docNumber").value = doc.number;
    $("#docDate").value = doc.date;
    bind();
    // seed a couple of demo rows so the preview isn't empty on first load
    addItem("Chicken Biryani", 2, 25);
    addItem("Fresh Lime Soda", 2, 8);
    // seed a realistic recipe example (5 kg biryani batch -> 20 plates)
    $("#rcName").value = "Chicken Biryani — 5 kg batch";
    $("#rcOther").value = "10";
    $("#rcYield").value = "20";
    addRcItem("Chicken", 2, "kg", 20);
    addRcItem("Rice", 3, "kg", 5);
    addRcItem("Oil, spices & extras", 1, "set", 15);
    $("#year").textContent = new Date().getFullYear();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
