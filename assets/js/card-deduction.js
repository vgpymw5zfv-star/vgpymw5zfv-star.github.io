/* ==========================================================================
   신용카드·체크카드 소득공제 계산 코어 (DOM 의존 없음)
   - 근거: 조세특례제한법 §126의2 (2026년 1월 1일 이후 사용분)
   - 최저사용금액 = 총급여 × 25%
   - 공제율: 신용 15% · 체크/현금영수증/직불/선불 30% · 전통시장 40% · 대중교통 40%
            · 문화체육 30% (총급여 7천만 원 이하만)
   - 기본한도: 7천만 원 이하 300만 원 / 초과 250만 원
     자녀등 1명 +50만 원, 2명 이상 +100만 원 (7천만 초과는 +25만·+50만)
     → 2025.12.23 개정, 2026년 사용분부터
   - 한도 초과분은 전통시장·대중교통·문화체육 공제액과 한도(300만·200만) 중
     작은 금액만큼 추가공제
   Node 테스트에서 require()로 그대로 불러 쓸 수 있습니다.
   ========================================================================== */

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) root.DotoriCard = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var MIN_RATE = 0.25;
  var RATES = {
    credit: 0.15,
    debit: 0.3,
    traditional: 0.4,
    transit: 0.4,
    culture: 0.3
  };
  var CULTURE_GROSS_LIMIT = 70000000; // 총급여 7천만 원 이하만 문화체육 30%
  var BASE_LIMIT_UNDER = 3000000;
  var BASE_LIMIT_OVER = 2500000;
  var EXTRA_CAP_UNDER = 3000000;
  var EXTRA_CAP_OVER = 2000000;

  function num(value, fallback, min, max) {
    var n;
    if (typeof value === "number") {
      n = value;
    } else if (typeof value === "string") {
      var cleaned = value.replace(/[,\s원만]/g, "");
      if (cleaned === "" || cleaned === "-" || cleaned === ".") return fallback;
      n = Number(cleaned);
    } else {
      return fallback;
    }
    if (!isFinite(n) || isNaN(n)) return fallback;
    if (typeof min === "number" && n < min) n = min;
    if (typeof max === "number" && n > max) n = max;
    return n;
  }

  function comma(n) {
    var v = typeof n === "number" && isFinite(n) ? n : 0;
    return Math.round(v).toLocaleString("ko-KR");
  }

  function won(n) {
    return comma(n) + "원";
  }

  function manwon(n) {
    return comma(Math.round(n / 10000)) + "만원";
  }

  function floorWon(v) {
    return Math.floor(v + 1e-6);
  }

  /** 총급여·자녀 수 → 기본한도와 추가공제 한도(원) */
  function limits(gross, children) {
    var g = num(gross, 0, 0, 1e12);
    var c = Math.round(num(children, 0, 0, 9));
    var under = g <= CULTURE_GROSS_LIMIT;
    var base = under ? BASE_LIMIT_UNDER : BASE_LIMIT_OVER;
    if (c === 1) base += under ? 500000 : 250000;
    else if (c >= 2) base += under ? 1000000 : 500000;
    return {
      base: base,
      extraCap: under ? EXTRA_CAP_UNDER : EXTRA_CAP_OVER,
      under: under,
      children: c
    };
  }

  /** 한 번에 계산 */
  function calc(o) {
    var opts = o || {};
    var gross = num(opts.gross, 50000000, 0, 1e12);
    var children = Math.round(num(opts.children, 0, 0, 9));
    var credit = num(opts.credit, 0, 0, 1e12);
    var debit = num(opts.debit, 0, 0, 1e12);
    var traditional = num(opts.traditional, 0, 0, 1e12);
    var transit = num(opts.transit, 0, 0, 1e12);
    var culture = num(opts.culture, 0, 0, 1e12);

    var lim = limits(gross, children);
    // 총급여 7천만 원을 넘으면 문화체육 사용분은 일반 신용카드 사용분으로 본다(보수적 계산)
    var cultureEligible = lim.under ? culture : 0;
    var creditBase = credit + (lim.under ? 0 : culture);

    var total = credit + debit + traditional + transit + culture;
    var minUse = floorWon(gross * MIN_RATE);

    // 항목별 산출 공제액
    var creditDeduction = creditBase * RATES.credit;
    var debitDeduction = debit * RATES.debit;
    var cultureDeduction = cultureEligible * RATES.culture;
    var traditionalDeduction = traditional * RATES.traditional;
    var transitDeduction = transit * RATES.transit;
    var raw = creditDeduction + debitDeduction + cultureDeduction + traditionalDeduction + transitDeduction;

    // 최저사용금액만큼은 공제하지 않는다 — 신용 → 체크·현금·문화 → 전통시장·대중교통 순으로 채운다
    var remain = minUse;
    var taken = 0;
    var take = Math.min(creditBase, remain);
    taken += take * RATES.credit;
    remain -= take;
    if (remain > 0) {
      take = Math.min(debit + cultureEligible, remain);
      taken += take * RATES.debit;
      remain -= take;
    }
    if (remain > 0) {
      take = Math.min(traditional + transit, remain);
      taken += take * RATES.traditional;
      remain -= take;
    }

    var subject = Math.max(0, raw - taken); // 최저사용금액을 뺀 공제액
    var basePart = Math.min(subject, lim.base);
    var over = Math.max(0, subject - lim.base);
    var extraSource = traditionalDeduction + transitDeduction + cultureDeduction;
    var extra = over > 0 ? Math.min(over, extraSource, lim.extraCap) : 0;
    var deduction = floorWon(basePart + extra);

    return {
      gross: gross,
      children: children,
      credit: credit,
      debit: debit,
      traditional: traditional,
      transit: transit,
      culture: culture,
      total: total,
      minUse: minUse,
      minGap: Math.max(0, minUse - total), // 최저사용금액까지 남은 금액
      subject: floorWon(subject),
      // 공제받지 못한 공제액 = 최저사용금액 구간에서 제외된 공제액 + 한도 초과로 잘린 공제액
      // (사용액이 아님 — 공제액에서 사용액을 빼면 의미가 없음. 산출 공제액 raw = deduction + noDeduction)
      noDeduction: Math.max(0, floorWon(raw) - deduction),
      baseLimit: lim.base,
      extraCap: lim.extraCap,
      extraSource: floorWon(extraSource),
      extra: floorWon(extra),
      raw: floorWon(raw),
      deduction: deduction,
      limitHit: deduction >= lim.base + Math.min(over, extraSource, lim.extraCap) && deduction > 0,
      cultureEligible: cultureEligible,
      parts: {
        credit: floorWon(creditDeduction),
        debit: floorWon(debitDeduction),
        culture: floorWon(cultureDeduction),
        traditional: floorWon(traditionalDeduction),
        transit: floorWon(transitDeduction)
      }
    };
  }

  /** 신용카드 사용액을 체크카드로 옮겼을 때 추가 공제액 */
  function shiftEffect(r, amount) {
    if (!r) return { amount: 0, extra: 0, deduction: 0 };
    var a = num(amount, 0, 0, r.credit);
    var moved = Math.min(a, r.credit);
    var next = calc({
      gross: r.gross,
      children: r.children,
      credit: r.credit - moved,
      debit: r.debit + moved,
      traditional: r.traditional,
      transit: r.transit,
      culture: r.culture
    });
    return { amount: moved, extra: next.deduction - r.deduction, deduction: next.deduction };
  }

  /** 요약 문구 (복사용) */
  function summary(r) {
    if (!r) return "";
    var lines = [
      "[신용카드 소득공제] 총급여 " + won(r.gross) + " · 최저사용금액 " + won(r.minUse),
      "· 카드 사용액 합계: " + won(r.total) +
        " (신용 " + won(r.credit) + " · 체크·현금 " + won(r.debit) +
        (r.traditional ? " · 전통시장 " + won(r.traditional) : "") +
        (r.transit ? " · 대중교통 " + won(r.transit) : "") +
        (r.culture ? " · 문화체육 " + won(r.culture) : "") + ")",
      "· 한도 적용 전 공제액: " + won(r.subject),
      "· 기본한도: " + won(r.baseLimit) + (r.extra ? " + 추가 " + won(r.extra) : ""),
      "· 2026년 소득공제액: " + won(r.deduction),
      "· 공제율은 신용 15% · 체크·현금 30% · 전통시장·대중교통 40% · 문화체육 30%"
    ];
    if (r.minGap > 0) {
      lines.push("· 최저사용금액까지 " + won(r.minGap) + " 남음 — 이만큼은 공제 대상에 들어가지 않습니다.");
    }
    return lines.join("\n");
  }

  return {
    MIN_RATE: MIN_RATE,
    RATES: RATES,
    CULTURE_GROSS_LIMIT: CULTURE_GROSS_LIMIT,
    BASE_LIMIT_UNDER: BASE_LIMIT_UNDER,
    BASE_LIMIT_OVER: BASE_LIMIT_OVER,
    num: num,
    comma: comma,
    won: won,
    manwon: manwon,
    limits: limits,
    calc: calc,
    shiftEffect: shiftEffect,
    summary: summary
  };
});
