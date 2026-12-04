/* 2026 실업급여(구직급여) — 페이지 연결 */
(function () {
  "use strict";
  var UI = window.DotoriUI;
  var Core = window.DotoriCore;
  var K = window.DotoriKit;
  var Un = window.DotoriUnemployment;
  if (!UI || !Core || !Un) return;

  function init() {
    var el = {
      hours: document.getElementById("un-hours"),
      ageGroup: document.querySelector('[data-segment="un-age"]'),
      insured: document.getElementById("un-insured"),
      monthly: document.getElementById("un-monthly-pay"),
      days3m: document.getElementById("un-days3m"),
      warnings: document.getElementById("un-warnings"),
      table: document.getElementById("un-wage-table")
    };
    if (!el.hours) return;

    function readInput() {
      return {
        hours: UI.toNumber(el.hours, 8),
        ageGroup: UI.segmentValue(el.ageGroup) || "under50",
        insured: el.insured.value,
        monthlyMan: UI.toNumber(el.monthly, 300),
        days3m: UI.toNumber(el.days3m, 91)
      };
    }

    function render() {
      var r = Un.compute(readInput());

      UI.countTo("un-daily", r.daily, Core.comma);
      var badge = { cap: "상한액 적용", floor: "하한액 적용", normal: "평균임금 60% 적용" };
      UI.setText("un-badge", badge[r.applied] || "");
      UI.setText(
        "un-sub",
        r.ageLabel + " · " + r.insuredLabel + " · 소정급여일수 " + r.benefitDays + "일"
      );
      UI.setText("un-pill", "1일 평균임금 " + Core.won(r.dailyAvg) + " × 60%");

      UI.setText("un-avg", Core.won(r.dailyAvg));
      UI.setText("un-candidate", Core.won(r.candidate));
      UI.setText("un-floor", Core.won(r.floor));
      UI.setText("un-cap", Core.won(r.cap));
      UI.setText("un-days", r.benefitDays + "일");
      UI.setText("un-total", Core.won(r.total));
      UI.setText("un-monthly", Core.won(r.monthly));
      UI.setText("un-early", Core.won(r.earlyReemployment));

      if (el.warnings) {
        el.warnings.innerHTML = r.warnings
          .map(function (w) {
            return (
              '<div class="notice notice--warn"><span class="notice__icon" aria-hidden="true">!</span><span>' +
              w +
              "</span></div>"
            );
          })
          .join("");
      }

      renderWhy(r);

      if (window.DotoriNotifyResize) window.DotoriNotifyResize();
    }

    /* K0-4 산출 근거 — 공식 → 대입 → 결과 */
    function renderWhy(r) {
      if (!K) return;
      var box = document.getElementById("un-why");
      if (!box) return;
      var applied = { cap: "상한액 적용", floor: "하한액 적용", normal: "평균임금 60% 적용" }[r.applied] || "";
      var steps = [
        {
          label: "1일 평균임금",
          expr: "(월 임금 " + Core.comma(r.monthlyMan) + "만원 × 3개월) ÷ " + r.days3m + "일",
          value: Core.won(r.dailyAvg)
        },
        {
          label: "평균임금의 60%",
          expr: "1일 평균임금 × 60%",
          value: Core.won(r.candidate)
        },
        {
          label: "하한·상한 적용",
          expr: "하한 " + Core.won(r.floor) + " · 상한 " + Core.won(r.cap) + " → " + applied,
          value: Core.won(r.daily)
        },
        {
          label: "소정급여일수",
          expr: r.ageLabel + " · " + r.insuredLabel,
          value: r.benefitDays + "일"
        },
        {
          label: "총 수령액 (세전)",
          expr: "1일 구직급여 " + Core.won(r.daily) + " × " + r.benefitDays + "일",
          value: Core.won(r.total)
        }
      ];
      box.innerHTML = K.why(steps, { note: "2026년 12월 시행령 기준. 주 6일 지급·상한 연동 개편안은 법령 개정 전이라 반영하지 않았습니다." });
    }

    function renderTable() {
      if (!el.table) return;
      var hours = UI.toNumber(el.hours, 8);
      var rows = Un.byMonthlyWage([216, 250, 300, 350, 400, 500]).map(function (row) {
        /* 표는 8시간 기준 엔진 결과를 소정근로시간에 맞춰 다시 계산 */
        var calc = Un.dailyBenefit(row.dailyAvg, hours);
        return {
          monthlyMan: row.monthlyMan,
          dailyAvg: row.dailyAvg,
          daily: calc.amount,
          applied: calc.applied
        };
      });
      el.table.innerHTML = rows
        .map(function (row) {
          var tag =
            row.applied === "floor" ? "하한" : row.applied === "cap" ? "상한" : "60%";
          return (
            "<tr><th scope=\"row\">" +
            row.monthlyMan +
            "만원</th><td>" +
            Core.won(row.dailyAvg) +
            "</td><td class=\"is-best\">" +
            Core.won(row.daily) +
            "</td><td class=\"is-center\">" +
            tag +
            "</td><td>" +
            Core.won(row.daily * 30) +
            "</td></tr>"
          );
        })
        .join("");
    }

    if (el.ageGroup) UI.bindSegment(el.ageGroup, render);
    [el.hours, el.monthly, el.days3m].forEach(function (node) {
      node.addEventListener("change", function () {
        render();
        renderTable();
      });
    });
    if (el.insured) {
      el.insured.addEventListener("change", render);
    }
    UI.onInput([el.monthly, el.days3m], function () {
      render();
      renderTable();
    }, 100);

    render();
    renderTable();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
