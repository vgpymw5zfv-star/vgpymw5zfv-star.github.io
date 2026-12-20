/* ==========================================================================
   도토리랩 — 공통 스크립트
   - ?embed=1 경량(임베드) 모드 + 부모 페이지 높이 자동 전달(postMessage)
   - site-config.js 기반 애드센스 / 블로그 배너 자동 삽입
   - 계산 결과 카드에 '결과 복사 · 링크 공유' 버튼 자동 삽입
   - 헤더 현재 메뉴 표시, 홈 카테고리 필터
   ========================================================================== */

(function () {
  "use strict";

  var config = window.DOTORI_CONFIG || {};
  var EMBED = config.EMBED || {};
  var embedKey = EMBED.queryKey || "embed";
  var supportsIO = typeof window.IntersectionObserver === "function";

  /* ---------------- 유틸 ---------------- */

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function reduceMotion() {
    return !!(
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function isEmbedRequested() {
    try {
      var params = new URLSearchParams(window.location.search);
      if (params.has(embedKey)) {
        var v = (params.get(embedKey) || "").toLowerCase();
        return v === "" || v === "1" || v === "true" || v === "yes";
      }
      /* 해시(#embed)로도 동작 */
      return window.location.hash === "#embed";
    } catch (e) {
      return false;
    }
  }

  var embed = isEmbedRequested();

  if (embed) {
    document.documentElement.classList.add("embed-mode");
    if (document.body) document.body.classList.add("embed-mode");
  }

  /* ---------------- 임베드 높이 전달 ---------------- */

  var lastHeight = 0;

  function currentHeight() {
    var doc = document.documentElement;
    var body = document.body;
    return Math.max(
      body ? body.scrollHeight : 0,
      body ? body.offsetHeight : 0,
      doc ? doc.scrollHeight : 0,
      doc ? doc.offsetHeight : 0,
      EMBED.minHeight || 0
    );
  }

  function postHeight(force) {
    if (!embed) return;
    var height = Math.ceil(currentHeight());
    /* 리사이즈 관찰에서는 1px 미만 변화를 무시하고,
       입력·결과 변경(force)에서는 항상 보낸다 (부모 높이 동기화 보장) */
    if (!force && Math.abs(height - lastHeight) < 1) return;
    lastHeight = height;
    try {
      window.parent.postMessage(
        { type: "dotori-calc-height", height: height },
        "*"
      );
    } catch (e) {
      /* 부모가 없거나 차단된 경우 무시 */
    }
  }

  window.DotoriEmbed = {
    active: embed,
    postHeight: function () {
      window.setTimeout(postHeight, 0);
    }
  };

  /* 계산기 스크립트에서 결과 갱신 후 호출 */
  window.DotoriNotifyResize = function () {
    if (!embed) return;
    window.requestAnimationFrame(function () {
      postHeight(true);
    });
  };

  function watchResize() {
    if (typeof ResizeObserver === "function" && document.body) {
      var ro = new ResizeObserver(function () {
        postHeight();
      });
      ro.observe(document.body);
    }
    window.addEventListener("resize", postHeight);
    window.addEventListener("load", postHeight);
    /* 폰트 로딩으로 높이가 바뀌는 경우 */
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(postHeight);
    }
    /* 입력값 변경 → 계산 결과 높이 변화 */
    document.addEventListener("input", function () {
      window.setTimeout(function () { postHeight(true); }, 80);
    });
    document.addEventListener("change", function () {
      window.setTimeout(function () { postHeight(true); }, 80);
    });
    document.addEventListener("click", function () {
      window.setTimeout(function () { postHeight(true); }, 120);
    });
    document.addEventListener("toggle", function () {
      window.setTimeout(function () { postHeight(true); }, 80);
    }, true);
    [60, 300, 900].forEach(function (ms) {
      window.setTimeout(postHeight, ms);
    });
  }

  if (embed) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", watchResize);
    } else {
      watchResize();
    }
  }

  /* ---------------- 애드센스 자동 삽입 ---------------- */

  function injectAdsense() {
    var client = (config.ADSENSE_CLIENT_ID || "").trim();
    if (!client) return; /* 설정 전: 아무 코드도 삽입하지 않음 */

    if (!/^ca-pub-\d{10,}$/.test(client)) {
      /* 형식이 잘못된 경우에도 페이지는 정상 동작하도록 조용히 넘어간단 */
      if (window.console && console.warn) {
        console.warn("[도토리] ADSENSE_CLIENT_ID 형식이 올바르지 않습니다:", client);
      }
      return;
    }

    /* 1) 메타 태그 */
    if (!$('meta[name="google-adsense-account"]')) {
      var meta = document.createElement("meta");
      meta.name = "google-adsense-account";
      meta.content = client;
      document.head.appendChild(meta);
    }

    /* 2) 라이브러리 스크립트 */
    if (!$("script[data-dotori-adsense]")) {
      var s = document.createElement("script");
      s.async = true;
      s.setAttribute("data-dotori-adsense", "1");
      s.src =
        "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
        encodeURIComponent(client);
      s.crossOrigin = "anonymous";
      document.head.appendChild(s);
    }

    /* 3) 슬롯 채우기 (슬롯 ID가 있을 때만 수동 광고 단위 생성) */
    var slots = config.ADSENSE_SLOTS || {};
    $$(".ads-slot").forEach(function (box) {
      var key = box.getAttribute("data-slot") || "top";
      var slotId = (slots[key] || "").trim();
      if (!slotId) return; /* Auto ads 사용 시 비워 둠 */

      var label = document.createElement("span");
      label.className = "ads-label";
      label.textContent = "ADVERTISEMENT";
      box.appendChild(label);

      var ins = document.createElement("ins");
      ins.className = "adsbygoogle";
      ins.style.display = "block";
      ins.setAttribute("data-ad-client", client);
      ins.setAttribute("data-ad-slot", slotId);
      ins.setAttribute("data-ad-format", "auto");
      ins.setAttribute("data-full-width-responsive", "true");
      box.appendChild(ins);

      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        box.hidden = false;
      } catch (e) {
        box.hidden = true;
      }
    });
  }

  /* ---------------- Google 애널리틱스(GA4) ---------------- */

  function injectGA4() {
    var id = (config.GA4_ID || "").trim();
    if (!id) return; /* 설정 전: 측정 스크립트를 삽입하지 않음 */

    if (!/^G-[A-Z0-9]{6,}$/.test(id)) {
      if (window.console && console.warn) {
        console.warn("[도토리] GA4_ID 형식이 올바르지 않습니다:", id);
      }
      return;
    }

    if ($("script[data-dotori-ga4]")) return; /* 중복 삽입 방지 */

    var s = document.createElement("script");
    s.async = true;
    s.setAttribute("data-dotori-ga4", "1");
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    document.head.appendChild(s);

    window.dataLayer = window.dataLayer || [];
    window.gtag =
      window.gtag ||
      function () {
        window.dataLayer.push(arguments);
      };
    window.gtag("js", new Date());
    window.gtag("config", id, { anonymize_ip: true });
  }

  /* ---------------- 페이지 슬러그 ---------------- */

  function pageSlug() {
    try {
      var path = window.location.pathname.replace(/index\.html?$/i, "");
      var parts = path.split("/").filter(Boolean);
      return parts.length ? decodeURIComponent(parts[parts.length - 1]).toLowerCase() : "";
    } catch (e) {
      return "";
    }
  }

  /* ---------------- 블로그 · 제휴 배너 ---------------- */

  /* 계산기 슬러그별 맞춤 배너가 있으면 그것을, 없으면 기본 배너를 쓴다 */
  function bannerFor(slug) {
    var base = config.BLOG_BANNER || {};
    var bySlug = base.bySlug || base.perSlug || {};
    var hit = slug && Object.prototype.hasOwnProperty.call(bySlug, slug) ? bySlug[slug] : null;
    if (!hit || !hit.href) return base;
    return {
      enabled: base.enabled,
      label: hit.label || base.label,
      title: hit.title || base.title,
      text: hit.text || "",
      href: hit.href,
      cta: hit.cta || base.cta
    };
  }

  function renderBanner() {
    var banner = bannerFor(pageSlug());
    var hosts = $$("[data-blog-banner]");
    /* 배너 자리가 없는 계산기 페이지는 결과 카드 바로 아래에 만든다 */
    if (!hosts.length && banner.enabled && banner.href) {
      var card = $(".result-card");
      if (card && card.parentNode) {
        var host = document.createElement("div");
        host.setAttribute("data-blog-banner", "");
        card.parentNode.insertBefore(host, card.nextSibling);
        hosts = [host];
      }
    }
    if (!hosts.length) return;

    if (!banner.enabled || !banner.href) {
      hosts.forEach(function (h) {
        h.hidden = true;
      });
      return;
    }

    hosts.forEach(function (host) {
      host.hidden = false;
      host.classList.add("banner");
      host.innerHTML = "";

      var text = document.createElement("div");
      text.className = "banner__text";

      var strong = document.createElement("strong");
      strong.textContent = banner.title || "";
      text.appendChild(strong);

      if (banner.text) {
        var span = document.createElement("span");
        span.textContent = banner.text;
        text.appendChild(span);
      }

      var link = document.createElement("a");
      link.className = "banner__cta";
      link.href = banner.href;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = banner.cta || "보러 가기";
      link.setAttribute("aria-label", (banner.label || "블로그") + " 새 창에서 열기");

      host.appendChild(text);
      host.appendChild(link);
    });
  }

  /* ---------------- 결과 복사 · 이미지 저장 ---------------- */

  var ICON_RESET =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5A8 8 0 1 1 7 17.5"/><path d="M4 5.5v5h5"/></svg>';
  var ICON_COPY =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.4"/><path d="M15 5.5H6.5A1.5 1.5 0 0 0 5 7v8.5"/></svg>';
  var ICON_LINK =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13.5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.4 1.4"/><path d="M14 10.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.4-1.4"/></svg>';
  var ICON_SHARE =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="17.5" cy="6" r="2.6"/><circle cx="6.5" cy="12" r="2.6"/><circle cx="17.5" cy="18" r="2.6"/><path d="M8.8 10.7 15.2 7.3M8.8 13.3l6.4 3.4"/></svg>';
  /* ---------------- 결과 캡처 (Canvas → PNG · 새 창 공유) ---------------- */

  var ICON_CAPTURE =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6.5" width="18" height="13.5" rx="3.2"/><circle cx="12" cy="13.2" r="3.2"/><path d="M8.4 6.5 9.6 4.2h4.8l1.2 2.3"/></svg>';

  var CAPTURE_FONT =
    '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, "Segoe UI", Roboto, sans-serif';

  var CAPTURE_ORIGIN = "vgpymw5zfv-star.github.io";

  function captureSlug() {
    var seg = window.location.pathname.split("/").filter(Boolean);
    var slug = seg.length ? seg[seg.length - 1].replace(/\.html$/, "") : "";
    return slug || "home";
  }

  function captureFileName() {
    return "dotori-result-" + captureSlug() + ".png";
  }

  function roundBox(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  /* 한글은 띄어쓰기 단위로 접고, 한 단어가 폭을 넘으면 글자 단위로 자른다 */
  function wrapLines(ctx, text, maxWidth) {
    var words = String(text || "").split(/\s+/).filter(Boolean);
    var lines = [];
    var line = "";
    words.forEach(function (word) {
      var next = line ? line + " " + word : word;
      if (ctx.measureText(next).width <= maxWidth || !line) {
        line = next;
        return;
      }
      lines.push(line);
      line = word;
    });
    if (line) lines.push(line);
    var out = [];
    lines.forEach(function (item) {
      if (ctx.measureText(item).width <= maxWidth) {
        out.push(item);
        return;
      }
      var chunk = "";
      for (var i = 0; i < item.length; i += 1) {
        var probe = chunk + item.charAt(i);
        if (ctx.measureText(probe).width > maxWidth && chunk) {
          out.push(chunk);
          chunk = item.charAt(i);
        } else {
          chunk = probe;
        }
      }
      if (chunk) out.push(chunk);
    });
    return out.length ? out : [""];
  }

  function captureData() {
    var card = $(".result-card");
    var h1 = $("h1");
    var title = squeeze(h1 ? h1.textContent : "") || squeeze(document.title);
    var dateEl = $(".page-badge--date");
    var label = card && $(".result-card__label", card) ? $(".result-card__label", card) : null;
    var value = card && $(".result-value", card) ? $(".result-value", card) : null;
    var sub = card && $(".result-sub", card) ? $(".result-sub", card) : null;
    var insight = card ? $(".result-insight", card) : null;
    var badge = "";
    if (insight && !insight.hidden) {
      var badgeEl = $("[data-insight-badge]", insight);
      if (badgeEl) badge = squeeze(badgeEl.textContent);
    }
    var rows = [];
    if (card) {
      $$(".result-row", card).forEach(function (row) {
        var dt = $("dt", row);
        var dd = $("dd", row);
        var k = squeeze(dt ? dt.textContent : "");
        var v = squeeze(dd ? dd.textContent : "");
        if (k && v) rows.push({ k: k, v: v });
      });
    }
    var note = card && $(".result-note", card) ? squeeze($(".result-note", card).textContent) : "";

    /* 배지 안의 '기준일' 캡션과 날짜가 붙어 읽히지 않도록 한 칸 띄운다 */
    var dateText = squeeze(dateEl ? dateEl.textContent : "");
    if (dateEl) {
      var capEl = $(".page-badge__k", dateEl);
      var cap = squeeze(capEl ? capEl.textContent : "");
      if (cap && dateText.indexOf(cap) === 0) {
        dateText = cap + " " + dateText.slice(cap.length).trim();
      }
    }

    return {
      title: title,
      date: dateText,
      label: squeeze(label ? label.textContent : ""),
      value: squeeze(value ? value.textContent : ""),
      sub: squeeze(sub ? sub.textContent : ""),
      badge: badge,
      rows: rows,
      note: note
    };
  }

  function drawCapture(data) {
    var W = 1080;
    var PAD = 76;
    var S = 2;
    var H = 2800;
    var canvas = document.createElement("canvas");
    canvas.width = W * S;
    canvas.height = H * S;
    var ctx = canvas.getContext("2d");
    ctx.scale(S, S);
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    function font(weight, size) {
      ctx.font = weight + " " + size + "px " + CAPTURE_FONT;
    }

    function rule(at, color) {
      ctx.strokeStyle = color || "#f1f3f5";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PAD, at);
      ctx.lineTo(W - PAD, at);
      ctx.stroke();
    }

    var y = PAD;

    /* 브랜드 · 기준일 */
    ctx.fillStyle = "#3182f6";
    ctx.beginPath();
    ctx.arc(PAD + 6, y + 13, 6, 0, Math.PI * 2);
    ctx.fill();
    font(700, 27);
    ctx.fillStyle = "#191f28";
    ctx.fillText("도토리랩", PAD + 22, y + 22);
    font(500, 20);
    ctx.fillStyle = "#8b95a1";
    ctx.textAlign = "right";
    ctx.fillText(data.date || "2026년 12월 기준", W - PAD, y + 20);
    ctx.textAlign = "left";
    y += 52;
    rule(y, "#e5e8eb");
    y += 60;

    /* 계산기 제목 */
    font(700, 40);
    var titleLines = wrapLines(ctx, data.title, W - PAD * 2).slice(0, 2);
    ctx.fillStyle = "#191f28";
    titleLines.forEach(function (line) {
      ctx.fillText(line, PAD, y);
      y += 54;
    });
    y += 28;

    /* 결과 라벨 */
    if (data.label) {
      font(500, 22);
      ctx.fillStyle = "#4e5968";
      wrapLines(ctx, data.label, W - PAD * 2).slice(0, 1).forEach(function (line) {
        ctx.fillText(line, PAD, y);
      });
      y += 44;
    }

    /* 히어로 금액 */
    var valueText = data.value || "—";
    var size = 74;
    font(700, size);
    while (size > 34 && ctx.measureText(valueText).width > W - PAD * 2) {
      size -= 2;
      font(700, size);
    }
    ctx.fillStyle = "#3182f6";
    ctx.fillText(valueText, PAD, y + 54);
    y += 82;

    /* 결론 문장 */
    if (data.sub) {
      font(600, 24);
      ctx.fillStyle = "#00a86b";
      wrapLines(ctx, data.sub, W - PAD * 2).slice(0, 2).forEach(function (line) {
        ctx.fillText(line, PAD, y + 22);
        y += 36;
      });
      y += 10;
    }
    y += 16;

    /* 한 줄 결론 배지 */
    if (data.badge) {
      font(700, 23);
      var badgeLines = wrapLines(ctx, data.badge, W - PAD * 2 - 54).slice(0, 3);
      var panelH = 40 + badgeLines.length * 33;
      roundBox(ctx, PAD, y, W - PAD * 2, panelH, 18);
      ctx.fillStyle = "#f5f9ff";
      ctx.fill();
      ctx.strokeStyle = "#e3eefc";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#3182f6";
      ctx.beginPath();
      ctx.arc(PAD + 30, y + 30, 6, 0, Math.PI * 2);
      ctx.fill();
      font(700, 23);
      ctx.fillStyle = "#191f28";
      badgeLines.forEach(function (line, i) {
        ctx.fillText(line, PAD + 48, y + 38 + i * 33);
      });
      y += panelH + 30;
    }

    /* 세부 항목 */
    if (data.rows.length) {
      rule(y, "#e5e8eb");
      y += 24;
      data.rows.forEach(function (row, idx) {
        font(600, 25);
        var valueWidth = ctx.measureText(row.v).width;
        var keyMax = W - PAD * 2 - valueWidth - 48;
        font(500, 23);
        var keyLines = wrapLines(ctx, row.k, keyMax).slice(0, 2);
        ctx.fillStyle = "#8b95a1";
        keyLines.forEach(function (line, i) {
          ctx.fillText(line, PAD, y + 22 + i * 30);
        });
        font(600, 25);
        ctx.fillStyle = "#191f28";
        ctx.textAlign = "right";
        ctx.fillText(row.v, W - PAD, y + 22);
        ctx.textAlign = "left";
        y += (keyLines.length > 1 ? 22 + 30 * (keyLines.length - 1) : 0) + 50;
        if (idx < data.rows.length - 1) {
          rule(y, "#f1f3f5");
        }
      });
      y += 4;
    }

    /* 각주 */
    if (data.note) {
      y += 18;
      font(500, 20);
      ctx.fillStyle = "#8b95a1";
      wrapLines(ctx, data.note, W - PAD * 2).slice(0, 3).forEach(function (line) {
        ctx.fillText(line, PAD, y);
        y += 30;
      });
    }

    /* 하단 워터마크 */
    y += 24;
    rule(y, "#e5e8eb");
    y += 36;
    font(700, 20);
    ctx.fillStyle = "#4e5968";
    ctx.fillText("도토리랩", PAD, y);
    font(500, 18);
    ctx.fillStyle = "#b0b8c1";
    ctx.textAlign = "right";
    ctx.fillText(CAPTURE_ORIGIN, W - PAD, y);
    ctx.textAlign = "left";
    y += Math.round(PAD * 0.8);

    var finalH = Math.max(320, Math.min(H, Math.round(y)));
    var out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = finalH * S;
    var octx = out.getContext("2d");
    octx.drawImage(canvas, 0, 0, canvas.width, finalH * S, 0, 0, canvas.width, finalH * S);
    return out;
  }

  function canvasToBlob(canvas, done) {
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (blob) {
          done(blob);
          return;
        }
        done(null);
      }, "image/png");
      return;
    }
    done(null);
  }

  function captureShareText(data) {
    var lines = [];
    if (data.title) lines.push(data.title);
    if (data.value) lines.push((data.label ? data.label + ": " : "") + data.value);
    if (data.sub) lines.push(data.sub);
    lines.push(CAPTURE_ORIGIN);
    return lines.join("\n");
  }

  var CAPTURE_CSS =
    "html,body{margin:0;padding:0;background:#f2f4f6;}" +
    "body{font-family:" + CAPTURE_FONT.replace(/"/g, "'") + ";color:#191f28;-webkit-text-size-adjust:100%;}" +
    ".wrap{max-width:720px;margin:0 auto;padding:26px 18px 44px;}" +
    ".top{display:flex;align-items:center;justify-content:space-between;margin:0 2px 14px;}" +
    ".brand{font-size:15px;font-weight:700;letter-spacing:-0.02em;}" +
    ".tag{font-size:12px;font-weight:700;color:#3182f6;background:#e8f3ff;border-radius:999px;padding:5px 11px;}" +
    ".shot{display:block;width:100%;height:auto;background:#fff;border:1px solid #e5e8eb;border-radius:18px;box-shadow:0 12px 34px rgba(25,31,40,0.09);}" +
    ".btns{display:flex;gap:10px;margin-top:20px;}" +
    "button{flex:1;height:54px;border:0;border-radius:14px;font-family:inherit;font-size:15px;font-weight:700;letter-spacing:-0.01em;cursor:pointer;}" +
    "button.primary{background:#3182f6;color:#ffffff;}" +
    "button.primary:active{background:#1b64da;}" +
    "button.ghost{background:#ffffff;color:#4e5968;border:1px solid #e5e8eb;}" +
    "button.ghost:active{background:#f2f4f6;}" +
    ".status{min-height:22px;margin:14px 0 0;color:#00a86b;font-size:13.5px;font-weight:600;text-align:center;}" +
    ".status.is-muted{color:#8b95a1;}" +
    ".hint{margin:8px 0 0;color:#b0b8c1;font-size:12.5px;line-height:1.6;text-align:center;}" +
    "@media(max-width:520px){.wrap{padding:16px 14px 30px;}button{height:50px;}.btns{margin-top:16px;}}";

  function captureMarkup(imageUrl) {
    return (
      '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      "<title>도토리랩 · 결과 캡처</title><style>" + CAPTURE_CSS + "</style></head><body>" +
      '<div class="wrap"><div class="top"><span class="brand">도토리랩</span><span class="tag">결과 캡처</span></div>' +
      '<img class="shot" src="' + imageUrl + '" alt="도토리랩 계산 결과 캡처">' +
      '<div class="btns"><button type="button" class="primary" data-capture-share>공유하기</button>' +
      '<button type="button" class="ghost" data-capture-save>이미지 저장</button></div>' +
      '<p class="status" data-capture-status role="status"></p>' +
      '<p class="hint">이 창을 닫아도 계산 결과에는 영향이 없습니다. 입력값은 서버로 전송되지 않습니다.</p>' +
      "</div></body></html>"
    );
  }

  /* 새 창(문서) 또는 페이지 안 모달(요소)에 같은 버튼 동작을 붙인다 */
  function wireCaptureUi(root, opts) {
    var doc = opts.doc;
    var nav = opts.nav;
    var blob = opts.blob;
    var data = opts.data;
    var filename = opts.filename;
    var imageUrl = opts.imageUrl;

    function setStatus(text, muted) {
      var el = root.querySelector("[data-capture-status]");
      if (el) {
        el.textContent = text;
        el.className = "status" + (muted ? " is-muted" : "");
      }
      if (opts.toast) toast(text);
    }

    function save() {
      try {
        var a = doc.createElement("a");
        a.href = imageUrl;
        a.download = filename;
        a.rel = "noopener";
        doc.body.appendChild(a);
        a.click();
        doc.body.removeChild(a);
        setStatus("이미지를 저장했습니다 ✓");
      } catch (e) {
        setStatus("저장하지 못했습니다. 이미지를 길게 눌러 저장해 주세요.", true);
      }
    }

    function copyImage() {
      if (nav && nav.clipboard && nav.clipboard.write && opts.ClipboardItemCtor) {
        try {
          var item = new opts.ClipboardItemCtor({ "image/png": blob });
          nav.clipboard.write([item]).then(
            function () {
              setStatus("이미지를 클립보드에 복사했습니다. 붙여넣기 해 보세요 ✓");
            },
            function () {
              save();
              setStatus("이 기기에서는 공유 창을 열 수 없어 이미지로 저장했습니다.", true);
            }
          );
          return;
        } catch (e) {
          /* 아래 다운로드 폴백 */
        }
      }
      save();
      setStatus("이 기기에서는 공유 창을 열 수 없어 이미지로 저장했습니다.", true);
    }

    function share() {
      var file = null;
      if (opts.FileCtor) {
        try {
          file = new opts.FileCtor([blob], filename, { type: "image/png" });
        } catch (e) {
          file = null;
        }
      }
      if (file && nav && nav.share) {
        var payload = { files: [file], title: data.title, text: captureShareText(data) };
        var can = true;
        try {
          if (nav.canShare) can = nav.canShare(payload);
        } catch (e) {
          can = false;
        }
        if (can) {
          var pending = null;
          try {
            pending = nav.share(payload);
          } catch (e) {
            pending = null;
          }
          if (pending && typeof pending.then === "function") {
            pending.then(
              function () {
                /* 공유가 끝나도 이 창은 그대로 둔다 */
                setStatus("공유 완료 ✓");
              },
              function (err) {
                if (err && (err.name === "AbortError" || err.name === "Abort")) {
                  setStatus("공유를 취소했습니다.", true);
                  return;
                }
                copyImage();
              }
            );
            return;
          }
        }
      }
      copyImage();
    }

    var shareBtn = root.querySelector("[data-capture-share]");
    var saveBtn = root.querySelector("[data-capture-save]");
    if (shareBtn) shareBtn.addEventListener("click", share);
    if (saveBtn) saveBtn.addEventListener("click", save);
  }

  function captureModal(blob, data, filename, imageUrl) {
    var wrap = document.createElement("div");
    wrap.className = "capture-modal";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "결과 캡처");
    wrap.innerHTML =
      '<div class="capture-modal__panel">' +
      '<div class="capture-modal__top"><span class="capture-modal__brand">도토리랩</span>' +
      '<span class="capture-modal__tag">결과 캡처</span>' +
      '<button type="button" class="capture-modal__close" data-capture-close aria-label="닫기">×</button></div>' +
      '<img class="capture-modal__shot" src="' + imageUrl + '" alt="도토리랩 계산 결과 캡처">' +
      '<div class="capture-modal__btns">' +
      '<button type="button" class="result-action" data-capture-share><span>공유하기</span></button>' +
      '<button type="button" class="result-action" data-capture-save><span>이미지 저장</span></button>' +
      "</div>" +
      '<p class="status capture-modal__status" data-capture-status role="status"></p>' +
      "</div>";
    document.body.appendChild(wrap);
    document.documentElement.style.overflow = "hidden";

    function close() {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      window.setTimeout(function () {
        try {
          URL.revokeObjectURL(imageUrl);
        } catch (e) {}
      }, 400);
    }

    function onKey(e) {
      if (e.key === "Escape") close();
    }

    wrap.addEventListener("click", function (e) {
      if (e.target === wrap) close();
    });
    var closeBtn = wrap.querySelector("[data-capture-close]");
    if (closeBtn) closeBtn.addEventListener("click", close);
    document.addEventListener("keydown", onKey);

    wireCaptureUi(wrap, {
      doc: document,
      nav: navigator,
      blob: blob,
      data: data,
      filename: filename,
      imageUrl: imageUrl,
      FileCtor: window.File,
      ClipboardItemCtor: window.ClipboardItem,
      toast: toast
    });
    return close;
  }

  function openResultCapture(btn) {
    var data = captureData();
    var win = null;
    /* 클릭과 같은 시점에 창을 먼저 열어야 팝업 차단에 걸리지 않는다 */
    try {
      win = window.open("", "_blank");
    } catch (e) {
      win = null;
    }

    if (win && win.document) {
      try {
        win.document.open();
        win.document.write(
          '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">' +
            '<meta name="viewport" content="width=device-width, initial-scale=1">' +
            "<title>도토리랩 · 결과 캡처</title><style>" + CAPTURE_CSS + "</style></head><body>" +
            '<div class="wrap"><p class="status is-muted">결과 이미지를 만드는 중입니다…</p></div>' +
            "</body></html>"
        );
        win.document.close();
        win.focus();
      } catch (e) {
        win = null;
      }
    }

    function finish(blob) {
      if (!blob) {
        if (win && !win.closed) {
          try {
            win.close();
          } catch (e) {}
        }
        toast("결과 이미지를 만들지 못했습니다.");
        if (btn) flashAction(btn, "캡처 실패", null, "결과 이미지를 만들지 못했습니다.");
        return;
      }
      var filename = captureFileName();
      var imageUrl = URL.createObjectURL(blob);

      if (win && !win.closed && win.document) {
        try {
          win.document.open();
          win.document.write(captureMarkup(imageUrl));
          win.document.close();
          wireCaptureUi(win.document, {
            doc: win.document,
            nav: win.navigator,
            blob: blob,
            data: data,
            filename: filename,
            imageUrl: imageUrl,
            FileCtor: win.File,
            ClipboardItemCtor: win.ClipboardItem,
            toast: function () {}
          });
          return;
        } catch (e) {
          /* 아래 모달 폴백 */
        }
      }

      /* 팝업이 차단된 환경 → 페이지 안 모달로 안내 */
      captureModal(blob, data, filename, imageUrl);
      toast("새 창이 차단되어 이 화면에 결과 캡처를 열었습니다.");
    }

    function render() {
      var canvas = null;
      try {
        canvas = drawCapture(data);
      } catch (e) {
        canvas = null;
      }
      if (!canvas) {
        finish(null);
        return;
      }
      canvasToBlob(canvas, function (blob) {
        if (blob) {
          finish(blob);
          return;
        }
        /* toBlob 미지원 → data URL → Blob */
        try {
          var dataUrl = canvas.toDataURL("image/png");
          var parts = dataUrl.split(",");
          var binary = atob(parts[1]);
          var bytes = new Uint8Array(binary.length);
          for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
          finish(new Blob([bytes], { type: "image/png" }));
        } catch (e) {
          finish(null);
        }
      });
    }

    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(render, render);
    } else {
      render();
    }
  }


  /* 임베드 파라미터를 떼어낸 공유용 주소 */
  function shareUrl() {
    try {
      var url = new URL(window.location.href);
      url.searchParams.delete(embedKey);
      url.hash = "";
      return url.toString();
    } catch (e) {
      return window.location.href;
    }
  }

  function squeeze(text) {
    return String(text || "")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* 쿼리·해시를 뗀 페이지 주소 — 카톡에 붙였을 때 짧게 남는다 */
  function pageUrl() {
    try {
      var url = new URL(window.location.href);
      url.search = "";
      url.hash = "";
      return url.toString();
    } catch (e) {
      return window.location.href;
    }
  }

  /*
   * 카톡 공유용 3줄 — 제목 1줄 + 실제 수치 2줄 + 페이지 주소 1줄.
   * 문구 만드는 일은 dotori-share.js(kakaoText)가 맡고, 여기는 없을 때의 대체만 둔다.
   */
  function kakaoShareText() {
    if (window.DotoriShare && window.DotoriShare.kakaoText) return window.DotoriShare.kakaoText();
    var card = $(".result-card");
    var h1 = $("h1");
    var title = squeeze(h1 ? h1.textContent : "") || squeeze(document.title);
    var label = squeeze(card && $(".result-card__label", card) ? $(".result-card__label", card).textContent : "");
    var value = squeeze(card && $(".result-value", card) ? $(".result-value", card).textContent : "");
    var lines = ["[도토리랩 " + title + "]"];
    if (value && value !== "—") lines.push("• " + (label ? label + " " + value : value));
    lines.push("👉 " + pageUrl());
    return lines.join("\n");
  }

  /* 클립보드 복사: Clipboard API → 실패·미지원 시 execCommand 폴백 */
  function copyText(text) {
    function legacy() {
      var ok = false;
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.setAttribute("aria-hidden", "true");
      ta.style.position = "fixed";
      ta.style.top = "0";
      ta.style.left = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      try {
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, text.length);
        ok = document.execCommand("copy");
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(ta);
      return ok;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        return navigator.clipboard.writeText(text).then(
          function () {
            return true;
          },
          function () {
            return legacy();
          }
        );
      } catch (e) {
        /* 아래 폴백 */
      }
    }
    if (window.Promise) return window.Promise.resolve(legacy());
    return { then: function (fn) { fn(legacy()); } };
  }

  function actionButton(action, label, icon) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "result-action";
    btn.setAttribute("data-action", action);
    btn.innerHTML = icon + '<span class="result-action__label"></span>';
    var span = $(".result-action__label", btn);
    if (span) span.textContent = label;
    btn.setAttribute("data-label", label);
    btn.setAttribute("title", label);
    return btn;
  }

  function flashAction(btn, text, status, message) {
    var span = $(".result-action__label", btn);
    if (span) span.textContent = text;
    btn.classList.add("is-done");
    if (status) status.textContent = message;
    if (message) toast(message);
    window.clearTimeout(btn._dotoriFlash);
    btn._dotoriFlash = window.setTimeout(function () {
      if (span) span.textContent = btn.getAttribute("data-label") || "";
      btn.classList.remove("is-done");
      if (status) status.textContent = "";
    }, 2000);
  }

  function bindResultActions() {
    var cards = $$(".result-card");
    if (!cards.length) return;

    cards.forEach(function (card) {
      if ($("[data-result-actions]", card)) return;

      var row = document.createElement("div");
      row.className = "result-actions";
      row.setAttribute("data-result-actions", "1");
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", "결과 복사 및 이미지 저장");

      var copyBtn = actionButton("copy", "카톡 3줄 복사", ICON_COPY);
      var captureBtn = actionButton("capture", "이미지 저장", "");
      var linkBtn = actionButton("link", "링크 복사", "");
      var shareBtn = actionButton("share", "공유", "");
      var printBtn = actionButton("print", "인쇄", "");
      /* 링크·공유는 dotori-share.js 의 data-share-action 핸들러가 처리한다 */
      linkBtn.setAttribute("data-share-action", "link");
      shareBtn.setAttribute("data-share-action", "native");
      printBtn.setAttribute("data-print", "1");
      printBtn.addEventListener("click", function () {
        window.print();
      });
      var subRow = document.createElement("div");
      subRow.className = "result-actions__row";
      var status = document.createElement("span");
      status.className = "result-actions__status";
      status.setAttribute("role", "status");

      copyBtn.addEventListener("click", function () {
        if (document.body.classList.contains("calc-empty")) {
          flashAction(copyBtn, "값을 입력해 주세요", status, "값을 입력하면 결과를 복사할 수 있습니다.");
          return;
        }
        copyText(kakaoShareText()).then(function (ok) {
          if (ok) {
            flashAction(copyBtn, "복사 완료 ✓", status, "결과가 복사됐어요. 카톡에 붙여넣어 보세요.");
          } else {
            flashAction(copyBtn, "복사 실패", status, "복사하지 못했습니다. 주소창의 링크를 이용해 주세요.");
          }
        });
      });

      captureBtn.addEventListener("click", function () {
        openResultCapture(captureBtn);
        if (status) status.textContent = "결과 캡처 창을 열었습니다.";
      });

      row.appendChild(copyBtn);
      subRow.appendChild(captureBtn);
      subRow.appendChild(linkBtn);
      subRow.appendChild(shareBtn);
      subRow.appendChild(printBtn);
      row.appendChild(subRow);
      row.appendChild(status);
      card.appendChild(row);
    });
  }


  /* 표에 이름표가 없으면 가까운 제목으로 aria-label 을 붙인다(화면 낭독기) */
  function labelTables() {
    var tables = document.querySelectorAll("table");
    for (var i = 0; i < tables.length; i += 1) {
      var t = tables[i];
      if (t.querySelector("caption") || t.getAttribute("aria-label")) continue;
      var head = t.closest("section")
        ? t.closest("section").querySelector("h2, h3")
        : null;
      var text = "";
      if (head) text = (head.textContent || "").replace(/\s+/g, " ").trim();
      if (!text && t.closest("[data-why], [id$='-why'], .why")) text = "계산 산출 근거";
      if (!text) {
        var th = t.querySelector("thead th, tbody th");
        text = th ? (th.textContent || "").replace(/\s+/g, " ").trim() : "";
      }
      if (text) t.setAttribute("aria-label", text.slice(0, 60));
    }
  }

  /* ---------------- 헤더 현재 메뉴 ---------------- */

  function markCurrentNav() {
    var path = window.location.pathname.replace(/index\.html$/, "");
    if (path.charAt(path.length - 1) !== "/") path += "/";
    $$(".site-nav a").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || /^https?:/.test(href)) return;
      var url;
      try {
        url = new URL(href, window.location.href);
      } catch (e) {
        return;
      }
      var target = url.pathname.replace(/index\.html$/, "");
      if (target.charAt(target.length - 1) !== "/") target += "/";
      if (target === path) a.setAttribute("aria-current", "page");
    });

    /* 현재 페이지가 속한 카테고리 드롭다운 버튼에 활성 표시 */
    $$(".site-nav [data-nav-item]").forEach(function (item) {
      var btn = $(".nav-toggle", item);
      var hit = $('.nav-panel a[aria-current="page"]', item);
      if (!btn) return;
      if (hit) {
        item.classList.add("is-active");
        btn.setAttribute("aria-current", "true");
      } else {
        item.classList.remove("is-active");
        btn.removeAttribute("aria-current");
      }
    });
  }

  /* ---------------- 헤더 카테고리 드롭다운 ---------------- */

  function initNavDropdowns() {
    var nav = $(".site-nav");
    if (!nav) return;
    var items = $$("[data-nav-item]", nav);
    if (!items.length) return;

    /* hover 로 열 수 있는 기기(마우스·트랙패드)에서만 마우스 오버를 쓴다 */
    var hoverable =
      !!(window.matchMedia &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches);
    var openItem = null;

    function btnOf(item) {
      return $(".nav-toggle", item);
    }

    function panelOf(item) {
      return $(".nav-panel", item);
    }

    /* 패널이 화면 밖으로 나가면 안쪽으로 밀어 넣는다(오른쪽 끝 교통·구독 대응) */
    function place(item) {
      var panel = panelOf(item);
      if (!panel) return;
      panel.style.left = "";
      panel.style.width = "";
      var vw = document.documentElement.clientWidth || window.innerWidth;
      var pad = 12;

      /* 좁은 화면: 패널은 화면 폭에 맞춘 고정 레이어 — 위치는 CSS(left/right 12px)가 맡는다 */
      if (vw <= 900) return;

      var r = panel.getBoundingClientRect();
      var current = parseFloat(window.getComputedStyle(panel).left) || 0;
      var delta = 0;
      if (r.right > vw - pad) delta = vw - pad - r.right;
      if (r.left + delta < pad) delta = pad - r.left;
      if (delta) panel.style.left = Math.round(current + delta) + "px";
    }

    function open(item, focusFirst) {
      if (openItem && openItem !== item) close(openItem);
      openItem = item;
      item._hoverOpen = false;
      /* 닫히는 중이던 패널을 다시 열면 닫힘 애니메이션을 취소한다 */
      window.clearTimeout(item._closingTimer);
      item.classList.remove("is-closing");
      item.classList.add("is-open");
      var btn = btnOf(item);
      if (btn) btn.setAttribute("aria-expanded", "true");
      place(item);
      if (focusFirst) {
        var first = $(".nav-panel a", item);
        if (first) first.focus();
      }
    }

    function close(item) {
      if (!item) return;
      var wasOpen = item.classList.contains("is-open");
      item.classList.remove("is-open");
      var btn = btnOf(item);
      if (btn) btn.setAttribute("aria-expanded", "false");
      var panel = panelOf(item);
      if (panel) {
        panel.style.left = "";
        panel.style.width = "";
        if (wasOpen && !reduceMotion()) {
          /* 닫힘도 짧게 페이드·축소한 뒤 display:none (레이아웃·가로 스크롤 영향 없음) */
          item.classList.add("is-closing");
          window.clearTimeout(item._closingTimer);
          item._closingTimer = window.setTimeout(function () {
            item.classList.remove("is-closing");
          }, 190);
        }
      }
      if (openItem === item) openItem = null;
    }

    function closeAll() {
      items.forEach(close);
    }

    items.forEach(function (item) {
      var btn = btnOf(item);
      if (!btn) return;

      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (item.classList.contains("is-open")) {
          /* 마우스 오버로 열린 상태에서 누른 것이면 닫지 않고 고정만 한다 */
          if (item._hoverOpen) {
            item._hoverOpen = false;
            return;
          }
          close(item);
          return;
        }
        open(item);
      });

      if (hoverable) {
        item.addEventListener("mouseenter", function () {
          if (item.classList.contains("is-open")) return;
          open(item);
          item._hoverOpen = true;
        });
        item.addEventListener("mouseleave", function () {
          /* 키보드로 패널 안에 초점이 있거나 클릭으로 고정했으면 닫지 않는다 */
          if (!item._hoverOpen) return;
          if (item.contains(document.activeElement)) return;
          close(item);
        });
      }

      item.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          e.stopPropagation();
          close(item);
          btn.focus();
          return;
        }
        if (e.key === "ArrowDown" && e.target === btn && !item.classList.contains("is-open")) {
          e.preventDefault();
          open(item, true);
        }
      });

      /* 패널 밖으로 탭 이동하면 닫기 */
      item.addEventListener("focusout", function (e) {
        if (!item.contains(e.relatedTarget)) close(item);
      });
    });

    /* 바깥 클릭 / 다른 메뉴 클릭 → 닫기 */
    document.addEventListener("click", function (e) {
      if (!nav.contains(e.target)) closeAll();
    });

    /* Escape → 닫고 버튼으로 초점 복귀 */
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !openItem) return;
      var item = openItem;
      closeAll();
      var btn = btnOf(item);
      if (btn) btn.focus();
    });

    /* 화면 폭이 바뀌면 열린 패널 위치를 다시 계산 */
    window.addEventListener("resize", function () {
      items.forEach(function (item) {
        if (item.classList.contains("is-open")) place(item);
      });
    });

    closeAll();
  }

  /* ---------------- 표 가로 스크롤 안내 ---------------- */

  /* 내용이 표 틀보다 넓은 표에만 오른쪽 그늘(.is-scrollable)과 안내 문구를 붙인다 */
  function markScrollableTables() {
    $$(".table-wrap").forEach(function (wrap) {
      var scrollable = wrap.scrollWidth - wrap.clientWidth > 1;
      var wasScrollable = wrap.getAttribute("data-scrollable") === "1";
      wrap.classList.toggle("is-scrollable", scrollable);
      if (scrollable === wasScrollable) return;
      wrap.setAttribute("data-scrollable", scrollable ? "1" : "0");
      var hint = wrap.nextElementSibling;
      var hasHint = hint && hint.classList.contains("table-scroll-hint");
      if (scrollable && !hasHint) {
        hint = document.createElement("p");
        hint.className = "table-scroll-hint";
        hint.textContent = "표를 옆으로 넘기면 전체 열이 보입니다";
        wrap.parentNode.insertBefore(hint, wrap.nextSibling);
      } else if (!scrollable && hasHint) {
        hint.parentNode.removeChild(hint);
      }
    });
  }

  /* 모바일에서 열이 많은(width>화면) 표나 셀이 세로로 뭉개지는 표는
     라벨/값 카드로 쌓아 가로 잘림과 여러 줄 부서짐을 없앤다. */
  function labelStackedRows(table) {
    var ths = table.querySelectorAll("thead tr:last-child th");
    if (!ths.length) return;
    var labels = [].map.call(ths, function (th) {
      return (th.textContent || "").trim();
    });
    [].forEach.call(table.querySelectorAll("tbody tr"), function (tr) {
      [].forEach.call(tr.children, function (cell, i) {
        if (cell.tagName !== "TD") return;
        if (labels[i]) cell.setAttribute("data-label", labels[i]);
        /* <b> 같은 인라인 요소가 값 칸에서 flex 항목으로 쪼개져 짜부라지지 않게 한 덩어리로 묶는다 */
        if (cell.children.length && !cell.querySelector(":scope > .td-v")) {
          var span = document.createElement("span");
          span.className = "td-v";
          while (cell.firstChild) span.appendChild(cell.firstChild);
          cell.appendChild(span);
        }
      });
    });
  }

  function stackTablesForNarrow() {
    if (window.innerWidth > 560) return;
    [].forEach.call(document.querySelectorAll(".table-wrap > table.data"), function (table) {
      if (table.classList.contains("table--stack")) return;
      var cols = table.querySelectorAll("thead tr:last-child th").length;
      if (cols < 3) return;
      var tall = false;
      [].forEach.call(table.querySelectorAll("tbody td, tbody th"), function (cell) {
        var lh = parseFloat(getComputedStyle(cell).lineHeight) || 20;
        if (cell.getBoundingClientRect().height > lh * 2.7) tall = true;
      });
      if (cols < 4 && !tall) return;
      table.classList.add("table--stack");
      table.setAttribute("data-auto-stack", "1");
      labelStackedRows(table);
    });
    watchStackedTables();
  }

  /* 계산 결과로 행이 새로 그려지는 표(주거비 비교 등)는 라벨을 다시 붙인다 */
  function watchStackedTables() {
    if (typeof MutationObserver !== "function") return;
    [].forEach.call(document.querySelectorAll('table.table--stack[data-auto-stack="1"]'), function (table) {
      if (table.getAttribute("data-stack-watch") === "1") return;
      table.setAttribute("data-stack-watch", "1");
      var body = table.tBodies[0] || table;
      new MutationObserver(function () {
        if (table.classList.contains("table--stack")) labelStackedRows(table);
      }).observe(body, { childList: true, subtree: true });
    });
  }

  function watchTableScroll() {
    if (!document.querySelector(".table-wrap")) return;
    stackTablesForNarrow();
    markScrollableTables();
    /* 웹폰트가 늦게 도착하면 셀 높이가 달라지므로 폰트 준비 후 한 번 더 판단한다 */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        stackTablesForNarrow();
        markScrollableTables();
      });
    }
    window.addEventListener("load", function () {
      stackTablesForNarrow();
      markScrollableTables();
    });
    window.addEventListener("resize", function () {
      stackTablesForNarrow();
      markScrollableTables();
    });
    if (typeof ResizeObserver !== "function") return;
    var ro = new ResizeObserver(markScrollableTables);
    $$(".table-wrap > table").forEach(function (table) {
      ro.observe(table);
    });
  }

  /* ---------------- 홈 카테고리 필터 · 도구 검색 ---------------- */

  function initFilters() {
    var bar = $("[data-filter-bar]");
    if (!bar) return;
    var chips = $$(".tab", bar);
    var thumb = $(".tabs__thumb", bar);
    var cards = $$("[data-category]");
    var empty = $("[data-filter-empty]");
    var countEl = $("[data-filter-count]");
    var featured = $("[data-featured]");
    var input = $("[data-tool-search]");
    var panel = $("[data-cmd-results]");
    var cmd = $("[data-cmd]");
    var current = "all";
    var query = "";
    var token = 0;
    var enterTimer = null;
    var activeItem = -1;

    var index = cards.map(function (card) {
      var h3 = $("h3", card);
      var tag = $(".calc-card__tag", card);
      var text = [
        h3 ? h3.textContent : "",
        tag ? tag.textContent : "",
        card.getAttribute("data-category") || "",
        card.getAttribute("data-keywords") || "",
        card.getAttribute("href") || ""
      ]
        .join(" ")
        .toLowerCase()
        .replace(/\s+/g, " ");
      return {
        card: card,
        text: text,
        title: h3 ? squeeze(h3.textContent) : "",
        cat: card.getAttribute("data-category") || "",
        tabs: (card.getAttribute("data-tabs") || "").split(/\s+/).filter(Boolean),
        href: card.getAttribute("href") || ""
      };
    });

    /* 분야 탭별 개수 — 탭 라벨 옆 배지 (data-tabs 기준) */
    var counts = {};
    index.forEach(function (item) {
      item.tabs.forEach(function (key) {
        counts[key] = (counts[key] || 0) + 1;
      });
    });
    chips.forEach(function (chip) {
      var badge = $(".tab__count", chip);
      var key = chip.getAttribute("data-filter") || "";
      if (badge) badge.textContent = String(counts[key] || 0);
    });

    function placeThumb() {
      if (!thumb) return;
      var active = null;
      chips.forEach(function (chip) {
        if (chip.getAttribute("aria-pressed") === "true") active = chip;
      });
      if (!active) {
        thumb.style.width = "0px";
        return;
      }
      var s = bar.getBoundingClientRect();
      var r = active.getBoundingClientRect();
      var bl = parseFloat(window.getComputedStyle(bar).borderLeftWidth) || 0;
      /* 탭 바가 가로로 스크롤된 만큼(scrollLeft)을 더해야 밑줄이 활성 탭 밑에 그대로 붙는다 */
      var x = r.left - s.left - bl + (bar.scrollLeft || 0);
      thumb.style.width = r.width + "px";
      thumb.style.transform = "translate(" + x + "px,0)";
    }

    function matchCategory(item) {
      /* 검색어가 있으면 분야와 상관없이 39종 전체에서 찾는다 */
      if (query) return true;
      return item.tabs.indexOf(current) !== -1;
    }

    function matchQuery(item) {
      if (!query) return true;
      var words = query.split(/\s+/).filter(Boolean);
      return words.every(function (w) {
        return item.text.indexOf(w) !== -1;
      });
    }

    function paint(value) {
      var shown = 0;
      var barTop = bar.getBoundingClientRect().top;
      index.forEach(function (item) {
        var ok = matchCategory(item) && matchQuery(item);
        item.card.hidden = !ok;
        if (ok) shown += 1;
      });
      chips.forEach(function (chip) {
        chip.setAttribute(
          "aria-pressed",
          chip.getAttribute("data-filter") === value ? "true" : "false"
        );
      });
      /* 제목·설명 줄을 지금 눌린 탭에 맞춰 바꾼다 */
      var activeChip = null;
      chips.forEach(function (chip) {
        if (chip.getAttribute("data-filter") === value) activeChip = chip;
      });
      var titleEl = $("[data-tab-title]");
      if (titleEl) {
        titleEl.textContent = query
          ? "‘" + query + "’ 검색 결과"
          : activeChip
            ? activeChip.getAttribute("data-title") || ""
            : "도구 모음";
      }
      if (countEl) {
        if (query) {
          countEl.textContent = shown + "개 도구";
        } else if (activeChip) {
          countEl.textContent = activeChip.getAttribute("data-note") || shown + "개";
        } else {
          countEl.textContent = shown + "개 도구";
        }
      }
      if (empty) {
        empty.setAttribute("data-visible", shown === 0 ? "true" : "false");
        if (shown === 0) {
          empty.textContent = query
            ? "‘" + query + "’에 맞는 도구를 찾지 못했습니다. 다른 단어로 찾아보세요."
            : "해당 분야의 도구가 아직 없습니다.";
        }
      }
      if (featured) featured.hidden = !(value === "all" && !query);

      /* 카테고리를 바꾸면 위쪽 'Top 4' 영역이 접혀 문서가 위로 튄다.
         탭 바가 화면에서 보이던 자리를 그대로 지켜, 탭과 아래 목록이 붙어 있게 한다. */
      /* 검색창에 타이핑하는 중에는 페이지 스크롤을 건드리지 않는다(화면 튐 방지).
         목록이 줄면서 탭 바가 움직이는 만큼만 스크롤로 보정하던 부분을 건너뛴다. */
      var typing = input && document.activeElement === input;
      var delta = bar.getBoundingClientRect().top - barTop;
      if (!typing && Math.abs(delta) > 1) {
        var root = document.documentElement;
        var prev = root.style.scrollBehavior;
        root.style.scrollBehavior = "auto";
        window.scrollBy(0, delta);
        root.style.scrollBehavior = prev;
      }

      placeThumb();
      if (!typing && (value !== (chips[0] && chips[0].getAttribute("data-filter")) || query)) {
        var active = null;
        chips.forEach(function (chip) {
          if (chip.getAttribute("aria-pressed") === "true") active = chip;
        });
        if (active && active.scrollIntoView) {
          try {
            active.scrollIntoView({ block: "nearest", inline: "center" });
          } catch (e) {
            /* 구형 브라우저는 무시 */
          }
        }
      }
      return shown;
    }

    /* 카드가 툭 사라지지 않고 페이드·스케일로 교체된다 (reduced-motion·embed는 즉시) */
    function animateFilter(value) {
      var my = ++token;
      var instant = !supportsIO || reduceMotion();

      if (instant) {
        paint(value);
        return;
      }

      var visible = cards.filter(function (card) {
        return !card.hidden;
      });

      visible.forEach(function (card) {
        card.classList.remove("is-entering");
        card.classList.add("is-filtering");
      });

      window.setTimeout(function () {
        if (my !== token) return;
        visible.forEach(function (card) {
          card.classList.remove("is-filtering");
        });
        paint(value);

        var shown = cards.filter(function (card) {
          return !card.hidden;
        });
        shown.forEach(function (card, i) {
          card.classList.add("is-entering");
          card.style.transitionDelay = Math.min(i, 7) * 28 + "ms";
        });
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () {
            if (my !== token) return;
            shown.forEach(function (card) {
              card.classList.remove("is-entering");
            });
          });
        });
        window.clearTimeout(enterTimer);
        enterTimer = window.setTimeout(function () {
          shown.forEach(function (card) {
            card.style.transitionDelay = "";
          });
        }, 620);
      }, visible.length ? 130 : 0);
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var value = chip.getAttribute("data-filter") || "all";
        if (value === current) return;
        current = value;
        animateFilter(value);
      });
    });

    /* ---------------- 커맨드 검색 ---------------- */

    function results() {
      if (!query) return [];
      return index.filter(function (item) {
        return matchCategory(item) && matchQuery(item);
      });
    }

    function closePanel() {
      if (!panel) return;
      panel.hidden = true;
      activeItem = -1;
      if (cmd) cmd.classList.remove("is-searching");
      if (input) input.setAttribute("aria-expanded", "false");
    }

    function setActive(i) {
      var items = $$(".cmd__item", panel);
      if (!items.length) return;
      activeItem = (i + items.length) % items.length;
      items.forEach(function (el, k) {
        el.classList.toggle("is-active", k === activeItem);
        if (k === activeItem && el.scrollIntoView) {
          try {
            el.scrollIntoView({ block: "nearest" });
          } catch (e) {}
        }
      });
    }

    function renderPanel() {
      if (!panel) return;
      var list = results();
      if (!query) {
        closePanel();
        return;
      }
      panel.innerHTML = "";
      if (!list.length) {
        var note = document.createElement("p");
        note.className = "cmd__empty";
        note.textContent = "‘" + query + "’에 맞는 도구가 없습니다.";
        panel.appendChild(note);
      } else {
        list.slice(0, 7).forEach(function (item) {
          var a = document.createElement("a");
          a.className = "cmd__item";
          a.href = item.href;
          a.setAttribute("role", "option");
          var name = document.createElement("span");
          name.textContent = item.title;
          var cat = document.createElement("span");
          cat.className = "cmd__cat";
          cat.textContent = item.cat;
          a.appendChild(name);
          a.appendChild(cat);
          panel.appendChild(a);
        });
      }
      panel.hidden = false;
      activeItem = -1;
      if (cmd) cmd.classList.add("is-searching");
      if (input) input.setAttribute("aria-expanded", "true");
    }

    function applyQuery(value, showPanel) {
      query = String(value || "").trim().toLowerCase();
      animateFilter(current);
      if (showPanel) renderPanel();
      else closePanel();
    }

    if (input) {
      /* 좁은 화면에서는 짧은 안내 문구로 (검색창 폭에 맞춰) */
      var fullPlaceholder = input.getAttribute("placeholder") || "";
      var shortPlaceholder = "예: 주휴수당, 예금 이자";
      function syncPlaceholder() {
        var narrow = (window.innerWidth || 0) <= 560;
        input.setAttribute(
          "placeholder",
          narrow ? shortPlaceholder : fullPlaceholder
        );
      }
      syncPlaceholder();
      window.addEventListener("resize", syncPlaceholder);

      var debounce = 0;
      input.addEventListener("input", function () {
        window.clearTimeout(debounce);
        var value = input.value;
        debounce = window.setTimeout(function () {
          applyQuery(value, true);
        }, 90);
      });
      input.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setActive(activeItem + 1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setActive(activeItem - 1);
        } else if (e.key === "Enter") {
          var items = $$(".cmd__item", panel);
          var target = items[activeItem >= 0 ? activeItem : 0];
          if (target) {
            e.preventDefault();
            window.location.href = target.getAttribute("href");
          }
        } else if (e.key === "Escape") {
          closePanel();
          if (input.value) {
            input.value = "";
            applyQuery("", false);
          } else {
            input.blur();
          }
        }
      });
      input.addEventListener("focus", function () {
        if (input.value.trim()) renderPanel();
      });

      $$("[data-search-suggest]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var word = btn.getAttribute("data-search-suggest") || "";
          input.value = word;
          input.focus();
          applyQuery(word, true);
        });
      });

      /* "/" 로 검색창 열기 */
      document.addEventListener("keydown", function (e) {
        if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
        var tag = (e.target && e.target.tagName) || "";
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (e.target && e.target.isContentEditable)) return;
        e.preventDefault();
        input.focus();
        input.select();
      });
    }

    if (cmd) {
      document.addEventListener("click", function (e) {
        if (!cmd.contains(e.target)) closePanel();
      });
    }

    window.addEventListener("resize", placeThumb);
    if (bar.addEventListener) {
      bar.addEventListener("scroll", placeThumb, { passive: true });
    }
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(placeThumb);
    }

    /* 헤더 '전체 도구'의 카테고리를 누르면 index.html?cat=절세#tools 로 들어온다.
       헤더 카테고리(절세·생활비·주거·교통·구독·문서·일정)를 홈 분야 탭 키로 옮긴다. */
    var CAT_TO_TAB = {
      "절세": "세금",
      "생활비": "생활비",
      "주거": "주거",
      "교통": "교통구독",
      "구독": "교통구독",
      "문서·일정": "문서",
      "문서": "문서"
    };
    var startValue = chips[0] ? chips[0].getAttribute("data-filter") : "";
    try {
      var wantCat = new URLSearchParams(window.location.search).get("cat");
      var wantTab = wantCat ? CAT_TO_TAB[wantCat] || wantCat : "";
      if (wantTab) {
        chips.forEach(function (chip) {
          if (chip.getAttribute("data-filter") === wantTab) startValue = wantTab;
        });
      }
    } catch (e) {
      /* URLSearchParams 미지원 브라우저는 기본(인기) 탭으로 */
    }
    current = startValue;
    paint(startValue);
    window.requestAnimationFrame(placeThumb);
  }

  /* ---------------- 세그먼트 슬라이딩 인디케이터 ---------------- */

  /*
   * .segment 그룹마다 흰색 썸(thumb) 하나를 깔고, 선택된 버튼의 위치·크기로 옮긴다.
   * 버튼의 aria-pressed 가 바뀌는 모든 경로(클릭·프로그램 갱신)를 MutationObserver 로 잡는다.
   */
  function initSegmentThumbs() {
    var segs = $$(".segment");
    if (!segs.length) return;

    segs.forEach(function (seg) {
      if ($(".segment__thumb", seg)) return;
      var thumb = document.createElement("span");
      thumb.className = "segment__thumb";
      thumb.setAttribute("aria-hidden", "true");
      seg.classList.add("has-thumb");
      seg.appendChild(thumb);

      var frame = 0;

      function place() {
        var active = $('button[aria-pressed="true"]', seg);
        if (!active) {
          thumb.style.width = "0px";
          thumb.style.height = "0px";
          return;
        }
        var s = seg.getBoundingClientRect();
        var r = active.getBoundingClientRect();
        var cs = window.getComputedStyle(seg);
        var bl = parseFloat(cs.borderLeftWidth) || 0;
        var bt = parseFloat(cs.borderTopWidth) || 0;
        thumb.style.width = r.width + "px";
        thumb.style.height = r.height + "px";
        thumb.style.transform =
          "translate(" +
          (r.left - s.left - bl - 4) +
          "px," +
          (r.top - s.top - bt - 4) +
          "px)";
      }

      function schedule() {
        window.cancelAnimationFrame(frame);
        frame = window.requestAnimationFrame(place);
      }

      seg._dotoriThumb = schedule;
      seg.addEventListener("click", schedule);

      if (typeof MutationObserver === "function") {
        var mo = new MutationObserver(schedule);
        $$("button", seg).forEach(function (b) {
          mo.observe(b, { attributes: true, attributeFilter: ["aria-pressed"] });
        });
      }

      schedule();
      window.setTimeout(schedule, 60);
    });

    window.addEventListener("resize", function () {
      segs.forEach(function (seg) {
        if (seg._dotoriThumb) seg._dotoriThumb();
      });
    });

    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () {
        segs.forEach(function (seg) {
          if (seg._dotoriThumb) seg._dotoriThumb();
        });
      });
    }
  }

  /* ---------------- 결과 KPI 비중 미터 ---------------- */

  /*
   * 결과 카드의 항목 중 같은 단위(원·시간·% 등)가 2개 이상이고
   * 최대/최소 비율이 30배 안쪽이면(읽을 수 있는 분포) 각 항목 아래에
   * 상대 크기를 나타내는 얇은 선을 그린다. 표시 문구는 바꾸지 않는다.
   */
  function decorateResultRows() {
    var cards = $$(".result-card");
    if (!cards.length) return;

    cards.forEach(function (card) {
      var rows = $$(".result-row", card);
      if (!rows.length) return;

      var parsed = [];
      rows.forEach(function (row) {
        var dd = row.querySelector("dd");
        if (!dd) return;
        var text = squeeze(dd.textContent);
        var m = text.match(/^([\d,]+(?:\.\d+)?)\s*(원|만원|시간|일|개월|년|점|%)$/);
        if (!m) {
          var old = row.querySelector(".result-row__meter");
          if (old) old.parentNode.removeChild(old);
          return;
        }
        var unit = m[2];
        var value = parseFloat(m[1].replace(/,/g, ""));
        if (!isFinite(value) || value <= 0) return;
        parsed.push({ row: row, unit: unit, value: value });
      });

      var groups = {};
      parsed.forEach(function (p) {
        (groups[p.unit] = groups[p.unit] || []).push(p);
      });

      parsed.forEach(function (p) {
        var row = p.row;
        var meter = row.querySelector(".result-row__meter");
        var group = groups[p.unit] || [];
        var max = 0;
        var min = Infinity;
        group.forEach(function (g) {
          if (g.value > max) max = g.value;
          if (g.value < min) min = g.value;
        });
        var readable =
          group.length >= 2 && min > 0 && max / min <= 30 && max > min;
        if (!readable) {
          if (meter) meter.parentNode.removeChild(meter);
          return;
        }
        if (!meter) {
          meter = document.createElement("span");
          meter.className = "result-row__meter";
          meter.setAttribute("aria-hidden", "true");
          row.appendChild(meter);
        }
        var pct = Math.max(4, Math.round((p.value / max) * 100));
        meter.style.width = pct + "%";
      });
    });
  }

  function watchResultMeters() {
    if (!$(".result-card")) return;
    decorateResultRows();
    var timer = 0;
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(decorateResultRows, 180);
    }
    document.addEventListener("input", schedule);
    document.addEventListener("change", schedule);
    document.addEventListener("click", schedule);
    window.addEventListener("load", schedule);
    window.setTimeout(decorateResultRows, 260);
  }

  /* ---------------- FAQ 아코디언 높이 전환 ---------------- */

  function initFaqMotion() {
    if (reduceMotion() || embed) return;
    var items = $$(".faq details");
    if (!items.length) return;

    items.forEach(function (item) {
      var summary = $("summary", item);
      var body = $("p", item);
      if (!summary || !body) return;

      summary.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        var running = item._dotoriAnim;
        if (running) {
          try {
            running.cancel();
          } catch (err) {}
          item._dotoriAnim = null;
        }
        e.preventDefault();

        var opening = !item.open;
        body.style.overflow = "hidden";

        function finish(open) {
          item.open = open;
          body.style.height = "";
          body.style.overflow = "";
          item._dotoriAnim = null;
        }

        var from = opening ? 0 : body.offsetHeight;
        if (opening) item.open = true;
        var to = opening ? body.scrollHeight : 0;

        var anim;
        try {
          anim = body.animate(
            [
              { height: from + "px", opacity: opening ? 0.2 : 1 },
              { height: to + "px", opacity: opening ? 1 : 0.2 }
            ],
            { duration: opening ? 260 : 200, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" }
          );
        } catch (err) {
          finish(opening);
          return;
        }
        body.style.height = to + "px";
        item._dotoriAnim = anim;
        anim.onfinish = function () {
          body.style.height = "";
          finish(opening);
        };
      });
    });
  }

  /* ---------------- 헤더 스크롤 상태 ---------------- */

  function initScrollState() {
    var header = $(".site-header");
    if (!header) return;
    var on = null;

    function update() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var next = y > 8;
      if (next === on) return;
      on = next;
      header.classList.toggle("is-scrolled", next);
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  /* ---------------- 스크롤 연동 스태거 리빌 ---------------- */

  /*
   * IntersectionObserver 로 섹션이 화면에 들어올 때마다 페이드업한다.
   * - 초기 화면(첫 뷰포트) 요소는 지연 없이 즉시 표시
   * - 미지원 브라우저 · embed · prefers-reduced-motion 에서는 클래스를 붙이지 않아
   *   어떤 요소도 숨은 채로 남지 않는다 (CSS 사전 상태가 html.reveal-ready 하위에만 적용)
   */
  function initReveal() {
    if (embed || !supportsIO || reduceMotion()) return;

    var root = document.documentElement;
    var selector = [
      ".section-head",
      ".calc-card",
      ".guide-card",
      ".steps li",
      ".faq details",
      ".prose",
      ".result-card",
      ".card",
      ".summary",
      ".feature-card",
      ".trust-item"
    ].join(", ");

    var items = $$(selector);
    if (!items.length) return;

    var vh = window.innerHeight || document.documentElement.clientHeight || 800;
    var pending = [];

    items.forEach(function (el) {
      var box = el.getBoundingClientRect();
      if (box.top < vh * 0.94) {
        /* 이미 보이는 요소: 지연 없이 즉시 (스크롤 복원으로 위쪽에 있는 요소는 애니메이션 없음) */
        if (box.bottom < 0) el.classList.add("reveal-skip");
        el.classList.add("is-revealed");
      } else {
        pending.push(el);
      }
    });

    root.classList.add("reveal-ready");

    if (!pending.length) return;

    var io = new IntersectionObserver(
      function (entries) {
        var batch = [];
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          batch.push(entry.target);
        });
        if (!batch.length) return;

        batch.sort(function (a, b) {
          return a.getBoundingClientRect().top - b.getBoundingClientRect().top;
        });

        batch.forEach(function (el, i) {
          var delay = Math.min(i, 5) * 45;
          el.style.setProperty("--reveal-delay", delay + "ms");
          el.classList.add("is-revealing", "is-revealed");
          window.setTimeout(function () {
            el.classList.remove("is-revealing");
          }, delay + 660);
        });
      },
      { root: null, rootMargin: "0px 0px -6% 0px", threshold: 0.05 }
    );

    pending.forEach(function (el) {
      io.observe(el);
    });

    /* 안전망: 어떤 이유로 관찰이 누락돼도 화면 안 요소는 2초 뒤 반드시 보인다 */
    window.setTimeout(function () {
      var h = window.innerHeight || document.documentElement.clientHeight || 800;
      pending.forEach(function (el) {
        if (el.classList.contains("is-revealed")) return;
        var box = el.getBoundingClientRect();
        if (box.top < h && box.bottom > 0) {
          el.classList.add("reveal-skip", "is-revealed");
          io.unobserve(el);
        }
      });
    }, 2000);
  }

  /* ---------------- 플로팅 토스트 ---------------- */

  var toastEl = null;
  var toastTimer = 0;

  function toast(message) {
    if (!message || !document.body) return;
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "dotori-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    window.clearTimeout(toastTimer);
    window.requestAnimationFrame(function () {
      toastEl.classList.add("is-visible");
    });
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove("is-visible");
    }, 2000);
  }

  /* 한글 음절 → 초성. 'ㅈㅎㅅㄷ'처럼 자음만 쳐도 찾도록 검색에서 함께 쓴다. */
  var CHO_LIST = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
  function chosungOf(text) {
    return String(text).replace(/[\uAC00-\uD7A3]/g, function (ch) {
      return CHO_LIST[Math.floor((ch.charCodeAt(0) - 0xac00) / 588)];
    });
  }
  var JAMO_ONLY = /^[\u3131-\u314E]+$/;

  window.DotoriToast = toast;

  /* ---------------- 푸터 연도 / 기준일 ---------------- */

  function fillDynamicText() {
    $$("[data-기준일], [data-basis-date]").forEach(function (el) {
      el.textContent = config["기준일"] || config.basisDate || "";
    });
    $$("[data-year]").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  }

  /* ---------------- 입력칸 안쪽 단위 라벨 ---------------- */

  /*
   * 라벨 끝의 "(원)" "(시간)" "(%) 같은 단위를 입력칸 안쪽 작은 칩으로 옮긴다.
   * 라벨은 짧아지고, 숫자를 넣는 위치 옆에 단위가 붙어 오입력을 줄인다.
   * 단위 표기가 이미 있는 칸(.field-unit)은 건드리지 않는다.
   */
  function initFieldUnits() {
    var UNIT_RE = /^(.*\S)\s*\((원|만원|천원|시간|일|개월|년|개|명|회|주|%|kWh|kwh|㎡|평|B|자|점|세|원\/㎡|만원\/㎡)\)\s*$/;

    function apply() {
      $$(".field-control").forEach(function (control) {
        if ($(".field-unit", control)) return;
        if (!$("input, select", control)) return;
        var field = control.closest("label.field");
        if (!field) return;
        var labelEl = $(".field-label", field);
        if (!labelEl) return;
        var labelText = squeeze(labelEl.textContent || "");
        var m = labelText.match(UNIT_RE);
        if (!m) return;
        var unit = m[2];
        var base = m[1].trim();
        if (!base) return;
        if ((labelEl.textContent || "").trim() !== base) labelEl.textContent = base;
        if (!$(".field-unit-inline", control)) {
          var chip = document.createElement("span");
          chip.className = "field-unit-inline";
          chip.setAttribute("aria-hidden", "true");
          chip.textContent = unit;
          control.appendChild(chip);
          control.classList.add("has-unit");
        }
      });
    }

    apply();

    /* 페이지 스크립트가 라벨을 다시 쓰는 경우(예: 예금↔적금 전환)도 따라간다 */
    var timer = 0;
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(apply, 120);
    }
    document.addEventListener("input", schedule);
    document.addEventListener("change", schedule);
    document.addEventListener("click", schedule);
    window.setTimeout(apply, 400);
  }

  /* ---------------- 빠른 설정 프리셋 ---------------- */

  /*
   * <button data-preset='[["mw-day","8"],["mw-days","5"]]'>
   * 입력 id 면 값을 넣고 input·change 를 발생시켜 계산기를 다시 돌린다.
   * 세그먼트 그룹 id 면 해당 data-value 버튼을 눌러 준다.
   */
  function initPresets() {
    var buttons = $$("[data-preset]");
    if (!buttons.length) return;

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pairs;
        try {
          pairs = JSON.parse(btn.getAttribute("data-preset") || "[]");
        } catch (e) {
          return;
        }
        pairs.forEach(function (pair) {
          var target = document.getElementById(pair[0]);
          if (!target) return;
          if (String(pair[1]) === "__click__") {
            if (typeof target.click === "function") target.click();
            return;
          }
          if (/^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) {
            if (target.type === "checkbox" || target.type === "radio") {
              var on = String(pair[1]) === "1" || String(pair[1]) === "true";
              if (target.checked !== on) target.checked = on;
            } else {
              target.value = pair[1];
            }
            target.dispatchEvent(new Event("input", { bubbles: true }));
            target.dispatchEvent(new Event("change", { bubbles: true }));
          } else {
            var val = String(pair[1]);
            var segBtn =
              $('button[data-value="' + val + '"]', target) ||
              $('button[data-unit="' + val + '"]', target) ||
              $('button[data-tone="' + val + '"]', target) ||
              $('button[data-amount="' + val + '"]', target) ||
              $('button[data-fare="' + val + '"]', target);
            if (segBtn) segBtn.click();
          }
        });
        buttons.forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
        });
        btn.blur();
      });
    });

    /* 직접 값을 고치면 프리셋 강조는 옅어진다 (입력·선택·세그먼트 클릭 모두) */
    function clearPresetActive(id) {
      if (!id) return;
      buttons.forEach(function (b) {
        var data = b.getAttribute("data-preset") || "";
        if (data.indexOf('"' + id + '"') !== -1) b.classList.remove("is-active");
      });
    }
    document.addEventListener("input", function (e) {
      if (e.target) clearPresetActive(e.target.id);
    });
    document.addEventListener("change", function (e) {
      if (e.target) clearPresetActive(e.target.id);
    });
    document.addEventListener("click", function (e) {
      var seg = e.target && e.target.closest
        ? e.target.closest("button[data-value],button[data-unit],button[data-tone],button[data-amount],button[data-fare]")
        : null;
      if (!seg || seg.hasAttribute("data-preset")) return;
      var host = seg.parentElement;
      while (host && !host.id) host = host.parentElement;
      if (host) clearPresetActive(host.id);
    });
  }

  /* ---------------- 헤더 검색 창 ---------------- */

  /*
   * 헤더 '검색'은 페이지 어디서든 고정 레이어(dialog)로 열린다.
   * 문서 스크롤을 건드리지 않으므로, 페이지 아래에서 열어 타이핑해도 화면이 튀지 않는다.
   */
  function initNavSearch() {
    var modal = $("[data-search-modal]");
    var openers = $$("[data-nav-search]");
    if (!modal || !openers.length) return;

    var input = $("[data-search-modal-input]", modal);
    var list = $("[data-search-modal-results]", modal);
    var empty = $("[data-search-modal-empty]", modal);
    var closeBtn = $("[data-search-modal-close]", modal);
    var cap = $("[data-search-modal-cap]", modal);
    var data = (window.DOTORI_SEARCH || []).slice();
    var active = -1;
    var lastFocus = null;
    var supportsDialog = typeof modal.showModal === "function";
    var heroInput = $("[data-tool-search]");

    var NUM_TOKEN = /^\d+([.,]\d+)?(만|억|천|백|원|%|세|살|년|개월|일|시간|평|kwh|gb|mb)?$/i;
    function parseWords(q) {
      var raw = String(q || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
      var nonNum = raw.filter(function (w) { return !NUM_TOKEN.test(w); });
      return nonNum.length ? nonNum : raw;
    }

    function matches(item, q) {
      if (!q) return true;
      var words = parseWords(q);
      var hay = (item.n + " " + item.t + " " + item.c + " " + item.k).toLowerCase();
      var cho = null;
      var compact = null;
      return words.every(function (w) {
        if (JAMO_ONLY.test(w)) {
          if (cho === null) cho = chosungOf(hay).replace(/\s+/g, "");
          return cho.indexOf(w) !== -1;
        }
        if (hay.indexOf(w) !== -1) return true;
        /* 띄어쓰기 없이 친 말('대출이자')도 찾는다 */
        if (compact === null) compact = hay.replace(/\s+/g, "");
        return compact.indexOf(w) !== -1;
      });
    }

    /* 오타 한두 글자 — 정확히 맞는 것이 없을 때만 '혹시 이 도구인가요?'로 제안한다 */
    function editDistance(a, b) {
      a = String(a);
      b = String(b);
      var m = a.length, n = b.length, i, j;
      if (!m) return n;
      if (!n) return m;
      var prev = [], cur = [];
      for (j = 0; j <= n; j += 1) prev[j] = j;
      for (i = 1; i <= m; i += 1) {
        cur[0] = i;
        for (j = 1; j <= n; j += 1) {
          cur[j] = Math.min(
            prev[j] + 1,
            cur[j - 1] + 1,
            prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)
          );
        }
        prev = cur.slice();
      }
      return prev[n];
    }

    /* 이름 전체뿐 아니라 같은 길이의 조각과도 비교 — '연봉실수령엑' 같은 부분 오타를 잡는다 */
    function closestDistance(needle, text) {
      var t = String(text).replace(/\s+/g, "");
      var L = needle.length;
      var best = editDistance(needle, t);
      for (var len = Math.max(3, L - 1); len <= L + 1; len += 1) {
        if (len > t.length) continue;
        for (var i = 0; i + len <= t.length; i += 1) {
          var d = editDistance(needle, t.substr(i, len));
          if (d < best) best = d;
          if (best === 0) return 0;
        }
      }
      return best;
    }

    function fuzzyMatches(q) {
      var needle = String(q).replace(/\s+/g, "");
      if (needle.length < 3) return [];
      var limit = needle.length <= 4 ? 1 : 2;
      var hits = [];
      data.forEach(function (item) {
        var cands = [item.n].concat(String(item.k || "").split(/\s+/).filter(function (w) {
          return w.length >= 3;
        }));
        var best = 99;
        cands.forEach(function (c) {
          var d = closestDistance(needle, c);
          if (d < best) best = d;
        });
        if (best <= limit) hits.push({ item: item, d: best });
      });
      hits.sort(function (x, y) {
        return x.d - y.d;
      });
      return hits.slice(0, 3).map(function (x) {
        return x.item;
      });
    }

    /* 최근 본 도구 — dotori-pwa.js 가 남긴 기록(기기 안에서만) */
    function recentSlugs() {
      try {
        var list = JSON.parse(window.localStorage.getItem("dotori:recent:v1") || "[]");
        return (Array.isArray(list) ? list : []).map(function (x) {
          return x && x.slug ? String(x.slug) : "";
        }).filter(Boolean).slice(0, 3);
      } catch (e) {
        return [];
      }
    }

    function paintList(q) {
      if (!list) return;
      list.innerHTML = "";
      var found = data.filter(function (item) {
        return matches(item, q);
      });
      var fuzzyHit = false;
      if (q && !found.length) {
        found = fuzzyMatches(q);
        fuzzyHit = found.length > 0;
      }
      if (!q) {
        /* 최근 본 도구를 앞에 두고, 나머지는 인기 순서 그대로 */
        var recents = recentSlugs();
        var head = [];
        recents.forEach(function (slug) {
          var hit = found.filter(function (it) {
            return String(it.u || "").replace(/\/$/, "") === "/" + slug;
          })[0];
          if (hit && head.indexOf(hit) === -1) head.push(hit);
        });
        found = head.concat(found.filter(function (it) {
          return head.indexOf(it) === -1;
        }));
      }
      if (cap) {
        if (!q) {
          cap.hidden = false;
          cap.textContent = recentSlugs().length ? "최근 본 도구 · 많이 찾는 도구" : "많이 찾는 도구";
        } else if (found.length) {
          cap.hidden = false;
          cap.textContent = fuzzyHit ? "혹시 이 도구인가요?" : "‘" + q + "’ 검색 결과 " + found.length + "개";
        } else {
          cap.hidden = true;
        }
      }
      found.slice(0, 9).forEach(function (item, i) {
        var a = document.createElement("a");
        a.className = "search-modal__item";
        a.href = item.u;
        a.setAttribute("role", "option");
        a.setAttribute("data-idx", String(i));
        var name = document.createElement("span");
        name.textContent = item.n;
        var cat = document.createElement("span");
        cat.className = "nav-panel__desc";
        cat.textContent = item.c;
        a.appendChild(name);
        a.appendChild(cat);
        list.appendChild(a);
      });
      active = -1;
      list.scrollTop = 0;
      if (empty) empty.hidden = found.length > 0;
      if (input) input.setAttribute("aria-expanded", found.length ? "true" : "false");
    }

    function go(i) {
      var links = $$(".search-modal__item", list || modal);
      if (!links.length) return;
      var el = links[(i + links.length) % links.length];
      links.forEach(function (x) {
        x.classList.toggle("is-active", x === el);
      });
      /* 목록 안에서만 스크롤한다 — 페이지 스크롤은 건드리지 않는다 */
      if (list) {
        var top = el.offsetTop - list.clientHeight / 2 + el.offsetHeight / 2;
        list.scrollTop = Math.max(0, top);
      }
      active = Number(el.getAttribute("data-idx"));
    }

    /* html 에 overflow:hidden 을 걸어야 스크롤 위치가 그대로 유지된다
       (body 에만 걸면 뷰포트로 전파되며 스크롤이 튄다). */
    function lockScroll() {
      var gap = window.innerWidth - document.documentElement.clientWidth;
      document.documentElement.classList.add("is-modal-open");
      document.body.classList.add("is-modal-open");
      if (gap > 0) document.documentElement.style.paddingRight = gap + "px";
    }

    function unlockScroll() {
      document.documentElement.classList.remove("is-modal-open");
      document.body.classList.remove("is-modal-open");
      document.documentElement.style.paddingRight = "";
    }

    function openModal(seed) {
      lastFocus = document.activeElement;
      if (supportsDialog && !modal.open) {
        try {
          modal.showModal();
        } catch (e) {
          modal.setAttribute("open", "");
        }
      } else {
        modal.setAttribute("open", "");
      }
      lockScroll();
      if (input) {
        input.value = seed || "";
        paintList((seed || "").trim().toLowerCase());
        try {
          input.focus({ preventScroll: true });
        } catch (e) {
          input.focus();
        }
        input.select();
      }
    }

    function closeModal() {
      if (supportsDialog && modal.open) {
        try {
          modal.close();
        } catch (e) {
          modal.removeAttribute("open");
        }
      } else {
        modal.removeAttribute("open");
      }
      unlockScroll();
      if (lastFocus && lastFocus.focus) {
        try {
          lastFocus.focus({ preventScroll: true });
        } catch (e) {
          lastFocus.focus();
        }
      }
    }

    openers.forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        openModal("");
      });
    });

    if (closeBtn) closeBtn.addEventListener("click", closeModal);

    /* 결과가 없을 때 '도구 35종 전체 보기' — 페이지 깊이에 맞춰 홈 경로를 잡는다 */
    $$("[data-search-all]", modal).forEach(function (allBtn) {
      allBtn.addEventListener("click", function () {
        var depth = location.pathname.replace(/[^/]*$/, "").split("/").filter(Boolean).length;
        window.location.href = depth ? "../".repeat(depth) + "index.html" : "index.html";
      });
    });

    /* 바깥(어두운 배경) 클릭 → 닫기 */
    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeModal();
    });
    modal.addEventListener("cancel", function (e) {
      e.preventDefault();
      closeModal();
    });

    if (input) {
      input.addEventListener("input", function () {
        paintList(input.value.trim().toLowerCase());
      });
      input.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          go(active + 1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          go(active - 1);
        } else if (e.key === "Enter") {
          var links = $$(".search-modal__item", list || modal);
          var target = links[active >= 0 ? active : 0];
          if (target) {
            e.preventDefault();
            window.location.href = target.getAttribute("href");
          }
        } else if (e.key === "Escape") {
          e.preventDefault();
          closeModal();
        }
      });
    }

    /* 홈이 아닌 페이지에서 "/" → 검색 창 (홈은 히어로 검색창이 맡는다) */
    if (!heroInput) {
      document.addEventListener("keydown", function (e) {
        if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
        var tag = (e.target && e.target.tagName) || "";
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (e.target && e.target.isContentEditable)) return;
        e.preventDefault();
        openModal("");
      });
    }

    /* 홈 주소 끝에 #search 로 들어오면 히어로 검색창에 초점만 준다 */
    if (heroInput && window.location.hash === "#search") {
      window.setTimeout(function () {
        try {
          heroInput.focus({ preventScroll: true });
        } catch (e) {
          heroInput.focus();
        }
      }, 120);
    }
  }

  /* ---------------- 모바일 햄버거 메뉴 ---------------- */

  function initNavMenu() {
    var burger = $("[data-nav-burger]");
    var nav = $(".site-nav");
    var backdrop = $("[data-nav-backdrop]");
    if (!burger || !nav) return;
    var mq = window.matchMedia ? window.matchMedia("(max-width: 900px)") : null;

    function setOpen(open) {
      document.body.classList.toggle("is-nav-open", open);
      document.documentElement.classList.toggle("is-nav-open", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      burger.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
      if (backdrop) backdrop.hidden = !open;
    }

    burger.addEventListener("click", function (e) {
      e.preventDefault();
      setOpen(!document.body.classList.contains("is-nav-open"));
    });

    if (backdrop) {
      backdrop.addEventListener("click", function () {
        setOpen(false);
      });
    }

    nav.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest("a") : null;
      if (a) setOpen(false);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("is-nav-open")) setOpen(false);
    });

    function onResize() {
      if (!mq || mq.matches) return;
      setOpen(false);
    }
    window.addEventListener("resize", onResize);
    if (mq && mq.addEventListener) mq.addEventListener("change", onResize);
  }

  /* ---------------- 접힌 패널 안의 표 다시 재기 ---------------- */

  function initDetailTables() {
    document.addEventListener(
      "toggle",
      function (e) {
        if (e.target && e.target.tagName === "DETAILS") {
          stackTablesForNarrow();
          markScrollableTables();
          /* 접힘 안에서 폭 0으로 그려진 차트를 다시 그린다 */
          if (e.target.open) window.dispatchEvent(new Event("resize"));
        }
      },
      true
    );
  }

  /* ---------------- 홈 시안 B — 전체 도구 인덱스 검색 ---------------- */

  /*
   * 홈 인덱스(35종)를 이름·요약·동의어로 즉시 필터한다.
   * 검색어는 data-search 속성에 미리 소문자로 들어 있어 35개를 훑어도 가볍다.
   * 분야 그룹은 남은 항목이 없으면 통째로 숨기고, 개수 배지는 결과 수로 바꾼다.
   */
  function initHomeIndex() {
    var root = $("[data-home-index]");
    if (!root) return;
    var form = $("[data-home-search-form]", root);
    var input = $("[data-home-index-input]", root);
    var resultsBox = $("[data-home-search-results]", root);
    var clearBtn = $("[data-home-index-clear]", root);
    var countEl = $("[data-home-index-count]", root);
    var empty = $("[data-home-index-empty]", root);
    var items = $$("[data-home-item]", root);
    var groups = $$("[data-home-group]", root);
    var total = items.length;
    var timer = null;
    var NUM_TOKEN = /^\d+([.,]\d+)?(만|억|천|백|원|%|세|살|년|개월|일|시간|평|kwh|gb|mb)?$/i;
    /* 검색을 지웠을 때 처음 상태(대개 접힘, ?cat= 로 연 것 포함)로 되돌리기 위해 기억한다 */
    var baseOpen = groups.map(function (g) {
      return !!(g && g.open);
    });

    function parseWords(q) {
      var raw = q ? q.split(/\s+/).filter(Boolean) : [];
      var nonNum = raw.filter(function (w) { return !NUM_TOKEN.test(w); });
      return nonNum.length ? nonNum : raw;
    }

    function renderQuickResults(q, matchedLis) {
      if (!resultsBox) return;
      if (!q) {
        resultsBox.innerHTML = "";
        resultsBox.hidden = true;
        return;
      }
      resultsBox.innerHTML = "";
      var NUM_ONLY = /^[\d.,]+(만|억|천|백|원|%|세|살|년|개월|일|시간|평|kwh|gb|mb)?$/i;
      if (!matchedLis.length && NUM_ONLY.test(q)) {
        var order = ["salary", "electricity", "deposit-interest", "loan"];
        if (/kwh/i.test(q)) order = ["electricity", "heating", "subscription-audit"];
        else if (/(gb|mb)/i.test(q)) order = ["transfer-time", "subscription-audit", "unit-price"];
        else if (/평/.test(q)) order = ["pyeong", "housing", "broker-fee"];
        else if (/(만|억|원)/.test(q)) order = ["salary", "deposit-interest", "loan", "housing"];
        var cap = document.createElement("p");
        cap.className = "h-search-results__hint";
        cap.textContent = "숫자만으로 찾았어요. ‘연봉 4000’, ‘300kWh’처럼 단위를 붙이면 더 정확합니다.";
        resultsBox.appendChild(cap);
        order.forEach(function (slug) {
          var a2 = root.querySelector('[data-home-item] a[href$="' + slug + '/"]');
          var li2 = a2 ? a2.closest("[data-home-item]") : null;
          if (li2 && matchedLis.indexOf(li2) === -1) matchedLis.push(li2);
        });
      }
      if (!matchedLis.length) {
        var emp = document.createElement("div");
        emp.className = "h-search-results__empty";
        emp.innerHTML = '<span>"' + q.replace(/[<>&"]/g, "") + '"에 맞는 도구가 없습니다.</span><a href="#idx-all">전체 도구 보기 →</a>';
        resultsBox.appendChild(emp);
        resultsBox.hidden = false;
        return;
      }
      matchedLis.slice(0, 7).forEach(function (li) {
        var link = li.querySelector("a.h-idx-item");
        if (!link) return;
        var a = document.createElement("a");
        a.className = "h-search-results__item";
        a.href = link.getAttribute("href");
        var main = document.createElement("span");
        main.className = "h-search-results__main";
        var t = document.createElement("span");
        t.className = "h-search-results__title";
        var nm = link.querySelector(".h-idx-item__nm");
        t.textContent = nm ? nm.textContent : link.textContent;
        var d = document.createElement("span");
        d.className = "h-search-results__desc";
        var ds = link.querySelector(".h-idx-item__ds");
        d.textContent = ds ? ds.textContent : "";
        main.appendChild(t);
        if (d.textContent) main.appendChild(d);
        a.appendChild(main);
        var grp = li.closest("[data-home-group]");
        var catSum = grp ? grp.querySelector("summary") : null;
        if (catSum) {
          var badge = document.createElement("span");
          badge.className = "h-search-results__cat";
          badge.textContent = catSum.childNodes[0] ? catSum.childNodes[0].textContent.trim() : "";
          if (badge.textContent) a.appendChild(badge);
        }
        resultsBox.appendChild(a);
      });
      resultsBox.hidden = false;
    }

    function apply() {
      var q = (input && input.value ? input.value : "").trim().toLowerCase();
      var words = parseWords(q);
      var shown = 0;
      var matchedLis = [];

      items.forEach(function (li) {
        var hay = (li.getAttribute("data-search") || "").toLowerCase();
        var cho = null;
        var compact = null;
        var ok = true;
        for (var i = 0; i < words.length; i += 1) {
          var w = words[i];
          if (JAMO_ONLY.test(w)) {
            if (cho === null) cho = chosungOf(hay).replace(/\s+/g, "");
            if (cho.indexOf(w) === -1) {
              ok = false;
              break;
            }
          } else if (hay.indexOf(w) === -1) {
            if (compact === null) compact = hay.replace(/\s+/g, "");
            if (compact.indexOf(w) === -1) {
              ok = false;
              break;
            }
          }
        }
        li.hidden = !ok;
        if (ok) {
          shown += 1;
          matchedLis.push(li);
        }
      });

      function scoreOf(li) {
        var nm = li.querySelector(".h-idx-item__nm");
        var name = (nm ? nm.textContent : "").toLowerCase();
        var ds = li.querySelector(".h-idx-item__ds");
        var desc = (ds ? ds.textContent : "").toLowerCase();
        var hay = (li.getAttribute("data-search") || "").toLowerCase();
        var sc = 0;
        if (q && name === q) sc += 200;
        if (q && name.indexOf(q) === 0) sc += 120;
        else if (q && name.indexOf(q) >= 0) sc += 90;
        if (q && desc.indexOf(q) >= 0) sc += 30;
        if (q && hay.indexOf(q) >= 0) sc += 10;
        words.forEach(function (w) {
          if (name.indexOf(w) >= 0) sc += 40;
        });
        return sc;
      }
      if (q) matchedLis.sort(function (a, b) { return scoreOf(b) - scoreOf(a); });

      renderQuickResults(q, matchedLis);

      groups.forEach(function (g, gi) {
        var left = g.querySelectorAll("[data-home-item]:not([hidden])").length;
        g.hidden = left === 0;
        var badge = g.querySelector("[data-home-group-count]");
        if (badge) badge.textContent = String(left);
        /* 접힌 분야 안에서 매칭된 항목이 보이도록, 검색 중에는 결과가 있는 분야를 펼친다 */
        if ("open" in g) {
          if (q) {
            g.open = left > 0;
          } else {
            g.open = baseOpen[gi];
          }
        }
      });

      if (countEl) countEl.textContent = String(q ? shown : total);
      if (empty) empty.hidden = !(q && shown === 0);
      if (clearBtn) clearBtn.hidden = !q;
      root.classList.toggle("is-filtering", Boolean(q));
    }

    function schedule() {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(apply, 40);
    }

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        apply();
        var first = resultsBox ? resultsBox.querySelector("a.h-search-results__item") : null;
        if (first && first.getAttribute("href")) {
          window.location.href = first.getAttribute("href");
        } else if (input) {
          input.focus();
        }
      });
    }

    if (input) {
      input.addEventListener("input", schedule);
      input.addEventListener("search", schedule);
      input.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && input.value) {
          e.preventDefault();
          input.value = "";
          apply();
        }
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        if (!input) return;
        input.value = "";
        apply();
        input.focus();
      });
    }

    /* 상황 카드 — 누르면 해당 분야 접힘 행을 펼친다 */
    $$("[data-home-open]", root).forEach(function (card) {
      card.addEventListener("click", function () {
        (card.getAttribute("data-home-open") || "").split(",").forEach(function (id) {
          var g = root.querySelector('[data-home-group="' + id.trim() + '"]');
          if (g && "open" in g) g.open = true;
        });
      });
    });

    /* ?cat=분야 로 들어오면 그 분야 접힘 행을 펼치고 그 자리로 이동 */
    try {
      var want = new URLSearchParams(window.location.search).get("cat");
      if (want) {
        groups.forEach(function (g, gi) {
          if (g.getAttribute("data-cat") === want && "open" in g) {
            g.open = true;
            baseOpen[gi] = true; /* 검색을 지워도 이 분야는 열린 채로 둔다 */
            window.setTimeout(function () { g.scrollIntoView({ block: "start" }); }, 60);
          }
        });
      }
    } catch (e) {
      /* URLSearchParams 미지원이면 그냥 둔다 */
    }

    /* 검색어가 없으면 처음 상태 그대로 둔다(초기 개수 35). */
    apply();
  }

  /* ---------------- 퍼가기 코드 복사 ---------------- */

  /*
   * 도구 하단 '퍼가기' 블록의 복사 버튼.
   * 클립보드는 보안 컨텍스트(https)에서만 동작하므로 실패하면 textarea 선택 + execCommand로
   * 대체하고, 버튼 라벨을 잠깐 '복사됨'으로 바꿔 결과를 알린다.
   */
  function initCopyTargets() {
    var buttons = $$("[data-copy-target], [data-copy-text]");
    if (!buttons.length) return;

    function fallbackCopy(text) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "readonly");
      ta.style.cssText = "position:fixed;top:-1000px;left:0;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(ta);
      return ok;
    }

    function flash(btn) {
      var done = btn.getAttribute("data-copy-done") || "복사됨";
      var original = btn.getAttribute("data-copy-original") || btn.textContent;
      btn.setAttribute("data-copy-original", original);
      btn.textContent = done;
      btn.classList.add("is-copied");
      window.setTimeout(function () {
        btn.textContent = original;
        btn.classList.remove("is-copied");
      }, 1800);
    }

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var text = btn.getAttribute("data-copy-text") || "";
        if (!text) {
          var sel = btn.getAttribute("data-copy-target");
          var field = sel ? document.querySelector(sel) : null;
          if (field) {
            text = field.value;
            if (!text) return;
            field.select();
          }
        }
        if (!text) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { flash(btn); }, function () {
            if (fallbackCopy(text)) flash(btn);
          });
        } else if (fallbackCopy(text)) {
          flash(btn);
        }
      });
    });
  }

  /* ---------------- 앵커 이동 — 접힘 패널 펼치기 (K9-10 목차) ---------------- */

  /*
   * 목차·본문 링크로 #해시를 따라가면 대상이 <details> 안에 있어 보이지 않는 경우가 있다.
   * 해시 대상이 접힘 패널 안이면 패널을 먼저 펼친다.
   */
  function openDetailsForHash(hash) {
    var id = String(hash || "").replace(/^#/, "");
    if (!id) return;
    var target = document.getElementById(id);
    if (!target || !target.closest) return;
    var box = target.closest("details");
    if (box && !box.open) box.open = true;
  }

  function initAnchorReveal() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a) return;
      openDetailsForHash(a.getAttribute("href"));
    });
    if (location.hash) openDetailsForHash(location.hash);
    window.addEventListener("hashchange", function () {
      openDetailsForHash(location.hash);
    });
  }

  /* ---------------- 입력 상한(클램프) + 안내 ----------------
   * max 속성이 있는 숫자 입력은 범위를 넘는 값이 들어오면 최대값으로 맞추고
   * 한 줄 안내를 띄운다. (예: 연봉 99,999,999만원 → 100,000만원)
   * ------------------------------------------------------------ */
  function initInputLimits() {
    var inputs = $$('input[type="number"][max]');
    if (!inputs.length) return;

    inputs.forEach(function (input) {
      function clamp() {
        var hi = Number(input.getAttribute("max"));
        var lo = input.getAttribute("min") === null ? null : Number(input.getAttribute("min"));
        if (input.value === "" || !isFinite(hi)) return;
        var v = Number(input.value);
        if (!isFinite(v)) return;
        var out = v;
        if (isFinite(hi) && v > hi) out = hi;
        if (lo !== null && isFinite(lo) && out < lo) out = lo;
        if (out === v) return;
        input.value = String(out);
        showLimitNote(input, out);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
      input.addEventListener("change", clamp);
      input.addEventListener("blur", clamp);
    });

    function showLimitNote(input, value) {
      var host = input.closest(".field") || input.parentNode;
      if (!host) return;
      var note = host.querySelector("[data-limit-note]");
      if (!note) {
        note = document.createElement("p");
        note.className = "field-help field-limit";
        note.setAttribute("data-limit-note", "");
        note.setAttribute("role", "status");
        host.appendChild(note);
      }
      note.textContent = "입력할 수 있는 최대값 " + Number(value).toLocaleString("ko-KR") +
        "을 넘어 최대값으로 맞췄습니다.";
      window.clearTimeout(note._t);
      note._t = window.setTimeout(function () { note.hidden = true; }, 4200);
      note.hidden = false;
    }
  }

  /* ---------------- 입력 초기화 ----------------
   * 모든 계산기 입력 카드 끝에 '입력 초기화' 버튼을 붙인다.
   * 페이지 스크립트가 기본값(오늘 날짜·예시 금액)을 채운 뒤의 상태를 기억했다가
   * 한 번에 되돌린다. 공유 링크(?s=)로 들어온 값은 '처음 값'으로 쓰지 않는다.
   * ------------------------------------------------------------ */

  function initInputReset() {
    var col = $(".calc-col");
    if (!col || $("[data-input-reset]", col)) return;
    /* 이미 페이지 자체 '초기화'가 있는 도구는 버튼을 두 개 두지 않는다 */
    if ($("#lease-reset, #mv-reset2, #yc-reset, #msg-reset, #tc-clear")) return;

    var isField = function (el) {
      return !/^(hidden|file|submit|button|reset|image)$/.test(el.type || "");
    };
    var collect = function () {
      return $$("input, select, textarea", col).filter(isField);
    };

    var bar = document.createElement("div");
    bar.className = "calc-reset";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "calc-reset__btn";
    btn.setAttribute("data-input-reset", "");
    btn.innerHTML = ICON_RESET + "<span>입력 초기화</span>";
    var note = document.createElement("span");
    note.className = "calc-reset__note";
    note.textContent = "처음 값으로 되돌립니다";
    bar.appendChild(btn);
    bar.appendChild(note);
    col.appendChild(bar);

    var snap = null;

    /* 처음 상태 기억 — 공유 링크로 덮어쓴 값은 빼고, 원래 값을 쓴다 */
    function capture() {
      snap = { fields: [], pressed: [] };
      collect().forEach(function (el) {
        var p = el._dotoriPristine || null;
        snap.fields.push({
          el: el,
          value: p && p.value !== undefined ? p.value : el.value,
          checked: p && p.checked !== undefined ? p.checked : el.checked
        });
      });
      $$("button[aria-pressed]", col).forEach(function (b) {
        var pristine = b._dotoriPristinePressed;
        var on = pristine === undefined ? b.getAttribute("aria-pressed") === "true" : pristine === true;
        if (on) snap.pressed.push(b);
      });
    }

    btn.addEventListener("click", function () {
      if (!snap) capture();
      /* 참석자·경력·고정비 행처럼 DOM을 다시 그리는 페이지는 자체 초기화를 먼저 한다 */
      var hooks = window.DotoriResetHooks || [];
      hooks.forEach(function (fn) {
        try {
          fn();
        } catch (e) {}
      });
      snap.fields.forEach(function (rec) {
        var el = rec.el;
        if (!el.isConnected) return;
        if (el.type === "checkbox" || el.type === "radio") {
          el.checked = rec.checked;
        } else if (el.value !== rec.value) {
          el.value = rec.value;
        }
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      });
      snap.pressed.forEach(function (b) {
        if (b.isConnected && b.getAttribute("aria-pressed") !== "true") b.click();
      });
      /* 주소에 남은 공유 조건도 지운다 */
      if (window.history && history.replaceState && /[?&]s=/.test(location.search)) {
        try {
          history.replaceState(null, "", location.pathname + location.hash);
        } catch (e) {}
      }
      $$("[data-share-status]").forEach(function (el) {
        el.textContent = "";
        el.classList.remove("is-on");
      });
      toast("입력값을 처음 상태로 되돌렸습니다.");
      if (window.DotoriNotifyResize) window.DotoriNotifyResize();
    });

    /* 페이지 스크립트가 기본값을 다 채운 뒤에 기억한다 (공유 링크 복원은 그 전에 끝난다) */
    window.setTimeout(function () {
      if (!snap) capture();
      /* 참석자 이름처럼 스크립트가 나중에 그리는 입력만 있는 페이지도 있다.
         실제로 되돌릴 것이 하나도 없으면 버튼을 남기지 않는다. */
      var hookCount = (window.DotoriResetHooks || []).length;
      if (!snap.fields.length && !hookCount) bar.parentNode && bar.parentNode.removeChild(bar);
    }, 120);
  }

  /* ---------------- 모바일 '결과 보기' 바로가기 ----------------
   * 세로로 긴 계산기에서 아래쪽 입력을 고칠 때 결과 카드가 화면 밖이면
   * 작은 버튼을 띄워 한 번에 결과로 이동하게 한다.
   * ------------------------------------------------------------ */

  function initResultJump() {
    if (embed) return;
    if (!window.matchMedia || !window.matchMedia("(max-width: 900px)").matches) return;
    var card = $(".result-card");
    var col = $(".calc-col");
    if (!card || !col) return;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "calc-jump";
    btn.setAttribute("aria-label", "계산 결과로 이동");
    btn.innerHTML =
      "<span>결과 보기</span>" +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v14"/><path d="m6 12 6 6 6-6"/></svg>';
    document.body.appendChild(btn);

    var ticking = false;

    function update() {
      ticking = false;
      var r = card.getBoundingClientRect();
      var vh = window.innerHeight || 0;
      var below = r.top > vh - 120; /* 결과가 아직 화면 아래 */
      var above = r.bottom < 40; /* 결과를 지나 더 아래로 내려옴 */
      var scrolled = (window.pageYOffset || document.documentElement.scrollTop || 0) > 240;
      btn.classList.toggle("is-on", below && !above && scrolled);
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    btn.addEventListener("click", function () {
      var top = card.getBoundingClientRect().top + (window.pageYOffset || 0) - 70;
      try {
        window.scrollTo({ top: top, behavior: reduceMotion() ? "auto" : "smooth" });
      } catch (e) {
        window.scrollTo(0, top);
      }
      btn.classList.remove("is-on");
    });
    update();
  }

  /* ---------------- GA4 상호작용 이벤트 ----------------
   * 입력값은 보내지 않는다. 도구 슬러그와 행동 종류만 기록해
   * 계산 완료율과 다음 페이지 이동을 측정한다.
   * ------------------------------------------------------------ */
  function initAnalyticsEvents() {
    function track(name, params) {
      try {
        if (typeof window.gtag === "function") {
          var p = params || {};
          p.tool_slug = pageSlug() || "home";
          window.gtag("event", name, p);
        }
      } catch (e) {}
    }
    var inputTracked = false;
    document.addEventListener("input", function (e) {
      if (inputTracked) return;
      if (e.target && e.target.closest && e.target.closest(".calc-col")) {
        inputTracked = true;
        track("calc_input_start");
      }
    }, true);
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest("[data-preset]")) track("preset_click");
      var a = t.closest("a[href]");
      if (a) {
        var href = a.getAttribute("href") || "";
        if (/blog\.naver\.com|news67\.tistory\.com/.test(href)) {
          track("blog_click", { link_url: href.split("?")[0] });
        } else if (a.closest("[data-related]") || a.classList.contains("calc-card")) {
          track("related_tool_click", { link_url: href.split("?")[0] });
        }
      }
      var btn = t.closest(".result-card button, [data-share-action]");
      if (btn) {
        track("result_action", {
          action_label: (btn.textContent || "").trim().slice(0, 40)
        });
      }
    }, true);
  }

  /* ---------------- 시작 ---------------- */

  function init() {
    if (embed) document.body.classList.add("embed-mode");
    fillDynamicText();
    markCurrentNav();
    initScrollState();
    initNavDropdowns();
    initNavMenu();
    initNavSearch();
    initDetailTables();
    initFieldUnits();
    initPresets();
    /* 시안 A(12-05): 스크롤 진입 애니메이션을 쓰지 않는다.
       화면 밖 결과 카드가 opacity 0 으로 남아 "빈 값"처럼 보이던 원인도 함께 사라진다. */
    renderBanner();
    bindResultActions();
    initFilters();
    initHomeIndex();
    initCopyTargets();
    initSegmentThumbs();
    initInputLimits();
    initInputReset();
    initResultJump();
    watchResultMeters();
    initFaqMotion();
    initAnchorReveal();
    watchTableScroll();
    injectAdsense();
    injectGA4();
    initAnalyticsEvents();
    labelTables();
    /* 계산 결과 표는 입력 뒤에 다시 그려지므로, 새 표가 생길 때마다 이름표를 채운다 */
    window.setTimeout(labelTables, 1200);
    if (window.MutationObserver) {
      var labelTimer = null;
      var mo = new MutationObserver(function () {
        if (labelTimer) window.clearTimeout(labelTimer);
        labelTimer = window.setTimeout(labelTables, 250);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
    if (embed) {
      watchResize();
      postHeight();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  /* ---------------- 계산기 페이지 공용 UI 도우미 ---------------- */

  function toNumber(el, fallback) {
    if (!el) return fallback;
    var raw = String(el.value || "").replace(/[,\s]/g, "");
    if (raw === "" || raw === "-" || raw === ".") return fallback;
    var n = Number(raw);
    return isFinite(n) ? n : fallback;
  }

  function setText(id, text) {
    var el = typeof id === "string" ? document.getElementById(id) : id;
    if (!el) return;
    if (el.textContent !== text) el.textContent = text;
  }

  function setHTML(id, markup) {
    var el = typeof id === "string" ? document.getElementById(id) : id;
    if (el) el.innerHTML = markup;
  }

  function show(el, visible) {
    if (!el) return;
    el.hidden = !visible;
  }

  /**
   * 핵심 금액 표시
   * - 카운트업 중간값이 상세 금액과 다르게 보이거나 캡처되는 일을 막기 위해
   *   항상 즉시 최종값을 표시한다
   */
  function countTo(id, value, formatter, duration, finalText) {
    var el = typeof id === "string" ? document.getElementById(id) : id;
    if (!el) return;
    var format =
      typeof formatter === "function"
        ? formatter
        : function (v) {
            return String(Math.round(v));
          };
    var to = typeof value === "number" && isFinite(value) ? value : 0;
    var prev = Number(el.getAttribute("data-count-value"));
    var from = isFinite(prev) ? prev : 0;

    el.setAttribute("data-count-value", String(to));

    var finalValue = typeof finalText === "string" ? finalText : format(to);

    if (reduceMotion()) {
      el._countToken = (el._countToken || 0) + 1;
      el.textContent = finalValue;
      return;
    }

    var dur = typeof duration === "number" ? duration : 260;
    el._countToken = (el._countToken || 0) + 1;

    /* 중간값을 거치지 않고 즉시 최종값으로 표시한다 */
    el.textContent = finalValue;

    /* 결과 카드에 짧은 강조 효과 */
    var card = el.closest ? el.closest(".result-card") : null;
    if (card) {
      card.classList.add("is-changing");
      window.clearTimeout(card._changingTimer);
      card._changingTimer = window.setTimeout(function () {
        card.classList.remove("is-changing");
      }, dur + 140);
    }
  }

  /** 세그먼트 버튼 그룹 바인딩 */
  function bindSegment(group, onChange) {
    if (!group) return;
    var buttons = $$("button", group);
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        if (onChange) onChange(btn.getAttribute("data-value"));
      });
    });
  }

  function segmentValue(group) {
    if (!group) return null;
    var active = $('button[aria-pressed="true"]', group);
    return active ? active.getAttribute("data-value") : null;
  }

  /** 입력 이벤트 디바운스 */
  function onInput(elements, handler, delay) {
    var wait = typeof delay === "number" ? delay : 60;
    var timer = null;
    function fire() {
      timer = null;
      handler();
    }
    function schedule() {
      if (timer) window.clearTimeout(timer);
      /* delay 0 = 디바운스 없이 입력 직후 바로 계산 (결과 카드 지연 방지) */
      if (wait <= 0) {
        fire();
        return;
      }
      timer = window.setTimeout(fire, wait);
    }
    elements.forEach(function (el) {
      if (!el) return;
      var evt = el.tagName === "SELECT" || el.type === "checkbox" || el.type === "radio" ? "change" : "input";
      el.addEventListener(evt, schedule);
      if (evt === "input") el.addEventListener("change", schedule);
    });
    return schedule;
  }

  /** 라디오 그룹 값 */
  function radioValue(name, fallback) {
    var checked = document.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : fallback;
  }

  /* ---------------- 인쇄(PDF) — 접힌 표·설명까지 펼쳐서 인쇄한다 ---------------- */

  var printOpened = [];
  function openForPrint() {
    printOpened = [];
    var nodes = document.querySelectorAll("details:not([open])");
    for (var i = 0; i < nodes.length; i += 1) {
      nodes[i].open = true;
      printOpened.push(nodes[i]);
    }
  }
  function closeAfterPrint() {
    /* 사용자가 직접 펼친 것과 섞이지 않도록, 인쇄 전에 닫혀 있던 것만 다시 닫는다 */
    for (var i = 0; i < printOpened.length; i += 1) printOpened[i].open = false;
    printOpened = [];
  }
  if (window.matchMedia) {
    if (window.addEventListener) {
      window.addEventListener("beforeprint", openForPrint);
      window.addEventListener("afterprint", closeAfterPrint);
    }
    var mq = window.matchMedia("print");
    if (mq && mq.addEventListener) {
      mq.addEventListener("change", function (e) {
        if (e.matches) openForPrint();
        else closeAfterPrint();
      });
    }
  }

  window.DotoriUI = {
    $: $,
    $$: $$,
    toNumber: toNumber,
    countTo: countTo,
    setText: setText,
    setHTML: setHTML,
    show: show,
    bindSegment: bindSegment,
    segmentValue: segmentValue,
    onInput: onInput,
    radioValue: radioValue
  };
})();

