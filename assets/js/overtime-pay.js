/* ==========================================================================
   연장·야간·휴일 가산수당 코어 — 근로기준법 §56 · 시행령 §6
   - 연장근로: 통상임금 50% 이상 가산 (월급제는 1.5배를 따로 지급)
   - 야간근로(22~06시): 50% 이상 가산, 연장·휴일과 겹치면 각각 더한다
   - 휴일근로: 8시간 이내 50%, 8시간 초과 100% 가산
   - 상시 5인 이상 사업장에만 적용 (시행령 별표 1 에 §56 이 없음)
   - 월 소정근로시간 = (주 소정근로 + 주휴) × 4.345 → 주 40시간이면 209시간
   DOM 의존 없음. Node/브라우저 어디서든 같은 함수를 씁니다.
   ========================================================================== */

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) root.DotoriOvertime = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* 365일 ÷ 7일 ÷ 12개월 = 4.345주 (한 달 평균 주 수) */
  var WEEK_FACTOR = 4.3452;
  /* 주 12시간 연장 한도 → 한 달 기준 (근로기준법 §53①) */
  var MONTH_EXT_LIMIT = 12 * WEEK_FACTOR;

  function num(v) {
    var n = Number(String(v === undefined || v === null ? "" : v).replace(/[^0-9.-]/g, ""));
    return isFinite(n) ? n : 0;
  }

  function clamp(n, min, max) {
    if (!isFinite(n)) n = min;
    return Math.min(Math.max(n, min), max);
  }

  /** 주휴시간 — 주 15시간 미만은 0, 그 외 주 소정근로 ÷ 5 (최대 8시간) */
  function weeklyHolidayHours(weekHours) {
    var w = clamp(num(weekHours), 0, 40);
    if (w < 15) return 0;
    return Math.min(8, w / 5);
  }

  /** 월 소정근로시간 — 주 40시간이면 (40+8)×4.345 = 209시간 */
  function monthHours(weekHours) {
    var w = clamp(num(weekHours), 1, 40);
    return Math.round((w + weeklyHolidayHours(w)) * WEEK_FACTOR);
  }

  /**
   * @param {object} o
   *   mode: "monthly" | "hourly"
   *   salary: 월 통상임금(원) — mode "monthly"
   *   hourly: 시급(원) — mode "hourly"
   *   weekHours: 1주 소정근로시간 (기본 40)
   *   size5: 상시 5인 이상 여부 (기본 true)
   *   ext: 이번 달 연장근로 시간
   *   nightExt: 연장근로 중 22~06시에 한 시간 (ext 이하)
   *   hol: 이번 달 휴일근로 시간 (1일 8시간 이내)
   *   holOver: 휴일근로 8시간 초과 시간
   *   nightHol: 휴일근로 중 22~06시에 한 시간
   *   nightReg: 소정근로시간 내 야간근로 시간 (야간 전담·교대 근무)
   */
  function calc(o) {
    o = o || {};
    var mode = o.mode === "hourly" ? "hourly" : "monthly";
    var weekHours = clamp(num(o.weekHours === undefined ? 40 : o.weekHours), 1, 40);
    var mh = monthHours(weekHours);
    var size5 = o.size5 !== false;

    var hourly =
      mode === "hourly" ? Math.max(0, num(o.hourly)) : mh > 0 ? Math.max(0, num(o.salary)) / mh : 0;

    var ext = Math.max(0, num(o.ext));
    var hol = Math.max(0, num(o.hol));
    var holOver = Math.max(0, num(o.holOver));
    var nightExt = clamp(num(o.nightExt), 0, ext);
    var nightHol = clamp(num(o.nightHol), 0, hol + holOver);
    var nightReg = Math.max(0, num(o.nightReg));

    /* 1.0배분(기본 임금)과 가산분(0.5·1.0)을 나눠 계산한다 */
    var extBase = ext * hourly;
    var holBase = (hol + holOver) * hourly;

    var extPay = size5 ? extBase * 1.5 : extBase;
    var holPay = size5 ? hol * hourly * 1.5 + holOver * hourly * 2 : holBase;
    var nightPay = size5 ? (nightExt + nightHol + nightReg) * hourly * 0.5 : 0;

    var extPayOut = Math.floor(extPay);
    var holPayOut = Math.floor(holPay);
    var nightPayOut = Math.floor(nightPay);
    var total = extPayOut + holPayOut + nightPayOut;

    var baseTotal = Math.floor(extBase + holBase);
    var premium = Math.max(0, total - baseTotal);

    var hoursTotal = ext + hol + holOver + nightReg;

    return {
      mode: mode,
      size5: size5,
      weekHours: weekHours,
      weeklyHoliday: weeklyHolidayHours(weekHours),
      monthHours: mh,
      salary: mode === "monthly" ? Math.max(0, num(o.salary)) : Math.round(hourly * mh),
      hourly: hourly,
      hourlyOut: Math.round(hourly),
      ext: ext,
      hol: hol,
      holOver: holOver,
      nightExt: nightExt,
      nightHol: nightHol,
      nightReg: nightReg,
      hoursTotal: hoursTotal,
      extPay: extPayOut,
      holPay: holPayOut,
      nightPay: nightPayOut,
      baseTotal: baseTotal,
      premium: premium,
      total: total,
      /* 연장 1시간·휴일 1시간 단가 (가산 포함) */
      extUnit: Math.floor(hourly * (size5 ? 1.5 : 1)),
      holUnit: Math.floor(hourly * (size5 ? 1.5 : 1)),
      holOverUnit: Math.floor(hourly * (size5 ? 2 : 1)),
      nightUnit: Math.floor(hourly * 0.5),
      overLimit: size5 && ext > MONTH_EXT_LIMIT + 1e-9,
      monthExtLimit: MONTH_EXT_LIMIT
    };
  }

  /** 근로 유형별 1시간 단가 — 통상시급 기준 */
  function rateTable(hourly, size5) {
    var h = Math.max(0, num(hourly));
    var f = size5 === false ? 0 : 1;
    var rows = [
      ["연장근로 (1일 8시간·주 40시간 초과)", size5 === false ? 1 : 1.5, "소정근로일을 넘겨 일한 시간"],
      ["야간근로만 (22~06시, 소정근로 내)", size5 === false ? 0 : 0.5, "야간 전담·교대 근무"],
      ["연장 + 야간 (22~06시에 한 연장)", size5 === false ? 1 : 2, "가산 두 개가 겹칩니다"],
      ["휴일근로 8시간 이내", size5 === false ? 1 : 1.5, "주휴일·공휴일 근무"],
      ["휴일근로 8시간 초과", size5 === false ? 1 : 2, "8시간을 넘긴 시간부터"],
      ["휴일 8시간 이내 + 야간", size5 === false ? 1 : 2, "휴일 가산 1.5 + 야간 0.5"],
      ["휴일 8시간 초과 + 야간", size5 === false ? 1 : 2.5, "휴일 2.0 + 야간 0.5"]
    ];
    return rows.map(function (r) {
      return {
        name: r[0],
        mult: r[1],
        unit: Math.floor(h * r[1]),
        note: r[2]
      };
    });
  }

  function won(n) {
    return Math.round(n).toLocaleString("ko-KR") + "원";
  }

  function summary(r) {
    var lines = [];
    lines.push("[도토리랩] 연장·야간·휴일 가산수당 계산");
    lines.push("· 통상시급: " + won(r.hourlyOut) + " (월 소정근로 " + r.monthHours + "시간 기준)");
    lines.push("· 사업장: 상시 5인 " + (r.size5 ? "이상 — 가산 적용" : "미만 — 가산 없음"));
    lines.push("· 연장 " + r.ext + "시간" + (r.nightExt > 0 ? " (야간 " + r.nightExt + "시간)" : ""));
    lines.push("· 휴일 " + (r.hol + r.holOver) + "시간" + (r.holOver > 0 ? " (8시간 초과 " + r.holOver + "시간)" : ""));
    if (r.nightReg > 0) lines.push("· 소정근로 내 야간 " + r.nightReg + "시간");
    lines.push("· 연장근로수당: " + won(r.extPay));
    lines.push("· 휴일근로수당: " + won(r.holPay));
    lines.push("· 야간 가산: " + won(r.nightPay));
    lines.push("· 세전 추가 지급액: " + won(r.total));
    lines.push("  (그중 가산금 " + won(r.premium) + " — 기본 임금 " + won(r.baseTotal) + " 별도)");
    lines.push("· 근로기준법 §56 기준. 회사 규정·취업규칙이 더 유리하면 그쪽이 우선합니다.");
    return lines.join("\n");
  }

  return {
    calc: calc,
    monthHours: monthHours,
    weeklyHolidayHours: weeklyHolidayHours,
    rateTable: rateTable,
    summary: summary,
    WEEK_FACTOR: WEEK_FACTOR,
    MONTH_EXT_LIMIT: MONTH_EXT_LIMIT
  };
});
