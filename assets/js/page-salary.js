/* 연봉 실수령액 계산기 — 페이지 연결 */
(function () {
  "use strict";
  var UI = window.DotoriUI;
  var Core = window.DotoriCore;
  var Salary = window.DotoriSalary;
  if (!UI || !Core || !Salary) return;

  function init() {
    var el = {
      mode: document.querySelector('[data-segment="salary-mode"]'),
      severance: document.querySelector('[data-segment="salary-severance"]'),
      withhold: document.querySelector('[data-segment="salary-withhold"]'),
      flow: document.querySelector('[data-segment="salary-flow"]'),
      modeField: document.getElementById("salary-mode-field"),
      amountUnit: document.getElementById("salary-amount-unit"),
      amountHelp: document.getElementById("salary-amount-help"),
      amount: document.getElementById("salary-amount"),
      amountLabel: document.getElementById("salary-amount-label"),
      nontax: document.getElementById("salary-nontax"),
      nontaxBar: document.querySelector("[data-nontax-bar]"),
      dependents: document.getElementById("salary-dependents"),
      children: document.getElementById("salary-children"),
      sme: document.getElementById("salary-sme"),
      smeBlock: document.getElementById("salary-sme-block"),
      withholdTable: document.getElementById("salary-withhold-table"),
      compareTable: document.getElementById("salary-compare-table"),
      warnings: document.getElementById("salary-warnings"),
      allowCard: document.getElementById("salary-allowance-card"),
      allowInput: document.getElementById("sa-allowance"),
      allowBar: document.querySelector("[data-allow-bar]")
    };
    if (!el.amount) return;

    function clampField(input, min, max) {
      if (!input) return;
      function fix() {
        if (input.value === "" || input.value === "-") return;
        var v = Number(input.value);
        if (!isFinite(v)) {
          input.value = "";
          return;
        }
        var hi = input.getAttribute("max");
        var maxNow = hi === null ? max : Number(hi);
        if (v < min) input.value = String(min);
        else if (v > maxNow) input.value = String(maxNow);
      }
      input.addEventListener("change", fix);
      input.addEventListener("blur", fix);
    }
    clampField(el.amount, 0, 100000);
    clampField(el.nontax, 0, 2000000);
    clampField(el.allowInput, 0, 50000000);

    /* 이번 달 추가 수당 빠른 선택 칩 */
    function markAllowChips() {
      if (!el.allowBar || !el.allowInput) return;
      var v = String(UI.toNumber(el.allowInput, 0));
      Array.prototype.forEach.call(el.allowBar.querySelectorAll("button[data-allow]"), function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-allow") === v ? "true" : "false");
      });
    }
    if (el.allowBar && el.allowInput) {
      el.allowBar.addEventListener("click", function (event) {
        var btn = event.target.closest("button[data-allow]");
        if (!btn) return;
        el.allowInput.value = btn.getAttribute("data-allow");
        markAllowChips();
        render();
      });
      el.allowInput.addEventListener("input", markAllowChips);
      el.allowInput.addEventListener("change", markAllowChips);
    }

    function currentMode() {
      return UI.segmentValue(el.mode) || "annual";
    }

    function currentFlow() {
      return UI.segmentValue(el.flow) || "net";
    }

    /* 계산 방향에 따라 입력칸의 단위·라벨을 바꾼다 (실수령→연봉은 원 단위 입력) */
    function updateFlowUI(flow) {
      var reverse = flow === "reverse";
      if (el.modeField) el.modeField.hidden = reverse;
      if (el.amount) {
        var prev = Number(el.amount.value) || 0;
        if (reverse) {
          el.amount.max = "30000000";
          el.amount.step = "10000";
          if (prev > 0 && prev < 100000) {
            el.amount.value = String(Math.round((prev * 10000) / 10000) * 10000);
          }
          if (el.amountLabel) el.amountLabel.innerHTML = "월 실수령액 <small>통장에 들어오는 금액</small>";
          if (el.amountUnit) el.amountUnit.textContent = "원";
          if (el.amountHelp) el.amountHelp.textContent = "예: 3,000,000원. 목표 금액을 넣으면 그 금액이 나오는 연봉을 역산합니다.";
        } else {
          el.amount.step = "100";
          if (prev >= 100000) el.amount.value = String(Math.round(prev / 10000));
          if (currentMode() === "monthly") {
            el.amount.max = "10000";
            if (el.amountLabel) el.amountLabel.innerHTML = "월급 <small>세전 · 비과세 포함</small>";
          } else {
            el.amount.max = "100000";
            if (el.amountLabel) el.amountLabel.innerHTML = "연봉 <small>세전 · 계약서상 금액</small>";
          }
          if (el.amountUnit) el.amountUnit.textContent = "만원";
          if (el.amountHelp) el.amountHelp.textContent = "성과급·수당을 포함한 총액으로 넣으면 실제와 가깝습니다.";
        }
      }
    }

    UI.bindSegment(el.flow, function (value) {
      updateFlowUI(value);
      render();
    });

    function currentSeverance() {
      return UI.segmentValue(el.severance) || "separate";
    }

    function currentWithhold() {
      return Number(UI.segmentValue(el.withhold) || 100);
    }

    function readInput() {
      var mode = currentMode();
      var severance = currentSeverance();
      var amount = UI.toNumber(el.amount, 0);
      var input = {
        mode: mode,
        severance: severance,
        nonTaxableWon: UI.toNumber(el.nontax, 0),
        dependents: Number(el.dependents ? el.dependents.value : 1),
        children: Number(el.children ? el.children.value : 0),
        withholding: currentWithhold(),
        sme: !!(el.sme && el.sme.checked),
        allowanceWon: currentFlow() === "reverse" ? 0 : UI.toNumber(el.allowInput, 0)
      };
      if (mode === "monthly") input.monthlyMan = amount;
      else input.annualMan = amount;
      return input;
    }

    /* 입력 기준(연봉 ↔ 월급)을 바꾸면 금액을 환산해서 들고 간다 */
    UI.bindSegment(el.mode, function (value) {
      var amount = UI.toNumber(el.amount, 0);
      if (value === "monthly") {
        var divisor = currentSeverance() === "included" ? 13 : 12;
        var monthly = (amount * 10000) / divisor / 10000;
        el.amount.value = String(Math.round(monthly * 10) / 10);
        el.amount.max = "10000";
        el.amountLabel.innerHTML = "월급 <small>세전 · 비과세 포함</small>";
      } else {
        el.amount.value = String(Math.round(amount * 12));
        el.amount.max = "100000";
        el.amountLabel.innerHTML = "연봉 <small>세전 · 계약서상 금액</small>";
      }
      render();
    });

    UI.bindSegment(el.severance, render);
    UI.bindSegment(el.withhold, render);

    if (el.nontaxBar) {
      el.nontaxBar.addEventListener("click", function (event) {
        var btn = event.target.closest("button[data-nontax]");
        if (!btn) return;
        var value = btn.getAttribute("data-nontax");
        Array.prototype.forEach.call(el.nontaxBar.querySelectorAll("button"), function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        if (value === "custom") {
          el.nontax.focus();
          el.nontax.select && el.nontax.select();
          return;
        }
        el.nontax.value = value;
        render();
      });
    }

    if (el.nontax) {
      el.nontax.addEventListener("input", function () {
        if (!el.nontaxBar) return;
        var v = String(UI.toNumber(el.nontax, 0));
        Array.prototype.forEach.call(el.nontaxBar.querySelectorAll("button"), function (b) {
          var t = b.getAttribute("data-nontax");
          b.setAttribute("aria-pressed", t === v ? "true" : "false");
        });
      });
    }

    function won(n) {
      return Core.won(n);
    }

    function render() {
      var flow = currentFlow();
      if (document.body) document.body.classList.toggle("salary-reverse", flow === "reverse");
      var input = readInput();
      var r;
      var reverseTarget = null;
      var reverseMan = 0;
      var reverseDiff = 0;

      if (flow === "reverse") {
        reverseTarget = UI.toNumber(el.amount, 0);
        if (!(reverseTarget > 0)) return;
        var baseInput = {
          mode: "annual",
          severance: input.severance,
          nonTaxableWon: input.nonTaxableWon,
          dependents: input.dependents,
          children: input.children,
          withholding: input.withholding,
          sme: input.sme
        };
        var lo = 1;
        var hi = 1000000;
        while (lo < hi) {
          var mid = Math.floor((lo + hi) / 2);
          baseInput.annualMan = mid;
          var t = Salary.compute(baseInput);
          if ((t.smeApplied ? t.smeNet : t.net) < reverseTarget) lo = mid + 1;
          else hi = mid;
        }
        reverseMan = lo;
        baseInput.annualMan = reverseMan;
        r = Salary.compute(baseInput);
        reverseDiff = (r.smeApplied ? r.smeNet : r.net) - reverseTarget;
      } else {
        r = Salary.compute(input);
      }

      var showSme = r.smeApplied;
      var heroNet = showSme ? r.smeNet : r.net;
      var heroTax = showSme ? r.smeIncomeTax : r.incomeTax;
      var heroLocal = showSme ? r.smeLocalTax : r.localTax;
      var heroDeduction = showSme ? r.smeTotalDeduction : r.deduction;

      UI.setText(
        "salary-hero-label",
        flow === "reverse"
          ? "필요 연봉 (세전)"
          : showSme
          ? "월 실수령액 · 중소기업 90% 감면 반영"
          : "월 실수령액"
      );
      if (flow === "reverse") {
        UI.setText("salary-net", Core.comma(reverseMan) + "만");
        var small = document.querySelector(".result-card .result-value small");
        if (small) small.textContent = "원";
        UI.setText(
          "salary-sub",
          "목표 월 실수령 " + won(reverseTarget) + " · 세전 월급 " + won(r.grossMonthly) + " · 공제 " + won(heroDeduction)
        );
      } else {
        UI.countTo("salary-net", heroNet, Core.comma);
        UI.setText(
          "salary-sub",
          "세전 월급 " + won(r.grossMonthly) + " · 공제 " + won(heroDeduction) +
            " (" + Math.round((heroDeduction / (r.grossMonthly || 1)) * 1000) / 10 + "%)"
        );
      }

      var pillText;
      if (flow === "reverse") {
        pillText = "목표 " + Core.comma(reverseTarget) + "원 → 연봉 " + Core.comma(reverseMan) + "만원";
      } else if (r.mode === "monthly") {
        pillText = "월급 " + Core.comma(r.grossMonthly) + "원 · 비과세 " + Core.comma(r.nonTaxableUsed) + "원";
      } else {
        pillText =
          "연봉 " + Core.comma(input.annualMan || 0) + "만원" +
          (r.severance === "included" ? " (퇴직금 포함)" : "") +
          " · 비과세 " + Core.comma(r.nonTaxableUsed) + "원";
      }
      UI.setText("salary-pill", pillText);

      UI.setText("salary-pension", won(r.pension));
      UI.setText("salary-health", won(r.health));
      UI.setText("salary-ltc", won(r.ltc));
      UI.setText("salary-employment", won(r.employment));
      UI.setText("salary-tax", won(heroTax));
      UI.setText("salary-local", won(heroLocal));
      UI.setText("salary-deduction", won(heroDeduction));
      UI.setText(
        "salary-rate",
        (Math.round((heroDeduction / (r.grossMonthly || 1)) * 1000) / 10).toFixed(1) + "%"
      );
      UI.setText("salary-net-year", won(showSme ? r.smeNetAnnual : r.netAnnual));

      if (el.smeBlock) {
        el.smeBlock.hidden = !r.smeApplied;
        if (r.smeApplied) {
          UI.setText("salary-sme-net", won(r.smeNet));
          UI.setText("salary-sme-reduction", won(r.smeReduction) + (r.smeCapped ? " (한도 도달)" : ""));
          UI.setText("salary-sme-saving", "+" + won(r.smeSaving));
          UI.setText("salary-sme-saving-year", "+" + won(r.smeSavingAnnual));
        }
      }

      /* 이번 달 추가 수당 포함 세전 → 세후 (수당 입력 카드) */
      if (el.allowCard) {
        el.allowCard.hidden = flow === "reverse";
        if (flow !== "reverse") {
          var aNet = r.smeApplied ? r.allowSmeNet : r.allowNet;
          var aDed = r.smeApplied ? r.allowSmeTotalDeduction : r.allowDeduction;
          var aTax = r.smeApplied ? r.allowSmeIncomeTax + r.allowSmeLocalTax : r.allowTaxTotal;
          var aTaxBase = r.smeApplied ? r.smeIncomeTax + r.smeLocalTax : r.taxTotal;
          var aTaxDelta = aTax - aTaxBase;
          var aDelta = r.smeApplied ? r.allowSmeDeltaNet : r.allowDeltaNet;
          var sign = function (v) {
            return (v < 0 ? "−" : "+") + won(Math.abs(v));
          };
          UI.setText("sa-gross", won(r.allowGrossMonthly));
          UI.setText("sa-insurance", "−" + won(r.allowInsurance));
          UI.setText("sa-tax", "−" + won(aTax));
          UI.setText("sa-deduction", "−" + won(aDed));
          UI.setText("sa-net", won(aNet));
          UI.setText("sa-diff", sign(aDelta));
          var allowNote = document.getElementById("sa-diff-note");
          if (allowNote) {
            if (r.allowanceOn) {
              allowNote.innerHTML =
                "수당 " + won(r.allowance) + "에서 4대보험 <b>" + sign(r.allowDeltaInsurance) +
                "</b>, 소득세·지방소득세 <b>" + sign(aTaxDelta) + "</b>이 늘어 실수령은 <b>" + sign(aDelta) +
                "</b> 늘었습니다. 이번 달 세전 대비 실수령률 <b>" +
                (r.allowGrossMonthly > 0 ? (Math.round((aNet / r.allowGrossMonthly) * 1000) / 10).toFixed(1) : "0.0") +
                "%</b>입니다.";
            } else {
              allowNote.textContent =
                "이번 달 추가 수당이 0원이라 평소 월 실수령액 그대로입니다. 수당을 넣으면 이 달의 세전·세후가 다시 계산됩니다.";
            }
          }
        }
      }

      /* 원천징수 비교 */
      if (el.withholdTable) {
        var rows = Salary.withholdingTable(input);
        el.withholdTable.innerHTML = rows
          .map(function (row) {
            var current = row.ratio === r.withholding;
            return (
              '<tr' + (current ? ' style="font-weight:700"' : "") + ">" +
              '<th scope="row">' + row.ratio + "%" + (current ? " (지금)" : "") + "</th>" +
              "<td>" + won(row.incomeTax) + "</td>" +
              "<td>" + won(row.net) + "</td>" +
              "</tr>"
            );
          })
          .join("");
      }

      /* 연봉 구간별 비교 */
      if (el.compareTable) {
        var list = Salary.compareBySalary(input, [3000, 3500, 4000, 4500, 5000, 5500, 6000, 7000, 8000, 9000, 10000]);
        el.compareTable.innerHTML = list
          .map(function (row) {
            var current =
              r.mode === "annual" && Number(input.annualMan) === row.annualMan;
            return (
              '<tr' + (current ? ' style="font-weight:700;background:var(--blue-wash,#F3F8FF)"' : "") + ">" +
              '<th scope="row">' + Core.comma(row.annualMan) + "만원" + (current ? " · 지금" : "") + "</th>" +
              "<td>" + won(row.grossMonthly) + "</td>" +
              "<td>" + won(row.net) + "</td>" +
              "<td>" + won(row.netAnnual) + "</td>" +
              "<td>" + (Math.round(row.deductionRate * 1000) / 10).toFixed(1) + "%</td>" +
              "</tr>"
            );
          })
          .join("");
      }

      /* 경고 · 안내 */
      if (el.warnings) {
        var warns = [];
        if (flow === "reverse" && Math.abs(reverseDiff) >= 10000) {
          warns.push(
            "1만원 단위로 찾은 연봉에서는 실수령이 목표보다 " + won(Math.abs(reverseDiff)) + (reverseDiff > 0 ? " 많습니다" : " 적습니다") + ". 목표 금액을 정확히 맞추려면 원 단위로 조정해 보세요."
          );
        }
        if (flow === "reverse" && reverseMan >= 1000000) {
          warns.push("연봉 상한(1,000,000만원)에서도 목표 실수령액에 닿지 않습니다. 목표 금액을 낮춰 주세요.");
        }
        if (r.grossMonthly <= 0) {
          warns.push("연봉(월급)이 0이라 계산할 금액이 없습니다. 금액을 입력해 주세요.");
        }
        if (r.nonTaxableInput > r.nonTaxableUsed && r.grossMonthly > 0) {
          warns.push(
            "비과세액이 월급보다 커서 월급 전체(" + won(r.nonTaxableUsed) + ")만 비과세로 처리했습니다."
          );
        }
        if (r.pensionBase >= Salary.CONST.PENSION_MAX_BASE && r.grossMonthly > 0) {
          warns.push(
            "국민연금은 기준소득월액 상한 659만원이 적용되어, 그 이상 소득은 보험료가 늘지 않습니다."
          );
        }
        if (r.health >= Salary.CONST.HEALTH_MAX) {
          warns.push("건강보험료는 근로자 부담 상한(월 459만 1,740원)이 적용되었습니다.");
        }
        if (r.smeApplied && r.smeCapped) {
          warns.push(
            "중소기업 감면은 소득세 기준 연 200만원 한도라, 월 감면액이 16만 6,660원에서 멈췄습니다."
          );
        }
        if (r.children > 0 && r.children > r.dependents - 1) {
          warns.push(
            "자녀 수가 부양가족 수(본인 제외 " + (r.dependents - 1) + "명)보다 많습니다. 부양가족 수를 자녀와 배우자를 포함해 다시 확인해 주세요."
          );
        }
        if (r.withholding === 80) {
          warns.push("원천징수 80%는 연말정산에서 더 낼 수 있는 선택입니다. 매달 실수령은 늘지만 총부담은 같습니다.");
        } else if (r.withholding === 120) {
          warns.push("원천징수 120%는 미리 더 내고 연말정산에서 돌려받는 선택입니다. 매달 실수령은 줄어듭니다.");
        }
        el.warnings.innerHTML = warns
          .map(function (w) {
            return (
              '<div class="notice notice--warn"><span class="notice__icon" aria-hidden="true">!</span><span>' +
              w +
              "</span></div>"
            );
          })
          .join("");
      }

      if (window.DotoriNotifyResize) window.DotoriNotifyResize();
    }

    UI.onInput([el.amount, el.nontax, el.dependents, el.children, el.sme, el.allowInput], render, 0);
    if (el.sme) el.sme.addEventListener("change", render);
    updateFlowUI(currentFlow());
    markAllowChips();

    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
