/* 스드메 견적서 추가금 탐지기 — 화면 로직
 * 사진 OCR(Tesseract.js, 브라우저 내 실행) → 항목 탐지 → 예상 총액 계산
 */
(function () {
  "use strict";

  var DATA = window.SDM_DATA;
  var E = window.SDM_ENGINE;
  if (!DATA || !E) return;

  var ITEMS = DATA.items;
  var CORE = ITEMS.filter(function (it) { return it.core; });
  var LANGS = "kor";
  var LANG_PATH = "https://cdn.jsdelivr.net/npm/@tesseract.js-data/kor/4.0.0_best_int";
  var TESSERACT_SRC = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
  var MAX_FILES = 3;
  var MAX_BYTES = 12 * 1024 * 1024;

  var state = {
    mode: "photo",
    files: [],
    findings: null,
    source: "",
    overrides: {},
    base: null,
    baseByUser: false,
    rawText: "",
    analyzed: false,
    valid: true,
    verdict: null,
    baseOnly: false,
    thin: 0
  };
  var expanded = {};

  function $(id) { return document.getElementById(id); }
  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ------------------------------------------------------------------ *
   * 초기화
   * ------------------------------------------------------------------ */
  function init() {
    renderQuickList();
    renderGuide();
    setupBase();
    setupTabs();
    setupDrop();
    setupButtons();
    applyCTA();
    initEmbed();
    initGA();
  }

  function renderQuickList() {
    var box = $("quick-list");
    if (!box) return;
    CORE.forEach(function (it) {
      var li = document.createElement("li");
      li.appendChild(h("b", null, it.name));
      li.appendChild(h("span", null, E.manwonRange(it.min, it.max)));
      box.appendChild(li);
    });
  }

  function stdOf(it) {
    return it.std || "업체별";
  }

  function renderGuide() {
    var body = $("guide-body");
    if (!body) return;
    ITEMS.forEach(function (it) {
      var tr = document.createElement("tr");
      var th = document.createElement("th");
      th.scope = "row";
      th.textContent = it.name;
      tr.appendChild(th);
      function cell(cls, text, label) {
        var td = h("td", cls, text);
        td.setAttribute("data-label", label);
        return td;
      }
      tr.appendChild(cell("num", E.manwonRange(it.min, it.max), "예상 금액"));
      tr.appendChild(cell(null, stdOf(it), "표준계약서"));
      tr.appendChild(cell(null, it.ask, "계약 전 확인"));
      body.appendChild(tr);
    });
  }

  /* 기본 견적가 */
  function setupBase() {
    var input = $("base-input");
    if (!input) return;
    input.addEventListener("input", function () {
      var digits = input.value.replace(/[^0-9]/g, "");
      if (digits.length > 10) digits = digits.slice(0, 10);
      input.value = digits ? Number(digits).toLocaleString("ko-KR") : "";
      var won = digits ? Number(digits) : 0;
      state.base = won >= 10000 ? won / 10000 : null;
      state.baseByUser = !!state.base;
      if (state.analyzed) renderResult();
    });
    input.addEventListener("blur", function () {
      if (!input.value) { state.base = null; state.baseByUser = false; if (state.analyzed) renderResult(); }
    });
  }

  /* 탭 */
  function setupTabs() {
    var tabs = document.querySelectorAll(".tab");
    Array.prototype.forEach.call(tabs, function (tab) {
      tab.addEventListener("click", function () { setMode(tab.getAttribute("data-mode")); });
      tab.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        var list = Array.prototype.slice.call(tabs);
        var i = list.indexOf(tab);
        var next = list[(i + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length];
        next.focus();
        setMode(next.getAttribute("data-mode"));
      });
    });
  }

  function setMode(mode) {
    state.mode = mode;
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
      var on = t.getAttribute("data-mode") === mode;
      t.classList.toggle("is-on", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    ["photo", "quick", "text"].forEach(function (m) {
      var pane = $("pane-" + m);
      if (pane) pane.hidden = m !== mode;
    });
  }

  /* 사진 선택 */
  function setupDrop() {
    var drop = $("drop");
    var input = $("file-input");
    if (!drop || !input) return;

    drop.addEventListener("click", function () { input.click(); });
    drop.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); }
    });
    input.addEventListener("change", function () {
      addFiles(input.files);
      input.value = "";
    });
    ["dragenter", "dragover"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("is-over"); });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("is-over"); });
    });
    drop.addEventListener("drop", function (e) {
      if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
    });
    // 붙여넣기(Ctrl+V)로도 사진 추가
    document.addEventListener("paste", function (e) {
      if (state.mode !== "photo" || !e.clipboardData) return;
      var files = Array.prototype.slice.call(e.clipboardData.files || []);
      if (files.length) addFiles(files);
    });
  }

  function addFiles(fileList) {
    var incoming = Array.prototype.slice.call(fileList || []).filter(function (f) {
      return f.type && f.type.indexOf("image/") === 0;
    });
    if (!incoming.length) { flashNote("사진 파일(JPG·PNG)만 올릴 수 있어요."); return; }
    var room = MAX_FILES - state.files.length;
    if (room <= 0) { flashNote("사진은 최대 " + MAX_FILES + "장까지 올릴 수 있어요."); return; }
    incoming.slice(0, room).forEach(function (f) {
      if (f.size > MAX_BYTES) { flashNote("12MB가 넘는 사진은 올릴 수 없어요."); return; }
      state.files.push(f);
    });
    renderThumbs();
  }

  function renderThumbs() {
    var box = $("thumbs");
    box.innerHTML = "";
    state.files.forEach(function (f, i) {
      var li = h("li", "thumb");
      var img = document.createElement("img");
      img.alt = "견적서 사진 " + (i + 1);
      img.src = URL.createObjectURL(f);
      li.appendChild(img);
      var x = h("button", "thumb__x", "×");
      x.type = "button";
      x.setAttribute("aria-label", "사진 " + (i + 1) + " 삭제");
      x.addEventListener("click", function (e) {
        e.stopPropagation();
        state.files.splice(i, 1);
        renderThumbs();
      });
      li.appendChild(x);
      box.appendChild(li);
    });
    var btn = $("btn-ocr");
    btn.disabled = state.files.length === 0;
  }

  function flashNote(msg) {
    var note = document.querySelector("#pane-photo .note");
    if (!note) return;
    var original = note.getAttribute("data-original") || note.textContent;
    note.setAttribute("data-original", original);
    note.textContent = msg;
    note.style.color = "var(--red)";
    setTimeout(function () {
      note.textContent = original;
      note.style.color = "";
    }, 3200);
  }

  /* 버튼 */
  function setupButtons() {
    $("btn-ocr").addEventListener("click", runOCR);
    $("btn-quick").addEventListener("click", function () { analyzeWith("", "quick"); });
    $("btn-text").addEventListener("click", function () {
      var text = $("text-input").value.trim();
      if (!text) { $("text-input").focus(); return; }
      state.rawText = text;
      analyzeWith(text, "text");
    });
    function loadSample() {
      var box = $("text-input");
      box.value = SAMPLE;
      analyzeWith(SAMPLE, "text");
    }
    $("btn-sample").addEventListener("click", loadSample);
    var s2 = $("btn-sample2");
    if (s2) s2.addEventListener("click", function () { setMode("text"); loadSample(); });
    $("btn-reset").addEventListener("click", resetAll);
    $("btn-copy").addEventListener("click", copyResult);
    var pngBtn = $("btn-png");
    if (pngBtn) pngBtn.addEventListener("click", saveCard);
    var baseCalcBtn = $("basisonly-calc");
    if (baseCalcBtn) baseCalcBtn.addEventListener("click", function () {
      state.valid = true;
      state.baseOnly = true;
      state.findings = {};
      state.source = "baseonly";
      setResultVisibility(true);
      var card = $("basisonly-card");
      if (card) card.hidden = true;
      renderResult();
      $("result-section").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    var embCopy = $("btn-embed-copy");
    if (embCopy) embCopy.addEventListener("click", function () {
      copyToClipboard($("embed-code").value);
    });
    var embUrl = $("btn-embed-url");
    if (embUrl) embUrl.addEventListener("click", function () {
      copyToClipboard("https://vgpymw5zfv-star.github.io/sdm-check/?embed=1");
    });
    var baseQuickBtn = $("basisonly-quick");
    if (baseQuickBtn) baseQuickBtn.addEventListener("click", function () {
      var card = $("basisonly-card");
      if (card) card.hidden = true;
      setMode("quick");
      $("btn-quick").click();
    });
    $("btn-go-base").addEventListener("click", function () {
      $("base-input").scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(function () { $("base-input").focus(); }, 260);
    });
    $("btn-reanalyze").addEventListener("click", function () {
      var text = $("ocr-text").value;
      if (!text.trim()) return;
      state.rawText = text;
      analyzeWith(text, "ocr");
    });

    /* 견적서를 찾지 못했을 때 안내 카드의 이동 버튼 */
    var nqPhoto = $("noquote-photo");
    if (nqPhoto) nqPhoto.addEventListener("click", function () {
      state.files = [];
      renderThumbs();
      setMode("photo");
      $("input-section").scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(function () { $("drop").focus(); }, 260);
    });
    var nqQuick = $("noquote-quick");
    if (nqQuick) nqQuick.addEventListener("click", function () {
      setMode("quick");
      $("btn-quick").click();
    });
    var nqText = $("noquote-text");
    if (nqText) nqText.addEventListener("click", function () {
      setMode("text");
      $("input-section").scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(function () { $("text-input").focus(); }, 260);
    });
  }

  /* 리틀리 CTA — sdm-data.js 의 SDM_DATA.cta.url 만 바꾸면 열립니다 */
  function applyCTA() {
    var cta = DATA.cta || {};
    var link = $("cta-link");
    if (!link) return;
    if (cta.url) {
      link.href = cta.url;
      link.textContent = cta.label || "시트 보러 가기";
      link.classList.remove("is-off");
      link.removeAttribute("aria-disabled");
      link.target = "_blank";
      link.rel = "noopener sponsored";
      var kicker = document.querySelector(".cta__kicker");
      if (kicker) kicker.textContent = "올인원 시트";
      link.addEventListener("click", function () {
        track("sdm_cta_click", {});
      });
    }
  }

  /* ------------------------------------------------------------------ *
   * OCR
   * ------------------------------------------------------------------ */
  function ensureTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = TESSERACT_SRC;
      s.async = true;
      s.onload = function () { window.Tesseract ? resolve(window.Tesseract) : reject(new Error("load")); };
      s.onerror = function () { reject(new Error("network")); };
      document.head.appendChild(s);
    });
  }

  function setProgress(label, pct, note) {
    $("progress-label").textContent = label;
    $("progress-bar").style.width = Math.max(0, Math.min(100, pct)) + "%";
    $("progress-pct").textContent = Math.round(pct) + "%";
    if (note) $("progress-note").textContent = note;
  }

  var STEPS = {
    "loading tesseract core": "인식 엔진을 준비하고 있어요",
    "initializing tesseract": "인식 엔진을 준비하고 있어요",
    "loading language traineddata": "한국어 인식 데이터를 내려받고 있어요",
    "initializing api": "인식할 준비를 하고 있어요",
    "recognizing text": "견적서 글자를 읽고 있어요"
  };

  function runOCR() {
    if (!state.files.length) return;
    var section = $("progress-section");
    section.hidden = false;
    section.scrollIntoView({ behavior: "smooth", block: "center" });
    setProgress("인식 엔진을 불러오는 중이에요", 2, "처음 한 번만 내려받습니다(약 5MB). 사진은 이 브라우저 안에서만 읽습니다.");

    ensureTesseract()
      .then(function (T) {
        var workerPromise = T.createWorker(LANGS, 1, {
          langPath: LANG_PATH,
          logger: function (m) {
            if (!m || !m.status) return;
            var label = STEPS[m.status] || "견적서를 읽고 있어요";
            var pct = (m.progress || 0) * 100;
            if (m.status === "recognizing text") pct = 45 + pct * 0.55;
            else pct = Math.min(44, pct * 0.44);
            setProgress(label, pct);
          },
          errorHandler: function (e) {
            if (window.console) console.warn("[sdm-check] OCR", e);
          }
        });
        return workerPromise.then(function (worker) {
          var chain = Promise.resolve();
          var text = "";
          state.files.forEach(function (f, i) {
            chain = chain.then(function () {
              setProgress("사진 " + (i + 1) + "/" + state.files.length + " 읽는 중이에요", 45 + (i / state.files.length) * 10);
              return prepareImage(f).then(function (blob) {
                return worker.recognize(blob);
              }).then(function (res) {
                text += "\n" + (res.data && res.data.text ? res.data.text : "");
              });
            });
          });
          return chain.then(function () {
            return worker.terminate().catch(function () {});
          }).then(function () { return text; });
        });
      })
      .then(function (text) {
        var clean = text.replace(/\n{3,}/g, "\n\n").trim();
        setProgress("거의 다 됐어요", 100);
        if (!clean || clean.replace(/[^가-힣a-zA-Z0-9]/g, "").length < 10) {
          throw new Error("empty");
        }
        $("progress-section").hidden = true;
        state.rawText = clean;
        analyzeWith(clean, "ocr");
      })
      .catch(function (err) {
        $("progress-section").hidden = true;
        if (err && err.message === "empty") { handleUnreadablePhoto(); return; }
        showError(err);
      });
  }

  /* 사진에서 글자를 거의 읽지 못했을 때 — 금액을 계산하지 않고 안내 카드로 보낸다 */
  function handleUnreadablePhoto() {
    state.findings = {};
    state.source = "ocr";
    state.analyzed = true;
    state.valid = false;
    state.verdict = E.validate("", ITEMS);
    $("ocr-text-box").hidden = true;
    renderNoQuote("사진에서 글자를 거의 읽지 못했습니다. 견적서가 아닌 사진이거나 흐리거나 기울어진 사진일 수 있어요.");
    setResultVisibility(false);
    track("sdm_analyze", { mode: "ocr", found: 0, valid: 0 });
    $("result-section").hidden = false;
    $("result-section").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* 사진 전처리 — 너무 크면 줄이고, 흐린 사진은 대비를 올린다 */
  function prepareImage(file) {
    return loadImage(file).then(function (src) {
      var w = src.width || src.naturalWidth;
      var hgt = src.height || src.naturalHeight;
      if (!w || !hgt) throw new Error("image");
      var maxSide = 2000;
      var minSide = 1000;
      var scale = Math.min(1, maxSide / Math.max(w, hgt));
      if (Math.max(w, hgt) * scale < minSide) scale = Math.min(2, minSide / Math.max(w, hgt));
      var cw = Math.max(1, Math.round(w * scale));
      var ch = Math.max(1, Math.round(hgt * scale));

      var canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      var ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(src, 0, 0, cw, ch);

      try {
        var imgData = ctx.getImageData(0, 0, cw, ch);
        var d = imgData.data;
        var contrast = 1.28;
        for (var i = 0; i < d.length; i += 4) {
          var g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          g = (g - 128) * contrast + 128;
          g = g < 0 ? 0 : g > 255 ? 255 : g;
          d[i] = d[i + 1] = d[i + 2] = g;
        }
        ctx.putImageData(imgData, 0, 0);
      } catch (e) { /* 캔버스 읽기 제한 시 원본 사용 */ }

      return new Promise(function (resolve) {
        if (canvas.toBlob) canvas.toBlob(function (b) { resolve(b || canvas); }, "image/jpeg", 0.92);
        else resolve(canvas);
      });
    });
  }

  function loadImage(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file).catch(function () { return loadViaTag(file); });
    }
    return loadViaTag(file);
  }

  function loadViaTag(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("image")); };
      img.src = url;
    });
  }

  function showError(err) {
    var msg = "사진을 읽지 못했어요.";
    if (err && err.message === "network") msg = "인식 엔진을 내려받지 못했어요. 인터넷 연결을 확인해 주세요.";
    var box = document.createElement("div");
    box.className = "card tips";
    box.setAttribute("role", "alert");
    box.appendChild(h("h2", null, msg));
    box.appendChild(h("p", null, "아래 방법 중 하나로 바로 점검할 수 있어요."));
    var wrapBtns = h("div", null, "");
    wrapBtns.style.display = "flex";
    wrapBtns.style.gap = "8px";
    wrapBtns.style.marginTop = "12px";
    var b1 = h("button", "btn btn--ghost btn--sm", "빠른 체크로 하기");
    b1.type = "button";
    b1.onclick = function () { box.remove(); setMode("quick"); $("btn-quick").click(); };
    var b2 = h("button", "btn btn--ghost btn--sm", "텍스트로 붙여넣기");
    b2.type = "button";
    b2.onclick = function () { box.remove(); setMode("text"); $("text-input").focus(); };
    wrapBtns.appendChild(b1);
    wrapBtns.appendChild(b2);
    box.appendChild(wrapBtns);
    var sec = $("input-section");
    sec.appendChild(box);
    box.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /* ------------------------------------------------------------------ *
   * 분석 · 결과
   * ------------------------------------------------------------------ */
  function analyzeWith(text, source) {
    var result = E.analyze(text || "", ITEMS);
    state.findings = result.findings;
    state.source = source;
    state.overrides = {};
    state.analyzed = true;
    state.rawText = text || "";

    /* 스드메 견적서가 아닌 글자(무관한 사진·영수증 등)에는 금액을 계산하지 않는다 */
    state.verdict = E.validate ? E.validate(text || "", ITEMS) : null;
    state.valid = source === "quick" || !state.verdict || state.verdict.ok;
    state.baseOnly = false;

    if (!state.valid) {
      /* 스드메 견적서지만 항목 없이 총액만 적힌 경우 — 기본가만으로 계산하는 길을 보여 준다 */
      if (state.verdict && state.verdict.baseOnly && source !== "quick") {
        state.base = state.verdict.baseAmount;
        state.baseByUser = false;
        var bInput = $("base-input");
        if (bInput) bInput.value = Math.round(state.verdict.baseAmount * 10000).toLocaleString("ko-KR");
        renderBaseOnlyCard(state.verdict.baseAmount);
        var ocrBoxBase = $("ocr-text-box");
        if (source === "ocr") {
          ocrBoxBase.hidden = false;
          $("ocr-text").value = text || "";
        } else {
          ocrBoxBase.hidden = true;
        }
        setResultVisibility(false);
        track("sdm_analyze", { mode: source, found: 0, baseonly: 1 });
        $("result-section").hidden = false;
        $("result-section").scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      renderNoQuote();
      var ocrBoxInvalid = $("ocr-text-box");
      if (source === "ocr") {
        ocrBoxInvalid.hidden = false;
        $("ocr-text").value = text || "";
      } else {
        ocrBoxInvalid.hidden = true;
      }
      setResultVisibility(false);
      track("sdm_analyze", { mode: source, found: Object.keys(result.findings).length, valid: 0 });
      $("result-section").hidden = false;
      $("result-section").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    var noQuote = $("noquote-card");
    if (noQuote) noQuote.hidden = true;
    var baseCard = $("basisonly-card");
    if (baseCard) baseCard.hidden = true;

    /* 항목을 거의 못 찾았고 총액만 있으면, 추가금을 지어내지 않고 기본가만 보여 준다 */
    state.thin = Object.keys(result.findings || {}).length;
    if (source !== "quick" && state.thin <= 1 && result.base && !state.baseByUser) {
      state.baseOnly = true;
    }

    setResultVisibility(true);

    if (result.base && !state.baseByUser) {
      state.base = result.base;
      var input = $("base-input");
      input.value = Math.round(result.base * 10000).toLocaleString("ko-KR");
    }
    if (source === "quick") {
      state.base = state.baseByUser ? state.base : null;
    }

    var ocrBox = $("ocr-text-box");
    if (source === "ocr") {
      ocrBox.hidden = false;
      $("ocr-text").value = text;
    } else {
      ocrBox.hidden = true;
    }

    renderResult();
    track("sdm_analyze", { mode: source, found: Object.keys(result.findings).length });
    $("result-section").hidden = false;
    $("result-section").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* 결과 영역 전환 — 견적서로 확인되면 숫자 카드, 아니면 안내 카드만 */
  function setResultVisibility(numeric) {
    var summary = document.querySelector("#result-section .summary");
    if (summary) summary.hidden = !numeric;
    var head = document.querySelector("#result-section .result-head");
    if (head) head.hidden = !numeric;
    var groups = $("groups");
    if (groups) groups.hidden = !numeric;
    var copyBtn = $("btn-copy");
    if (copyBtn && copyBtn.parentNode) copyBtn.parentNode.hidden = !numeric;
  }

  /* 총액만 있는 견적서 — 기본가만으로 계산하는 카드 */
  function renderBaseOnlyCard(baseMan) {
    var card = $("basisonly-card");
    if (!card) return;
    card.hidden = false;
    var amt = $("basisonly-amount");
    if (amt) amt.textContent = E.manwon(baseMan);
    ["noquote-card"].forEach(function (id) {
      var n = $(id);
      if (n) n.hidden = true;
    });
  }

  /* 견적서로 볼 수 없을 때 보여 주는 안내 카드 */
  function renderNoQuote(msg) {
    var card = $("noquote-card");
    if (!card) return;
    card.hidden = false;
    var detail = $("noquote-detail");
    if (!detail) return;
    if (msg) {
      detail.hidden = false;
      detail.textContent = msg;
      return;
    }
    var v = state.verdict || {};
    if (state.source === "text") {
      detail.hidden = true;
      detail.textContent = "";
      return;
    }
    detail.hidden = false;
    detail.textContent = "인식된 글자 " + (v.chars || 0) + "자에서 스드메 항목 " + (v.itemHits || 0) +
      "개, 금액 " + (v.amounts || 0) + "건만 확인되었습니다. 사진이 흐리거나 기울었으면 다시 찍어 주세요.";
  }

  function renderResult() {
    if (!state.valid) return;
    if (!state.findings && state.source !== "quick") return;
    if (state.baseOnly) { renderBaseOnlyResult(); return; }
    var rows = E.rows(ITEMS, state.findings || {}, state.overrides);
    var t = E.totals(rows);

    var counted = rows.filter(function (r) { return r.counted; }).sort(function (a, b) { return b.min - a.min; });
    var notCounted = rows.filter(function (r) { return !r.counted; });

    /* 요약 */
    var label = $("summary-label"), value = $("summary-value"), sub = $("summary-sub"), hint = $("summary-hint");
    var addText = E.manwonRange(t.min, t.max);
    if (state.base) {
      label.textContent = "예상 총액";
      value.textContent = E.manwonRangeShort(state.base + t.min, state.base + t.max);
      var pctMin = state.base > 0 ? Math.round((t.min / state.base) * 100) : 0;
      var pctMax = state.base > 0 ? Math.round((t.max / state.base) * 100) : 0;
      sub.textContent = "기본 " + E.manwon(state.base) + " + 예상 추가금 " + addText + " (기본가의 +" + pctMin + "~" + pctMax + "%)";
      hint.hidden = true;
    } else {
      label.textContent = "예상 추가금";
      value.textContent = E.manwonRangeShort(t.min, t.max);
      sub.textContent = "예상 추가금 합계입니다.";
      hint.hidden = false;
    }

    /* 요약 칩 — 계산에 넣은 항목 기준 */
    var chips = $("summary-chips");
    chips.innerHTML = "";
    var stat = { missing: 0, separate: 0, amount: 0 };
    counted.forEach(function (r) { if (stat[r.status] != null) stat[r.status] += 1; });
    if (stat.missing > 0) chips.appendChild(h("li", "pill pill--warn", "누락 의심 " + stat.missing + "건"));
    if (stat.separate > 0) chips.appendChild(h("li", "pill pill--red", "별도 " + stat.separate + "건"));
    if (stat.amount > 0) chips.appendChild(h("li", "pill pill--blue", "금액 기재 " + stat.amount + "건"));
    if (notCounted.length > 0) chips.appendChild(h("li", "pill pill--green", "포함·제외 " + notCounted.length + "건"));

    /* 읽어낸 항목 수 안내 */
    var foundEl = $("summary-found");
    if (foundEl) {
      if (state.source === "ocr" || state.source === "text") {
        var foundN = Object.keys(state.findings || {}).length;
        var amounts = state.verdict ? state.verdict.amounts : 0;
        var conf = foundN >= 5 && amounts >= 3 ? "높음" : foundN >= 3 && amounts >= 2 ? "보통" : "낮음";
        foundEl.hidden = false;
        foundEl.textContent = foundN > 0
          ? "견적서에서 항목 " + foundN + "개·금액 " + amounts + "건을 찾았습니다 · 인식 신뢰도 " + conf +
            (foundN <= 1 ? " · 항목이 1개 이하라 참고용입니다." : " · 찾지 못한 항목은 시세로 계산했습니다.")
          : "견적서에서 항목 이름을 찾지 못했어요. 빠른 체크나 텍스트 붙여넣기로 점검해 보세요.";
      } else {
        foundEl.hidden = true;
      }
    }

    /* 그룹 */
    var groups = $("groups");
    groups.innerHTML = "";
    groups.appendChild(buildGroup(
      "계약 전에 확인할 항목",
      counted.length,
      "견적서에 없거나 별도로 적힌 항목입니다. 이미 포함된 항목은 오른쪽 스위치를 꺼 주세요.",
      counted,
      false
    ));
    if (notCounted.length) {
      groups.appendChild(buildGroup(
        "포함으로 확인된 항목",
        notCounted.length,
        "계산에서 뺐습니다. 실제로는 별도라면 스위치를 켜 주세요.",
        notCounted,
        true
      ));
    }
  }

  /* 총액만 확인된 견적서 — 기본가만 표시하고 추가금은 지어내지 않는다 */
  function renderBaseOnlyResult() {
    var label = $("summary-label"), value = $("summary-value"), sub = $("summary-sub"), hint = $("summary-hint");
    label.textContent = "기본 견적가";
    value.textContent = E.manwon(state.base);
    sub.textContent = "총액만 확인된 견적서입니다. 항목별 추가금은 더하지 않았습니다.";
    if (hint) hint.hidden = true;

    var chips = $("summary-chips");
    chips.innerHTML = "";
    chips.appendChild(h("li", "pill pill--blue", "기본가만 반영"));
    chips.appendChild(h("li", "pill pill--warn", "항목 미확인"));

    var foundEl = $("summary-found");
    if (foundEl) {
      foundEl.hidden = false;
      foundEl.textContent = "견적서에서 총액 1건만 확인했습니다. 항목 이름이 없어 2026년 시세로 더하지 않았습니다.";
    }

    var groups = $("groups");
    groups.innerHTML = "";
    var sec = h("div", "group");
    var head = h("div", "group__head");
    head.appendChild(h("h3", "group__title", "왜 추가금을 더하지 않았나"));
    sec.appendChild(head);
    sec.appendChild(h("p", "group__desc",
      "총액만 있는 견적서에 시세를 더하면 실제와 다른 금액이 됩니다. 이 화면은 계약서에 적힌 기본가만 보여 줍니다."));
    var btn = h("button", "btn btn--ghost btn--block", "항목별로 계산해 보기 (참고용)");
    btn.type = "button";
    btn.style.marginTop = "12px";
    btn.addEventListener("click", function () {
      state.baseOnly = false;
      renderResult();
    });
    sec.appendChild(btn);
    groups.appendChild(sec);
    if (window.DotoriNotifyResize) window.DotoriNotifyResize();
  }

  var STATUS = {
    missing: { text: "견적서에 없음", cls: "pill--warn" },
    separate: { text: "별도", cls: "pill--red" },
    amount: { text: "금액 기재", cls: "pill--blue" },
    mentioned: { text: "이름만 언급", cls: "" },
    included: { text: "포함", cls: "pill--green" }
  };

  function buildGroup(title, count, desc, rows, fold) {
    var ul = h("ul", "items");
    rows.forEach(function (row) { ul.appendChild(buildItem(row)); });

    if (fold) {
      var det = document.createElement("details");
      det.className = "group group--fold";
      var sum = document.createElement("summary");
      sum.className = "group__summary";
      sum.appendChild(h("span", "group__title", title));
      sum.appendChild(h("span", "group__count", count + "개"));
      det.appendChild(sum);
      det.appendChild(h("p", "group__desc", desc));
      det.appendChild(ul);
      return det;
    }

    var sec = h("div", "group");
    var head = h("div", "group__head");
    head.appendChild(h("h3", "group__title", title));
    head.appendChild(h("span", "group__count", count + "개"));
    sec.appendChild(head);
    sec.appendChild(h("p", "group__desc", desc));
    sec.appendChild(ul);
    return sec;
  }

  function buildItem(row) {
    var it = ITEMS.filter(function (x) { return x.id === row.id; })[0];
    var li = h("li", "item");
    li.setAttribute("data-id", row.id);

    var rowBox = h("div", "item__row");
    var body = h("button", "item__body");
    body.type = "button";
    body.setAttribute("aria-expanded", expanded[row.id] ? "true" : "false");
    body.setAttribute("aria-controls", "detail-" + row.id);

    var top = h("span", "item__top");
    top.appendChild(h("span", "item__name", it.name));
    var st = STATUS[row.status] || STATUS.missing;
    top.appendChild(h("span", "pill " + st.cls, st.text));
    body.appendChild(top);

    var meta = h("span", "item__meta");
    var amount = h("b", "item__amount" + (row.counted ? "" : " is-off"),
      row.amount != null ? E.manwon(row.amount) : E.manwonRange(row.min, row.max));
    meta.appendChild(amount);
    var tail = row.amount != null ? " · 견적서 금액" : " · 예상 시세";
    if (it.unit) tail += " · " + it.unit;
    meta.appendChild(document.createTextNode(tail));
    body.appendChild(meta);
    rowBox.appendChild(body);

    var sw = h("label", "switch");
    var cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!row.counted;
    cb.setAttribute("aria-label", it.name + " 계산에 포함");
    cb.addEventListener("change", function () {
      state.overrides[row.id] = cb.checked;
      renderResult();
    });
    sw.appendChild(cb);
    sw.appendChild(h("span", "switch__track"));
    rowBox.appendChild(sw);

    li.appendChild(rowBox);

    var detail = h("div", "item__detail");
    detail.id = "detail-" + row.id;
    detail.hidden = !expanded[row.id];
    detail.appendChild(h("p", "item__why", it.why));
    var ask = h("p", "item__ask");
    ask.appendChild(h("b", null, "물어볼 것 "));
    ask.appendChild(document.createTextNode(it.ask));
    detail.appendChild(ask);
    if (row.snippet) detail.appendChild(h("p", "item__snippet", "견적서에서: “" + row.snippet + "”"));
    li.appendChild(detail);

    body.addEventListener("click", function () {
      expanded[row.id] = !expanded[row.id];
      detail.hidden = !expanded[row.id];
      body.setAttribute("aria-expanded", expanded[row.id] ? "true" : "false");
    });

    return li;
  }

  /* 결과 복사 */
  function copyResult() {
    if (state.baseOnly) {
      var txt = "[스드메 견적서 점검]\n기본 견적가 " + E.won(state.base) +
        "\n항목별 추가금은 견적서에 없어 계산하지 않았습니다.\n계약 전에 헬퍼비·피팅비·원본 구매비가 포함인지 숫자로 확인하세요.\n출처: 도토리랩 sdm-check";
      copyToClipboard(txt);
      return;
    }
    var rows = E.rows(ITEMS, state.findings || {}, state.overrides);
    var t = E.totals(rows);
    var lines = ["[스드메 추가금 점검]"];
    if (state.base) {
      lines.push("기본 견적가 " + E.won(state.base));
      lines.push("예상 추가금 " + E.won(t.min) + " ~ " + E.won(t.max));
      lines.push("예상 총액 " + E.won(state.base + t.min) + " ~ " + E.won(state.base + t.max));
    } else {
      lines.push("예상 추가금 " + E.won(t.min) + " ~ " + E.won(t.max));
    }
    lines.push("");
    rows.filter(function (r) { return r.counted; })
      .sort(function (a, b) { return b.min - a.min; })
      .forEach(function (r) {
        var it = ITEMS.filter(function (x) { return x.id === r.id; })[0];
        var amt = r.amount != null ? E.manwon(r.amount) : E.manwonRange(r.min, r.max);
        var tag = r.status === "missing" ? "견적서에 없음" : r.status === "separate" ? "별도" : "확인";
        lines.push("· " + it.name + " " + amt + " (" + tag + ")");
      });
    lines.push("");
    lines.push("출처: 한국소비자원 참가격 2026년 9월 시세 기준 예상치 · 도토리랩 sdm-check");
    var text = lines.join("\n");
    copyToClipboard(text);
  }

  /* 클립보드 복사 — 실패하면 직접 선택할 수 있게 안내 */
  function copyToClipboard(text) {
    function done() {
      var note = $("copy-note");
      if (!note) return;
      note.hidden = false;
      setTimeout(function () { note.hidden = true; }, 2600);
    }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { window.prompt("아래 내용을 복사하세요", text); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  /* ------------------------------------------------------------------ *
   * 결과 PNG 카드
   * ------------------------------------------------------------------ */
  function saveCard() {
    if (!state.analyzed || !state.valid) return;
    var W = 800, H = 1000;
    var c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    var g = c.getContext("2d");
    var FONT = "Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";

    function text(str, x, y, size, color, weight) {
      g.fillStyle = color || "#191F28";
      g.font = (weight || "400") + " " + size + "px " + FONT;
      g.fillText(str, x, y);
    }

    g.fillStyle = "#F9FAFB";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#ffffff";
    g.fillRect(40, 40, W - 80, H - 160);
    g.strokeStyle = "#E5E8EB";
    g.lineWidth = 1;
    g.strokeRect(40, 40, W - 80, H - 160);

    text("스드메 견적서 추가금 점검", 72, 120, 36, "#191F28", "800");
    text(new Date().toLocaleDateString("ko-KR") + " 기준 · 2026년 시세", 72, 156, 20, "#8B95A1");

    var y = 230;
    if (state.baseOnly) {
      text("기본 견적가", 72, y, 22, "#4E5968", "600");
      text(E.manwon(state.base), 72, y + 52, 44, "#3182F6", "800");
      text("총액만 확인된 견적서로, 항목별 추가금은 계산하지 않았습니다.", 72, y + 92, 20, "#4E5968");
    } else {
      var rows = E.rows(ITEMS, state.findings || {}, state.overrides);
      var t = E.totals(rows);
      if (state.base) {
        text("기본 견적가", 72, y, 22, "#4E5968", "600");
        text(E.manwon(state.base), 72, y + 46, 38, "#191F28", "800");
        text("예상 추가금", 72, y + 96, 22, "#4E5968", "600");
        text(E.manwonRange(t.min, t.max), 72, y + 138, 38, "#F59F00", "800");
        text("예상 총액", 72, y + 190, 22, "#4E5968", "600");
        text(E.manwonRangeShort(state.base + t.min, state.base + t.max), 72, y + 234, 46, "#3182F6", "800");
        y += 286;
      } else {
        text("예상 추가금", 72, y, 22, "#4E5968", "600");
        text(E.manwonRangeShort(t.min, t.max), 72, y + 52, 46, "#3182F6", "800");
        y += 110;
      }
      text("금액이 큰 항목", 72, y, 22, "#191C28", "700");
      y += 38;
      rows.filter(function (r) { return r.counted; })
        .sort(function (a, b) { return (b.amount != null ? b.amount : b.min) - (a.amount != null ? a.amount : a.min); })
        .slice(0, 6)
        .forEach(function (r) {
          var it = ITEMS.filter(function (x) { return x.id === r.id; })[0];
          var amt = r.amount != null ? E.manwon(r.amount) : E.manwonRange(r.min, r.max);
          var tag = r.status === "missing" ? "견적서에 없음" : r.status === "separate" ? "별도" : "금액 기재";
          text(it.name, 72, y, 21, "#191F28", "600");
          text(amt + " · " + tag, 470, y, 21, "#4E5968");
          y += 38;
        });
    }

    text("출처: 한국소비자원 참가격 2026년 9월 시세 · 도토리랩", 72, H - 96, 18, "#8B95A1");
    text("vgpymw5zfv-star.github.io/sdm-check/", 72, H - 66, 18, "#3182F6", "600");

    var name = "dotori-sdm-check-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + ".png";
    function download(blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
      track("sdm_png", { baseonly: state.baseOnly ? 1 : 0 });
    }
    if (c.toBlob) c.toBlob(function (b) { if (b) download(b); }, "image/png");
    else {
      var d = document.createElement("a");
      d.href = c.toDataURL("image/png");
      d.download = name;
      d.click();
    }
  }

  /* ------------------------------------------------------------------ *
   * 퍼가기 (?embed=1) — 헤더·안내 문단을 숨기고 부모에 높이를 알린다
   * ------------------------------------------------------------------ */
  function initEmbed() {
    var on = /(\?|&)embed=1(&|$)/.test(window.location.search);
    if (!on) return;
    document.documentElement.classList.add("embed-mode");
    if (document.body) document.body.classList.add("embed-mode");

    var last = 0;
    function post(force) {
      var h = Math.ceil(Math.max(
        document.documentElement.scrollHeight,
        document.body ? document.body.scrollHeight : 0
      ));
      if (!force && Math.abs(h - last) < 1) return;
      last = h;
      try {
        window.parent.postMessage({ type: "dotori-calc-height", height: h }, "*");
      } catch (e) { /* 부모 없음 */ }
    }
    if (typeof ResizeObserver === "function" && document.body) {
      new ResizeObserver(function () { post(); }).observe(document.body);
    }
    window.addEventListener("resize", function () { post(true); });
    window.addEventListener("load", function () { post(true); });
    [80, 400, 1200].forEach(function (ms) { setTimeout(function () { post(true); }, ms); });
    document.addEventListener("click", function () { setTimeout(function () { post(true); }, 120); });
  }

  function resetAll() {
    state.findings = null;
    state.source = "";
    state.overrides = {};
    state.analyzed = false;
    state.base = null;
    state.baseByUser = false;
    state.rawText = "";
    state.valid = true;
    state.verdict = null;
    state.baseOnly = false;
    state.thin = 0;
    var bc = $("basisonly-card");
    if (bc) bc.hidden = true;
    expanded = {};
    state.files = [];
    var noQuote = $("noquote-card");
    if (noQuote) noQuote.hidden = true;
    setResultVisibility(true);
    $("base-input").value = "";
    $("text-input").value = "";
    $("result-section").hidden = true;
    $("progress-section").hidden = true;
    renderThumbs();
    $("input-section").scrollIntoView({ behavior: "smooth", block: "start" });
    $("base-input").focus();
  }

  /* ------------------------------------------------------------------ *
   * 통계 (페이지 방문·사용 횟수만, 견적서 내용은 보내지 않음)
   * ------------------------------------------------------------------ */
  function initGA() {
    var id = "G-LH62DKFTZ5";
    if (window.location.protocol === "file:") return;
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", id, { anonymize_ip: true });
  }

  function track(name, params) {
    try {
      if (typeof window.gtag === "function") window.gtag("event", name, params || {});
    } catch (e) { /* 무시 */ }
  }

  /* 예시 견적서 */
  var SAMPLE = [
    "2026 스드메 패키지 견적서",
    "총 금액 3,200,000원 (부가세 포함)",
    "스튜디오 20p 앨범 + 20R 액자, 촬영 4시간",
    "드레스 본식 1벌 / 촬영 3벌",
    "메이크업 본식 + 촬영 (실장)",
    "원본 파일 구매 300,000원 별도",
    "수정본 20컷 포함",
    "본식 헬퍼비 별도 250,000원",
    "드레스 피팅비 55,000원",
    "스튜디오 작가 지정 200,000원",
    "부케·부토니에 미포함",
    "얼리 스타트 135,000원"
  ].join("\n");

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
