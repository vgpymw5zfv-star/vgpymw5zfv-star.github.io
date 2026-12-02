/* ==========================================================================
   국민연금 예상 수령액 · 조기·연기 계산 코어 (DOM 의존 없음)
   - 근거: 국민연금법 §51(기본연금액)·§61(연기·조기)·§63(지급률)
   - 2026년 A값 3,193,511원 (보건복지부 고시 제2026-12호, 2025.12~2026.11분)
   - 2026년 이후 가입기간 비례상수 1.29 (소득대체율 43%)
     기본연금액(연) = 1.29 × (A + B) × (1 + 0.05 × n/12), n = 20년 초과 가입월수
   - 지급률: 가입 20년 이상 100%, 10~20년 미만 50% + 10년 초과 1년당 5%
   - 조기: 1년당 6% 감액(최대 30%), 연기: 1년당 7.2% 가산(최대 36%)
   - 부양가족연금 2026: 배우자 연 306,630원, 자녀·부모 1인 연 204,360원
   Node 테스트에서 require()로 그대로 불러 쓸 수 있습니다.
   ========================================================================== */

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) root.DotoriPension = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var A_2026 = 3193511;
  var CONSTANT_2026 = 1.29;
  var FAMILY_SPOUSE = 306630;
  var FAMILY_MEMBER = 204360;
  var MIN_MONTHS = 120; // 노령연금 최소 가입 10년
  var FULL_MONTHS = 240; // 20년
  var EARLY_RATE = 0.06; // 조기 1년당 감액
  var DELAY_RATE = 0.072; // 연기 1년당 가산
  var MAX_SHIFT = 5;

  function num(value, fallback, min, max) {
    var n;
    if (typeof value === "number") {
      n = value;
    } else if (typeof value === "string") {
      var cleaned = value.replace(/[,\s원세개월년]/g, "");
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

  /** 출생연도 → 노령연금 수급 개시 연령 */
  function startAgeOf(birthYear) {
    var y = Math.round(num(birthYear, 1990, 1900, 2100));
    if (y <= 1952) return 60;
    if (y <= 1956) return 61;
    if (y <= 1960) return 62;
    if (y <= 1964) return 63;
    if (y <= 1968) return 64;
    return 65;
  }

  /** 가입 20년 초과분 가산 (1 + 0.05 × 초과연수) */
  function bonusFactor(months) {
    var m = Math.round(num(months, 0, 0, 600));
    return 1 + 0.05 * (Math.max(0, m - FULL_MONTHS) / 12);
  }

  /** 가입기간 지급률 — 20년 이상 100%, 10~20년 미만 50% + 초과 1년당 5% */
  function paymentRate(months) {
    var m = Math.round(num(months, 0, 0, 600));
    if (m < MIN_MONTHS) return 0;
    if (m >= FULL_MONTHS) return 1;
    return 0.5 + 0.05 * ((m - MIN_MONTHS) / 12);
  }

  /** 조기·연기 지급률 (1.0 = 정상) */
  function timingFactor(mode, years) {
    var y = Math.round(num(years, 0, 0, MAX_SHIFT));
    if (mode === "early") return 1 - EARLY_RATE * y;
    if (mode === "delay") return 1 + DELAY_RATE * y;
    return 1;
  }

  /** 한 번에 계산 */
  function calc(o) {
    var opts = o || {};
    var birthYear = Math.round(num(opts.birthYear, 1990, 1930, 2015));
    var months = Math.round(num(opts.months, 240, 0, 600));
    var actualMonths = Math.round(num(opts.months, 0, 0, 600));
    var b = num(opts.b, 3000000, 0, 1e9);
    var a = num(opts.a, A_2026, 0, 1e9);
    var spouse = !!opts.spouse;
    var family = Math.round(num(opts.family, 0, 0, 8));
    var mode = opts.mode === "early" || opts.mode === "delay" ? opts.mode : "normal";
    var years = mode === "normal" ? 0 : Math.round(num(opts.years, 1, 1, MAX_SHIFT));

    var startAge = startAgeOf(birthYear);
    var eligible = actualMonths >= MIN_MONTHS;
    var rate = paymentRate(actualMonths);
    var bonus = bonusFactor(actualMonths);
    var baseAnnual = CONSTANT_2026 * (a + b) * bonus;
    var familyAnnual = (spouse ? FAMILY_SPOUSE : 0) + family * FAMILY_MEMBER;
    var normalAnnual = eligible ? baseAnnual * rate + familyAnnual : 0;
    var normalMonthly = normalAnnual / 12;

    var factor = timingFactor(mode, years);
    var adjustedAnnual = eligible ? baseAnnual * rate * factor + familyAnnual : 0;
    var adjustedMonthly = adjustedAnnual / 12;
    var startAgeActual = mode === "early" ? startAge - years : mode === "delay" ? startAge + years : startAge;

    // 정상 수령과 비교한 누적 손익분기 나이
    var breakEvenAge = null;
    if (eligible && mode !== "normal" && normalMonthly > 0) {
      if (mode === "early" && adjustedMonthly < normalMonthly) {
        var t = (years * adjustedMonthly) / (normalMonthly - adjustedMonthly);
        breakEvenAge = startAge + t;
      } else if (mode === "delay" && adjustedMonthly > normalMonthly) {
        var t2 = (years * normalMonthly) / (adjustedMonthly - normalMonthly);
        breakEvenAge = startAge + years + t2;
      }
    }

    return {
      birthYear: birthYear,
      months: actualMonths,
      b: b,
      a: a,
      spouse: spouse,
      family: family,
      mode: mode,
      years: years,
      startAge: startAge,
      startAgeActual: startAgeActual,
      eligible: eligible,
      paymentRate: rate,
      bonus: bonus,
      baseAnnual: baseAnnual,
      baseMonthly: baseAnnual / 12,
      familyAnnual: familyAnnual,
      familyMonthly: familyAnnual / 12,
      normalMonthly: normalMonthly,
      factor: factor,
      adjustedMonthly: adjustedMonthly,
      difference: adjustedMonthly - normalMonthly,
      replacement: b > 0 ? (adjustedMonthly / b) * 100 : 0,
      breakEvenAge: breakEvenAge,
      earlyEligible: b <= a
    };
  }

  /** 가입기간별 예상 월 수령액 (정상 수령) */
  function byCareer(opts) {
    var o = opts || {};
    return [10, 15, 20, 25, 30, 35, 40].map(function (years) {
      var r = calc({
        birthYear: o.birthYear,
        months: years * 12,
        b: o.b,
        a: o.a,
        spouse: o.spouse,
        family: o.family,
        mode: "normal"
      });
      return { years: years, monthly: r.normalMonthly, base: r.baseMonthly };
    });
  }

  /** 요약 문구 (복사용) */
  function summary(r) {
    if (!r) return "";
    var modeText =
      r.mode === "early" ? "조기 " + r.years + "년 (지급률 " + Math.round(r.factor * 100) + "%)" :
      r.mode === "delay" ? "연기 " + r.years + "년 (지급률 " + Math.round(r.factor * 100) + "%)" : "정상 수령";
    var lines = [
      "[국민연금 예상 수령액] " + r.birthYear + "년생 · 가입 " + Math.floor(r.months / 12) + "년 " + (r.months % 12) + "개월",
      "· 수급 개시: " + r.startAgeActual + "세 (" + modeText + ")",
      "· 기본연금액(연): " + won(r.baseAnnual) + " (지급률 " + (r.paymentRate * 100).toFixed(1) + "%)",
      "· 부양가족연금: 월 " + won(r.familyMonthly),
      "· 예상 월 수령액: " + won(r.adjustedMonthly),
      "· 정상 수령 시 월 " + won(r.normalMonthly) + (r.mode === "normal" ? "" : " (차이 " + (r.difference >= 0 ? "+" : "-") + won(Math.abs(r.difference)) + ")")
    ];
    if (!r.eligible) lines.push("· 가입 10년 미만은 노령연금 대신 반환일시금 대상입니다.");
    return lines.join("\n");
  }

  return {
    A_2026: A_2026,
    CONSTANT_2026: CONSTANT_2026,
    FAMILY_SPOUSE: FAMILY_SPOUSE,
    FAMILY_MEMBER: FAMILY_MEMBER,
    MIN_MONTHS: MIN_MONTHS,
    EARLY_RATE: EARLY_RATE,
    DELAY_RATE: DELAY_RATE,
    num: num,
    comma: comma,
    won: won,
    startAgeOf: startAgeOf,
    bonusFactor: bonusFactor,
    paymentRate: paymentRate,
    timingFactor: timingFactor,
    calc: calc,
    byCareer: byCareer,
    summary: summary
  };
});
