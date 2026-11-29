/* 금액 한글 변환기 — 페이지 연결
   - 숫자 → 계약서 표기(일금 ○○원정)·읽는 말·숫자+단위·갖은자·공문서 표기
   - 앞말(일금/금)·중간 '일' 표기 옵션
   - 한글·한자로 적힌 금액을 숫자로 역변환
   코어: assets/js/amount-korean.js (window.DotoriAmount)
*/
(function () {
  "use strict";

  var A = window.DotoriAmount;
  var UI = window.DotoriUI;
  var C = window.DotoriCore;
  if (!A || !UI) return;

  function $id(id) {
    return document.getElementById(id);
  }

  function setText(el, value) {
    if (!el) return;
    var next = String(value);
    if (el.textContent !== next) el.textContent = next;
  }

  function comma(n) {
    return C && C.comma ? C.comma(n) : Math.round(n).toLocaleString("ko-KR");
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
      amount: $id("ak-amount"),
      prefix: $id("ak-prefix"),
      ilMode: $id("ak-il"),
      contract: $id("ak-contract"),
      read: $id("ak-read"),
      mixed: $id("ak-mixed"),
      hanja: $id("ak-hanja"),
      official: $id("ak-official"),
      check: $id("ak-check"),
      note: $id("ak-note"),
      warn: $id("ak-warn"),
      warnText: $id("ak-warn-text"),
      copy: $id("ak-copy"),
      status: $id("ak-status"),
      chips: $id("ak-chips"),
      rev: $id("ak-rev"),
      revOut: $id("ak-rev-out"),
      revNote: $id("ak-rev-note"),
      revCopy: $id("ak-rev-copy"),
      revStatus: $id("ak-rev-status")
    };
    if (!el.amount) return;

    var last = null;

    function options() {
      return {
        prefix: UI.segmentValue(el.prefix) === "geum" ? "금" : "일금",
        allIl: UI.segmentValue(el.ilMode) !== "lead"
      };
    }

    function paint() {
      var raw = String(el.amount.value || "").replace(/[^0-9]/g, "");
      var value = raw === "" ? NaN : Number(raw);
      var r = isFinite(value) ? A.convert(value, options()) : null;

      if (!r) {
        last = null;
        setText(el.contract, "—");
        setText(el.read, "—");
        setText(el.mixed, "—");
        setText(el.hanja, "—");
        setText(el.official, "—");
        if (el.check) setText(el.check, "—");
        if (el.warn) el.warn.hidden = true;
        if (el.note) {
          el.note.textContent =
            "금액을 넣으면 계약서에 그대로 옮겨 쓸 표기가 나옵니다. 만 원 단위로 넣어도 숫자만 읽습니다.";
        }
        return;
      }

      last = r;
      setText(el.contract, r.contract);
      setText(el.read, r.read + " 원");
      setText(el.mixed, r.mixed);
      setText(el.hanja, r.hanja);
      setText(el.official, r.official);
      if (el.check) setText(el.check, comma(r.value) + "원");

      if (el.note) {
        el.note.textContent =
          "계약서 표기는 변조를 막으려고 '일금'과 '원정'으로 앞뒤를 막고, 중간의 '일'까지 붙여 씁니다. 숫자와 한글 표기가 같은 금액인지 서로 대조해 두세요.";
      }
      if (el.warn) {
        var tooBig = r.value >= 1e16; // 경 단위
        el.warn.hidden = !tooBig;
        if (tooBig && el.warnText) {
          el.warnText.textContent =
            "1경 원이 넘는 금액은 표기 규칙이 문서마다 달라 계산기 범위(9,999경) 안에서만 보여 줍니다.";
        }
      }
    }

    function syncChips() {
      if (!el.chips) return;
      var current = Number(String(el.amount.value || "").replace(/[^0-9]/g, ""));
      Array.prototype.forEach.call(el.chips.querySelectorAll("button[data-amount]"), function (b) {
        b.setAttribute(
          "aria-pressed",
          Number(b.getAttribute("data-amount")) === current ? "true" : "false"
        );
      });
    }

    UI.onInput([el.amount], function () {
      syncChips();
      paint();
    });

    /* 입력을 마치면 세 자리 쉼표로 정리해 읽기 쉽게 (계산은 숫자만 추려서 한다) */
    el.amount.addEventListener("change", function () {
      var raw = String(el.amount.value || "").replace(/[^0-9]/g, "");
      if (raw === "") return;
      el.amount.value = Number(raw).toLocaleString("ko-KR");
      syncChips();
      paint();
    });
    if (el.prefix) UI.bindSegment(el.prefix, paint);
    if (el.ilMode) UI.bindSegment(el.ilMode, paint);

    if (el.chips) {
      Array.prototype.forEach.call(el.chips.querySelectorAll("button[data-amount]"), function (b) {
        b.addEventListener("click", function () {
          el.amount.value = b.getAttribute("data-amount");
          syncChips();
          paint();
        });
      });
    }

    if (el.copy) {
      el.copy.setAttribute("data-label", el.copy.textContent);
      el.copy.addEventListener("click", function () {
        if (!last) {
          if (el.status) el.status.textContent = "금액을 먼저 넣어 주세요.";
          return;
        }
        copyText(last.contract).then(
          function () {
            flash(el.copy, "복사 완료 ✓");
            if (el.status) el.status.textContent = "계약서 표기를 클립보드에 복사했습니다.";
          },
          function () {
            flash(el.copy, "복사 실패");
            if (el.status) el.status.textContent = "복사하지 못했습니다. 화면의 글자를 직접 옮겨 주세요.";
          }
        );
      });
    }

    /* ---- 역변환: 한글·한자 금액 → 숫자 ---- */
    function paintReverse() {
      if (!el.rev) return;
      var text = String(el.rev.value || "").trim();
      if (!text) {
        if (el.revOut) el.revOut.value = "";
        if (el.revNote) el.revNote.textContent = "예: 일금 일억이천만원정 · 3억 5천만 · 1.5억";
        return;
      }
      var v = A.parse(text);
      if (v === null) {
        if (el.revOut) el.revOut.value = "";
        if (el.revNote) {
          el.revNote.textContent =
            "읽지 못했습니다. '일금 일억이천만원정', '3억 5천만', '1.5억' 같은 꼴로 넣어 주세요.";
        }
        return;
      }
      if (el.revOut) el.revOut.value = comma(v) + "원";
      if (el.revNote) {
        el.revNote.textContent =
          "이 금액을 계약서 표기로 바꾸면 ‘" + A.contract(v) + "’입니다.";
      }
    }

    if (el.rev) {
      UI.onInput([el.rev], paintReverse, 120);
      paintReverse();
    }

    if (el.revCopy) {
      el.revCopy.setAttribute("data-label", el.revCopy.textContent);
      el.revCopy.addEventListener("click", function () {
        var v = A.parse(el.rev ? el.rev.value : "");
        if (v === null) {
          if (el.revStatus) el.revStatus.textContent = "먼저 한글 금액을 넣어 주세요.";
          return;
        }
        copyText(comma(v) + "원").then(
          function () {
            flash(el.revCopy, "복사 완료 ✓");
            if (el.revStatus) el.revStatus.textContent = "숫자 금액을 클립보드에 복사했습니다.";
          },
          function () {
            flash(el.revCopy, "복사 실패");
            if (el.revStatus) el.revStatus.textContent = "복사하지 못했습니다. 화면의 숫자를 직접 옮겨 주세요.";
          }
        );
      });
    }

    syncChips();
    paint();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
