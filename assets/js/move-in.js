/* ==========================================================================
   이사·입주 일정 코어 — 주민등록법 §16 · 주택임대차보호법 §3·§3의6·§6 · 부동산거래신고법 §6의2
   - 전입신고: 전입한 날부터 14일 이내 (위반 시 5만 원 이하 과태료)
   - 확정일자: 법정 기한 없음, 이사 당일에 받는 것이 안전 (수수료 500~600원)
   - 주택 임대차 신고: 보증금 6천만 원 초과 또는 월세 30만 원 초과면 계약일부터 30일 이내
   - 대항력은 인도 + 전입신고를 마친 다음 날 0시부터
   - 주거이전 우편물 전송: 전입신고 때 신청, 동일 권역 3개월 무료 / 다른 권역 7,000원
   DOM 의존 없음. 날짜 계산만 하므로 Node/브라우저 어디서든 같은 결과가 나옵니다.
   ========================================================================== */

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) root.DotoriMove = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var JUMIN_DAYS = 14;
  var REPORT_DAYS = 30;
  var REPORT_DEPOSIT = 60000000; /* 6천만 원 초과 */
  var REPORT_RENT = 300000; /* 월 30만 원 초과 */
  var POST_MONTHS = 3;
  var POST_FEE_SAME = 0;
  var POST_FEE_OTHER = 7000;

  var DAY = 86400000;

  function num(v) {
    var n = Number(String(v === undefined || v === null ? "" : v).replace(/[^0-9.-]/g, ""));
    return isFinite(n) ? n : 0;
  }

  /** "YYYY-MM-DD" → 해당 날짜의 UTC 자정 타임스탬프(일 단위 계산용) */
  function parseDate(value) {
    if (!value) return null;
    var m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    var t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isFinite(t) ? t : null;
  }

  function iso(ts) {
    if (ts === null || ts === undefined) return "";
    var d = new Date(ts);
    var mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    var dd = String(d.getUTCDate()).padStart(2, "0");
    return d.getUTCFullYear() + "-" + mm + "-" + dd;
  }

  /** ISO → "2026.12.22 (화)" — 좁은 결과 카드에서도 한 줄에 들어가는 형식 */
  function korean(ts) {
    if (ts === null || ts === undefined) return "";
    var d = new Date(ts);
    var days = ["일", "월", "화", "수", "목", "금", "토"];
    return (
      d.getUTCFullYear() + "." + (d.getUTCMonth() + 1) + "." + d.getUTCDate() + " (" +
      days[d.getUTCDay()] + ")"
    );
  }

  function addDays(ts, n) {
    return ts + n * DAY;
  }

  function addMonths(ts, n) {
    var d = new Date(ts);
    var y = d.getUTCFullYear();
    var m = d.getUTCMonth() + n;
    var day = d.getUTCDate();
    var first = Date.UTC(y, m, 1);
    var lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return first + (Math.min(day, lastDay) - 1) * DAY;
  }

  function diffDays(from, to) {
    if (from === null || to === null) return null;
    return Math.round((to - from) / DAY);
  }

  function todayStamp() {
    var now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  }

  /** 전입신고 의무는 임차·자가 모두 해당 — 임대차 신고만 임차(주택) 대상 */
  function reportRequired(deal, deposit, rent) {
    if (deal !== "rent") return false;
    return deposit > REPORT_DEPOSIT || rent > REPORT_RENT;
  }

  /**
   * @param {object} o
   *   moveDate / contractDate: "YYYY-MM-DD"
   *   deal: "rent" | "own"
   *   deposit: 보증금(원) · rent: 월세(원)
   *   region: "same" | "other" (시·도 기준)
   *   car, internet, gas, rental: 해당 항목 체크 여부
   *   today: "YYYY-MM-DD" (없으면 오늘)
   */
  function calc(o) {
    o = o || {};
    var move = parseDate(o.moveDate) || todayStamp();
    var contract = parseDate(o.contractDate) || addDays(move, -REPORT_DAYS);
    var deal = o.deal === "own" ? "own" : "rent";
    var deposit = Math.max(0, num(o.deposit));
    var rent = Math.max(0, num(o.rent));
    var region = o.region === "other" ? "other" : "same";
    var today = parseDate(o.today) || todayStamp();

    var jumin = addDays(move, JUMIN_DAYS);
    var report = addDays(contract, REPORT_DAYS);
    var postEnd = addMonths(move, POST_MONTHS);
    var needReport = reportRequired(deal, deposit, rent);

    var plan = [];
    function add(offsetDays, when, title, detail, tag, show) {
      if (show === false) return;
      plan.push({
        when: when,
        offset: offsetDays,
        date: addDays(move, offsetDays),
        title: title,
        detail: detail,
        tag: tag
      });
    }

    /* 이사 전 */
    add(-30, "D-30", "계약 갱신·해지 통지 확인", "만료 6~2개월 전까지 통지하지 않으면 같은 조건으로 2년 자동 갱신(주택임대차보호법 §6)됩니다. 문자·내용증명으로 남기세요.", "권장", deal === "rent");
    add(-28, "D-28", "이사업체 견적·예약", "성수기(2~3월·8~9월)는 4주 전에 마감되기도 합니다. 방문 견적 2~3곳을 비교하세요.", "권장");
    add(-24, "D-24", "인터넷·TV 이전 설치 예약", "통신사에 이전 설치를 예약합니다. 해지 후 신규 가입이 더 싼지도 함께 비교하세요.", "권장", o.internet !== false);
    add(
      -21,
      "D-21",
      "전기·수도·도시가스 이전 신청",
      o.gas === false
        ? "한전(123)과 관할 수도사업소에 명의 이전을 신청합니다. 이사 당일 검침값을 사진으로 남기세요."
        : "한전(123)·수도사업소에 명의 이전을, 도시가스사에 전출·전입을 신청합니다. 이사 당일 검침값을 사진으로 남기세요.",
      "권장"
    );
    add(-14, "D-14", "관리사무소·집주인에 이사일 통보", "엘리베이터 사용·주차·반입 시간을 미리 정하면 당일 분쟁이 줄어듭니다.", "권장");
    add(-10, "D-10", "퇴거 청소·폐기물 배출 신고", "청소 업체 예약과 대형폐기물 배출 신고(지자체)를 함께 처리하세요.", "권장");
    add(-7, "D-7", "주소 변경할 곳 목록 정리", "은행·카드·보험·통신·택배지·병원까지. 자동이체와 청구서를 한 번에 바꾸면 누락이 줄어듭니다.", "권장");

    /* 이사 당일 */
    add(0, "D-day", "계량기 검침·관리비 정산", "전기·수도·가스 검침값을 사진으로 남기고 기존 집 관리비를 정산합니다. 하자 사진도 이때 찍어 두세요.", "필수");
    add(0, "D-day", "전입신고 — 이사 당일 권장", "정부24 또는 주민센터. 계약서를 함께 내면 임대차 신고·확정일자까지 한 번에 처리됩니다.", "법정", true);
    add(0, "D-day", "확정일자 받기", "주민센터 600원(4장 초과 시 장당 100원 추가), 인터넷등기소 500원. 평일 16시 전에 접수해야 당일에 찍힙니다.", "권장", deal === "rent");
    add(0, "D-day", "우편물 전송 신청", "전입신고 때 함께 신청합니다. 같은 시·도는 3개월 무료, 다른 시·도는 7,000원입니다.", "권장");

    /* 이사 후 */
    add(1, "D+1", "자동차 등록 주소 변경 확인", "개인 차는 전입신고로 변경등록을 한 것으로 봅니다(자동차등록령 §22). 구청에 따로 갈 필요가 없고, 렌트·리스는 계약사에 알려 주세요.", "안내", o.car === true);
    add(JUMIN_DAYS, "D+14", "전입신고 법정 기한", "주민등록법 §16. 넘기면 지연 기간에 따라 5천~5만 원 과태료가 붙고, 대항력도 늦게 생깁니다.", "법정");
    add(diffDays(move, report), "계약+30일", "주택 임대차 신고", "보증금 6천만 원 초과 또는 월세 30만 원 초과 계약이면 계약일부터 30일 이내 신고(부동산거래신고법 §6의2). 전입신고 때 계약서를 내면 갈음됩니다.", "법정", needReport);
    add(diffDays(move, postEnd), "D+3개월", "우편물 전송 종료", "3개월이 지나면 이전 주소로 온 우편은 보낸 사람에게 반송됩니다. 남은 곳은 직접 주소를 알려 주세요.", "안내");

    plan.sort(function (a, b) {
      return a.date - b.date;
    });
    plan.forEach(function (item) {
      item.iso = iso(item.date);
      item.korean = korean(item.date);
      item.dday = diffDays(today, item.date);
      item.passed = item.dday < 0;
    });

    var next = null;
    for (var i = 0; i < plan.length; i += 1) {
      if (plan[i].dday >= 0) {
        next = plan[i];
        break;
      }
    }

    return {
      today: today,
      todayIso: iso(today),
      move: move,
      moveIso: iso(move),
      moveKorean: korean(move),
      contractIso: iso(contract),
      dday: diffDays(today, move),
      jumin: jumin,
      juminIso: iso(jumin),
      juminKorean: korean(jumin),
      juminLeft: diffDays(today, jumin),
      juminPassed: today > jumin,
      fixedIso: iso(move),
      report: report,
      reportIso: iso(report),
      reportKorean: korean(report),
      reportRequired: needReport,
      reportLeft: diffDays(today, report),
      reportPassed: needReport && today > report,
      reportBeforeMove: needReport && report < move,
      reportLabel:
        deal === "own"
          ? "해당 없음 (매매·자가)"
          : needReport
          ? korean(report)
          : "해당 없음 (신고 대상 아님)",
      postEnd: postEnd,
      postEndIso: iso(postEnd),
      postEndKorean: korean(postEnd),
      postFee: region === "other" ? POST_FEE_OTHER : POST_FEE_SAME,
      region: region,
      deal: deal,
      plan: plan,
      next: next,
      reportThreshold: { deposit: REPORT_DEPOSIT, rent: REPORT_RENT },
      juminDays: JUMIN_DAYS,
      reportDays: REPORT_DAYS
    };
  }

  function won(n) {
    return Math.round(n).toLocaleString("ko-KR") + "원";
  }

  function summary(r) {
    var lines = [];
    lines.push("[도토리랩] 이사 일정 정리");
    lines.push("· 이사일: " + r.moveKorean);
    lines.push(
      "· 전입신고 기한: " + r.juminKorean + " (이사일 +14일, 주민등록법 §16)" +
        (r.juminPassed ? " — 기한이 지났습니다" : "")
    );
    lines.push("· 확정일자: " + r.fixedIso + " (이사 당일 권장)");
    lines.push("· 임대차 신고: " + (r.reportRequired ? r.reportKorean + " 까지 (계약일 +30일)" : r.reportLabel));
    lines.push("· 우편물 전송: " + r.postEndKorean + " 까지 (" + (r.postFee ? won(r.postFee) : "동일 권역 3개월 무료") + ")");
    var overdue = [];
    if (r.juminPassed) overdue.push({ title: "전입신고 법정 기한", left: r.juminLeft });
    if (r.reportPassed) overdue.push({ title: "주택 임대차 신고 기한", left: r.reportLeft });
    overdue.sort(function (a, b) {
      return a.left - b.left;
    });
    if (overdue.length) {
      lines.push("· 가장 급한 마감: " + overdue[0].title + " (기한 지남 D+" + Math.abs(overdue[0].left) + ")");
    }
    if (r.next) {
      lines.push("· 다음 할 일: " + r.next.title + " (" + (r.next.dday === 0 ? "오늘" : "D-" + r.next.dday) + ")");
    }
    lines.push("· 대항력은 인도 + 전입신고를 마친 다음 날 0시부터 생깁니다.");
    return lines.join("\n");
  }

  return {
    calc: calc,
    korean: korean,
    iso: iso,
    addDays: addDays,
    diffDays: diffDays,
    reportRequired: reportRequired,
    summary: summary,
    CONST: {
      JUMIN_DAYS: JUMIN_DAYS,
      REPORT_DAYS: REPORT_DAYS,
      REPORT_DEPOSIT: REPORT_DEPOSIT,
      REPORT_RENT: REPORT_RENT,
      POST_MONTHS: POST_MONTHS
    }
  };
});
