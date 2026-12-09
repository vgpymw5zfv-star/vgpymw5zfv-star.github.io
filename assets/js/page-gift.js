/* 증여세 계산기 — 페이지 연결
   코어: assets/js/gift-tax.js (window.DotoriGift) */
(function () {
  "use strict";

  var G = window.DotoriGift;
  var K = window.DotoriKit;
  var UI = window.DotoriUI;
  var Core = window.DotoriCore;
  if (!G || !UI || !Core) return;

  function $id(id) {
    return document.getElementById(id);
  }

  function won(n) {
    return Core.won(n);
  }

  function init() {
    var el = {
      rel: $id("gt-rel"),
      amount: $id("gt-amount"),
      prior: $id("gt-prior"),
      marriage: $id("gt-marriage"),
      marriageField: $id("gt-marriage-field"),
      file: $id("gt-file"),
      chips: document.querySelector("[data-gt-chips]"),
      net: $id("gt-net"),
      sub: $id("gt-sub"),
      pill: $id("gt-pill"),
      rowBase: $id("gt-row-base"),
      rowDeduct: $id("gt-row-deduct"),
      rowTaxBase: $id("gt-row-taxbase"),
      rowGross: $id("gt-row-gross"),
      rowCredit: $id("gt-row-credit"),
      rowNet: $id("gt-row-net"),
      rowEffective: $id("gt-row-effective"),
      rowCurrent: $id("gt-row-current"),
      currentWrap: $id("gt-current-wrap"),
      note: $id("gt-note"),
      why: $id("gt-why")
    };
    if (!el.amount) return;

    function readNum(input, max) {
      var r = K.num(input, { min: 0, max: max || 100000000000 });
      return r.value === null ? 0 : r.value;
    }

    function setText(node, text) {
      if (node && node.textContent !== String(text)) node.textContent = String(text);
    }

    function syncMarriage() {
      var rel = el.rel ? el.rel.value : "parent";
      var allowed = rel === "parent" || rel === "parent_minor";
      if (el.marriage) {
        if (!allowed) el.marriage.checked = false;
        el.marriage.disabled = !allowed;
      }
      if (el.marriageField) el.marriageField.classList.toggle("is-disabled", !allowed);
    }

    function render() {
      var amount = readNum(el.amount);
      var prior = readNum(el.prior);
      var rel = el.rel ? el.rel.value : "parent";
      var marriage = !!(el.marriage && el.marriage.checked);
      var file = !(el.file && el.file.checked === false);

      if (!(amount > 0)) {
        K.setEmpty(true, "증여받은 재산 가액을 입력하면 증여세가 계산됩니다");
        return;
      }
      K.setEmpty(false);

      var r = G.calc({ amount: amount, prior: prior, rel: rel, marriage: marriage, file: file });
      setText(el.net, Core.comma(r.net));
      setText(
        el.sub,
        "과세표준 " + Core.comma(r.taxBase) + "원 · " + (r.taxBase > 0 ? r.bracket.label : "공제 한도 이내")
      );
      if (el.pill) {
        el.pill.textContent = r.net === 0 ? "낼 증여세 없음" : r.relLabel + " · " + (file ? "신고세액공제 반영" : "신고 전");
      }

      setText(el.rowBase, won(r.base) + (r.prior > 0 ? " (이번 " + Core.comma(r.amount) + " + 기증여 " + Core.comma(r.prior) + ")" : ""));
      setText(
        el.rowDeduct,
        won(r.deduction) +
          (r.marriageUsed > 0
            ? " (기본 " + Core.comma(r.basicUsed) + " + 혼인·출산 " + Core.comma(r.marriageUsed) + ")"
            : " / 한도 " + Core.comma(r.deductionLimit))
      );
      setText(el.rowTaxBase, won(r.taxBase));
      setText(el.rowGross, won(r.gross) + (r.exempt ? " (50만원 미만 부과 제외)" : ""));
      setText(el.rowCredit, r.credit > 0 ? "− " + won(r.credit) : "0원 (미신고)");
      setText(el.rowNet, won(r.net));
      setText(el.rowEffective, (Math.round(r.effective * 100) / 100).toFixed(2) + "%");

      if (r.prior > 0) {
        if (el.currentWrap) el.currentWrap.hidden = false;
        setText(el.rowCurrent, won(r.currentNet));
      } else if (el.currentWrap) {
        el.currentWrap.hidden = true;
      }

      if (el.note) {
        var parts = [];
        if (r.exempt) parts.push("과세표준이 50만원 미만이라 증여세를 부과하지 않습니다(상속세 및 증여세법 §55②).");
        if (r.priorIgnored)
          parts.push("10년 내 기증여액이 1,000만원 미만이라 합산하지 않았습니다.");
        if (r.marriageOn && r.marriageUsed === 0)
          parts.push("혼인·출산 공제 1억원은 기본공제를 쓰고 남은 금액에만 적용됩니다.");
        if (r.net === 0 && !r.exempt) parts.push("공제 한도 안이라 낼 세금이 없습니다. 다만 10년이 지나면 한도가 다시 생깁니다.");
        el.note.textContent =
          parts.join(" ") ||
          "2026년 상속세 및 증여세법 기준. 신고기한은 증여일이 속한 달의 말일부터 3개월이고, 기한 내 신고하면 산출세액의 3%를 공제합니다.";
      }

      if (el.why) {
        var steps = [
          {
            label: "합산 증여재산가액",
            expr:
              r.prior > 0
                ? "이번 " + won(r.amount) + " + 10년 내 기증여 " + won(r.prior)
                : "이번 증여 " + won(r.amount) + " (10년 내 기증여 없음)",
            value: won(r.base)
          },
          {
            label: "증여재산공제",
            expr:
              r.relLabel +
              " 한도 " +
              won(r.deductionLimit) +
              (r.marriageUsed > 0 ? " (혼인·출산 공제 포함)" : ""),
            value: "− " + won(r.deduction)
          },
          {
            label: "과세표준",
            expr: won(r.base) + " − " + won(r.deduction),
            value: won(r.taxBase)
          },
          {
            label: "산출세액",
            expr:
              r.taxBase > 0
                ? won(r.taxBase) + " × " + Math.round(r.bracket.rate * 100) + "% − 누진공제 " + won(r.bracket.cut)
                : "과세표준 없음",
            value: won(r.gross)
          },
          {
            label: "신고세액공제",
            expr: file ? "산출세액의 3% (기한 내 신고)" : "미신고 — 공제 없음",
            value: r.credit > 0 ? "− " + won(r.credit) : "0원"
          },
          {
            label: "낼 증여세",
            expr: won(r.gross) + " − " + won(r.credit),
            value: won(r.net)
          }
        ];
        if (r.prior > 0) {
          steps.push({
            label: "이번 증여분만 (참고)",
            expr: "전체 세액 " + won(r.net) + " − 기존 증여분 " + won(r.priorNet),
            value: won(r.currentNet)
          });
        }
        el.why.innerHTML = K.why(steps, {
          note: "2026년 12월 상속세 및 증여세법 §47·§53·§53의2·§55·§56·§69 기준. 세대생략 할증(30%), 채무 인수, 감정평가 수수료, 분납·연부연납은 반영하지 않았습니다."
        });
      }
    }

    if (el.chips) {
      UI.$$("button[data-gt-rel]", el.chips).forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (el.rel) el.rel.value = btn.getAttribute("data-gt-rel");
          el.amount.value = btn.getAttribute("data-gt-amount");
          syncMarriage();
          UI.$$("button[data-gt-rel]", el.chips).forEach(function (b) {
            b.classList.toggle("is-on", b === btn);
            b.setAttribute("aria-pressed", b === btn ? "true" : "false");
          });
          render();
        });
      });
    }

    [el.amount, el.prior].forEach(function (node) {
      if (node) {
        node.addEventListener("input", render);
        node.addEventListener("change", render);
      }
    });
    [el.rel, el.marriage, el.file].forEach(function (node) {
      if (node) {
        node.addEventListener("change", function () {
          syncMarriage();
          render();
        });
      }
    });

    syncMarriage();
    render();
    window.setTimeout(render, 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
