/* ==========================================================================
   도토리랩 — 실업급여 수급 중 아르바이트(일용근로) 계산
   일한 날은 그날 구직급여가 나오지 않고 소정급여일수에서도 차감된다.
   - 차감 일수 = 일한 일수 (고용보험법 시행규칙 제92조③ 일용근로)
   - 못 받는 금액 = 일한 일수 × 1일 구직급여
   값은 위 계산기(DotoriUnemployment)와 같은 입력에서 다시 계산한다.
   ========================================================================== */
(function () {
  "use strict";

  function $(id) {
    return document.getElementById(id);
  }
  function toNum(v) {
    var n = Number(String(v == null ? "" : v).replace(/[^0-9.]/g, ""));
    return isFinite(n) ? n : 0;
  }
  function won(n) {
    return Math.round(n).toLocaleString("ko-KR") + "원";
  }

  function readMain() {
    var hours = toNum(($("un-hours") || {}).value) || 8;
    var pressed = document.querySelector('[data-segment="un-age"] button[aria-pressed="true"]');
    var ageGroup = pressed ? pressed.getAttribute("data-value") : "under50";
    var insured = (($("un-insured") || {}).value) || "1to3";
    var monthlyMan = toNum(($("un-monthly-pay") || {}).value) || 300;
    var days3m = toNum(($("un-days3m") || {}).value) || 91;

    if (window.DotoriUnemployment) {
      var r = window.DotoriUnemployment.compute({
        hours: hours,
        ageGroup: ageGroup,
        insured: insured,
        monthlyMan: monthlyMan,
        days3m: days3m,
      });
      if (r && r.daily) return { daily: r.daily, days: r.benefitDays };
    }
    /* 계산기를 못 쓰는 상황이면 화면에 찍힌 숫자를 그대로 읽는다 */
    return { daily: toNum(($("un-daily") || {}).textContent), days: toNum(($("un-days") || {}).textContent) };
  }

  function init() {
    var card = $("un-alba-card");
    if (!card) return;
    var daysIn = $("un-alba-days");
    var payIn = $("un-alba-pay");
    var out = {
      lost: $("un-alba-lost"),
      left: $("un-alba-left"),
      total: $("un-alba-total"),
      note: $("un-alba-note"),
    };

    function paint() {
      var main = readMain();
      var daily = main.daily;
      var totalDays = main.days;
      var days = Math.max(0, Math.min(totalDays || 270, Math.round(toNum((daysIn || {}).value))));
      var lost = daily * days;
      var left = Math.max(0, totalDays - days);
      var pay = toNum((payIn || {}).value);

      if (out.lost) out.lost.textContent = won(lost);
      if (out.left) out.left.textContent = left ? left + "일 남음" : "소정급여일수 소진";
      if (out.total) out.total.textContent = won(daily * left);

      if (out.note) {
        var msg =
          days +
          "일을 일하면 그 " +
          days +
          "일은 실업 상태가 아니라 구직급여가 나오지 않고, 소정급여일수에서도 " +
          days +
          "일이 빠집니다. 실업인정일마다 근로 사실과 소득을 신고하세요.";
        if (pay && daily && pay >= daily) {
          msg +=
            " 하루 소득이 구직급여일액(" +
            won(daily) +
            ") 이상이면 그날은 ‘취업’으로 볼 수 있어, 일한 날만 차감되는 것으로 끝나지 않을 수 있습니다.";
        }
        msg += " 신고하지 않으면 부정수급이 됩니다.";
        out.note.textContent = msg;
      }
    }

    [daysIn, payIn].forEach(function (el) {
      if (!el) return;
      el.addEventListener("input", paint);
      el.addEventListener("change", paint);
    });
    ["un-hours", "un-insured", "un-monthly-pay", "un-days3m"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener("input", paint);
      el.addEventListener("change", paint);
    });
    document.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest('[data-segment="un-age"]')) setTimeout(paint, 30);
    });
    paint();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
