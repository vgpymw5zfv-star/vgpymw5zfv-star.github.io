/* ==========================================================================
   증여세 계산 — 관계별 공제 · 10년 합산 · 누진세율 · 신고세액공제
   근거(2026년 12월 기준, 상속세 및 증여세법):
     - 제53조 증여재산공제: 배우자 6억 / 직계존속 5천만(미성년 2천만)
       / 직계비속 5천만 / 기타친족 1천만 (10년 합산 한도)
     - 제53조의2 혼인·출산 증여재산공제: 직계존속, 혼인일 전후 2년·출생일부터 2년,
       2024.1.1 이후 증여분 1억(평생 1회)
     - 제47조② 10년 내 동일인 증여재산가액 합계 1천만원 이상이면 합산
       (증여자가 직계존속이면 그 배우자 포함)
     - 제56조 세율 10~50% 5구간 초과누진, 제55조② 과세표준 50만원 미만은 부과하지 않음
     - 제69조② 기한 내 신고 시 산출세액의 3% 신고세액공제
   세대생략 할증(제57조)·채무 인수·감정평가수수료·분납은 반영하지 않는다.
   ========================================================================== */
(function (root) {
  "use strict";

  var BRACKETS = [
    { upTo: 100000000, rate: 0.1, cut: 0, label: "1억원 이하 10%" },
    { upTo: 500000000, rate: 0.2, cut: 10000000, label: "1억~5억 20%" },
    { upTo: 1000000000, rate: 0.3, cut: 60000000, label: "5억~10억 30%" },
    { upTo: 3000000000, rate: 0.4, cut: 160000000, label: "10억~30억 40%" },
    { upTo: Infinity, rate: 0.5, cut: 460000000, label: "30억 초과 50%" }
  ];

  var RELATIONS = {
    spouse: { limit: 600000000, label: "배우자", marriage: false },
    parent: { limit: 50000000, label: "직계존속", marriage: true },
    parent_minor: { limit: 20000000, label: "직계존속 (미성년 수증자)", marriage: true },
    child: { limit: 50000000, label: "직계비속", marriage: false },
    kin: { limit: 10000000, label: "기타 친족 (4촌 이내 혈족·3촌 이내 인척)", marriage: false },
    none: { limit: 0, label: "그 외", marriage: false }
  };

  var PRIOR_FLOOR = 10000000; // 합산 기준 1천만원
  var MARRIAGE_LIMIT = 100000000;
  var MIN_TAXABLE = 500000; // 과세표준 50만원 미만 부과 제외

  function floor10(n) {
    if (!isFinite(n) || n <= 0) return 0;
    return Math.floor(n / 10) * 10;
  }

  function bracketOf(taxBase) {
    for (var i = 0; i < BRACKETS.length; i += 1) {
      if (taxBase <= BRACKETS[i].upTo) return BRACKETS[i];
    }
    return BRACKETS[BRACKETS.length - 1];
  }

  function taxOf(taxBase) {
    if (!(taxBase > 0) || taxBase < MIN_TAXABLE) {
      return { gross: 0, bracket: bracketOf(Math.max(0, taxBase)), exempt: taxBase > 0 && taxBase < MIN_TAXABLE };
    }
    var b = bracketOf(taxBase);
    return {
      gross: Math.max(0, Math.floor(taxBase * b.rate - b.cut)),
      bracket: b,
      exempt: false
    };
  }

  function calc(input) {
    var o = input || {};
    var amount = Math.max(0, Number(o.amount) || 0);
    var priorInput = Math.max(0, Number(o.prior) || 0);
    var relKey = RELATIONS[o.rel] ? o.rel : "parent";
    var rel = RELATIONS[relKey];
    var marriageOn = !!o.marriage && rel.marriage;

    var prior = priorInput >= PRIOR_FLOOR ? priorInput : 0;
    var base = amount + prior;
    var deductionLimit = rel.limit + (marriageOn ? MARRIAGE_LIMIT : 0);
    var deduction = Math.min(deductionLimit, base);
    var taxedPrior = Math.min(prior, deduction);
    var taxBase = Math.max(0, base - deduction);
    var t = taxOf(taxBase);
    var credit = o.file === false ? 0 : Math.floor(t.gross * 0.03);
    var net = Math.max(0, t.gross - credit);

    /* 이번 증여분만의 세액 — 기존 증여분 산출세액을 빼서 계산 */
    var priorBase = Math.max(0, prior - deduction);
    var priorTax = taxOf(priorBase);
    var priorCredit = o.file === false ? 0 : Math.floor(priorTax.gross * 0.03);
    var priorNet = Math.max(0, priorTax.gross - priorCredit);
    var currentNet = Math.max(0, net - priorNet);

    return {
      rel: relKey,
      relLabel: rel.label,
      amount: amount,
      prior: prior,
      priorIgnored: priorInput > 0 && priorInput < PRIOR_FLOOR,
      priorInput: priorInput,
      base: base,
      deductionLimit: deductionLimit,
      deduction: deduction,
      marriageOn: marriageOn,
      marriageUsed: marriageOn ? Math.min(MARRIAGE_LIMIT, Math.max(0, base - rel.limit)) : 0,
      basicUsed: Math.min(rel.limit, base),
      taxedPrior: taxedPrior,
      taxBase: taxBase,
      gross: t.gross,
      bracket: t.bracket,
      credit: credit,
      net: net,
      priorNet: priorNet,
      currentNet: prior > 0 ? currentNet : net,
      exempt: t.exempt,
      effective: amount > 0 ? (net / amount) * 100 : 0,
      rate: t.gross > 0 && taxBase > 0 ? (t.gross / taxBase) * 100 : 0
    };
  }

  root.DotoriGift = {
    calc: calc,
    taxOf: taxOf,
    bracketOf: bracketOf,
    BRACKETS: BRACKETS,
    RELATIONS: RELATIONS,
    MARRIAGE_LIMIT: MARRIAGE_LIMIT,
    MIN_TAXABLE: MIN_TAXABLE,
    floor10: floor10
  };
})(typeof window !== "undefined" ? window : this);
