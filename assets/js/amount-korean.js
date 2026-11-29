/* ==========================================================================
   금액 한글 변환 코어 — 숫자 ↔ 한글 금액
   - 숫자 → 읽는 말(한글 맞춤법 제44항) · 계약서 표기(일금 ○○원정) ·
     숫자+단위 혼용 · 한자 갖은자 · 공문서 표기
   - 한글·한자·혼용 금액 → 숫자 역변환
   DOM 의존 없음. Node 테스트에서 require()로 그대로 불러 쓸 수 있습니다.
   ========================================================================== */

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) root.DotoriAmount = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DIGIT = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"];
  var SMALL = ["", "십", "백", "천"];
  var BIG = ["", "만", "억", "조", "경"];
  var HANJA_DIGIT = ["", "壹", "貳", "參", "肆", "伍", "陸", "柒", "捌", "玖"];
  var HANJA_SMALL = ["", "拾", "佰", "仟"];
  var HANJA_BIG = ["", "萬", "億", "兆", "京"];

  var MAX = 1e20; // 9999경까지 (경 = 10^16)

  /** 네 자리 묶음을 한글로 (withIl: 십·백·천 앞의 '일'까지 적을지) */
  function four(num, withIl) {
    var out = "";
    var places = [1000, 100, 10, 1];
    for (var i = 0; i < places.length; i += 1) {
      var p = places[i];
      var d = Math.floor(num / p) % 10;
      if (!d) continue;
      var placeIdx = String(p).length - 1; // 1000 → 3, 100 → 2, 10 → 1, 1 → 0
      if (d === 1 && !withIl && placeIdx > 0) out += SMALL[placeIdx];
      else out += DIGIT[d] + SMALL[placeIdx];
    }
    return out;
  }

  function groups(n) {
    var out = [];
    var v = Math.floor(Math.abs(n));
    while (v > 0) {
      out.push(v % 10000);
      v = Math.floor(v / 10000);
    }
    if (!out.length) out.push(0);
    return out;
  }

  /**
   * 읽는 말 — 만 단위로 띄어 쓴다(한글 맞춤법 제44항).
   * 십·백·천과 맨 앞 '만'의 '일'은 빼고, 억·조 앞의 '일'은 적는다.
   * 예: 123,456,789 → "일억 이천삼백사십오만 육천칠백팔십구"
   */
  function read(n) {
    var v = Math.floor(Number(n));
    if (!isFinite(v)) return "";
    if (v < 0) return "마이너스 " + read(-v);
    if (v === 0) return "영";
    if (v >= MAX) return "";
    var g = groups(v);
    var parts = [];
    for (var i = g.length - 1; i >= 0; i -= 1) {
      var val = g[i];
      if (!val) continue;
      var text;
      if (val === 1 && i === 1) text = "만"; // 1만은 '만'으로 읽는다
      else if (val === 1 && i > 1) text = "일" + BIG[i]; // 억·조 앞 '일'은 살린다
      else text = four(val, false) + BIG[i];
      parts.push(text);
    }
    return parts.join(" ");
  }

  /** 계약서 꼴 — 앞말 + 붙여 쓴 금액 + 원정. allIl 이면 중간 '일'까지 모두 적는다. */
  function contractBody(n, allIl) {
    var v = Math.floor(Number(n));
    if (!isFinite(v) || v < 0) return "";
    if (v === 0) return "영";
    var g = groups(v);
    var out = "";
    for (var i = g.length - 1; i >= 0; i -= 1) {
      if (!g[i]) continue;
      out += four(g[i], allIl) + BIG[i];
    }
    return out;
  }

  /**
   * 계약서 표기 — "일금 일억이천만원정"
   * @param {number} n 금액(원)
   * @param {{prefix?: string, allIl?: boolean, unit?: string, suffix?: boolean}} opt
   */
  function contract(n, opt) {
    opt = opt || {};
    var prefix = opt.prefix === undefined ? "일금" : opt.prefix;
    var allIl = opt.allIl === false ? false : true;
    var unit = opt.unit === undefined ? "원" : opt.unit;
    var suffix = opt.suffix === false ? false : true;
    var body = contractBody(n, allIl);
    if (!body) return "";
    var tail = suffix ? unit + "정" : unit;
    return (prefix ? prefix + " " : "") + body + tail;
  }

  /** 한자 갖은자 — "金 壹億貳仟萬 원整" */
  function hanja(n, opt) {
    opt = opt || {};
    var prefix = opt.prefix === undefined ? "金" : opt.prefix;
    var v = Math.floor(Number(n));
    if (!isFinite(v) || v < 0) return "";
    if (v === 0) return (prefix ? prefix + " " : "") + "零 원整";
    var g = groups(v);
    var out = "";
    for (var i = g.length - 1; i >= 0; i -= 1) {
      if (!g[i]) continue;
      var val = g[i];
      for (var k = 0; k < 4; k += 1) {
        var p = [1000, 100, 10, 1][k];
        var d = Math.floor(val / p) % 10;
        if (!d) continue;
        var idx = String(p).length - 1;
        out += HANJA_DIGIT[d] + HANJA_SMALL[idx];
      }
      out += HANJA_BIG[i];
    }
    return (prefix ? prefix + " " : "") + out + " 원整";
  }

  /** 숫자+단위 혼용 — "1억 2,345만 6,789 원" */
  function mixed(n) {
    var v = Math.floor(Number(n));
    if (!isFinite(v) || v < 0) return "";
    if (v === 0) return "0원";
    var g = groups(v);
    var parts = [];
    for (var i = g.length - 1; i >= 0; i -= 1) {
      if (!g[i]) continue;
      parts.push(g[i].toLocaleString("ko-KR") + BIG[i]);
    }
    return parts.join(" ") + " 원";
  }

  /** 공문서 표기 — "금113,560원(금일십일만삼천오백육십원)" (행정업무규정 시행규칙 §2) */
  function official(n) {
    var v = Math.floor(Number(n));
    if (!isFinite(v) || v < 0) return "";
    return (
      "금" +
      v.toLocaleString("ko-KR") +
      "원(금" +
      contractBody(v, true) +
      "원)"
    );
  }

  /* ---------------- 역변환: 한글·한자 금액 → 숫자 ---------------- */

  var CHAR_MAP = (function () {
    var m = {
      영: 0, 공: 0, 영: 0,
      일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9,
      십: 10, 백: 100, 천: 1000,
      만: 1e4, 억: 1e8, 조: 1e12, 경: 1e16,
      壹: 1, 貳: 2, 參: 3, 肆: 4, 伍: 5, 陸: 6, 柒: 7, 捌: 8, 玖: 9, 零: 0,
      拾: 10, 佰: 100, 阡: 1000, 仟: 1000,
      萬: 1e4, 億: 1e8, 兆: 1e12, 京: 1e16,
      两: 2, 兩: 2
    };
    return m;
  })();

  /**
   * "일금 일억이천만원정", "3억 5천만", "1.5억", "金 壹拾萬원整" → 숫자
   * 실패하면 null
   */
  function parse(text) {
    if (text === null || text === undefined) return null;
    var s = String(text).trim();
    if (!s) return null;
    s = s.replace(/[,\s₩]/g, "");
    s = s.replace(/^(?:일금|금|金|一金)/, "");
    s = s.replace(/(?:원정|원整|圓整|원|圓|整|정)$/, "");
    s = s.replace(/^(?:일금|금|金|一金)/, "");
    if (!s) return null;

    var tokens = [];
    var i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      if (ch >= "0" && ch <= "9") {
        var m = /^\d+(?:\.\d+)?/.exec(s.slice(i));
        if (!m) return null;
        tokens.push({ num: Number(m[0]) });
        i += m[0].length;
        continue;
      }
      var val = CHAR_MAP[ch];
      if (val === undefined) return null;
      tokens.push({ val: val });
      i += 1;
    }

    var total = 0;
    var section = 0;
    var cur = 0;
    var hasCur = false;

    for (var t = 0; t < tokens.length; t += 1) {
      var tk = tokens[t];
      if (tk.num !== undefined) {
        cur = tk.num;
        hasCur = true;
        continue;
      }
      var v = tk.val;
      if (v === 0) {
        cur = 0;
        hasCur = true;
      } else if (v < 10) {
        cur = v;
        hasCur = true;
      } else if (v < 1e4) {
        section += (hasCur ? cur : 1) * v;
        cur = 0;
        hasCur = false;
      } else {
        var chunk = section + (hasCur ? cur : 0);
        if (chunk === 0) chunk = 1;
        total += chunk * v;
        section = 0;
        cur = 0;
        hasCur = false;
      }
    }

    var result = total + section + (hasCur ? cur : 0);
    if (!isFinite(result) || result >= MAX) return null;
    return Math.round(result);
  }

  /**
   * 화면에 쓰는 값 묶음
   * @param {number} n 금액(원)
   * @param {{prefix?: string, allIl?: boolean}} opt
   */
  function convert(n, opt) {
    opt = opt || {};
    var v = Math.floor(Number(n));
    if (!isFinite(v) || v < 0 || v >= MAX) return null;
    return {
      value: v,
      read: read(v),
      contract: contract(v, opt),
      mixed: mixed(v),
      hanja: hanja(v),
      official: official(v)
    };
  }

  return {
    read: read,
    contract: contract,
    contractBody: contractBody,
    hanja: hanja,
    mixed: mixed,
    official: official,
    parse: parse,
    convert: convert,
    MAX: MAX
  };
});
