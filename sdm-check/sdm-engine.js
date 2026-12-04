/* 스드메 추가금 탐지 — 분석 엔진 (UI와 분리, node에서도 실행 가능)
 * 견적서 텍스트에서 항목·금액·포함 여부를 찾아내고, 예상 추가금을 계산합니다.
 */
(function (root) {
  "use strict";

  var INCLUDE_WORDS = ["포함", "무료", "서비스", "증정", "기본제공", "기본 제공"];
  var EXCLUDE_WORDS = ["미포함", "불포함", "별도", "추가금", "유료", "따로", "별도금액"];
  var BASE_WORDS = ["총금액", "총액", "합계", "총견적", "견적가", "패키지금액", "결제금액", "총비용", "계약금액", "총 견적", "총가격"];
  var NOT_BASE_WORDS = ["계약금", "중도금", "잔금", "예약금", "할인", "공제"];

  var RANK = { included: 3, separate: 3, amount: 2, mentioned: 1 };

  function compact(s) {
    return String(s || "").replace(/\s+/g, "").toLowerCase();
  }

  function hasAny(compactLine, words) {
    for (var i = 0; i < words.length; i++) {
      if (compactLine.indexOf(compact(words[i])) !== -1) return true;
    }
    return false;
  }

  /* '부가세 포함/별도'는 항목의 포함 여부와 무관하므로 지운다 */
  function stripTax(compactLine) {
    return compactLine.replace(/부가세|vat|세금|면세/g, "");
  }

  /* '미포함·불포함'은 '포함'을 품고 있으므로 포함 판정 전에 지운다 */
  function stripExclude(compactLine) {
    var s = compactLine;
    EXCLUDE_WORDS.forEach(function (w) { s = s.split(compact(w)).join(""); });
    return s;
  }

  /* 한 줄에서 금액(만원 단위)을 모두 뽑는다. 3,200,000원 / 25만원 / 5만5천 / 55000 */
  function parseAmounts(line) {
    var out = [];
    var text = String(line || "");
    var m;

    // 1) "5만 5천" 형태
    var re1 = /([0-9]{1,3}(?:,[0-9]{3})*|[0-9]+)\s*만\s*([0-9])\s*천/g;
    while ((m = re1.exec(text)) !== null) {
      var man = Number(m[1].replace(/,/g, ""));
      out.push({ value: man + Number(m[2]) * 0.1, index: m.index });
    }
    text = text.replace(re1, "\u0000");

    // 2) 만원 / 만
    var re2 = /([0-9]{1,3}(?:,[0-9]{3})*|[0-9]+)\s*(?:만\s*원|만원|만)/g;
    while ((m = re2.exec(text)) !== null) {
      var v = Number(m[1].replace(/,/g, ""));
      if (isFinite(v)) out.push({ value: v, index: m.index });
    }
    text = text.replace(re2, "\u0000");

    // 3) 원 단위 (1만원 이상만 — 연도·시간·전화번호를 금액으로 오인하지 않도록)
    var re3 = /([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{4,9})\s*원/g;
    while ((m = re3.exec(text)) !== null) {
      var w = Number(m[1].replace(/,/g, ""));
      if (isFinite(w) && w >= 10000) out.push({ value: w / 10000, index: m.index });
    }
    text = text.replace(re3, "\u0000");

    // 4) 단위 없이 적힌 금액 (OCR이 '원'을 놓친 경우). 1만원 이상만.
    var re4 = /(^|[^0-9,.])([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{5,7})(?![0-9,.])/g;
    while ((m = re4.exec(text)) !== null) {
      var n = Number(m[2].replace(/,/g, ""));
      if (isFinite(n) && n >= 10000) out.push({ value: n / 10000, index: m.index });
    }

    return out.sort(function (a, b) { return a.index - b.index; });
  }

  /* 한 줄에서 가장 잘 맞는 항목 하나를 고른다 (키가 긴 항목이 더 구체적) */
  function bestMatch(segment, items, used) {
    var c = compact(segment);
    var best = null;
    var bestLen = 0;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (used[it.id]) continue;
      for (var k = 0; k < it.keys.length; k++) {
        var key = compact(it.keys[k]);
        if (key && c.indexOf(key) !== -1 && key.length > bestLen) {
          best = it;
          bestLen = key.length;
        }
      }
    }
    return best;
  }

  function splitSegments(line) {
    return String(line)
      .split(/[·∙|｜]|\s\/\s|\t+|\s{3,}/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 0; });
  }

  function isBaseLine(cLine) {
    return hasAny(cLine, BASE_WORDS) && !hasAny(cLine, NOT_BASE_WORDS);
  }

  /**
   * analyze(text, items)
   * → { base: 만원|null, findings: {id: {status, amount, snippet}}, lines }
   * status: "included" | "separate" | "amount" | "mentioned"
   */
  function analyze(text, items) {
    var findings = {};
    var amountsById = {};
    var lines = String(text || "")
      .split(/\r?\n/)
      .map(function (l) { return l.replace(/\s+/g, " ").trim(); })
      .filter(function (l) { return l.length > 0; });

    var base = null;

    function addAmount(id, value) {
      if (!amountsById[id]) amountsById[id] = [];
      if (amountsById[id].indexOf(value) === -1) amountsById[id].push(value);
    }

    function put(id, status, amount, snippet, opt) {
      var weak = !!(opt && opt.weak);
      var prev = findings[id];
      if (prev && prev.weak && !weak) {
        findings[id] = { status: status, amount: null, snippet: snippet, weak: false };
        amountsById[id] = [];
        if (amount !== null) addAmount(id, amount);
        return;
      }
      if (prev && weak) return;
      if (!prev || RANK[status] > RANK[prev.status]) {
        findings[id] = { status: status, amount: null, snippet: snippet, weak: weak };
        amountsById[id] = [];
        if (amount !== null) addAmount(id, amount);
      } else if (prev && RANK[status] === RANK[prev.status] && prev.snippet !== snippet) {
        if (amount !== null) addAmount(id, amount);
        // 같은 항목이 여러 줄에 나뉘어 적힌 경우(원본+수정본) → 합산
        if (findings[id].amount !== null || amount !== null) {
          findings[id].amount = null;
        }
      } else if (amount !== null) {
        addAmount(id, amount);
      }
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var cLine = stripTax(compact(line));

      if (isBaseLine(cLine)) {
        var baseAmounts = parseAmounts(line);
        for (var a = 0; a < baseAmounts.length; a++) {
          if (base === null || baseAmounts[a].value > base) base = baseAmounts[a].value;
        }
        // '총액 400만원(헬퍼비·피팅비 포함)'처럼 총액 줄에 항목이 함께 적힌 경우 상태만 기록
        var bUsed = {};
        var bInclude = hasAny(stripExclude(cLine), INCLUDE_WORDS);
        var bExclude = hasAny(cLine, EXCLUDE_WORDS);
        splitSegments(line).forEach(function (seg) {
          var bit = bestMatch(seg, items, bUsed);
          if (!bit) return;
          bUsed[bit.id] = true;
          var sc = compact(seg);
          if (hasAny(sc, EXCLUDE_WORDS) || (bExclude && !hasAny(stripExclude(sc), INCLUDE_WORDS))) {
            put(bit.id, "separate", null, line, { weak: true });
          } else if (hasAny(stripExclude(sc), INCLUDE_WORDS) || bInclude) {
            put(bit.id, "included", null, line, { weak: true });
          }
        });
        continue;
      }

      var segments = splitSegments(line);
      var used = {};
      var matches = [];
      for (var s = 0; s < segments.length; s++) {
        var it = bestMatch(segments[s], items, used);
        if (it) {
          used[it.id] = true;
          matches.push({ item: it, seg: segments[s] });
        }
      }
      if (matches.length === 0) continue;

      var amounts = parseAmounts(line);
      var include = hasAny(stripExclude(cLine), INCLUDE_WORDS);
      var exclude = hasAny(cLine, EXCLUDE_WORDS);

      for (var mi = 0; mi < matches.length; mi++) {
        var id = matches[mi].item.id;
        var segC = compact(matches[mi].seg);
        var segInclude = hasAny(stripExclude(segC), INCLUDE_WORDS);
        var segExclude = hasAny(segC, EXCLUDE_WORDS);
        var status;
        if (segExclude || (exclude && !segInclude && !include)) status = "separate";
        else if (segInclude || include) status = "included";
        else status = "mentioned";

        var amount = null;
        if (amounts.length === 1) amount = amounts[0].value;
        else if (amounts.length === matches.length) amount = amounts[mi].value;
        else if (amounts.length > 0 && mi === 0) amount = amounts[0].value;

        // 표 형태: 이름 줄 다음 줄에 금액만 있는 경우
        if (amount === null && i + 1 < lines.length) {
          var nextAmounts = parseAmounts(lines[i + 1]);
          if (nextAmounts.length === 1 && !isBaseLine(stripTax(compact(lines[i + 1])))) {
            var nextMatch = splitSegments(lines[i + 1]).some(function (sg) {
              return bestMatch(sg, items, {}) !== null;
            });
            if (!nextMatch) {
              amount = nextAmounts[0].value;
              if (status === "mentioned") status = "amount";
            }
          }
        }

        if (status === "mentioned" && amount !== null) status = "amount";
        put(id, status, amount, line);
      }
    }

    // 같은 항목의 금액을 합산 (예: 원본 30 + 수정본 17.5)
    Object.keys(findings).forEach(function (id) {
      var list = amountsById[id] || [];
      if (list.length === 0) return;
      var sum = list.reduce(function (a, b) { return a + b; }, 0);
      findings[id].amount = Math.round(sum * 100) / 100;
    });

    return { base: base, findings: findings, lines: lines.length };
  }

  /* ---------- 견적서 유효성 검증 ----------
   * 아무 사진이나 올렸을 때 항목을 하나도 못 찾아도 시세 기본값만으로 금액을 계산해 버리는
   * 문제를 막는다. 스드메·웨딩 문맥 키워드와 항목·금액 매칭이 최소 기준을 넘을 때만
   * '스드메 견적서'로 인정한다.
   */
  var CORE_WORDS = ["스드메", "스튜디오", "드레스", "드래스", "메이크업", "메이크 업", "본식",
    "신부", "신랑", "부케", "부토니에", "혼주", "예복", "턱시도", "스냅", "가봉", "피팅",
    "웨딩드레스", "웨딩슈즈", "얼리스타트", "얼리 스타트"];
  var CTX_WORDS = ["웨딩", "예식", "결혼", "견적", "계약", "촬영", "헬퍼", "앨범", "액자",
    "원본", "수정본", "보정", "작가", "실장", "패키지", "예산", "대여", "수선", "피로연",
    "청첩장", "예물"];

  /**
   * validate(text, items)
   * → { ok, itemHits, core, ctx, amounts, chars }
   */
  function validate(text, items) {
    var raw = String(text || "");
    var c = compact(raw);
    var list = items || [];
    var core = 0;
    var ctx = 0;
    var i;

    for (i = 0; i < CORE_WORDS.length; i++) {
      if (c.indexOf(compact(CORE_WORDS[i])) !== -1) core++;
    }
    for (i = 0; i < CTX_WORDS.length; i++) {
      if (c.indexOf(compact(CTX_WORDS[i])) !== -1) ctx++;
    }

    var hitIds = {};
    var amounts = 0;
    var lines = raw.split(/\r?\n/);
    for (var li = 0; li < lines.length; li++) {
      amounts += parseAmounts(lines[li]).length;
      var cc = compact(lines[li]);
      for (var k = 0; k < list.length; k++) {
        if (hitIds[list[k].id]) continue;
        for (var q = 0; q < list[k].keys.length; q++) {
          var key = compact(list[k].keys[q]);
          if (key && cc.indexOf(key) !== -1) { hitIds[list[k].id] = true; break; }
        }
      }
    }

    var itemHits = Object.keys(hitIds).length;
    var chars = c.replace(/[^가-힣a-zA-Z0-9]/g, "").length;
    var ok = false;

    if (chars >= 6) {
      if (core >= 1 && (itemHits >= 1 || ctx >= 1)) ok = true;   // 스드메 단어 + 항목 또는 견적 문맥
      else if (itemHits >= 3 && ctx >= 2) ok = true;             // 스드메 단어 없이도 항목 여러 개 + 견적 문맥
    }

    /* 기본가만 적힌 견적서 — 스드메 단어가 있고 총액(합계·견적가) 줄에 금액만 있는 경우.
       항목을 못 찾았다고 해서 무관한 사진으로 막지 않고, ‘기본가만으로 계산’ 경로로 안내한다.
       스드메 단어가 하나도 없으면(영수증·일반 사진) 이 경로도 열지 않는다. */
    var baseOnly = false;
    var baseAmount = null;
    if (!ok && core >= 1 && chars >= 4) {
      for (var bi = 0; bi < lines.length; bi++) {
        var lc = compact(lines[bi]);
        if (!hasAny(lc, BASE_WORDS)) continue;
        if (hasAny(lc, NOT_BASE_WORDS)) continue;
        var amts = parseAmounts(lines[bi]);
        if (!amts.length) continue;
        for (var ai = 0; ai < amts.length; ai++) {
          if (amts[ai].value >= 1) baseAmount = amts[ai].value; /* 마지막(가장 큰) 금액을 총액으로 본다 */
        }
        if (baseAmount !== null) break;
      }
      baseOnly = baseAmount !== null;
    }

    return { ok: ok, itemHits: itemHits, core: core, ctx: ctx, amounts: amounts,
      chars: chars, baseOnly: baseOnly, baseAmount: baseAmount };
  }

  /* 항목의 기본 '계산에 포함' 여부 — 견적서에 포함으로 적혔으면 빼고, 별도·금액이 있으면 넣는다 */
  function defaultCounted(item, finding) {
    if (!finding) return !!item.dc;
    if (finding.status === "included") return false;
    if (finding.status === "separate" || finding.status === "amount") return true;
    return !!item.dc;
  }

  /**
   * rows(items, findings, state) → [{id, min, max, counted, status, amount}]
   * state: { id: true/false } 사용자가 직접 바꾼 값
   */
  function rows(items, findings, state) {
    return items.map(function (it) {
      var f = (findings && findings[it.id]) || null;
      var counted = state && Object.prototype.hasOwnProperty.call(state, it.id)
        ? !!state[it.id]
        : defaultCounted(it, f);
      var min = f && f.amount !== null ? f.amount : it.min;
      var max = f && f.amount !== null ? f.amount : it.max;
      return {
        id: it.id,
        min: min,
        max: max,
        counted: counted,
        status: f ? f.status : "missing",
        amount: f ? f.amount : null,
        snippet: f ? f.snippet : null
      };
    });
  }

  function totals(rowList) {
    var min = 0;
    var max = 0;
    for (var i = 0; i < rowList.length; i++) {
      if (!rowList[i].counted) continue;
      min += rowList[i].min || 0;
      max += rowList[i].max || 0;
    }
    return { min: Math.round(min * 10) / 10, max: Math.round(max * 10) / 10 };
  }

  /* ---------- 표시 형식 ---------- */
  function won(v) {
    var n = Math.round(Number(v) * 10000);
    return n.toLocaleString("ko-KR") + "원";
  }

  function manwon(v) {
    var n = Number(v);
    if (!isFinite(n)) return "-";
    if (n === 0) return "0원";
    if (Math.abs(n - Math.round(n)) < 0.001) return Math.round(n) + "만원";
    if (n > 1) {
      var whole = Math.floor(n);
      var rest = Math.round((n - whole) * 10000);
      return whole + "만 " + rest.toLocaleString("ko-KR") + "원";
    }
    return Math.round(n * 10000).toLocaleString("ko-KR") + "원";
  }

  function manwonRange(min, max) {
    if (min === max) return manwon(min);
    return manwon(min) + "~" + manwon(max);
  }

  /* 요약 카드용 짧은 표기 (만원 단위로 반올림) */
  function manwonShort(v) {
    var n = Number(v);
    if (!isFinite(n)) return "-";
    if (n > 0 && n < 1) return Math.round(n * 10000).toLocaleString("ko-KR") + "원";
    return Math.round(n).toLocaleString("ko-KR") + "만원";
  }

  function manwonRangeShort(min, max) {
    if (min === max) return manwonShort(min);
    return manwonShort(min) + "~" + manwonShort(max);
  }

  root.SDM_ENGINE = {
    analyze: analyze,
    validate: validate,
    rows: rows,
    totals: totals,
    defaultCounted: defaultCounted,
    parseAmounts: parseAmounts,
    won: won,
    manwon: manwon,
    manwonRange: manwonRange,
    manwonShort: manwonShort,
    manwonRangeShort: manwonRangeShort
  };
})(typeof window !== "undefined" ? window : globalThis);