/* ===== 숫자 입력 쉼표 + 결과 다음 행동 (2026-12-11) ===== */
(function(){
  "use strict";
  function fmt(raw){
    if(raw==null) return "";
    var s=String(raw).replace(/,/g,"").trim();
    if(s===""||s==="-"||s===".") return s;
    var neg=s.charAt(0)==="-"; if(neg)s=s.slice(1);
    var parts=s.split("."); var int=parts[0].replace(/\D/g,"");
    if(int==="") int="0";
    int=int.replace(/^0+(?=\d)/,"");
    var grouped=int.replace(/\B(?=(\d{3})+(?!\d))/g,",");
    var out=(neg?"-":"")+grouped;
    if(parts.length>1) out+="."+parts.slice(1).join("").replace(/\D/g,"");
    return out;
  }
  function clean(v){return String(v==null?"":v).replace(/,/g,"");}
  var desc=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value");
  function enhance(input){
    if(input.dataset.commaDone) return; input.dataset.commaDone="1";
    var decimal=(input.getAttribute("step")||"").indexOf(".")!==-1||input.inputMode==="decimal";
    input.type="text"; input.inputMode=decimal?"decimal":"numeric";
    input.setAttribute("autocomplete","off");
    Object.defineProperty(input,"value",{
      configurable:true, enumerable:true,
      get:function(){return clean(desc.get.call(this));},
      set:function(v){desc.set.call(this,fmt(v));}
    });
    desc.set.call(input,fmt(desc.get.call(input)));
    input.addEventListener("input",function(){
      var el=this, pos=el.selectionStart, before=desc.get.call(el);
      var sig=before.slice(0,pos==null?before.length:pos).replace(/,/g,"").length;
      var formatted=fmt(before);
      if(formatted!==before){
        desc.set.call(el,formatted);
        var i=0,c=0;
        while(i<formatted.length&&c<sig){if(formatted[i]!==",")c++;i++;}
        try{el.setSelectionRange(i,i);}catch(e){}
      }
    });
  }
  function enhanceAll(root){
    (root||document).querySelectorAll('input[type="number"]:not([data-no-comma])').forEach(enhance);
  }
  function nextActions(){
    var card=document.querySelector(".result-card");
    if(!card||document.querySelector(".next-actions")) return;
    var rel=document.querySelector("[data-related] a[href]");
    var blog=document.querySelector('a[href*="news67.tistory.com"]');
    if(!rel&&!blog) return;
    var wrap=document.createElement("div"); wrap.className="next-actions";
    if(rel){var a=document.createElement("a");a.className="next-actions__btn next-actions__btn--primary";
      a.href=rel.href;a.textContent="관련 도구: "+(rel.textContent||"").trim().split("\n")[0].slice(0,28);wrap.appendChild(a);}
    if(blog){var b=document.createElement("a");b.className="next-actions__btn";
      b.href=blog.href;b.textContent="블로그 글 보기";wrap.appendChild(b);}
    var cp=document.createElement("button");cp.type="button";cp.className="next-actions__btn";
    cp.textContent="결과 복사";cp.addEventListener("click",function(){
      var t=(card.textContent||"").replace(/\s+/g," ").trim().slice(0,300);
      if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(function(){cp.textContent="복사됨";});}
    });wrap.appendChild(cp);
    card.insertAdjacentElement("afterend",wrap);
  }
  function init(){enhanceAll(document);nextActions();
    if(window.MutationObserver){new MutationObserver(function(){enhanceAll(document);}).observe(document.body,{childList:true,subtree:true});}}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
