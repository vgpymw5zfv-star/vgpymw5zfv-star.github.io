/* ==========================================================================
   예금·적금 페이지 — 목표 금액 역산
   - "세후 만기 N원을 만들려면" 필요한 예치 원금(예금) 또는 월 납입액(적금)을 계산한다.
   - 페이지의 계산 코어(window.DotoriDeposit.calc)를 그대로 쓰므로 세금·복리·절사 규칙이
     본 계산과 100% 같다. (이분 탐색으로 금액을 찾고, 보기 좋은 단위로 올림)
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

  var D = null;

  function state() {
    var type = seg("di-type", "deposit");
    var modeSel = el("di-target-mode");
    var want = modeSel ? modeSel.value : "auto";
    if (want === "deposit" || want === "savings") type = want;
    return {
      want: want,
      type: type,
      compound: seg("di-compound", "simple") === "monthly" ? "monthly" : "simple",
      tax: seg("di-tax", "general"),
      months: Math.max(1, Math.round(num("di-months", 12))),
      rate: Math.max(0, num("di-rate", 3)),
      target: Math.max(0, num("di-target", 0)),
    };
  }

  function maturityFor(st, amount) {
    var r = D.calc({
      type: st.type,
      compound: st.compound,
      months: st.months,
      amount: amount,
      rate: st.rate,
      tax: st.tax,
    });
    return r;
  }

  /* 목표 세후 만기액을 만드는 최소 amount (이분 탐색) */
  function solveAmount(st) {
    var lo = 0;
    var hi = Math.max(1, st.target);
    /* 상한을 늘려가며 목표를 넘는 지점 찾기 */
    var guard = 0;
    while (maturityFor(st, hi).maturity < st.target && guard < 40) {
      hi *= 2;
      guard += 1;
    }
    for (var i = 0; i < 60; i += 1) {
      var mid = (lo + hi) / 2;
      if (maturityFor(st, mid).maturity < st.target) lo = mid;
      else hi = mid;
    }
    return hi;
  }

  function roundUp(value, unit) {
    return Math.ceil(value / unit) * unit;
  }

  function paint() {
    if (!el("di-goal")) return;
    var out = el("di-goal-out");
    var pay = el("di-goal-pay");
    var interest = el("di-goal-interest");
    var note = el("di-goal-note");
    if (!D) {
      if (out) out.textContent = "—";
      return;
    }

    var st = state();
    if (!st.target) {
      if (out) out.textContent = "—";
      if (pay) pay.textContent = "—";
      if (interest) interest.textContent = "—";
      if (note) note.textContent = "목표 금액을 넣으면 필요한 금액을 역산합니다.";
      return;
    }

    /* 페이지가 지금 보여 주는 만기 수령액 — 이보다 목표가 작으면 역산할 것이 없다 */
    var shownNode = el("di-maturity");
    var shown = shownNode ? Number(String(shownNode.textContent || "").replace(/[^0-9]/g, "")) : 0;
    if (st.want === "auto" && shown >= st.target) {
      if (out) out.textContent = "0원";
      if (pay) pay.textContent = "—";
      if (interest) interest.textContent = "—";
      if (note) {
        note.textContent =
          "지금 조건의 만기 수령액(" + won(shown) + ")이 이미 목표를 넘습니다. 목표를 더 크게 잡거나 기간을 줄여 보세요.";
      }
      return;
    }

    var need = solveAmount(st);
    var unit = st.type === "savings" ? 1000 : 10000;
    need = roundUp(need, unit);
    var res = maturityFor(st, need);

    if (out) {
      out.textContent = st.type === "savings" ? "매달 " + won(need) : won(need) + " (예치 원금)";
    }
    if (pay) {
      pay.textContent =
        st.type === "savings"
          ? won(res.principal) + " (" + comma(st.months) + "개월)"
          : won(res.principal);
    }
    if (interest) interest.textContent = won(res.net);
    if (note) {
      note.textContent =
        "같은 " + comma(st.months) + "개월·연 " + st.rate + "%·" + (st.compound === "monthly" ? "월복리" : "단리") +
        (st.tax === "none" ? "·비과세" : "·15.4% 과세") +
        " 기준입니다. 만기 수령액 " + won(res.maturity) + "로 목표를 " + won(res.maturity - st.target) + " 넘깁니다.";
    }
  }

  function init() {
    D = window.DotoriDeposit;
    if (!el("di-goal")) return;
    ["di-target", "di-target-mode", "di-months", "di-rate"].forEach(function (id) {
      var n = el(id);
      if (!n) return;
      n.addEventListener("input", paint);
      n.addEventListener("change", paint);
    });
    /* 상품 유형·이자 방식·과세 세그먼트가 바뀌면 다시 */
    ["di-type", "di-compound", "di-tax"].forEach(function (id) {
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
