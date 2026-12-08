/* ==========================================================================
   도토리랩 — K8-3 PWA · K9-7 최근 본 도구
   - manifest + 서비스워커 등록 (HTML network-first, 나머지 cache-first)
   - 홈 화면 추가 안내 (iOS: 공유 → 홈 화면에 추가 / Android: 설치 버튼)
   - 최근 본 도구 3개를 홈과 도구 화면에 노출 (localStorage, 7일 만료)
   ========================================================================== */
(function (root) {
  "use strict";
  var doc = root.document;
  var RECENT_KEY = "dotori:recent:v1";
  var DISMISS_KEY = "dotori:install-dismiss";
  var WEEK = 7 * 24 * 60 * 60 * 1000;

  function $(sel, ctx) {
    return (ctx || doc).querySelector(sel);
  }

  /* 스크립트가 실행되는 순간의 src 를 기억한다 — DOMContentLoaded 뒤에는
     document.currentScript 가 null 이라 하위 경로 배포에서 루트를 잘못 잡는다. */
  var SCRIPT_ROOT = (function () {
    var s = doc.currentScript;
    if (!s || !s.src) return "/";
    var m = /^(.*?)assets\/js\/dotori-pwa\.js/.exec(s.src);
    return m ? m[1] : "/";
  })();

  function slug() {
    return (doc.body && doc.body.getAttribute("data-slug")) || "";
  }

  function store() {
    try {
      return root.localStorage;
    } catch (e) {
      return null;
    }
  }

  /* ---------------- 최근 본 도구 ---------------- */

  function readRecent() {
    var ls = store();
    if (!ls) return [];
    try {
      var list = JSON.parse(ls.getItem(RECENT_KEY) || "[]");
      if (!Array.isArray(list)) return [];
      var now = Date.now();
      return list.filter(function (it) {
        return it && it.slug && it.href && now - (it.ts || 0) < WEEK;
      });
    } catch (e) {
      return [];
    }
  }

  function writeRecent(list) {
    var ls = store();
    if (!ls) return;
    try {
      ls.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 12)));
    } catch (e) {
      /* 저장 거부(시크릿 모드) — 조용히 비활성 */
    }
  }

  function nameOf(slug) {
    var index = root.DOTORI_SEARCH || [];
    for (var i = 0; i < index.length; i += 1) {
      if (index[i].u && index[i].u.indexOf("/" + slug + "/") >= 0) return index[i].n;
    }
    var h1 = $("h1");
    return h1 ? h1.textContent.replace(/\s+/g, " ").trim().slice(0, 24) : slug;
  }

  function record() {
    var s = slug();
    if (!s || s === "home" || s === "404") return;
    var list = readRecent().filter(function (it) {
      return it.slug !== s;
    });
    list.unshift({ slug: s, name: nameOf(s), href: root.location.pathname, ts: Date.now() });
    writeRecent(list);
  }

  function clearBannerSpace() {
    if (doc.body) doc.body.classList.remove("has-pwa-banner");
  }

  function clearRecent() {
    var ls = store();
    if (ls) {
      try {
        ls.removeItem(RECENT_KEY);
      } catch (e) {}
    }
    var host = $("[data-recent-tools]");
    if (host) {
      host.hidden = true;
      host.innerHTML = "";
    }
    var bar = $(".recent-bar");
    if (bar) bar.parentNode.removeChild(bar);
  }

  function linkHtml(it) {
    return (
      '<a class="recent-tools__item" href="' +
      it.href +
      '"><span>' +
      escapeHtml(it.name) +
      "</span></a>"
    );
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderHome() {
    var host = $("[data-recent-tools]");
    if (!host) return;
    var list = readRecent().slice(0, 3);
    if (!list.length) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    host.innerHTML =
      '<div class="recent-tools__head"><p class="recent-tools__label">최근 본 도구</p>' +
      '<button type="button" class="recent-tools__clear" data-recent-clear>기록 지우기</button></div>' +
      '<div class="recent-tools__list">' +
      list.map(linkHtml).join("") +
      "</div>";
  }

  function renderToolBar() {
    var s = slug();
    if (!s || s === "home") return;
    var list = readRecent()
      .filter(function (it) {
        return it.slug !== s;
      })
      .slice(0, 2);
    if (!list.length) return;
    if (root.DotoriEmbed && root.DotoriEmbed.active) return;
    var head = $(".page-head");
    if (!head || !head.parentNode) return;
    var bar = doc.createElement("nav");
    bar.className = "recent-bar";
    bar.setAttribute("aria-label", "최근 본 도구");
    bar.innerHTML =
      '<span class="recent-bar__label">최근 본 도구</span>' +
      list.map(linkHtml).join("");
    head.parentNode.insertBefore(bar, head.nextSibling);
  }

  /* ---------------- PWA ---------------- */

  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    var https = root.location.protocol === "https:";
    var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(root.location.hostname);
    if (!https && !local) return;
    navigator.serviceWorker.register(SCRIPT_ROOT + "sw.js").catch(function () {
      /* 등록 실패는 조용히 무시 — 계산 기능에는 영향 없음 */
    });
  }

  function isStandalone() {
    return (
      root.matchMedia("(display-mode: standalone)").matches ||
      root.navigator.standalone === true
    );
  }

  function dismissedRecently() {
    var ls = store();
    if (!ls) return false;
    try {
      var ts = Number(ls.getItem(DISMISS_KEY) || 0);
      return ts > 0 && Date.now() - ts < 14 * 24 * 60 * 60 * 1000;
    } catch (e) {
      return false;
    }
  }

  var deferredPrompt = null;

  function showBanner() {
    if (isStandalone() || dismissedRecently()) return;
    if ($(".pwa-install")) return;
    var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var el = doc.createElement("div");
    el.className = "pwa-install";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "홈 화면에 추가");
    el.innerHTML =
      '<div class="pwa-install__body"><p class="pwa-install__title">도토리랩을 홈 화면에 추가</p>' +
      '<p class="pwa-install__desc">' +
      (isIOS
        ? "Safari 하단의 공유 버튼 → ‘홈 화면에 추가’를 누르면 앱처럼 열립니다."
        : "한 번 추가하면 주소창 없이 바로 열 수 있습니다.") +
      "</p></div>" +
      (isIOS
        ? ""
        : '<button type="button" class="pwa-install__btn" data-pwa-install>추가</button>') +
      '<button type="button" class="pwa-install__close" data-pwa-close aria-label="닫기">×</button>';
    /* 화면을 덮는 고정 배너 대신 본문 끝에 붙여, 글이 가려지지 않게 한다 */
    var host = doc.querySelector("[data-pwa-host]") || doc.querySelector("main") || doc.body;
    if (host === doc.body) {
      doc.body.appendChild(el);
    } else {
      host.appendChild(el);
    }
    el.addEventListener("click", function (e) {
      if (e.target.closest("[data-pwa-close]")) {
        var ls = store();
        if (ls) {
          try {
            ls.setItem(DISMISS_KEY, String(Date.now()));
          } catch (err) {}
        }
        el.parentNode.removeChild(el);
        clearBannerSpace();
        return;
      }
      if (e.target.closest("[data-pwa-install]")) {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          deferredPrompt.userChoice.then(function () {
            deferredPrompt = null;
            if (el.parentNode) el.parentNode.removeChild(el);
            clearBannerSpace();
          });
        }
      }
    });
  }

  root.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
  });

  function init() {
    record();
    renderHome();
    renderToolBar();
    registerSW();
    doc.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("[data-recent-clear]")) {
        e.preventDefault();
        clearRecent();
      }
    });
    if (slug() === "home" || doc.body.hasAttribute("data-home")) {
      root.setTimeout(showBanner, 2600);
    }
  }

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(typeof window !== "undefined" ? window : this);
