/* ==========================================================================
   도토리랩 — 중도상환 시뮬레이터 (갚을까, 말까)
   위 대출 계산기의 원금·금리·기간·상환방식에 '추가 상환'을 얹어
   이자 절감액과 중도상환수수료를 비교한다. 납입액은 그대로 두고 기간을 줄인다.
   ========================================================================== */
(function () {
  "use strict";

  var MAN = 10000;

  function $(id) {
    return document.getElementById(id);
  }
  function num(el, d) {
    var v = parseFloat(String((el && el.value) || "").replace(/,/g, ""));
    return isFinite(v) ? v : d;
  }
  function won(n) {
    if (!isFinite(n)) return "—";
    return Math.round(n).toLocaleString("ko-KR") + "원";
  }

  /* 남은 잔액을 같은 방식으로 갚아 나갈 때의 {이자합, 개월}
     - pay > 0  : 원리금균등 — 매달 같은 납입액
     - princi > 0 : 원금균등 — 매달 같은 원금 + 남은 잔액의 이자 */
  function run(balance, monthlyRate, pay, limit, princi) {
    var interest = 0;
    var m = 0;
    var bal = balance;
    if (!princi && pay <= bal * monthlyRate) return { interest: Infinity, months: Infinity };
    while (bal > 0.5 && m < limit) {
      var it = bal * monthlyRate;
      var pr = princi ? princi : pay - it;
      if (pr <= 0) return { interest: Infinity, months: Infinity };
      if (pr > bal) pr = bal;
      bal -= pr;
      interest += it;
      m += 1;
    }
    return { interest: interest, months: m };
  }

  function init() {
    var card = $("prepay-card");
    if (!card || !window.DotoriLoan) return;

    var amount = $("pp-amount");
    var monthIn = $("pp-month");
    var feeRate = $("pp-fee");
    var out = {
      saved: $("pp-saved"),
      fee: $("pp-fee-out"),
      net: $("pp-net"),
      months: $("pp-months"),
      after: $("pp-after"),
      note: $("pp-note"),
      table: $("pp-table-fin"),
    };

    function loanInput() {
      return {
        principalMan: num($("loan-principal"), 30000),
        interestRate: num($("loan-rate"), 4),
        years: num($("loan-years"), 30),
        method: ($("loan-method") || {}).value || "equal",
        graceMonths: num($("loan-grace"), 0),
      };
    }

    function paint() {
      var li = loanInput();
      var res = window.DotoriLoan.compute(li);
      var rows = res.rows || (res.schedule && res.schedule.rows) || [];
      var r = li.interestRate / 100 / 12;

      var isBullet = li.method === "bullet";
      if (!rows.length || (!isBullet && li.method !== "equal" && li.method !== "principal")) {
        ["saved", "fee", "net", "months", "after"].forEach(function (k) {
          if (out[k]) out[k].textContent = "—";
        });
        if (out.table) out.table.innerHTML = "";
        if (out.note)
          out.note.textContent =
            "원리금균등·원금균등·만기일시 상환에서 계산합니다. 체증식은 중도상환 효과가 다르게 나타납니다.";
        return;
      }

      var n = rows.length;
      var m = Math.max(1, Math.min(n - 1, Math.round(num(monthIn, 24))));
      var balAt = rows[m - 1].balance; /* m개월 납입 후 잔액 */
      var x = Math.max(0, Math.min(balAt, num(amount, 5000) * MAN));

      var newBal = balAt - x;
      var saved, afterInterest, cutMonths, pay = 0, princi = 0;
      if (isBullet) {
        /* 만기일시: 기간은 그대로, 갚은 만큼 만기까지의 월 이자가 줄어든다 */
        saved = x * r * (n - m);
        afterInterest = newBal * r * (n - m);
        cutMonths = 0;
      } else {
        /* 남은 기간의 기준 이자 — 같은 방식(같은 납입액·같은 원금)으로 끝까지 갚을 때 */
        princi = li.method === "principal" ? rows[Math.min(n - 1, m)].principal : 0;
        pay = rows[Math.min(n - 1, m)].payment;
        if (princi && princi <= 0) princi = balAt / Math.max(1, n - m);
        var baseRest = run(balAt, r, pay, n + 1, princi);
        var newer = newBal <= 0 ? { interest: 0, months: 0 } : run(newBal, r, pay, n * 2, princi);
        saved = baseRest.interest - newer.interest;
        afterInterest = newer.interest;
        cutMonths = Math.max(0, baseRest.months - newer.months);
      }
      /* 수수료: 3년(36개월) 이내 상환분에 잔여기간 비례 — 36개월이 지나면 0 */
      var fee = m >= 36 ? 0 : x * (num(feeRate, 1.2) / 100) * ((36 - m) / 36);
      var net = saved - fee;

      if (out.saved) out.saved.textContent = won(saved);
      if (out.fee) out.fee.textContent = won(fee);
      if (out.net) {
        out.net.textContent = (net >= 0 ? "+" : "−") + won(Math.abs(net));
        out.net.style.color = net >= 0 ? "var(--blue-dark, #1b64da)" : "var(--navy, #191f28)";
      }
      if (out.months) {
        out.months.textContent = cutMonths ? cutMonths + "개월 단축" : "그대로";
      }
      if (out.after) out.after.textContent = won(afterInterest);

      if (out.note) {
        out.note.textContent =
          m +
          "개월 차에 " +
          won(x) +
          "을 더 갚으면 이자 " +
          won(saved) +
          "이 줄고 수수료는 " +
          won(fee) +
          "입니다. 남는 금액은 " +
          (net >= 0 ? "" : "−") +
          won(Math.abs(net)) +
          " — " +
          (net >= 0 ? "갚는 쪽이 유리합니다." : "지금 갚으면 수수료가 더 큽니다.") +
          (isBullet
            ? " 만기일시는 기간이 줄지 않고 만기 상환액이 " + won(newBal) + "으로 줄며, 만기까지 월 이자가 " + won(x * r) + "씩 줄어듭니다."
            : "");
      }

      if (out.table) {
        var picks = [1000, 3000, 5000, 10000];
        if (out.table.parentNode) {
          out.table.innerHTML = picks
            .filter(function (man) {
              return man * MAN < balAt;
            })
            .map(function (man) {
              var xx = man * MAN;
              var sv;
              if (isBullet) {
                sv = xx * r * (n - m);
              } else {
                var nr = run(balAt - xx, r, pay, n * 2, princi);
                var base = run(balAt, r, pay, n + 1, princi);
                sv = base.interest - nr.interest;
              }
              var fe = m >= 36 ? 0 : xx * (num(feeRate, 1.2) / 100) * ((36 - m) / 36);
              return (
                "<tr><th scope=\"row\">" +
                man.toLocaleString("ko-KR") +
                "만원</th><td>" +
                won(sv) +
                "</td><td>" +
                won(fe) +
                "</td><td>" +
                (sv - fe >= 0 ? "+" : "−") +
                won(Math.abs(sv - fe)) +
                "</td></tr>"
              );
            })
            .join("");
        }
      }
    }

    [amount, monthIn, feeRate].forEach(function (el) {
      if (!el) return;
      el.addEventListener("input", paint);
      el.addEventListener("change", paint);
    });
    ["loan-principal", "loan-rate", "loan-years", "loan-method", "loan-grace"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener("input", paint);
      el.addEventListener("change", paint);
    });
    paint();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
