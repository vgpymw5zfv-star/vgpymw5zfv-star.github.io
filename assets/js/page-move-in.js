/* 이사·입주 체크리스트 — 페이지 연결
   - 이사일·계약일·계약 형태·보증금·월세·권역·차량/인터넷/가스 여부
   - 전입신고 14일·확정일자·임대차 신고 30일·우편물 전송 3개월을 날짜로 정리
   코어: assets/js/move-in.js (window.DotoriMove)
*/
(function () {
  "use strict";

  var M = window.DotoriMove;
  var UI = window.DotoriUI;
  var C = window.DotoriCore;
  if (!M || !UI) return;

  function $id(id) {
    return document.getElementById(id);
  }

  function setText(el, value) {
    if (!el) return;
    var next = String(value);
    if (el.textContent !== next) el.textContent = next;
  }

  function setHTML(el, html) {
    if (!el) return;
    if (el._html === html) return;
    el.innerHTML = html;
    el._html = html;
  }

  function sub(text) {
    return text ? '<small class="muted-sm"> ' + text + "</small>" : "";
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

  function isoToday() {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  function shiftIso(baseIso, days) {
    var ts = Date.parse(baseIso + "T00:00:00Z");
    if (!isFinite(ts)) return "";
    var d = new Date(ts + days * 86400000);
    var mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    var dd = String(d.getUTCDate()).padStart(2, "0");
    return d.getUTCFullYear() + "-" + mm + "-" + dd;
  }

  function shortKorean(iso) {
    if (!iso) return "—";
    var t = Date.parse(iso + "T00:00:00Z");
    if (!isFinite(t)) return iso;
    var d = new Date(t);
    var days = ["일", "월", "화", "수", "목", "금", "토"];
    return d.getUTCFullYear() + "." + (d.getUTCMonth() + 1) + "." + d.getUTCDate() + " (" + days[d.getUTCDay()] + ")";
  }

  function ddayLabel(n) {
    if (n === null || n === undefined) return "—";
    if (n === 0) return "오늘";
    return n > 0 ? "D-" + n : "D+" + Math.abs(n);
  }

  function init() {
    var el = {
      move: $id("mv-date"),
      contract: $id("mv-contract"),
      deal: $id("mv-deal"),
      deposit: $id("mv-deposit"),
      rent: $id("mv-rent"),
      depositFields: $id("mv-rent-fields"),
      region: $id("mv-region"),
      car: $id("mv-car"),
      internet: $id("mv-internet"),
      gas: $id("mv-gas"),
      value: $id("mv-dday"),
      sub: $id("mv-sub"),
      jumin: $id("mv-jumin"),
      fixed: $id("mv-fixed"),
      report: $id("mv-report"),
      post: $id("mv-post"),
      next: $id("mv-next"),
      note: $id("mv-note"),
      warn: $id("mv-warn"),
      warnText: $id("mv-warn-text"),
      planBody: $id("mv-plan-body"),
      progress: $id("mv-progress"),
      progressBar: $id("mv-progress-bar"),
      progressRate: $id("mv-progress-rate"),
      checks: document.querySelectorAll("[data-mv-check]"),
      text: $id("mv-text"),
      copy: $id("mv-copy"),
      status: $id("mv-status"),
      reset: $id("mv-reset"),
      resetChecks: $id("mv-reset2")
    };
    if (!el.move) return;

    /* 처음 열 때: 이사일은 3주 뒤, 계약일은 이사일 30일 전 */
    if (!el.move.value) {
      el.move.value = shiftIso(isoToday(), 21);
    }
    if (el.contract && !el.contract.value) {
      el.contract.value = shiftIso(el.move.value, -30);
    }

    var last = null;

    function dealValue() {
      return UI.segmentValue(el.deal) === "own" ? "own" : "rent";
    }

    function paintFields() {
      var rent = dealValue() === "rent";
      if (el.depositFields) el.depositFields.hidden = !rent;
    }

    function options() {
      var depositMan = el.deposit ? Number(String(el.deposit.value).replace(/[^0-9]/g, "")) || 0 : 0;
      var rentWon = el.rent ? Number(String(el.rent.value).replace(/[^0-9]/g, "")) || 0 : 0;
      return {
        moveDate: el.move.value,
        contractDate: el.contract ? el.contract.value : "",
        deal: dealValue(),
        deposit: depositMan * 10000,
        rent: rentWon * 10000,
        region: UI.segmentValue(el.region) === "other" ? "other" : "same",
        car: el.car ? el.car.checked : false,
        internet: el.internet ? el.internet.checked : true,
        gas: el.gas ? el.gas.checked : true
      };
    }

    function paintPlan(r) {
      if (!el.planBody) return;
      el.planBody.innerHTML = r.plan
        .map(function (item) {
          var badgeCls = item.tag === "법정" ? " badge--good" : item.tag === "필수" ? " badge--warn" : "";
          return (
            "<tr" +
            (item.passed ? ' class="is-past"' : "") +
            ">" +
            '<th scope="row">' +
            item.when +
            '<span class="cell-sub">' +
            shortKorean(item.iso) +
            "</span></th>" +
            '<td data-label="할 일"><b>' +
            item.title +
            '</b> <span class="badge' +
            badgeCls +
            '">' +
            item.tag +
            "</span></td>" +
            '<td data-label="확인할 것" class="is-text">' +
            item.detail +
            "</td>" +
            "</tr>"
          );
        })
        .join("");
    }

    /* 체크 상태는 이 브라우저에만 저장한다 (서버 전송 없음) */
    var STORE_KEY = "dotori.movein.v1";

    function readStore() {
      try {
        var raw = window.localStorage.getItem(STORE_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch (e) {
        return {};
      }
    }

    function writeStore(data) {
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(data));
      } catch (e) {
        /* 저장이 막혀도 체크 기능은 그대로 동작한다 */
      }
    }

    function saveChecks() {
      var data = {};
      el.checks.forEach(function (box) {
        if (box.checked) data[box.getAttribute("data-mv-check")] = true;
      });
      writeStore(data);
    }

    function paintChecks() {
      var done = 0;
      el.checks.forEach(function (box) {
        if (box.checked) done += 1;
      });
      var pct = el.checks.length ? Math.round((done / el.checks.length) * 100) : 0;
      if (el.progress) setText(el.progress, done + " / " + el.checks.length + " 완료");
      if (el.progressRate) setText(el.progressRate, pct);
      if (el.progressBar) el.progressBar.style.width = pct + "%";
    }

    function paint() {
      paintFields();
      var r = M.calc(options());
      last = r;

      setText(el.value, ddayLabel(r.dday));
      setText(el.sub, r.moveKorean + " · " + (r.dday === 0 ? "오늘 이사" : r.dday > 0 ? r.dday + "일 남음" : Math.abs(r.dday) + "일 지남"));

      setHTML(
        el.jumin,
        shortKorean(r.juminIso) +
          sub(r.juminLeft >= 0 ? (r.juminLeft === 0 ? "· 오늘 마감" : "· D-" + r.juminLeft) : "· 기한 지남")
      );
      setHTML(el.fixed, shortKorean(r.fixedIso) + sub("· 이사 당일"));
      setHTML(
        el.report,
        r.reportRequired ? shortKorean(r.reportIso) + sub("· 대상") : r.reportLabel
      );
      setHTML(
        el.post,
        shortKorean(r.postEndIso) + sub(r.postFee ? "· " + won(r.postFee) : "· 무료")
      );
      /* 지난 법정 기한이 있으면 미래 일정보다 먼저 '가장 급한 마감'으로 보여 준다
         (r.next는 지난 항목을 건너뛰므로 경고와 모순될 수 있다) */
      var overdue = [];
      if (r.juminPassed) overdue.push({ title: "전입신고 법정 기한", left: r.juminLeft });
      if (r.reportPassed) overdue.push({ title: "주택 임대차 신고 기한", left: r.reportLeft });
      overdue.sort(function (a, b) {
        return a.left - b.left;
      });
      setHTML(
        el.next,
        overdue.length
          ? overdue[0].title + sub("· 기한 지남 D+" + Math.abs(overdue[0].left))
          : r.next
          ? r.next.title + sub(r.next.dday === 0 ? "· 오늘" : "· D-" + r.next.dday)
          : "남은 할 일이 없습니다"
      );

      if (el.note) {
        var bits = [];
        bits.push("전입신고는 이사한 날부터 14일 이내(주민등록법 §16), 확정일자는 이사 당일에 받는 것이 안전합니다.");
        if (r.reportRequired) {
          bits.push("보증금 6천만 원 초과 또는 월세 30만 원 초과 계약이라 임대차 신고 대상입니다.");
        } else if (r.deal === "rent") {
          bits.push("보증금 6천만 원 이하·월세 30만 원 이하라 임대차 신고 대상은 아니지만, 전입신고와 확정일자는 그대로 챙기세요.");
        }
        el.note.textContent = bits.join(" ");
      }

      if (el.warn) {
        var messages = [];
        if (r.juminPassed) {
          messages.push(
            "전입신고 기한(" + shortKorean(r.juminIso) + ")이 지났습니다. 늦은 기간에 따라 5천~5만 원 과태료가 붙고, 대항력도 그만큼 늦게 생깁니다. 지금 바로 정부24나 주민센터에서 신고하세요."
          );
        }
        if (r.reportPassed) {
          messages.push("임대차 신고 기한(계약일 +30일)이 지났습니다. 과태료 2만~30만 원 대상이 될 수 있으니 관할 주민센터에 먼저 문의하세요.");
        } else if (r.reportBeforeMove) {
          messages.push("임대차 신고 기한이 이사일보다 앞입니다. 이사 전에 신고를 마쳐야 하니, 전입신고 때 계약서를 함께 내는 방법으로 처리하세요.");
        }
        el.warn.hidden = messages.length === 0;
        if (el.warnText) el.warnText.textContent = messages.join(" ");
      }

      paintPlan(r);
      paintChecks();
      if (el.text) el.text.value = M.summary(r);
    }

    UI.onInput([el.move, el.contract, el.deposit, el.rent], paint);
    if (el.deal) UI.bindSegment(el.deal, paint);
    if (el.region) UI.bindSegment(el.region, paint);
    [el.car, el.internet, el.gas].forEach(function (box) {
      if (box) box.addEventListener("change", paint);
    });

    if (el.reset) {
      el.reset.addEventListener("click", function () {
        el.move.value = shiftIso(isoToday(), 21);
        if (el.contract) el.contract.value = shiftIso(el.move.value, -30);
        paint();
      });
    }

    if (el.resetChecks) {
      el.resetChecks.addEventListener("click", function () {
        el.checks.forEach(function (box) {
          box.checked = false;
        });
        try {
          window.localStorage.removeItem(STORE_KEY);
        } catch (e) {
          /* 무시 */
        }
        paintChecks();
      });
    }

    /* 저장된 체크 복원 */
    var saved = readStore();
    el.checks.forEach(function (box) {
      if (saved[box.getAttribute("data-mv-check")]) box.checked = true;
    });

    document.addEventListener("change", function (evt) {
      if (evt.target && evt.target.hasAttribute && evt.target.hasAttribute("data-mv-check")) {
        saveChecks();
        paintChecks();
      }
    });

    if (el.copy) {
      el.copy.setAttribute("data-label", el.copy.textContent);
      el.copy.addEventListener("click", function () {
        if (!last) return;
        copyText(M.summary(last)).then(
          function () {
            flash(el.copy, "복사 완료 ✓");
            if (el.status) el.status.textContent = "일정 요약을 클립보드에 복사했습니다.";
          },
          function () {
            flash(el.copy, "복사 실패");
            if (el.status) el.status.textContent = "복사하지 못했습니다. 화면의 날짜를 직접 옮겨 주세요.";
          }
        );
      });
    }

    paint();
    /* 기본 날짜를 채운 뒤라 빈 상태 판정을 다시 해 초기 결과를 바로 보여 준다 */
    if (window.DotoriKit && window.DotoriKit.refresh) window.DotoriKit.refresh();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
