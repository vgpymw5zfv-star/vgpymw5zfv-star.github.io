/* 건강보험료 계산기 — 페이지 연결
   코어: assets/js/health-insurance.js (window.DotoriHealth) */
(function () {
  "use strict";

  var H = window.DotoriHealth;
  var K = window.DotoriKit;
  var UI = window.DotoriUI;
  var Core = window.DotoriCore;
  if (!H || !UI || !Core) return;

  function $id(id) {
    return document.getElementById(id);
  }

  function won(n) {
    return Core.won(n);
  }

  function init() {
    var el = {
      salary: $id("hi-salary"),
      extra: $id("hi-extra-income"),
      salaryChips: document.querySelector("[data-hi-salary-chips]"),
      extraChips: document.querySelector("[data-hi-extra-chips]"),
      rel: $id("hi-dep-rel"),
      depIncome: $id("hi-dep-income"),
      depProperty: $id("hi-dep-property"),
      depBusiness: $id("hi-dep-business"),
      total: $id("hi-total"),
      sub: $id("hi-sub"),
      pill: $id("hi-pill"),
      rowHealth: $id("hi-row-health"),
      rowLtc: $id("hi-row-ltc"),
      rowCompany: $id("hi-row-company"),
      rowExtra: $id("hi-row-extra"),
      rowAnnual: $id("hi-row-annual"),
      rowEff: $id("hi-row-eff"),
      note: $id("hi-note"),
      why: $id("hi-why"),
      depVerdict: $id("hi-dep-verdict"),
      depSub: $id("hi-dep-sub"),
      depList: $id("hi-dep-list"),
      depCard: $id("hi-dep-card")
    };
    if (!el.salary) return;

    function readNum(input, max) {
      var r = K.num(input, { min: 0, max: max || 2000000000 });
      return r.value === null ? 0 : r.value;
    }

    function setText(node, text) {
      if (node && node.textContent !== String(text)) node.textContent = String(text);
    }

    function renderDepend() {
      if (!el.depVerdict) return;
      var res = H.depend({
        rel: el.rel ? el.rel.value : "parent",
        income: readNum(el.depIncome),
        property: readNum(el.depProperty),
        business: !!(el.depBusiness && el.depBusiness.checked)
      });
      setText(el.depVerdict, res.label);
      if (el.depCard) {
        el.depCard.classList.remove("is-ok", "is-warn", "is-lost");
        el.depCard.classList.add(res.level === "ok" ? "is-ok" : res.level === "warn" ? "is-warn" : "is-lost");
      }
      if (el.depSub) {
        el.depSub.textContent =
          res.level === "ok"
            ? "지금 조건이면 피부양자로 남을 수 있습니다."
            : res.level === "warn"
              ? "한 항목만 넘어도 자격이 상실됩니다."
              : "지금 조건으로는 피부양자 자격이 상실됩니다.";
      }
      if (el.depList) {
        el.depList.innerHTML = res.reasons
          .map(function (r) {
            var cls = r.ok === true ? "is-pass" : r.ok === null ? "is-warn" : "is-fail";
            var mark = r.ok === true ? "✓" : r.ok === null ? "!" : "✕";
            return (
              '<li class="dep-check ' +
              cls +
              '"><span class="dep-check__mark" aria-hidden="true">' +
              mark +
              "</span><span>" +
              K.esc(r.text) +
              "</span></li>"
            );
          })
          .join("");
      }
    }

    function render() {
      var monthly = readNum(el.salary);
      var extra = readNum(el.extra);
      renderDepend();

      if (!(monthly > 0)) {
        K.setEmpty(true, "보수월액을 입력하면 본인부담과 회사부담이 계산됩니다");
        return;
      }
      K.setEmpty(false);

      var r = H.calc({ monthly: monthly, extra: extra });
      setText(el.total, Core.comma(r.selfBase));
      setText(
        el.sub,
        r.capped
          ? "보수월액 상한 " + Core.comma(r.appliedBase) + "원 적용 · 건강 3.595% + 요양 13.14%"
          : r.floored
            ? "보험료 하한 적용 · 보수월액 " + Core.comma(monthly) + "원"
            : "보수월액 " + Core.comma(monthly) + "원 · 건강 3.595% + 요양 13.14%"
      );
      if (el.pill) el.pill.textContent = r.extraApplied ? "직장가입자 · 본인 + 보수외소득" : "직장가입자 · 본인부담";
      setText(el.rowHealth, won(r.health));
      setText(el.rowLtc, won(r.ltc));
      setText(el.rowCompany, won(r.company));
      setText(el.rowExtra, r.extraApplied ? won(r.extraMonth) + " / 월" : "없음 (연 2,000만원 이하)");
      setText(el.rowAnnual, won(r.annual));
      setText(el.rowEff, (Math.round(r.effective * 100) / 100).toFixed(2) + "%");
      if (el.note) {
        el.note.textContent =
          "2026년 건강보험료율 7.19%의 절반이 본인부담입니다. 장기요양보험료는 건강보험료의 13.14%(소득 대비 0.9448%)이고, 10원 미만은 절사했습니다." +
          (r.capped ? " 보수월액 상한(127,725,731원)을 넘어 상한 기준으로 계산했습니다." : "") +
          (r.floored ? " 보수월액이 하한(280,667원)보다 낮아 월 보험료 하한 20,160원(본인 10,080원)을 적용했습니다." : "") +
          (r.extraApplied ? " 보수외소득 추가보험료는 연 2,000만원 초과분에만 본인 100%로 붙습니다." : "");
      }

      if (el.why) {
        var steps = [
          {
            label: "건강보험료 (본인)",
            expr: Core.comma(monthly) + "원 × 3.595%",
            value: won(r.health)
          },
          {
            label: "장기요양보험료 (본인)",
            expr: won(r.health) + " × 13.14% (= 소득 × 0.472%)",
            value: won(r.ltc)
          },
          {
            label: "월급에서 빠지는 합계",
            expr: won(r.health) + " + " + won(r.ltc),
            value: won(r.selfBase)
          },
          {
            label: "회사 부담 (참고)",
            expr: "본인과 같은 금액 — 가입자·사용자 각 50%",
            value: won(r.company)
          },
          {
            label: "보수외소득 추가보험료",
            expr: r.extraApplied
              ? "(" + Core.comma(extra) + " − 20,000,000) ÷ 12 × 7.19%"
              : "연 보수외소득 " + Core.comma(extra) + "원 — 2,000만원 이하",
            value: r.extraApplied ? won(r.extraMonth) + " / 월" : "0원"
          },
          {
            label: "연간 본인부담",
            expr: "(" + won(r.selfBase) + " + " + won(r.extraMonth) + ") × 12개월",
            value: won(r.annual)
          }
        ];
        el.why.innerHTML = K.why(steps, {
          note: "2026년 국민건강보험공단 보험료율 고시 기준. 보수월액 상한·하한, 보수외소득 반영 시점(전전년도 소득), 연말정산식 정산은 반영하지 않은 추정입니다."
        });
      }
    }

    /* 월 급여 빠른 설정 */
    if (el.salaryChips) {
      UI.$$("button[data-hi-salary]", el.salaryChips).forEach(function (btn) {
        btn.addEventListener("click", function () {
          el.salary.value = btn.getAttribute("data-hi-salary");
          UI.$$("button[data-hi-salary]", el.salaryChips).forEach(function (b) {
            b.classList.toggle("is-on", b === btn);
            b.setAttribute("aria-pressed", b === btn ? "true" : "false");
          });
          render();
        });
      });
    }

    /* 보수외소득 빠른 설정 */
    if (el.extraChips) {
      UI.$$("button[data-hi-extra]", el.extraChips).forEach(function (btn) {
        btn.addEventListener("click", function () {
          el.extra.value = btn.getAttribute("data-hi-extra");
          UI.$$("button[data-hi-extra]", el.extraChips).forEach(function (b) {
            b.classList.toggle("is-on", b === btn);
            b.setAttribute("aria-pressed", b === btn ? "true" : "false");
          });
          render();
        });
      });
    }

    [el.salary, el.extra, el.depIncome, el.depProperty].forEach(function (node) {
      if (node) {
        node.addEventListener("input", render);
        node.addEventListener("change", render);
      }
    });
    [el.rel, el.depBusiness].forEach(function (node) {
      if (node) node.addEventListener("change", render);
    });

    render();
    window.setTimeout(render, 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
