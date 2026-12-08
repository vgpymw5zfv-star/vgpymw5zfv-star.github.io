/* 프리랜서 원천징수 계산기 — 페이지 연결
   - 사업소득 3.3%(현행) / 2.2%(2027 개편) · 기타소득 8.8% 전환
   - 같은 지급액에서 3.3%와 2.2%를 나란히 비교
   - 세전 → 실수령, 받을 금액 → 세전 역산
   - 연간 수입·업종 경비율로 5월 종합소득세 간이 추정(두 세율 동시)
*/
(function () {
  "use strict";

  var F = window.DotoriFreelance;
  var UI = window.DotoriUI;
  if (!F || !UI) return;

  function $id(id) {
    return document.getElementById(id);
  }

  function setText(el, value) {
    if (!el) return;
    var next = String(value);
    if (el.textContent !== next) el.textContent = next;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-1000px";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error("copy failed"));
      } catch (err) {
        reject(err);
      }
    });
  }

  function flash(btn, text) {
    if (!btn) return;
    var label = btn.getAttribute("data-label") || btn.textContent;
    btn.setAttribute("data-label", label);
    btn.textContent = text;
    btn.classList.add("is-copied");
    window.clearTimeout(btn._timer);
    btn._timer = window.setTimeout(function () {
      btn.textContent = label;
      btn.classList.remove("is-copied");
    }, 1600);
  }

  function init() {
    var el = {
      type: $id("ft-type"),
      year: $id("ft-year"),
      yearWrap: $id("ft-year-wrap"),
      mode: $id("ft-mode"),
      amount: $id("ft-amount"),
      amountLabel: $id("ft-amount-label"),
      amountHelp: $id("ft-amount-help"),
      quick: $id("ft-quick"),
      reset: $id("ft-reset"),
      copy: $id("ft-copy"),
      status: $id("ft-status"),
      resultLabel: $id("ft-result-label"),
      value: $id("ft-value"),
      sub: $id("ft-sub"),
      gross: $id("ft-gross"),
      expenseRow: $id("ft-expense-row"),
      expense: $id("ft-expense"),
      incomeRow: $id("ft-income-row"),
      income: $id("ft-income"),
      taxRate: $id("ft-tax-rate"),
      tax: $id("ft-tax"),
      local: $id("ft-local"),
      withheld: $id("ft-withheld"),
      net: $id("ft-net"),
      rate: $id("ft-rate"),
      roundRow: $id("ft-round-row"),
      round: $id("ft-round"),
      note: $id("ft-note"),
      cmp: $id("ft-cmp"),
      cmpTitle: $id("ft-cmp-title"),
      cmpW33: $id("ft-cmp-w33"),
      cmpN33: $id("ft-cmp-n33"),
      cmpW22: $id("ft-cmp-w22"),
      cmpN22: $id("ft-cmp-n22"),
      cmpDw: $id("ft-cmp-dw"),
      cmpDn: $id("ft-cmp-dn"),
      cmpNote: $id("ft-cmp-note"),
      anGross: $id("ft-an-gross"),
      anJob: $id("ft-an-job"),
      anDeps: $id("ft-an-deps"),
      anDirect: $id("ft-an-direct"),
      anBase: $id("ft-an-base"),
      anOver: $id("ft-an-over"),
      anGrossOut: $id("ft-an-gross-out"),
      anRateOut: $id("ft-an-rate-out"),
      anExpense: $id("ft-an-expense"),
      anIncome: $id("ft-an-income"),
      anDeduction: $id("ft-an-deduction"),
      anTaxable: $id("ft-an-taxable"),
      anTax: $id("ft-an-tax"),
      anCredit: $id("ft-an-credit"),
      anLocal: $id("ft-an-local"),
      anDecided: $id("ft-an-decided"),
      anPrepaid: $id("ft-an-prepaid"),
      anPrepaidNext: $id("ft-an-prepaid-next"),
      anDiff: $id("ft-an-diff"),
      anDiffNext: $id("ft-an-diff-next"),
      anMarginal: $id("ft-an-marginal"),
      anNote: $id("ft-an-note"),
      anGap: $id("ft-an-gap")
    };

    if (!el.amount) return;

    var last = null;
    var lastAnnual = null;

    function typeValue() {
      return (UI.segmentValue(el.type) || "business") === "other" ? "other" : "business";
    }

    function yearValue() {
      return (UI.segmentValue(el.year) || "current") === "next" ? "next" : "current";
    }

    function modeValue() {
      return (UI.segmentValue(el.mode) || "gross") === "net" ? "net" : "gross";
    }

    /* 기타소득 8.8%는 이번 개정 대상이 아니므로 항상 현행 세율 그대로 */
    function taxRate(type, year) {
      if (type !== "business") return F.C.BUSINESS_RATE;
      return year === "next" ? F.C.BUSINESS_RATE_NEXT : F.C.BUSINESS_RATE;
    }

    function anRates() {
      var job = el.anJob ? el.anJob.value : "4";
      if (job === "direct") {
        return {
          base: F.num(el.anBase && el.anBase.value, 58.4),
          over: F.num(el.anOver && el.anOver.value, 41.8)
        };
      }
      var preset = F.JOB_PRESETS[Number(job)] || F.JOB_PRESETS[4];
      return { base: preset.base, over: preset.over };
    }

    function diffText(diff) {
      return diff >= 0 ? "추가 납부 " + F.won(diff) : "환급 " + F.won(-diff);
    }

    function paintAnnual() {
      if (!el.anGross) return;
      var rates = anRates();
      var deps = el.anDeps ? Number(el.anDeps.value) || 1 : 1;
      var gross = F.num(el.anGross.value, 0);
      var pair = F.annualCompare({
        gross: gross,
        baseRate: rates.base,
        overRate: rates.over,
        dependents: deps
      });
      var a = pair.current;
      var b = pair.next;

      if (el.anDirect) el.anDirect.hidden = !(el.anJob && el.anJob.value === "direct");

      setText(el.anGrossOut, gross > 0 ? F.won(a.gross) : "—");
      setText(
        el.anRateOut,
        gross > 0
          ? rates.base.toFixed(1) + "%" + (a.over > 0 ? " + 초과분 " + rates.over.toFixed(1) + "%" : "")
          : "—"
      );
      setText(el.anExpense, gross > 0 ? F.won(a.expense) : "—");
      setText(el.anIncome, gross > 0 ? F.won(a.income) : "—");
      setText(el.anDeduction, gross > 0 ? F.won(a.deduction) : "—");
      setText(el.anTaxable, gross > 0 ? F.won(a.taxable) : "—");
      setText(el.anTax, gross > 0 ? F.won(a.computedTax) : "—");
      setText(el.anCredit, gross > 0 ? "−" + F.won(a.credit) : "—");
      setText(el.anMarginal, gross > 0 ? "한계 " + (a.marginalRate * 100).toFixed(0) + "%" : "—");
      setText(el.anLocal, gross > 0 ? F.won(a.localTax) : "—");
      setText(el.anDecided, gross > 0 ? F.won(a.totalTax) : "—");
      setText(el.anPrepaid, gross > 0 ? F.won(a.prepaid) : "—");
      setText(el.anPrepaidNext, gross > 0 ? F.won(b.prepaid) : "—");
      setText(el.anDiff, gross > 0 ? diffText(a.diff) : "—");
      setText(el.anDiffNext, gross > 0 ? diffText(b.diff) : "—");

      if (gross > 0 && el.anGap) {
        var gap = a.prepaid - b.prepaid;
        el.anGap.hidden = false;
        setText(
          el.anGap,
          "2.2%로 바뀌면 미리 뗀 세금이 " + F.won(gap) + " 줄어, 5월에 " +
            (a.diff < 0 ? "돌려받는 금액이 " + F.won(gap) + " 줄어듭니다" : "더 내는 금액이 " + F.won(gap) + " 늘어납니다") +
            ". 결정세액 " + F.won(a.totalTax) + "은 두 경우 모두 같습니다."
        );
      } else if (el.anGap) {
        el.anGap.hidden = true;
      }

      lastAnnual = gross > 0 ? pair : null;
    }

    function paintCompare(gross) {
      if (!el.cmp) return;
      var isBusiness = typeValue() === "business";
      if (!isBusiness || !(gross > 0)) {
        el.cmp.hidden = true;
        return;
      }
      var c = F.compareRate(gross);
      el.cmp.hidden = false;
      setText(el.cmpW33, F.won(c.current.withheld));
      setText(el.cmpN33, F.won(c.current.net));
      setText(el.cmpW22, F.won(c.next.withheld));
      setText(el.cmpN22, F.won(c.next.net));
      setText(el.cmpDw, "−" + F.won(c.withheldDiff));
      setText(el.cmpDn, "+" + F.won(c.netDiff));
      if (el.cmpTitle) {
        el.cmpTitle.textContent = "같은 " + F.won(gross) + " — 3.3%와 2.2%";
      }
      if (el.cmpNote) {
        setText(
          el.cmpNote,
          "2027년 1월 지급분부터 2.2%(소득세 2% + 지방소득세 0.2%). 이 금액을 1년에 12번 받으면 " +
            F.won(c.year12) + "이 덜 빠지고, 그만큼 5월 종합소득세에서 돌려받을 돈이 줄어듭니다."
        );
      }
    }

    function paint() {
      var type = typeValue();
      var year = type === "business" ? yearValue() : "current";
      var mode = modeValue();
      var rate = taxRate(type, year);
      var input = F.num(el.amount.value, 0);

      if (el.yearWrap) el.yearWrap.hidden = type !== "business";
      /* 기타소득 8.8%에는 세율 선택이 의미가 없으니 현행으로 되돌려 둔다(공유 링크에도 남지 않게) */
      if (type !== "business" && el.year) {
        var curBtn = el.year.querySelector("button[data-value='current']");
        if (curBtn && curBtn.getAttribute("aria-pressed") !== "true") {
          Array.prototype.forEach.call(el.year.querySelectorAll("button[data-value]"), function (b) {
            b.setAttribute("aria-pressed", b === curBtn ? "true" : "false");
          });
        }
      }

      if (el.amountLabel) setText(el.amountLabel, mode === "net" ? "받고 싶은 금액" : "세전 지급액");
      if (el.amountHelp) {
        el.amountHelp.textContent =
          mode === "net"
            ? "통장에 이만큼 들어오게 하려면 계약서에 얼마를 적어야 하는지 계산합니다."
            : "계약서·견적서에 적힌 금액을 그대로 넣으세요.";
      }

      if (!(input > 0)) {
        setText(el.resultLabel, mode === "net" ? "필요한 세전 금액" : "실수령액");
        setText(el.value, "—");
        setText(el.sub, "금액을 넣으면 원천징수와 실수령액을 계산합니다.");
        [el.gross, el.expense, el.income, el.tax, el.local, el.withheld, el.net, el.rate, el.round].forEach(
          function (node) {
            setText(node, "—");
          }
        );
        if (el.roundRow) el.roundRow.hidden = true;
        paintCompare(0);
        last = null;
        return;
      }

      var gross = mode === "net" ? F.solveNet(input, type, rate) : Math.round(input);
      var r = F.calc(gross, type, rate);
      var isOther = type === "other";

      if (isOther) {
        if (el.expenseRow) el.expenseRow.hidden = false;
        if (el.incomeRow) el.incomeRow.hidden = false;
        setText(el.taxRate, "20%");
        setText(
          el.note,
          "일시적 인적용역 기타소득은 지급액의 60%를 필요경비로 인정하고, 남은 40%에 20%를 적용합니다. 기타소득금액이 5만원 이하(지급액 12.5만원 이하)면 0원입니다. 이번 2.2% 개정과는 관계가 없습니다."
        );
      } else {
        if (el.expenseRow) el.expenseRow.hidden = true;
        if (el.incomeRow) el.incomeRow.hidden = true;
        setText(el.taxRate, year === "next" ? "2%" : "3%");
        setText(
          el.note,
          year === "next"
            ? "2027년 1월 1일 이후 지급분부터 소득세 2%와 그 10%인 지방소득세 0.2%를 합쳐 2.2%를 뗍니다. 2026년 12월 2일 국회 본회의를 통과한 개정안이라 공포·시행 절차가 남아 있습니다."
            : "소득세 3%와 그 10%인 지방소득세 0.3%를 합쳐 3.3%를 뗍니다. 두 세금 각각에서 10원 미만은 버립니다. 2026년 12월 지급분까지는 이 세율입니다."
        );
      }

      setText(el.gross, F.won(r.gross));
      /* 숨긴 행은 '—'로 둔다 — 카톡 3줄 복사가 숨은 행의 0원을 읽지 않도록 */
      setText(el.expense, isOther ? F.won(r.expense) : "—");
      setText(el.income, isOther ? F.won(r.income) : "—");
      setText(el.tax, F.won(r.incomeTax));
      setText(el.local, F.won(r.localTax));
      setText(el.withheld, F.won(r.withheld));
      setText(el.net, F.won(r.net));
      setText(el.rate, (r.rate * 100).toFixed(2).replace(/\.?0+$/, "") + "%");

      if (mode === "net") {
        setText(el.resultLabel, "필요한 세전 금액");
        UI.countTo(el.value, r.gross, F.won, 420);
        setText(
          el.sub,
          "실수령 " + F.won(r.net) + " · 원천징수 " + F.won(r.withheld) + " (목표 " + F.won(input) + ")"
        );
        if (el.roundRow) {
          var rounded = F.roundUpTo(r.gross, 1000);
          var rr = F.calc(rounded, type, rate);
          el.roundRow.hidden = rounded === r.gross;
          setText(el.round, F.won(rounded) + " (실수령 " + F.won(rr.net) + ")");
        }
      } else {
        setText(el.resultLabel, isOther ? "실수령액" : "실수령액(" + (year === "next" ? "2.2%" : "3.3%") + ")");
        UI.countTo(el.value, r.net, F.won, 420);
        setText(
          el.sub,
          "세전 " + F.won(r.gross) + " → 소득세 " + F.won(r.incomeTax) + " + 지방소득세 " + F.won(r.localTax) + " = " + F.won(r.withheld) + " 공제"
        );
        if (el.roundRow) el.roundRow.hidden = true;
      }

      paintCompare(gross);

      last = { type: type, year: year, mode: mode, result: r };
      if (window.DotoriNotifyResize) window.DotoriNotifyResize();
    }

    UI.onInput([el.amount, el.anGross, el.anBase, el.anOver], function () {
      paint();
      paintAnnual();
    }, 80);

    [el.anJob, el.anDeps].forEach(function (node) {
      if (!node) return;
      node.addEventListener("change", function () {
        paintAnnual();
      });
    });

    if (el.type) UI.bindSegment(el.type, paint);
    if (el.year) UI.bindSegment(el.year, paint);
    if (el.mode) UI.bindSegment(el.mode, paint);

    if (el.quick) {
      Array.prototype.forEach.call(el.quick.querySelectorAll("button[data-amount]"), function (btn) {
        btn.addEventListener("click", function () {
          el.amount.value = F.comma(Number(btn.getAttribute("data-amount")));
          paint();
        });
      });
    }

    if (el.reset) {
      el.reset.addEventListener("click", function () {
        el.amount.value = "1,000,000";
        if (el.anGross) el.anGross.value = "30,000,000";
        if (el.anJob) el.anJob.value = "4";
        if (el.anDeps) el.anDeps.value = "1";
        [el.type, el.year, el.mode].forEach(function (group) {
          if (!group) return;
          var first = group.querySelector("button[data-value]");
          Array.prototype.forEach.call(group.querySelectorAll("button[data-value]"), function (b) {
            b.setAttribute("aria-pressed", b === first ? "true" : "false");
          });
        });
        paint();
        paintAnnual();
        if (el.status) el.status.textContent = "예시 값으로 되돌렸습니다.";
      });
    }

    if (el.copy) {
      el.copy.setAttribute("data-label", el.copy.textContent);
      el.copy.addEventListener("click", function () {
        if (!last) {
          flash(el.copy, "금액 입력");
          return;
        }
        copyText(F.summary({ result: last.result, annual: lastAnnual })).then(
          function () {
            flash(el.copy, "복사 완료 ✓");
            if (el.status) el.status.textContent = "정산 내역을 클립보드에 복사했습니다.";
          },
          function () {
            flash(el.copy, "복사 실패");
            if (el.status) el.status.textContent = "복사하지 못했습니다. 화면의 숫자를 직접 옮겨 주세요.";
          }
        );
      });
    }

    /* 이전 공유 링크 호환 —
       2.2% 선택 칸이 생기기 전에는 ?s= 의 g1 이 '받을 금액으로 역산'(ft-mode)이었다.
       지금은 g1 이 원천징수율(ft-year), g2 가 ft-mode 라서 옛 링크를 바로잡아 준다. */
    function migrateLegacyShare() {
      var m = (window.location.search || "").match(/[?&]s=([^&]*)/);
      if (!m) return;
      var raw;
      try {
        raw = decodeURIComponent(m[1]);
      } catch (e) {
        return;
      }
      if (!raw || /(^|~)g2:/.test(raw)) return;
      var legacy = raw.match(/(^|~)g1:(\d+)/);
      if (!legacy || !el.mode) return;
      var btn = el.mode.querySelectorAll("button[data-value]")[Number(legacy[2])];
      if (!btn) return;
      window.setTimeout(function () {
        btn.click();
        var cur = el.year && el.year.querySelector("button[data-value='current']");
        if (cur && cur.getAttribute("aria-pressed") !== "true") cur.click();
        paint();
      }, 80);
    }

    migrateLegacyShare();
    paint();
    paintAnnual();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
