/* ==========================================================================
   도토리랩 — 국민연금 추납(추가납부) 손익
   추납보험료 = 신청월 기준소득월액 × 납부기한월 보험료율 × 개월 수
   월 연금 증가 ≈ 1.29 × (A값 + B값) × 개월 수 ÷ 240 ÷ 12   (가입 10년 이상)
   - 2026년 A값 3,193,511원 · 보험료율 9.5%(2027년 10.0%)
   - A값은 위 계산기의 A값 입력을 그대로 쓴다.
   ========================================================================== */
(function () {
  "use strict";

  function $(id) {
    return document.getElementById(id);
  }
  function num(el, d) {
    var v = parseFloat(String((el && el.value) || "").replace(/[^0-9.]/g, ""));
    return isFinite(v) ? v : d;
  }
  function won(n) {
    if (!isFinite(n)) return "—";
    return Math.round(n).toLocaleString("ko-KR") + "원";
  }
  function yearsLabel(months) {
    if (!isFinite(months) || months <= 0) return "—";
    var y = Math.floor(months / 12);
    var m = Math.round(months % 12);
    return (y ? y + "년 " : "") + (m || !y ? m + "개월" : "").trim();
  }

  function init() {
    var card = $("pn-extra-card");
    if (!card) return;
    var income = $("pn-extra-income");
    var monthsIn = $("pn-extra-months");
    var rateGroup = $("pn-extra-rate");
    var out = {
      pay: $("pn-extra-pay"),
      monthly: $("pn-extra-monthly"),
      back: $("pn-extra-back"),
      twenty: $("pn-extra-twenty"),
      note: $("pn-extra-note"),
      table: $("pn-extra-table"),
    };

    function rate() {
      var b = rateGroup ? rateGroup.querySelector('button[data-value][aria-pressed="true"]') : null;
      return b ? Number(b.getAttribute("data-value")) : 9.5;
    }

    function paint() {
      var a = num($("pn-a"), 3193511) || 3193511;
      var b = Math.max(0, num(income, 3000000));
      var m = Math.max(0, Math.min(119, Math.round(num(monthsIn, 24))));
      var rt = rate() / 100;

      var cost = b * rt * m;
      var monthly = m > 0 ? (1.29 * (a + b) * m) / 240 / 12 : 0;
      var back = monthly > 0 ? cost / monthly : Infinity;

      if (out.pay) out.pay.textContent = won(cost);
      if (out.monthly) out.monthly.textContent = won(monthly);
      if (out.back) out.back.textContent = yearsLabel(back);
      if (out.twenty) out.twenty.textContent = won(monthly * 12 * 20 - cost);

      if (out.note) {
        out.note.textContent =
          "기준소득월액 " +
          won(b) +
          "으로 " +
          m +
          "개월을 추납하면 " +
          won(cost) +
          "을 내고, 연금은 매달 " +
          won(monthly) +
          " 늘어납니다. 20년 받으면 낸 돈보다 " +
          won(monthly * 12 * 20 - cost) +
          " 많습니다(물가·세금 제외, 2026년 A값 기준 어림).";
      }

      if (out.table) {
        out.table.innerHTML = [12, 24, 36, 60, 119]
          .filter(function (mm) {
            return mm <= 119;
          })
          .map(function (mm) {
            var c = b * rt * mm;
            var inc = (1.29 * (a + b) * mm) / 240 / 12;
            return (
              "<tr><th scope=\"row\">" +
              mm +
              "개월</th><td>" +
              won(c) +
              "</td><td>" +
              won(inc) +
              "</td><td>" +
              yearsLabel(inc > 0 ? c / inc : Infinity) +
              "</td></tr>"
            );
          })
          .join("");
      }
    }

    [income, monthsIn].forEach(function (el) {
      if (!el) return;
      el.addEventListener("input", paint);
      el.addEventListener("change", paint);
    });
    var aInput = $("pn-a");
    if (aInput) {
      aInput.addEventListener("input", function () {
        setTimeout(paint, 40);
      });
      aInput.addEventListener("change", function () {
        setTimeout(paint, 40);
      });
    }
    if (rateGroup) {
      rateGroup.addEventListener("click", function (e) {
        if (e.target.closest && e.target.closest("button[data-value]")) setTimeout(paint, 30);
      });
    }
    paint();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
