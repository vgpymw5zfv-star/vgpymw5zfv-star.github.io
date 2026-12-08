/* ==========================================================================
   최저임금·주휴수당 페이지 — "받고 싶은 월급" 역산
   - 지금 근무 조건(1일 시간·주 근무일수·최저임금 연도·주휴 발생 여부)을 그대로 두고
     목표 월급(세전)을 만드는 시급을 찾는다. 페이지 코어(DotoriMinWage.calc)를 쓰므로
     주휴 계산·월 환산(209시간) 규칙이 본 계산과 같다.
   ========================================================================== */
(function () {
  "use strict";

  var doc = document;

  function el(id) {
    return doc.getElementById(id);
  }
  function num(id, fallback) {
    var n = el(id);
    if (!n) return fallback;
    var raw = String(n.value == null ? "" : n.value).replace(/[,\s원개월년%]/g, "");
    if (raw === "") return fallback;
    var v = Number(raw);
    return isFinite(v) ? v : fallback;
  }
  function comma(v) {
    if (!isFinite(v)) return "—";
    return Math.round(v).toLocaleString("ko-KR");
  }
  function won(v) {
    return comma(v) + "원";
  }
  function seg(id, fallback) {
    var g = el(id) || doc.querySelector('[data-segment="' + id + '"]');
    if (!g) return fallback;
    var b = g.querySelector('button[data-value][aria-pressed="true"]');
    return b ? b.getAttribute("data-value") : fallback;
  }

  function state() {
    var yearBtn = doc.querySelector("#mw-year button[aria-pressed='true']") || doc.querySelector('[data-segment="mw-year"] button[aria-pressed="true"]');
    var attendBtn = doc.querySelector("#mw-attend button[aria-pressed='true']") || doc.querySelector('[data-segment="mw-attend"] button[aria-pressed="true"]');
    return {
      year: yearBtn ? yearBtn.getAttribute("data-value") : "2026",
      dayHours: num("mw-day", 8),
      days: num("mw-days", 5),
      attend: attendBtn ? attendBtn.getAttribute("data-value") !== "absent" : true,
      target: Math.max(0, num("mw-target", 0)),
    };
  }

  function monthlyAt(M, rate) {
    return M.calc({
      year: state().year,
      dayHours: state().dayHours,
      days: state().days,
      rate: rate,
      attend: state().attend,
      mode: "hourly",
    });
  }

  function paint() {
    if (!el("mw-goal")) return;
    var M = window.DotoriMinWage;
    var out = el("mw-goal-rate");
    var week = el("mw-goal-week");
    var vs = el("mw-goal-vs");
    var note = el("mw-goal-note");

    if (!M) {
      if (out) out.textContent = "—";
      return;
    }

    var st = state();
    if (!st.target) {
      if (out) out.textContent = "—";
      if (week) week.textContent = "—";
      if (vs) vs.textContent = "—";
      if (note) note.textContent = "목표 월급을 넣으면 필요한 시급을 계산합니다.";
      return;
    }

    /* 이분 탐색 — 시급 → 월급은 단조 증가 */
    var lo = 0;
    var hi = Math.max(20000, st.target / 100);
    var guard = 0;
    while (monthlyAt(M, hi).monthlyPay < st.target && guard < 40) {
      hi *= 2;
      guard += 1;
    }
    for (var i = 0; i < 60; i += 1) {
      var mid = (lo + hi) / 2;
      if (monthlyAt(M, mid).monthlyPay < st.target) lo = mid;
      else hi = mid;
    }
    var rate = Math.ceil(hi / 10) * 10; /* 10원 단위 올림 */
    var r = monthlyAt(M, rate);

    if (out) out.textContent = won(rate) + " / 시간";
    if (week) week.textContent = won(r.weeklyPay) + " (" + comma(r.weeklyHours) + "시간 소정 + 주휴 " + comma(r.holidayHours) + "시간)";
    if (vs) {
      var pct = r.minHourly > 0 ? (rate / r.minHourly) * 100 : 0;
      vs.textContent =
        (pct >= 100 ? "+" : "") + (pct - 100).toFixed(1) + "% (" + String(r.year) + "년 최저 " + won(r.minHourly) + ")";
    }
    if (note) {
      note.textContent =
        "1일 " + comma(st.dayHours) + "시간 · 주 " + comma(st.days) + "일 근무 기준입니다. 월급은 주휴를 포함한 " +
        comma(Math.round(r.monthlyHours)) + "시간 환산이고, 실제 급여는 세금·4대보험에 따라 달라집니다.";
    }
  }

  function init() {
    if (!el("mw-goal")) return;
    var t = el("mw-target");
    if (t) {
      t.addEventListener("input", paint);
      t.addEventListener("change", paint);
    }
    ["mw-day", "mw-days"].forEach(function (id) {
      var n = el(id);
      if (!n) return;
      n.addEventListener("input", paint);
      n.addEventListener("change", paint);
    });
    ["mw-year", "mw-attend"].forEach(function (id) {
      var g = el(id);
      if (!g) return;
      g.addEventListener("click", function () {
        window.setTimeout(paint, 60);
      });
    });
    doc.addEventListener("dotori:mode", paint);
    paint();
    window.setTimeout(paint, 300);
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init);
  else init();
})();
