/* ==========================================================================
   도토리랩 — 중고거래 안전 점검 코어
   확인 항목(가점)과 위험 신호(감점)를 합쳐 100점 만점 안전 점수를 낸다.
   치명 신호(선입금 요구·가짜 안전결제 링크·계좌 명의 불일치)가 있으면 등급은 '위험'.
   점수는 이 페이지의 자체 기준이며, 공식 기관의 판정이 아니다.
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) root.DotoriUsedMarket = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* 확인 항목 가중치 — 합계 37점 */
  var WEIGHTS = {
    "um-a1": 3,
    "um-a2": 2,
    "um-a3": 3,
    "um-a4": 2,
    "um-a5": 3,
    "um-b1": 3,
    "um-b2": 2,
    "um-b3": 3,
    "um-b4": 3,
    "um-c1": 2,
    "um-c2": 3,
    "um-c3": 3,
    "um-c4": 2,
    "um-c5": 1,
    "um-c6": 2
  };

  var RISKS = {
    "um-r1": { pen: 12, label: "시세보다 30% 넘게 싼 가격이었다" },
    "um-r2": { pen: 12, label: "선입금·예약금을 먼저 요구했다", critical: true },
    "um-r3": { pen: 12, label: "안전결제라며 링크를 문자·메신저로 보내왔다", critical: true },
    "um-r4": { pen: 12, label: "계좌 예금주 이름이 대화 상대와 다르다", critical: true },
    "um-r5": { pen: 12, label: "직거래를 거부하고 택배만 고집했다" },
    "um-r6": { pen: 12, label: "결제를 재촉하거나 연락이 자주 끊겼다" }
  };

  var TOTAL = 37;

  var ADVICE = {
    "buyer|direct": "사람이 많은 공공장소에서 물건 상태를 직접 확인한 뒤, 그 자리에서 송금하세요.",
    "buyer|delivery": "플랫폼 안전결제로 결제하고, 받은 링크는 주소를 직접 확인한 뒤 열지 마세요.",
    "seller|direct": "입금이 확인되기 전에는 물건을 넘기지 말고, 만남 장소와 시간을 기록해 두세요.",
    "seller|delivery": "송금 확인 후 발송하고 운송장 번호를 남기세요. 수령 확인 뒤 정산되는 안전결제가 안전합니다."
  };

  function compute(o) {
    o = o || {};
    var checked = o.checked || [];
    var on = {};
    checked.forEach(function (id) {
      on[id] = true;
    });

    var got = 0;
    var done = 0;
    var remain = [];
    Object.keys(WEIGHTS).forEach(function (id) {
      if (on[id]) {
        got += WEIGHTS[id];
        done += 1;
      } else {
        remain.push(id);
      }
    });

    var riskIds = Object.keys(RISKS).filter(function (id) {
      return on[id];
    });
    var critical = riskIds.filter(function (id) {
      return RISKS[id].critical;
    });
    var rating = riskIds.reduce(function (sum, id) {
      return sum + RISKS[id].pen;
    }, 0);

    var answered = done > 0 || riskIds.length > 0;
    var raw = done > 0 ? Math.round((got / TOTAL) * 100) - rating : -rating;
    var score = Math.max(0, Math.min(100, raw));

    var grade = "위험";
    if (critical.length === 0) {
      if (score >= 85) grade = "안전";
      else if (score >= 60) grade = "주의";
      /* 위험 신호 없이 확인만 덜 된 상태는 '위험'이 아니라 '확인 필요' */
      else if (riskIds.length === 0) grade = "확인 필요";
    }

    var key = (o.role === "seller" ? "seller" : "buyer") + "|" + (o.method === "delivery" ? "delivery" : "direct");

    return {
      answered: answered,
      score: score,
      raw: raw,
      grade: grade,
      done: done,
      total: Object.keys(WEIGHTS).length,
      remain: remain.length,
      riskIds: riskIds,
      riskLabels: riskIds.map(function (id) {
        return RISKS[id].label + (RISKS[id].critical ? " (치명)" : "");
      }),
      criticalLabels: critical.map(function (id) {
        return RISKS[id].label;
      }),
      advice: ADVICE[key]
    };
  }

  /** 결과 줄과 카톡 문구에 쓰는 한 줄 요약 */
  function summary(r) {
    if (!r || !r.answered) return "";
    return (
      "안전 점수 " + r.score + "점 · " + r.grade + " (확인 " + r.done + "/" + r.total +
      " · 위험 신호 " + r.riskIds.length + "개)"
    );
  }

  return {
    WEIGHTS: WEIGHTS,
    RISKS: RISKS,
    TOTAL: TOTAL,
    ADVICE: ADVICE,
    compute: compute,
    summary: summary
  };
});
