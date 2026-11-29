/* ==========================================================================
   부동산 중개보수(복비) 코어 — 공인중개사법 시행규칙 §20·별표1·별표2
   - 주택 매매·교환 / 임대차 상한요율과 한도액 (2021.10.19 신설, 현행)
   - 주거용 오피스텔(전용 85㎡ 이하 + 전용 부엌·화장실·목욕시설) 매매 0.5%·임대 0.4%
   - 그 밖의 오피스텔·상가·토지 0.9% 이내 협의
   - 월세 거래금액 = 보증금 + 월차임 × 100 (5천만 원 미만이면 × 70)
   DOM 의존 없음. Node/브라우저 어디서든 같은 함수를 씁니다.
   ========================================================================== */

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) root.DotoriBroker = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* 주택 매매·교환 상한요율 (시행규칙 별표 1) */
  var HOUSE_SALE = [
    { under: 50000000, rate: 0.006, cap: 250000 },
    { under: 200000000, rate: 0.005, cap: 800000 },
    { under: 900000000, rate: 0.004, cap: null },
    { under: 1200000000, rate: 0.005, cap: null },
    { under: 1500000000, rate: 0.006, cap: null },
    { under: Infinity, rate: 0.007, cap: null }
  ];

  /* 주택 임대차(전세·월세) 상한요율 (시행규칙 별표 1) */
  var HOUSE_RENT = [
    { under: 50000000, rate: 0.005, cap: 200000 },
    { under: 100000000, rate: 0.004, cap: 300000 },
    { under: 600000000, rate: 0.003, cap: null },
    { under: 1200000000, rate: 0.004, cap: null },
    { under: 1500000000, rate: 0.005, cap: null },
    { under: Infinity, rate: 0.006, cap: null }
  ];

  /* 주거용 오피스텔 (시행규칙 별표 2) */
  var OFFICE = { sale: 0.005, rent: 0.004 };

  /* 주택 외(그 밖의 오피스텔·상가·토지) — 1천분의 9 이내 협의 */
  var OTHER = 0.009;

  var VAT_RATE = 0.1;

  function num(v) {
    var n = Number(String(v === undefined || v === null ? "" : v).replace(/[^0-9.-]/g, ""));
    return isFinite(n) ? n : 0;
  }

  /** 임대차 거래금액 — 보증금 + 월차임 × 100, 5천만 원 미만이면 × 70으로 다시 */
  function rentAmount(deposit, monthly) {
    var d = Math.max(0, num(deposit));
    var m = Math.max(0, num(monthly));
    if (m === 0) return { amount: d, method: "deposit" };
    var first = d + m * 100;
    if (first < 50000000) {
      return { amount: d + m * 70, method: "monthly70", first: first };
    }
    return { amount: first, method: "monthly100", first: first };
  }

  function tierOf(table, amount) {
    for (var i = 0; i < table.length; i += 1) {
      if (amount < table[i].under) return { tier: table[i], index: i };
    }
    return { tier: table[table.length - 1], index: table.length - 1 };
  }

  /**
   * @param {object} o
   *   kind: "house" | "office" | "other"
   *   deal: "sale" | "jeonse" | "wolse"
   *   price, deposit, monthly: 숫자(원)
   *   customRate: 협의 요율(%) — 비우면 상한요율
   *   vat: 일반과세자 부가세 10% 포함 여부
   */
  function calc(o) {
    o = o || {};
    var kind = o.kind || "house";
    var deal = o.deal || "sale";
    var rent = deal !== "sale";

    var amountInfo =
      deal === "sale"
        ? { amount: Math.max(0, num(o.price)), method: "price" }
        : rentAmount(o.deposit, deal === "wolse" ? o.monthly : 0);

    var amount = Math.max(0, amountInfo.amount);

    var table = null;
    var tableRate;
    var cap = null;
    var tableLabel = "";

    if (kind === "house") {
      table = rent ? HOUSE_RENT : HOUSE_SALE;
      var t = tierOf(table, amount);
      tableRate = t.tier.rate;
      cap = t.tier.cap;
      tableLabel = rent ? "주택 임대차" : "주택 매매·교환";
    } else if (kind === "office") {
      tableRate = rent ? OFFICE.rent : OFFICE.sale;
      tableLabel = "주거용 오피스텔";
    } else {
      tableRate = OTHER;
      tableLabel = "상가·토지 등 주택 외";
      cap = null;
    }

    /* 상한액(부가세 별도) */
    var limitFee = Math.floor(amount * tableRate);
    if (cap !== null && limitFee > cap) limitFee = cap;

    /* 협의 요율이 있으면 그 요율로 계산하되 상한을 넘지 못한다 */
    var customPct = o.customRate === "" || o.customRate === undefined || o.customRate === null
      ? null
      : num(o.customRate);
    var appliedRate = tableRate;
    var overRate = false;
    var fee = limitFee;
    var capped = cap !== null && Math.floor(amount * tableRate) > cap;

    if (customPct !== null && customPct >= 0) {
      appliedRate = customPct / 100;
      overRate = appliedRate > tableRate + 1e-12;
      var raw = Math.floor(amount * appliedRate);
      fee = raw;
      capped = false;
      if (cap !== null && fee > cap) {
        fee = cap;
        capped = true;
      }
      if (overRate) {
        /* 상한을 넘긴 요율은 받을 수 없으므로 상한액으로 되돌려 보여 준다 */
        fee = limitFee;
        appliedRate = tableRate;
      }
    }

    var vat = o.vat === false ? 0 : Math.floor(fee * VAT_RATE);
    var total = fee + vat;

    return {
      kind: kind,
      deal: deal,
      kindLabel: kind === "house" ? "주택" : kind === "office" ? "주거용 오피스텔" : "상가·토지",
      dealLabel: deal === "sale" ? "매매·교환" : deal === "jeonse" ? "전세" : "월세",
      tableLabel: tableLabel,
      amount: amount,
      amountMethod: amountInfo.method,
      amountFirst: amountInfo.first || null,
      tableRate: tableRate,
      appliedRate: appliedRate,
      tableRatePct: +(tableRate * 100).toFixed(3),
      appliedRatePct: +(appliedRate * 100).toFixed(3),
      cap: cap,
      limitFee: limitFee,
      fee: fee,
      customRate: customPct,
      overRate: overRate,
      capped: capped,
      vat: vat,
      total: total,
      vatIncluded: o.vat !== false
    };
  }

  function won(n) {
    return Math.round(n).toLocaleString("ko-KR") + "원";
  }

  function summary(r) {
    var lines = [];
    lines.push("[도토리랩] 중개보수(복비) 계산");
    lines.push("· 거래: " + r.kindLabel + " " + r.dealLabel);
    lines.push("· 거래금액: " + won(r.amount));
    if (r.amountMethod === "monthly100") {
      lines.push("  (보증금 + 월세×100)");
    } else if (r.amountMethod === "monthly70") {
      lines.push("  (보증금 + 월세×70, 5천만 원 미만)");
    }
    lines.push(
      "· 상한요율: " + r.tableRatePct + "%" + (r.cap ? " (한도 " + won(r.cap) + ")" : "")
    );
    if (r.customRate !== null && !r.overRate) {
      lines.push("· 협의 요율: " + r.appliedRatePct + "%");
    }
    lines.push("· 중개보수 상한: " + won(r.fee) + " (부가세 별도)");
    if (r.vat > 0) {
      lines.push("· 부가세 10%: " + won(r.vat));
      lines.push("· 총 지급액: " + won(r.total));
    } else {
      lines.push("· 부가세 없음(간이과세·면세) · 총 지급액 " + won(r.total));
    }
    lines.push("· 매도·매수(임대·임차) 각각 한쪽 기준 금액입니다.");
    return lines.join("\n");
  }

  return {
    calc: calc,
    rentAmount: rentAmount,
    summary: summary,
    TABLE: { HOUSE_SALE: HOUSE_SALE, HOUSE_RENT: HOUSE_RENT, OFFICE: OFFICE, OTHER: OTHER },
    VAT_RATE: VAT_RATE
  };
});
