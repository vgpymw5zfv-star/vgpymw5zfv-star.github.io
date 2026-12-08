/* ==========================================================================
   도토리랩 — 결과 공유 · PNG 카드
   - 입력값을 URL 쿼리(s)로 인코딩 → "결과 링크 복사" 시에만 생성
   - 링크로 들어오면 입력을 복원하고 즉시 재계산
   - 카톡 3줄 복사 · Web Share(카톡) · 결과 카드 PNG 저장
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
    /* 통합 페이지(탭)에서는 지금 보이는 패널 안에서만 입력을 모은다.
       예전에는 문서의 첫 .calc-col 을 잡아, 야근·중도상환·경력 같은
       두 번째 탭에서 공유하면 다른 탭의 값이 링크에 담겼다. */
    var panel = $("[data-mode-panel]:not([hidden])");
    var ctx = panel || doc;
    return $(".calc-col", ctx) || $(".calc-layout", ctx) || $("main", ctx) || ctx;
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
    /* 통합 페이지의 탭(?mode=)은 공유 링크에도 남긴다 — 받은 사람이 같은 탭에서 보도록 */
    var keepMode = u.searchParams.get("mode") || u.searchParams.get("m") || "";
    u.search = "";
    u.hash = "";
    var s = encode();
    if (s) u.searchParams.set("s", s);
    if (keepMode) u.searchParams.set("mode", keepMode);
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
        /* '입력 초기화'가 복원 전 상태로 돌아가도록, 처음 눌려 있던 버튼을 기억한다 */
        if (g._dotoriPristine === undefined) {
          buttons.forEach(function (x) {
            if (x._dotoriPristinePressed === undefined) {
              x._dotoriPristinePressed = x.getAttribute("aria-pressed") === "true";
            }
          });
          g._dotoriPristine = true;
        }
        if (b && b.getAttribute("aria-pressed") !== "true") {
          b.click();
          changed = true;
        }
        return;
      }
      var el = fieldByKey(key);
      if (!el) return;
      /* 같은 이유로 복원 전 값(페이지 기본값)을 요소에 남겨 둔다 */
      if (!el._dotoriPristine) {
        el._dotoriPristine = { value: el.value, checked: el.checked };
      }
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

  /* ---------------- 카톡 3줄 문구 ----------------
     제목 1줄 + 실제 수치 2줄 + 페이지 주소 1줄. 카톡에 그대로 붙여넣는 길이로 만든다.
     (2026-12-07 — 긴 요약문 대신 3줄 포맷으로 통일) */

  function squeeze(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  /* 도구 이름 — 검색 목록(search-index.js)의 짧은 이름을 먼저 쓴다. h1 은 질문 문장이라 길다 */
  function shareTitle() {
    var s = slug();
    var list = root.DOTORI_SEARCH || [];
    for (var i = 0; i < list.length; i += 1) {
      var u = String(list[i].u || "").replace(/\/$/, "");
      if (s && u === "/" + s && list[i].n) return squeeze(list[i].n);
    }
    var h1 = $("h1");
    return squeeze(h1 ? h1.textContent : doc.title).slice(0, 32);
  }

  /* 라벨과 단위 — '예치 원금(원)' 처럼 라벨 안에 단위를 넣은 도구도 읽는다 */
  var UNIT_RE = /^(원|만원|천원|억원|%|개월|년|개|명|일|시간|분|㎡|평|kwh|mj|mcal|㎥|점|회|건|세|살|주|차수)$/i;
  var MONEY_UNITS = /^(원|만원|천원|억원)$/;

  function labelInfo(el) {
    var wrap = el.closest ? el.closest("label, .field") : null;
    if (!wrap) return { label: "", unit: "" };
    var lab = wrap.querySelector(".field-label");
    if (!lab) return { label: "", unit: "" };
    var clone = lab.cloneNode(true);
    $$("small", clone).forEach(function (s) {
      s.parentNode.removeChild(s);
    });
    var text = squeeze(clone.textContent);
    var unit = "";
    var m = text.match(/^(.*?)\s*\(([^()]{1,6})\)$/);
    if (m && UNIT_RE.test(squeeze(m[2]))) {
      text = squeeze(m[1]);
      unit = squeeze(m[2]);
    }
    var u = wrap.querySelector(".field-unit, .field-unit-inline");
    if (u) unit = squeeze(u.textContent);
    return { label: text, unit: unit };
  }

  /* 화면에 보이는 값을 그대로 — select 는 option 글자 */
  function inputValue(el) {
    if (el.tagName === "SELECT" && el.selectedIndex >= 0) {
      return squeeze(el.options[el.selectedIndex].text);
    }
    return squeeze(el.value);
  }

  /* 짧은 '내 조건' — 앞에서 limit 개만 가운뎃점으로 잇는다 */
  function inputSummary(limit) {
    var out = [];
    var seen = {};
    fieldNodes().forEach(function (el) {
      if (el.tagName === "TEXTAREA") return;
      var info = labelInfo(el);
      var label = info.label;
      if (!label || seen[label]) return;
      if (el.type === "checkbox") {
        if (el.checked) {
          out.push(label);
          seen[label] = 1;
        }
        return;
      }
      var v = inputValue(el);
      if (!v) return;
      var unit = info.unit;
      /* 라벨에 단위가 이미 붙어 있으면 한 번만 쓴다 ('제곱미터 ㎡ 84㎡' → '제곱미터 84㎡') */
      var labelText = label;
      if (unit && labelText.slice(-unit.length) === unit) {
        labelText = squeeze(labelText.slice(0, -unit.length));
        if (!labelText) labelText = label;
      }
      if (MONEY_UNITS.test(unit) && /^\d+$/.test(v)) v = Number(v).toLocaleString("ko-KR");
      out.push(labelText + " " + v + unit);
      seen[label] = 1;
    });
    return out.slice(0, limit || 8).join(" · ");
  }

  /* 결과 카드 큰 숫자 — '월 실수령액 2,912,463원'. 아직 값이 없으면('—원') 빈 문자열 */
  function cardHeadline(card) {
    if (!card) return "";
    var label = squeeze(($(".result-card__label", card) || {}).textContent);
    var value = squeeze(($(".result-value", card) || {}).textContent);
    if (!value || !/\d/.test(value)) return "";
    return label ? label + " " + value : value;
  }

  /* 두 번째 줄 — 부제(세전·공제 등)가 숫자를 담고 있으면 그것, 아니면 결과 행 두 개.
     부제가 공식 설명('전세가율 = 보증금 ÷ 주택 시세')이면 건너뛴다. */
  function cardDetail(card) {
    if (!card) return "";
    var sub = squeeze(($(".result-sub", card) || {}).textContent);
    if (sub && sub !== "—" && /\d/.test(sub) && sub.length <= 64 && !/[=÷]/.test(sub)) return sub;
    var rows = [];
    $$(".result-row", card).forEach(function (row) {
      if (rows.length >= 2) return;
      var dt = squeeze(($("dt", row) || {}).textContent);
      var dd = squeeze(($("dd", row) || {}).textContent);
      if (dt && dd && dd !== "—" && /\d/.test(dd) && !/[=÷+\/]/.test(dt)) rows.push(dt + " " + dd);
    });
    return rows.join(" · ");
  }

  /*
   * 카톡 공유용 3줄. url 을 넘기지 않으면 '입력 조건이 담긴' 공유 주소를 붙이고,
   * 빈 문자열을 넘기면 주소 없이 본문만 만든다(Web Share 가 url 을 따로 보낼 때).
   * 3번째 줄 링크를 누르면 같은 조건으로 다시 계산되도록 ?s= 를 그대로 싣는다
   * (2026-12-07 — 받는 사람이 링크만 눌러도 같은 화면을 보게).
   */
  function kakaoText(url) {
    /* 정확히 3줄: ① 제목과 핵심 수치 ② 세전·공제 같은 한 줄 설명 ③ 주소.
       (버튼 이름이 '카톡 3줄 복사'이므로 실제 붙여넣는 줄 수를 3줄로 맞춘다) */
    var card = $(".result-card");
    var head = cardHeadline(card);
    var first = "[도토리랩 " + shareTitle() + "]";
    if (head) first += " " + head;
    var lines = [first];
    /* 결과가 아직 없을 때는 부제가 안내문이라 두 번째 줄을 만들지 않는다 */
    var detail = head ? cardDetail(card) : "";
    if (!detail) {
      var cond = inputSummary(2);
      if (cond) detail = "내 조건 " + cond;
    }
    if (detail) lines.push("• " + detail);
    var link = url === undefined ? shareUrl() : url;
    if (link) lines.push("👉 " + link);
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
    } else if (act === "summary" || act === "kakao") {
      copy(kakaoText(), "결과가 복사됐어요. 카톡에 붙여넣어 보세요.");
    } else if (act === "png") {
      downloadPng();
    } else if (act === "native") {
      nativeShare();
    }
  }

  function nativeShare() {
    var url = shareUrl();
    var title = (($("h1") || {}).textContent || doc.title).replace(/\s+/g, " ").trim();
    var text = kakaoText("").replace(/\n+$/, "");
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
    kakaoText: kakaoText,
    summaryText: kakaoText,
    restore: restore,
    downloadPng: downloadPng
  };

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(typeof window !== "undefined" ? window : this);
