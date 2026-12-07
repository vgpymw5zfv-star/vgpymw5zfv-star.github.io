/* 중고거래 안전 점검 — 페이지 연결
   - 확인 항목 15개(가점) + 위험 신호 6개(감점·치명 3개)
   - 안전 점수·등급, 남은 항목, 권장 조치, 위험 신호 경고
   - 체크 상태는 이 브라우저에만 저장(dotori.usedmarket.v1)
   코어: assets/js/used-market.js (window.DotoriUsedMarket)
*/
(function () {
  "use strict";

  var M = window.DotoriUsedMarket;
  var UI = window.DotoriUI;
  if (!M || !UI) return;

  var STORE_KEY = "dotori.usedmarket.v1";
  var GROUPS = {
    a: ["um-a1", "um-a2", "um-a3", "um-a4", "um-a5"],
    b: ["um-b1", "um-b2", "um-b3", "um-b4"],
    c: ["um-c1", "um-c2", "um-c3", "um-c4", "um-c5", "um-c6"]
  };
  var ALL = Object.keys(M.WEIGHTS).concat(Object.keys(M.RISKS));

  function $id(id) {
    return document.getElementById(id);
  }

  function setText(el, value) {
    if (!el) return;
    var next = String(value);
    if (el.textContent !== next) el.textContent = next;
  }

  function copyText(text) {
    function legacy() {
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

    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(legacy);
    }
    return legacy();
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

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function init() {
    var el = {
      role: $id("um-role"),
      method: $id("um-method"),
      score: $id("um-score"),
      sub: $id("um-sub"),
      gauge: $id("um-gauge"),
      done: $id("um-done"),
      risk: $id("um-risk"),
      critical: $id("um-critical"),
      remain: $id("um-remain"),
      advice: $id("um-advice"),
      warnings: $id("um-warnings"),
      copy: $id("um-copy"),
      status: $id("um-copy-status"),
      countA: $id("um-count-a"),
      countB: $id("um-count-b"),
      countC: $id("um-count-c")
    };
    if (!el.score) return;

    var boxes = ALL.map(function (id) {
      return $id(id);
    }).filter(Boolean);
    if (!boxes.length) return;

    var defaultAdvice = el.advice ? el.advice.textContent : "";

    function roleValue() {
      return UI.segmentValue(el.role) === "seller" ? "seller" : "buyer";
    }

    function methodValue() {
      return UI.segmentValue(el.method) === "delivery" ? "delivery" : "direct";
    }

    function checkedIds() {
      return boxes
        .filter(function (b) {
          return b.checked;
        })
        .map(function (b) {
          return b.id;
        });
    }

    function paintCounts() {
      function done(list) {
        return list.filter(function (id) {
          var b = $id(id);
          return b && b.checked;
        }).length;
      }
      setText(el.countA, done(GROUPS.a) + " / " + GROUPS.a.length);
      setText(el.countB, done(GROUPS.b) + " / " + GROUPS.b.length);
      setText(el.countC, done(GROUPS.c) + " / " + GROUPS.c.length);
    }

    function paintWarnings(r) {
      if (!el.warnings) return;
      var blocks = [];
      if (r.criticalLabels.length) {
        blocks.push(
          '<div class="notice notice--warn"><span class="notice__icon" aria-hidden="true">!</span>' +
            "<span><b>치명 신호가 있습니다.</b> 이 거래는 진행하지 말고 대화를 끊은 뒤 신고 채널을 확인하세요.</span></div>"
        );
      }
      r.riskLabels.forEach(function (label) {
        blocks.push(
          '<div class="notice notice--warn"><span class="notice__icon" aria-hidden="true">!</span>' +
            "<span>" + escapeHtml(label) + "</span></div>"
        );
      });
      el.warnings.innerHTML = blocks.join("");
    }

    function update() {
      var r = M.compute({
        checked: checkedIds(),
        role: roleValue(),
        method: methodValue()
      });
      paintCounts();

      if (!r.answered) {
        setText(el.score, "—");
        setText(el.sub, "항목을 체크하면 점수와 등급이 나옵니다");
        if (el.gauge) el.gauge.style.width = "0%";
        [el.done, el.risk, el.critical, el.remain].forEach(function (node) {
          setText(node, "—");
        });
        if (el.advice) setText(el.advice, defaultAdvice);
        if (el.warnings) el.warnings.innerHTML = "";
        return;
      }

      setText(el.score, r.score);
      setText(
        el.sub,
        r.grade + " · " + (roleValue() === "seller" ? "판매자" : "구매자") +
          "·" + (methodValue() === "delivery" ? "택배 거래" : "직거래")
      );
      if (el.gauge) el.gauge.style.width = r.score + "%";
      setText(el.done, r.done + " / " + r.total);
      setText(el.risk, r.riskIds.length ? r.riskIds.length + "개" : "없음");
      setText(
        el.critical,
        r.criticalLabels.length ? "있음 — 등급 위험" : r.riskIds.length ? "없음" : "없음"
      );
      setText(el.remain, r.remain + "개");
      if (el.advice) setText(el.advice, r.advice || defaultAdvice);
      paintWarnings(r);
    }

    /* 저장 — 이 브라우저에만. 서버로 보내지 않는다. */
    function save() {
      try {
        var ids = checkedIds();
        if (ids.length) window.localStorage.setItem(STORE_KEY, JSON.stringify(ids));
        else window.localStorage.removeItem(STORE_KEY);
      } catch (e) {
        /* 저장소를 막아 둔 브라우저는 그냥 넘어간다 */
      }
    }

    function restore() {
      var saved = null;
      try {
        saved = JSON.parse(window.localStorage.getItem(STORE_KEY) || "null");
      } catch (e) {
        saved = null;
      }
      if (!saved || !saved.length) return;
      saved.forEach(function (id) {
        var b = $id(id);
        if (!b || typeof b.checked !== "boolean") return;
        /* '입력 초기화'가 저장 전 상태(빈 체크리스트)로 돌아가도록
           복원 전 값을 요소에 남겨 둔다 — dotori-share·app.js 와 같은 규칙 */
        if (b._dotoriPristine === undefined) {
          b._dotoriPristine = { value: b.value, checked: false };
        }
        b.checked = true;
      });
    }

    boxes.forEach(function (b) {
      b.addEventListener("change", function () {
        update();
        save();
      });
    });

    if (el.role) UI.bindSegment(el.role, update);
    if (el.method) UI.bindSegment(el.method, update);

    if (el.copy) {
      el.copy.addEventListener("click", function () {
        var r = M.compute({ checked: checkedIds(), role: roleValue(), method: methodValue() });
        var role = roleValue();
        var lines;
        if (role === "seller") {
          lines = [
            "안녕하세요, 거래 전에 세 가지만 확인할게요.",
            "1) 입금 확인 후 발송하고 송장 번호를 바로 보내드립니다.",
            "2) 가능하면 플랫폼 안전결제로 진행하겠습니다."
          ];
        } else {
          lines = [
            "안녕하세요, 거래 전에 세 가지만 확인할게요.",
            "1) 오늘 날짜와 이름을 적은 쪽지와 함께 물건 실사진 부탁드립니다.",
            "2) 입금 계좌 예금주가 거래하시는 분과 같은지 확인 부탁드립니다."
          ];
        }
        copyText(lines.join("\n"))
          .then(function () {
            flash(el.copy, "복사됐어요");
            if (el.status) setText(el.status, "확인 문구를 복사했습니다.");
          })
          .catch(function () {
            flash(el.copy, "복사 실패");
          });
      });
    }

    restore();
    update();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
