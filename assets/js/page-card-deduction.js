/* 신용카드·체크카드 소득공제 계산기 — 페이지 연결
   - 총급여(만원)·자녀 수·카드 사용액(만원) → 2026년 소득공제액·예상 절세액
   - 카드별 공제액 표, 체크카드 전환 효과 표, 요약 복사
   코어: assets/js/card-deduction.js (window.DotoriCard)
*/
(function () {
  "use strict";

  var D = window.DotoriCard;
  var UI = window.DotoriUI;
  var Core = window.DotoriCore;
  if (!D || !UI) return;

  var MAN = 10000;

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
      gross: $id("cd-gross"),
      children: $id("cd-children"),
      credit: $id("cd-credit"),
      debit: $id("cd-debit"),
      trad: $id("cd-traditional"),
      transit: $id("cd-transit"),
      culture: $id("cd-culture"),
      deduction: $id("cd-deduction"),
      sub: $id("cd-sub"),
      minimum: $id("cd-minimum"),
      used: $id("cd-used-total"),
      subject: $id("cd-subject"),
      saving: $id("cd-saving"),
      limit: $id("cd-limit"),
      noDeduction: $id("cd-no-deduction"),
      note: $id("cd-note"),
      warn: $id("cd-warn"),
      warnText: $id("cd-warn-text"),
      detail: $id("cd-detail"),
      shift: $id("cd-shift"),
      text: $id("cd-text"),
      copy: $id("cd-copy"),
      status: $id("cd-status")
    };

    if (!el.gross) return;

    var last = null;

    function manValue(input, fallback) {
      return D.num(input ? input.value : 0, fallback === undefined ? 0 : fallback, 0, 1e8) * MAN;
    }

    function childrenValue() {
      return Math.round(D.num(UI.segmentValue(el.children), 0, 0, 9));
    }

    function options() {
      return {
        gross: manValue(el.gross, 5000),
        children: childrenValue(),
        credit: manValue(el.credit),
        debit: manValue(el.debit),
        traditional: manValue(el.trad),
        transit: manValue(el.transit),
        culture: manValue(el.culture)
      };
    }

    function rowsHtml(body, items) {
      if (!body) return;
      body.innerHTML = items
        .map(function (it) {
          return (
            "<tr" + (it.on ? ' class="is-current"' : "") + ">" +
            '<th scope="row">' + it.head + "</th>" +
            it.cells
              .map(function (c, i) {
                return '<td data-label="' + (it.labels[i] || "") + '">' + c + "</td>";
              })
              .join("") +
            "</tr>"
          );
        })
        .join("");
    }

    function paintDetail(r) {
      if (!el.detail) return;
      var body = el.detail.querySelector("tbody");
      var rateLabel = function (pct) {
        return pct + "%";
      };
      rowsHtml(body, [
        {
          head: "신용카드",
          labels: ["공제율", "사용액", "공제액"],
          cells: [rateLabel(15), D.won(r.credit), D.won(r.parts.credit)]
        },
        {
          head: "체크카드·현금영수증",
          labels: ["공제율", "사용액", "공제액"],
          cells: [rateLabel(30), D.won(r.debit), D.won(r.parts.debit)]
        },
        {
          head: "문화체육",
          labels: ["공제율", "사용액", "공제액"],
          cells: [
            r.cultureEligible ? rateLabel(30) : "일반 사용분",
            D.won(r.culture),
            D.won(r.parts.culture)
          ]
        },
        {
          head: "전통시장",
          labels: ["공제율", "사용액", "공제액"],
          cells: [rateLabel(40), D.won(r.traditional), D.won(r.parts.traditional)]
        },
        {
          head: "대중교통",
          labels: ["공제율", "사용액", "공제액"],
          cells: [rateLabel(40), D.won(r.transit), D.won(r.parts.transit)]
        }
      ]);
    }

    function paintShift(r) {
      if (!el.shift) return;
      var body = el.shift.querySelector("tbody");
      rowsHtml(
        body,
        [500000, 1000000, 2000000, 3000000].map(function (amount) {
          var s = D.shiftEffect(r, amount);
          return {
            head: D.won(amount),
            on: false,
            labels: ["전환 후 공제액", "늘어나는 공제액"],
            cells: [D.won(s.deduction), s.extra > 0 ? "+" + D.won(s.extra) : "0원"]
          };
        })
      );
    }

    function savingOf(r) {
      if (!Core || !Core.estimateIncomeTax) return 0;
      var est = Core.estimateIncomeTax(r.gross / MAN);
      var rate = est && typeof est.marginalRate === "number" ? est.marginalRate : 0.15;
      return Math.round(r.deduction * rate * 1.1);
    }

    function paint() {
      var r = D.calc(options());
      last = r;
      var saving = savingOf(r);

      setText(el.deduction, D.won(r.deduction));
      setText(
        el.sub,
        "총급여 " + D.won(r.gross) + " · 최저사용금액 " + D.won(r.minUse) + " 초과분 기준"
      );
      setText(el.minimum, D.won(r.minUse));
      setText(el.used, D.won(r.total));
      setText(el.subject, D.won(r.subject));
      setText(el.saving, D.won(saving));
      setText(el.limit, D.won(r.baseLimit) + (r.extra ? " + " + D.won(r.extra) : ""));
      setText(el.noDeduction, D.won(r.noDeduction));

      var notes = [
        "소득공제액은 세금에서 바로 빼 주는 금액이 아니라 과세표준을 줄여 주는 금액입니다. 위 절세액은 총급여만으로 계산한 간이 추정치입니다."
      ];
      if (r.culture && !r.cultureEligible) {
        notes.push("총급여 7천만 원을 넘어 문화체육 사용분 30% 대신 신용카드 15%로 계산했습니다.");
      }
      setText(el.note, notes.join(" "));

      if (el.warn) {
        var msg = "";
        if (r.total <= 0) {
          msg = "카드 사용액이 0원입니다. 2026년 사용분을 넣으면 공제액이 계산됩니다.";
        } else if (r.minGap > 0) {
          msg = "최저사용금액까지 " + D.won(r.minGap) + " 모자랍니다. 최저사용금액(총급여의 25%)까지는 공제 대상에 들어가지 않습니다.";
        } else if (r.deduction < r.subject) {
          msg = "공제한도에 걸려 " + D.won(r.subject - r.deduction) + "은 공제되지 않았습니다. 전통시장·대중교통 사용분은 한도와 별도로 추가공제됩니다.";
        }
        el.warn.hidden = !msg;
        if (msg) setText(el.warnText, msg);
      }

      paintDetail(r);
      paintShift(r);
      if (el.text) el.text.value = D.summary(r);
    }

    UI.onInput(
      [el.gross, el.credit, el.debit, el.trad, el.transit, el.culture],
      paint
    );
    if (el.children) UI.bindSegment(el.children, paint);

    if (el.copy) {
      el.copy.setAttribute("data-label", el.copy.textContent);
      el.copy.addEventListener("click", function () {
        if (!last) return;
        copyText(D.summary(last)).then(
          function () {
            flash(el.copy, "복사 완료 ✓");
            if (el.status) el.status.textContent = "연말정산 제출용 요약을 클립보드에 복사했습니다.";
          },
          function () {
            flash(el.copy, "복사 실패");
            if (el.status) el.status.textContent = "복사하지 못했습니다. 화면의 숫자를 직접 옮겨 주세요.";
          }
        );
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
