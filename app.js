/* Rawqan site logic: config-driven prices, window-size rows, order form -> Google Apps Script. */
(function () {
  "use strict";
  var CFG = window.RAWQAN_CONFIG || {};
  var P = CFG.PRICING || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fmt = function (n) { return Math.round(n).toLocaleString("en-US") + " " + (P.currency || "ج.م"); };
  var FRAMES = ["ألوميتال سحاب", "ألوميتال بيفتح", "خشب", "مش متأكد"];
  var ROOMS = ["أوضة نوم", "صالة", "مطبخ", "حمام", "أخرى"];

  /* ---------- nav ---------- */
  var menuBtn = $(".menu-btn"), nav = $(".nav");
  menuBtn.addEventListener("click", function () {
    menuBtn.setAttribute("aria-expanded", nav.classList.toggle("open"));
  });
  $$(".nav a").forEach(function (a) { a.addEventListener("click", function () { nav.classList.remove("open"); }); });

  /* ---------- source tracking (?src=fb / group / wa) ---------- */
  var SOURCE = (function () {
    var q = new URLSearchParams(location.search);
    var raw = (q.get("src") || q.get("utm_source") || "").toLowerCase();
    var map = { fb: "Facebook", facebook: "Facebook", ig: "Instagram", group: "Groups", groups: "Groups", wa: "WhatsApp", whatsapp: "WhatsApp" };
    if (raw) sessionStorage.setItem("rq_src", JSON.stringify({ source: map[raw] || raw, campaign: q.get("utm_campaign") || "" }));
    var s = sessionStorage.getItem("rq_src");
    return s ? JSON.parse(s) : { source: "Website", campaign: "" };
  })();

  /* ---------- WhatsApp ---------- */
  function waLink(text) {
    return CFG.WHATSAPP_NUMBER ? "https://wa.me/" + CFG.WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text) : null;
  }
  var wf = $("#waFloat"), fl = waLink("أهلاً، عايز أستفسر عن سلك الناموس المغناطيسي من روقان");
  if (fl) { wf.href = fl; wf.hidden = false; }

  /* ---------- prices & static text ---------- */
  function earlyActive() {
    var today = new Date().toISOString().slice(0, 10);
    return !P.earlyUntil || today <= P.earlyUntil;
  }
  function unitPrice(count) {
    if (!earlyActive()) return P.regular;
    return count >= (P.multiFrom || 2) ? P.earlyMulti : P.early;
  }
  $("#pEarly").textContent = fmt(P.early);
  $("#pMulti").textContent = fmt(P.earlyMulti);
  $("#pMultiFrom").textContent = P.multiFrom || 2;
  $("#pRegular").textContent = fmt(P.regular);
  $("#pDeposit").textContent = fmt(P.deposit);
  $("#depTxt").textContent = fmt(P.deposit);
  $("#pUntil").textContent = earlyActive()
    ? "العرض ساري لحد " + P.earlyUntil + "."
    : "عرض الشتاء انتهى، والسعر الحالي " + fmt(P.regular) + " للشباك.";
  $$("[data-cfg]").forEach(function (el) { el.textContent = P[el.dataset.cfg] || ""; });
  $$("[data-area]").forEach(function (el) { el.textContent = "نخدم حالياً: " + (CFG.SERVICE_AREA || ""); });

  /* ---------- window rows ---------- */
  var rowsBox = $("#winRows"), max = CFG.MAX_WINDOWS || 10, KM = CFG.KIT_MAX || {};
  var opts = function (list) { return list.map(function (v) { return "<option>" + v + "</option>"; }).join(""); };
  function addRow() {
    if ($$(".win-row", rowsBox).length >= max) return;
    var d = document.createElement("div");
    d.className = "win-row";
    d.innerHTML =
      '<label>العرض (سم)<input name="w" inputmode="numeric" placeholder="120"></label>' +
      '<label>الارتفاع (سم)<input name="h" inputmode="numeric" placeholder="140"></label>' +
      '<label>نوع الإطار<select name="frame"><option value="">اختار…</option>' + opts(FRAMES) + "</select></label>" +
      '<label>المكان<select name="room">' + opts(ROOMS) + "</select></label>" +
      '<button type="button" class="x" aria-label="حذف الشباك">×</button>' +
      '<p class="warn" hidden></p>';
    rowsBox.appendChild(d);
    d.querySelector(".x").addEventListener("click", function () {
      if ($$(".win-row", rowsBox).length > 1) { d.remove(); update(); }
    });
    $("#addWin").hidden = $$(".win-row", rowsBox).length >= max;
    update();
  }
  $("#addWin").addEventListener("click", addRow);

  var toNum = function (v) {
    v = String(v || "").replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[^\d.]/g, "");
    var n = parseFloat(v); return isFinite(n) ? Math.round(n) : 0;
  };
  function readWindows() {
    return $$(".win-row", rowsBox).map(function (r) {
      var w = toNum(r.querySelector("[name=w]").value), h = toNum(r.querySelector("[name=h]").value);
      var fits = !(KM.width && KM.height) ? true : ((w <= KM.width && h <= KM.height) || (w <= KM.height && h <= KM.width));
      return { el: r, width: w, height: h, frame: r.querySelector("[name=frame]").value, room: r.querySelector("[name=room]").value, fits: fits };
    });
  }

  function update() {
    var wins = readWindows(), filled = wins.filter(function (x) { return x.width && x.height; });
    wins.forEach(function (x) {
      var warn = x.el.querySelector(".warn");
      warn.hidden = !(x.width && x.height && !x.fits);
      warn.textContent = "المقاس ده أكبر من الطقم القياسي (" + KM.width + "×" + KM.height + " سم). هنراجعه معاك قبل أي دفع.";
    });
    var n = filled.length, unit = unitPrice(n), total = unit * n;
    $("#summary").innerHTML = n
      ? "عدد الشبابيك: <b>" + n + "</b> — سعر الشباك: <b>" + fmt(unit) + "</b> — الإجمالي: <b>" + fmt(total) + "</b>" +
        (earlyActive() ? " (سعر عرض الشتاء)" : "") + "<br><span class='small'>العربون " + fmt(P.deposit) + " بيتخصم من الإجمالي عند الاستلام.</span>"
      : "اكتب مقاس شباك واحد على الأقل عشان يظهر الإجمالي.";
    return { wins: filled, unit: unit, total: total };
  }
  rowsBox.addEventListener("input", update);
  rowsBox.addEventListener("change", update);
  addRow();

  /* ---------- order form ---------- */
  var form = $("#orderForm"), errBox = $("#formErr"), btn = $("#submitBtn");
  function normPhone(v) {
    v = String(v || "").replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[\s\-()]/g, "");
    return v.replace(/^\+?0{0,2}20(?=1)/, "0");
  }
  function pendingId() {
    var id = sessionStorage.getItem("rq_rid");
    if (!id) {
      var d = new Date(), p = function (n) { return ("0" + n).slice(-2); }, chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", rnd = "";
      var a = new Uint32Array(5); window.crypto.getRandomValues(a);
      for (var i = 0; i < 5; i++) rnd += chars[a[i] % chars.length];
      id = "RQ-" + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + "-" + rnd;
      sessionStorage.setItem("rq_rid", id);
    }
    return id;
  }

  function validate() {
    var f = form.elements, errs = [];
    $$(".bad", form).forEach(function (e) { e.classList.remove("bad"); });
    function bad(el, msg) { el.classList.add("bad"); errs.push(msg); }
    if (f.name.value.trim().length < 2) bad(f.name, "اكتب الاسم");
    var ph = normPhone(f.phone.value);
    if (!/^01[0125]\d{8}$/.test(ph)) bad(f.phone, "رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015");
    if (!f.area.value) bad(f.area, "اختار المنطقة");
    if (!f.housing.value) bad(f.housing, "اختار نوع السكن");
    var wins = readWindows(), any = false;
    wins.forEach(function (x) {
      var wi = x.el.querySelector("[name=w]"), hi = x.el.querySelector("[name=h]"), fr = x.el.querySelector("[name=frame]");
      var touched = x.width || x.height || x.frame;
      if (!touched) return;
      any = true;
      if (x.width < 30 || x.width > 400) bad(wi, "عرض الشباك لازم يكون بين 30 و400 سم");
      if (x.height < 30 || x.height > 400) bad(hi, "ارتفاع الشباك لازم يكون بين 30 و400 سم");
      if (!x.frame) bad(fr, "اختار نوع إطار كل شباك");
    });
    if (!any) bad(wins[0].el.querySelector("[name=w]"), "اكتب مقاس شباك واحد على الأقل");
    if (!f.consent.checked) bad(f.consent, "لازم توافق على التواصل وسياسة الخصوصية");
    return { ok: !errs.length, errs: errs.filter(function (e, i, a) { return a.indexOf(e) === i; }), phone: ph };
  }

  function showSuccess(rid, name, demo) {
    form.hidden = true;
    var s = $("#success"); s.hidden = false;
    $("#ridOut").textContent = rid;
    var link = waLink("أهلاً، أنا " + name + "، ورقم حجزي في روقان: " + rid);
    var wb = $("#waBtn");
    if (link) wb.href = link; else wb.hidden = true;
    $("#demoNote").hidden = !demo;
    s.focus();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    errBox.hidden = true;
    var v = validate();
    if (!v.ok) { errBox.innerHTML = v.errs.join("<br>"); errBox.hidden = false; return; }
    var f = form.elements, rid = pendingId(), calc = update();
    if (f.website.value) { showSuccess(rid, f.name.value.trim(), false); return; } // honeypot
    var payload = {
      requestId: rid, createdAt: new Date().toISOString(),
      name: f.name.value.trim(), phone: v.phone, area: f.area.value, housing: f.housing.value,
      address: f.address.value.trim(), intent: f.intent.value, notes: f.notes.value.trim(),
      windows: calc.wins.map(function (x) { return { width: x.width, height: x.height, frame: x.frame, room: x.room, fits: x.fits }; }),
      unitPrice: calc.unit, total: calc.total, deposit: P.deposit, offer: earlyActive() ? "عرض الشتاء" : "السعر العادي",
      source: SOURCE.source, campaign: SOURCE.campaign, consent: true
    };
    btn.disabled = true; btn.textContent = "جاري الإرسال…";
    var done = function (demo, serverId) {
      if (serverId) rid = serverId;
      sessionStorage.removeItem("rq_rid");
      showSuccess(rid, payload.name, demo);
    };
    var fail = function (msg) {
      btn.disabled = false; btn.textContent = "إرسال الحجز";
      errBox.textContent = msg || "حصلت مشكلة في الإرسال. جرّب تاني، ورقم الحجز هيفضل زي ما هو فمش هيتسجل مرتين.";
      errBox.hidden = false;
    };
    if (!CFG.API_URL) {
      var demo = JSON.parse(localStorage.getItem("rq_demo_orders") || "[]");
      if (!demo.some(function (d) { return d.requestId === rid; })) demo.push(payload);
      localStorage.setItem("rq_demo_orders", JSON.stringify(demo));
      setTimeout(function () { done(true); }, 400);
      return;
    }
    // text/plain avoids a CORS preflight, which Apps Script web apps do not answer.
    fetch(CFG.API_URL, { method: "POST", body: JSON.stringify({ action: "order", order: payload }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok) done(false, res.requestId);
        else fail(res && res.error === "invalid" ? "في بيانات ناقصة أو غير صحيحة." : null);
      })
      .catch(function () { fail(); });
  });
})();
