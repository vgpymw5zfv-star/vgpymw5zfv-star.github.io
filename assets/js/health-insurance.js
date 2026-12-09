/* ==========================================================================
   건강보험료 계산 — 직장가입자 본인·회사 부담 + 보수외소득 + 피부양자 판정
   근거(2026년 1월 적용):
     - 건강보험료율 7.19% (가입자·사용자 각 1/2 → 본인 3.595%)
     - 장기요양보험료율 0.9448% — 건강보험료 × (0.9448 ÷ 7.19) = 13.14%
     - 보수외소득 연 2,000만원 초과분: (초과분 ÷ 12) × 7.19%, 본인 100% 부담
     - 피부양자: 소득 합계 연 2,000만원 이하 + 재산 과표 5.4억 이하
                 (5.4억 초과~9억 이하이면 연 소득 1,000만원 이하일 때만)
   보험료는 실제 고지서와 같이 10원 미만을 절사한다.
   ========================================================================== */
(function (root) {
  "use strict";

  var RATE = 0.0719; // 건강보험료율(총)
  var EMP_RATE = RATE / 2; // 직장가입자 본인부담 3.595%
  var LTC_RATE = 0.009448; // 장기요양보험료율(소득 대비)
  var LTC_RATIO = LTC_RATE / RATE; // 건강보험료 대비 13.14%
  var EXTRA_FLOOR = 20000000; // 보수외소득 기준 2,000만원
  var DEP_INCOME_MAX = 20000000;
  var DEP_INCOME_STRICT = 10000000;
  var DEP_PROP_MAX = 540000000;
  var DEP_PROP_UPPER = 900000000;
  var DEP_SIB_PROP = 180000000;
  var BASE_CAP = 127725731; // 2026년 보수월액 상한 (월 보험료 상한 9,183,480원)
  var TOTAL_FLOOR = 20160; // 2026년 월 보험료 하한 (보수월액 280,667원)

  function floor10(n) {
    if (!isFinite(n) || n <= 0) return 0;
    return Math.floor(n / 10) * 10;
  }

  function calc(input) {
    var monthly = Math.max(0, Number(input && input.monthly) || 0);
    var extra = Math.max(0, Number(input && input.extra) || 0);

    var appliedBase = Math.min(monthly, BASE_CAP);
    var health = floor10(appliedBase * EMP_RATE);
    if (health * 2 < TOTAL_FLOOR) health = TOTAL_FLOOR / 2; // 하한 적용 시 본인부담 10,080원
    var ltc = floor10(health * LTC_RATIO);
    var selfBase = health + ltc;
    var company = health + ltc; // 사용자 부담은 본인과 같은 금액
    var extraMonth = extra > EXTRA_FLOOR ? floor10(((extra - EXTRA_FLOOR) / 12) * RATE) : 0;
    var selfMonthly = selfBase + extraMonth;
    var annual = selfMonthly * 12;
    var annualExtra = extraMonth * 12;
    var effective = monthly > 0 ? (selfMonthly / monthly) * 100 : 0;

    return {
      monthly: monthly,
      appliedBase: appliedBase,
      capped: monthly > BASE_CAP,
      floored: monthly > 0 && monthly < 280667,
      extra: extra,
      health: health,
      ltc: ltc,
      selfBase: selfBase,
      company: company,
      employerTotal: selfBase + company,
      extraMonth: extraMonth,
      annualExtra: annualExtra,
      selfMonthly: selfMonthly,
      annual: annual,
      effective: effective,
      extraApplied: extraMonth > 0,
      rates: { total: RATE, employee: EMP_RATE, ltc: LTC_RATE, ltcRatio: LTC_RATIO }
    };
  }

  /* 피부양자 자격 — 유지(ok) / 위험(warn) / 상실(lost) */
  function depend(input) {
    var o = input || {};
    var rel = o.rel || "parent";
    var income = Math.max(0, Number(o.income) || 0);
    var property = Math.max(0, Number(o.property) || 0);
    var business = !!o.business;
    var reasons = [];
    var level = "ok";

    function lost(msg) {
      reasons.push({ ok: false, text: msg });
      level = "lost";
    }
    function warn(msg) {
      reasons.push({ ok: null, text: msg });
      if (level !== "lost") level = "warn";
    }
    function pass(msg) {
      reasons.push({ ok: true, text: msg });
    }

    /* 소득 요건 */
    if (income > DEP_INCOME_MAX) {
      lost("연 소득 합계 " + Math.round(income / 10000) + "만원 — 2,000만원을 넘어 자격이 상실됩니다");
    } else if (income === DEP_INCOME_MAX) {
      pass("연 소득 2,000만원 — 한도와 같은 금액입니다. 1원만 넘으면 상실됩니다");
    } else if (income > DEP_INCOME_MAX - 2000000) {
      warn("연 소득 " + Math.round(income / 10000) + "만원 — 2,000만원에 가깝습니다. 1원만 넘어도 상실됩니다");
    } else {
      pass("연 소득 합계 " + Math.round(income / 10000) + "만원 — 2,000만원 이하");
    }

    /* 사업소득 요건 */
    if (business) {
      lost("사업소득이 연 500만원을 넘습니다 — 사업자등록이 없어도 주택임대소득이 있으면 상실됩니다");
    }

    /* 재산 요건 */
    if (rel === "sibling") {
      if (property > DEP_SIB_PROP) {
        lost("형제자매는 재산 과표 1억 8,000만원 이하만 인정됩니다 (" + Math.round(property / 100000000 * 10) / 10 + "억원)");
      } else {
        warn("형제자매는 재산 1.8억원 이하와 함께 65세 이상·30세 미만·장애인 요건을 모두 갖춰야 합니다");
      }
    } else if (property > DEP_PROP_UPPER) {
      lost("재산 과표 " + Math.round(property / 100000000 * 10) / 10 + "억원 — 9억원을 넘어 자격이 상실됩니다");
    } else if (property > DEP_PROP_MAX) {
      if (income > DEP_INCOME_STRICT) {
        lost("재산 과표 5.4억 초과~9억 구간은 연 소득 1,000만원 이하일 때만 유지됩니다 (현재 " + Math.round(income / 10000) + "만원)");
      } else {
        warn("재산 과표 " + Math.round(property / 100000000 * 10) / 10 + "억원 — 5.4억 초과~9억 구간이라 연 소득 1,000만원을 넘으면 바로 상실됩니다");
      }
    } else {
      pass("재산 과표 " + (property > 0 ? Math.round(property / 100000000 * 10) / 10 + "억원" : "0원") + " — 5.4억원 이하");
    }

    if (level === "ok") {
      pass("부양요건(배우자·직계존속·직계비속 등)도 함께 확인하세요");
    }

    return {
      level: level,
      label: level === "ok" ? "유지" : level === "warn" ? "위험" : "상실",
      reasons: reasons,
      limits: {
        income: DEP_INCOME_MAX,
        property: rel === "sibling" ? DEP_SIB_PROP : DEP_PROP_MAX,
        upper: DEP_PROP_UPPER
      }
    };
  }

  root.DotoriHealth = {
    calc: calc,
    depend: depend,
    floor10: floor10,
    RATE: RATE,
    EMP_RATE: EMP_RATE,
    LTC_RATE: LTC_RATE,
    LTC_RATIO: LTC_RATIO,
    EXTRA_FLOOR: EXTRA_FLOOR
  };
})(typeof window !== "undefined" ? window : this);
