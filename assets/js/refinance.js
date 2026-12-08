/* ==========================================================================
   대출 페이지 — 대환(갈아타기) 손익
   - 남은 잔액·기간·기존 금리·새 금리·수수료율·부대비용으로
     월 납입액 차이, 남은 기간 이자 절감, 비용(수수료+부대), 순이익, 손익분기 개월을 계산한다.
   - 중도상환수수료는 금융소비자 보호법의 3년 기준을 따른다:
       수수료 = 갚는 금액 × 요율 × 잔여일수 ÷ 1,095일(3년)   (잔여 3년 초과 시 3년으로 본다)
   ========================================================================== */
(function () {
  "use strict";

  var doc = document;

  function el(id) {
    return doc.getElementById(id);
  }
  function num(id, fallback) {
    var node = el(id);
    if (!node) return fallback;
    var raw = String(node.value == null ? "" : node.value).replace(/[,\s원만%년]/g, "");
    if (raw === "") return fallback;
    var n = Number(raw);
    return isFinite(n) ? n : fallback;
  }
  function comma(n) {
    if (!isFinite(n)) return "—";
    return Math.round(n).toLocaleString("ko-KR");
  }
  function won(n) {
    return comma(n) + "원";
  }
  function manwon(n) {
    return comma(n / 10000) + "만원";
  }

  /* 원리금균등 월 납입액 */
  function pay(balance, ratePct, months) {
    if (months <= 0) return 0;
    var i = ratePct / 1200;
    if (i <= 0) return balance / months;
    return (balance * i) / (1 - Math.pow(1 + i, -months));
  }

  var MIN_DAYS = 1095; /* 3년 */

  function feeOf(balance, feePct, months) {
    var days = Math.min(months * 30.4, MIN_DAYS);
    return Math.round((balance * feePct) / 100 * (days / MIN_DAYS));
  }

  function compute(newRatePct) {
    var balance = Math.max(0, num("refi-balance", 0)) * 10000;
    var years = Math.max(0, num("refi-years", 0));
    var oldRate = Math.max(0, num("refi-old-rate", 0));
    var feePct = Math.max(0, num("refi-fee", 0));
    var extra = Math.max(0, num("refi-cost", 0)) * 10000;
    var months = Math.round(years * 12);
    if (!balance || !months) return null;

    var pOld = pay(balance, oldRate, months);
    var pNew = pay(balance, newRatePct, months);
    var iOld = pOld * months - balance;
    var iNew = pNew * months - balance;
    var saved = iOld - iNew;
    var cost = feeOf(balance, feePct, months) + extra;
    var net = saved - cost;
    var diff = pOld - pNew;
    var breakeven = diff > 0 ? Math.ceil(cost / diff) : null;

    return {
      pOld: pOld,
      pNew: pNew,
      iOld: iOld,
      iNew: iNew,
      saved: saved,
      cost: cost,
      fee: cost - extra,
      extra: extra,
      net: net,
      diff: diff,
      breakeven: breakeven,
    };
  }

  function paintTable() {
    var body = doc.querySelector("#refi-table tbody");
    if (!body) return;
    var base = Math.max(0, num("refi-new-rate", 0));
    var rates = [base - 1, base - 0.5, base, base + 0.5].filter(function (r) {
      return r >= 0;
    });
    var rows = "";
    rates.forEach(function (r) {
      var c = compute(r);
      if (!c) return;
      var tone = c.net > 0 ? "color:#00a86b;font-weight:700" : "color:#8b95a1";
      rows +=
        "<tr" +
        (Math.abs(r - base) < 0.001 ? ' style="background:#f7f9fb"' : "") +
        "><th scope=\"row\" class=\"is-text\">" +
        r.toFixed(2) +
        "%</th><td>" +
        (c.diff > 0 ? "+" : "") +
        comma(c.diff) +
        "원</td><td>" +
        (c.saved > 0 ? "+" : "") +
        comma(c.saved) +
        "원</td><td style=\"" +
        tone +
        "\">" +
        (c.net > 0 ? "+" : "") +
        comma(c.net) +
        "원</td></tr>";
    });
    body.innerHTML = rows;
  }

  function paint() {
    var c = compute(num("refi-new-rate", 0));
    var out = {
      monthly: el("refi-monthly"),
      interest: el("refi-interest"),
      cost: el("refi-cost-out"),
      net: el("refi-net"),
      be: el("refi-breakeven"),
      note: el("refi-note"),
    };

    if (!c) {
      if (out.monthly) out.monthly.textContent = "—";
      if (out.interest) out.interest.textContent = "—";
      if (out.cost) out.cost.textContent = "—";
      if (out.net) out.net.textContent = "—";
      if (out.be) out.be.textContent = "—";
      paintTable();
      return;
    }

    if (out.monthly) {
      out.monthly.textContent =
        comma(c.pOld) + "원 → " + comma(c.pNew) + "원 (" + (c.diff >= 0 ? "−" : "+") + comma(Math.abs(c.diff)) + "원)";
    }
    if (out.interest) {
      out.interest.textContent =
        manwon(c.iOld) + " → " + manwon(c.iNew) + " (" + (c.saved >= 0 ? "−" : "+") + manwon(Math.abs(c.saved)) + ")";
    }
    if (out.cost) {
      out.cost.textContent = manwon(c.cost) + " (수수료 " + manwon(c.fee) + " + 부대 " + manwon(c.extra) + ")";
    }
    if (out.net) {
      out.net.textContent = (c.net >= 0 ? "+" : "−") + manwon(Math.abs(c.net));
      out.net.style.color = c.net >= 0 ? "var(--green)" : "var(--muted)";
    }
    if (out.be) {
      if (c.breakeven === null) {
        out.be.textContent = "월 납입액이 줄지 않아 회수되지 않음";
      } else if (c.breakeven > 360) {
        out.be.textContent = "약 " + comma(c.breakeven) + "개월 (30년 초과)";
      } else {
        out.be.textContent =
          "약 " + comma(c.breakeven) + "개월 ( " + Math.floor(c.breakeven / 12) + "년 " + (c.breakeven % 12) + "개월 )";
      }
    }
    if (out.note) {
      out.note.textContent =
        c.net >= 0
          ? "남은 기간 이자에서 비용을 빼도 " + manwon(c.net) + " 이득입니다. 새 대출 금리가 만기까지 유지되는지, 우대금리 조건(급여이체·자동이체)이 유지되는지 확인하세요."
          : "비용이 이자 절감보다 커서 " + manwon(Math.abs(c.net)) + " 손해입니다. 남은 기간이 짧을수록 수수료 부담 비중이 커지므로, 면제일까지 기다리거나 일부만 갚는 편이 낫습니다.";
    }
    paintTable();
  }

  function init() {
    if (!el("refi-card")) return;
    var ids = ["refi-balance", "refi-years", "refi-old-rate", "refi-new-rate", "refi-fee", "refi-cost"];
    ids.forEach(function (id) {
      var node = el(id);
      if (!node) return;
      node.addEventListener("input", paint);
      node.addEventListener("change", paint);
    });
    paint();
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init);
  else init();
})();
