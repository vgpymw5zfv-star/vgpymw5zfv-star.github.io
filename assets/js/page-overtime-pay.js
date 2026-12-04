/* 연장·야간·휴일 가산수당 계산기 — 페이지 연결
   - 급여 형태(월급·시급), 주 소정근로시간, 5인 이상 여부
   - 이번 달 연장·야간·휴일 근로시간 → 통상시급과 가산수당
   코어: assets/js/overtime-pay.js (window.DotoriOvertime)
*/
(function () {
  "use strict";

  var O = window.DotoriOvertime;
  var UI = window.DotoriUI;
  var C = window.DotoriCore;
  if (!O || !UI) return;

  function $id(id) {
    return document.getElementById(id);
  }

  function setText(el, value) {
    if (!el) return;
    var next = String(value);
    if (el.textContent !== next) el.textContent = next;
  }

  function won(n) {
    return C && C.won ? C.won(n) : Math.round(n).toLocaleString("ko-KR") + "원";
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
      mode: $id("ot-mode"),
      salary: $id("ot-salary"),
      salaryField: $id("ot-salary-field"),
      hourly: $id("ot-hourly"),
      hourlyField: $id("ot-hourly-field"),
      week: $id("ot-week"),
      size: $id("ot-size"),
      ext: $id("ot-ext"),
      nightExt: $id("ot-night-ext"),
      hol: $id("ot-hol"),
      holOver: $id("ot-hol-over"),
      nightHol: $id("ot-night-hol"),
      nightReg: $id("ot-night-reg"),
      value: $id("ot-value"),
      sub: $id("ot-sub"),
      rate: $id("ot-rate"),
      monthHours: $id("ot-month-hours"),
      payExt: $id("ot-pay-ext"),
      payHol: $id("ot-pay-hol"),
      payNight: $id("ot-pay-night"),
      premium: $id("ot-premium"),
      total: $id("ot-total"),
      note: $id("ot-note"),
      warn: $id("ot-warn"),
      warnText: $id("ot-warn-text"),
      rateBody: $id("ot-table-rates-body"),
      exBody: $id("ot-table-ex-body"),
      text: $id("ot-text"),
      copy: $id("ot-copy"),
      status: $id("ot-status")
    };
    if (!el.salary) return;

    var last = null;

    function modeValue() {
      return UI.segmentValue(el.mode) === "hourly" ? "hourly" : "monthly";
    }

    function paintFields() {
      var hourly = modeValue() === "hourly";
      if (el.salaryField) el.salaryField.hidden = hourly;
      if (el.hourlyField) el.hourlyField.hidden = !hourly;
      if (el.size) {
        var five = UI.segmentValue(el.size) !== "small";
        /* 5인 미만이면 야간 가산이 없어 야간 칸 안내를 바꾼다 */
        [el.nightExt, el.nightHol, el.nightReg].forEach(function (input) {
          if (!input) return;
          var field = input.closest(".field");
          if (field) field.style.opacity = five ? "1" : "0.5";
          input.disabled = !five;
        });
      }
    }

    function options() {
      return {
        mode: modeValue(),
        salary: el.salary ? el.salary.value : 0,
        hourly: el.hourly ? el.hourly.value : 0,
        weekHours: el.week ? el.week.value : 40,
        size5: (UI.segmentValue(el.size) || "five") !== "small",
        ext: el.ext ? el.ext.value : 0,
        nightExt: el.nightExt ? el.nightExt.value : 0,
        hol: el.hol ? el.hol.value : 0,
        holOver: el.holOver ? el.holOver.value : 0,
        nightHol: el.nightHol ? el.nightHol.value : 0,
        nightReg: el.nightReg ? el.nightReg.value : 0
      };
    }

    function paintRates(r) {
      if (!el.rateBody) return;
      var rows = O.rateTable(r.hourly, r.size5);
      el.rateBody.innerHTML = rows
        .map(function (row) {
          return (
            "<tr>" +
            '<th scope="row">' + row.name + "</th>" +
            '<td data-label="배수">' + row.mult + "배</td>" +
            '<td data-label="1시간당">' + won(row.unit) + "</td>" +
            '<td data-label="언제" class="is-text">' + row.note + "</td>" +
            "</tr>"
          );
        })
        .join("");
    }

    function paintExamples(r) {
      if (!el.exBody) return;
      var h = r.hourly;
      var f = r.size5 ? 1.5 : 1;
      var holF = r.size5 ? 1.5 : 1;
      var rows = [
        ["연장 10시간", "10시간 × " + won(h) + " × " + f, Math.floor(10 * h * f)],
        ["연장 20시간", "20시간 × " + won(h) + " × " + f, Math.floor(20 * h * f)],
        ["연장 40시간", "40시간 × " + won(h) + " × " + f, Math.floor(40 * h * f)],
        ["휴일 8시간 1회", "8시간 × " + won(h) + " × " + holF, Math.floor(8 * h * holF)],
        ["휴일 8시간 4회", "32시간 × " + won(h) + " × " + holF, Math.floor(32 * h * holF)]
      ];
      el.exBody.innerHTML = rows
        .map(function (row) {
          return (
            "<tr>" +
            '<th scope="row">' + row[0] + "</th>" +
            '<td data-label="계산" class="is-text">' + row[1] + "</td>" +
            '<td data-label="금액">' + won(row[2]) + "</td>" +
            "</tr>"
          );
        })
        .join("");
    }

    function paint() {
      paintFields();
      var r = O.calc(options());
      last = r;

      setText(el.value, won(r.total));
      setText(
        el.sub,
        "통상시급 " + won(r.hourlyOut) + " · " + (r.size5 ? "5인 이상 가산 적용" : "5인 미만 가산 없음")
      );
      setText(el.rate, won(r.hourlyOut));
      setText(el.monthHours, r.monthHours + "시간");
      setText(el.payExt, won(r.extPay));
      setText(el.payHol, won(r.holPay));
      setText(el.payNight, won(r.nightPay));
      setText(el.premium, won(r.premium));
      setText(el.total, won(r.total));

      if (el.note) {
        var parts = [];
        parts.push(
          "통상시급은 " + (r.mode === "monthly" ? "월 통상임금 ÷ " + r.monthHours + "시간" : "입력한 시급") +
            "으로 계산했습니다. 주휴 " + (Math.round(r.weeklyHoliday * 100) / 100) + "시간이 포함된 값입니다."
        );
        if (!r.size5) {
          parts.push("상시 5인 미만 사업장은 근로기준법 §56 가산이 적용되지 않아, 근로한 시간의 1배만 계산했습니다.");
        }
        if (r.hoursTotal === 0) {
          parts.push("연장·휴일 근로시간을 넣으면 이번 달 추가 지급액이 바로 계산됩니다.");
        }
        el.note.textContent = parts.join(" ");
      }

      if (el.warn) {
        var show = r.overLimit;
        el.warn.hidden = !show;
        if (show && el.warnText) {
          setText(
            el.warnText,
            "연장근로가 월 " + Math.round(r.monthExtLimit) + "시간(주 12시간)을 넘습니다. 근로기준법 §53의 한도를 넘는 연장은 위법 소지가 있으니, 근무일지와 승인 기록을 남겨 두세요."
          );
        }
      }

      paintRates(r);
      paintExamples(r);
      if (el.text) el.text.value = O.summary(r);
    }

    UI.onInput(
      [el.salary, el.hourly, el.week, el.ext, el.nightExt, el.hol, el.holOver, el.nightHol, el.nightReg],
      paint
    );

    /* 금액 칸은 입력을 마쳤을 때 세 자리 쉼표로 정리 */
    [el.salary, el.hourly].forEach(function (input) {
      if (!input) return;
      input.addEventListener("change", function () {
        var typed = String(input.value || "");
        /* 음수는 0으로 바꾸지 않고 비운다 — 음수를 양수로 바꾸면 가짜 결과가 나온다 */
        if (/^\s*-/.test(typed)) {
          input.value = "";
          paint();
          return;
        }
        var raw = typed.replace(/[^0-9]/g, "");
        if (raw === "") {
          paint();
          return;
        }
        input.value = Number(raw).toLocaleString("ko-KR");
        paint();
      });
    });

    if (el.mode) UI.bindSegment(el.mode, paint);
    if (el.size) UI.bindSegment(el.size, paint);

    if (el.copy) {
      el.copy.setAttribute("data-label", el.copy.textContent);
      el.copy.addEventListener("click", function () {
        if (!last) return;
        copyText(O.summary(last)).then(
          function () {
            flash(el.copy, "복사 완료 ✓");
            if (el.status) el.status.textContent = "계산 요약을 클립보드에 복사했습니다.";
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
