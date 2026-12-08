/* ==========================================================================
   도토리랩 — 통합 페이지 탭 (하나의 도구 안에서 계산 종류 전환)
   - [data-segment="page-mode"] 버튼 ↔ [data-mode-panel] 패널
   - ?mode=<slug> 로 상태를 남겨 공유·새로고침에서도 같은 탭이 열린다
   - 탭을 바꾸면 resize 를 한 번 보내 차트·인사이트가 새 폭으로 다시 그려진다
   ========================================================================== */
(function () {
  "use strict";

  var doc = document;
  var group = doc.querySelector('[data-segment="page-mode"]');
  var panels = doc.querySelectorAll("[data-mode-panel]");
  if (!group || !panels.length) return;

  var h1Node = doc.querySelector(".page-head h1");
  var baseH1 = h1Node ? h1Node.textContent : "";
  var baseTitle = doc.title;
  var leadNode = doc.querySelector(".page-head .lead");
  var baseLead = leadNode ? leadNode.innerHTML : "";

  function list() {
    return Array.prototype.map.call(panels, function (p) {
      return p.getAttribute("data-mode-panel");
    });
  }

  function activate(key, opts) {
    opts = opts || {};
    if (list().indexOf(key) < 0) key = "__main";

    Array.prototype.forEach.call(panels, function (p) {
      var on = p.getAttribute("data-mode-panel") === key;
      p.hidden = !on;
      if (on) {
        p.classList.add("is-active");
      } else {
        p.classList.remove("is-active");
      }
    });

    Array.prototype.forEach.call(group.querySelectorAll("button[data-value]"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-value") === key ? "true" : "false");
    });

    doc.body.setAttribute("data-page-mode", key);

    /* 탭에 맞춰 큰 제목·브라우저 제목을 바꿔 무엇을 보고 있는지 분명히 한다 */
    var panel = doc.querySelector('[data-mode-panel="' + key + '"]');
    if (h1Node && panel) {
      var h1 = panel.getAttribute("data-h1");
      h1Node.textContent = h1 || baseH1;
    }
    if (leadNode) {
      var leadSrc = panel ? panel.querySelector("[data-mode-lead]") : null;
      leadNode.innerHTML = leadSrc ? leadSrc.innerHTML : baseLead;
    }
    if (panel && panel.getAttribute("data-doc-title")) {
      doc.title = panel.getAttribute("data-doc-title");
    } else if (baseTitle) {
      doc.title = baseTitle;
    }

    if (opts.syncUrl && window.history && history.replaceState) {
      var u = new URL(location.href);
      if (key === "__main") {
        u.searchParams.delete("mode");
      } else {
        u.searchParams.set("mode", key);
      }
      var q = u.searchParams.toString();
      history.replaceState(null, "", u.pathname + (q ? "?" + q : "") + u.hash);
    }

    /* 차트는 숨김 상태에서 폭 0으로 그려질 수 있어, 보이게 한 뒤 다시 계산하게 한다 */
    window.dispatchEvent(new Event("resize"));
    doc.dispatchEvent(new CustomEvent("dotori:mode", { detail: { mode: key } }));

    if (opts.scroll) {
      var target = doc.querySelector(".mode-tabs") || doc.querySelector('[data-mode-panel="' + key + '"]');
      if (target) {
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        try {
          target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        } catch (e) {
          /* 구형 브라우저는 무시 */
        }
      }
    }
  }

  group.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("button[data-value]") : null;
    if (!btn) return;
    activate(btn.getAttribute("data-value"), { syncUrl: true, scroll: true });
  });

  group.addEventListener("keydown", function (e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    var btns = Array.prototype.slice.call(group.querySelectorAll("button[data-value]"));
    var i = btns.indexOf(doc.activeElement);
    if (i < 0) return;
    e.preventDefault();
    var next = btns[(i + (e.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length];
    next.focus();
    activate(next.getAttribute("data-value"), { syncUrl: true });
  });

  var params = new URLSearchParams(location.search);
  var want = params.get("mode") || params.get("m") || (location.hash || "").replace("#", "");
  if (want && list().indexOf(want) >= 0) {
    activate(want, { syncUrl: false });
  } else if (params.get("mode")) {
    activate("__main", { syncUrl: true });
  }
})();
