/* ==========================================================================
   연봉 실수령액 페이지 — 연봉 인상 시뮬레이션
   - 지금 화면의 조건(비과세·부양가족·자녀·원천징수·중소기업 감면·퇴직금 포함)을
     그대로 두고 연봉만 올렸을 때의 월 실수령액을 페이지 코어(DotoriSalary.compute)로 계산한다.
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
    var raw = String(n.value == null ? "" : n.value).replace(/[,\s원만억%]/g, "");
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
    var g = doc.querySelector('[data-segment="' + id + '"]');
    if (!g) return fallback;
    var b = g.querySelector('button[data-value][aria-pressed="true"]');
    return b ? b.getAttribute("data-value") : fallback;
  }

  function baseOpts() {
    var flow = seg("salary-flow", "forward");
    var mode = seg("salary-mode", "annual");
    var severance = seg("salary-severance", "separate");
    var sme = el("salary-sme");
    return {
      mode: flow === "reverse" ? "monthly" : mode === "monthly" ? "monthly" : "annual",
      severance: severance === "included" ? "included" : "separate",
      annualMan: num("salary-amount", 4000),
      monthlyMan: num("salary-amount", 0),
      nonTaxableWon: num("salary-nontax", 0),
      dependents: num("salary-dependents", 1),
      children: num("salary-children", 0),
      withholding: Number(seg("salary-withhold", "100")),
      sme: !!(sme && sme.checked),
      flow: flow,
    };
  }

  function netOf(S, opts, annualMan) {
    /* 연봉 기준으로 다시 계산 (월급 모드여도 연봉으로 환산해 비교) */
    var o = Object.assign({}, opts, { mode: "annual", annualMan: annualMan });
    var r = S.compute(o);
    return r;
  }

  /* 자동으로 채운 목표 연봉 — 연봉 프리셋·입력으로 현재 연봉이 바뀌면 함께 따라간다.
     사용자가 목표 연봉을 직접 고치면 null 로 풀려 그 값을 존중한다. */
  var autoTargetMan = null;

  function paint(source) {
    if (!el("salary-raise")) return;
    var S = window.DotoriSalary;
    var out = {
      now: el("salary-raise-now"),
      after: el("salary-raise-after"),
      diff: el("salary-raise-diff"),
      year: el("salary-raise-year"),
      note: el("salary-raise-note"),
    };
    if (!S) {
      if (out.now) out.now.textContent = "—";
      return;
    }

    var opts = baseOpts();
    if (opts.flow === "reverse") {
      /* 역산 모드의 입력은 월 실수령액(원)이라 연봉 인상 비교의 기준이 아니다 */
      ["now", "after", "diff", "year"].forEach(function (k) {
        if (out[k]) out[k].textContent = "—";
      });
      if (out.note) out.note.textContent = "실수령→연봉 역산 모드에서는 인상 시뮬레이션을 계산하지 않습니다. 연봉 입력 모드로 바꾸면 계산됩니다.";
      return;
    }
    /* 현재 연봉(만원) — 월급 모드에서는 화면 값을 연봉으로 환산 */
    var currentMan;
    if (opts.mode === "monthly") {
      currentMan = num("salary-amount", 0) * 12;
    } else {
      currentMan = num("salary-amount", 0);
    }
    if (!currentMan || currentMan <= 0) {
      if (out.now) out.now.textContent = "—";
      if (out.after) out.after.textContent = "—";
      if (out.diff) out.diff.textContent = "—";
      if (out.year) out.year.textContent = "—";
      if (out.note) out.note.textContent = "연봉(또는 월급)을 넣으면 인상 시뮬레이션이 계산됩니다.";
      return;
    }

    var targetEl = el("salary-raise-target");
    var rateEl = el("salary-raise-rate");
    var targetMan = num("salary-raise-target", 0);
    var rate = num("salary-raise-rate", 5);
    /* 처음 화면의 목표(현재 연봉 × (1+인상률))는 자동값으로 본다 */
    if (source !== "target" && autoTargetMan === null && targetMan > 0 &&
        targetMan === Math.round(currentMan * (1 + rate / 100))) {
      autoTargetMan = targetMan;
    }
    if (source === "rate") {
      /* 인상률을 고치면 목표 연봉을 그 비율로 다시 채운다 (목표가 인상률을 덮지 않게) */
      targetMan = Math.round(currentMan * (1 + rate / 100));
      autoTargetMan = targetMan;
      if (targetEl) targetEl.value = String(targetMan);
    } else if (source === "target") {
      autoTargetMan = null;
      if (rateEl && targetMan > 0) {
        rateEl.value = String(Math.round((targetMan / currentMan - 1) * 1000) / 10);
      }
    } else if (targetMan > 0 && (targetMan <= currentMan || targetMan === autoTargetMan)) {
      /* 연봉 프리셋·입력으로 현재 연봉이 목표 이상이 되면 인상분이 음수가 되지 않게
         목표를 현재 연봉 × (1 + 인상률)로 올린다. 자동값이던 목표도 같은 비율로 따라간다. */
      targetMan = Math.round(currentMan * (1 + rate / 100));
      autoTargetMan = targetMan;
      if (targetEl) targetEl.value = String(targetMan);
    }
    var nextMan = targetMan && targetMan > 0 ? targetMan : Math.round(currentMan * (1 + rate / 100));

    var now = netOf(S, opts, currentMan);
    var next = netOf(S, opts, nextMan);

    var diff = next.net - now.net;
    if (out.now) out.now.textContent = won(now.net);
    if (out.after) out.after.textContent = won(next.net) + " (" + comma(nextMan) + "만)";
    if (out.diff) {
      out.diff.textContent = (diff >= 0 ? "+" : "") + won(diff);
      out.diff.style.color = diff >= 0 ? "var(--green)" : "var(--muted)";
    }
    if (out.year) out.year.textContent = (diff >= 0 ? "+" : "") + won(diff * 12);
    if (out.note) {
      var gross = (nextMan - currentMan) * 10000 / 12;
      out.note.textContent =
        "연봉 " + comma(currentMan) + "만 → " + comma(nextMan) + "만(" + (gross >= 0 ? "+" : "") + comma(gross) +
        "원/월)일 때 월 실수령은 " + (diff >= 0 ? "+" : "") + won(diff) + "입니다. 세금·보험료 구간이 바뀌면 증가분이 조금 줄어듭니다.";
    }
  }

  function init() {
    if (!el("salary-raise") || !window.DotoriSalary) return;
    ["salary-raise-rate", "salary-raise-target", "salary-amount", "salary-nontax", "salary-dependents", "salary-children"].forEach(function (id) {
      var n = el(id);
      if (!n) return;
      var source = id === "salary-raise-rate" ? "rate" : id === "salary-raise-target" ? "target" : "base";
      n.addEventListener("input", function () { paint(source); });
      n.addEventListener("change", function () { paint(source); });
    });
    ["salary-flow", "salary-mode", "salary-severance", "salary-withhold"].forEach(function (id) {
      var g = doc.querySelector('[data-segment="' + id + '"]');
      if (!g) return;
      g.addEventListener("click", function () { paint("base"); });
    });
    if (el("salary-sme")) el("salary-sme").addEventListener("change", function () { paint("base"); });
    doc.addEventListener("dotori:mode", function () { paint("base"); });
    paint();
    window.setTimeout(paint, 350);
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init);
  else init();
})();
