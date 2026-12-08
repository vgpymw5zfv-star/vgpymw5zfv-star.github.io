/* ==========================================================================
   도토리랩 — 퇴직연금 DB형 vs DC형 비교
   같은 월급·근속에서 제도(DB/DC)와 운용수익률이 퇴직금을 얼마나 바꾸는지 계산한다.
   - DB: 최종 월급 × 근속연수 (1년 = 30일분)
   - DC: 해마다 그 해 월급의 1개월분을 납입하고 연 운용수익률로 굴린 잔액
   값은 브라우저 안에서만 계산한다.
   ========================================================================== */
(function () {
  "use strict";

  function $(id) {
    return document.getElementById(id);
  }
  function num(el, fallback) {
    var v = parseFloat(String(el && el.value || "").replace(/,/g, ""));
    return isFinite(v) ? v : fallback;
  }
  function won(n) {
    if (!isFinite(n)) return "—";
    return Math.round(n).toLocaleString("ko-KR") + "원";
  }
  function pct(v) {
    return (Math.round(v * 100) / 100).toFixed(2).replace(/\.?0+$/, "") + "%";
  }

  /* 연 단위로 굴린다. raise: 매년 임금 인상률, ret: DC 운용수익률 */
  function project(monthly, years, raise, ret) {
    var db = 0;
    var bal = 0;
    var paid = 0;
    var finalWage = monthly;
    for (var y = 0; y < years; y += 1) {
      var wage = monthly * Math.pow(1 + raise, y);
      finalWage = wage;
      paid += wage; // 그 해 납입액 = 월 임금 1개월분(연 임금의 1/12 × 12)
      bal = (bal + wage) * (1 + ret);
    }
    db = finalWage * years;
    return { db: db, dc: bal, paid: paid, gain: bal - paid, finalWage: finalWage };
  }

  function breakEven(monthly, years, raise) {
    var target = project(monthly, years, raise, 0).db;
    var lo = -0.2;
    var hi = 0.6;
    for (var i = 0; i < 80; i += 1) {
      var mid = (lo + hi) / 2;
      var v = project(monthly, years, raise, mid).dc;
      if (v > target) hi = mid;
      else lo = mid;
    }
    return (lo + hi) / 2;
  }

  function init() {
    var wage = $("sevp-wage");
    if (!wage) return;
    var years = $("sevp-years");
    var raise = $("sevp-raise");
    var ret = $("sevp-return");
    var out = {
      db: $("sevp-db"),
      dc: $("sevp-dc"),
      diff: $("sevp-diff"),
      be: $("sevp-be"),
      finalWage: $("sevp-final-wage"),
      paid: $("sevp-paid"),
      gain: $("sevp-gain"),
      note: $("sevp-note"),
      table: $("sevp-table"),
    };

    function paint() {
      var w = Math.max(0, num(wage, 0));
      var n = Math.max(1, Math.min(45, Math.round(num(years, 20))));
      var g = Math.max(-10, Math.min(20, num(raise, 3))) / 100;
      var r = Math.max(-20, Math.min(30, num(ret, 4))) / 100;

      var p = project(w, n, g, r);
      var diff = p.dc - p.db;
      var be = breakEven(w, n, g);

      if (presets) {
        Array.prototype.forEach.call(presets.querySelectorAll("button[data-years]"), function (b) {
          b.setAttribute("aria-pressed", Number(b.getAttribute("data-years")) === n ? "true" : "false");
        });
      }

      if (out.db) out.db.textContent = won(p.db);
      if (out.dc) out.dc.textContent = won(p.dc);
      if (out.diff) {
        out.diff.textContent = (diff >= 0 ? "+" : "−") + won(Math.abs(diff));
        out.diff.style.color = diff >= 0 ? "var(--blue-dark, #1b64da)" : "var(--navy, #191f28)";
      }
      if (out.be) out.be.textContent = w > 0 ? pct(be * 100) : "—";
      if (out.finalWage) out.finalWage.textContent = won(p.finalWage);
      if (out.paid) out.paid.textContent = won(p.paid);
      if (out.gain) out.gain.textContent = won(p.gain);

      if (out.note && w <= 0) {
        out.note.textContent = "현재 월급을 넣으면 두 제도의 차이와 손익분기 수익률이 계산됩니다.";
      } else if (out.note) {
        out.note.textContent =
          "DC형 운용수익률이 연 " + pct(be * 100) + "보다 높으면 DC가, 낮으면 DB가 유리합니다. " +
          "지금 넣은 " + pct(r * 100) + " 기준으로는 " + (diff >= 0 ? "DC가 " : "DB가 ") +
          won(Math.abs(diff)) + " " + (diff >= 0 ? "더 많습니다." : "더 많습니다.");
      }

      if (out.table) {
        var rows = [5, 10, 15, 20, 25, 30];
        out.table.innerHTML = rows
          .map(function (y) {
            var q = project(w, y, g, r);
            var d = q.dc - q.db;
            var mark = y === n ? ' style="font-weight:700;background:var(--bg-soft,#f5f7fa)"' : "";
            return (
              "<tr" + mark + "><th scope=\"row\">" + y + "년</th>" +
              "<td>" + won(q.db) + "</td>" +
              "<td>" + won(q.dc) + "</td>" +
              "<td>" + (d >= 0 ? "+" : "−") + won(Math.abs(d)) + "</td></tr>"
            );
          })
          .join("");
      }
    }

    [wage, years, raise, ret].forEach(function (el) {
      if (!el) return;
      el.addEventListener("input", paint);
      el.addEventListener("change", paint);
    });

    /* 근속연수 빠른 선택 — 5·10·20·30년 */
    var presets = $("sevp-presets");
    if (presets) {
      presets.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-years]");
        if (!b) return;
        Array.prototype.forEach.call(presets.querySelectorAll("button"), function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        if (years) {
          years.value = b.getAttribute("data-years");
          years.dispatchEvent(new Event("input", { bubbles: true }));
        }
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
