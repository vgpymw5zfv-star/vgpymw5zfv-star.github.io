/* 국민연금 예상 수령액 계산기 — 페이지 연결
   - 출생연도·가입기간·B값(A값)으로 기본연금액과 예상 월 수령액
   - 조기(최대 5년)·연기(최대 5년) 조정, 손익분기 나이
   - 가입기간별 표, 조기·연기 지급률 표, 요약 복사
   코어: assets/js/pension.js (window.DotoriPension)
*/
(function () {
  "use strict";

  var D = window.DotoriPension;
  var UI = window.DotoriUI;
  if (!D || !UI) return;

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

  function ageText(age) {
    var whole = Math.floor(age + 1e-9);
    var months = Math.round((age - whole) * 12);
    if (months === 12) return whole + 1 + "세";
    return whole + "세" + (months > 0 ? " " + months + "개월" : "");
  }

  function init() {
    var el = {
      birth: $id("pn-birth"),
      years: $id("pn-years"),
      months: $id("pn-months"),
      b: $id("pn-b"),
      a: $id("pn-a"),
      spouse: $id("pn-spouse"),
      family: $id("pn-family"),
      timing: $id("pn-timing"),
      shift: $id("pn-shift"),
      shiftField: $id("pn-shift-field"),
      monthly: $id("pn-monthly"),
      sub: $id("pn-sub"),
      baseAnnual: $id("pn-base-annual"),
      rate: $id("pn-rate"),
      start: $id("pn-start"),
      familyOut: $id("pn-family-out"),
      normal: $id("pn-normal"),
      replacement: $id("pn-replacement"),
      note: $id("pn-note"),
      warn: $id("pn-warn"),
      warnText: $id("pn-warn-text"),
      career: $id("pn-career"),
      timingTable: $id("pn-timing-table"),
      text: $id("pn-text"),
      copy: $id("pn-copy"),
      status: $id("pn-status")
    };

    if (!el.birth) return;

    var last = null;

    function readOptions() {
      var years = Math.round(D.num(el.years ? el.years.value : 20, 0, 0, 50));
      var months = Math.round(D.num(el.months ? el.months.value : 0, 0, 0, 11));
      return {
        birthYear: el.birth.value,
        months: years * 12 + months,
        b: el.b ? el.b.value : 3000000,
        a: el.a ? el.a.value : D.A_2026,
        spouse: !!(el.spouse && el.spouse.checked),
        family: el.family ? el.family.value : 0,
        mode: UI.segmentValue(el.timing) || "normal",
        years: UI.segmentValue(el.shift) || 1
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

    function paintCareer(r) {
      if (!el.career) return;
      var body = el.career.querySelector("tbody");
      var rows = D.byCareer({
        birthYear: r.birthYear,
        b: r.b,
        a: r.a,
        spouse: r.spouse,
        family: r.family
      });
      rowsHtml(
        body,
        rows.map(function (row) {
          return {
            head: row.years + "년",
            on: Math.round(r.months / 12) === row.years,
            labels: ["예상 월 수령액", "기본연금액(월)"],
            cells: [D.won(row.monthly), D.won(row.base)]
          };
        })
      );
    }

    function paintTimingTable(r) {
      if (!el.timingTable) return;
      var body = el.timingTable.querySelector("tbody");
      var items = [];
      [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].forEach(function (k) {
        var mode = k < 0 ? "early" : k > 0 ? "delay" : "normal";
        var years = Math.abs(k);
        var factor = D.timingFactor(mode, years);
        var annual = r.baseAnnual * r.paymentRate * factor + r.familyAnnual;
        items.push({
          head:
            k === 0
              ? "정상 (" + r.startAge + "세)"
              : (k < 0 ? "조기 " + years + "년 (" + (r.startAge - years) + "세)" : "연기 " + years + "년 (" + (r.startAge + years) + "세)"),
          on: r.mode === mode && (mode === "normal" || r.years === years),
          labels: ["지급률", "예상 월 수령액"],
          cells: [Math.round(factor * 100) + "%", D.won(annual / 12)]
        });
      });
      rowsHtml(body, items);
    }

    function paint() {
      var r = D.calc(readOptions());
      last = r;

      setText(el.monthly, D.won(r.adjustedMonthly));
      setText(el.sub, "정상 수령 시 월 " + D.won(r.normalMonthly) + " · " + r.startAgeActual + "세부터");
      setText(el.baseAnnual, D.won(r.baseAnnual));
      setText(el.rate, (r.paymentRate * 100).toFixed(1) + "%");
      setText(el.start, r.startAgeActual + "세");
      setText(el.familyOut, D.won(r.familyMonthly));
      setText(el.normal, D.won(r.normalMonthly));
      setText(el.replacement, r.replacement.toFixed(1) + "%");

      var notes = [];
      if (!r.eligible) {
        notes.push("가입기간이 10년(120개월)에 못 미쳐 노령연금 수급 요건을 채우지 못했습니다. 이 경우 노령연금 대신 그동안 낸 보험료에 이자를 더한 반환일시금을 받습니다.");
      } else if (r.mode === "normal") {
        notes.push("기본연금액에 가입기간 지급률을 곱하고 부양가족연금을 더한 값입니다. 2026년 A값 " + D.won(D.A_2026) + "과 2026년 이후 가입기간 비례상수 1.29를 적용했습니다.");
      } else if (r.mode === "early") {
        notes.push("조기 수령은 1년당 6%씩 깎입니다. 부양가족연금은 감액 대상이 아니라 그대로 더합니다." + (r.breakEvenAge ? " 정상 수령과 누적액이 같아지는 나이는 약 " + ageText(r.breakEvenAge) + "입니다." : ""));
      } else {
        notes.push("연기는 1년당 7.2%씩 늘어납니다. 최대 5년까지 미룰 수 있고, 그 사이에는 연금을 받지 못합니다." + (r.breakEvenAge ? " 정상 수령 누적액을 따라잡는 나이는 약 " + ageText(r.breakEvenAge) + "입니다." : ""));
      }
      setText(el.note, notes.join(" "));

      if (el.warn) {
        var msg = "";
        if (!r.eligible) {
          msg = "가입기간 10년 미만입니다. 노령연금 대신 반환일시금 대상이므로 아래 금액은 참고용입니다.";
        } else if (r.mode === "early" && !r.earlyEligible) {
          msg = "조기 노령연금은 연금 수급 시점의 소득이 A값(" + D.won(r.a) + ") 이하일 때만 신청할 수 있습니다. B값이 A값보다 큽니다.";
        } else if (r.mode === "early" && r.months < 240) {
          msg = "가입기간이 20년이 안 되면 기본연금액의 지급률이 100%보다 낮습니다. 조기 수령을 하면 두 번 깎이는 셈이니 표를 함께 확인하세요.";
        }
        el.warn.hidden = !msg;
        if (msg) setText(el.warnText, msg);
      }

      paintCareer(r);
      paintTimingTable(r);
      if (el.text) el.text.value = D.summary(r);

      if (el.shiftField) {
        var normal = UI.segmentValue(el.timing) === "normal" || UI.segmentValue(el.timing) === null;
        el.shiftField.hidden = normal;
      }
    }

    UI.onInput([el.birth, el.years, el.months, el.b, el.a, el.family], paint, 0);

    function bindThousands(input) {
      if (!input) return;
      input.addEventListener("focus", function () {
        input.value = input.value.replace(/,/g, "");
      });
      input.addEventListener("blur", function () {
        if (input.value.trim() === "") return;
        input.value = D.comma(D.num(input.value, 0, 0, 1e9));
      });
    }
    bindThousands(el.b);
    bindThousands(el.a);
    if (el.b) el.b.value = D.comma(D.num(el.b.value, 3000000, 0, 1e9));
    if (el.a) el.a.value = D.comma(D.num(el.a.value, D.A_2026, 0, 1e9));
    if (el.spouse) el.spouse.addEventListener("change", paint);

    if (el.timing) {
      UI.bindSegment(el.timing, function (value) {
        if (el.shiftField) el.shiftField.hidden = value === "normal";
        paint();
      });
    }
    if (el.shift) UI.bindSegment(el.shift, paint);

    if (el.copy) {
      el.copy.setAttribute("data-label", el.copy.textContent);
      el.copy.addEventListener("click", function () {
        if (!last) return;
        copyText(D.summary(last)).then(
          function () {
            flash(el.copy, "복사 완료 ✓");
            if (el.status) el.status.textContent = "예상 연금액 요약을 클립보드에 복사했습니다.";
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
