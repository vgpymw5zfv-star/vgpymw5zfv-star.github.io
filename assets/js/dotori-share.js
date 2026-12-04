/* ==========================================================================
   도토리랩 — K5 결과 공유 · K9-4 PNG 카드
   - 입력값을 URL 쿼리(s)로 인코딩 → "결과 링크 복사" 시에만 생성
   - 링크로 들어오면 입력을 복원하고 즉시 재계산
   - 요약 텍스트 복사 · Web Share(카톡) · 결과 카드 PNG 저장
   값은 브라우저 안에서만 다룬다(서버 전송 없음).
   ========================================================================== */
(function (root) {
  "use strict";
  var doc = root.document;
  var URL_LIMIT = 1200;

  function $(sel, ctx) {
    return (ctx || doc).querySelector(sel);
  }
  function $$(sel, ctx) {
    return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel));
  }

  function slug() {
    return (doc.body && doc.body.getAttribute("data-slug")) || "";
  }

  /* ---------------- 입력 수집 ---------------- */

  function scope() {
    return $(".calc-col") || $("main") || doc.body;
  }

  function fieldNodes() {
    return $$("input, select, textarea", scope()).filter(function (el) {
      if (!el.id) return false;
      if (el.disabled || el.readOnly) return false;
      if (el.type === "hidden" || el.type === "file" || el.type === "submit" || el.type === "button") return false;
      if (el.hasAttribute("data-share-skip")) return false;
      return true;
    });
  }

  function segmentNodes() {
    return $$("[data-segment]", scope()).filter(function (g) {
      return $$("button[data-value]", g).length > 0;
    });
  }

  /*
   * 공유 URL 스키마 (v2)
   *   예전: "3:5000"  — 입력 DOM 순서 인덱스 (필드를 하나만 추가해도 뒤 값이 밀린다)
   *   지금: "#cd-gross:5000" — 입력 id 우선. id 가 없는 요소만 인덱스로 남긴다.
   *   복원은 두 형식을 모두 받으므로 이미 뿌린 링크도 그대로 동작한다.
   */
  /* 값 안의 구분자(~·:)만 안전하게 바꾼다. 전체 인코딩은 URLSearchParams 가 한 번 더 한다. */
  function encodeVal(v) {
    return String(v).replace(/~/g, "%7E").replace(/:/g, "%3A").replace(/#/g, "%23");
  }

  function keyOf(el, i) {
    return el.id ? "#" + el.id : String(i);
  }

  function fieldByKey(key) {
    if (key.charAt(0) === "#") return doc.getElementById(key.slice(1));
    var nodes = fieldNodes();
    return nodes[Number(key)];
  }

  function encode() {
    var nodes = fieldNodes();
    var segs = segmentNodes();
    var parts = [];
    nodes.forEach(function (el, i) {
      if (el.type === "checkbox") {
        if (el.checked) parts.push(keyOf(el, i) + ":1");
        return;
      }
      var v = String(el.value || "");
      if (v === "") return; // 빈 값은 기본값과 같으므로 생략
      parts.push(keyOf(el, i) + ":" + encodeVal(v));
    });
    segs.forEach(function (g, i) {
      var pressed = $$("button[data-value]", g).filter(function (b) {
        return b.getAttribute("aria-pressed") === "true";
      })[0];
      if (!pressed) return;
      var idx = $$("button[data-value]", g).indexOf(pressed);
      if (idx > 0) parts.push("g" + i + ":" + idx);
    });
    return parts.join("~");
  }

  function shareUrl() {
    var u = new root.URL(root.location.href);
    u.search = "";
    u.hash = "";
    var s = encode();
    if (s) u.searchParams.set("s", s);
    var out = u.toString();
    if (out.length > URL_LIMIT) {
      // 긴 텍스트 입력은 링크에서 제외하고 다시 만든다
      var nodes = fieldNodes();
      var segs = segmentNodes();
      var parts = [];
      nodes.forEach(function (el, i) {
        if (el.tagName === "TEXTAREA") return;
        if (el.type === "checkbox") {
          if (el.checked) parts.push(keyOf(el, i) + ":1");
          return;
        }
        var v = String(el.value || "");
        if (v === "") return;
        parts.push(keyOf(el, i) + ":" + encodeVal(v));
      });
      segs.forEach(function (g, i) {
        var btn = $$("button[data-value]", g).filter(function (b) {
          return b.getAttribute("aria-pressed") === "true";
        })[0];
        if (btn) parts.push("g" + i + ":" + $$("button[data-value]", g).indexOf(btn));
      });
      u.search = "";
      u.searchParams.set("s", parts.join("~"));
      out = u.toString();
    }
    return out;
  }

  function restore() {
    var params = new root.URLSearchParams(root.location.search);
    var s = params.get("s");
    if (!s) return false;
    var nodes = fieldNodes();
    var segs = segmentNodes();
    var changed = false;
    s.split("~").forEach(function (pair) {
      var at = pair.indexOf(":");
      if (at < 0) return;
      var key = decodeURIComponent(pair.slice(0, at));
      var raw = decodeURIComponent(pair.slice(at + 1));
      if (key.charAt(0) === "g") {
        var g = segs[Number(key.slice(1))];
        if (!g) return;
        var buttons = $$("button[data-value]", g);
        var b = buttons[Number(raw)];
        if (b && b.getAttribute("aria-pressed") !== "true") {
          b.click();
          changed = true;
        }
        return;
      }
      var el = fieldByKey(key);
      if (!el) return;
      if (el.type === "checkbox") {
        el.checked = raw === "1";
      } else {
        el.value = raw;
      }
      el.dispatchEvent(new root.Event("input", { bubbles: true }));
      el.dispatchEvent(new root.Event("change", { bubbles: true }));
      changed = true;
    });
    if (changed) {
      var status = $("[data-share-status]");
      if (status) status.textContent = "링크에 담긴 입력값을 불러왔습니다.";
    }
    return changed;
  }

  /* ---------------- 요약 텍스트 ---------------- */

  function labelOf(el) {
    var wrap = el.closest ? el.closest("label, .field") : null;
    if (!wrap) return "";
    var lab = wrap.querySelector(".field-label");
    if (!lab) return "";
    var clone = lab.cloneNode(true);
    $$("small", clone).forEach(function (s) {
      s.parentNode.removeChild(s);
    });
    return clone.textContent.replace(/\s+/g, " ").trim();
  }

  function unitOf(el) {
    var wrap = el.closest ? el.closest("label, .field") : null;
    var u = wrap ? wrap.querySelector(".field-unit") : null;
    return u ? u.textContent.trim() : "";
  }

  function inputSummary() {
    var out = [];
    fieldNodes().forEach(function (el) {
      if (el.tagName === "TEXTAREA") return;
      if (el.type === "checkbox") {
        if (el.checked && labelOf(el)) out.push(labelOf(el));
        return;
      }
      var v = String(el.value || "").trim();
      if (!v) return;
      var label = labelOf(el);
      if (!label) return;
      out.push(label + " " + v + unitOf(el));
    });
    return out.slice(0, 8).join(", ");
  }

  function summaryText(url) {
    var card = $(".result-card");
    var title = ($("h1") || {}).textContent || doc.title;
    var lines = [];
    lines.push("[도토리랩] " + title.replace(/\s+/g, " ").trim());
    var head = card ? $(".result-value", card) : null;
    if (head) {
      var label = $(".result-card__label", card);
      lines.push((label ? label.textContent.trim() + ": " : "") + head.textContent.replace(/\s+/g, " ").trim());
    }
    if (card) {
      $$(".result-row", card)
        .slice(0, 5)
        .forEach(function (row) {
          var dt = $("dt", row);
          var dd = $("dd", row);
          if (dt && dd && dd.textContent.trim() !== "—") {
            lines.push("· " + dt.textContent.trim() + " " + dd.textContent.trim());
          }
        });
    }
    var inputs = inputSummary();
    if (inputs) lines.push("입력: " + inputs);
    if (url) lines.push(url);
    lines.push("2026년 12월 기준 · 입력값은 서버로 전송되지 않습니다.");
    return lines.join("\n");
  }

  /* ---------------- PNG 카드 ---------------- */

  function downloadPng() {
    var card = $(".result-card");
    var title = (($("h1") || {}).textContent || doc.title).replace(/\s+/g, " ").trim();
    var W = 800;
    var H = 1000;
    var cv = doc.createElement("canvas");
    cv.width = W;
    cv.height = H;
    var ctx = cv.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#3182f6";
    ctx.fillRect(0, 0, W, 10);

    var y = 74;
    ctx.fillStyle = "#191f28";
    ctx.font = '700 30px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
    wrapText(ctx, title, 60, y, W - 120, 40);
    y += 54;
    ctx.fillStyle = "#8b95a1";
    ctx.font = '500 19px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
    ctx.fillText("도토리랩 · 2026년 12월 기준", 60, y);

    y += 70;
    if (card) {
      var label = $(".result-card__label", card);
      if (label) {
        ctx.fillStyle = "#4e5968";
        ctx.font = '600 20px "Pretendard", system-ui, sans-serif';
        ctx.fillText(label.textContent.trim(), 60, y);
        y += 58;
      }
      var val = $(".result-value", card);
      if (val) {
        var num = val.textContent.replace(/\s+/g, " ").trim();
        ctx.fillStyle = "#3182f6";
        ctx.font = '700 64px "Pretendard", system-ui, sans-serif';
        var size = 64;
        while (ctx.measureText(num).width > W - 120 && size > 34) {
          size -= 4;
          ctx.font = "700 " + size + 'px "Pretendard", system-ui, sans-serif';
        }
        ctx.fillText(num, 60, y);
        y += 52;
      }
      var sub = $(".result-sub", card);
      if (sub) {
        ctx.fillStyle = "#00a86b";
        ctx.font = '600 20px "Pretendard", system-ui, sans-serif';
        y = wrapText(ctx, sub.textContent.replace(/\s+/g, " ").trim(), 60, y, W - 120, 30) + 16;
      }
      y += 14;
      ctx.strokeStyle = "#e5e8eb";
      ctx.beginPath();
      ctx.moveTo(60, y);
      ctx.lineTo(W - 60, y);
      ctx.stroke();
      y += 42;
      $$(".result-row", card)
        .slice(0, 7)
        .forEach(function (row) {
          var dt = $("dt", row);
          var dd = $("dd", row);
          if (!dt || !dd || dd.textContent.trim() === "—") return;
          ctx.fillStyle = "#4e5968";
          ctx.font = '500 21px "Pretendard", system-ui, sans-serif';
          ctx.fillText(dt.textContent.trim(), 60, y);
          ctx.fillStyle = "#191f28";
          ctx.font = '700 21px "Pretendard", system-ui, sans-serif';
          var right = dd.textContent.trim();
          ctx.textAlign = "right";
          ctx.fillText(right, W - 60, y);
          ctx.textAlign = "left";
          y += 42;
        });
    }

    var footY = H - 84;
    ctx.strokeStyle = "#e5e8eb";
    ctx.beginPath();
    ctx.moveTo(60, footY - 34);
    ctx.lineTo(W - 60, footY - 34);
    ctx.stroke();
    ctx.fillStyle = "#191f28";
    ctx.font = '700 21px "Pretendard", system-ui, sans-serif';
    ctx.fillText("도토리랩", 60, footY);
    ctx.fillStyle = "#3182f6";
    ctx.font = '500 19px "Pretendard", system-ui, sans-serif';
    ctx.fillText("vgpymw5zfv-star.github.io/" + (slug() || ""), 60, footY + 30);
    ctx.fillStyle = "#8b95a1";
    ctx.font = '500 17px "Pretendard", system-ui, sans-serif';
    ctx.textAlign = "right";
    ctx.fillText("입력값은 서버로 전송되지 않습니다", W - 60, footY + 30);
    ctx.textAlign = "left";

    var d = new Date();
    var stamp =
      d.getFullYear() +
      String(d.getMonth() + 1).padStart(2, "0") +
      String(d.getDate()).padStart(2, "0");
    var name = "dotori-" + (slug() || "tool") + "-" + stamp + ".png";
    cv.toBlob(function (blob) {
      if (!blob) return;
      var a = doc.createElement("a");
      a.href = root.URL.createObjectURL(blob);
      a.download = name;
      doc.body.appendChild(a);
      a.click();
      root.setTimeout(function () {
        root.URL.revokeObjectURL(a.href);
        a.parentNode.removeChild(a);
      }, 1500);
      flash("결과 카드 PNG를 저장했습니다 (" + name + ")");
    }, "image/png");
  }

  function wrapText(ctx, text, x, y, maxW, lineH) {
    var words = String(text).split(" ");
    var line = "";
    for (var i = 0; i < words.length; i += 1) {
      var test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y);
        y += lineH;
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, y);
      y += lineH;
    }
    return y;
  }

  /* ---------------- 동작 ---------------- */

  function flash(msg) {
    var status = $("[data-share-status]");
    if (status) {
      status.textContent = msg;
      status.classList.add("is-on");
      root.setTimeout(function () {
        status.classList.remove("is-on");
      }, 2600);
    }
  }

  function copy(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          flash(okMsg);
        },
        function () {
          legacyCopy(text, okMsg);
        }
      );
    } else {
      legacyCopy(text, okMsg);
    }
  }

  function legacyCopy(text, okMsg) {
    var ta = doc.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    doc.body.appendChild(ta);
    ta.select();
    try {
      doc.execCommand("copy");
      flash(okMsg);
    } catch (e) {
      flash("복사하지 못했습니다. 주소창의 링크를 직접 복사해 주세요.");
    }
    doc.body.removeChild(ta);
  }

  function guardEmpty() {
    if (root.DotoriKit && root.DotoriKit.isEmpty()) {
      flash("값을 입력하면 결과를 저장·공유할 수 있습니다.");
      return true;
    }
    return false;
  }

  function onClick(e) {
    var btn = e.target.closest ? e.target.closest("[data-share-action]") : null;
    if (!btn) return;
    e.preventDefault();
    if (guardEmpty()) return;
    var act = btn.getAttribute("data-share-action");
    if (act === "link") {
      var url = shareUrl();
      copy(url, "결과 링크를 복사했습니다. 붙여넣으면 같은 입력으로 다시 계산됩니다.");
      if (history.replaceState) history.replaceState(null, "", url);
    } else if (act === "summary") {
      copy(summaryText(shareUrl()), "계산 결과 요약을 복사했습니다.");
    } else if (act === "png") {
      downloadPng();
    } else if (act === "native") {
      nativeShare();
    }
  }

  function nativeShare() {
    var url = shareUrl();
    var title = (($("h1") || {}).textContent || doc.title).replace(/\s+/g, " ").trim();
    var text = summaryText("").replace(/\n+$/, "");
    if (navigator.share) {
      navigator
        .share({ title: title + " · 도토리랩", text: text, url: url })
        .catch(function () {
          /* 사용자가 취소한 경우 — 아무 것도 하지 않는다 */
        });
    } else {
      copy(text + "\n" + url, "이 브라우저는 바로 공유를 지원하지 않아 요약과 링크를 복사했습니다.");
    }
  }

  function init() {
    doc.addEventListener("click", onClick);
    restore();
    // 임베드 모드에서는 공유 바를 숨긴다
    var embedded =
      (root.DotoriEmbed && root.DotoriEmbed.active) ||
      (/[?&]embed=1\b/.test(root.location.search) || root.location.hash === "#embed");
    if (embedded) {
      $$("[data-share-block]").forEach(function (el) {
        el.hidden = true;
      });
    }
  }

  root.DotoriShare = {
    shareUrl: shareUrl,
    summaryText: summaryText,
    restore: restore,
    downloadPng: downloadPng
  };

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(typeof window !== "undefined" ? window : this);
