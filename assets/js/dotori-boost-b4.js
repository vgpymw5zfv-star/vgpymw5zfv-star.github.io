/* ==========================================================================
   도토리랩 — 배치 4: 생활·구독 8종 + 문서·일정 5종 고도화 (K0·K2·K3·K4·K9)

   electricity · heating · subscription-audit · unit-price · dutch-pay ·
   ai-cost · transit · car-cost
   text-counter · dday · msg-template · career · amount-korean

   각 도구의 계산 코어(window.DotoriElec 등)를 그대로 쓰고, 그 위에
   ① 산출 근거(공식→대입→결과) ② 차트 2종 ③ A/B 비교 ④ 조건분기 인사이트
   ⑤ 등급 배지 ⑥ 중립 차이 한 줄 ⑦ 실전 예시 표 ⑧ 도구 간 값 이어받기 를 그린다.
   배치 1·2(dotori-boost.js)와 같은 DOM 규약(data-boost-*)을 쓴다. 페이지마다
   자기 slug 의 설정만 실행하므로 두 파일이 같은 페이지에 실려도 한 번만 그린다.
   ========================================================================== */
(function (root) {
  "use strict";

  var doc = root.document;
  var K = root.DotoriKit;
  var V = root.DotoriViz;

  function $(sel, ctx) {
    return (ctx || doc).querySelector(sel);
  }
  function $all(sel, ctx) {
    return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel));
  }
  function el(id) {
    return doc.getElementById(id);
  }
  function slugOf() {
    return (doc.body && doc.body.getAttribute("data-slug")) || "";
  }

  /* ---------------- 입력 읽기 ---------------- */

  function num(id) {
    var node = el(id);
    if (!node) return null;
    var raw = String(node.value === undefined ? "" : node.value).replace(/[,\s원만억%개월년세]/g, "");
    if (raw === "" || raw === "-" || raw === ".") return null;
    var n = Number(raw);
    return isFinite(n) ? n : null;
  }
  function pick(id, fallback) {
    var v = num(id);
    return v === null ? fallback : v;
  }
  function man(id) {
    var v = num(id);
    return v === null ? null : v * 10000;
  }
  function segIn(group, fallback) {
    if (!group) return fallback;
    var b = group.querySelector('button[data-value][aria-pressed="true"]');
    return b ? b.getAttribute("data-value") : fallback;
  }
  function seg(sel, fallback) {
    return segIn($(sel), fallback);
  }
  function chip(barSel, attr, fallback) {
    var bar = $(barSel);
    if (!bar) return fallback;
    var b = bar.querySelector("button[aria-pressed=\"true\"]");
    return b ? b.getAttribute(attr) : fallback;
  }
  function checked(id) {
    var node = el(id);
    return !!(node && node.checked);
  }
  function radio(name) {
    var r = doc.querySelector('input[name="' + name + '"]:checked');
    return r ? r.value : null;
  }
  function text(id) {
    var node = el(id);
    return node ? String(node.value || "") : "";
  }

  /* ---------------- 표기 ---------------- */

  function comma(n) {
    var v = typeof n === "number" && isFinite(n) ? n : 0;
    return Math.round(v).toLocaleString("ko-KR");
  }
  function won(n) {
    return comma(n) + "원";
  }
  function wonMan(n) {
    /* 원 → "148만 5,000원" (1만원 미만은 원 단위) */
    var v = Math.round(n);
    var abs = Math.abs(v);
    if (abs < 10000) return comma(v) + "원";
    var m = Math.floor(abs / 10000);
    var rest = abs % 10000;
    return (v < 0 ? "-" : "") + comma(m) + "만" + (rest ? " " + comma(rest) + "원" : "원");
  }
  function pct1(x) {
    if (!isFinite(x)) return "0";
    return (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, "");
  }
  function round1(x) {
    return Math.round(x * 10) / 10;
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /* ---------------- 결과 렌더 ---------------- */

  /* A/B 표의 '차이' 칸 — 명시된 값이 없거나 부호가 빠졌으면 두 값을 같은 단위로 읽어 계산한다 */
  function abParse(v) {
    var m = String(v == null ? "" : v).trim().match(/^([+\-\u2212]?)\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(\uC6D0|%|\uC790|\uAC1C|\uD68C|\uC77C|\uC2DC\uAC04|\uAC1C\uC6D4|\uB144|B|\u33A1|kg|\uC810|\uBA85|\uAC74)?$/);
    if (!m) return null;
    var n = parseFloat(m[2].replace(/,/g, ""));
    if (m[1] === "-" || m[1] === "\u2212") n = -n;
    return { n: n, unit: m[3] || "", decimal: m[2].indexOf(".") >= 0 };
  }
  function abAutoDiff(row) {
    var out = abAutoDiffRaw(row);
    /* 0원 차이는 방향(증가/감소)이 없는 값이라 '동일'로 보여 준다 */
    if (/^[+\-\u2212]?\s*0(?:[.,]0+)?\s*(?:[^0-9.]|$)/.test(out)) return "\uB3D9\uC77C";
    return out;
  }
  function abAutoDiffRaw(row) {
    var given = row.diff && row.diff !== "\u2014" && row.diff !== "-" ? String(row.diff) : "";
    var a = String(row.a == null ? "" : row.a).trim();
    var b = String(row.b == null ? "" : row.b).trim();
    var pa = abParse(a), pb = abParse(b);
    var d = null;
    if (pa && pb && pa.unit === pb.unit) d = pb.n - pa.n;
    if (given) {
      /* 값은 있는데 부호가 빠진 경우(예: '178,431원')에만 방향을 붙인다 */
      if (d !== null && !/^[+\-\u2212]/.test(given) && /^[0-9]/.test(given) && Math.abs(d) > 1e-9) {
        return (d > 0 ? "+" : "\u2212") + given;
      }
      return given;
    }
    if (!a || !b) return "";
    if (a === b) return "\uB3D9\uC77C";
    if (d === null) return "";
    if (Math.abs(d) < 1e-9) return "\uB3D9\uC77C";
    var decimal = (pa && pa.decimal) || (pb && pb.decimal);
    var num = decimal ? Math.round(Math.abs(d) * 10) / 10 : Math.round(Math.abs(d));
    var txt = (decimal ? num.toFixed(1) : String(num)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (d > 0 ? "+" : "\u2212") + txt + (pa ? pa.unit : "");
  }

  /* '차이' 칸의 부호(+/−)를 화면 낭독기용 말로 바꾼다 — sr-only 로 붙는다 */
  function abDiffSr(text) {
    if (!text || text === "\u2014" || text === "-") return "";
    var c = String(text).charAt(0);
    if (c === "+") return " \uC99D\uAC00";
    if (c === "-" || c === "\u2212") return " \uAC10\uC18C";
    if (text === "\uB3D9\uC77C") return "";
    return "";
  }

  function renderAb(res) {
    var host = $("[data-boost-ab]");
    if (!host) return;
    var ab = res.ab;
    if (!ab || !ab.rows || !ab.rows.length) {
      host.innerHTML = "";
      host.hidden = true;
      return;
    }
    host.hidden = false;
    var heads = ab.heads || ["A · 현재", "B · 바꾸면"];
    var html = "";
    if (ab.switchLabel) {
      html += '<p class="ab-switch"><span class="ab-switch__label">' + esc(ab.switchLabel) + "</span></p>";
    }
    html += '<table class="ab-table"><caption class="sr-only">' + esc(ab.caption || "A와 B 비교") + "</caption>";
    html += '<thead><tr><th scope="col">' + esc(ab.rowHead || "구분") + "</th>";
    html += "<th scope=\"col\">" + esc(heads[0]) + "</th>";
    html += "<th scope=\"col\">" + esc(heads[1]) + "</th>";
    html += "<th scope=\"col\">차이</th></tr></thead><tbody>";
    ab.rows.forEach(function (row) {
      html += '<tr><th scope="row">' + esc(row.label) + "</th>";
      html += '<td data-label="' + esc(heads[0]) + '">' + esc(row.a) + "</td>";
      html += '<td data-label="' + esc(heads[1]) + '">' + esc(row.b) + "</td>";
      var diffText = abAutoDiff(row);
      var srDiff = abDiffSr(diffText);
      html += '<td data-label="차이" class="' + (diffText ? "is-diff" : "") + '">' + esc(diffText || "—") +
        (srDiff ? '<span class="sr-only">' + srDiff + "</span>" : "") + "</td></tr>";
    });
    html += "</tbody></table>";
    if (ab.note) html += '<p class="ab-note">' + esc(ab.note) + "</p>";
    host.innerHTML = html;
  }

  function renderGrade(res) {
    var host = $("[data-boost-grade]");
    if (!host) return;
    var g = res.grade;
    if (!g) {
      host.innerHTML = "";
      host.hidden = true;
      return;
    }
    host.hidden = false;
    host.setAttribute("data-tone", g.tone || "info");
    host.innerHTML =
      '<span class="grade__badge">' + esc(g.grade) + "</span>" +
      '<span class="grade__body"><span class="grade__label">' + g.label + "</span>" +
      (g.note ? '<span class="grade__note">' + g.note + "</span>" : "") +
      "</span>";
  }

  function renderLoss(res) {
    var host = $("[data-boost-loss]");
    if (!host) return;
    if (!res.loss) {
      host.innerHTML = "";
      host.hidden = true;
      return;
    }
    host.hidden = false;
    host.innerHTML = '<p class="loss-line">' + res.loss + "</p>";
  }

  function renderInsights(res) {
    var host = $("[data-boost-insight]");
    if (!host) return;
    var list = res.insights || [];
    if (!list.length) {
      host.innerHTML = "";
      host.hidden = true;
      return;
    }
    host.hidden = false;
    host.innerHTML =
      '<ul class="insight-list">' +
      list
        .map(function (it) {
          var tone = typeof it === "string" ? "info" : it.tone || "info";
          var body = typeof it === "string" ? it : it.text;
          return '<li data-tone="' + tone + '">' + body + "</li>";
        })
        .join("") +
      "</ul>";
  }

  function renderExamples(res) {
    var host = $("[data-boost-examples]");
    if (!host) return;
    var ex = res.examples;
    var section = host.closest ? host.closest("section") : null;
    if (!ex) {
      host.innerHTML = "";
      host.hidden = true;
      if (section) section.hidden = true;
      return;
    }
    host.hidden = false;
    if (section) section.hidden = false;
    var html =
      '<div class="table-wrap"><table class="data table--stack"><caption>' +
      esc(ex.caption || "실전 예시") +
      "</caption><thead><tr>";
    ex.head.forEach(function (h) {
      html += '<th scope="col">' + esc(h) + "</th>";
    });
    html += "</tr></thead><tbody>";
    ex.rows.forEach(function (row) {
      html += '<tr><th scope="row">' + esc(row[0]) + "</th>";
      row.slice(1).forEach(function (c, i) {
        html += '<td data-label="' + esc(ex.head[i + 1] || "") + '">' + esc(c) + "</td>";
      });
      html += "</tr>";
    });
    html += "</tbody></table></div>";
    if (ex.note) html += '<p class="result-note" style="margin-top:12px">' + esc(ex.note) + "</p>";
    host.innerHTML = html;
  }

  /* ---------------- 도구별 설정 ---------------- */

  var TOOLS = {};
  var LAST = {};

  /* ================================================================
     생활·구독 8종
     ================================================================ */

  /* ========== 1) 전기세·누진제 ========== */
  TOOLS["electricity"] = {
    run: function () {
      var D = root.DotoriElec;
      if (!D) return null;
      var mode = seg('[data-segment="usage-mode"]', "kwh");
      var contract = seg('[data-segment="contract"]', "low");
      var season = seg('[data-segment="season"]', "general");
      var persons = Number(seg('[data-segment="persons"]', "3")) || 1;
      var areaM2 = pick("elec-area-m2", 0);
      var usageKwh = pick("elec-usage", 0);
      var billWon = pick("elec-bill", 0);

      /* K0 — 입력 방식별 필수값이 비면 계산하지 않는다 */
      if (mode === "kwh" && !(usageKwh > 0)) return null;
      if (mode === "area" && !(areaM2 > 0)) return null;
      if (mode === "bill" && !(billWon > 0)) return null;

      var r = D.compute({
        mode: mode,
        areaM2: areaM2,
        persons: persons,
        usageKwh: usageKwh,
        billWon: billWon,
        contract: contract,
        season: season,
        superuser: checked("elec-superuser"),
        watts: pick("elec-watts", 0),
        hours: pick("elec-hours", 0),
        days: pick("elec-days", 0)
      });
      if (!r || !(r.after.total >= 0) || !(r.after.kwh > 0)) return null;

      var total = r.after.total;
      var unit = r.after.kwh > 0 ? total / r.after.kwh : 0;
      var tierNo = r.afterTier;

      LAST.electricity = { kwh: r.afterKwh, bill: total, contract: contract };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({
        label: "총 사용량",
        expr:
          r.addKwh > 0
            ? "기존 " + comma(r.baseKwhRounded) + "kWh + 추가 가전 " + comma(r.addKwh) + "kWh"
            : r.estimated
              ? "전용면적 " + comma(r.areaM2) + "㎡ · " + r.persons + "인 추정식 90 + 2.2×㎡ + 50×(인원−1)"
              : "청구서 사용량 그대로",
        value: comma(r.afterKwh) + "kWh"
      });
      why.push({
        label: "기본요금",
        expr: r.contractLabel + " · " + r.afterTierLabel,
        value: won(r.after.base)
      });
      var partText = (r.after.parts || [])
        .map(function (p) {
          return (p.isSuperuser ? "슈퍼유저 " : "") + comma(round1(p.kwh)) + "kWh×" + p.rate + "원";
        })
        .join(" + ");
      why.push({
        label: "전력량요금",
        expr: partText || "사용량 0",
        value: won(r.after.energy)
      });
      why.push({
        label: "기후환경요금 + 연료비조정요금",
        expr:
          comma(r.after.kwh) + "kWh × (9원 + 5원)",
        value: won(r.after.climate + r.after.fuel)
      });
      why.push({
        label: "부가세 + 전력산업기반기금",
        expr: "소계 " + won(r.after.subtotal) + " × (10% + 2.7%)",
        value: won(r.after.vat + r.after.fund)
      });
      why.push({
        label: "청구액",
        expr: "기본 + 전력량 + 기후·연료 + 부가세·기금 (10원 미만 절사)",
        value: won(total)
      });

      /* ---- 등급 배지 (1~5등급) ---- */
      var lim0 = r.limits[0];
      var lim1 = r.limits[1];
      var gradeNo;
      if (r.afterKwh <= lim0 / 2) gradeNo = 1;
      else if (r.afterKwh <= lim0) gradeNo = 2;
      else if (r.afterKwh <= lim1) gradeNo = 3;
      else if (r.afterKwh <= 1000) gradeNo = 4;
      else gradeNo = 5;
      var nextTier = r.remainingToNextTier;
      var tierNote;
      if (tierNo < 3 && nextTier > 0) {
        tierNote = "다음 누진 구간까지 " + comma(nextTier) + "kWh 남음 · 지금 1kWh당 " + comma(r.marginalUnit) + "원";
      } else if (tierNo < 3) {
        tierNote = "지금 " + comma(r.afterKwh) + "kWh — 1kWh만 더 쓰면 " + (tierNo + 1) + "구간입니다 · 1kWh당 " + comma(r.marginalUnit) + "원";
      } else {
        tierNote = "3구간(최고 단가)입니다 · 1kWh당 " + comma(r.marginalUnit) + "원";
      }
      var grade = {
        grade: gradeNo + "등급",
        tone: gradeNo >= 4 ? "warn" : gradeNo >= 3 ? "info" : "ok",
        label: r.afterTierLabel,
        note: tierNote
      };

      /* ---- 20kWh 절감 차이 (중립) ---- */
      var loss = "";
      if (r.afterKwh > 20) {
        var less = D.compute({
          mode: "kwh",
          usageKwh: Math.round(r.afterKwh - 20),
          contract: contract,
          season: season,
          superuser: checked("elec-superuser")
        });
        var gap = total - less.after.total;
        if (gap > 0) {
          loss =
            "같은 조건에서 20kWh를 덜 쓰면 월 <b>" + won(gap) + "</b>, 연 <b>" + won(gap * 12) +
            "</b> 차이가 납니다.";
        }
      }

      /* ---- 차트 2종 ---- */
      var chartStack = {
        type: "stack",
        caption: "청구액 구성",
        note: "청구액 " + won(total) + "을 기본요금·전력량·기후연료·부가세·기금으로 나눈 값입니다.",
        segments: [
          { label: "기본요금", value: r.after.base, tone: "blue", text: won(r.after.base) },
          { label: "전력량", value: r.after.energy, tone: "sky", text: won(r.after.energy) },
          { label: "기후·연료", value: r.after.climate + r.after.fuel, tone: "amber", text: won(r.after.climate + r.after.fuel) },
          { label: "부가세·기금", value: r.after.vat + r.after.fund, tone: "grey", text: won(r.after.vat + r.after.fund) }
        ]
      };

      var ticksKwh = [100, 150, 200, 250, 300, 350, 400, 450, 500, 600];
      function seriesFor(seasonKey) {
        return ticksKwh.map(function (k) {
          return { y: D.bill(k, { contract: contract, season: seasonKey, superuser: checked("elec-superuser") }).total };
        });
      }
      var markerIdx = 0;
      var bestD = Infinity;
      ticksKwh.forEach(function (k, i) {
        var d = Math.abs(k - r.afterKwh);
        if (d < bestD) { bestD = d; markerIdx = i; }
      });
      var chartLine = {
        type: "line",
        caption: "사용량별 청구액 — 일반 vs 하계",
        note: "추가 가전을 뺀 월 사용량만 바꾼 값입니다. 하계(7~8월)는 누진 경계가 300/450kWh로 넓습니다.",
        yFormat: function (v) { return V.wonShort(v); },
        /* 10개 눈금 중 3개만 적는다 — 390px에서 '100kWh' 라벨이 서로 겹치지 않게 */
        xTicks: ticksKwh.map(function (k, i) {
          return i % 4 === 0 ? { index: i, label: k + "kWh" } : null;
        }).filter(function (t) { return !!t; }),
        marker: { index: markerIdx },
        series: [
          { name: "일반", points: seriesFor("general"), tone: "blue" },
          { name: "하계", points: seriesFor("summer"), tone: "amber", dash: true }
        ]
      };

      /* ---- A/B — 에어컨 하루 6시간 vs 10시간 ---- */
      var watts = pick("elec-watts", 0);
      var acW = watts > 0 ? watts : 1800;
      var baseKwh = r.baseKwh;
      function withExtra(h) {
        return D.compute({
          mode: "kwh",
          usageKwh: baseKwh,
          contract: contract,
          season: season,
          superuser: checked("elec-superuser"),
          watts: acW,
          hours: h,
          days: 30
        });
      }
      var a6 = withExtra(6);
      var a10 = withExtra(10);
      var ab = {
        switchLabel: "에어컨 " + comma(acW) + "W를 하루 6시간과 10시간 쓸 때 (30일)",
        caption: "에어컨 사용 시간에 따른 월 청구액 비교",
        heads: ["A · 6시간", "B · 10시간"],
        rows: [
          {
            label: "추가 사용량",
            a: comma(a6.addKwh) + "kWh",
            b: comma(a10.addKwh) + "kWh",
            diff: "+" + comma(round1(a10.addKwh - a6.addKwh)) + "kWh"
          },
          {
            label: "월 청구액",
            a: won(a6.after.total),
            b: won(a10.after.total),
            diff: "+" + won(a10.after.total - a6.after.total)
          },
          {
            label: "시간당 차이",
            a: "—",
            b: "—",
            diff: "+" + won((a10.after.total - a6.after.total) / 4) + " /시간"
          }
        ],
        note: "구간이 바뀌면 기본요금까지 함께 오르므로, 추가 사용량 × 단가보다 차이가 커질 수 있습니다."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push(
        "이번 달 " + comma(r.afterKwh) + "kWh는 <b>" + r.afterTierLabel.replace(/\s*\(.*\)/, "") +
          "</b>이고, 1kWh당 평균 <b>" + comma(unit) + "원</b>입니다."
      );
      if (tierNo < 3) {
        if (nextTier > 0) {
          var jump = D.bill(r.afterKwh + nextTier, { contract: contract, season: season, superuser: checked("elec-superuser") });
          insights.push({
            tone: "warn",
            text:
              "다음 구간까지 <b>" + comma(nextTier) + "kWh</b> 남았습니다. 그만큼 더 쓰면 월 <b>" +
              won(jump.total - total) + "</b>이 됩니다."
          });
        } else {
          insights.push({
            tone: "warn",
            text: "지금 구간의 한계입니다. 1kWh만 더 쓰면 다음 구간으로 올라가 기본요금과 단가가 함께 바뀝니다."
          });
        }
      } else {
        insights.push({
          tone: "warn",
          text: "3구간(최고 단가)입니다. 여기서 1kWh를 더 쓰면 약 " + won(r.marginalUnit) + "이 오릅니다."
        });
      }
      if (r.superuser) {
        insights.push("하계이거나 1,000kWh를 넘겨 초과분에 슈퍼유저 요금(" + comma(r.superuserRate) + "원/kWh)이 적용됐습니다.");
      }
      if (r.estimated) {
        insights.push("면적·인원으로 추정한 사용량입니다. 청구서의 사용량(kWh)을 직접 넣으면 더 정확합니다.");
      }
      if (r.mode === "bill" && !r.exactMatch) {
        insights.push("청구 금액과 가장 가까운 사용량은 " + comma(r.baseKwh) + "kWh이며, 계산 금액은 " + won(r.before.total) + "입니다.");
      }

      /* ---- 실전 예시 ---- */
      var exRows = [150, 250, 350, 450].map(function (k) {
        var b = D.bill(k, { contract: contract, season: season, superuser: checked("elec-superuser") });
        return [k + "kWh", b.tierLabel.replace(/\s*\(.*\)/, ""), won(b.base), won(b.total), won(b.unitPrice)];
      });

      return {
        why: why,
        whyNote:
          "2026년 12월 주택용 요금표 기준입니다. 복지할인·TV수신료·연체료·공용 전기료는 반영하지 않았습니다.",
        grade: grade,
        loss: loss,
        charts: [chartStack, chartLine],
        ab: ab,
        insights: insights,
        examples: {
          caption: "월 사용량별 예상 청구액 (" + r.contractLabel + " · " + r.seasonLabel + ")",
          head: ["사용량", "구간", "기본요금", "예상 청구액", "1kWh당"],
          rows: exRows,
          note: "추가 가전을 뺀 사용량만 바꾼 값입니다. 기본요금 구간 점프를 반영했습니다."
        }
      };
    }
  };

  /* ========== 2) 겨울 난방비 ========== */
  TOOLS["heating"] = {
    run: function () {
      var H = root.DotoriHeating;
      if (!H) return null;
      var type = seg('[data-segment="type"]', "gas");
      var mode = type === "district"
        ? seg('[data-segment="mode-dh"]', "mcal")
        : seg('[data-segment="mode-gas"]', "mj");
      var plan = seg('[data-segment="plan"]', "single");
      var habit = seg('[data-segment="habit"]', "normal");
      var region = chip("[data-region-bar]", "data-region", "seoul");
      var areaM2 = pick("heat-area-m2", 0);
      var usageMj = pick("heat-mj", 0);
      var usageM3 = pick("heat-m3", 0);
      var usageKwh = pick("heat-kwh", 0);
      var usageMcal = pick("heat-mcal", 0);

      /* K0 — 입력 방식별 필수값 */
      if (mode === "area" && !(areaM2 > 0)) return null;
      if (mode === "mj" && !(usageMj > 0)) return null;
      if (mode === "m3" && !(usageM3 > 0)) return null;
      if (mode === "kwh" && !(usageKwh > 0)) return null;
      if (mode === "mcal" && !(usageMcal > 0)) return null;

      var r = H.compute({
        type: type,
        region: region,
        customBase: pick("heat-custom-base", 1250),
        customCooking: pick("heat-custom-cooking", 22.5268),
        customHeating: pick("heat-custom-heating", 22.5268),
        mode: mode,
        usageMj: usageMj,
        usageM3: usageM3,
        coef: pick("heat-coef", 0.9945),
        avgHeat: pick("heat-heat", 42.5),
        usageMcal: usageMcal,
        usageKwh: usageKwh,
        areaM2: areaM2,
        habit: habit,
        plan: plan,
        month: new Date().getMonth() + 1
      });
      if (!r || !(r.total >= 0)) return null;
      var qty = r.type === "gas" ? r.mj : r.mcal;
      if (!(qty > 0)) return null;

      var total = r.total;
      var unitName = r.type === "gas" ? "MJ" : "Mcal";
      var winter = r.winterTotal;
      var saving = r.savingAmount;

      LAST.heating = { type: r.type, total: total, mj: r.type === "gas" ? r.mj : 0, mcal: r.type === "district" ? r.mcal : 0 };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({
        label: "사용열량",
        expr:
          r.mode === "area"
            ? "면적 " + comma(r.areaM2) + "㎡ · " + r.habitLabel + " 추정"
            : r.mode === "m3"
              ? "검침 " + comma(r.m3) + "㎥ × 보정계수 " + r.coef + " × 평균열량 " + r.avgHeat + "MJ/㎥"
              : r.mode === "kwh"
                ? "열량계 " + comma(r.kwh) + "kWh ÷ 1.163 (Mcal 환산)"
                : "고지서 사용열량 그대로",
        value: comma(round1(qty)) + unitName
      });
      why.push({
        label: "기본요금",
        expr: r.type === "gas" ? r.regionLabel + " 도시가스 기본요금" : "계약면적 " + comma(r.areaM2) + "㎡ × " + r.basePerM2 + "원",
        value: won(r.base)
      });
      why.push({
        label: "사용요금",
        expr:
          r.type === "gas"
            ? comma(round1(qty)) + "MJ × " + (r.splitApplies ? r.heatingRate + "원(난방 단가)" : r.baseRate + "원")
            : comma(round1(qty)) + "Mcal × " + r.rate + "원",
        value: won(r.energy)
      });
      why.push({ label: "부가세", expr: "사용요금 × 10%", value: won(r.vat) });
      why.push({ label: "이번 달 합계", expr: "기본 + 사용 + 부가세 (10원 미만 절사)", value: won(total) });
      why.push({
        label: "겨울 4개월(11~2월)",
        expr: "이번 달과 같은 사용량을 " + r.winterMonths + "개월 반복",
        value: won(winter)
      });

      /* ---- 등급 배지 ---- */
      var perPyeong = r.pyeong > 0 ? total / r.pyeong : 0;
      var grade;
      if (r.type === "gas") {
        grade = {
          grade: comma(round1(qty)) + "MJ",
          tone: qty > 3000 ? "warn" : "info",
          label: r.pyeong > 0 ? "전용 " + comma(r.pyeong) + "평 · 평당 " + won(perPyeong) : "이번 달 사용열량",
          note: r.splitApplies ? "취사·난방 겸용 — 516MJ를 넘으면 난방 단가가 적용됩니다" : "단일 단가 구간"
        };
      } else {
        grade = {
          grade: comma(round1(qty)) + "Mcal",
          tone: qty > 1500 ? "warn" : "info",
          label: r.plan === "single" ? "단일요금" : "계절별 요금(" + r.seasonLabel + ")",
          note: "기본요금은 계약면적 기준이라 사용량을 줄여도 그대로입니다"
        };
      }

      /* ---- 1℃ 낮추면 (7%) ---- */
      var loss = "";
      if (saving > 0) {
        loss =
          "실내온도를 1℃ 낮추면(약 " + r.savingPct + "%) 월 <b>" + won(saving) + "</b>, 겨울 4개월 <b>" +
          won(r.savingWinter) + "</b> 차이가 납니다.";
      }

      /* ---- 차트 2종 ---- */
      var chartStack = {
        type: "stack",
        caption: "청구액 구성",
        note: "이번 달 " + won(total) + "을 기본요금·사용요금·부가세로 나눈 값입니다.",
        segments: [
          { label: "기본요금", value: r.base, tone: "blue", text: won(r.base) },
          { label: "사용요금", value: r.energy, tone: "sky", text: won(r.energy) },
          { label: "부가세", value: r.vat, tone: "grey", text: won(r.vat) }
        ]
      };

      /* 계절 시나리오: 사용량을 80~120%로 바꿨을 때 (같은 단가) */
      var ratios = [0.7, 0.85, 1, 1.15, 1.3];
      var scen = ratios.map(function (k) {
        var q = qty * k;
        var bill =
          r.type === "gas"
            ? H.gasBill(q, H.gasConfig({ region: region, customBase: pick("heat-custom-base", 1250), customCooking: pick("heat-custom-cooking", 22.5268), customHeating: pick("heat-custom-heating", 22.5268) }))
            : H.dhBill(q, r.areaM2, H.dhConfig({ plan: plan, month: new Date().getMonth() + 1 }));
        return { y: bill.total };
      });
      var chartLine = {
        type: "line",
        caption: "사용량 변화에 따른 청구액",
        note: "같은 단가·기본요금에서 열량만 ±30% 바꾼 값입니다. 계절이 바뀌면 단가가 달라집니다.",
        yFormat: function (v) { return V.wonShort(v); },
        xTicks: [
          { index: 0, label: "−30%" },
          { index: 2, label: "지금" },
          { index: 4, label: "+30%" }
        ],
        marker: { index: 2 },
        series: [{ name: "월 청구액", points: scen, tone: "blue" }]
      };

      /* ---- A/B — 실내온도 22℃ vs 20℃ ---- */
      var saving2 = Math.round((total * r.savingPct * 2) / 100);
      var ab = {
        switchLabel: "실내온도 22℃ 유지 vs 20℃ 유지 (1℃당 " + r.savingPct + "% 절감 가정)",
        caption: "실내온도에 따른 월 난방비 비교",
        heads: ["A · 22℃", "B · 20℃"],
        rows: [
          { label: "월 청구액", a: won(total), b: won(total - saving2), diff: "−" + won(saving2) },
          { label: "겨울 4개월", a: won(winter), b: won(winter - saving2 * r.winterMonths), diff: "−" + won(saving2 * r.winterMonths) },
          { label: "하루 차이", a: "—", b: won(saving2 / 30) }
        ],
        note: "1℃ 절감률은 주택 구조·단열·거주 습관에 따라 달라지는 평균값입니다."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push(
        "이번 달 " + comma(round1(qty)) + unitName + "로 <b>" + won(total) + "</b>입니다. 1" + unitName + "당 평균 <b>" +
          comma(total / qty) + "원</b>입니다."
      );
      if (r.type === "district") {
        insights.push("지역난방 기본요금은 계약면적 기준(" + comma(r.areaM2) + "㎡ · " + won(r.base) + ")으로, 사용량이 0이어도 부과됩니다.");
      } else if (r.splitApplies) {
        insights.push({ tone: "warn", text: "취사·난방 겸용이라 516MJ를 넘는 부분에 난방 단가가 적용됐습니다." });
      }
      if (r.estimated) {
        insights.push("면적과 난방 습관으로 추정한 값입니다. 고지서의 사용열량(MJ·Mcal)을 넣으면 더 정확합니다.");
      }
      if (r.type === "gas" && r.m3 > 0 && r.mode === "m3") {
        insights.push("검침량 " + comma(r.m3) + "㎥를 열량으로 환산했습니다(보정계수 " + r.coef + " · 평균열량 " + r.avgHeat + "MJ/㎥).");
      }
      if (r.savingAmount > 0) {
        insights.push({
          tone: "ok",
          text:
            "겨울 4개월을 같은 사용량으로 보면 <b>" + won(winter) + "</b>이고, 1℃ 낮추면 <b>" + won(r.savingWinter) + "</b> 줄어듭니다."
        });
      }
      if (r.mode === "area") {
        insights.push("전용 " + comma(r.pyeong) + "평 기준 추정이라 실제 고지서와 차이가 날 수 있습니다.");
      }

      /* ---- 실전 예시 ---- */
      var gasCfg = H.gasConfig({ region: region, customBase: pick("heat-custom-base", 1250), customCooking: pick("heat-custom-cooking", 22.5268), customHeating: pick("heat-custom-heating", 22.5268) });
      var exRows;
      if (r.type === "gas") {
        exRows = [600, 1000, 1500, 2000].map(function (m) {
          var b = H.gasBill(m, gasCfg);
          return [comma(m) + "MJ", won(b.energy), won(b.total), won(b.total * 4)];
        });
      } else {
        exRows = [300, 600, 1000, 1500].map(function (m) {
          var b = H.dhBill(m, r.areaM2, H.dhConfig({ plan: plan, month: new Date().getMonth() + 1 }));
          return [comma(m) + "Mcal", won(b.energy), won(b.total), won(b.total * 4)];
        });
      }

      return {
        why: why,
        whyNote:
          "2026년 12월 공개 요금표 기준입니다. 계량기 교체비·복지할인·자동이체 할인·연체료·공용 배분은 반영하지 않았습니다.",
        grade: grade,
        loss: loss,
        charts: [chartStack, chartLine],
        ab: ab,
        insights: insights,
        examples: {
          caption: "사용열량별 예상 청구액 (" + (r.type === "gas" ? r.regionLabel + " 도시가스" : "지역난방") + ")",
          head: ["사용열량", "사용요금", "이번 달 합계", "겨울 4개월"],
          rows: exRows,
          note: "기본요금·부가세를 포함한 값입니다. 4개월 합계는 같은 사용량을 반복한 단순 추정입니다."
        }
      };
    }
  };

  /* ========== 3) 고정비·구독료 진단 ========== */
  TOOLS["subscription-audit"] = {
    run: function () {
      var K2 = root.DotoriSubAudit;
      if (!K2) return null;
      var income = pick("sa-income", 0);
      var rows = $all('#sa-list [data-row="1"]').map(function (row) {
        var q = function (k) {
          return row.querySelector('[data-k="' + k + '"]');
        };
        var amountEl = q("amount");
        var nameEl = q("name");
        var cycleEl = q("cycle");
        var catEl = q("category");
        var cancelEl = q("cancel");
        return {
          name: nameEl ? nameEl.value : "",
          amount: amountEl ? amountEl.value : "",
          cycle: cycleEl ? cycleEl.value : "monthly",
          category: catEl ? catEl.value : "etc",
          cancel: cancelEl ? cancelEl.checked : false
        };
      });
      var r = K2.analyze({ income: income, rows: rows });
      if (!r || !r.ok || !(r.monthly > 0)) return null;

      LAST.subaudit = { monthly: r.monthly, income: income, ratio: r.ratio };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({
        label: "항목별 월 환산",
        expr: "결제액 ÷ 주기 개월 수 (매월 1 · 3개월 3 · 6개월 6 · 매년 12)",
        value: r.count + "개 항목"
      });
      why.push({ label: "월 고정비", expr: "항목별 월 환산 합계", value: won(r.monthly) });
      why.push({ label: "연 고정비", expr: "월 고정비 × 12", value: won(r.annual) });
      if (r.ratio !== null) {
        why.push({
          label: "실수령 대비",
          expr: "월 고정비 " + won(r.monthly) + " ÷ 실수령 " + won(r.income) + " × 100",
          value: pct1(r.ratio) + "%"
        });
        why.push({
          label: "50% 기준선",
          expr: "실수령 " + won(r.income) + " × 50%",
          value: won(r.cap) + (r.over > 0 ? " (초과 " + won(r.over) + ")" : " (여유 " + won(-r.over) + ")")
        });
      }
      if (r.cancel.count > 0) {
        why.push({
          label: "정리 후보 해지",
          expr: r.cancel.count + "건의 월 환산 합계",
          value: won(r.cancel.monthly) + " / 연 " + won(r.cancel.annual)
        });
      }

      /* ---- 등급 배지 ---- */
      var grade;
      if (r.ratio === null) {
        grade = {
          grade: r.count + "건",
          tone: "info",
          label: "고정비 항목 수",
          note: "월 실수령액을 넣으면 50/30/20 기준 비율까지 계산합니다"
        };
      } else {
        var st = r.status;
        grade = {
          grade: pct1(r.ratio) + "%",
          tone: st === "good" ? "ok" : st === "warn" ? "info" : "warn",
          label: st === "good" ? "여유 (40% 이하)" : st === "warn" ? "주의 (40~50%)" : "높음 (50% 초과)",
          note: "50/30/20 기준 필수 지출 권장선 50%"
        };
      }

      /* ---- 차이 한 줄 ---- */
      var loss = "";
      if (r.over > 0) {
        loss =
          "필수 지출 권장선(50%)을 <b>" + won(r.over) + "</b> 넘었습니다. 같은 금액을 줄이면 기준선 안으로 들어옵니다.";
      } else if (r.cancel.annual > 0) {
        loss =
          "정리 후보 " + r.cancel.count + "건을 해지하면 월 <b>" + won(r.cancel.monthly) + "</b>, 연 <b>" +
          won(r.cancel.annual) + "</b>이 남습니다.";
      } else {
        var ten = r.monthly * 0.1;
        loss =
          "지금 고정비에서 <b>10%</b>(" + won(ten) + ")를 줄이면 월 " + won(r.monthly - ten) + ", 연 " +
          won((r.monthly - ten) * 12) + "으로 줄어듭니다.";
      }

      /* ---- 차트 2종 ---- */
      var donut = {
        type: "donut",
        caption: "실수령 대비 고정비 비율",
        value: r.ratio === null ? 0 : r.ratio,
        max: 100,
        center: r.ratio === null ? "—" : pct1(r.ratio) + "%",
        sub: "권장선 50%",
        tone: r.ratio === null ? "grey" : r.ratio > 50 ? "red" : r.ratio > 40 ? "amber" : "mint",
        note: r.ratio === null ? "월 실수령액을 넣으면 비율이 표시됩니다." : "월 실수령 " + won(r.income) + " 기준입니다."
      };
      var catBars = {
        type: "bars",
        caption: "분류별 월 고정비",
        rows: r.byCategory.map(function (c, i) {
          return {
            label: c.label,
            value: c.monthly,
            text: won(c.monthly),
            tone: ["blue", "sky", "amber", "mint", "red", "grey"][i % 6]
          };
        }),
        note: "분류는 입력한 항목 기준입니다. 합계 " + won(r.monthly) + "."
      };

      /* ---- A/B — 정리 후보 해지 vs 유지 ---- */
      var ab = {
        switchLabel: "정리 후보 " + r.cancel.count + "건 해지 vs 그대로 유지",
        caption: "해지했을 때와 유지했을 때 비교",
        heads: ["A · 지금", "B · 해지 후"],
        rows: [
          { label: "월 고정비", a: won(r.monthly), b: won(r.monthly - r.cancel.monthly), diff: "−" + won(r.cancel.monthly) },
          { label: "연 고정비", a: won(r.annual), b: won(r.annual - r.cancel.annual), diff: "−" + won(r.cancel.annual) },
          {
            label: "실수령 대비",
            a: r.ratio === null ? "—" : pct1(r.ratio) + "%",
            b: r.ratio === null ? "—" : pct1(((r.monthly - r.cancel.monthly) / r.income) * 100) + "%",
            diff: r.ratio === null ? "—" : "−" + pct1((r.cancel.monthly / r.income) * 100) + "%p"
          }
        ],
        note: r.cancel.count === 0 ? "정리 후보로 체크한 항목이 없습니다. 해지할 항목에 체크하면 비교가 나옵니다." : "해지 시점·위약금은 서비스마다 다르니 결제일을 확인하세요."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push(
        "고정비 " + r.count + "건이 월 <b>" + won(r.monthly) + "</b>, 연 <b>" + won(r.annual) + "</b>입니다."
      );
      if (r.top) {
        insights.push(
          "가장 큰 항목은 <b>" + esc(r.top.name || r.top.categoryLabel) + "</b> " + won(r.top.monthly) +
            "(전체의 " + pct1(r.top.share) + "%)입니다."
        );
      }
      if (r.ratio !== null) {
        insights.push({
          tone: r.ratio > 50 ? "warn" : "info",
          text:
            "월 실수령 " + won(r.income) + "의 <b>" + pct1(r.ratio) + "%</b>가 고정비입니다. " +
            (r.ratio > 50
              ? "50% 기준선보다 " + won(r.over) + " 많습니다."
              : "50% 기준선까지 " + won(-r.over) + " 여유가 있습니다.")
        });
      } else {
        insights.push("월 실수령액을 넣으면 50/30/20 기준으로 비율을 진단합니다.");
      }
      if (r.subscribeMonthly > 0) {
        insights.push("구독·멤버십 항목이 월 " + won(r.subscribeMonthly) + "(" + pct1(r.share.subscribe) + "%)입니다.");
      }

      /* ---- 실전 예시 ---- */
      var exIncome = r.income > 0 ? r.income : 3000000;
      var exRows = [30, 40, 50, 60].map(function (p) {
        var amt = (exIncome * p) / 100;
        return [p + "%", won(amt), won(amt * 12), amt >= r.monthly ? "현재 이내" : "초과 " + won(r.monthly - amt)];
      });

      return {
        why: why,
        whyNote:
          "결제 주기를 12개월 기준으로 나눠 월 금액을 만듭니다. 연체·할부 수수료, 해지 위약금은 반영하지 않았습니다.",
        grade: grade,
        loss: loss,
        charts: [donut, catBars],
        ab: ab,
        insights: insights,
        examples: {
          caption: "실수령 " + won(exIncome) + " 기준 고정비 상한",
          head: ["비율", "월 상한", "연 상한", "지금 고정비"],
          rows: exRows,
          note: "50/30/20 법칙의 필수 지출 50%를 기준선으로 삼았습니다. 주거비가 큰 1인가구는 60%까지 보기도 합니다."
        }
      };
    }
  };

  /* ========== 4) 단위가격·1+1 ========== */
  TOOLS["unit-price"] = {
    run: function () {
      var U = root.DotoriUnitPrice;
      if (!U) return null;

      function readItem(i) {
        var price = num("up" + i + "-price");
        var amount = num("up" + i + "-amount");
        if (!(price > 0) || !(amount > 0)) return null;
        var unitEl = el("up" + i + "-unit");
        var cTypeEl = el("up" + i + "-coupon-type");
        var kTypeEl = el("up" + i + "-card-type");
        return {
          index: i - 1,
          name: text("up" + i + "-name"),
          price: price,
          amount: amount,
          unit: unitEl ? unitEl.value : "g",
          qty: pick("up" + i + "-qty", 1),
          coupon: pick("up" + i + "-coupon", 0),
          couponType: cTypeEl ? cTypeEl.value : "won",
          card: pick("up" + i + "-card", 0),
          cardType: kTypeEl ? kTypeEl.value : "won"
        };
      }
      var items = [];
      for (var i = 1; i <= 4; i += 1) {
        var it = readItem(i);
        if (it) items.push(it);
      }
      if (!items.length) return null;

      var r = U.compare(items);
      if (!r || !r.ranked.length) return null;

      var best = r.best;
      var second = r.second;
      var perLabel = best.perLabel;

      LAST.unitprice = { best: best.unitPriceText, perLabel: perLabel, count: r.validCount };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({
        label: "실구매가",
        expr: "정가 " + won(best.price) + " − 쿠폰 " + won(best.couponWon) + " − 카드·적립 " + won(best.cardWon),
        value: won(best.paid)
      });
      if (best.qty > 1) {
        why.push({
          label: "총 용량",
          expr: best.amountText,
          value: best.totalText
        });
      }
      why.push({
        label: "단가 기준량",
        expr: best.totalText + " ÷ " + best.per + (best.kind === "count" ? "개" : best.kind === "mass" ? "g" : "ml") + " 단위",
        value: round1(best.totalBase / best.per) + " × " + best.perLabel
      });
      why.push({
        label: "1위 " + perLabel + " 단가",
        expr: "실구매가 " + won(best.paid) + " ÷ (" + best.totalText + " ÷ " + best.per + ")",
        value: best.unitPriceText + "원"
      });
      if (second) {
        why.push({
          label: "2위 대비",
          expr: "(" + second.unitPriceText + " − " + best.unitPriceText + ") ÷ " + second.unitPriceText + " × 100",
          value: pct1(r.savingRate) + "% 저렴"
        });
      }

      /* ---- 등급 배지 ---- */
      var grade = {
        grade: r.validCount + "개 비교",
        tone: "ok",
        label: best.name || best.index + 1 + "번 상품이 최저 단가",
        note:
          second
            ? "2위보다 " + pct1(r.savingRate) + "% 저렴 · " + perLabel + "당 " + U.unitText(r.absDiff) + "원 차이"
            : "비교할 상품을 하나 더 넣으면 차이까지 보여 줍니다"
      };

      /* ---- 차이 한 줄 ---- */
      var loss = "";
      if (second && r.absDiff > 0) {
        var sameAmount = best.totalBase;
        var secondCost = (sameAmount / best.per) * second.unitPrice;
        var bestCost = (sameAmount / best.per) * best.unitPrice;
        loss =
          "1위 상품으로 같은 " + best.totalText + "를 사면 2위보다 <b>" + won(secondCost - bestCost) +
          "</b> 적게 냅니다.";
      }

      /* ---- 차트 2종 ---- */
      var chartBars = {
        type: "bars",
        caption: perLabel + "당 단가 비교",
        rows: r.ranked.map(function (it) {
          return {
            label: (it.rank + "위 " + (it.name || it.index + 1 + "번")).slice(0, 12),
            value: it.unitPrice,
            text: it.unitPriceText + "원",
            tone: it.rank === 1 ? "mint" : it.rank === 2 ? "amber" : "grey"
          };
        }),
        note: "실구매가 기준입니다. 단가가 낮을수록 유리합니다."
      };
      var chartSecond = {
        type: "bars",
        caption: "같은 용량을 살 때 실제 결제액",
        rows: r.ranked.map(function (it) {
          var cost = (best.totalBase / it.per) * it.unitPrice;
          return {
            label: (it.name || it.index + 1 + "번").slice(0, 12),
            value: cost,
            text: won(cost),
            tone: it.rank === 1 ? "mint" : "grey"
          };
        }),
        note: "1위 상품의 총 용량(" + best.totalText + ")을 기준으로 환산한 결제액입니다."
      };

      /* ---- A/B — 1+1 vs 낱개 2개 ---- */
      var ab = null;
      if (best.qty > 1) {
        var single = best.paid / best.qty;
        ab = {
          switchLabel: "1+1(구성 " + best.qty + "개) vs 낱개 1개 가격 × " + best.qty,
          caption: "구성 수량이 있을 때 비교",
          heads: ["A · 1+1", "B · 낱개 " + best.qty + "개"],
          rows: [
            { label: "결제액", a: won(best.paid), b: won(single * best.qty), diff: "동일" },
            { label: "1개당", a: won(single), b: won(single), diff: "—" },
            {
              label: "정가 기준 할인",
              a: won(best.price - best.paid),
              b: "—",
              diff: best.price > best.paid ? "−" + won(best.price - best.paid) : "—"
            }
          ],
          note: "1+1은 총 결제액을 구성 수량으로 나눠 1개당 가격을 계산합니다. 쿠폰이 1+1 전체에 적용되는지 확인하세요."
        };
      } else if (second) {
        ab = {
          switchLabel: "1위 vs 2위 상품",
          caption: "1위와 2위 비교",
          heads: ["A · 1위", "B · 2위"],
          rows: [
            { label: "실구매가", a: won(best.paid), b: won(second.paid), diff: won(best.paid - second.paid) },
            { label: perLabel + " 단가", a: best.unitPriceText + "원", b: second.unitPriceText + "원", diff: "−" + U.unitText(r.absDiff) + "원" },
            {
              label: "같은 용량 결제액",
              a: won((best.totalBase / best.per) * best.unitPrice),
              b: won((best.totalBase / second.per) * second.unitPrice),
              diff: "−" + won((best.totalBase / best.per) * best.unitPrice - (best.totalBase / second.per) * second.unitPrice)
            }
          ],
          note: "용량이 다르면 총액이 아니라 단가로 비교해야 합니다."
        };
      }

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push(
        "1위 <b>" + esc(best.name || best.index + 1 + "번 상품") + "</b>의 " + perLabel + "당 단가는 <b>" +
          best.unitPriceText + "원</b>입니다."
      );
      if (second) {
        insights.push("2위보다 " + pct1(r.savingRate) + "% 낮습니다. 같은 용량 기준 " + won(r.absDiff * (best.totalBase / best.per)) + " 차이입니다.");
      }
      if (r.mixed) {
        insights.push({ tone: "warn", text: "무게·부피·개수 단위가 섞여 있습니다. 서로 다른 기준이라 단가를 그대로 비교하면 안 됩니다." });
      }
      if (best.discount > 0) {
        insights.push("쿠폰·카드 할인으로 정가 " + won(best.price) + "에서 " + won(best.discount) + " 줄었습니다.");
      }
      if (r.validCount === 1) {
        insights.push("비교 상품이 1개뿐입니다. 2개 이상 넣으면 최저 단가와 차이를 보여 줍니다.");
      }

      /* ---- 실전 예시 ---- */
      var exRows = [
        ["우유 1L 3,400원", "323원", "3,230원(적립 5%)", "밀크 2.3L 6,900원은 300원"],
        ["세제 2L 12,900원", "645원", "—", "리필 1.6L 8,900원은 556원"],
        ["휴지 30롤 19,900원", "663원(1롤)", "—", "1+1이면 332원"],
        ["생수 2L×6 5,400원", "450원(1L)", "—", "500ml×20 7,900원은 790원"]
      ];

      return {
        why: why,
        whyNote:
          "쿠폰은 정가에, 카드·적립 할인은 쿠폰 적용 후 결제액에 적용합니다. 배송비가 있으면 가격에 더해 입력하세요.",
        grade: grade,
        loss: loss,
        charts: [chartBars, chartSecond],
        ab: ab,
        insights: insights,
        examples: {
          caption: "자주 비교하는 상품의 단가 예시",
          head: ["상품", "단가", "할인 반영", "비교"],
          rows: exRows,
          note: "가격은 예시입니다. 실제 단가는 계산기에 넣어 확인하세요."
        }
      };
    }
  };

  /* ========== 5) 모임 회비·더치페이 ========== */
  TOOLS["dutch-pay"] = {
    run: function () {
      var D = root.DotoriDutch;
      if (!D) return null;

      var names = $all("#dp-people input").map(function (inp) {
        return inp.value;
      });
      if (names.length < 2) return null;

      var rounds = [];
      $all("#dp-rounds > div").forEach(function (box, idx) {
        var amountInput = box.querySelector('input[inputmode="numeric"], input[type="text"]');
        var payerSelect = box.querySelector("select");
        var chips = $all(".chip", box);
        var parts = chips.map(function (c) {
          return c.getAttribute("aria-pressed") === "true";
        });
        rounds.push({
          label: idx + 1 + "차",
          amount: amountInput ? amountInput.value : 0,
          payer: payerSelect ? Number(payerSelect.value) : 0,
          participants: parts
        });
      });

      var unitVal = 100;
      var unitBar = el("dp-unit");
      if (unitBar) {
        var pressed = unitBar.querySelector('button[aria-pressed="true"]');
        if (pressed) unitVal = Number(pressed.getAttribute("data-unit")) || 100;
      }
      var mode = segIn(el("dp-mode"), "net");

      var r = D.compute(names, rounds, unitVal);
      if (!r || !(r.totalAmount > 0)) return null;

      var transfers = mode === "direct" ? r.direct : r.netted || [];
      var sendTotal = transfers.reduce(function (a, t) {
        return a + t.amount;
      }, 0);

      LAST.dutch = { people: r.people.length, perHead: r.perHead, total: r.totalAmount };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({ label: "총 결제 금액", expr: "차수별 결제액 합계", value: won(r.totalAmount) });
      why.push({ label: "정산 인원", expr: "참석자 " + r.people.length + "명", value: r.people.length + "명" });
      why.push({
        label: "1인 평균 부담",
        expr: "총 결제 금액 " + won(r.totalAmount) + " ÷ " + r.people.length + "명",
        value: won(r.perHead)
      });
      why.push({
        label: "끝전 처리",
        expr: "1인 부담을 " + comma(unitVal) + "원 단위로 올림, 끝전은 결제자가 부담",
        value: r.activeRounds + "개 차수 반영"
      });
      why.push({ label: "보낼 돈 합계", expr: mode === "direct" ? "결제자에게 각자 송금" : "서로 상계해 최소 송금", value: won(sendTotal) + " · " + transfers.length + "건" });

      /* ---- 등급 배지 ---- */
      var grade = {
        grade: transfers.length + "건 송금",
        tone: transfers.length <= 3 ? "ok" : "info",
        label: mode === "direct" ? "결제자에게 각자" : "서로 상계 (최소 송금)",
        note: "1인 평균 " + won(r.perHead) + " · 정산 단위 " + comma(unitVal) + "원"
      };

      /* ---- 차이 한 줄 ---- */
      var loss = "";
      if (mode !== "direct" && r.direct.length > transfers.length) {
        loss =
          "결제자에게 각자 보내면 " + r.direct.length + "건이지만, 상계하면 <b>" + transfers.length +
          "건</b>으로 줄어듭니다.";
      }

      /* ---- 차트 2종 ---- */
      var chartBars = {
        type: "bars",
        caption: "참석자별 부담액",
        rows: r.balances.map(function (b) {
          var row = r.rows ? null : null;
          return { label: b.name, value: b.owed, text: won(b.owed), tone: "blue" };
        }),
        note: "차수별로 나눈 부담액을 더한 값입니다. 결제자도 자기 몫을 부담합니다."
      };
      var chartStack = {
        type: "bars",
        caption: "차수별 결제액",
        rows: r.rounds.filter(function (x) { return !x.empty; }).map(function (x) {
          return {
            label: x.label + " · " + x.count + "명",
            value: x.amount,
            text: won(x.amount),
            tone: "sky"
          };
        }),
        note: "1인 부담 " + comma(unitVal) + "원 단위 올림, 남는 끝전은 결제자가 부담합니다."
      };

      /* ---- A/B — 정산 단위 100원 vs 1,000원 ---- */
      var r1000 = D.compute(names, rounds, 1000);
      var ab = {
        switchLabel: "정산 단위 100원 vs 1,000원 (끝전은 결제자 부담)",
        caption: "정산 단위에 따른 1인 부담 차이",
        heads: ["A · 100원", "B · 1,000원"],
        rows: [
          { label: "1인 부담(최대)", a: won(maxShare(r, 100)), b: won(maxShare(r, 1000)), diff: won(maxShare(r, 1000) - maxShare(r, 100)) },
          { label: "결제자 부담", a: won(r.rounds.filter(function (x) { return !x.empty; }).reduce(function (a, x) { return a + x.payerShare; }, 0)), b: won(r1000.rounds.filter(function (x) { return !x.empty; }).reduce(function (a, x) { return a + x.payerShare; }, 0)), diff: "—" },
          { label: "총 결제 금액", a: won(r.totalAmount), b: won(r1000.totalAmount), diff: "동일" }
        ],
        note: "단위를 키우면 송금은 간단해지지만 결제자가 끝전을 더 부담합니다."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push(
        r.people.length + "명이 " + r.activeRounds + "개 차수에서 <b>" + won(r.totalAmount) + "</b>을 결제했고, 1인 평균 <b>" +
          won(r.perHead) + "</b>입니다."
      );
      if (r.maxSpender) {
        insights.push("가장 많이 결제한 사람은 <b>" + esc(r.maxSpender.name) + "</b>(" + won(r.maxSpender.paid) + ")입니다.");
      }
      if (r.warnings && r.warnings.length) {
        insights.push({ tone: "warn", text: r.warnings[0] });
      }
      if (transfers.length === 0) {
        insights.push({ tone: "ok", text: "서로 낼 돈이 같아 송금 없이 정리됩니다." });
      }

      /* ---- 실전 예시 ---- */
      var exRows = [
        ["3명 · 1차 12만", won(40000), "0건", "1인 40,000원"],
        ["4명 · 1차 20만", won(50000), "2건", "1인 50,000원"],
        ["6명 2차 38만", won(Math.ceil(380000 / 6 / 100) * 100), "3~4건", "끝전은 결제자 부담"],
        ["10명 회식 120만", won(120000), "6건 안팎", "상계하면 송금이 줄어듭니다"]
      ];

      return {
        why: why,
        whyNote:
          "1인 부담은 차수별로 올림한 뒤 더합니다. 참석하지 않은 차수는 부담에서 빠지고, 결제자는 그 차수의 끝전을 부담합니다.",
        grade: grade,
        loss: loss,
        charts: [chartBars, chartStack],
        ab: ab,
        insights: insights,
        examples: {
          caption: "인원·금액별 1인 부담 예시",
          head: ["상황", "1인 부담", "송금 건수", "메모"],
          rows: exRows,
          note: "송금 건수는 참석자 구성에 따라 달라집니다. 계산기에 실제 인원을 넣어 확인하세요."
        }
      };
    }
  };

  function maxShare(r, unit) {
    /* 차수별 1인 부담(올림) 중 가장 큰 값 — 정산 단위 비교용 */
    var m = 0;
    var u = unit || 1;
    (r.rounds || []).forEach(function (x) {
      if (x.empty) return;
      var per = x.count > 0 ? Math.ceil(x.amount / x.count / u - 1e-9) * u : 0;
      if (per > m) m = per;
    });
    return m;
  }

  /* ========== 6) AI 구독 조합 ========== */
  TOOLS["ai-cost"] = {
    run: function () {
      var D = root.DotoriAi;
      if (!D) return null;
      var sel = function (id, fallback) {
        var node = el(id);
        return node ? node.value : fallback;
      };
      var plans = {
        chatgpt: sel("ai-chatgpt", "free"),
        gemini: sel("ai-gemini", "free"),
        claude: sel("ai-claude", "free"),
        perplexity: sel("ai-perplexity", "free")
      };
      var rate = pick("ai-rate", 1400);
      var r = D.compute({
        chatgpt: plans.chatgpt,
        gemini: plans.gemini,
        claude: plans.claude,
        perplexity: plans.perplexity,
        rate: rate
      });
      if (!r) return null;

      var paid = r.items.filter(function (it) { return it.paid; });
      LAST.aicost = { total: r.total, paidCount: r.paidCount };

      /* ---- 산출 근거 ---- */
      var why = [];
      r.items.forEach(function (it) {
        why.push({
          label: it.name,
          expr:
            it.currency === "USD"
              ? "$" + it.price + " × 환율 " + comma(rate) + "원"
              : it.price > 0
                ? "원화 표시가(부가세 포함)"
                : "무료 플랜",
          value: won(it.krw)
        });
      });
      why.push({ label: "월 합계", expr: "서비스별 월 요금 합계", value: won(r.total) });
      why.push({ label: "연 비용", expr: "월 합계 × 12", value: won(r.yearly) });
      why.push({ label: "하루 비용", expr: "월 합계 ÷ 30일", value: won(r.dailyCost) });

      /* ---- 등급 배지 (가성비) ---- */
      var grade;
      if (r.total === 0) {
        grade = { grade: "0원", tone: "ok", label: "무료 조합", note: "네 서비스 모두 무료 플랜입니다" };
      } else if (r.total <= r.cheapestPaid) {
        grade = {
          grade: pct1((r.total / Math.max(1, r.cheapestPaid)) * 100) + "%",
          tone: "ok",
          label: "최저 유료 조합 이하",
          note: "같은 서비스를 가장 싼 유료 플랜으로 쓸 때(" + won(r.cheapestPaid) + ")보다 적습니다"
        };
      } else if (r.paidCount <= 2) {
        grade = {
          grade: r.paidCount + "개 유료",
          tone: "info",
          label: "한두 곳에 집중한 조합",
          note: "월 " + won(r.total) + " · 연 " + won(r.yearly)
        };
      } else {
        grade = {
          grade: r.paidCount + "개 유료",
          tone: "warn",
          label: "여러 곳에 분산된 조합",
          note: "기능이 겹치면 한 곳을 무료로 내려 월 " + won(r.total - cheapestOf(r, rate)) + "까지 줄일 수 있습니다"
        };
      }

      /* ---- 차이 한 줄 ---- */
      var loss = "";
      if (paid.length) {
        var cheapestPaidItem = paid.slice().sort(function (a, b) { return a.krw - b.krw; })[0];
        loss =
          "가장 적게 내는 유료 구독(“" + cheapestPaidItem.name + " " + cheapestPaidItem.planLabel + "”, 월 " + won(cheapestPaidItem.krw) +
          ")을 무료로 내리면 월 <b>" + won(cheapestPaidItem.krw) + "</b>, 연 <b>" + won(cheapestPaidItem.krw * 12) + "</b> 차이가 납니다.";
      }

      /* ---- 차트 2종 ---- */
      var chartBars = {
        type: "bars",
        caption: "서비스별 월 요금",
        rows: r.items.map(function (it) {
          return {
            label: it.name,
            value: it.krw,
            text: it.paid ? won(it.krw) : "무료",
            tone: it.paid ? "blue" : "grey"
          };
        }),
        note: "환율 " + comma(rate) + "원 기준입니다. 달러 결제 상품은 환율에 따라 달라집니다."
      };
      var combos = [
        { label: "무료 4종", v: 0 },
        { label: "Go+Gemini", v: aiTotalFor(D, { chatgpt: "go", gemini: "plus", claude: "free", perplexity: "free" }, rate) },
        { label: "Plus 단독", v: aiTotalFor(D, { chatgpt: "plus", gemini: "free", claude: "free", perplexity: "free" }, rate) },
        { label: "Plus+Pro", v: aiTotalFor(D, { chatgpt: "plus", gemini: "free", claude: "pro", perplexity: "free" }, rate) },
        { label: "지금 조합", v: r.total }
      ];
      var chartCombo = {
        type: "bars",
        caption: "조합별 월 비용",
        rows: combos.map(function (c) {
          return {
            label: c.label,
            value: c.v,
            text: c.v === 0 ? "0원" : won(c.v),
            tone: c.label === "지금 조합" ? "mint" : "grey"
          };
        }),
        note: "같은 환율 기준입니다. 지금 조합이 어디에 있는지 비교해 보세요."
      };

      /* ---- A/B — ChatGPT+Claude vs Gemini+Perplexity ---- */
      var aSet = aiTotalFor(D, { chatgpt: "plus", gemini: "free", claude: "pro", perplexity: "free" }, rate);
      var bSet = aiTotalFor(D, { chatgpt: "free", gemini: "plus", claude: "free", perplexity: "pro" }, rate);
      var ab = {
        switchLabel: "ChatGPT Plus + Claude Pro vs Gemini Plus + Perplexity Pro",
        caption: "조합별 월·연 비용 비교",
        heads: ["A · ChatGPT+Claude", "B · Gemini+Perplexity"],
        rows: [
          { label: "월 비용", a: won(aSet), b: won(bSet), diff: (bSet - aSet >= 0 ? "+" : "−") + won(Math.abs(bSet - aSet)) },
          { label: "연 비용", a: won(aSet * 12), b: won(bSet * 12), diff: (bSet - aSet >= 0 ? "+" : "−") + won(Math.abs((bSet - aSet) * 12)) },
          { label: "환율 영향", a: "Claude $22", b: "Perplexity $20", diff: "—" }
        ],
        note: "달러 결제 상품은 환율이 100원 오르면 월 4,200원 안팎 차이가 납니다."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      if (r.total === 0) {
        insights.push("네 서비스 모두 무료 플랜입니다. 하루 대화 수·모델 선택 한도에 부딪히는 서비스만 유료로 올리면 됩니다.");
      } else {
        insights.push("지금 조합은 월 <b>" + won(r.total) + "</b>, 연 <b>" + won(r.yearly) + "</b>, 하루 <b>" + won(r.dailyCost) + "</b>입니다.");
      }
      if (r.paidCount >= 2) {
        insights.push({
          tone: "warn",
          text: "유료 " + r.paidCount + "곳의 기능이 겹칠 수 있습니다. 지난달 실제 사용 빈도를 먼저 확인하세요."
        });
      }
      if (plans.claude === "pro" || plans.perplexity === "pro") {
        insights.push("달러 결제 상품이 포함되어 환율·카드 해외이용수수료(1~2%)에 따라 실제 청구액이 달라집니다.");
      }
      var minPaid = cheapestOf(r, rate);
      if (minPaid > 0 && minPaid < r.total) {
        insights.push("각 서비스의 최저 유료 플랜 조합은 월 " + won(minPaid) + "입니다.");
      }
      if (r.total === 0) {
        insights.push({ tone: "ok", text: "무료 조합으로도 검색·요약·짧은 코딩은 대부분 처리됩니다." });
      }
      insights.push(
        "유료 " + r.paidCount + "곳 · 무료 " + (4 - r.paidCount) + "곳입니다. 무료 플랜은 하루 대화 수와 파일 업로드에서 한도가 갈립니다."
      );

      /* ---- 실전 예시 ---- */
      var exRows = [
        ["무료 4종", "모두 무료", "0원", "0원"],
        ["Go + Gemini Plus", "ChatGPT Go · Gemini Plus", won(aiTotalFor(D, { chatgpt: "go", gemini: "plus", claude: "free", perplexity: "free" }, rate)), won(aiTotalFor(D, { chatgpt: "go", gemini: "plus", claude: "free", perplexity: "free" }, rate) * 12)],
        ["Plus 단독", "ChatGPT Plus", won(aiTotalFor(D, { chatgpt: "plus", gemini: "free", claude: "free", perplexity: "free" }, rate)), won(aiTotalFor(D, { chatgpt: "plus", gemini: "free", claude: "free", perplexity: "free" }, rate) * 12)],
        ["Plus + Claude Pro", "ChatGPT Plus · Claude Pro", won(aSet), won(aSet * 12)]
      ];

      return {
        why: why,
        whyNote:
          "2026년 12월 공식 요금 기준입니다. 프로모션·연간 할인·카드 해외이용수수료는 반영하지 않았습니다.",
        grade: grade,
        loss: loss,
        charts: [chartBars, chartCombo],
        ab: ab,
        insights: insights,
        examples: {
          caption: "조합별 월·연 비용 (환율 " + comma(rate) + "원)",
          head: ["조합", "구성", "월", "연"],
          rows: exRows,
          note: "입력한 환율을 그대로 적용했습니다. 환율을 바꾸면 표도 함께 바뀝니다."
        }
      };
    }
  };

  function aiTotalFor(D, plans, rate) {
    var r = D.compute({
      chatgpt: plans.chatgpt,
      gemini: plans.gemini,
      claude: plans.claude,
      perplexity: plans.perplexity,
      rate: rate
    });
    return r ? r.total : 0;
  }

  function cheapestOf(r, rate) {
    var sum = 0;
    r.perServiceCheapest.forEach(function (p) {
      sum += p.krw;
    });
    return sum;
  }

  /* ========== 7) K-패스 vs 기후동행카드 ========== */
  TOOLS["transit"] = {
    run: function () {
      var D = root.DotoriTransit;
      if (!D) return null;
      var workDays = pick("transit-days", 5);
      var roundTrips = pick("transit-rounds", 1);
      var fare = pick("transit-fare", 1550);
      var weekend = pick("transit-weekend", 0);
      var type = radio("transit-type") || "general";
      var seoul = checked("transit-seoul");
      var bike = checked("transit-bike");
      if (!(fare > 0)) return null;
      if (!(workDays > 0) && !(weekend > 0)) return null;

      var r = D.compute({
        workDays: workDays,
        roundTrips: roundTrips,
        fare: fare,
        weekendTrips: weekend,
        type: type,
        bike: bike,
        seoulArea: seoul
      });
      if (!r || !(r.monthlyTrips > 0)) return null;

      LAST.transit = { trips: r.monthlyTrips, fare: fare, kpassPay: r.kpassPay, climatePay: r.climatePay };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({
        label: "월 이용 횟수",
        expr:
          "(주 " + workDays + "일 × 왕복 " + roundTrips + "회 × 2 + 주말 " + weekend + "회) × 52주 ÷ 12개월",
        value: comma(r.monthlyTrips) + "회"
      });
      why.push({ label: "월 교통비 원금", expr: comma(r.monthlyTrips) + "회 × " + comma(fare) + "원", value: won(r.totalCost) });
      why.push({
        label: "K-패스 환급",
        expr: r.kpassEligible
          ? "min(월 60회, " + comma(r.monthlyTrips) + "회) × " + comma(fare) + "원 × " + pct1(r.rate * 100) + "%"
          : "월 15회 미만 — 환급 대상 아님",
        value: won(r.kpassRefund)
      });
      why.push({ label: "K-패스 실부담", expr: "원금 " + won(r.totalCost) + " − 환급 " + won(r.kpassRefund), value: won(r.kpassPay) });
      why.push({
        label: "기후동행카드 실부담",
        expr: "min(원금 " + won(r.totalCost) + ", 월정액 " + won(r.climateFee) + ")",
        value: won(r.climatePay)
      });
      why.push({
        label: "차이",
        expr: "|K-패스 " + won(r.kpassPay) + " − 기후동행 " + won(r.climatePay) + "|",
        value: won(r.diff) + (r.cheaper === "same" ? " (동일)" : r.cheaper === "kpass" ? " (K-패스 유리)" : " (기후동행 유리)")
      });

      /* ---- 등급 배지 ---- */
      var grade = {
        grade: r.cheaper === "kpass" ? "K-패스" : r.cheaper === "climate" ? "기후동행" : "동일",
        tone: r.cheaper === "same" ? "info" : "ok",
        label: "월 " + comma(r.monthlyTrips) + "회 · " + r.typeLabel.replace(/\s*\(.*\)/, ""),
        note:
          "본전(기후동행 월정액 ÷ 1회 요금) " + comma(r.breakEvenTrips) + "회 · 지금 " + comma(r.monthlyTrips) + "회"
      };

      /* ---- 차이 한 줄 ---- */
      var loss = "";
      if (r.bestSaving > 0) {
        loss =
          "이용 패턴에서는 " + (r.cheaper === "kpass" ? "K-패스" : "기후동행카드") + "가 월 <b>" + won(r.bestSaving) +
          "</b>, 연 <b>" + won(r.yearlyBestSaving) + "</b> 유리합니다.";
      }

      /* ---- 차트 2종 ---- */
      var chartBars = {
        type: "bars",
        caption: "월 교통비 부담 비교",
        rows: [
          { label: "원금(할인 전)", value: r.totalCost, text: won(r.totalCost), tone: "grey" },
          { label: "K-패스 실부담", value: r.kpassPay, text: won(r.kpassPay), tone: "blue" },
          { label: "기후동행카드", value: r.climatePay, text: won(r.climatePay), tone: "amber" }
        ],
        note: "K-패스는 다음 달 환급 기준, 기후동행카드는 월정액 선불 기준입니다."
      };
      var tripTicks = [20, 25, 30, 35, 40, 44, 50, 55, 60, 70, 80];
      var kp = tripTicks.map(function (n) {
        return { y: D.byTrips(n, fare, r.rate, r.climateFee).kpassPay };
      });
      var cl = tripTicks.map(function (n) {
        return { y: D.byTrips(n, fare, r.rate, r.climateFee).climatePay };
      });
      var beIdx = 0;
      var beBest = Infinity;
      tripTicks.forEach(function (n, i) {
        var d = Math.abs(n - r.breakEvenTrips);
        if (d < beBest) { beBest = d; beIdx = i; }
      });
      var chartLine = {
        type: "line",
        caption: "이용 횟수별 실부담 — K-패스 vs 기후동행",
        note: "1회 " + comma(fare) + "원 · " + r.typeLabel.replace(/\s*\(.*\)/, "") + " · 기후동행 월정액 " + won(r.climateFee) + " 기준입니다.",
        yFormat: function (v) { return V.wonShort(v); },
        xTicks: [{ index: 0, label: "20회" }, { index: beIdx, label: "본전" }, { index: tripTicks.length - 1, label: "80회" }],
        marker: { index: beIdx },
        series: [
          { name: "K-패스", points: kp, tone: "blue" },
          { name: "기후동행", points: cl, tone: "amber", dash: true }
        ]
      };

      /* ---- A/B — 30회 vs 44회 ---- */
      var t30 = D.byTrips(30, fare, r.rate, r.climateFee);
      var t44 = D.byTrips(44, fare, r.rate, r.climateFee);
      var ab = {
        switchLabel: "월 30회 vs 월 44회 (1회 " + comma(fare) + "원 · " + r.typeLabel.replace(/\s*\(.*\)/, "") + ")",
        caption: "이용 횟수에 따른 유리한 카드",
        heads: ["A · 30회", "B · 44회"],
        rows: [
          { label: "원금", a: won(t30.cost), b: won(t44.cost), diff: "+" + won(t44.cost - t30.cost) },
          { label: "K-패스 실부담", a: won(t30.kpassPay), b: won(t44.kpassPay), diff: "+" + won(t44.kpassPay - t30.kpassPay) },
          { label: "기후동행 실부담", a: won(t30.climatePay), b: won(t44.climatePay), diff: won(t44.climatePay - t30.climatePay) },
          {
            label: "유리한 쪽",
            a: t30.cheaper === "kpass" ? "K-패스" : t30.cheaper === "climate" ? "기후동행" : "동일",
            b: t44.cheaper === "kpass" ? "K-패스" : t44.cheaper === "climate" ? "기후동행" : "동일",
            diff: "—"
          }
        ],
        note: "K-패스는 월 60회까지만 환급됩니다. 기후동행카드 실부담은 원금이 월정액보다 적으면 원금입니다."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push(
        "월 <b>" + comma(r.monthlyTrips) + "회</b> 이용이면 원금 " + won(r.totalCost) + "에서 K-패스는 " +
          won(r.kpassPay) + ", 기후동행카드는 " + won(r.climatePay) + "입니다."
      );
      if (r.cheaper !== "same") {
        insights.push(
          (r.cheaper === "kpass" ? "K-패스" : "기후동행카드") + "가 월 <b>" + won(r.bestSaving) + "</b> 적습니다. 기후동행 본전은 " +
            comma(r.breakEvenTrips) + "회입니다."
        );
      }
      if (!r.kpassEligible) {
        insights.push({ tone: "warn", text: "월 15회 미만이라 K-패스 환급이 없습니다. 이 경우 기후동행카드도 원금보다 비싸면 손해입니다." });
      }
      (r.warnings || []).slice(0, 2).forEach(function (w) {
        insights.push({ tone: "warn", text: w });
      });

      /* ---- 실전 예시 ---- */
      var exRows = [20, 30, 40, 44, 60, 80].map(function (n) {
        var x = D.byTrips(n, fare, r.rate, r.climateFee);
        return [
          n + "회",
          won(x.cost),
          won(x.kpassPay),
          won(x.climatePay),
          x.cheaper === "kpass" ? "K-패스" : x.cheaper === "climate" ? "기후동행" : "동일"
        ];
      });

      return {
        why: why,
        whyNote:
          "2026년 12월 기준 K-패스·기후동행카드 규정입니다. 서울 밖 구간, 환승 할인, 카드사별 환급 방식은 반영하지 않았습니다.",
        grade: grade,
        loss: loss,
        charts: [chartBars, chartLine],
        ab: ab,
        insights: insights,
        examples: {
          caption: "월 이용 횟수별 비교 (1회 " + comma(fare) + "원 · " + r.typeLabel.replace(/\s*\(.*\)/, "") + ")",
          head: ["월 이용", "원금", "K-패스", "기후동행", "유리한 쪽"],
          rows: exRows,
          note: "K-패스는 15회 이상·60회까지 환급, 기후동행은 월정액 " + won(r.climateFee) + " 기준입니다."
        }
      };
    }
  };

  /* ========== 8) 내 차 유지비 vs 대중교통 ========== */
  TOOLS["car-cost"] = {
    run: function () {
      var D = root.DotoriCarCost;
      if (!D) return null;
      var cc = num("car-cc");
      var km = num("car-km");
      if (cc === null) return null;
      if (km === null) return null;
      if (cc < 0) cc = 0;
      if (km < 0) km = 0;

      var fuelEl = el("car-fuel");
      var prepayEl = el("car-prepay");
      var kpassEl = el("car-kpass");
      var input = {
        fuelType: fuelEl ? fuelEl.value : "gasoline",
        displacement: cc,
        ageYears: pick("car-age", 0),
        efficiency: pick("car-eff", 12),
        fuelPrice: pick("car-price", 1855),
        monthlyKm: km,
        parkingTollWon: pick("car-parking", 0),
        insuranceYearWon: pick("car-ins", 0),
        maintenanceYearWon: pick("car-maint", 0),
        includeLoan: checked("car-loan-check"),
        loanMonthlyWon: pick("car-loan", 0),
        prepay: prepayEl ? prepayEl.value : "none",
        transitWon: pick("car-transit", 66650),
        kpassType: kpassEl ? kpassEl.value : "general",
        fare: pick("car-fare", 1550),
        taxiFare: pick("car-taxi", 12000)
      };
      var r = D.compute(input);
      if (!r) return null;
      if (!(r.total > 0) && !(r.transit.amount > 0)) return null;

      LAST.carcost = { total: r.total, transit: r.transit.amount, monthlyKm: r.monthlyKm };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({
        label: "연료비(월)",
        expr: comma(r.monthlyKm) + "km ÷ 연비 " + r.efficiency + r.effUnit + " × " + comma(r.fuelPrice) + "원",
        value: won(r.fuelMonthly)
      });
      why.push({
        label: "자동차세(월)",
        expr: r.tax.isEv
          ? "전기차 정액 10만원 + 지방교육세 3만원"
          : comma(r.tax.cc) + "cc × " + r.tax.ccRate + "원 × 차령계수 " + r.tax.ageFactor + " + 지방교육세 30%",
        value: won(r.taxMonthly) + (r.tax.prepayDiscount > 0 ? " (연납 공제 " + won(r.tax.prepayDiscount) + " 반영)" : "")
      });
      why.push({ label: "보험료(월)", expr: "연 " + won(r.insuranceMonthly * 12) + " ÷ 12", value: won(r.insuranceMonthly) });
      why.push({ label: "정비·소모품(월)", expr: "연 " + won(r.maintenanceMonthly * 12) + " ÷ 12", value: won(r.maintenanceMonthly) });
      why.push({ label: "주차비·통행료", expr: "월 입력값", value: won(r.parking) });
      if (r.includeLoan) why.push({ label: "할부·리스료", expr: "월 입력값", value: won(r.loan) });
      why.push({ label: "차 월 합계", expr: "연료 + 세금 + 보험 + 정비 + 주차 + 할부", value: won(r.total) });
      why.push({
        label: "대중교통(K-패스 후)",
        expr: "월 " + won(r.transit.cost) + " − 환급 " + won(r.transit.refund) + " (" + r.transit.label + ")",
        value: won(r.transit.amount)
      });
      why.push({
        label: "월 차이",
        expr: "차 " + won(r.total) + " − 대중교통 " + won(r.transit.amount),
        value: won(r.monthlyDiff) + (r.cheaper === "car" ? " (차가 적음)" : r.cheaper === "transit" ? " (대중교통이 적음)" : "")
      });

      /* ---- 등급 배지 ---- */
      var grade = {
        grade: "월 " + wonMan(r.total),
        tone: r.cheaper === "transit" ? "info" : "ok",
        label: r.fuelLabel + " · " + comma(r.monthlyKm) + "km/월",
        note:
          (r.cheaper === "transit" ? "대중교통이 월 " + won(r.monthlyDiff) + " 적습니다" : r.cheaper === "car" ? "차가 월 " + won(r.monthlyDiff) + " 적습니다" : "월 부담이 같습니다") +
          " · km당 " + comma(r.perKm) + "원"
      };

      /* ---- 차이 한 줄 (5년, 중립) ---- */
      var loss = "";
      if (r.monthlyDiff > 0) {
        loss =
          "5년 누적 차이는 <b>" + won(r.fiveYearDiff) + "</b>입니다(차 " + won(r.fiveYear) + " vs 대중교통 " +
          won(r.transit.fiveYear) + ").";
      }

      /* ---- 차트 2종 ---- */
      var chartStack = {
        type: "stack",
        caption: "월 차 비용 구성",
        note: "월 " + won(r.total) + "을 연료·세금·보험·정비·주차·할부로 나눈 값입니다. 감가상각은 빠져 있습니다.",
        segments: [
          { label: "연료", value: r.fuelMonthly, tone: "blue", text: won(r.fuelMonthly) },
          { label: "세금", value: r.taxMonthly, tone: "sky", text: won(r.taxMonthly) },
          { label: "보험", value: r.insuranceMonthly, tone: "mint", text: won(r.insuranceMonthly) },
          { label: "정비", value: r.maintenanceMonthly, tone: "amber", text: won(r.maintenanceMonthly) },
          { label: "주차", value: r.parking, tone: "grey", text: won(r.parking) },
          { label: "할부", value: r.loan, tone: "red", text: won(r.loan) }
        ]
      };
      var kmList = [500, 1000, 1500, 2000, 2500, 3000];
      var byKm = D.byMonthlyKm(input, kmList);
      var chartLine = {
        type: "line",
        caption: "주행거리별 차 비용 vs 대중교통",
        note: "같은 조건에서 월 주행거리만 바꾼 값입니다. 점선은 K-패스 환급 후 대중교통비입니다.",
        yFormat: function (v) { return V.wonShort(v); },
        xTicks: [
          { index: 0, label: "500km" },
          { index: 2, label: "1,500km" },
          { index: 5, label: "3,000km" }
        ],
        marker: { index: 1 },
        series: [
          { name: "차 비용", points: byKm.map(function (x) { return { y: x.total }; }), tone: "blue" },
          { name: "대중교통", points: byKm.map(function () { return { y: r.transit.amount }; }), tone: "amber", dash: true, dots: false }
        ]
      };

      /* ---- A/B — 1,000km vs 1,500km ---- */
      function atKm(k) {
        var copy = {};
        for (var key in input) if (Object.prototype.hasOwnProperty.call(input, key)) copy[key] = input[key];
        copy.monthlyKm = k;
        return D.compute(copy);
      }
      var k1 = atKm(1000);
      var k15 = atKm(1500);
      var ab = {
        switchLabel: "월 1,000km vs 1,500km (같은 차·같은 보험·정비 기준)",
        caption: "주행거리에 따른 월 비용",
        heads: ["A · 1,000km", "B · 1,500km"],
        rows: [
          { label: "연료비", a: won(k1.fuelMonthly), b: won(k15.fuelMonthly), diff: "+" + won(k15.fuelMonthly - k1.fuelMonthly) },
          { label: "차 월 합계", a: won(k1.total), b: won(k15.total), diff: "+" + won(k15.total - k1.total) },
          { label: "대중교통 대비", a: won(k1.monthlyDiff), b: won(k15.monthlyDiff), diff: "+" + won(k15.monthlyDiff - k1.monthlyDiff) },
          { label: "km당 비용", a: comma(k1.perKm) + "원", b: comma(k15.perKm) + "원", diff: "—" }
        ],
        note: "주행거리가 늘면 연료비만 늘고 보험·세금·정비는 거의 그대로라 km당 비용은 낮아집니다."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push(
        "차를 유지하면 월 <b>" + won(r.total) + "</b>, K-패스 후 대중교통은 <b>" + won(r.transit.amount) + "</b>입니다."
      );
      if (r.cheaper === "transit") {
        insights.push("차 대신 대중교통을 쓰면 월 <b>" + won(r.monthlyDiff) + "</b>이 남고, 그 금액으로 택시를 월 " + r.taxiRides + "회 탈 수 있습니다.");
      } else if (r.cheaper === "car") {
        insights.push("이 조건에서는 차가 대중교통보다 월 " + won(r.monthlyDiff) + " 적습니다.");
      }
      if (r.tax.prepayDiscount > 0) {
        insights.push("자동차세 연납 공제로 연 " + won(r.tax.prepayDiscount) + "이 줄었습니다.");
      }
      if (r.tax.ageFactor < 1) {
        insights.push("차령 " + r.tax.ageYears + "년으로 자동차세가 " + pct1(r.tax.ageDiscountRate * 100) + "% 경감됐습니다(12년 이상 50%).");
      }
      if (r.monthlyKm === 0) {
        insights.push({ tone: "warn", text: "월 주행거리가 0km라 연료비가 0원입니다. 보험·세금·정비 같은 고정비만 남습니다." });
      }

      /* ---- 실전 예시 ---- */
      var exRows = byKm.map(function (x) {
        return [
          comma(x.monthlyKm) + "km",
          won(x.fuelMonthly),
          won(x.total),
          won(x.diff),
          x.cheaper === "transit" ? "대중교통" : x.cheaper === "car" ? "차" : "동일"
        ];
      });

      return {
        why: why,
        whyNote:
          "유가는 2026년 11월 오피넷 전국 평균을 기본값으로 씁니다. 감가상각·취득세·보험 할인·범칙금은 반영하지 않았습니다.",
        grade: grade,
        loss: loss,
        charts: [chartStack, chartLine],
        ab: ab,
        insights: insights,
        examples: {
          caption: "주행거리별 월 비용 차이 (" + r.fuelLabel + " · 연비 " + r.efficiency + r.effUnit + ")",
          head: ["월 주행", "연료비", "차 월 합계", "대중교통 대비", "유리한 쪽"],
          rows: exRows,
          note: "대중교통은 지금 입력한 월 교통비(" + won(r.transit.cost) + ")에 K-패스 환급을 반영한 값입니다."
        }
      };
    }
  };

  /* ================================================================
     문서·일정 5종
     ================================================================ */

  /* ========== 9) 글자수·바이트 ========== */
  TOOLS["text-counter"] = {
    run: function () {
      var T = root.DotoriText;
      if (!T) return null;
      var s = text("tc-input");
      if (!s || s.trim() === "") return null;
      var a = T.analyze(s);
      if (!(a.charsWithSpace > 0)) return null;

      var euc = a.bytesEucKr;
      var utf8 = a.bytesUtf8;
      var tier = a.sms.tier;

      LAST.textcounter = { chars: a.charsWithSpace, bytes: euc, tier: tier };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({ label: "글자수(공백 포함)", expr: "유니코드 문자 기준(이모지 1자)", value: comma(a.charsWithSpace) + "자" });
      why.push({ label: "공백 제외", expr: "공백·줄바꿈 제거 후 세기", value: comma(a.charsNoSpace) + "자" });
      why.push({
        label: "EUC-KR 바이트(추정)",
        expr: "영문·숫자·공백 1바이트 + 한글·한자·기호 2바이트",
        value: comma(euc) + "B"
      });
      why.push({ label: "UTF-8 바이트", expr: "영문 1 · 한글 3 · 이모지 4바이트", value: comma(utf8) + "B" });
      why.push({ label: "200자 원고지", expr: comma(a.charsWithSpace) + "자 ÷ 200", value: pct1(a.manuscriptSheets) + "매" });
      why.push({
        label: "문자 메시지 규격",
        expr: "EUC-KR " + comma(euc) + "B → SMS 90B / LMS 2,000B 기준",
        value: a.sms.label
      });

      /* ---- 등급 배지 ---- */
      var grade = {
        grade: tier === "sms" ? "SMS" : tier === "lms" ? "LMS" : "초과",
        tone: tier === "sms" ? "ok" : tier === "lms" ? "info" : "warn",
        label: a.sms.label,
        note:
          tier === "sms"
            ? "SMS 한 건으로 발송됩니다 · 잔여 " + comma(a.sms.remaining) + "B"
            : tier === "lms"
              ? "LMS로 전환됩니다 · 2,000B까지 " + comma(a.sms.remaining) + "B 남음"
              : "LMS 2,000B를 " + comma(a.sms.over) + "B 넘어 나눠 보내야 합니다"
      };

      /* ---- 차이 한 줄 ---- */
      var loss = "";
      if (tier === "lms") {
        var cutChars = Math.ceil((euc - 90) / 2);
        loss =
          "SMS 90B를 <b>" + comma(euc - 90) + "B</b> 넘어 LMS로 발송됩니다. 한글 기준 <b>" + comma(cutChars) +
          "자</b>만 줄이면 SMS 한 건이 됩니다.";
      } else if (tier === "over") {
        loss =
          "LMS 2,000B를 <b>" + comma(a.sms.over) + "B</b> 넘었습니다. 한글 기준 " + comma(Math.ceil(a.sms.over / 2)) +
          "자를 줄이거나 나눠 보내야 합니다.";
      }

      /* ---- 차트 2종 ---- */
      var donut = {
        type: "donut",
        caption: "LMS 2,000B 대비 사용량",
        value: Math.min(euc, 2000),
        max: 2000,
        center: comma(euc) + "B",
        sub: "SMS 90B · LMS 2,000B",
        tone: tier === "sms" ? "mint" : tier === "lms" ? "amber" : "red",
        note: "EUC-KR 추정 바이트 기준입니다. 통신사 실제 청구와 1~2바이트 차이가 날 수 있습니다."
      };
      var paras = s.split(/\r\n|\r|\n/).filter(function (line) {
        return line.trim() !== "";
      });
      var paraStats = paras.map(function (line, i) {
        return { label: (i + 1) + "번째 줄", value: T.countChars(line), text: comma(T.countChars(line)) + "자" };
      }).sort(function (x, y) { return y.value - x.value; }).slice(0, 6);
      var chartBars = {
        type: "bars",
        caption: "줄(문단)별 글자수 — 긴 순서",
        rows: paraStats.map(function (p, i) {
          return { label: p.label, value: p.value, text: p.text, tone: i === 0 ? "amber" : "blue" };
        }),
        note: "줄이 " + paras.length + "개입니다. 제한 글자수에 맞출 때 긴 줄부터 줄이면 빠릅니다."
      };

      /* ---- A/B — 지금 본문 vs SMS 90B 이내 ---- */
      var cutForSms = Math.max(0, Math.ceil((euc - 90) / 2));
      var ab = {
        switchLabel: "지금 본문 vs SMS 90B 이내로 줄이기",
        caption: "SMS 규격에 맞춘 비교",
        heads: ["A · 지금", "B · SMS 이내"],
        rows: [
          { label: "EUC-KR 바이트", a: comma(euc) + "B", b: euc <= 90 ? comma(euc) + "B" : "90B 이하", diff: euc <= 90 ? "—" : "−" + comma(euc - 90) + "B" },
          { label: "글자수(공백 포함)", a: comma(a.charsWithSpace) + "자", b: comma(Math.max(0, a.charsWithSpace - cutForSms)) + "자", diff: euc <= 90 ? "—" : "−" + comma(cutForSms) + "자" },
          { label: "규격", a: a.sms.label, b: "SMS 한 건", diff: euc <= 90 ? "—" : "SMS/LMS" }
        ],
        note: "한글 1자 = EUC-KR 2바이트 기준입니다. 영문·숫자는 1바이트라 더 많이 들어갑니다."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push(
        "<b>" + comma(a.charsWithSpace) + "자</b>(공백 제외 " + comma(a.charsNoSpace) + "자) · EUC-KR <b>" + comma(euc) +
          "B</b> · UTF-8 " + comma(utf8) + "B입니다."
      );
      insights.push("200자 원고지 " + comma(a.manuscriptSheetsCeil) + "매 분량이고, 읽는 데 약 " + a.readLabel + " 걸립니다.");
      if (a.sentences > 0) {
        insights.push("문장 " + comma(a.sentences) + "개 · 단어 " + comma(a.words) + "개, 문장 평균 " + comma(a.perSentence) + "자입니다.");
      }
      if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s)) {
        insights.push({ tone: "warn", text: "이모지가 들어 있습니다. 문자 메시지에서는 UCS-2로 바뀌어 실제 바이트가 더 커질 수 있습니다." });
      }

      /* ---- 실전 예시 ---- */
      var perChar = a.charsWithSpace > 0 ? euc / a.charsWithSpace : 2;
      var exRows = [500, 1000, 1500, 2000].map(function (c) {
        var b = Math.round(c * perChar);
        return [comma(c) + "자", comma(b) + "B", comma(Math.round(c * (utf8 / a.charsWithSpace))) + "B", b <= 90 ? "SMS" : b <= 2000 ? "LMS" : "초과"];
      });

      return {
        why: why,
        whyNote:
          "글자수는 유니코드 문자 기준, 바이트는 UTF-8은 정확히·EUC-KR은 추정치입니다. 이 페이지는 입력한 글을 저장하지 않습니다.",
        grade: grade,
        loss: loss,
        charts: [donut, chartBars],
        ab: ab,
        insights: insights,
        examples: {
          caption: "지금 글의 문자 비율로 계산한 분량별 바이트",
          head: ["글자수", "EUC-KR", "UTF-8", "문자 규격"],
          rows: exRows,
          note: "이 글의 평균 바이트(한글 " + pct1(perChar) + "B/자)를 그대로 적용한 추정입니다."
        }
      };
    }
  };

  /* ========== 10) D-day·근무일 ========== */
  TOOLS["dday"] = {
    run: function () {
      var D = root.DotoriDday;
      if (!D) return null;
      var baseEl = el("dd-base");
      var targetEl = el("dd-target");
      if (!baseEl || !targetEl) return null;
      if (!baseEl.value || !targetEl.value) return null;
      var from = D.parseDate(baseEl.value);
      var to = D.parseDate(targetEl.value);
      if (!from || !to) return null;

      var diff = D.diffDays(from, to);
      var sp = D.span(from, to);
      var mp = D.monthParts(from, to);
      var wp = D.weekParts(diff);
      var dday = D.ddayText(diff);

      LAST.dday = { diff: diff, business: sp.business };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({ label: "기준일", expr: "D-day를 세는 출발점 (기준일은 세지 않음)", value: D.label(from) });
      why.push({ label: "목표일", expr: "도착일", value: D.label(to) });
      why.push({ label: "총 일수", expr: "목표일 − 기준일", value: comma(sp.total) + "일" });
      why.push({ label: "주 단위", expr: comma(sp.total) + "일 ÷ 7", value: wp.weeks + "주" + (wp.days ? " " + wp.days + "일" : "") });
      why.push({ label: "개월 단위", expr: "달력 기준 개월 + 남은 일수", value: mp.months + "개월" + (mp.days ? " " + mp.days + "일" : "") });
      why.push({
        label: "근무일",
        expr: "총 " + comma(sp.total) + "일 − 주말 " + comma(sp.weekend) + "일 − 공휴일 " + comma(sp.holiday) + "일",
        value: comma(sp.business) + "일"
      });

      /* ---- 등급 배지 ---- */
      var grade = {
        grade: dday,
        tone: diff >= 0 ? "info" : "ok",
        label: diff === 0 ? "오늘이 목표일" : diff > 0 ? "앞으로 " + comma(diff) + "일" : comma(-diff) + "일 지났음",
        note: "근무일 " + comma(sp.business) + "일 · 주말 " + comma(sp.weekend) + "일 · 공휴일 " + comma(sp.holiday) + "일"
      };

      /* ---- 차이 한 줄 ---- */
      var loss = "";
      if (diff > 0 && sp.business > 0) {
        loss =
          "남은 근무일은 <b>" + comma(sp.business) + "일</b>(" +
          Math.floor(sp.business / 5) + "주)이고, 총 " + comma(sp.total) + "일 남았습니다.";
      }

      /* ---- 차트 2종 ---- */
      var donut = {
        type: "donut",
        caption: "남은 근무일 비율",
        value: sp.business,
        max: Math.max(1, sp.total),
        center: comma(sp.business) + "일",
        sub: "전체 " + comma(sp.total) + "일 중 근무일",
        tone: "blue",
        note: "주말·법정공휴일(대체공휴일 포함)을 뺀 월~금 기준입니다."
      };
      /* 이번 달부터 4개월의 근무일 수 */
      var months = [];
      var cursorMonth = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
      for (var mi = 0; mi < 4; mi += 1) {
        var startM = new Date(Date.UTC(cursorMonth.getUTCFullYear(), cursorMonth.getUTCMonth(), 1));
        var endM = new Date(Date.UTC(cursorMonth.getUTCFullYear(), cursorMonth.getUTCMonth() + 1, 0));
        var b = 0;
        var c = startM;
        while (c.getTime() <= endM.getTime()) {
          if (D.isBusinessDay(c)) b += 1;
          c = D.addDays(c, 1);
        }
        months.push({ label: (startM.getUTCMonth() + 1) + "월", value: b, text: b + "일" });
        cursorMonth = new Date(Date.UTC(cursorMonth.getUTCFullYear(), cursorMonth.getUTCMonth() + 1, 1));
      }
      var chartBars = {
        type: "bars",
        caption: "앞으로 4개월 근무일",
        rows: months.map(function (m) {
          return { label: m.label, value: m.value, text: m.text, tone: "sky" };
        }),
        note: "월~금 기준이고 회사 자체 휴무·연차는 빠져 있습니다."
      };

      /* ---- A/B — 기준일 vs 목표일 14일 미루기 ---- */
      var to2 = D.addDays(to, 14);
      var diff2 = D.diffDays(from, to2);
      var sp2 = D.span(from, to2);
      var ab = {
        switchLabel: "목표일을 2주 미뤘을 때",
        caption: "목표일 변경 비교",
        heads: ["A · 지금", "B · +14일"],
        rows: [
          { label: "목표일", a: D.label(to), b: D.label(to2), diff: "+14일" },
          { label: "D-day", a: dday, b: D.ddayText(diff2), diff: "+14일" },
          { label: "근무일", a: comma(sp.business) + "일", b: comma(sp2.business) + "일", diff: "+" + comma(sp2.business - sp.business) + "일" }
        ],
        note: "주말·공휴일이 끼면 14일을 더해도 근무일은 그보다 적게 늘어납니다."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push("목표일까지 <b>" + dday + "</b> · 총 " + comma(sp.total) + "일입니다.");
      insights.push("그중 근무일은 <b>" + comma(sp.business) + "일</b>, 주말 " + comma(sp.weekend) + "일, 공휴일 " + comma(sp.holiday) + "일입니다.");
      if (!sp.covered) {
        insights.push({ tone: "warn", text: "공휴일 데이터는 2026·2027년만 있어, 그 밖의 기간은 평일로 계산했습니다." });
      }
      if (from.getUTCFullYear() < 1900) {
        insights.push({ tone: "warn", text: "기준일이 1900년 이전입니다. 날짜를 다시 확인해 주세요." });
      }

      /* ---- 실전 예시 ---- */
      var exRows = [7, 14, 30, 60, 100].map(function (n) {
        var t = D.addDays(from, n);
        var s2 = D.span(from, t);
        return [D.ddayText(n), D.label(t), comma(s2.business) + "일", comma(s2.weekend) + "일"];
      });

      return {
        why: why,
        whyNote:
          "근무일은 주 5일(월~금) 기준이고 회사 자체 휴무·연차·재택·교대 근무는 반영하지 않았습니다. 공휴일 데이터는 2026·2027년입니다.",
        grade: grade,
        loss: loss,
        charts: [donut, chartBars],
        ab: ab,
        insights: insights,
        examples: {
          caption: "기준일에서 N일 뒤 — 근무일과 주말",
          head: ["남은 기간", "날짜", "근무일", "주말"],
          rows: exRows,
          note: "기준일(" + D.label(from) + ")을 그대로 두고 목표일만 바꾼 값입니다."
        }
      };
    }
  };

  /* ========== 11) 실무 문자·메일 템플릿 ========== */
  TOOLS["msg-template"] = {
    run: function () {
      var M = root.DotoriMsg;
      if (!M) return null;
      var chipEl = doc.querySelector('[data-msg-tpl][aria-pressed="true"]');
      if (!chipEl) return null;
      var id = chipEl.getAttribute("data-msg-tpl");
      var tpl = M.templateById(id) || M.TEMPLATES[0];

      var values = { to: text("msg-to"), from: text("msg-from") };
      $all("#msg-fields [data-key]").forEach(function (inp) {
        values[inp.getAttribute("data-key")] = inp.value;
      });
      var toneBtn = el("msg-tone") ? el("msg-tone").querySelector('button[aria-pressed="true"]') : null;
      var tone = toneBtn && toneBtn.getAttribute("data-tone") === "casual" ? "casual" : "official";

      var r = M.render(tpl.id, values, tone);
      if (!r || !r.ok) return null;
      var other = M.render(tpl.id, values, tone === "official" ? "casual" : "official");
      var blank = (r.body.match(/○○/g) || []).length;

      LAST.msg = { id: tpl.id, bytes: r.bytes, tone: tone };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({ label: "템플릿", expr: tpl.title + " · " + r.toneLabel, value: tpl.summary });
      why.push({
        label: "값 치환",
        expr: "호칭 " + (values.to || "○○") + " · 내 이름 " + (values.from || "○○") + " · 항목 " + tpl.fields.length + "개",
        value: blank > 0 ? "빈 값 " + blank + "곳은 ○○로 표시" : "모든 값 입력됨"
      });
      why.push({ label: "글자수", expr: "유니코드 문자 기준", value: comma(r.chars) + "자" });
      why.push({ label: "EUC-KR 바이트", expr: "한글 2 · 영문/숫자 1바이트 추정", value: comma(r.bytes) + "B" });
      why.push({
        label: "문자 규격",
        expr: "SMS 90B / LMS 2,000B 기준",
        value: r.sms.label
      });
      if (r.subject) why.push({ label: "메일 제목", expr: "템플릿 규칙으로 생성", value: r.subject });

      /* ---- 등급 배지 ---- */
      var grade = {
        grade: r.sms.id === "sms" ? "SMS" : r.sms.id === "lms" ? "LMS" : "초과",
        tone: r.sms.id === "sms" ? "ok" : r.sms.id === "lms" ? "info" : "warn",
        label: r.toneLabel,
        note: comma(r.bytes) + "B · " + comma(r.chars) + "자" + (blank > 0 ? " · 빈 값 " + blank + "곳" : "")
      };

      /* ---- 차이 한 줄 ---- */
      var loss = "";
      if (r.sms.id === "lms") {
        var over = r.bytes - 90;
        loss =
          "지금 문구는 <b>" + comma(over) + "B</b>를 넘어 LMS로 발송됩니다. 한글 기준 <b>" + comma(Math.ceil(over / 2)) +
          "자</b>만 줄이면 SMS 한 건입니다.";
      } else if (r.sms.id === "over") {
        loss = "LMS 2,000B를 <b>" + comma(r.bytes - 2000) + "B</b> 넘었습니다. 나눠 보내거나 본문을 줄이세요.";
      }

      /* ---- 차트 2종 ---- */
      var donut = {
        type: "donut",
        caption: "LMS 2,000B 대비 본문 길이",
        value: Math.min(r.bytes, 2000),
        max: 2000,
        center: comma(r.bytes) + "B",
        sub: "SMS 90B · LMS 2,000B",
        tone: r.sms.id === "sms" ? "mint" : r.sms.id === "lms" ? "amber" : "red",
        note: "EUC-KR 추정 바이트 기준입니다."
      };
      var chartBars = {
        type: "bars",
        caption: "말투별 길이 비교",
        rows: [
          { label: "정중한 업무용", value: r.tone === "official" ? r.bytes : other.bytes, text: comma(r.tone === "official" ? r.bytes : other.bytes) + "B", tone: "blue" },
          { label: "부드러운 카톡용", value: r.tone === "casual" ? r.bytes : other.bytes, text: comma(r.tone === "casual" ? r.bytes : other.bytes) + "B", tone: "sky" }
        ],
        note: "같은 값으로 말투만 바꾼 결과입니다. 상대와 상황에 맞는 쪽을 고르세요."
      };

      /* ---- A/B ---- */
      var ab = {
        switchLabel: "정중한 업무용 vs 부드러운 카톡용",
        caption: "말투에 따른 길이·규격 비교",
        heads: ["A · 정중한 업무용", "B · 부드러운 카톡용"],
        rows: [
          { label: "글자수", a: comma(r.tone === "official" ? r.chars : other.chars) + "자", b: comma(r.tone === "casual" ? r.chars : other.chars) + "자", diff: (r.tone === "official" ? other.chars - r.chars : r.chars - other.chars) >= 0 ? "+" + comma(Math.abs((r.tone === "official" ? other.chars : r.chars) - (r.tone === "official" ? r.chars : other.chars))) + "자" : "−" + comma(Math.abs((r.tone === "official" ? other.chars : r.chars) - (r.tone === "official" ? r.chars : other.chars))) + "자" },
          { label: "EUC-KR", a: comma(r.tone === "official" ? r.bytes : other.bytes) + "B", b: comma(r.tone === "casual" ? r.bytes : other.bytes) + "B", diff: "—" },
          { label: "규격", a: (r.tone === "official" ? r.sms.label : other.sms.label), b: (r.tone === "casual" ? r.sms.label : other.sms.label), diff: "—" }
        ],
        note: "법적 통지(갱신 거절·퇴사)는 정중한 업무용이 안전하고, 사적인 부탁은 카톡용이 답이 빠릅니다."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push("선택한 템플릿은 <b>" + tpl.title + "</b>이고, " + r.toneLabel + "으로 <b>" + comma(r.chars) + "자</b>(" + comma(r.bytes) + "B)입니다.");
      if (blank > 0) {
        insights.push({ tone: "warn", text: "빈 값 " + blank + "곳이 ○○로 남아 있습니다. 보내기 전에 채우세요." });
      }
      if (r.subject) {
        insights.push("메일 제목은 “" + esc(r.subject) + "”로 만들어졌습니다.");
      }
      if (r.sms.id !== "sms") {
        insights.push("문자로 보내면 " + r.sms.label + "으로 나갑니다. 카톡·메일이면 이 제한은 없습니다.");
      }

      /* ---- 실전 예시 ---- */
      var exRows = [
        ["수리 요청", "정중한 업무용", "LMS", "하자 내용·방문 시간을 함께"],
        ["연차·병가", "정중한 업무용", "SMS", "사용 일시와 인수인계"],
        ["퇴사 의사", "정중한 업무용", "LMS", "마지막 근무일, 30일 전 관행"],
        ["환불 요청", "부드러운 카톡용", "LMS", "주문번호·수령일·사유"]
      ];

      return {
        why: why,
        whyNote:
          "바이트는 EUC-KR 추정치입니다. 템플릿 문구는 법적 효력을 보장하지 않으니, 중요한 통지는 문자·내용증명으로 한 번 더 남기세요.",
        grade: grade,
        loss: loss,
        charts: [donut, chartBars],
        ab: ab,
        insights: insights,
        examples: {
          caption: "상황별 템플릿과 문자 규격",
          head: ["상황", "추천 말투", "규격", "꼭 넣을 것"],
          rows: exRows,
          note: "실제 바이트는 입력값 길이에 따라 달라집니다. 계산기에 넣어 확인하세요."
        }
      };
    }
  };

  /* ========== 12) 경력기간 ========== */
  TOOLS["career"] = {
    run: function () {
      var D = root.DotoriCareer;
      if (!D) return null;
      var baseEl = el("cr-base");
      if (!baseEl || !baseEl.value) return null;
      var mode = segIn(el("cr-mode"), "merge");

      var entries = $all('#cr-list [data-row="1"]').map(function (row) {
        var q = function (k) {
          return row.querySelector('[data-k="' + k + '"]');
        };
        var hireEl = q("hire");
        var leaveEl = q("leave");
        var curEl = q("current");
        var probEl = q("probation");
        return {
          name: q("name") ? q("name").value : "",
          hire: hireEl ? hireEl.value : "",
          leave: leaveEl ? leaveEl.value : "",
          current: curEl ? curEl.checked : false,
          probation: probEl ? Number(probEl.value) || 0 : 0
        };
      });
      if (!entries.some(function (e) { return e.hire; })) return null;

      var r = D.compute({ base: baseEl.value, entries: entries, mode: mode });
      if (!r || !r.ok) return null;

      var other = D.compute({ base: baseEl.value, entries: entries, mode: mode === "merge" ? "sum" : "merge" });

      LAST.career = { label: r.label, months: r.recognizedMonths };

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({ label: "기준일", expr: "재직 중인 경력은 이 날까지 계산", value: baseEl.value });
      why.push({ label: "경력 건수", expr: "입사일이 있는 경력", value: r.count + "건" + (r.invalid.length ? " (제외 " + r.invalid.length + "건)" : "") });
      why.push({
        label: "합산 방식",
        expr: mode === "merge" ? "겹치는 기간은 한 번만 인정" : "경력별 기간을 그대로 더함",
        value: mode === "merge" ? "중복 제거" : "단순 합산"
      });
      why.push({ label: "중복 제외", expr: "겹친 기간을 한 번만 센 차이", value: comma(r.overlapDays) + "일" });
      why.push({ label: "총 경력", expr: comma(r.recognizedMonths) + "개월 (1개월 = 30일 관행)", value: r.label });
      why.push({ label: "총 경력 일수", expr: "인정 구간의 일수 합", value: comma(r.totalDays) + "일" });

      /* ---- 등급 배지 ---- */
      var grade = {
        grade: r.label,
        tone: "ok",
        label: "총 경력 " + r.recognizedMonths + "개월",
        note: "경력 " + r.count + "건" + (r.overlapDays > 0 ? " · 중복 " + comma(r.overlapDays) + "일 제외" : " · 중복 없음")
      };

      /* ---- 차이 한 줄 ---- */
      var loss = "";
      if (r.overlapDays > 0) {
        loss =
          "겹친 기간 <b>" + comma(r.overlapDays) + "일</b>을 빼고 계산했습니다. 단순 합산이면 " +
          (other && other.ok ? other.label : "—") + "이 됩니다.";
      } else {
        loss =
          "겹친 기간이 없어 중복 제거와 단순 합산이 같습니다 — 총 <b>" + r.label + "</b>(" + r.recognizedMonths + "개월).";
      }

      /* ---- 차트 2종 ---- */
      var chartBars = {
        type: "bars",
        caption: "경력별 인정 기간(개월)",
        rows: r.rows.map(function (x, i) {
          return {
            label: (x.name || i + 1 + "번 경력").slice(0, 12),
            value: x.recognizedMonths,
            text: x.recognizedMonths + "개월",
            tone: x.current ? "mint" : "blue"
          };
        }),
        note: "수습 제외와 기준일까지 계산을 반영한 인정 기간입니다."
      };
      var mergePts = [];
      var sumPts = [];
      [12, 24, 36, 48, 60].forEach(function (m) {
        mergePts.push({ y: r.recognizedMonths >= m ? 1 : 0 });
        sumPts.push({ y: other && other.ok && other.recognizedMonths >= m ? 1 : 0 });
      });
      var chartStack = {
        type: "bars",
        caption: "합산 방식 비교 (개월)",
        rows: [
          { label: "중복 제거", value: r.recognizedMonths, text: r.recognizedMonths + "개월", tone: "blue" },
          { label: "단순 합산", value: other && other.ok ? other.recognizedMonths : 0, text: other && other.ok ? other.recognizedMonths + "개월" : "—", tone: "grey" }
        ],
        note: "이력서에는 보통 중복을 제거한 기간을 적습니다. 막대는 개월 수입니다."
      };

      /* ---- A/B ---- */
      var ab = {
        switchLabel: "중복 제거 vs 단순 합산",
        caption: "합산 방식에 따른 총 경력",
        heads: ["A · 중복 제거", "B · 단순 합산"],
        rows: [
          { label: "총 경력", a: r.label, b: other && other.ok ? other.label : "—", diff: other && other.ok && other.recognizedMonths !== r.recognizedMonths ? "+" + comma(other.recognizedMonths - r.recognizedMonths) + "개월" : "—" },
          { label: "개월", a: r.recognizedMonths + "개월", b: (other && other.ok ? other.recognizedMonths : 0) + "개월", diff: "—" },
          { label: "중복 제외", a: comma(r.overlapDays) + "일", b: "0일", diff: "—" }
        ],
        note: "회사마다 만 1개월 미만 절사 기준이 다를 수 있습니다. 지원하는 곳의 기준을 확인하세요."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push("총 경력은 <b>" + r.label + "</b>(" + r.recognizedMonths + "개월), 경력 " + r.count + "건입니다.");
      if (r.overlapDays > 0) {
        insights.push("겹친 기간 " + comma(r.overlapDays) + "일을 한 번만 셌습니다. 단순 합산보다 " + comma(other.recognizedMonths - r.recognizedMonths) + "개월 적습니다.");
      }
      if (r.invalid.length) {
        insights.push({ tone: "warn", text: "입력 오류 " + r.invalid.length + "건은 계산에서 빠졌습니다. 퇴사일이 입사일보다 빠르지 않은지 확인하세요." });
      }
      if (r.rows.some(function (x) { return x.current; })) {
        insights.push("재직 중인 경력은 기준일(" + baseEl.value + ")까지로 계산했습니다.");
      }

      /* ---- 실전 예시 (내 경력 표) ---- */
      var exRows = r.rows.map(function (x, i) {
        return [
          x.name || i + 1 + "번 경력",
          x.hire,
          x.current ? "재직 중" : x.end,
          x.recognizedMonths + "개월" + (x.probation ? " (수습 " + x.probation + "개월 제외)" : "")
        ];
      });

      return {
        why: why,
        whyNote:
          "기간 합산은 1개월을 30일로 보는 인사 실무 관행을 따릅니다. 회사·기관마다 만 1개월 미만을 절사하기도 합니다.",
        grade: grade,
        loss: loss,
        charts: [chartBars, chartStack],
        ab: ab,
        insights: insights,
        examples: {
          caption: "경력별 인정 기간",
          head: ["회사", "입사일", "퇴사일", "인정 경력"],
          rows: exRows.concat([["합계", "", "", r.label]]),
          note: "이 표를 그대로 이력서에 옮기기 전에 지원처 기준을 확인하세요."
        }
      };
    }
  };

  /* ========== 13) 금액 한글 변환 ========== */
  TOOLS["amount-korean"] = {
    run: function () {
      var A = root.DotoriAmount;
      if (!A) return null;
      var n = num("ak-amount");
      if (n === null || n <= 0) return null;
      if (n >= A.MAX) return null;

      var prefix = segIn(el("ak-prefix"), "ilgeum") === "geum" ? "금" : "일금";
      var allIl = segIn(el("ak-il"), "all") !== "lead";
      var c = A.convert(n, { prefix: prefix, allIl: allIl });
      if (!c) return null;

      LAST.amount = { value: n, contract: c.contract };

      var digits = String(Math.floor(n)).length;
      var units = [
        { label: "억", cut: 100000000 },
        { label: "만", cut: 10000 },
        { label: "원", cut: 1 }
      ];

      /* ---- 산출 근거 ---- */
      var why = [];
      why.push({ label: "금액", expr: "입력한 숫자(원)", value: comma(n) + "원" });
      why.push({
        label: "자릿수",
        expr: "4자리씩 끊어 만·억 단위로 읽기",
        value: digits + "자리 · " + c.mixed
      });
      why.push({ label: "계약서 표기", expr: prefix + " + " + (allIl ? "모든 자리에 ‘일’ 표기" : "맨 앞만 ‘일’ 표기") + " + 원정", value: c.contract });
      why.push({ label: "읽는 말", expr: "한글 맞춤법 제44항(만 단위 띄어쓰기)", value: c.read });
      why.push({ label: "갖은자", expr: "위조 방지용 한자(壹·貳·參…)", value: c.hanja });
      why.push({ label: "공문서 표기", expr: "숫자 + (한글) 병기", value: c.official });

      /* ---- 등급 배지 ---- */
      var grade = {
        grade: digits + "자리",
        tone: n >= 100000000 ? "warn" : "info",
        label: n >= 100000000 ? "억 단위 금액" : n >= 10000 ? "만 단위 금액" : "만 원 미만",
        note: "계약서에는 숫자와 한글을 나란히 적어 대조합니다"
      };

      /* ---- 차트 2종 ---- */
      var chartBars = {
        type: "bars",
        caption: "표기별 글자 길이",
        rows: [
          { label: "계약서 표기", value: c.contract.length, text: c.contract.length + "자", tone: "blue" },
          { label: "읽는 말", value: c.read.length, text: c.read.length + "자", tone: "sky" },
          { label: "갖은자", value: c.hanja.length, text: c.hanja.length + "자", tone: "amber" },
          { label: "공문서", value: c.official.length, text: c.official.length + "자", tone: "grey" }
        ],
        note: "짧은 표기는 빠르지만 자릿수를 잘못 읽기 쉽습니다. 계약서는 긴 표기 + 숫자 병기가 안전합니다."
      };
      var chartUnits = {
        type: "bars",
        caption: "단위별 금액 분해",
        rows: units.map(function (u) {
          var v = Math.floor(n / u.cut);
          return { label: u.label, value: v, text: comma(v) + u.label, tone: u.label === "원" ? "grey" : "blue" };
        }),
        note: "1억 = 10,000만, 1만 = 10,000원입니다."
      };

      /* ---- A/B ---- */
      var geum = A.convert(n, { prefix: "금", allIl: allIl });
      var lead = A.convert(n, { prefix: prefix, allIl: false });
      var ab = {
        switchLabel: "‘일금’ 표기 vs ‘금’ 표기 (공문서는 ‘금’)",
        caption: "앞말에 따른 표기 비교",
        heads: ["A · " + prefix, "B · " + (prefix === "일금" ? "금" : "일금")],
        rows: [
          { label: "계약서 표기", a: c.contract, b: prefix === "일금" ? geum.contract : A.convert(n, { prefix: "일금", allIl: allIl }).contract, diff: "—" },
          { label: "글자수", a: c.contract.length + "자", b: (prefix === "일금" ? geum.contract : A.convert(n, { prefix: "일금", allIl: allIl }).contract).length + "자", diff: "—" },
          { label: "‘일’ 모두 적기", a: A.convert(n, { prefix: prefix, allIl: true }).contract, b: lead.contract, diff: "—" }
        ],
        note: "계약서는 ‘일금’, 공문서는 ‘금’을 많이 씁니다. 금액을 고쳐 쓰지 못하게 하려면 ‘일’을 모두 적으세요."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push("계약서에는 <b>" + esc(c.contract) + "</b> 표기를 씁니다.");
      insights.push("숫자 “" + comma(n) + "원”과 한글 금액을 나란히 적으면 자릿수 오인을 줄일 수 있습니다.");
      var lenDiff = c.contract.length - (comma(n) + "원").length;
      insights.push(
        "한글 표기(" + c.contract.length + "자)가 숫자 표기(" + (comma(n) + "원").length + "자)보다 " +
          (lenDiff > 0 ? lenDiff + "자 깁니다" : lenDiff < 0 ? Math.abs(lenDiff) + "자 짧습니다" : "글자수가 같습니다") +
          ". 길지만 자릿수를 확인하기 쉽습니다."
      );
      if (n >= 100000000) {
        insights.push({ tone: "info", text: "억 단위 금액입니다. 1억 이상은 갖은자로 적는 문서가 많으니 " + esc(c.hanja) + "도 확인하세요." });
      }
      if (n % 10000 !== 0) {
        insights.push("만 원 미만 " + comma(n % 10000) + "원이 포함되어 ‘원’ 단위까지 적어야 합니다.");
      }

      /* ---- 실전 예시 ---- */
      var exRows = [1000000, 12000000, 120000000, 350000000].map(function (v) {
        var x = A.convert(v, { prefix: prefix, allIl: allIl });
        return [comma(v) + "원", x.contract, x.read];
      });

      return {
        why: why,
        whyNote:
          "한글 맞춤법 제44항과 계약서 관행을 따릅니다. 문서·기관마다 표기 규칙이 다를 수 있으니 서식을 확인하세요.",
        grade: grade,
        loss:
          "숫자 표기는 " + (comma(n) + "원").length + "자, 한글 표기는 " + c.contract.length +
          "자입니다. 계약서에는 두 표기를 나란히 적어 서로 대조합니다.",
        charts: [chartBars, chartUnits],
        ab: ab,
        insights: insights,
        examples: {
          caption: "자주 쓰는 금액의 계약서 표기",
          head: ["금액", "계약서 표기", "읽는 말"],
          rows: exRows,
          note: "지금 선택한 앞말·‘일’ 표기 방식을 그대로 적용했습니다."
        }
      };
    }
  };

  root.__DOTORI_B4_TOOLS = TOOLS;

  /* ---------------- 도구 간 값 이어받기 (K9-3) ---------------- */

  var CHAIN = {
    electricity: {
      kwh: "elec-usage",
      links: function () {
        var x = LAST.electricity;
        if (!x) return [];
        return [
          { href: "../heating/", label: "겨울 난방비" },
          { href: "../subscription-audit/", label: "고정비에 함께 넣기" }
        ];
      }
    },
    heating: {
      links: function () {
        return [
          { href: "../electricity/", label: "전기세 누진제" },
          { href: "../subscription-audit/", label: "고정비 진단" }
        ];
      }
    },
    "subscription-audit": {
      monthly: "sa-income",
      links: function () {
        return [
          { href: "../subscription-audit/?mode=ai-cost", label: "AI 구독 조합" },
          { href: "../electricity/", label: "전기세" },
          { href: "../heating/", label: "난방비" }
        ];
      }
    },
    "unit-price": {
      links: function () {
        return [{ href: "../dutch-pay/", label: "모임 회비 정산" }];
      }
    },
    "dutch-pay": {
      links: function () {
        var x = LAST.dutch;
        if (!x) return [];
        return [{ href: "../unit-price/", label: "단위가격 비교" }];
      }
    },
    "ai-cost": {
      links: function () {
        return [{ href: "../subscription-audit/", label: "고정비 진단에 합치기" }];
      }
    },
    transit: {
      links: function () {
        return [{ href: "../car-cost/", label: "차 유지비와 비교" }];
      }
    },
    "car-cost": {
      monthly: "car-transit",
      links: function () {
        return [
          { href: "../transit/", label: "K-패스 vs 기후동행" },
          { href: "../subscription-audit/", label: "고정비 진단" }
        ];
      }
    },
    "text-counter": {
      links: function () {
        return [
          { href: "../msg-template/", label: "문자 템플릿" },
          { href: "../amount-korean/", label: "금액 한글 변환" }
        ];
      }
    },
    dday: {
      links: function () {
        return [{ href: "../move-in/", label: "이사 D-30 일정" }];
      }
    },
    "msg-template": {
      links: function () {
        return [{ href: "../text-counter/", label: "글자수·바이트 확인" }];
      }
    },
    career: {
      links: function () {
        return [{ href: "../dday/", label: "D-day·근무일" }];
      }
    },
    "amount-korean": {
      links: function () {
        return [
          { href: "../text-counter/", label: "글자수·바이트" },
          { href: "../msg-template/", label: "문자 템플릿" }
        ];
      }
    }
  };

  var CHAIN_LABEL = {
    gross: "총급여",
    salary: "연봉",
    monthly: "월 실수령",
    kwh: "전기 사용량",
    fare: "기본요금"
  };

  function applyChain() {
    var slug = slugOf();
    var map = CHAIN[slug];
    if (!map) return;
    var params = new root.URLSearchParams(root.location.search);
    var applied = [];
    Object.keys(map).forEach(function (param) {
      if (param === "links") return;
      var id = map[param];
      if (!id) return;
      var v = params.get(param);
      if (v === null || v === "") return;
      var node = el(id);
      if (!node) return;
      node.setAttribute("data-chain-default", node.value);
      node.value = String(v).replace(/[^0-9.\-]/g, "");
      node.dispatchEvent(new root.Event("input", { bubbles: true }));
      node.dispatchEvent(new root.Event("change", { bubbles: true }));
      applied.push({ id: id, param: param, value: node.value });
    });
    if (!applied.length) return;
    var host = $(".calc-col");
    if (!host) return;
    var chips = applied.map(function (a) {
      return (CHAIN_LABEL[a.param || ""] || a.param) + " " + comma(Number(a.value)) +
        (a.param === "monthly" || a.param === "gross" || a.param === "salary" ? "원" : "");
    });
    var box = doc.createElement("div");
    box.className = "chain-chip";
    box.innerHTML =
      "<span>링크로 가져온 값 · " + esc(chips.join(" / ")) + "</span>" +
      '<button type="button" data-chain-clear>지우기</button>';
    host.insertBefore(box, host.firstChild);
    box.querySelector("[data-chain-clear]").addEventListener("click", function () {
      applied.forEach(function (a) {
        var node = el(a.id);
        if (!node) return;
        node.value = node.getAttribute("data-chain-default") || "";
        node.dispatchEvent(new root.Event("input", { bubbles: true }));
        node.dispatchEvent(new root.Event("change", { bubbles: true }));
      });
      box.parentNode.removeChild(box);
    });
  }

  function renderChainLinks() {
    var slug = slugOf();
    var map = CHAIN[slug];
    var host = $("[data-boost-chain-links]");
    if (!host) return;
    if (!map || !map.links) {
      host.innerHTML = "";
      host.hidden = true;
      return;
    }
    host.classList.add("chain-links");
    var links = [];
    try {
      links = map.links() || [];
    } catch (e) {
      links = [];
    }
    if (!links.length) {
      host.innerHTML = "";
      host.hidden = true;
      return;
    }
    host.hidden = false;
    host.innerHTML =
      '<span class="chain-links__label">이 값으로 이어서</span>' +
      links
        .map(function (l) {
          return '<a href="' + esc(l.href) + '">' + esc(l.label) + " →</a>";
        })
        .join("");
  }

  /* ---------------- 실행 ---------------- */

  var SLUG = slugOf();
  var CFG = TOOLS[SLUG];
  if (!CFG) return;

  function clear() {
    ["[data-why]", "[data-boost-ab]", "[data-boost-grade]", "[data-boost-loss]", "[data-boost-insight]", "[data-boost-examples]"].forEach(function (sel) {
      var node = $(sel);
      if (node) node.innerHTML = "";
    });
    $all("[data-boost-chart]").forEach(function (n) {
      n.innerHTML = "";
    });
    var exHost = $("[data-boost-examples]");
    var exSection = exHost && exHost.closest ? exHost.closest("section") : null;
    if (exSection) exSection.hidden = true;
  }

  function paint() {
    if (!CFG) return;
    var empty = K && K.isEmpty && K.isEmpty();
    var res = null;
    if (!empty) {
      try {
        res = CFG.run();
      } catch (e) {
        res = null;
      }
    }
    var section = $("[data-boost-section]");
    if (!res) {
      if (section) section.hidden = true;
      clear();
      return;
    }
    if (section) section.hidden = false;

    var whyHost = $("[data-why]");
    if (whyHost) {
      var wasOpen = whyHost.querySelector("details") ? whyHost.querySelector("details").open : false;
      whyHost.innerHTML = res.why && res.why.length ? K.why(res.why, { note: res.whyNote, open: wasOpen }) : "";
    }
    renderGrade(res);
    renderLoss(res);
    renderAb(res);
    renderInsights(res);
    renderExamples(res);

    var hosts = $all("[data-boost-chart]");
    var specs = res.charts || [];
    var mountList = [];
    hosts.forEach(function (host, i) {
      var spec = specs[i];
      if (!spec) {
        host.innerHTML = "";
        host.hidden = true;
        return;
      }
      host.hidden = false;
      V.draw(host, spec);
      mountList.push({ el: host, spec: spec, lastW: host.clientWidth });
    });
    if (mountList.length && V.mount) V.mount(mountList);
    renderChainLinks();
  }

  var timer = null;
  function schedule() {
    if (timer) root.clearTimeout(timer);
    timer = root.setTimeout(paint, 180);
  }

  function init() {
    applyChain();
    paint();
    root.setTimeout(paint, 500);
    root.setTimeout(paint, 1300);
    doc.addEventListener("input", function (e) {
      if (e.target && e.target.closest && e.target.closest(".calc-col, .yc-summary, [data-check], #sa-list, #dp-rounds, #dp-people, #cr-list, #msg-fields")) schedule();
    }, true);
    doc.addEventListener("change", function () {
      schedule();
    }, true);
    doc.addEventListener("click", function (e) {
      var t = e.target;
      if (t && t.closest && t.closest("[data-segment], [data-persona], .chip, [data-preset], [data-check], [data-unit], #dp-unit, #dp-mode, #msg-tone, #cr-mode, [data-amount], [data-msg-tpl], .calc-col .btn-ghost")) schedule();
    });
  }

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(typeof window !== "undefined" ? window : this);
