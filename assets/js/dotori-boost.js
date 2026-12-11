/* ==========================================================================
   도토리랩 — 배치 1: 세금·절세 7종 고도화 (K0·K2·K3·K4·K9)
   year-end-check · card-deduction · rent-tax · sme-tax · freelance-tax ·
   deposit-interest · pension

   각 도구의 계산 코어(window.DotoriCard 등)는 그대로 쓰고, 그 위에
   ① 산출 근거(공식→대입→결과) ② 차트(SVG) ③ A/B 비교 ④ 조건분기 인사이트
   ⑤ 등급 배지 ⑥ 중립 손실 한 줄 ⑦ 실전 예시 표 ⑧ 도구 간 값 이어받기 를 그린다.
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

  /* ---------------- 입력 읽기 ---------------- */

  function num(id) {
    var node = el(id);
    if (!node) return null;
    var raw = String(node.value === undefined ? "" : node.value).replace(/[,\s원만억%개월년세]/g, "");
    if (raw === "" || raw === "-" || raw === ".") return null;
    var n = Number(raw);
    return isFinite(n) ? n : null;
  }
  function man(id) {
    var v = num(id);
    return v === null ? null : v * 10000;
  }
  function pick(id, fallback) {
    var v = num(id);
    return v === null ? fallback : v;
  }
  function seg(id) {
    var g = el(id) || $('[data-segment="' + id + '"]');
    if (!g) return null;
    var b = g.querySelector('button[data-value][aria-pressed="true"]');
    return b ? b.getAttribute("data-value") : null;
  }
  function checked(id) {
    var node = el(id);
    return !!(node && node.checked);
  }
  function radio(name) {
    var r = doc.querySelector('input[name="' + name + '"]:checked');
    return r ? r.value : null;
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
  function setText(id, value) {
    var node = el(id);
    if (!node) return;
    var next = String(value);
    if (node.textContent !== next) node.textContent = next;
  }
  function pct1(x) {
    return (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, "");
  }

  /* ---------------- 결과 렌더 ---------------- */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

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
    html += "<thead><tr><th scope=\"col\">" + esc(ab.rowHead || "구분") + "</th>";
    html += "<th scope=\"col\">" + esc(heads[0]) + "</th>";
    html += "<th scope=\"col\">" + esc(heads[1]) + "</th>";
    html += "<th scope=\"col\">차이</th></tr></thead><tbody>";
    ab.rows.forEach(function (row) {
      html += "<tr><th scope=\"row\">" + esc(row.label) + "</th>";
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
    host.innerHTML = '<ul class="insight-list">' + list.map(function (it) {
      var tone = typeof it === "string" ? "info" : it.tone || "info";
      var text = typeof it === "string" ? it : it.text;
      return '<li data-tone="' + tone + '">' + text + "</li>";
    }).join("") + "</ul>";
  }

  function renderExamples(res) {
    var host = $("[data-boost-examples]");
    if (!host) return;
    var ex = res.examples;
    if (!ex) {
      host.innerHTML = "";
      host.hidden = true;
      return;
    }
    host.hidden = false;
    var html = '<div class="table-wrap"><table class="data table--stack"><caption>' + esc(ex.caption || "실전 예시") + "</caption><thead><tr>";
    ex.head.forEach(function (h) {
      html += '<th scope="col">' + esc(h) + "</th>";
    });
    html += "</tr></thead><tbody>";
    ex.rows.forEach(function (row) {
      html += "<tr><th scope=\"row\">" + esc(row[0]) + "</th>";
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

  /* ========== 1) 신용카드·체크카드 소득공제 ========== */
  TOOLS["card-deduction"] = {
    run: function () {
      var D = root.DotoriCard;
      var C = root.DotoriCore;
      if (!D) return null;
      var gMan = num("cd-gross");
      if (gMan === null || gMan <= 0) return null;
      var children = Number(seg("cd-children") || 0);
      var state = {
        gross: gMan,
        children: children,
        credit: man("cd-credit") || 0,
        debit: man("cd-debit") || 0,
        traditional: man("cd-traditional") || 0,
        transit: man("cd-transit") || 0,
        culture: man("cd-culture") || 0
      };
      var r = D.calc({
        gross: state.gross * 10000,
        children: children,
        credit: state.credit,
        debit: state.debit,
        traditional: state.traditional,
        transit: state.transit,
        culture: state.culture
      });
      var est = C && C.estimateIncomeTax ? C.estimateIncomeTax(gMan) : null;
      var mr = est && est.marginalRate ? est.marginalRate : 0.15;
      var saving = Math.round(r.deduction * mr * 1.1);
      var basePart = Math.min(r.subject, r.baseLimit);
      var baseGap = Math.max(0, r.baseLimit - basePart);
      var taken = Math.max(0, r.raw - r.subject);
      var shift = D.shiftEffect(r, 1000000);
      var allCredit = D.calc({
        gross: state.gross * 10000,
        children: children,
        credit: state.credit + state.debit + state.traditional + state.transit + state.culture,
        debit: 0,
        traditional: 0,
        transit: 0,
        culture: 0
      });
      var mixGap = Math.max(0, r.deduction - allCredit.deduction);

      var useRate = r.baseLimit > 0 ? basePart / r.baseLimit : 0;
      var grade =
        r.minGap > 0
          ? { grade: "C", tone: "warn", label: "최저사용금액 미달", note: "총급여의 25%까지 쓰지 못하면 공제액이 0원입니다." }
          : useRate >= 0.99
          ? { grade: "A", tone: "ok", label: "공제한도 소진", note: "기본한도 " + won(r.baseLimit) + "을 모두 채웠습니다." }
          : useRate >= 0.5
          ? { grade: "B", tone: "info", label: "한도 " + Math.round(useRate * 100) + "% 사용", note: "한도까지 " + won(baseGap) + " 남았습니다." }
          : { grade: "C", tone: "warn", label: "한도 " + Math.round(useRate * 100) + "% 사용", note: "한도까지 " + won(baseGap) + " 남았습니다." };

      var insights = [];
      if (r.minGap > 0) {
        insights.push(
          "최저사용금액까지 <b>" + won(r.minGap) + "</b> 남았습니다. 총급여의 25%까지는 결제 수단과 관계없이 공제 대상이 아닙니다."
        );
      } else if (baseGap > 0) {
        insights.push(
          "공제한도 <b>" + won(r.baseLimit) + "</b> 중 <b>" + won(baseGap) + "</b>이 비어 있습니다. 남은 결제를 체크카드·현금영수증으로 하면 같은 금액에서 30%가 적용됩니다."
        );
      } else {
        insights.push(
          "기본한도를 모두 채웠습니다. 이 상태에서는 추가 결제가 공제액을 늘리지 않으므로 카드 혜택·포인트를 비교할 구간입니다."
        );
      }
      if (shift.extra > 0) {
        insights.push(
          "신용카드 사용액 100만원을 체크카드로 옮기면 공제액이 <b>" + won(shift.extra) + "</b> 늘어납니다(한도 안에서)."
        );
      } else if (!r.limitHit) {
        insights.push("지금은 한도가 남아 있어 결제 수단을 바꾸면 공제액이 달라집니다. 12월 결제분부터 적용됩니다.");
      }
      if (state.culture > 0 && !r.cultureEligible) {
        insights.push({
          tone: "warn",
          text: "총급여 7,000만원을 넘어 문화체육 사용분은 30% 대신 신용카드 15%로 계산했습니다."
        });
      }
      if (children > 0) {
        insights.push(
          "자녀등 " + children + "명 가산으로 기본한도가 <b>" + won(r.baseLimit) + "</b>입니다(2026년 사용분부터)."
        );
      }

      return {
        why: [
          { label: "최저사용금액", expr: "총급여 " + won(r.gross) + " × 25%", value: won(r.minUse) },
          {
            label: "항목별 공제액 (한도 전)",
            expr:
              "신용 " + won(r.credit) + "×15% + 체크·현금 " + won(r.debit) + "×30%" +
              (r.traditional ? " + 전통시장 " + won(r.traditional) + "×40%" : "") +
              (r.transit ? " + 대중교통 " + won(r.transit) + "×40%" : "") +
              (r.cultureEligible ? " + 문화체육 " + won(r.cultureEligible) + "×30%" : ""),
            value: won(r.raw)
          },
          { label: "최저사용금액 차감", expr: "공제액 " + won(r.raw) + " − 최저사용 해당분", value: "−" + won(taken) },
          { label: "기본한도 적용", expr: "min(공제 대상 " + won(r.subject) + ", 한도 " + won(r.baseLimit) + ")", value: won(basePart) },
          {
            label: "추가공제",
            expr: "전통시장·대중교통·문화체육 " + won(r.extraSource) + " 중 한도 " + won(r.extraCap),
            value: won(r.extra)
          },
          { label: "2026년 소득공제액", expr: "기본 " + won(basePart) + " + 추가 " + won(r.extra), value: won(r.deduction) },
          { label: "예상 절세액", expr: "공제액 × 한계세율 " + pct1(mr * 100) + "% × 1.1(지방세)", value: won(saving) }
        ],
        whyNote:
          "소득공제는 과세표준을 줄이는 금액입니다. 절세액은 총급여만으로 계산한 간이 추정치이며, 다른 공제에 따라 달라집니다.",
        grade: grade,
        loss:
          mixGap > 0
            ? "체크·현금영수증을 쓰지 않고 모두 신용카드로 결제하면 공제액이 <b>" + won(mixGap) + "</b> 적습니다."
            : baseGap > 0
            ? "공제 한도 " + won(r.baseLimit) + " 중 " + won(baseGap) + "이 비어 있습니다."
            : "",
        charts: [
          {
            type: "bars",
            caption: "결제 수단별 공제액 (한도 적용 전)",
            note: "사용액 × 공제율입니다. 최저사용금액과 한도는 아래 게이지와 표에서 따로 적용합니다.",
            rows: [
              { label: "신용 15%", value: r.parts.credit, tone: "blue" },
              { label: "체크 30%", value: r.parts.debit, tone: "sky" },
              { label: "전통시장 40%", value: r.parts.traditional, tone: "pale" },
              { label: "대중교통 40%", value: r.parts.transit, tone: "pale" },
              { label: "문화체육 30%", value: r.parts.culture, tone: "pale" }
            ]
          },
          {
            type: "donut",
            caption: "최저사용금액 대비 사용액",
            value: Math.min(r.total, r.minUse),
            max: r.minUse || 1,
            center: r.minUse > 0 ? Math.round(Math.min(1, r.total / r.minUse) * 100) + "%" : "—",
            sub: r.minGap > 0 ? "최저사용 " + wonMan(r.minGap) + " 남음" : "최저사용금액 충족",
            tone: r.minGap > 0 ? "amber" : "mint"
          }
        ],
        ab: {
          caption: "신용카드 사용액 100만원을 체크카드로 옮겼을 때",
          heads: ["A · 지금", "B · 100만원 전환"],
          rows: [
            { label: "신용카드 사용액", a: won(r.credit), b: won(Math.max(0, r.credit - shift.amount)) },
            { label: "체크·현금 사용액", a: won(r.debit), b: won(r.debit + shift.amount) },
            { label: "2026년 공제액", a: won(r.deduction), b: won(shift.deduction), diff: shift.extra > 0 ? "+" + won(shift.extra) : "0원" }
          ],
          note:
            "이미 기본한도를 채웠다면 전환해도 공제액은 늘지 않습니다. 한도가 남아 있을 때만 의미가 있습니다."
        },
        insights: insights,
        examples: {
          caption: "총급여 구간별 계산 예시 (신용 1,500만 · 체크 300만 · 전통시장 60만 · 대중교통 60만)",
          head: ["총급여", "최저사용금액", "소득공제액", "예상 절세액"],
          rows: [3000, 4000, 5000, 7000].map(function (g) {
            var t = D.calc({
              gross: g * 10000,
              children: 0,
              credit: 15000000,
              debit: 3000000,
              traditional: 600000,
              transit: 600000,
              culture: 0
            });
            var e = C ? C.estimateIncomeTax(g) : null;
            var sv = Math.round(t.deduction * ((e && e.marginalRate) || 0.15) * 1.1);
            return [comma(g) + "만원", wonMan(t.minUse), wonMan(t.deduction), wonMan(sv)];
          }),
          note: "입력값을 바꾸면 위 결과 카드와 차트가 바로 다시 계산됩니다."
        }
      };
    }
  };

  /* ========== 2) 월세 세액공제 vs 현금영수증 ========== */
  TOOLS["rent-tax"] = {
    run: function () {
      var D = root.DotoriRent;
      var C = root.DotoriCore;
      if (!D) return null;
      var salary = num("rent-salary");
      var rent = num("rent-rent");
      if (salary === null || salary <= 0 || rent === null || rent <= 0) return null;
      var months = pick("rent-months", 12);
      var years = pick("rent-years", 5);
      var state = {
        salaryMan: salary,
        rentMan: rent,
        months: months,
        householder: checked("rent-householder"),
        housingOk: checked("rent-housing"),
        years: years
      };
      var r = D.compute(state);
      var r2 = D.compute({
        salaryMan: salary,
        rentMan: rent,
        months: months,
        householder: false,
        housingOk: state.housingOk,
        years: years
      });

      var grade =
        r.better === "credit"
          ? { grade: "A", tone: "ok", label: "세액공제 " + Math.round(r.creditRate * 100) + "% 적용", note: "현금영수증 소득공제보다 " + won(Math.abs(r.diffMonthlyWon)) + " 유리합니다." }
          : r.cashTotalWon > 0
          ? { grade: "B", tone: "info", label: "현금영수증 소득공제", note: r.creditEligible ? "차이가 크지 않지만 소득공제 쪽이 조금 유리합니다." : "세액공제 요건을 못 채워 현금영수증으로 계산했습니다." }
          : { grade: "C", tone: "warn", label: "공제 대상 아님", note: "월세 납부 내역이나 요건을 확인하세요." };

      var insights = [];
      if (r.creditEligible) {
        insights.push(
          "월세 <b>" + comma(rent) + "만원</b>을 " + months + "개월 내면 1년 절세액이 세액공제 <b>" + won(r.creditTotalWon) + "</b>, 현금영수증 <b>" + won(r.cashTotalWon) + "</b>입니다."
        );
      } else {
        insights.push({
          tone: "warn",
          text: r.creditReasons[0] || "세액공제 요건을 충족하지 않습니다."
        });
        if (r.cashTotalWon > 0) {
          insights.push("현금영수증 소득공제로 1년 <b>" + won(r.cashTotalWon) + "</b>을 돌려받는 계산입니다.");
        }
      }
      insights.push(
        "경정청구는 5년 이내 — 같은 조건이 " + r.years + "년 유지되면 합계 <b>" + won(r.totalRefund) + "</b>입니다."
      );
      if (r.annualRentMan > 1000) {
        insights.push({
          tone: "warn",
          text: "연 월세가 1,000만원을 넘어 초과분 " + wonMan((r.annualRentMan - 1000) * 10000) + "은 세액공제 대상이 아닙니다."
        });
      }
      if (!state.householder) {
        insights.push("세대원은 월세 세액공제를 받을 수 없습니다. 세대주로 전환하거나 현금영수증 소득공제를 쓰세요.");
      }

      var salaryTicks = [3000, 4000, 5000, 5500, 6500, 7000, 8000, 9000];
      var creditPoints = [];
      var cashPoints = [];
      salaryTicks.forEach(function (s) {
        var x = D.compute({
          salaryMan: s,
          rentMan: rent,
          months: months,
          householder: state.householder,
          housingOk: state.housingOk,
          years: 1
        });
        creditPoints.push({ y: x.creditTotalWon });
        cashPoints.push({ y: x.cashTotalWon });
      });
      var markerIdx = 0;
      var bestDiff = Infinity;
      salaryTicks.forEach(function (s, i) {
        var d = Math.abs(s - salary);
        if (d < bestDiff) {
          bestDiff = d;
          markerIdx = i;
        }
      });

      return {
        why: [
          { label: "연 월세", expr: comma(rent) + "만원 × " + months + "개월", value: won(r.annualRentWon) },
          { label: "세액공제 대상", expr: "min(연 월세, 한도 1,000만원)", value: wonMan(r.creditBaseMan * 10000) },
          {
            label: "공제율",
            expr: "총급여 " + comma(salary) + "만원 → " + (r.creditRate > 0 ? (r.creditRate === 0.17 ? "5,500만원 이하 17%" : "8,000만원 이하 15%") : "대상 아님"),
            value: r.creditRate > 0 ? Math.round(r.creditRate * 100) + "%" : "0%"
          },
          { label: "세액공제", expr: wonMan(r.creditBaseMan * 10000) + " × " + Math.round(r.creditRate * 100) + "%", value: won(r.creditTaxWon) },
          { label: "지방소득세", expr: won(r.creditTaxWon) + " × 10%", value: won(r.creditLocalWon) },
          { label: "1년 절세 합계", expr: won(r.creditTaxWon) + " + " + won(r.creditLocalWon), value: won(r.creditTotalWon) },
          {
            label: "현금영수증 소득공제",
            expr: "연 월세 × 30% (한도 " + comma(r.cashLimitMan) + "만원) = " + wonMan(r.deductionMan * 10000) + " 소득공제",
            value: won(r.cashTotalWon)
          }
        ],
        whyNote: "현금영수증 소득공제의 절세액은 총급여로 계산한 한계세율을 적용한 간이 추정치입니다.",
        grade: grade,
        loss:
          r.creditEligible && r.creditTotalWon > r.cashTotalWon
            ? "세액공제를 적용하지 않으면 5년 합계 " + won((r.creditTotalWon - r.cashTotalWon) * r.years) + " 차이입니다."
            : "",
        charts: [
          {
            type: "line",
            caption: "총급여별 1년 절세액 — 세액공제 vs 현금영수증",
            note: "월세 " + comma(rent) + "만원 · " + months + "개월 기준. 5,500만원과 8,000만원에서 공제율이 바뀝니다.",
            series: [
              { name: "세액공제", tone: "blue", points: creditPoints },
              { name: "현금영수증", tone: "mint", points: cashPoints }
            ],
            /* 8개 눈금을 모두 적으면 390px에서 라벨이 겹친다 — 세 칸씩 건너뛴다 */
            xTicks: salaryTicks
              .map(function (s, i) {
                return { index: i, label: comma(s) + "만" };
              })
              .filter(function (t, i) { return i % 3 === 0; }),
            marker: { index: markerIdx }
          },
          {
            type: "bars",
            caption: "경정청구 " + r.years + "년 누적",
            note: "같은 조건이 유지된다고 가정한 단순 합계입니다.",
            rows: [
              { label: "세액공제", value: r.credit5, tone: "blue" },
              { label: "현금영수증", value: r.cash5, tone: "mint" }
            ],
            max: Math.max(r.credit5, r.cash5, 1)
          }
        ],
        ab: {
          caption: "세대주 여부에 따른 차이",
          heads: ["A · 무주택 세대주", "B · 세대원"],
          rows: [
            { label: "1년 절세액", a: won(Math.max(r.creditTotalWon, r.cashTotalWon)), b: won(r.cashTotalWon), diff: won(Math.abs(Math.max(r.creditTotalWon, r.cashTotalWon) - r.cashTotalWon)) },
            { label: "5년 합계", a: won(Math.max(r.creditTotalWon, r.cashTotalWon) * r.years), b: won(r.cash5), diff: won(Math.abs(Math.max(r.creditTotalWon, r.cashTotalWon) * r.years - r.cash5)) },
            { label: "적용 방식", a: r.creditEligible ? "세액공제" : "현금영수증", b: "현금영수증", diff: "" }
          ],
          note: "세대원은 세액공제가 적용되지 않아 현금영수증 소득공제만 남습니다."
        },
        insights: insights,
        examples: {
          caption: "총급여별 비교 예시 (월세 60만원 · 12개월 · 세대주)",
          head: ["총급여", "세액공제", "현금영수증", "유리한 쪽"],
          rows: [3000, 4000, 5500, 6500, 7500, 9000].map(function (s) {
            var x = D.compute({ salaryMan: s, rentMan: 60, months: 12, householder: true, housingOk: true, years: 5 });
            return [
              comma(s) + "만원",
              wonMan(x.creditTotalWon),
              wonMan(x.cashTotalWon),
              x.better === "credit" ? "세액공제" : x.better === "cash" ? "현금영수증" : "동일"
            ];
          }),
          note: "5년 경정청구 합계는 각 방식의 1년 금액 × 5년입니다."
        }
      };
    }
  };

  /* ========== 3) 중소기업 취업자 소득세 감면 ========== */
  TOOLS["sme-tax"] = {
    run: function () {
      var D = root.DotoriSme;
      if (!D) return null;
      var salary = num("sme-salary");
      if (salary === null || salary <= 0) return null;
      var type = radio("sme-type") || "youth";
      var taxMode = seg("tax-mode") || "auto";
      var r = D.compute({
        salaryMan: salary,
        type: type,
        age: pick("sme-age", 29),
        militaryYears: pick("sme-military", 0),
        years: pick("sme-years", 5),
        excluded: checked("sme-excluded"),
        taxMode: taxMode,
        taxMan: pick("sme-tax", 350)
      });
      var cap = D.CAP;
      var s90 = Math.min(r.determinedWon * 0.9, cap);
      var s70 = Math.min(r.determinedWon * 0.7, cap);
      var t90 = Math.round(s90 * 1.1);
      var t70 = Math.round(s70 * 1.1);

      var grade =
        r.totalRefund >= 10000000
          ? { grade: "A", tone: "ok", label: "5년 " + wonMan(r.totalRefund) + " 환급 가능", note: "경정청구로 5년치를 한 번에 돌려받는 계산입니다." }
          : r.totalRefund >= 5000000
          ? { grade: "B", tone: "info", label: "5년 " + wonMan(r.totalRefund) + " 환급 가능", note: "연 " + wonMan(r.yearTotal) + "씩 " + r.years + "년치입니다." }
          : { grade: "C", tone: "warn", label: r.eligible ? "환급액 " + wonMan(r.totalRefund) : "감면 대상 아님", note: r.eligible ? "결정세액이 작아 환급액도 작습니다." : "유형·나이 요건을 확인하세요." };

      var insights = [];
      if (!r.eligible) {
        insights.push({ tone: "warn", text: esc(r.verdict) });
        if (type === "youth") {
          insights.push("만 60세 이상·장애인·경력단절여성은 70% 감면으로 신청할 수 있습니다. 나이와 유형을 바꿔 계산해 보세요.");
        }
      } else {
        insights.push(
          "1년 감면액은 소득세 <b>" + won(r.taxSaving) + "</b> + 지방소득세 <b>" + won(r.localSaving) + "</b> = <b>" + won(r.yearTotal) + "</b>입니다."
        );
        insights.push(
          "경정청구로 " + r.years + "년치를 받으면 합계 <b>" + won(r.totalRefund) + "</b>입니다(연도별 총급여가 같다고 가정)."
        );
      }
      if (r.capHit) {
        insights.push({
          tone: "warn",
          text: "연 감면 한도 200만원에 걸렸습니다. 실제 감면률은 " + pct1((r.taxSaving / r.determinedWon) * 100) + "%입니다."
        });
      }
      if (r.years < 5 && r.eligible) {
        insights.push("경정청구 기한은 5년 — 남은 " + (5 - r.years) + "년을 더하면 " + wonMan(r.yearTotal * (5 - r.years)) + "이 늘어납니다.");
      }

      return {
        why: [
          {
            label: "결정세액",
            expr: r.taxMode === "manual" ? "원천징수영수증 결정세액 직접 입력" : "총급여 " + comma(salary) + "만원으로 간이 추정",
            value: won(r.determinedWon)
          },
          { label: "감면율", expr: r.typeLabel, value: Math.round(r.rate * 100) + "%" },
          { label: "감면액 (한도 전)", expr: won(r.determinedWon) + " × " + Math.round(r.rate * 100) + "%", value: won(Math.round(r.determinedWon * r.rate)) },
          { label: "연 한도 적용", expr: "min(감면액, 한도 200만원)", value: won(r.taxSaving) },
          { label: "지방소득세 감면", expr: won(r.taxSaving) + " × 10%", value: won(r.localSaving) },
          { label: "1년 합계", expr: won(r.taxSaving) + " + " + won(r.localSaving), value: won(r.yearTotal) },
          { label: r.years + "년 경정청구", expr: won(r.yearTotal) + " × " + r.years + "년", value: won(r.totalRefund) }
        ],
        whyNote: "감면은 소득세에서 직접 빼 주는 세액감면입니다. 지방소득세는 감면된 소득세의 10%만큼 함께 줄어듭니다.",
        grade: grade,
        loss: r.eligible && r.yearTotal > 0 ? "감면을 신청하지 않으면 1년 " + won(r.yearTotal) + ", " + r.years + "년 " + won(r.totalRefund) + " 차이입니다." : "",
        charts: [
          {
            type: "bars",
            caption: "연차별 감면액 (경정청구 기준)",
            note: "같은 총급여가 유지된다고 가정한 연차별 금액입니다.",
            rows: r.byYear.map(function (y) {
              return { label: y.year + "년차", value: y.total, tone: y.applied ? "blue" : "grey", text: y.applied ? wonMan(y.total) : "대상 아님" };
            }),
            max: Math.max(r.yearTotal, 1)
          },
          {
            type: "donut",
            caption: "연 감면 한도 대비 사용률",
            value: Math.min(r.taxSaving, cap),
            max: cap,
            center: Math.round(Math.min(1, r.taxSaving / cap) * 100) + "%",
            sub: r.capHit ? "한도 도달" : "한도 200만원",
            tone: r.capHit ? "amber" : "blue"
          }
        ],
        ab: {
          caption: "청년 90%와 70% 감면 비교",
          heads: ["A · 90%", "B · 70%"],
          rows: [
            { label: "1년 소득세 감면", a: won(Math.round(s90)), b: won(Math.round(s70)) },
            { label: "1년 합계 (지방세 포함)", a: won(t90), b: won(t70) },
            { label: r.years + "년 합계", a: won(t90 * r.years), b: won(t70 * r.years) }
          ],
          note:
            t90 === t70
              ? "이 총급여에서는 90%와 70% 모두 연 감면 한도 200만원에 걸려 차이가 없습니다. 총급여가 낮아 감면액이 한도보다 작으면 차이가 생깁니다."
              : "청년(15~34세) 90%, 고령자·장애인·경력단절여성 70%입니다. 요건을 못 채우면 낮을수록 환급액이 작아집니다."
        },
        insights: insights,
        examples: {
          caption: "총급여별 1년 감면액 (청년 90% · 자동 추정)",
          head: ["총급여", "결정세액 추정", "1년 감면", "5년 합계"],
          rows: [2500, 3500, 5000, 7000].map(function (g) {
            var x = D.compute({ salaryMan: g, type: "youth", age: 29, militaryYears: 0, years: 5, excluded: false, taxMode: "auto" });
            return [comma(g) + "만원", wonMan(x.determinedWon), wonMan(x.yearTotal), wonMan(x.totalRefund)];
          }),
          note: "결정세액은 부양가족·연금보험료 공제를 반영하지 않은 간이 추정입니다."
        }
      };
    }
  };

  /* ========== 4) 프리랜서 3.3% 원천징수 ========== */
  TOOLS["freelance-tax"] = {
    run: function () {
      var D = root.DotoriFreelance;
      if (!D) return null;
      var amount = num("ft-amount");
      if (amount === null || amount <= 0) return null;
      var type = seg("ft-type") || "business";
      var mode = seg("ft-mode") || "gross";
      var year = seg("ft-year") || "current";
      var rate = type === "business" && year === "next" ? D.C.BUSINESS_RATE_NEXT : D.C.BUSINESS_RATE;
      var gross = mode === "net" ? D.solveNet(amount, type, rate) : amount;
      if (!(gross > 0)) return null;
      var r = D.calc(gross, type, rate);
      var pair = D.compareRate(gross);
      var alt = D.calc(gross, type === "other" ? "business" : "other");
      var ratePct = r.gross > 0 ? (r.withheld / r.gross) * 100 : 0;

      var isNext = rate === D.C.BUSINESS_RATE_NEXT;
      var grade =
        type === "business"
          ? {
              grade: "A",
              tone: "ok",
              label: isNext ? "사업소득 2.2% (2027~)" : "사업소득 3.3%",
              note: isNext
                ? "2027년 1월 지급분부터 적용되는 개정 세율입니다. 5월 정산에서는 경비율로 다시 계산합니다."
                : "5월 종합소득세에서 경비율을 적용해 정산합니다."
            }
          : { grade: "B", tone: "info", label: "기타소득 8.8%", note: "필요경비 60%를 인정하고 남은 소득에 22%를 뗍니다." };

      var insights = [];
      insights.push(
        "지급액 <b>" + won(r.gross) + "</b>에서 원천징수 <b>" + won(r.withheld) + "</b>을 빼면 실수령 <b>" + won(r.net) + "</b>입니다."
      );
      if (type === "business") {
        insights.push(
          "5월 종합소득세에서는 수입에서 경비율(인적용역 단순경비율)을 뺀 소득에 세율을 적용합니다. 경비율이 높은 업종이면 원천징수보다 적게 낼 수 있습니다."
        );
        insights.push(
          (isNext ? "현행 3.3%였다면" : "2027년 1월 지급분부터 2.2%가 되면") +
            " 원천징수 " + won(isNext ? pair.current.withheld : pair.next.withheld) +
            ", 실수령 " + won(isNext ? pair.current.net : pair.next.net) +
            " — 지금 계산보다 " + won(Math.abs(pair.withheldDiff)) + " 차이입니다."
        );
        insights.push(
          "같은 금액을 기타소득 8.8%로 처리하면 원천징수 " + won(alt.withheld) + " — 사업소득보다 " + won(Math.max(0, alt.withheld - r.withheld)) + " 많습니다."
        );
      } else {
        insights.push(
          "기타소득은 필요경비 60%를 인정하고 남은 금액이 5만원을 넘을 때만 22%를 뗍니다. 같은 금액을 사업소득 3.3%로 처리하면 " + won(alt.withheld) + "입니다."
        );
      }
      if (r.gross * 12 >= 12000000) {
        insights.push("이 금액이 매달 반복되면 연 " + wonMan(r.gross * 12) + " — 5월 종합소득세 신고 대상입니다.");
      }

      return {
        why: [
          { label: "세전 지급액", expr: mode === "net" ? "실수령 " + won(amount) + "에서 역산" : "계약서·견적서 금액", value: won(r.gross) },
          type === "business"
            ? { label: "소득세 " + (isNext ? "2%" : "3%"), expr: won(r.gross) + " × " + (isNext ? "2%" : "3%") + " (10원 미만 절사)", value: won(r.incomeTax) }
            : { label: "필요경비 60%", expr: won(r.gross) + " × 60%", value: won(r.expense) },
          type === "business"
            ? { label: "지방소득세 " + (isNext ? "0.2%" : "0.3%"), expr: won(r.incomeTax) + " × 10%", value: won(r.localTax) }
            : { label: "소득세 20%", expr: "소득금액 " + won(r.income) + " × 20%", value: won(r.incomeTax) },
          type === "business"
            ? { label: "원천징수 합계", expr: won(r.incomeTax) + " + " + won(r.localTax), value: won(r.withheld) }
            : { label: "지방소득세 2%", expr: won(r.incomeTax) + " × 10%", value: won(r.localTax) },
          { label: "실수령액", expr: won(r.gross) + " − " + won(r.withheld), value: won(r.net) },
          { label: "실효 원천징수율", expr: won(r.withheld) + " ÷ " + won(r.gross), value: pct1(ratePct) + "%" }
        ],
        whyNote:
          "소득세와 지방소득세를 각각 계산해 10원 미만을 버리기 때문에 단순히 3.3%를 곱한 값과 몇십 원 차이가 납니다.",
        grade: grade,
        loss: "",
        charts: [
          {
            type: "stack",
            caption: "지급액 구성 — 실수령 · 소득세 · 지방소득세",
            segments: [
              { label: "실수령", value: r.net, tone: "blue" },
              { label: "소득세", value: r.incomeTax, tone: "amber" },
              { label: "지방소득세", value: r.localTax, tone: "pale" }
            ]
          },
          {
            type: "bars",
            caption: "같은 지급액, 3.3% · 2.2% · 8.8%",
            note: "세율을 바꿨을 때의 원천징수액입니다. 2.2%는 2027년 1월 지급분부터입니다.",
            rows: [
              { label: "3.3% 원천징수", value: pair.current.withheld, tone: "amber" },
              { label: "2.2% 원천징수", value: pair.next.withheld, tone: "blue" },
              { label: "8.8% 원천징수", value: D.calc(gross, "other").withheld, tone: "pale" }
            ]
          }
        ],
        ab: {
          caption: "사업소득 3.3% vs 기타소득 8.8%",
          heads: ["A · 3.3%", "B · 8.8%"],
          rows: [
            { label: "원천징수액", a: won(D.calc(gross, "business").withheld), b: won(D.calc(gross, "other").withheld), diff: won(Math.abs(D.calc(gross, "business").withheld - D.calc(gross, "other").withheld)) },
            { label: "실수령액", a: won(D.calc(gross, "business").net), b: won(D.calc(gross, "other").net) },
            { label: "5월 정산", a: "경비율 적용 후 종합과세", b: "분리과세 선택 가능", diff: "" }
          ],
          note: "어느 쪽인지는 계약 형태·반복성으로 판단합니다. 금액 기준은 없습니다."
        },
        insights: insights,
        examples: {
          caption: "지급액별 실수령액 (사업소득 3.3%)",
          head: ["세전 지급액", "원천징수", "실수령액", "실효율"],
          rows: [1000000, 3000000, 5000000, 10000000].map(function (g) {
            var x = D.calc(g, "business");
            return [won(g), won(x.withheld), won(x.net), pct1((x.withheld / g) * 100) + "%"];
          }),
          note: "10원 미만 절사 때문에 실효율이 3.3%와 소수점에서 어긋납니다."
        }
      };
    }
  };

  /* ========== 5) 예금·적금 이자 ========== */
  TOOLS["deposit-interest"] = {
    run: function () {
      var D = root.DotoriDeposit;
      if (!D) return null;
      var amount = num("di-amount");
      if (amount === null || amount <= 0) return null;
      var type = seg("di-type") || "deposit";
      var compound = seg("di-compound") || "simple";
      var tax = seg("di-tax") || "general";
      var months = pick("di-months", 12);
      var rate = pick("di-rate", 3);
      if (!(months > 0)) return null;
      var r = D.calc({ type: type, compound: compound, months: months, amount: amount, rate: rate, tax: tax });
      var alt = D.calc({
        type: type,
        compound: compound === "monthly" ? "simple" : "monthly",
        months: months,
        amount: amount,
        rate: rate,
        tax: tax
      });
      var noTax = D.calc({ type: type, compound: compound, months: months, amount: amount, rate: rate, tax: "none" });

      var grade =
        tax === "none"
          ? { grade: "A", tone: "ok", label: "비과세 상품", note: "이자소득세 15.4%를 떼지 않습니다." }
          : r.financialIncomeWarning
          ? { grade: "C", tone: "warn", label: "종합과세 검토", note: "이자소득이 2,000만원을 넘어 금융소득종합과세 대상입니다." }
          : { grade: "B", tone: "info", label: "일반과세 15.4%", note: "소득세 14% + 지방소득세 1.4%가 원천징수됩니다." };

      var insights = [];
      insights.push(
        "세전 이자 <b>" + won(r.gross) + "</b>에서 세금 <b>" + won(r.tax.total) + "</b>을 빼면 세후 이자 <b>" + won(r.net) + "</b>, 만기 수령액 <b>" + won(r.maturity) + "</b>입니다."
      );
      insights.push(
        "연 환산 실효수익률은 <b>" + r.effectiveRate.toFixed(2) + "%</b>입니다. 표시 금리 " + pct1(rate) + "%에서 세금만큼 낮아진 값입니다."
      );
      if (type === "savings") {
        insights.push(
          "같은 총액 " + won(r.principal) + "을 예금(거치식)에 넣으면 세후 이자 " + won(r.depositNet) + " — 적금과 " + won(Math.abs(r.gap)) + " 차이입니다."
        );
      }
      if (r.protectionWarning) {
        insights.push({ tone: "warn", text: "만기 수령액이 1억원을 넘습니다. 예금자보호 한도(1억원)를 넘는 금액은 보호되지 않으니 금융기관을 나눠 예치하세요." });
      }
      if (r.financialIncomeWarning) {
        insights.push({ tone: "warn", text: "이자소득이 2,000만원을 넘으면 다른 소득과 합산해 종합과세됩니다. 분산 예치나 비과세 상품을 검토하세요." });
      }

      var periods = [12, 24, 36, 48, 60];
      var points = periods.map(function (m) {
        var x = D.calc({ type: type, compound: compound, months: m, amount: amount, rate: rate, tax: tax });
        return { y: x.maturity };
      });

      return {
        why: [
          { label: "납입 원금", expr: type === "savings" ? won(amount) + " × " + months + "개월" : "거치식 " + won(amount), value: won(r.principal) },
          {
            label: "세전 이자",
            expr:
              type === "savings"
                ? r.compound
                  ? "월복리 적립식 (매월 초 납입)"
                  : "단리 적립식 (매월 초 납입)"
                : r.compound
                ? won(r.principal) + " × ((1+" + pct1(rate) + "%/12)^" + months + " − 1)"
                : won(r.principal) + " × " + pct1(rate) + "% × " + months + "/12",
            value: won(r.gross)
          },
          { label: "소득세 14%", expr: won(r.gross) + " × 14%", value: won(r.tax.income) },
          { label: "지방소득세 1.4%", expr: won(r.tax.income) + " × 10%", value: won(r.tax.local) },
          { label: "세후 이자", expr: won(r.gross) + " − " + won(r.tax.total), value: won(r.net) },
          { label: "만기 수령액", expr: won(r.principal) + " + " + won(r.net), value: won(r.maturity) }
        ],
        whyNote: "이자소득세는 소득세 14%와 지방소득세 1.4%를 합한 15.4%이며, 각각 원 단위 미만을 절사합니다.",
        grade: grade,
        loss: tax === "general" && r.tax.total > 0 ? "비과세·세금우대 상품에 넣으면 세금 " + won(r.tax.total) + "만큼 차이입니다." : "",
        charts: [
          {
            type: "bars",
            caption: "단리 vs 월복리 세후 이자",
            note: "같은 원금·금리·기간에서 이자 계산 방식만 바꾼 값입니다.",
            rows: [
              { label: compound === true ? "월복리 (현재)" : "단리 (현재)", value: r.net, tone: "blue" },
              { label: compound === true ? "단리" : "월복리", value: alt.net, tone: "sky" },
              { label: "비과세라면", value: noTax.net, tone: "mint" }
            ]
          },
          {
            type: "line",
            caption: "기간별 만기 수령액",
            note: "같은 금리로 기간만 늘렸을 때의 세후 만기 수령액입니다.",
            series: [{ name: "만기 수령액", tone: "blue", points: points }],
            xTicks: periods.map(function (m, i) {
              return { index: i, label: m / 12 + "년" };
            })
          }
        ],
        ab: {
          caption: "일반과세 15.4% vs 비과세",
          heads: ["A · 일반과세", "B · 비과세"],
          rows: [
            { label: "세전 이자", a: won(r.gross), b: won(noTax.gross) },
            { label: "세금", a: won(r.tax.total), b: "0원", diff: "−" + won(r.tax.total) },
            { label: "세후 이자", a: won(r.net), b: won(noTax.net), diff: "+" + won(noTax.net - r.net) },
            { label: "만기 수령액", a: won(r.maturity), b: won(noTax.maturity) }
          ],
          note: "비과세는 청년도약계좌·ISA 등 요건이 있는 상품에만 적용됩니다."
        },
        insights: insights,
        examples: {
          caption: "원금·기간별 세후 만기 수령액 (연 3% · 단리 · 일반과세)",
          head: ["원금", "1년", "2년", "3년"],
          rows: [5000000, 10000000, 30000000].map(function (p) {
            return [won(p)].concat([12, 24, 36].map(function (m) {
              var x = D.calc({ type: "deposit", compound: "simple", months: m, amount: p, rate: 3, tax: "general" });
              return wonMan(x.maturity);
            }));
          }),
          note: "금리와 과세 방식을 바꾸면 위 결과 카드에 바로 반영됩니다."
        }
      };
    }
  };

  /* ========== 6) 국민연금 예상 수령액 ========== */
  TOOLS["pension"] = {
    run: function () {
      var D = root.DotoriPension;
      if (!D) return null;
      var b = num("pn-b");
      var birth = num("pn-birth");
      if (!(b > 0) || !birth) return null;
      var years = pick("pn-years", 0);
      var extraMonths = pick("pn-months", 0);
      var months = Math.round(years * 12 + extraMonths);
      var mode = seg("pn-timing") || "normal";
      var shift = Math.round(pick("pn-shift", 1));
      var r = D.calc({
        birthYear: birth,
        months: months,
        b: b,
        a: pick("pn-a", D.A_2026),
        spouse: checked("pn-spouse"),
        family: pick("pn-family", 0),
        mode: mode,
        years: shift
      });
      var normal = D.calc({
        birthYear: birth,
        months: months,
        b: b,
        a: pick("pn-a", D.A_2026),
        spouse: checked("pn-spouse"),
        family: pick("pn-family", 0),
        mode: "normal"
      });
      var early5 = D.calc({
        birthYear: birth,
        months: months,
        b: b,
        a: pick("pn-a", D.A_2026),
        spouse: checked("pn-spouse"),
        family: pick("pn-family", 0),
        mode: "early",
        years: 5
      });
      var delay5 = D.calc({
        birthYear: birth,
        months: months,
        b: b,
        a: pick("pn-a", D.A_2026),
        spouse: checked("pn-spouse"),
        family: pick("pn-family", 0),
        mode: "delay",
        years: 5
      });

      var rep = r.replacement;
      var grade =
        rep >= 50
          ? { grade: "A", tone: "ok", label: "소득대체율 " + pct1(rep) + "% (B값 대비)", note: "B값(가입기간 평균소득)의 절반 이상을 연금으로 받는 계산입니다." }
          : rep >= 30
          ? { grade: "B", tone: "info", label: "소득대체율 " + pct1(rep) + "% (B값 대비)", note: "가입기간을 늘리면 대체율이 올라갑니다." }
          : { grade: "C", tone: "warn", label: "소득대체율 " + pct1(rep) + "% (B값 대비)", note: "가입기간이 짧거나 B값이 큽니다. 추가 납입을 검토하세요." };

      var insights = [];
      if (!r.eligible) {
        insights.push({ tone: "warn", text: "가입기간이 10년(120개월) 미만이라 노령연금 대신 반환일시금 대상입니다." });
      } else {
        insights.push(
          "수급 개시 " + r.startAgeActual + "세, 예상 월 수령액 <b>" + won(r.adjustedMonthly) + "</b>입니다."
        );
        insights.push(
          "소득대체율은 <b>" + pct1(rep) + "%</b> — 예상 월 수령액을 B값(가입기간 평균소득 " + won(b) + ")으로 나눈 값으로, 결과 카드와 같은 기준입니다."
        );
      }
      if (r.breakEvenAge) {
        insights.push({
          tone: "ok",
          text:
            (mode === "early" ? "조기 " + shift + "년" : "연기 " + shift + "년") +
            " 수령은 정상 수령과 비교해 <b>" + Math.round(r.breakEvenAge) + "세</b>가 손익분기입니다. 그보다 오래 받으면 이 방식이 유리합니다."
        });
      }
      if (mode === "delay" && r.factor >= 1.3) {
        insights.push("연기 5년은 월 " + Math.round((r.factor - 1) * 100) + "% 가산입니다. 다만 연금은 소득세가 붙으므로 실수령은 조금 적습니다.");
      }

      var ages = [];
      var points = [];
      for (var s = -5; s <= 5; s += 1) {
        var v = D.calc({
          birthYear: birth,
          months: months,
          b: b,
          a: pick("pn-a", D.A_2026),
          spouse: checked("pn-spouse"),
          family: pick("pn-family", 0),
          mode: s < 0 ? "early" : s > 0 ? "delay" : "normal",
          years: Math.abs(s) || 1
        });
        ages.push({ index: points.length, label: String(r.startAge + s) + "세" });
        points.push({ y: v.adjustedMonthly });
      }
      var markerIdx = mode === "early" ? 5 - shift : mode === "delay" ? 5 + shift : 5;

      return {
        why: [
          { label: "가입기간", expr: years + "년 " + extraMonths + "개월", value: months + "개월" },
          {
            label: "기본연금액 (연)",
            expr: "1.29 × (A " + won(r.a) + " + B " + won(r.b) + ") × 가산 " + r.bonus.toFixed(3),
            value: won(r.baseAnnual)
          },
          { label: "가입기간 지급률", expr: "20년 이상 100% · 10~20년 50%+", value: pct1(r.paymentRate * 100) + "%" },
          { label: "부양가족연금", expr: (checked("pn-spouse") ? "배우자 " : "") + (pick("pn-family", 0) > 0 ? "자녀·부모 " + pick("pn-family", 0) + "명" : "") || "없음", value: "월 " + won(r.familyMonthly) },
          { label: "수령 시기 조정", expr: mode === "normal" ? "정상 수령" : (mode === "early" ? "조기 " : "연기 ") + shift + "년", value: "×" + r.factor.toFixed(3) },
          { label: "예상 월 수령액", expr: "기본연금액 × 지급률 × 조정 + 부양가족", value: won(r.adjustedMonthly) },
          { label: "소득대체율 (B값 대비)", expr: "예상 월 수령액 " + won(r.adjustedMonthly) + " ÷ B값 " + won(r.b), value: pct1(rep) + "%" }
        ],
        whyNote:
          "2026년 A값 3,193,511원과 비례상수 1.29(제도상 소득대체율 43%) 기준입니다. 위 소득대체율은 결과 카드와 같은 B값 대비 값이며, 실제 수령액은 가입 이력과 소득 변동에 따라 달라집니다.",
        grade: grade,
        loss: mode !== "normal" && r.breakEvenAge ? "정상 수령과 비교해 " + Math.round(r.breakEvenAge) + "세가 손익분기입니다." : "",
        charts: [
          {
            type: "line",
            caption: "수령 나이별 월 수령액",
            note: "조기 5년(70%)부터 연기 5년(136%)까지 같은 가입기간으로 계산했습니다.",
            series: [{ name: "월 수령액", tone: "blue", points: points }],
            xTicks: [ages[0], ages[5], ages[10]],
            marker: { index: markerIdx },
            yMin: "auto"
          },
          {
            type: "bars",
            caption: "조기 · 정상 · 연기 5년 비교",
            rows: [
              { label: "조기 5년", value: early5.adjustedMonthly, tone: "pale" },
              { label: "정상", value: normal.adjustedMonthly, tone: "blue" },
              { label: "연기 5년", value: delay5.adjustedMonthly, tone: "mint" }
            ]
          }
        ],
        ab: {
          caption: "정상 수령 vs " + (mode === "normal" ? "연기 5년" : mode === "early" ? "조기 " + shift + "년" : "연기 " + shift + "년"),
          heads: ["A · 정상", "B · " + (mode === "normal" ? "연기 5년" : (mode === "early" ? "조기 " : "연기 ") + shift + "년")],
          rows: [
            { label: "월 수령액", a: won(normal.adjustedMonthly), b: won(mode === "normal" ? delay5.adjustedMonthly : r.adjustedMonthly), diff: (function () {
              var d = (mode === "normal" ? delay5.adjustedMonthly : r.adjustedMonthly) - normal.adjustedMonthly;
              return (d >= 0 ? "+" : "−") + won(Math.abs(d));
            })() },
            { label: "연 수령액", a: won(normal.adjustedMonthly * 12), b: won((mode === "normal" ? delay5.adjustedMonthly : r.adjustedMonthly) * 12) },
            { label: "손익분기 나이", a: "—", b: mode === "normal" ? (delay5.breakEvenAge ? Math.round(delay5.breakEvenAge) + "세" : "—") : (r.breakEvenAge ? Math.round(r.breakEvenAge) + "세" : "—") }
          ],
          note: "손익분기 나이는 정상 수령과의 누적 수령액이 같아지는 나이입니다."
        },
        insights: insights,
        examples: {
          caption: "가입기간별 예상 월 수령액 (월 소득 300만원 · 1990년생 기준)",
          head: ["가입기간", "지급률", "월 수령액(정상)", "소득대체율 (B값 300만원 대비)"],
          rows: [10, 15, 20, 30, 40].map(function (y) {
            var x = D.calc({ birthYear: 1990, months: y * 12, b: 3000000, a: D.A_2026, spouse: false, family: 0, mode: "normal" });
            return [y + "년", pct1(x.paymentRate * 100) + "%", wonMan(x.normalMonthly), pct1(x.replacement) + "%"];
          }),
          note: "이 표는 B값 300만원 고정 예시라 위 결과 카드의 소득대체율과 다를 수 있습니다. 20년을 넘기면 초과 1년당 5%가 더해지고, 가입기간 지급률은 100%로 유지됩니다."
        }
      };
    }
  };

  /* ========== 7) 연말정산 공제·서류 체크 ========== */
  TOOLS["year-end-check"] = {
    /* 금액으로 환산되는 항목 — 나머지는 서류·확인 항목으로 둔다 */
    items: [
      { id: "a1", label: "연금저축·IRP 납입", short: "연금저축", action: "연금저축·IRP에 납입" },
      { id: "a2", label: "청약저축 납입", short: "청약저축", action: "청약저축 300만원 납입" },
      { id: "a3", label: "12월 월세 납부", short: "월세", action: "12월 월세를 계좌이체로 납부" },
      { id: "a4", label: "고향사랑기부 10만원", short: "고향사랑", action: "고향사랑기부 10만원" },
      { id: "a8", label: "의료비 3% 초과", short: "의료비", action: "의료비 영수증 챙기기" },
      { id: "a9", label: "기부금 영수증", short: "기부금", action: "기부금 영수증 받기" }
    ],
    run: function () {
      var C = root.DotoriCore;
      if (!C) return null;
      var gross = num("yc-gross");
      if (gross === null || gross <= 0) {
        setText("yc-refund", "—");
        setText("yc-refund-sub", "총급여를 입력하면 예상 환급액이 계산됩니다.");
        setText("yc-done-out", "—");
        setText("yc-amount-out", "—");
        setText("yc-remain-out", "—");
        return null;
      }
      var creditRate = gross <= 5500 ? 0.165 : 0.132;
      var rentRate = gross <= 5500 ? 0.17 : gross <= 8000 ? 0.15 : 0;
      var pension = pick("yc-pension", 0);
      var rent = pick("yc-rent", 0);
      var medical = pick("yc-medical", 0);
      var donation = pick("yc-donation", 0);
      var assumed = [];
      if (pension <= 0) { pension = 900; assumed.push("연금 900만원"); }
      if (rent <= 0) { rent = 60; assumed.push("월세 60만원"); }
      if (medical <= 0) { medical = 50; assumed.push("의료비 50만원"); }
      if (donation <= 0) { donation = 10; assumed.push("기부 10만원"); }

      var amounts = {
        a1: Math.min(pension, 900) * 10000 * creditRate,
        a2: (C.deductionSaving ? C.deductionSaving(120, gross).total : 0) * 10000,
        a3: Math.min(rent * 12, 1000) * 10000 * rentRate * 1.1,
        a4: 100000,
        a8: Math.max(0, medical - gross * 0.03) * 10000 * 0.15 * 1.1,
        a9: donation * 10000 * 0.15 * 1.1
      };
      Object.keys(amounts).forEach(function (k) {
        amounts[k] = Math.round(amounts[k]);
      });

      var boxes = $all("[data-check]");
      function isShown(node) {
        var box = (node.closest && node.closest("[data-item]")) || node;
        if (box.hidden) return false;
        var st = root.getComputedStyle(box);
        return st.display !== "none" && st.visibility !== "hidden";
      }
      var done = boxes.filter(function (b) {
        return b.checked;
      }).length;
      var total = boxes.length;
      var progress = total ? done / total : 0;

      var earned = 0;
      var achievable = 0;
      var rows = [];
      this.items.forEach(function (it) {
        var node = doc.querySelector('[data-check="' + it.id + '"]');
        if (!node) return;
        if (!isShown(node)) return;
        var amt = amounts[it.id] || 0;
        achievable += amt;
        if (node.checked) earned += amt;
        rows.push({ id: it.id, label: it.label, short: it.short, amount: amt, checked: node.checked });
      });
      var considered = rows.length;
      var ratio = achievable > 0 ? earned / achievable : 0;
      var checkedAmountItems = rows.filter(function (r) { return r.checked; }).length;
      setText("yc-refund", checkedAmountItems > 0 ? comma(earned) : "—");
      setText(
        "yc-refund-sub",
        checkedAmountItems > 0
          ? "체크 " + done + " / " + total + "개 · 금액 환산 " + checkedAmountItems + " / " + considered + "개 · 총급여 " + comma(gross) + "만원 기준"
          : "금액 항목을 체크하면 예상 환급액이 계산됩니다 · 총급여 " + comma(gross) + "만원 기준"
      );
      setText("yc-done-out", done + " / " + total + "개");
      setText("yc-amount-out", won(earned) + " / " + won(achievable));
      setText("yc-remain-out", won(achievable - earned));

      var grade =
        ratio >= 0.8
          ? { grade: "A", tone: "ok", label: "절세 준비도 A", note: "환산 가능한 항목의 " + Math.round(ratio * 100) + "%를 챙겼습니다." }
          : ratio >= 0.5
          ? { grade: "B", tone: "info", label: "절세 준비도 B", note: "환산 가능한 항목의 " + Math.round(ratio * 100) + "%를 챙겼습니다." }
          : { grade: "C", tone: "warn", label: "절세 준비도 C", note: "12월 31일까지 챙길 항목이 " + wonMan(achievable - earned) + " 남았습니다." };

      var remain = rows
        .filter(function (r) {
          return !r.checked && r.amount > 0;
        })
        .sort(function (a, b) {
          return b.amount - a.amount;
        });
      var insights = [];
      if (earned > 0) {
        insights.push("지금까지 체크한 항목으로 예상 환급액 <b>" + wonMan(earned) + "</b>입니다(총급여 " + comma(gross) + "만원 기준).");
      } else {
        insights.push("체크한 금액 항목이 없습니다. 아래 항목을 체크하면 예상 환급액이 바로 계산됩니다.");
      }
      insights.push(
        "체크 " + done + " / " + total + "개 · 금액 환산이 되는 " + considered + "개 항목 중 " + rows.filter(function (r) { return r.checked; }).length + "개를 챙겼습니다."
      );
      remain.slice(0, 3).forEach(function (r) {
        insights.push({
          tone: "ok",
          text: "12/31까지 " + esc(TOOLS["year-end-check"].items.filter(function (i) { return i.id === r.id; })[0].action) + " → <b>+" + wonMan(r.amount) + "</b>"
        });
      });
      if (assumed.length) {
        insights.push({ tone: "info", text: "금액을 넣지 않은 항목은 표준 가정값(" + assumed.join(" · ") + ")으로 계산했습니다." });
      }

      return {
        why: [
          { label: "기준 총급여", expr: "입력값", value: comma(gross) + "만원" },
          { label: "세액공제율", expr: gross <= 5500 ? "5,500만원 이하 16.5%" : "5,500만원 초과 13.2%", value: pct1(creditRate * 100) + "%" },
          { label: "연금계좌", expr: "min(납입 " + comma(pension) + "만원, 900만원) × " + pct1(creditRate * 100) + "%", value: won(amounts.a1) },
          { label: "월세 세액공제", expr: "min(월세 " + comma(rent) + "만 × 12, 1,000만원) × " + Math.round(rentRate * 100) + "% × 1.1", value: won(amounts.a3) },
          { label: "의료비", expr: "(의료비 " + comma(medical) + "만 − 총급여 3% " + pct1(gross * 0.03) + "만) × 15% × 1.1", value: won(amounts.a8) },
          { label: "기부금·고향사랑", expr: "기부 " + comma(donation) + "만 × 15% + 고향사랑 10만원 전액", value: won(amounts.a9 + amounts.a4) },
          { label: "예상 환급액 합계", expr: "체크한 금액 항목의 합", value: won(earned) }
        ],
        whyNote:
          "연금계좌 공제율(16.5%·13.2%)과 고향사랑기부 10만원(100,000원)은 지방소득세까지 포함한 금액입니다. 월세·의료비·기부금은 국세율에 지방소득세 10%를 더해 1.1을 곱했습니다. 실제 환급액은 다른 공제·감면과 결정세액에 따라 달라집니다.",
        grade: grade,
        loss: achievable - earned > 0 ? "체크하지 않은 항목을 그대로 두면 최대 " + won(achievable - earned) + " 차이입니다." : "",
        charts: [
          {
            type: "donut",
            caption: "체크리스트 진행률",
            value: done,
            max: total || 1,
            center: Math.round(progress * 100) + "%",
            sub: done + " / " + total + "개 완료",
            tone: progress >= 0.8 ? "mint" : "blue"
          },
          {
            type: "bars",
            caption: "항목별 예상 환급액",
            note: "체크한 항목은 진하게, 남은 항목은 옅게 표시합니다.",
            rows: rows
              .filter(function (r) {
                return r.amount > 0;
              })
              .slice()
              .sort(function (a, b) {
                return b.amount - a.amount;
              })
              .map(function (r) {
                return { label: r.short || r.label, value: r.amount, tone: r.checked ? "blue" : "pale" };
              })
          }
        ],
        ab: {
          caption: "지금 체크한 항목 vs 금액 항목 전부",
          heads: ["A · 지금", "B · 전부 점검"],
          rows: [
            { label: "예상 환급액", a: won(earned), b: won(achievable), diff: "+" + won(achievable - earned) },
            { label: "체크 항목", a: String(done) + "개", b: String(total) + "개" },
            { label: "준비도", a: Math.round(ratio * 100) + "%", b: "100%" }
          ],
          note: "B는 금액으로 환산되는 6개 항목을 모두 챙겼을 때의 합계입니다. 서류·확인 항목은 금액에 넣지 않았습니다."
        },
        insights: insights,
        examples: {
          caption: "총급여별 표준 가정 환급액 (연금 900만 · 월세 60만 · 의료비 50만 · 기부 10만)",
          head: ["총급여", "연금계좌", "월세", "의료비·기부"],
          rows: [3000, 4000, 5500, 7000].map(function (g) {
            var cr = g <= 5500 ? 0.165 : 0.132;
            var rr = g <= 5500 ? 0.17 : g <= 8000 ? 0.15 : 0;
            var p1 = Math.round(Math.min(900, 900) * 10000 * cr);
            var p3 = Math.round(Math.min(720, 1000) * 10000 * rr * 1.1);
            var p8 = Math.round(Math.max(0, 50 - g * 0.03) * 10000 * 0.15 * 1.1);
            var p9 = Math.round(10 * 10000 * 0.15 * 1.1 + 100000);
            return [comma(g) + "만원", wonMan(p1), wonMan(p3), wonMan(p8 + p9)];
          }),
          note: "청약저축 소득공제(최대 120만원)는 한계세율에 따라 달라 별도 표시하지 않았습니다."
        }
      };
    }
  };

  /* ================================================================
     배치 2 — 직장·급여 6종
     salary · min-wage · overtime-pay · severance · annual-leave · unemployment
     ================================================================ */

  /* 계산 결과를 다음 렌더(연쇄 링크)에서도 쓸 수 있게 남긴다 */
  var LAST = {};

  /* ========== 1) 연봉 실수령액 (역산 포함) ========== */
  TOOLS["salary"] = {
    run: function () {
      var D = root.DotoriSalary;
      if (!D) return null;
      var flow = seg("salary-flow") || "net";
      var mode = seg("salary-mode") || "annual";
      var severance = seg("salary-severance") || "separate";
      var amount = num("salary-amount");
      if (amount === null || amount <= 0) return null;

      var nontax = num("salary-nontax");
      if (nontax === null || nontax < 0) nontax = 0;
      var depNode = el("salary-dependents");
      var chNode = el("salary-children");
      var dependents = depNode ? Number(depNode.value) : 1;
      var children = chNode ? Number(chNode.value) : 0;
      var withholding = Number(seg("salary-withhold") || 100);
      var sme = checked("salary-sme");

      var base = {
        severance: severance,
        nonTaxableWon: nontax,
        dependents: dependents,
        children: children,
        withholding: withholding,
        sme: sme
      };

      function calcAt(annualMan) {
        var b = {};
        for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) b[k] = base[k];
        b.mode = "annual";
        b.annualMan = annualMan;
        return D.compute(b);
      }
      function netOf(x) {
        return x.smeApplied ? x.smeNet : x.net;
      }

      var r;
      var target = null;
      var foundMan = null;
      var hitDiff = 0;

      if (flow === "reverse") {
        target = amount; /* 원 */
        var lo = 1;
        var hi = 1000000;
        while (lo < hi) {
          var mid = Math.floor((lo + hi) / 2);
          if (netOf(calcAt(mid)) < target) lo = mid + 1;
          else hi = mid;
        }
        foundMan = lo;
        r = calcAt(foundMan);
        hitDiff = netOf(r) - target;
      } else {
        var input = {};
        for (var k2 in base) if (Object.prototype.hasOwnProperty.call(base, k2)) input[k2] = base[k2];
        input.mode = mode;
        if (mode === "monthly") input.monthlyMan = amount;
        else input.annualMan = amount;
        r = D.compute(input);
        foundMan = Math.round(r.annualGross / 10000);
      }

      var smeOn = r.smeApplied;
      var heroNet = smeOn ? r.smeNet : r.net;
      var heroTax = smeOn ? r.smeIncomeTax : r.incomeTax;
      var heroLocal = smeOn ? r.smeLocalTax : r.localTax;
      var heroDeduction = smeOn ? r.smeTotalDeduction : r.deduction;
      var rate = r.grossMonthly > 0 ? (heroDeduction / r.grossMonthly) * 100 : 0;
      var insRate = r.grossMonthly > 0 ? (r.insuranceTotal / r.grossMonthly) * 100 : 0;
      var taxRate = Math.max(0, rate - insRate);
      var reverse = flow === "reverse";

      LAST.salary = {
        annualMan: reverse ? foundMan : mode === "monthly" ? r.grossMonthly * 12 / 10000 : amount,
        monthlyMan: r.grossMonthly / 10000,
        net: heroNet
      };

      /* ---- 산출 근거 ---- */
      var why = [];
      if (reverse) {
        why.push({ label: "목표 월 실수령액", expr: "입력값", value: won(target) });
        why.push({
          label: "연봉 역산",
          expr: "같은 4대보험·간이세액표로 1만원 단위 탐색 → 실수령이 목표에 가장 가까운 연봉",
          value: comma(foundMan) + "만원"
        });
        why.push({
          label: "목표와의 차이",
          expr: "계산 실수령 " + won(heroNet) + " − 목표 " + won(target),
          value: (hitDiff >= 0 ? "+" : "−") + won(Math.abs(hitDiff))
        });
      }
      why.push({ label: "세전 월급", expr: "연봉 " + comma(Math.round(r.annualGross / 10000)) + "만원 ÷ " + r.divisor, value: won(r.grossMonthly) });
      why.push({
        label: "과세 월급여",
        expr: "세전 월급 " + won(r.grossMonthly) + " − 비과세 " + won(r.nonTaxableUsed),
        value: won(r.taxableMonthly)
      });
      why.push({
        label: "4대보험 (근로자)",
        expr: "국민연금 " + won(r.pension) + " + 건강 " + won(r.health) + " + 장기요양 " + won(r.ltc) + " + 고용 " + won(r.employment),
        value: won(r.insuranceTotal)
      });
      why.push({
        label: "소득세 (간이세액표)",
        expr: "부양가족 " + r.dependents + "명 · 자녀 " + r.children + "명 · 원천징수 " + r.withholding + "%",
        value: won(heroTax)
      });
      why.push({ label: "지방소득세", expr: "소득세 × 10%", value: won(heroLocal) });
      why.push({ label: "공제 합계", expr: "4대보험 + 소득세 + 지방소득세", value: won(heroDeduction) });
      why.push({ label: "월 실수령액", expr: "세전 월급 − 공제 합계", value: won(heroNet) });

      /* ---- 등급 배지 (공제율) ---- */
      var grade = {
        grade: pct1(rate) + "%",
        tone: rate >= 22 ? "warn" : "info",
        label: reverse ? "목표 연봉의 공제율" : "월급에서 빠지는 비율",
        note: "4대보험 " + pct1(insRate) + "% · 소득세·지방세 " + pct1(taxRate) + "%"
      };

      /* ---- 비과세 미적용 차이 ---- */
      var loss = "";
      if (nontax > 0) {
        var noNontax = calcAt(reverse ? foundMan : Math.round(r.annualGross / 10000));
        var noNontaxNet = netOf(noNontax);
        var gap = heroNet - noNontaxNet;
        if (gap > 0) {
          loss =
            "비과세 " + won(r.nonTaxableUsed) + "을 적용하지 않으면 월 <b>" + won(gap) +
            "</b> 만큼 더 공제됩니다.";
        }
      }

      /* ---- 차트 2종 ---- */
      var chartStack = {
        type: "stack",
        caption: "월 세전급여 구성",
        note: "세전 월급 " + won(r.grossMonthly) + "을 실수령·4대보험·세금으로 나눈 값입니다.",
        segments: [
          { label: "실수령", value: heroNet, tone: "blue", text: won(heroNet) },
          { label: "4대보험", value: r.insuranceTotal, tone: "amber", text: won(r.insuranceTotal) },
          { label: "소득세·지방세", value: heroTax + heroLocal, tone: "red", text: won(heroTax + heroLocal) }
        ]
      };

      var ticks = [3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000];
      var points = ticks.map(function (t) {
        return { y: netOf(calcAt(t)) };
      });
      var markerIdx = 0;
      var best = Infinity;
      ticks.forEach(function (t, i) {
        var d = Math.abs(t - LAST.salary.annualMan);
        if (d < best) { best = d; markerIdx = i; }
      });
      var chartLine = {
        type: "line",
        caption: "연봉별 월 실수령액",
        note: "지금 입력한 비과세·부양가족·자녀·원천징수 조건을 그대로 두고 연봉만 바꾼 값입니다.",
        series: [{ name: "월 실수령", points: points, tone: "blue" }],
        marker: { index: markerIdx },
        /* x축은 만원 단위 → '3천만 · 5천만 · 7천만 · 9천만 · 1억'
           (390px에서 8개를 모두 적으면 라벨이 겹쳐 두 칸씩 건너뛴다) */
        xTicks: ticks
          .map(function (t, i) {
            return { index: i, label: t >= 10000 ? "1억" : comma(t / 1000) + "천만" };
          })
          .filter(function (tick, i) { return i % 2 === 0 || i === ticks.length - 1; }),
        yFormat: function (v) { return V.wonShort(v); }
      };

      /* ---- A/B ---- */
      var curNet = heroNet;
      var upR = calcAt(Math.round(LAST.salary.annualMan) + 300);
      var nontaxUp = (function () {
        var b = {};
        for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) b[k] = base[k];
        b.mode = "annual";
        b.annualMan = Math.round(LAST.salary.annualMan);
        b.nonTaxableWon = Math.min(nontax + 200000, 400000);
        return D.compute(b);
      })();
      var upNet = netOf(upR);
      var nontaxNet = netOf(nontaxUp);
      var ab = {
        caption: "연봉 300만원 인상과 비과세 20만원 인상 비교",
        heads: ["A · 연봉 +300만", "B · 비과세 +20만"],
        rows: [
          { label: "세전 월급", a: won(upR.grossMonthly), b: won(nontaxUp.grossMonthly) },
          { label: "공제 합계", a: won(upR.smeApplied ? upR.smeTotalDeduction : upR.deduction), b: won(nontaxUp.smeApplied ? nontaxUp.smeTotalDeduction : nontaxUp.deduction) },
          {
            label: "월 실수령액",
            a: won(upNet),
            b: won(nontaxNet),
            diff: "A +" + won(upNet - curNet) + " · B +" + won(nontaxNet - curNet)
          },
          { label: "현재 대비 연 증가", a: "+" + won((upNet - curNet) * 12), b: "+" + won((nontaxNet - curNet) * 12) }
        ],
        note:
          "비과세는 식대·차량보조 등 항목별 한도(합계 월 40만원)까지입니다. 이미 40만원을 받고 있다면 B는 늘어나지 않습니다."
      };

      /* ---- 인사이트 ---- */
      var insights = [];
      insights.push(
        "월급 " + won(r.grossMonthly) + " 중 <b>" + pct1(rate) + "%</b>인 " + won(heroDeduction) +
          "이 4대보험·세금으로 빠집니다."
      );
      if (reverse) {
        insights.push(
          "월 실수령 <b>" + won(target) + "</b>을 받으려면 연봉이 <b>" + comma(foundMan) + "만원</b> 필요합니다. 이 연봉의 실수령은 " + won(heroNet) + "입니다."
        );
      }
      if (nontax < 200000) {
        var fill = (function () {
          var b = {};
          for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) b[k] = base[k];
          b.mode = "annual";
          b.annualMan = Math.round(LAST.salary.annualMan);
          b.nonTaxableWon = 200000;
          return D.compute(b);
        })();
        var fillGap = netOf(fill) - heroNet;
        if (fillGap > 0) {
          insights.push({
            tone: "info",
            text: "식대 20만원을 비과세로 받으면 월 <b>" + won(fillGap) + "</b>, 연 <b>" + won(fillGap * 12) + "</b> 차이가 납니다."
          });
        }
      }
      if (r.pensionBase >= D.CONST.PENSION_MAX_BASE) {
        insights.push({
          tone: "warn",
          text: "국민연금은 기준소득월액 상한 659만원이 적용되어, 그 이상 소득에서는 보험료가 늘지 않습니다."
        });
      }
      if (children > 0) {
        insights.push("자녀 " + children + "명 세액공제가 소득세에 반영되어 있습니다. 부양가족 수에 자녀가 포함되어 있는지 확인하세요.");
      }
      if (smeOn) {
        insights.push({
          tone: "ok",
          text: "중소기업 90% 감면 반영 — 월 <b>" + won(r.smeSaving) + "</b>, 연 <b>" + won(r.smeSavingAnnual) + "</b> 실수령이 늘어납니다."
        });
      }
      if (r.dependents <= 1) {
        insights.push("부양가족 1명(본인만)으로 계산했습니다. 배우자·자녀가 있으면 부양가족 수를 늘려야 소득세가 줄어듭니다.");
      }

      /* ---- 실전 예시 ---- */
      var exRows = [3000, 4000, 5000, 7000].map(function (g) {
        var t = calcAt(g);
        var n = netOf(t);
        var ded = t.smeApplied ? t.smeTotalDeduction : t.deduction;
        return [
          comma(g) + "만원",
          won(t.grossMonthly),
          won(ded),
          won(n),
          pct1((ded / (t.grossMonthly || 1)) * 100) + "%"
        ];
      });

      return {
        why: why,
        whyNote: "간이세액표 구조를 따르지만 표준세액공제 13만원, 연금계좌·의료비·교육비 공제, 건강보험 정산은 반영하지 않아 급여명세서와 월 1만원 안팎 차이가 날 수 있습니다.",
        grade: grade,
        loss: loss,
        charts: [chartStack, chartLine],
        ab: ab,
        insights: insights,
        examples: {
          caption: "연봉별 월 실수령액 (부양가족 1명 · 식대 비과세 20만원 · 원천징수 100%)",
          head: ["연봉", "세전 월급", "공제 합계", "월 실수령", "공제율"],
          rows: exRows,
          note: "지금 입력한 부양가족·비과세·원천징수·퇴직금 조건을 그대로 두고 연봉만 바꾼 값입니다."
        }
      };
    }
  };

  /* ========== 2) 최저임금·주휴수당 ========== */
  TOOLS["min-wage"] = {
    run: function () {
      var D = root.DotoriMinWage;
      if (!D) return null;
      var year = seg("mw-year") || "2026";
      var day = num("mw-day");
      var days = num("mw-days");
      var rate = num("mw-rate");
      if (rate === null || rate <= 0) return null;
      if (day === null || days === null || day <= 0 || days <= 0) return null;
      var attend = (seg("mw-attend") || "full") === "full";
      var mode = seg("mw-mode") || "hourly";
      var r = D.calc({ year: year, dayHours: day, days: days, attend: attend, mode: mode, rate: rate });
      if (!r || !(r.weeklyHours > 0)) return null;

      var hh = r.holidayHours;
      var weekly = r.weeklyHours;
      var baseRate = r.baseRate;
      var holidayPay = r.holidayPay;
      var monthNoHoliday = weekly * (D.MONTHLY_HOURS / 48) * baseRate;
      var judge = r.judge;

      LAST.minwage = {
        annualMan: r.annualPay / 10000,
        monthlyMan: r.monthlyPay / 10000,
        hourly: baseRate
      };

      var why = [
        { label: "주 소정근로시간", expr: "1일 " + day + "시간 × 주 " + days + "일", value: weekly + "시간" },
        {
          label: "주휴시간",
          expr: attend
            ? weekly >= 15
              ? "주 15시간 이상 · min(8, " + weekly + " ÷ 5)"
              : "주 15시간 미만 → 0시간"
            : "소정근로일 결근 → 이번 주 0시간",
          value: hh + "시간"
        },
        mode === "package"
          ? { label: "기본시급", expr: "포함 시급 " + won(r.inputRate) + " × " + weekly + " ÷ (" + weekly + " + " + hh + ")", value: won(baseRate) }
          : { label: "기본시급", expr: "입력값", value: won(baseRate) },
        { label: "주휴수당", expr: hh + "시간 × " + won(baseRate), value: won(holidayPay) },
        { label: "주급", expr: "(" + weekly + " + " + hh + ") × " + won(baseRate), value: won(r.weeklyPay) },
        { label: "월 환산시간", expr: "(" + weekly + " + " + hh + ") × 209 ÷ 48", value: pct1(r.monthlyHours) + "시간" },
        { label: "월급 (주휴 포함)", expr: pct1(r.monthlyHours) + "시간 × " + won(baseRate), value: won(r.monthlyPay) }
      ];

      var grade = judge.ok
        ? {
            grade: "충족",
            tone: "ok",
            label: year + "년 최저임금 " + won(judge.minHourly),
            note: judge.gap > 0 ? "기본시급이 시간당 " + won(Math.abs(judge.gap)) + " 높습니다." : "최저임금과 같은 시급입니다."
          }
        : {
            grade: "미달",
            tone: "warn",
            label: year + "년 최저임금 " + won(judge.minHourly),
            note: "시간당 " + won(Math.abs(judge.gap)) + " 부족 · 월 " + won(judge.shortMonthly) + " 부족"
          };

      var loss = "";
      if (r.holidayOk && holidayPay > 0) {
        loss =
          "주휴수당을 빼면 월 <b>" + won(r.monthlyPay - monthNoHoliday) + "</b> 적습니다(주 15시간 미만과 같은 조건).";
      } else if (attend && weekly > 0 && weekly < 15) {
        var near = D.monthlyPay(baseRate, 15);
        loss = "주 15시간까지 " + pct1(15 - weekly) + "시간 남았습니다. 넘기면 월 <b>" + won(near - r.monthlyPay) + "</b>이 늘어납니다.";
      }

      var chartStack = {
        type: "stack",
        caption: "주급 구성",
        note: "주 " + weekly + "시간 근로분과 주휴 " + hh + "시간분을 나눈 값입니다.",
        segments: [
          { label: "근로분", value: weekly * baseRate, tone: "blue", text: won(weekly * baseRate) },
          { label: "주휴수당", value: holidayPay, tone: "sky", text: won(holidayPay) }
        ]
      };

      var hoursList = [14, 15, 16, 20, 25, 30, 35, 40];
      var points = hoursList.map(function (h) {
        return { y: D.monthlyPay(baseRate, h) };
      });
      var markerIdx = 0;
      var best = Infinity;
      hoursList.forEach(function (h, i) {
        var d = Math.abs(h - weekly);
        if (d < best) { best = d; markerIdx = i; }
      });
      var chartLine = {
        type: "line",
        caption: "주 근무시간별 월급 (주휴 포함)",
        note: "같은 시급 " + won(baseRate) + " 기준입니다. 주 15시간에서 선이 한 번 꺾입니다.",
        series: [{ name: "월급", points: points, tone: "blue" }],
        marker: { index: markerIdx },
        xTicks: hoursList.map(function (h, i) { return { index: i, label: h + "h" }; }),
        yFormat: function (v) { return V.wonShort(v); }
      };

      var m15 = D.monthlyPay(baseRate, 15);
      var m16 = D.monthlyPay(baseRate, 16);
      var ab = {
        caption: "주 15시간과 16시간 비교",
        heads: ["A · 주 15시간", "B · 주 16시간"],
        rows: [
          { label: "주휴시간", a: D.holidayHours(15) + "시간", b: D.holidayHours(16) + "시간" },
          { label: "주급", a: won(D.weeklyPay(baseRate, 15)), b: won(D.weeklyPay(baseRate, 16)) },
          { label: "월급 (주휴 포함)", a: won(m15), b: won(m16), diff: "+" + won(m16 - m15) }
        ],
        note: "주 15시간이 주휴수당이 생기는 최소 조건입니다. 14시간과 15시간의 차이가 더 큽니다."
      };

      var insights = [];
      insights.push(
        "주 " + weekly + "시간 · 주휴 " + hh + "시간 → 월 <b>" + won(r.monthlyPay) + "</b>(주휴 포함, 세전)입니다."
      );
      if (r.mode === "package") {
        insights.push({
          tone: "warn",
          text: "공고의 ‘주휴 포함 시급’ " + won(r.inputRate) + "은 기본시급 <b>" + won(baseRate) + "</b>입니다. 최저임금과 비교할 때는 이 기본시급을 봐야 합니다."
        });
      }
      if (!judge.ok) {
        insights.push({
          tone: "warn",
          text: "최저임금에 시간당 <b>" + won(Math.abs(judge.gap)) + "</b> 미달합니다. 수습 3개월 감액(10%)이 적용되는 경우가 아니면 최저임금법 제6조 위반 소지가 있습니다."
        });
      } else {
        insights.push(year + "년 최저임금 " + won(judge.minHourly) + "을 충족합니다. 주휴 포함 월 환산액은 " + won(judge.minMonthly) + "입니다.");
      }
      if (!attend) {
        insights.push({ tone: "warn", text: "결근이 있는 주에는 주휴수당이 발생하지 않습니다. 그 주를 개근했을 때와 비교해 보세요." });
      }
      if (weekly < 15) {
        insights.push("주 15시간 미만은 주휴수당 대상이 아닙니다. 4주 평균으로 따지므로 한 주만 넘겨도 인정되지 않습니다.");
      }
      insights.push(
        "월 환산 " + pct1(r.monthlyHours) + "시간 · 연봉 환산 <b>" + won(r.annualPay) + "</b>입니다. 연봉으로 비교할 때는 주휴 포함 금액을 기준으로 보세요."
      );

      var exRows = [15, 20, 25, 40].map(function (h) {
        var hp = D.holidayPay(10320, h);
        var wk = D.weeklyPay(10320, h);
        var mo = D.monthlyPay(10320, h);
        return [h + "시간", D.holidayHours(h) + "시간", won(hp), won(wk), won(mo)];
      });
      return {
        why: why,
        whyNote: "월 환산은 고용노동부 최저임금 월 환산액과 같은 비례((주 소정근로 + 주휴) × 209 ÷ 48)입니다. 주 40시간이면 209시간입니다.",
        grade: grade,
        loss: loss,
        charts: [chartStack, chartLine],
        ab: ab,
        insights: insights,
        examples: {
          caption: "2026년 최저임금 10,320원 기준 주 근무시간별 급여",
          head: ["주 소정근로", "주휴시간", "주휴수당", "주급", "월급 (주휴 포함)"],
          rows: exRows,
          note: "주 40시간 미만은 (주 소정근로 + 주휴)에 209÷48을 곱해 월급을 구합니다."
        }
      };
    }
  };

  /* ========== 3) 연장·야간·휴일 가산수당 ========== */
  TOOLS["overtime-pay"] = {
    run: function () {
      var D = root.DotoriOvertime;
      if (!D) return null;
      var mode = seg("ot-mode") || "monthly";
      var salary = num("ot-salary");
      var hourly = num("ot-hourly");
      if (mode === "monthly" && (salary === null || salary <= 0)) return null;
      if (mode === "hourly" && (hourly === null || hourly <= 0)) return null;
      var week = num("ot-week");
      if (week === null || week <= 0) return null;

      var ext = num("ot-ext");
      var nightExt = num("ot-night-ext");
      var hol = num("ot-hol");
      var holOver = num("ot-hol-over");
      var nightHol = num("ot-night-hol");
      var nightReg = num("ot-night-reg");
      var size5 = (seg("ot-size") || "five") === "five";
      if ((ext || 0) + (hol || 0) + (holOver || 0) + (nightReg || 0) <= 0) return null;

      var r = D.calc({
        mode: mode,
        salary: salary || 0,
        hourly: hourly || 0,
        weekHours: week,
        size5: size5,
        ext: ext || 0,
        nightExt: nightExt || 0,
        hol: hol || 0,
        holOver: holOver || 0,
        nightHol: nightHol || 0,
        nightReg: nightReg || 0
      });

      LAST.overtime = { hourly: r.hourlyOut, total: r.total };

      var why = [
        {
          label: "통상시급",
          expr:
            mode === "monthly"
              ? "월 통상임금 " + won(r.salary) + " ÷ 월 소정근로 " + r.monthHours + "시간"
              : "입력한 시급",
          value: won(r.hourlyOut)
        },
        {
          label: "연장근로수당",
          expr: (ext || 0) + "시간 × " + won(r.hourlyOut) + " × " + (size5 ? "1.5" : "1.0"),
          value: won(r.extPay)
        },
        {
          label: "휴일근로수당",
          expr: (hol || 0) + "시간 × 1.5" + ((holOver || 0) > 0 ? " + " + holOver + "시간 × 2.0" : "") + " × " + won(r.hourlyOut),
          value: won(r.holPay)
        },
        {
          label: "야간 가산",
          expr: "(" + ((nightExt || 0) + (nightHol || 0) + (nightReg || 0)) + "시간) × " + won(r.hourlyOut) + " × 0.5",
          value: won(r.nightPay)
        },
        { label: "세전 추가 지급액", expr: "연장 + 휴일 + 야간", value: won(r.total) },
        { label: "그중 가산금", expr: "총액 − 기본 임금 " + won(r.baseTotal), value: won(r.premium) }
      ];

      var grade = size5
        ? { grade: "가산 적용", tone: "ok", label: "상시 5인 이상", note: "연장·휴일 50%, 야간 50% 추가(근로기준법 §56)" }
        : { grade: "가산 없음", tone: "warn", label: "상시 5인 미만", note: "§56이 적용되지 않아 모두 1배입니다." };

      var loss = "";
      if (size5 && (ext || 0) >= 4) {
        var shift = Math.floor(4 * r.hourly * 0.5);
        loss = "연장 4시간을 22시 이후로 옮기면 야간 가산이 붙어 <b>+" + won(shift) + "</b> 늘어납니다.";
      } else if (size5 && (hol || 0) > 0) {
        loss = "휴일 8시간을 넘긴 시간은 2배입니다. 초과분 1시간당 " + won(Math.floor(r.hourly * 2)) + "입니다.";
      } else if (!size5) {
        loss = "5인 미만이면 같은 시간을 일해도 가산이 붙지 않아 1배로 계산됩니다.";
      }

      var chartStack = {
        type: "stack",
        caption: "추가 지급액 구성",
        note: "이번 달 추가 지급액 " + won(r.total) + "을 연장·휴일·야간으로 나눈 값입니다.",
        segments: [
          { label: "연장근로", value: r.extPay, tone: "blue", text: won(r.extPay) },
          { label: "휴일근로", value: r.holPay, tone: "sky", text: won(r.holPay) },
          { label: "야간 가산", value: r.nightPay, tone: "amber", text: won(r.nightPay) }
        ]
      };

      var rateRows = D.rateTable(r.hourly, size5);
      var chartBars = {
        type: "bars",
        caption: "근로 유형별 1시간 단가",
        note: "통상시급 " + won(r.hourlyOut) + " 기준입니다. 5인 미만은 모두 1배입니다.",
        rows: rateRows.map(function (x, i) {
          return {
            label: ["연장", "야간만", "연장야간", "휴일", "휴일초과", "휴일야간", "초과야간"][i] + " " + x.mult + "배",
            value: x.unit,
            text: won(x.unit),
            tone: i === 2 || i === 4 ? "amber" : "blue"
          };
        })
      };

      var extA = 10;
      var extB = 20;
      var baseOther = {
        mode: mode, salary: salary || 0, hourly: hourly || 0, weekHours: week, size5: size5,
        nightExt: 0, hol: hol || 0, holOver: holOver || 0, nightHol: nightHol || 0, nightReg: nightReg || 0
      };
      var rA = D.calc(Object.assign({}, baseOther, { ext: extA }));
      var rB = D.calc(Object.assign({}, baseOther, { ext: extB }));
      var ab = {
        caption: "야근 10시간과 20시간 비교 (야간 시간 제외)",
        heads: ["A · 연장 10시간", "B · 연장 20시간"],
        rows: [
          { label: "연장근로수당", a: won(rA.extPay), b: won(rB.extPay) },
          { label: "추가 지급액 합계", a: won(rA.total), b: won(rB.total), diff: "+" + won(rB.total - rA.total) }
        ],
        note: "주 12시간(월 약 52시간)을 넘는 연장은 근로기준법 §53 한도를 넘습니다. 금액과 별개로 한도 위반 여부를 확인하세요."
      };

      var insights = [];
      insights.push(
        "통상시급 <b>" + won(r.hourlyOut) + "</b> 기준으로 이번 달 추가 지급액은 <b>" + won(r.total) + "</b>입니다."
      );
      if ((nightExt || 0) > 0) {
        insights.push("연장 + 야간이 겹친 " + nightExt + "시간은 2배(" + won(Math.floor(r.hourly * 2)) + "/시간)가 적용됩니다.");
      }
      if (r.overLimit) {
        insights.push({
          tone: "warn",
          text: "연장근로가 월 " + Math.round(r.monthExtLimit) + "시간(주 12시간)을 넘습니다. 초과분은 근로기준법 §53 위반 소지가 있습니다."
        });
      }
      if (!size5) {
        insights.push({ tone: "warn", text: "5인 미만 사업장은 가산 규정이 적용되지 않아 1배로 계산했습니다. 회사 규정이 더 유리하면 그쪽이 우선합니다." });
      }
      insights.push("임금채권 소멸시효는 3년입니다(근로기준법 §49). 지난 3년치 미지급분도 정산을 요구할 수 있습니다.");
      insights.push(
        "통상임금이 높아지면 가산수당도 같이 올라갑니다. 기본급 외에 매달 고정으로 나오는 수당이 통상임금에 들어가는지 급여명세서로 확인하세요."
      );

      var exRows = [
        { label: "연장 10시간", ext: 10, nightExt: 0, hol: 0, holOver: 0, nightHol: 0, nightReg: 0 },
        { label: "연장 10 + 야간 4", ext: 10, nightExt: 4, hol: 0, holOver: 0, nightHol: 0, nightReg: 0 },
        { label: "휴일 8시간", ext: 0, nightExt: 0, hol: 8, holOver: 0, nightHol: 0, nightReg: 0 },
        { label: "휴일 8 + 야간 2", ext: 0, nightExt: 0, hol: 8, holOver: 0, nightHol: 2, nightReg: 0 }
      ].map(function (c) {
        var x = D.calc(Object.assign({}, baseOther, c));
        return [c.label, won(x.baseTotal) + " + 가산 " + won(x.premium), won(x.total)];
      });

      return {
        why: why,
        whyNote: "가산은 ‘이상’이라 회사 규정·취업규칙이 더 높으면 그쪽을 적용합니다. 상시 5인 미만은 §56이 적용되지 않습니다.",
        grade: grade,
        loss: loss,
        charts: [chartStack, chartBars],
        ab: ab,
        insights: insights,
        examples: {
          caption: "근무 조합별 세전 추가 지급액 (기본 임금 + 가산)",
          head: ["근무", "구성", "합계"],
          rows: exRows,
          note: "야간은 22시~06시, 휴일 초과는 8시간을 넘긴 시간부터 2배입니다."
        }
      };
    }
  };

  /* ========== 4) 퇴직금·퇴직소득세 ========== */
  TOOLS["severance"] = {
    run: function () {
      var D = root.DotoriSeverance;
      if (!D) return null;
      var mode = seg("sev-mode") || "dates";
      var startNode = el("sev-start");
      var endNode = el("sev-end");
      if (mode === "dates") {
        if (!startNode || !endNode || !startNode.value || !endNode.value) return null;
        var s = D.parseDate(startNode.value);
        var e = D.parseDate(endNode.value);
        if (!s || !e) return null;
        if (e.stamp < s.stamp) return null; /* 날짜 역전은 페이지가 경고로 안내 */
      }
      var base = num("sev-base");
      if (base === null || base <= 0) return null;
      var allow = num("sev-allow");
      var bonus = num("sev-bonus");
      var nontax = num("sev-nontax");
      var avgDays = num("sev-avg-days");
      var leaveDays = num("sev-leave-days");
      var irpTerm = seg("sev-irp") || "under10";
      var includeNonTax = checked("sev-include-nontax");
      var includeLeaveInAvg = checked("sev-leave-in-avg");

      var r = D.compute({
        mode: mode,
        startDate: startNode ? startNode.value : "",
        endDate: endNode ? endNode.value : "",
        years: num("sev-years") || 0,
        months: num("sev-months") || 0,
        baseMan: base,
        allowMan: allow || 0,
        bonusMan: bonus || 0,
        nonTaxWon: nontax || 0,
        includeNonTax: includeNonTax,
        avgDays: avgDays || 91,
        leaveDays: leaveDays || 0,
        includeLeaveInAvg: includeLeaveInAvg,
        irpTerm: irpTerm
      });

      LAST.severance = { baseMan: base, pay: r.pay, net: r.net };

      var why = [
        {
          label: "3개월 임금총액",
          expr:
            "월 임금총액 " + won(r.monthlyWage) + " × 3개월" +
            ((r.leaveInAvg || 0) > 0 ? " + 연차수당 3/12 " + won(r.leaveInAvg) : ""),
          value: won(r.threeMonthWage + (r.leaveInAvg || 0))
        },
        {
          label: "1일 평균임금",
          expr: "3개월 임금총액 " + won(r.threeMonthWage + (r.leaveInAvg || 0)) + " ÷ " + r.avgDays + "일",
          value: won(r.dailyAvg)
        },
        {
          label: "퇴직금",
          expr: "1일 평균임금 " + won(r.dailyAvg) + " × 30일 × " + r.serviceDays + "일 ÷ 365",
          value: won(r.pay)
        },
        { label: "근속연수공제", expr: "근속 " + r.tax.years + "년 기준", value: "−" + won(r.tax.serviceDeduction) },
        { label: "환산급여", expr: "(퇴직금 − 근속연수공제) × 12 ÷ " + r.tax.years, value: won(r.tax.converted) },
        { label: "환산급여공제", expr: "환산급여 구간별 공제", value: "−" + won(r.tax.convertedDeduction) },
        { label: "퇴직소득세", expr: "환산 과세표준에 기본세율 적용 후 근속연수로 환산", value: won(r.tax.incomeTax) },
        { label: "지방소득세", expr: "퇴직소득세 × 10%", value: won(r.tax.localTax) }
      ];

      var grade = !r.eligible
        ? { grade: "대상 아님", tone: "warn", label: "계속근로 1년 미만", note: "퇴직금은 365일 이상 근로해야 발생합니다(근로자퇴직급여보장법 §8)." }
        : {
            grade: pct1(r.tax.effectiveRate * 100) + "%",
            tone: "info",
            label: "퇴직소득 실효세율",
            note: "근속 " + r.serviceLabel + " · 세법상 " + r.tax.years + "년 환산"
          };

      var loss = "";
      if (r.eligible && r.irp && r.irp.saving > 0) {
        loss = "일시금으로 받으면 세금 " + won(r.tax.total) + "이 부과됩니다. IRP 연금으로 받으면 <b>" + won(r.irp.saving) + "</b> 적습니다.";
      }

      var chartStack = {
        type: "stack",
        caption: "퇴직금 구성",
        note: r.eligible
          ? ((r.leaveAllowance || 0) > 0
              ? "세전 합계(퇴직금 " + won(r.pay) + " + 미사용 연차수당 " + won(r.leaveAllowance) + ")에서 세금을 뺀 실수령 구조입니다."
              : "퇴직금 " + won(r.pay) + "에서 세금을 뺀 실수령 구조입니다.")
          : "1년 미만이라 퇴직금은 발생하지 않습니다. 세금은 1년 가정 예시입니다.",
        segments: [
          { label: "실수령", value: Math.max(0, r.net), tone: "blue", text: won(r.net) },
          { label: "퇴직소득세", value: r.tax.incomeTax, tone: "amber", text: won(r.tax.incomeTax) },
          { label: "지방소득세", value: r.tax.localTax, tone: "red", text: won(r.tax.localTax) }
        ]
      };

      var yearsList = [1, 3, 5, 7, 10, 15, 20];
      var cmp = D.compareByYears(
        { baseMan: base, allowMan: allow || 0, bonusMan: bonus || 0, nonTaxWon: nontax || 0, includeNonTax: includeNonTax, avgDays: avgDays || 91 },
        yearsList
      );
      var points = cmp.map(function (x) { return { y: x.rate * 100 }; });
      var markerIdx = 0;
      var best = Infinity;
      yearsList.forEach(function (y, i) {
        var d = Math.abs(y - (r.serviceMonths / 12));
        if (d < best) { best = d; markerIdx = i; }
      });
      var chartLine = {
        type: "line",
        caption: "근속연수별 퇴직소득 실효세율",
        note: "같은 월급 기준입니다. 근속이 길수록 근속연수공제가 커져 실효세율이 낮아집니다.",
        series: [{ name: "실효세율", points: points, tone: "blue" }],
        marker: { index: markerIdx },
        xTicks: yearsList.map(function (y, i) { return { index: i, label: y + "년" }; }),
        yFormat: function (v) { return pct1(v) + "%"; }
      };

      var irpSel = r.irp;
      var ab = {
        caption: "일시금과 IRP 연금 수령 비교",
        heads: ["A · 일시금", irpTerm === "over10" ? "B · 연금 11년차 이후" : "B · 연금 10년 이내"],
        rows: [
          { label: "퇴직소득세", a: won(r.tax.incomeTax), b: won(irpSel.incomeTax) },
          { label: "지방소득세", a: won(r.tax.localTax), b: won(irpSel.localTax) },
          { label: "세금 합계", a: won(r.tax.total), b: won(irpSel.total), diff: "−" + won(Math.max(0, r.tax.total - irpSel.total)) },
          { label: "실수령액 (퇴직금만)", a: won(Math.max(0, r.pay - r.tax.total)), b: won(irpSel.net) }
        ],
        note: "위 실수령액은 퇴직금만 기준이라 미사용 연차수당이 제외되어 있어, 연차수당을 포함한 맨 위 실수령액과 다릅니다. 감면은 IRP·연금저축에서 연금수령한도 안에서 연금으로 받을 때만 적용됩니다. 중도 인출하면 퇴직소득세가 그대로 부과됩니다."
      };

      var insights = [];
      if (!r.eligible) {
        insights.push({
          tone: "warn",
          text: "계속근로일수가 " + r.serviceDays + "일로 1년(365일) 미만이라 퇴직금이 발생하지 않습니다. 미사용 연차수당은 별도로 정산받아야 합니다."
        });
      } else {
        insights.push(
          (r.leaveAllowance || 0) > 0
            ? "세전 합계(퇴직금 <b>" + won(r.pay) + "</b> + 미사용 연차수당 <b>" + won(r.leaveAllowance) + "</b>)에서 세금 " + won(r.tax.total) + "을 빼면 실수령 <b>" + won(r.net) + "</b>입니다."
            : "퇴직금 <b>" + won(r.pay) + "</b>에서 세금 " + won(r.tax.total) + "을 빼면 실수령 <b>" + won(r.net) + "</b>입니다."
        );
      }
      insights.push(
        "IRP로 옮겨 연금으로 받으면 퇴직소득세가 " + (irpTerm === "over10" ? "40%" : "30%") + " 감면되어 세금이 <b>" + won(irpSel.saving) + "</b> 줄어듭니다."
      );
      if ((r.leaveAllowance || 0) > 0) {
        insights.push(
          "미사용 연차 " + r.leaveDays + "일 수당 " + won(r.leaveAllowance) + "은 근로소득으로 과세되어 위 퇴직소득세에 포함되지 않습니다."
        );
      }
      insights.push("퇴직금은 퇴직일부터 14일 이내에 지급해야 합니다(근로자퇴직급여보장법 §9).");

      var exRows = [3, 5, 10].map(function (y) {
        var x = D.compute({
          mode: "period", years: y, months: 0,
          baseMan: base, allowMan: allow || 0, bonusMan: bonus || 0,
          nonTaxWon: nontax || 0, includeNonTax: includeNonTax,
          leaveDays: 0, avgDays: avgDays || 91, irpTerm: "under10"
        });
        return [y + "년", won(x.pay), won(x.tax.total), won(Math.max(0, x.pay - x.tax.total))];
      });

      return {
        why: why,
        whyNote: "2023년 1월 1일 이후 퇴직자부터 상향된 근속연수공제를 적용합니다. 퇴직금에 포함된 연차수당은 근로소득으로 따로 과세됩니다.",
        grade: grade,
        loss: loss,
        charts: [chartStack, chartLine],
        ab: ab,
        insights: insights,
        examples: {
          caption: "근속연수별 퇴직금과 세금 (같은 월급 조건)",
          head: ["근속", "퇴직금", "퇴직소득세", "실수령"],
          rows: exRows,
          note: "미사용 연차수당은 제외한 값입니다."
        }
      };
    }
  };

  /* ========== 5) 실업급여 ========== */
  TOOLS["unemployment"] = {
    run: function () {
      var D = root.DotoriUnemployment;
      if (!D) return null;
      var monthly = num("un-monthly-pay");
      if (monthly === null || monthly <= 0) return null;
      var hoursNode = el("un-hours");
      var insNode = el("un-insured");
      var daysNode = el("un-days3m");
      var r = D.compute({
        hours: hoursNode ? Number(hoursNode.value) : 8,
        ageGroup: seg("un-age") || "under50",
        insured: insNode ? insNode.value : "1to3",
        monthlyMan: monthly,
        days3m: daysNode ? Number(daysNode.value) : 91
      });

      LAST.unemployment = { monthlyMan: monthly };

      var appliedLabel = { cap: "상한액 적용", floor: "하한액 적용", normal: "평균임금 60% 적용" }[r.applied] || "";

      var why = [
        { label: "3개월 임금총액", expr: "월 평균임금 " + won(r.monthlyMan * 10000) + " × 3개월", value: won(r.threeMonthWon) },
        { label: "1일 평균임금", expr: won(r.threeMonthWon) + " ÷ " + r.days3m + "일", value: won(r.dailyAvg) },
        { label: "평균임금의 60%", expr: won(r.dailyAvg) + " × 60%", value: won(r.candidate) },
        {
          label: "상·하한 적용",
          expr: "하한 " + won(r.floor) + " · 상한 " + won(r.cap),
          value: appliedLabel + " " + won(r.daily)
        },
        { label: "소정급여일수", expr: r.ageLabel + " · " + r.insuredLabel, value: r.benefitDays + "일" },
        { label: "총 예상 수령액", expr: won(r.daily) + " × " + r.benefitDays + "일", value: won(r.total) }
      ];

      var grade = {
        grade: appliedLabel.replace(" 적용", ""),
        tone: r.applied === "normal" ? "info" : "warn",
        label: "1일 " + won(r.daily),
        note: "하한 " + won(r.floor) + " · 상한 " + won(r.cap) + " (8시간 기준)"
      };

      var loss = "";
      if (r.ageGroup === "under50") {
        var over = D.compute({
          hours: r.hours, ageGroup: "over50", insured: r.insured,
          monthlyMan: monthly, days3m: r.days3m
        });
        var diff = over.total - r.total;
        if (diff > 0) {
          loss = "만 50세 이상이면 소정급여일수가 " + (over.benefitDays - r.benefitDays) + "일 길어 총 <b>" + won(diff) + "</b> 차이가 납니다.";
        }
      }

      var wageList = [216, 250, 300, 350, 400, 500];
      var chartBars = {
        type: "bars",
        caption: "월급별 1일 구직급여 (8시간 기준)",
        note: "2026년 하한 66,048원 · 상한 68,100원. 월급이 216만원 아래면 하한, 약 340만원 위면 상한이 적용됩니다.",
        rows: wageList.map(function (w) {
          var x = D.compute({ hours: 8, ageGroup: "under50", insured: "1to3", monthlyMan: w, days3m: 91 });
          return {
            label: comma(w) + "만",
            value: x.daily,
            text: won(x.daily),
            tone: x.applied === "cap" ? "amber" : x.applied === "floor" ? "sky" : "blue"
          };
        })
      };

      var months = Math.ceil(r.benefitDays / 30);
      var cum = 0;
      var left = r.benefitDays;
      var cumPoints = [{ y: 0 }];
      var cumTicks = [{ index: 0, label: "시작" }];
      for (var m = 0; m < months; m += 1) {
        var d = Math.min(30, left);
        cum += d * r.daily;
        cumPoints.push({ y: cum });
        cumTicks.push({ index: m + 1, label: (m + 1) * 30 + "일" });
        left -= d;
      }
      if (!left) {
        /* 마지막 달이 30일을 못 채우면 마지막 눈금을 실제 일수로 고친다 */
        cumTicks[cumTicks.length - 1].label = r.benefitDays + "일";
      }
      var chartLine = {
        type: "line",
        caption: "누적 수령액 타임라인",
        note: "소정급여일수 " + r.benefitDays + "일을 30일 단위로 나눈 누적 금액입니다. 실제 지급은 실업인정일 단위로 이뤄집니다.",
        series: [{ name: "누적 수령액", points: cumPoints, tone: "blue" }],
        xTicks: cumTicks.length > 10 ? cumTicks.filter(function (t, i) { return i % 2 === 0 || i === cumTicks.length - 1; }) : cumTicks,
        yFormat: function (v) { return V.wonShort(v); }
      };

      var over50 = D.compute({ hours: r.hours, ageGroup: "over50", insured: r.insured, monthlyMan: monthly, days3m: r.days3m });
      var under50 = D.compute({ hours: r.hours, ageGroup: "under50", insured: r.insured, monthlyMan: monthly, days3m: r.days3m });
      var ab = {
        caption: "만 50세 전후 비교 (같은 월급·가입기간)",
        heads: ["A · 50세 미만", "B · 50세 이상"],
        rows: [
          { label: "소정급여일수", a: under50.benefitDays + "일", b: over50.benefitDays + "일" },
          { label: "총 수령액", a: won(under50.total), b: won(over50.total), diff: "+" + won(over50.total - under50.total) }
        ],
        note: "50세 이상 또는 장애인은 가입기간 구간마다 소정급여일수가 30일 깁니다(고용보험법 별표 1)."
      };

      var insights = [];
      insights.push(
        "1일 <b>" + won(r.daily) + "</b> × " + r.benefitDays + "일 = 총 <b>" + won(r.total) + "</b>입니다."
      );
      if (r.applied === "floor") {
        insights.push("평균임금의 60%(" + won(r.candidate) + ")가 하한액보다 낮아 하한액을 적용했습니다. 월급이 낮아도 받는 금액은 크게 줄지 않습니다.");
      }
      if (r.applied === "cap") {
        insights.push("평균임금의 60%(" + won(r.candidate) + ")가 상한을 넘어 68,100원까지만 지급됩니다.");
      }
      if (r.insured === "lt1") {
        insights.push({
          tone: "warn",
          text: "수급 자격에는 피보험단위기간 180일 이상이 필요합니다. 1년 미만이라도 주 5일 근무 기준 약 8개월을 채워야 합니다."
        });
      }
      insights.push("수급 중 잔여일수의 1/2 이상을 남기고 재취업해 12개월 이상 근무하면 조기재취업수당(잔여 급여의 50%)을 받을 수 있습니다.");

      var exRows = [216, 300, 400].map(function (w) {
        var x = D.compute({ hours: 8, ageGroup: "under50", insured: "1to3", monthlyMan: w, days3m: 91 });
        return [comma(w) + "만원", won(x.dailyAvg), won(x.daily), x.benefitDays + "일", won(x.total)];
      });

      return {
        why: why,
        whyNote: "2026년 9월 발표된 ‘주 6일 지급·상한 연동’ 개편안은 법률·시행령 개정 전이라 2026년 12월 현행 기준(주 7일 산정)으로 계산합니다.",
        grade: grade,
        loss: loss,
        charts: [chartBars, chartLine],
        ab: ab,
        insights: insights,
        examples: {
          caption: "월급별 1일 구직급여와 총액 (50세 미만 · 가입 1~3년)",
          head: ["월급", "1일 평균임금", "1일 구직급여", "소정급여일수", "총 수령액"],
          rows: exRows,
          note: "3개월 91일 가정, 하루 8시간 기준입니다."
        }
      };
    }
  };

  /* ========== 6) 연차·미사용 연차수당 ========== */
  TOOLS["annual-leave"] = {
    run: function () {
      var D = root.DotoriAnnualLeave;
      if (!D) return null;
      var hireNode = el("al-hire");
      var baseNode = el("al-base");
      if (!hireNode || !hireNode.value) return null;
      var baseText = (baseNode && baseNode.value) || D.toISO(new Date());
      var ent = D.entitlement(hireNode.value, baseText);
      if (!ent || !ent.ok) return null;
      var wage = num("al-wage");
      if (wage === null || wage <= 0) return null;
      var hoursNode = el("al-hours");
      var hours = hoursNode ? Number(hoursNode.value) : 209;
      var used = num("al-used");
      if (used === null || used < 0) used = 0;
      var remain = Math.max(0, ent.days - used);
      var pay = D.leavePay(wage, hours, remain);
      var baseDate = D.parseISO(baseText);

      LAST.annual = { wageMan: wage / 10000, days: ent.days, remain: remain };

      var why = [
        {
          label: "근속기간",
          expr: hireNode.value + " ~ " + baseText,
          value: ent.tenureText
        },
        {
          label: "이번 연차 연도 발생 일수",
          expr: ent.underOneYear
            ? "1개월 개근마다 1일(최대 11일) · " + ent.tenure.months + "개월"
            : "1년 이상 15일 + 2년마다 1일 가산(최대 25일)",
          value: ent.days + "일"
        },
        {
          label: "남은 연차",
          expr: "발생 " + ent.days + "일 − 사용 " + used + "일",
          value: remain + "일"
        },
        {
          label: "1일 통상임금",
          expr: "월 통상임금 " + won(wage) + " ÷ " + pay.hours + "시간 × 8시간",
          value: won(Math.round(pay.daily))
        },
        {
          label: "미사용 연차수당",
          expr: "1일 통상임금 " + won(Math.round(pay.daily)) + " × " + remain + "일",
          value: won(pay.total)
        }
      ];

      var grade = {
        grade: remain + "일",
        tone: remain > 0 ? "info" : "ok",
        label: remain > 0 ? "남은 연차" : "모두 사용",
        note: "발생 " + ent.days + "일 · 사용 " + used + "일 · " + (ent.rule || "")
      };

      var loss = "";
      if (remain > 0) {
        loss = "남은 " + remain + "일을 쓰지 않으면 세전 <b>" + won(pay.total) + "</b>이 연차수당으로 정산됩니다.";
      }

      var chartDonut = {
        type: "donut",
        caption: "연차 사용률",
        value: Math.min(used, ent.days),
        max: ent.days || 1,
        center: ent.days > 0 ? Math.round((Math.min(used, ent.days) / ent.days) * 100) + "%" : "—",
        sub: remain + "일 남음",
        tone: remain > 0 ? "blue" : "mint"
      };

      var yearsList = [1, 3, 5, 10, 15, 20, 21];
      var chartBars = {
        type: "bars",
        caption: "근속연수별 연차 일수",
        note: "1년 미만은 최대 11일, 1년 이상 15일에서 2년마다 1일씩 늘어 25일에서 멈춥니다.",
        rows: yearsList.map(function (y) {
          return {
            label: y + "년",
            value: D.daysForYears(y),
            text: D.daysForYears(y) + "일",
            tone: Math.abs(y - Math.floor(ent.tenure.years)) < 0.6 ? "blue" : "pale"
          };
        })
      };

      var pay5 = D.leavePay(wage, hours, Math.max(0, ent.days - 5)).total;
      var pay10 = D.leavePay(wage, hours, Math.max(0, ent.days - 10)).total;
      var ab = {
        caption: "연차 5일 사용과 10일 사용",
        heads: ["A · 5일 사용", "B · 10일 사용"],
        rows: [
          { label: "남은 연차", a: Math.max(0, ent.days - 5) + "일", b: Math.max(0, ent.days - 10) + "일" },
          { label: "미사용 연차수당", a: won(pay5), b: won(pay10), diff: "−" + won(Math.max(0, pay5 - pay10)) }
        ],
        note: "연차를 쓰면 그만큼 수당은 줄지만, 하루를 쉬는 값이 1일 통상임금 " + won(Math.round(pay.daily)) + "입니다."
      };

      var insights = [];
      insights.push(
        "근속 " + ent.tenureText + " → 이번 연차 연도 <b>" + ent.days + "일</b> 발생, " + used + "일 사용으로 <b>" + remain + "일</b> 남았습니다."
      );
      if (remain > 0) {
        insights.push("남은 연차수당은 세전 <b>" + won(pay.total) + "</b>입니다(1일 " + won(Math.round(pay.daily)) + ").");
      }
      if (ent.expiry) {
        insights.push("사용기한은 " + D.toISO(ent.expiry) + "입니다. 지나면 수당 청구권으로 바뀌고 소멸시효는 3년입니다.");
      }
      if (pay.belowMinWage) {
        insights.push({ tone: "warn", text: "월 통상임금을 월 소정근로시간으로 나눈 시급이 2026년 최저임금 10,320원보다 낮습니다. 통상임금 범위를 확인하세요." });
      }
      if (ent.nextIncrease) {
        insights.push("근속 " + ent.nextIncrease.years + "년이 되면 연차가 " + ent.nextIncrease.days + "일로 늘어납니다(" + D.toISO(ent.nextIncrease.date) + ").");
      }

      var exRows = [250, 300, 400].map(function (w) {
        var p = D.leavePay(w * 10000, hours, 1);
        return [
          comma(w) + "만원",
          won(Math.round(p.daily)),
          won(Math.round(p.daily * 5)),
          won(Math.round(p.daily * 10))
        ];
      });

      return {
        why: why,
        whyNote: "1일 통상임금은 고용노동부 상담 기준(월 통상임금 ÷ 월 소정근로시간 × 8)입니다. 회계연도 기준으로 운영하는 회사는 첫해가 비례 계산될 수 있습니다.",
        grade: grade,
        loss: loss,
        charts: [chartDonut, chartBars],
        ab: ab,
        insights: insights,
        examples: {
          caption: "월 통상임금별 미사용 연차수당 (주 40시간 · 209시간 기준)",
          head: ["월 통상임금", "1일 통상임금", "5일 남음", "10일 남음"],
          rows: exRows,
          note: "세전 금액입니다. 실제 지급액은 소득세·4대보험료 공제 후 금액입니다."
        }
      };
    }
  };

  /* ================================================================
     배치 3 — 주거·웨딩 8종 (build.py 기반 도구)
     housing · loan · lease-check · pyeong · cheongyak ·
     prepayment-fee · broker-fee · move-in
     (sdm-check 는 독립 앱이라 이 파일을 쓰지 않는다)
     ================================================================ */

  var DAY3 = 86400000;

  function isoAddDays(iso, days) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return "";
    var t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + days * DAY3;
    var d = new Date(t);
    var mm = String(d.getUTCMonth() + 1);
    var dd = String(d.getUTCDate());
    return d.getUTCFullYear() + "-" + (mm.length < 2 ? "0" + mm : mm) + "-" + (dd.length < 2 ? "0" + dd : dd);
  }

  function isoAddMonths(iso, months) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return "";
    var y = Number(m[1]);
    var mo = Number(m[2]) - 1 + months;
    var d = Number(m[3]);
    var target = new Date(Date.UTC(y, mo, 1));
    var last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d, last)));
    var mm = String(target.getUTCMonth() + 1);
    var dd = String(target.getUTCDate());
    return target.getUTCFullYear() + "-" + (mm.length < 2 ? "0" + mm : mm) + "-" + (dd.length < 2 ? "0" + dd : dd);
  }

  function isoAddYears(iso, years) {
    return isoAddMonths(iso, years * 12);
  }

  function isoToday3() {
    var d = new Date();
    var mm = String(d.getMonth() + 1);
    var dd = String(d.getDate());
    return d.getFullYear() + "-" + (mm.length < 2 ? "0" + mm : mm) + "-" + (dd.length < 2 ? "0" + dd : dd);
  }

  function pctOf(x, digits) {
    var d = typeof digits === "number" ? digits : 1;
    if (!isFinite(x)) return "—";
    return (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace(/\.0+$/, "") + "%";
  }

  function manLabel3(man) {
    var v = Math.round(Number(man) || 0);
    var eok = Math.floor(v / 10000);
    var rest = v - eok * 10000;
    var out = "";
    if (eok > 0) out += comma(eok) + "억 ";
    if (rest > 0 || eok === 0) out += comma(rest) + "만";
    return out.trim() + "원";
  }

  /* ========== 1) 전세 vs 월세 손익분기 ========== */
  TOOLS["housing"] = {
    run: function () {
      var D = root.DotoriHousing;
      if (!D) return null;
      var jDep = num("housing-jdeposit");
      var wDep = num("housing-wdeposit");
      var wRent = num("housing-wrent");
      if (!(jDep > 0)) return null;
      if (!(wDep > 0) && !(wRent > 0)) return null;

      var bandNode = el("housing-band");
      var base = {
        loanRatePercent: pick("housing-loan-rate", 4),
        returnPercent: pick("housing-return", 3.5),
        wolseDepositMan: wDep || 0,
        wolseLoanMan: num("housing-wloan") || 0,
        wolseMan: wRent || 0,
        maintDiffMan: num("housing-maint") || 0,
        salaryBand: bandNode ? bandNode.value : "none"
      };
      var jLoan = num("housing-jloan") || 0;
      var jLoanIn = Math.min(jLoan, jDep || jLoan);

      function at(loanMan) {
        var o = {};
        for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) o[k] = base[k];
        o.jeonseDepositMan = jDep || 0;
        o.jeonseLoanMan = loanMan;
        return D.compute(o);
      }

      var r = at(jLoanIn);
      if (!r) return null;
      LAST.housing = { depositMan: jDep || 0, rentMan: wRent || 0, loanMan: jLoanIn };

      var sideCost = r.wolseCost - r.wolseMan * 10000 + r.creditMonthly; /* 임대료·공제를 뺀 고정 부분 */
      var capMonth = D.CONST.RENT_CREDIT_CAP_YEAR / 12;
      var slope = r.creditRate * (1 + D.CONST.LOCAL_TAX_RATE);

      function wolseCostAt(rentWon) {
        var credit = Math.min(rentWon, capMonth) * slope;
        return sideCost + rentWon - credit;
      }

      /* 월세 축(만원)별 2년 누적 차이 — 전세가 비싸면 +, 월세가 비싸면 − */
      var rents = [40, 60, 80, 100, 120];
      var points = rents.map(function (man) {
        return { y: Math.round((r.jeonseCost - wolseCostAt(man * 10000)) * r.months) };
      });
      var beMan = r.breakEvenWolse / 10000;
      var markIdx = 0;
      var bestGap = Infinity;
      rents.forEach(function (man, i) {
        var gap = Math.abs(man - beMan);
        if (gap < bestGap) {
          bestGap = gap;
          markIdx = i;
        }
      });
      if (beMan < rents[0] || beMan > rents[rents.length - 1]) markIdx = -1;

      /* 5년 누적 */
      var jeonse5 = r.jeonseCost * 60;
      var wolse5 = r.wolseCost * 60;

      /* 등급 — 어느 쪽이 유리한지 + 차이 */
      var grade = {
        grade: r.winner === "wolse" ? "월세" : r.winner === "jeonse" ? "전세" : "동일",
        tone: r.winner === "same" ? "info" : "ok",
        label:
          r.winner === "same"
            ? "두 조건의 월 주거비가 같습니다"
            : "월 주거비가 " + won(r.gap) + " 낮습니다",
        note: "손익분기 월세 " + won(r.breakEvenWolse) + (r.breakEvenRate === null ? "" : " · 전환율 " + pctOf(r.breakEvenRate, 2))
      };

      var insights = [];
      if (r.winner === "wolse") {
        insights.push(
          "지금 월세 <b>" + won(r.wolseMan * 10000) + "</b>은 손익분기 " + won(r.breakEvenWolse) +
          "보다 " + won(Math.max(0, r.breakEvenWolse - r.wolseMan * 10000)) + " 낮습니다. 월세가 그 금액을 넘으면 전세 쪽 주거비가 낮아집니다."
        );
      } else if (r.winner === "jeonse") {
        insights.push(
          "지금 월세 <b>" + won(r.wolseMan * 10000) + "</b>은 손익분기 " + won(r.breakEvenWolse) +
          "보다 " + won(Math.max(0, r.wolseMan * 10000 - r.breakEvenWolse)) + " 높습니다. 월세가 그 아래로 내려오면 월세 쪽이 낮아집니다."
        );
      } else {
        insights.push("지금 조건은 전세와 월세의 월 주거비가 같습니다. 보증금 반환 위험·이사비 같은 정성 요소로 판단할 구간입니다.");
      }
      var ltvNow = (jDep || 0) > 0 ? Math.round((jLoanIn / jDep) * 100) : 0;
      insights.push(
        "전세대출을 보증금의 " + ltvNow + "%(" + manLabel3(jLoanIn) + ") 쓰는 조건입니다. 대출 비중을 40%로 낮추면 전세 월 주거비가 " +
        won(Math.max(0, r.jeonseCost - at(Math.round((jDep || 0) * 0.4)).jeonseCost)) + " 줄어듭니다."
      );
      if (r.creditRate > 0 && r.creditCapped) {
        insights.push({ tone: "warn", text: "월세 세액공제는 연 1,000만원까지만 반영되어, 월세 " + won(r.wolseMan * 10000) + " 중 초과분은 공제 없이 계산했습니다." });
      }
      if (r.creditRate === 0) {
        insights.push({ tone: "warn", text: "총급여 8,000만원 초과로 월세 세액공제를 넣지 않았습니다. 실제 차이는 공제액만큼 더 벌어집니다." });
      }

      var b40 = at(Math.round((jDep || 0) * 0.4));
      var abRows = [
        { label: "전세 월 주거비", a: won(r.jeonseCost), b: won(b40.jeonseCost), diff: (b40.jeonseCost - r.jeonseCost === 0 ? "—" : (b40.jeonseCost < r.jeonseCost ? "−" : "+") + won(Math.abs(b40.jeonseCost - r.jeonseCost))) },
        { label: "2년 총액 차이", a: won(r.total24), b: won(b40.total24), diff: (b40.total24 < r.total24 ? "−" : "+") + won(Math.abs(b40.total24 - r.total24)) },
        { label: "5년 누적 차이", a: won(r.gap * 60), b: won(b40.gap * 60), diff: (b40.gap < r.gap ? "−" : "+") + won(Math.abs(b40.gap - r.gap) * 60) },
        { label: "손익분기 월세", a: won(r.breakEvenWolse), b: won(b40.breakEvenWolse), diff: (b40.breakEvenWolse < r.breakEvenWolse ? "−" : "+") + won(Math.abs(b40.breakEvenWolse - r.breakEvenWolse)) }
      ];

      var exCases = [
        { j: 20000, w: 50 },
        { j: 30000, w: 70 },
        { j: 30000, w: 90 },
        { j: 40000, w: 100 }
      ];
      var ltvRatio = (jDep || 0) > 0 ? jLoanIn / jDep : 0;
      var exRows = exCases.map(function (c) {
        var o = {};
        for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) o[k] = base[k];
        o.jeonseDepositMan = c.j;
        o.jeonseLoanMan = Math.round(c.j * ltvRatio);
        o.wolseMan = c.w;
        var x = D.compute(o);
        return [
          "전세 " + manLabel3(c.j) + " vs 월세 " + c.w + "만",
          won(x.jeonseCost),
          won(x.wolseCost),
          won(x.total24),
          won(x.breakEvenWolse)
        ];
      });

      return {
        why: [
          { label: "전세 월 주거비", expr: "대출이자 " + won(r.jeonseInterest) + " + 자기자본 기회비용 " + won(r.jeonseOpp), value: won(r.jeonseCost) },
          {
            label: "월세 월 주거비",
            expr: "대출이자 " + won(r.wolseInterest) + " + 기회비용 " + won(r.wolseOpp) + " + 월세 " + won(r.wolseMan * 10000) +
              " + 관리비 차이 " + won(r.maintDiffMan * 10000) + " − 세액공제 " + won(r.creditMonthly),
            value: won(r.wolseCost)
          },
          { label: "월 차이 · 2년", expr: "전세 − 월세 = " + won(r.jeonseCost - r.wolseCost), value: won(r.gap) + " · 2년 " + won(r.total24) },
          { label: "5년 누적", expr: "월 차이 × 60개월", value: won(r.gap * 60) },
          { label: "손익분기 월세", expr: "월세 비용 = 전세 비용이 되는 임대료(세액공제 " + pctOf(r.creditRate * 100, 0) + " 반영)", value: won(r.breakEvenWolse) }
        ],
        whyNote:
          "대출 금리 " + r.loanRatePercent + "%, 기회비용 수익률 " + r.returnPercent + "%로 계산했습니다. 보증금 반환 위험·보증료·이사비는 넣지 않았습니다.",
        grade: grade,
        /* 2년 누적은 헤드라인과 같은 total24(월 주거비 차이×24)를 쓴다.
           (월세−손익분기)×24 로 구하면 세액공제만큼 실제 차이보다 커진다 */
        loss:
          r.winner === "jeonse" && wRent > 0
            ? "월세가 손익분기보다 " + won(wRent * 10000 - r.breakEvenWolse) + " 높아 2년 누적 " + won(r.total24) + " 차이입니다."
            : "",
        charts: [
          {
            type: "bars",
            caption: "전세·월세 월 주거비 구성",
            note: "세액공제는 월세 쪽에서 빼는 금액이라 ‘−’가 아니라 월 주거비에 반영된 상태로 비교합니다.",
            rows: [
              { label: "전세 대출이자", value: r.jeonseInterest, tone: "blue" },
              { label: "전세 기회비용", value: r.jeonseOpp, tone: "sky" },
              { label: "월세 대출이자", value: r.wolseInterest, tone: "blue" },
              { label: "월세 기회비용", value: r.wolseOpp, tone: "sky" },
              { label: "월세 임대료", value: r.wolseMan * 10000, tone: "amber" },
              { label: "월세 세액공제", value: r.creditMonthly, tone: "mint" }
            ]
          },
          {
            type: "line",
            caption: "월세 금액별 2년 누적 차이 (전세 − 월세)",
            note: "0선 위는 월세가, 아래는 전세가 2년 누적 비용이 낮다는 뜻입니다. 점선 세로선이 손익분기 월세입니다.",
            yMin: "auto",
            series: [{ name: "2년 차이", points: points, tone: "blue" }],
            marker: markIdx >= 0 ? { index: markIdx } : null,
            xTicks: rents.map(function (man, i) {
              return { index: i, label: man + "만" };
            }),
            yFormat: function (v) {
              return V.wonShort(v);
            }
          }
        ],
        ab: {
          rowHead: "구분",
          heads: ["A · 전세대출 " + ltvNow + "%", "B · 전세대출 40%"],
          switchLabel: "전세대출 비중만 40%로 바꾼 값입니다(다른 조건 그대로).",
          rows: abRows,
          note: "2년 총액은 손익분기 계산과 같은 월 주거비 기준입니다."
        },
        insights: insights,
        examples: {
          caption: "전세 보증금·월세별 2년 누적 비용 (입력한 금리·수익률·소득구간 기준)",
          head: ["조건", "전세 월 주거비", "월세 월 주거비", "2년 총액 차이", "손익분기 월세"],
          rows: exRows,
          note: "전세대출 비중은 지금 입력한 비율(" + ltvNow + "%)을 그대로 적용했습니다."
        }
      };
    }
  };

  /* ========== 2) 대출 이자·상환방식 ========== */
  TOOLS["loan"] = {
    run: function () {
      var D = root.DotoriLoan;
      if (!D) return null;
      var principal = num("loan-principal");
      if (!(principal > 0)) return null;
      var methodNode = el("loan-method");
      var method = methodNode ? methodNode.value : "equal";
      var input = {
        principalMan: principal,
        interestRate: pick("loan-rate", 4),
        years: pick("loan-years", 30),
        graceMonths: pick("loan-grace", 0),
        growthRate: pick("loan-growth", 5) / 100,
        method: method
      };
      var r = D.compute(input);
      var list = D.compare(input);
      if (!r || !list.length) return null;
      LAST.loan = { principalMan: principal, rate: input.interestRate, years: input.years };

      var equal = list.filter(function (x) { return x.method === "equal"; })[0];
      var principalFirst = list.filter(function (x) { return x.method === "principal"; })[0];
      var gradual = list.filter(function (x) { return x.method === "gradual"; })[0];
      var bullet = list.filter(function (x) { return x.method === "bullet"; })[0];

      var grade = {
        grade: pctOf(r.interestRatio * 100, 0),
        tone: r.interestRatio >= 0.6 ? "warn" : "info",
        label: "총 납입액 중 이자 비중",
        note: r.methodLabel + " · 총 이자 " + won(r.totalInterest)
      };

      var insights = [];
      if (equal && principalFirst) {
        var diffInterest = equal.totalInterest - principalFirst.totalInterest;
        var diffFirst = principalFirst.firstPayment - equal.firstPayment;
        if (diffInterest > 0) {
          insights.push(
            "원금균등은 총이자가 <b>" + won(diffInterest) + "</b> 적고, 첫 달 납입액은 <b>" + won(Math.max(0, diffFirst)) + "</b> 더 많습니다. 초기 현금흐름이 감당되는지로 고르는 구간입니다."
          );
        }
      }
      if (gradual && equal) {
        /* 기간이 짧으면 체증식 첫 달이 원리금균등보다 높고 총이자가 적을 수도 있다 — 실제 부호대로 쓴다 */
        var gFirstDiff = gradual.firstPayment - equal.firstPayment;
        var gIntDiff = gradual.totalInterest - equal.totalInterest;
        insights.push(
          "체증식은 첫 달 " + won(gradual.firstPayment) + "로 원리금균등(" + won(equal.firstPayment) + ")보다 " +
            (gFirstDiff === 0 ? "같게 시작하고" : won(Math.abs(gFirstDiff)) + (gFirstDiff < 0 ? " 낮게 시작하고" : " 높게 시작하고")) +
            ", 총이자는 " +
            (gIntDiff === 0 ? "같습니다." : won(Math.abs(gIntDiff)) + (gIntDiff > 0 ? " 많습니다." : " 적습니다.")) +
            (gFirstDiff > 0 ? " 기간이 짧으면 초기 납입액이 원리금균등보다 높을 수 있습니다." : "")
        );
      }
      if (bullet) {
        insights.push("만기일시는 월 이자 " + won(bullet.firstPayment) + "만 내다 만기에 원금 " + won(r.principal) + "을 갚습니다. 이자 비중이 " + pctOf(bullet.interestRatio * 100, 0) + "입니다.");
      }
      if (r.graceMonths > 0) {
        insights.push({ tone: "warn", text: "거치 " + r.graceMonths + "개월 동안은 이자만 냅니다. 거치가 끝나면 월 납입액이 " + won(r.firstRepayPayment) + "로 바뀝니다." });
      }

      /* 잔액 라인 — 원리금균등 vs 원금균등 */
      var eq = D.compute(Object.assign({}, input, { method: "equal" }));
      var pr = D.compute(Object.assign({}, input, { method: "principal" }));
      var years = Math.max(1, Math.round(r.years));
      var stepY = years > 20 ? Math.ceil(years / 6) : Math.max(1, Math.ceil(years / 5));
      var idxs = [];
      for (var y = 0; y <= years; y += stepY) idxs.push(y);
      if (idxs[idxs.length - 1] !== years) idxs.push(years);
      var balEq = idxs.map(function (y) {
        var row = eq.yearly[Math.min(eq.yearly.length, Math.max(1, y)) - 1];
        return { y: y === 0 ? eq.principal : row ? row.balance : 0 };
      });
      var balPr = idxs.map(function (y) {
        var row = pr.yearly[Math.min(pr.yearly.length, Math.max(1, y)) - 1];
        return { y: y === 0 ? pr.principal : row ? row.balance : 0 };
      });

      var abYears = years >= 50 ? 40 : Math.min(50, Math.max(years + 1, Math.round(years * 4 / 3)));
      var abR = D.compute(Object.assign({}, input, { years: abYears }));
      var abTitle = el("loan-ab-title");
      if (abTitle) abTitle.textContent = "A vs B — " + years + "년 vs " + abYears + "년";

      var exRows = [
        { p: 30000, rate: 4, yrs: 30 },
        { p: 20000, rate: 3.8, yrs: 2 },
        { p: 3000, rate: 5.5, yrs: 5 }
      ].map(function (c) {
        var a = D.compute({ principalMan: c.p, interestRate: c.rate, years: c.yrs, graceMonths: 0, method: "equal" });
        var b = D.compute({ principalMan: c.p, interestRate: c.rate, years: c.yrs, graceMonths: 0, method: "principal" });
        return [
          manLabel3(c.p) + " · " + c.rate + "% · " + c.yrs + "년",
          won(a.totalInterest),
          won(b.totalInterest),
          won(a.totalInterest - b.totalInterest),
          won(b.firstPayment - a.firstPayment)
        ];
      });

      return {
        why: [
          { label: "월 이자", expr: "잔액 " + won(r.principal) + " × 연 " + r.annualRate + "% ÷ 12", value: "첫 달 " + won(r.rows.length ? r.rows[0].interest : 0) },
          { label: "월 납입액", expr: r.methodLabel + " 공식", value: r.graceMonths > 0 ? "거치 " + won(r.firstPayment) + " → 상환 " + won(r.firstRepayPayment) : won(r.firstPayment) },
          { label: "총 이자", expr: "기간 " + r.months + "개월 합계", value: won(r.totalInterest) },
          { label: "총 납입액", expr: "원금 " + won(r.principal) + " + 이자 " + won(r.totalInterest), value: won(r.totalPayment) },
          { label: "이자 비중", expr: "총 이자 ÷ 원금", value: pctOf(r.interestRatio * 100, 1) }
        ],
        whyNote: "원금에 월 이자를 붙이는 단순 상환 모델입니다. 중도상환수수료·인지세·근저당 설정비·변동금리는 넣지 않았습니다.",
        grade: grade,
        loss: "",
        charts: [
          {
            type: "bars",
            caption: "상환방식 4종 총이자 비교",
            note: "같은 원금·금리·기간에서 방식만 바꾼 값입니다.",
            rows: list.map(function (x) {
              return { label: x.label, value: x.totalInterest, tone: x.method === r.method ? "blue" : "pale" };
            })
          },
          {
            type: "line",
            caption: "연도별 남은 잔액 — 원리금균등 vs 원금균등",
            note: "원금균등은 잔액이 빠르게 줄어 이자가 적게 붙습니다.",
            series: [
              { name: "원리금균등", points: balEq, tone: "blue" },
              { name: "원금균등", points: balPr, tone: "mint", dash: true }
            ],
            xTicks: idxs.map(function (y, i) {
              return { index: i, label: y + "년" };
            }),
            yFormat: function (v) {
              return V.wonShort(v);
            }
          }
        ],
        ab: {
          rowHead: "구분",
          heads: ["A · " + years + "년", "B · " + abYears + "년"],
          switchLabel: "기간만 " + years + "년에서 " + abYears + "년으로 바꾼 값입니다(다른 조건 그대로).",
          rows: [
            { label: "첫 달 납입", a: won(r.firstPayment), b: won(abR.firstPayment), diff: won(Math.abs(abR.firstPayment - r.firstPayment)) },
            { label: "총 이자", a: won(r.totalInterest), b: won(abR.totalInterest), diff: (abR.totalInterest < r.totalInterest ? "−" : "+") + won(Math.abs(abR.totalInterest - r.totalInterest)) },
            { label: "총 납입", a: won(r.totalPayment), b: won(abR.totalPayment), diff: (abR.totalPayment < r.totalPayment ? "−" : "+") + won(Math.abs(abR.totalPayment - r.totalPayment)) }
          ],
          note: abYears > years ? "기간을 늘리면 월 부담은 줄고 총이자는 늘어납니다." : "기간을 줄이면 월 부담은 늘고 총이자는 줄어듭니다."
        },
        insights: insights,
        examples: {
          caption: "대출 조건별 총이자 — 원리금균등 vs 원금균등",
          head: ["조건", "원리금균등 총이자", "원금균등 총이자", "차이", "첫 달 차이"],
          rows: exRows,
          note: "거치기간 0개월, 같은 금리·기간으로 계산했습니다."
        }
      };
    }
  };

  /* ========== 3) 전세 계약 안전 점검 (허브) ========== */
  TOOLS["lease-check"] = {
    run: function () {
      var D = root.DotoriLease;
      if (!D) return null;
      var deposit = num("lease-deposit");
      if (!(deposit > 0)) return null;
      var pressedMode = $('[data-price-mode][aria-pressed="true"]');
      var mode = pressedMode ? pressedMode.getAttribute("data-price-mode") : "market";
      var input = {
        depositMan: deposit,
        seniorMan: num("lease-senior") || 0,
        marketMan: num("lease-market") || 0,
        officialMan: num("lease-official") || 0,
        priceMode: mode,
        region: (el("lease-region") || {}).value || "metro"
      };
      var r = D.compute(input);
      if (!r) return null;
      LAST.lease = { depositMan: deposit, marketMan: r.priceMan, seniorMan: input.seniorMan };

      var boxes = $all("[data-check]");
      var done = boxes.filter(function (b) { return b.checked; }).length;
      var total = boxes.length || 1;
      var rate = Math.round((done / total) * 100);

      var levelText = { safe: "안전", caution: "주의", danger: "위험", unknown: "확인 필요" };
      var tone = r.level === "safe" ? "ok" : r.level === "caution" ? "info" : r.level === "danger" ? "warn" : "info";
      var grade = {
        grade: levelText[r.level] || "확인 필요",
        tone: tone,
        label: "전세가율 " + pctOf(r.ratio * 100) + " · 부채비율 " + pctOf(r.debtRatio * 100),
        note: "기준: 80% 미만 안전 · 80~90% 주의 · 90% 초과 위험 / HUG 가입 " + (r.hugOk ? "가능" : "어려움")
      };

      var abSenior = D.compute(Object.assign({}, input, { seniorMan: 5000 }));
      var exRows = [
        { d: 20000, m: 28000, s: 0 },
        { d: 30000, m: 33000, s: 5000 },
        { d: 15000, m: 16000, s: 0 }
      ].map(function (c) {
        var x = D.compute({ depositMan: c.d, marketMan: c.m, officialMan: 0, priceMode: "market", seniorMan: c.s, region: input.region });
        return [
          "보증금 " + manLabel3(c.d) + " · 시세 " + manLabel3(c.m) + (c.s ? " · 선순위 " + manLabel3(c.s) : ""),
          pctOf(x.ratio * 100),
          pctOf(x.debtRatio * 100),
          levelText[x.level] || "—",
          x.hugOk ? "가능" : "어려움"
        ];
      });

      var insights = [];
      if (r.hugOk) {
        insights.push("HUG 전세보증금반환보증 가입 요건(보증금 상한·90% 한도·선순위 60%)을 넘지 않는 조건으로 보입니다. 보증한도 추정 " + manLabel3(r.hugLimitMan) + "이며, 가입 여부는 HUG 심사로 확정됩니다.");
      } else {
        insights.push({ tone: "warn", text: "HUG 보증 가입이 어려운 조건입니다. " + (r.reasons[0] || "보증금·선순위 조건을 확인하세요") });
      }
      if (r.debtRatio >= D.SAFE) {
        insights.push({ tone: "warn", text: "부채비율 " + pctOf(r.debtRatio * 100) + "로 80% 안전선을 넘었습니다. 선순위 채권 말소 조건을 특약에 넣는지 확인하세요." });
      }
      insights.push("계약 체크리스트 " + done + "/" + boxes.length + " 완료(" + rate + "%). 남은 항목은 ‘3단계 계약 체크리스트’에서 단계별로 확인할 수 있습니다.");

      return {
        why: [
          { label: "주택 가격", expr: r.officialUsed ? "공시가격 " + manLabel3(input.officialMan) + " × 140%" : "입력한 시세", value: manLabel3(r.priceMan) },
          { label: "전세가율", expr: "보증금 " + manLabel3(deposit) + " ÷ 주택가격", value: pctOf(r.ratio * 100) },
          { label: "부채비율", expr: "(보증금 " + manLabel3(deposit) + " + 선순위 " + manLabel3(input.seniorMan) + ") ÷ 주택가격", value: pctOf(r.debtRatio * 100) },
          { label: "HUG 보증한도", expr: "주택가격 × 90% − 선순위", value: manLabel3(r.hugLimitMan) },
          { label: "선순위 한도", expr: "주택가액(주택가격 × 90%) × 60%", value: manLabel3(r.seniorLimitMan) }
        ],
        whyNote: "위험도 기준은 국토교통부 안심전세앱(80/90%), HUG 가입 요건을 단순화한 추정입니다. 가입 여부는 HUG 심사로만 확정됩니다.",
        grade: grade,
        loss: "",
        charts: [
          {
            type: "donut",
            caption: "전세가율",
            value: Math.min(1, r.ratio),
            max: 1,
            center: pctOf(r.ratio * 100),
            sub: "80% 미만 안전",
            tone: r.level === "danger" ? "red" : r.level === "caution" ? "amber" : "mint",
            note: "전세가율과 부채비율 중 더 위험한 쪽을 등급으로 씁니다."
          },
          {
            type: "bars",
            caption: "위험 지표별 비율",
            max: 1.1,
            rows: [
              { label: "전세가율", value: r.ratio, text: pctOf(r.ratio * 100), tone: "blue" },
              { label: "부채비율", value: r.debtRatio, text: pctOf(r.debtRatio * 100), tone: "amber" },
              { label: "선순위 비율", value: r.seniorRatio, text: pctOf(r.seniorRatio * 100), tone: "pale" },
              { label: "체크 진행률", value: rate / 100, text: rate + "%", tone: "mint" }
            ],
            note: "전세가율·부채비율은 80%와 90%가 기준선입니다."
          }
        ],
        ab: {
          rowHead: "구분",
          heads: ["A · 선순위 " + manLabel3(input.seniorMan), "B · 선순위 5,000만원"],
          switchLabel: "선순위 채권만 5,000만원으로 바꾼 값입니다.",
          rows: [
            { label: "전세가율", a: pctOf(r.ratio * 100), b: pctOf(abSenior.ratio * 100), diff: "동일" },
            { label: "부채비율", a: pctOf(r.debtRatio * 100), b: pctOf(abSenior.debtRatio * 100), diff: pctOf((abSenior.debtRatio - r.debtRatio) * 100) },
            { label: "위험도", a: levelText[r.level], b: levelText[abSenior.level], diff: "—" },
            { label: "HUG 가입", a: r.hugOk ? "가능" : "어려움", b: abSenior.hugOk ? "가능" : "어려움", diff: "—" }
          ],
          note: "선순위가 늘면 같은 보증금이라도 부채비율과 보증한도가 달라집니다."
        },
        insights: insights,
        examples: {
          caption: "보증금·시세별 전세가율과 HUG 가입 가능성",
          head: ["조건", "전세가율", "부채비율", "위험도", "HUG"],
          rows: exRows,
          note: "지역 설정(" + (input.region === "metro" ? "수도권 7억" : "그 외 5억") + ")과 같은 기준으로 계산했습니다."
        }
      };
    }
  };

  /* ========== 4) 평수·㎡ 변환 ========== */
  TOOLS["pyeong"] = {
    run: function () {
      var P = root.DotoriPyeong;
      if (!P) return null;
      var sqm = P.num(el("py-sqm") ? el("py-sqm").value : "", 0);
      var py = P.num(el("py-pyeong") ? el("py-pyeong").value : "", 0);
      if (!(sqm > 0) && py > 0) sqm = P.pyeongToSqm(py);
      if (!(sqm > 0)) return null;
      var ratePct = P.num(el("py-rate") ? el("py-rate").value : "", 75);
      var basis = seg("py-basis") || "exclusive";
      var price = P.num(el("py-price") ? el("py-price").value : "", 0);
      var calc = basis === "supply" ? P.exclusiveOf(sqm, ratePct) : P.supplyOf(sqm, ratePct);
      var pyeong = P.sqmToPyeong(sqm);
      var type = P.pyeongType(calc.supply);
      var perPyeongSupply = P.pricePerPyeong(price, calc.supply);
      var perPyeongExclusive = P.pricePerPyeong(price, calc.exclusive);

      var grade = {
        grade: P.comma(calc.rate * 100, 0) + "%",
        tone: "info",
        label: "전용률 " + P.comma(calc.rate * 100, 1) + "%로 계산",
        note: "입력한 면적은 " + (basis === "supply" ? "공급면적" : "전용면적") + " 기준입니다."
      };

      var insights = [];
      insights.push(P.comma(sqm, 1) + "㎡는 <b>" + P.comma(pyeong, 2) + "평</b>이고, 전용률 " + P.comma(calc.rate * 100, 1) + "%면 공급면적은 " + P.comma(calc.supply, 1) + "㎡(" + P.comma(P.sqmToPyeong(calc.supply), 1) + "평)입니다.");
      if (perPyeongSupply > 0) {
        insights.push("공급면적 기준 평당 " + won(perPyeongSupply) + ", 전용면적 기준 평당 " + won(perPyeongExclusive) + "입니다. 같은 집값이라도 기준 면적에 따라 평당가가 달라집니다.");
      }
      insights.push("계약서·등기부에는 ㎡, 부동산 매물에는 평이 섞여 쓰입니다. 1평은 3.3058㎡(400/121)입니다.");

      var compareRates = [0.72, 0.78];
      var exRows = [59, 84, 101].map(function (ex) {
        var s = P.supplyOf(ex, ratePct);
        return [
          "전용 " + ex + "㎡",
          P.comma(P.sqmToPyeong(ex), 1) + "평",
          P.comma(s.supply, 1) + "㎡",
          P.comma(P.sqmToPyeong(s.supply), 1) + "평",
          P.pyeongType(s.supply) + "평형"
        ];
      });

      var abBase = P.supplyOf(sqm, ratePct);
      var abAlt = P.exclusiveOf(sqm, ratePct);

      return {
        why: [
          { label: "㎡ → 평", expr: P.comma(sqm, 1) + "㎡ ÷ 3.3058", value: P.comma(pyeong, 2) + "평" },
          { label: "공급면적", expr: basis === "supply" ? "입력값 그대로" : "전용 " + P.comma(sqm, 1) + "㎡ ÷ 전용률 " + P.comma(calc.rate * 100, 1) + "%", value: P.comma(calc.supply, 1) + "㎡" },
          { label: "주거공용면적", expr: "공급 − 전용", value: P.comma(calc.shared, 1) + "㎡" },
          { label: "평형 표기", expr: "공급 평을 반올림", value: type + "평형" },
          { label: "평당가(공급)", expr: "집값 " + won(price) + " ÷ " + P.comma(P.sqmToPyeong(calc.supply), 1) + "평", value: perPyeongSupply > 0 ? won(perPyeongSupply) : "집값 미입력" }
        ],
        whyNote: "전용률은 단지 면적표에 적힌 값을 넣는 편이 정확합니다. 여기서는 입력한 전용률로 추정했습니다.",
        grade: grade,
        loss: "",
        charts: [
          {
            type: "donut",
            caption: "전용률",
            value: calc.rate,
            max: 1,
            center: P.comma(calc.rate * 100, 0) + "%",
            sub: "전용 " + P.comma(calc.exclusive, 1) + "㎡",
            tone: "blue",
            note: "공급면적 중 전용면적이 차지하는 비율입니다."
          },
          {
            type: "bars",
            caption: "면적 구성 (㎡)",
            rows: [
              { label: "전용면적", value: calc.exclusive, text: P.comma(calc.exclusive, 1) + "㎡", tone: "blue" },
              { label: "주거공용", value: calc.shared, text: P.comma(calc.shared, 1) + "㎡", tone: "sky" },
              { label: "공급면적", value: calc.supply, text: P.comma(calc.supply, 1) + "㎡", tone: "pale" }
            ],
            note: "공급면적 = 전용면적 + 주거공용면적."
          }
        ],
        ab: {
          rowHead: "구분",
          heads: ["A · " + (basis === "supply" ? "공급" : "전용") + " 기준", "B · " + (basis === "supply" ? "전용" : "공급") + " 기준"],
          switchLabel: "같은 " + P.comma(sqm, 1) + "㎡를 반대 기준으로 읽었을 때입니다.",
          rows: [
            { label: "공급면적", a: P.comma(abBase.supply, 1) + "㎡", b: P.comma(abAlt.supply, 1) + "㎡", diff: "—" },
            { label: "전용면적", a: P.comma(abBase.exclusive, 1) + "㎡", b: P.comma(abAlt.exclusive, 1) + "㎡", diff: "—" },
            { label: "평당가(공급)", a: perPyeongSupply > 0 ? won(perPyeongSupply) : "—", b: price > 0 ? won(P.pricePerPyeong(price, abAlt.supply)) : "—", diff: "—" }
          ],
          note: "매물 평당가는 보통 공급면적 기준, 실사용 평당가는 전용면적 기준입니다."
        },
        insights: insights,
        examples: {
          caption: "전용면적별 평수·공급면적 (전용률 " + P.comma(calc.rate * 100, 1) + "% 기준)",
          head: ["전용면적", "평", "공급면적", "공급 평", "평형"],
          rows: exRows,
          note: "전용률이 다르면 같은 전용면적이라도 공급면적·평형이 달라집니다."
        }
      };
    }
  };

  /* ========== 5) 청약 가점 ========== */
  TOOLS["cheongyak"] = {
    run: function () {
      var C = root.DotoriCheongyak;
      if (!C) return null;
      var baseNode = el("ck-base");
      var birthNode = el("ck-birth");
      if (!baseNode || !birthNode || !baseNode.value || !birthNode.value) return null;
      var married = seg("ck-married") === "yes";
      var ownedMode = seg("ck-owned") || "none";
      var opts = {
        base: baseNode.value,
        birth: birthNode.value,
        married: married,
        marriage: married && el("ck-marriage") ? el("ck-marriage").value : "",
        owned: ownedMode === "own",
        disposed: ownedMode === "sold" && el("ck-disposed") ? el("ck-disposed").value : "",
        depSelf: el("ck-dep-self") ? el("ck-dep-self").value : 0,
        depSpouse: married && el("ck-dep-spouse") ? el("ck-dep-spouse").value : 0,
        depChild: el("ck-dep-child") ? el("ck-dep-child").value : 0,
        joinDate: el("ck-join") ? el("ck-join").value : "",
        spouseAccountMonths: married && el("ck-spouse-account") ? el("ck-spouse-account").value : 0
      };
      var r = C.compute(opts);
      if (!r || !r.ok) return null;
      LAST.cheongyak = { total: r.total, base: opts.base };

      var grade = {
        grade: r.total + "점",
        tone: r.total >= 60 ? "ok" : r.total >= 40 ? "info" : "warn",
        label: "84점 만점 중 " + r.total + "점 (" + Math.round((r.total / 84) * 100) + "%)",
        note: r.owned ? "유주택은 1순위 가점제 대상이 아닙니다(참고값)." : "입주자모집공고일 기준 · 실제 가점은 청약홈에서 확정됩니다."
      };

      var laterBase = isoAddYears(opts.base, 2);
      var later = C.compute(Object.assign({}, opts, { base: laterBase }));
      var depPlus = C.compute(Object.assign({}, opts, { depSelf: Number(opts.depSelf || 0) + 1 }));

      var insights = [];
      if (r.owned) {
        insights.push({ tone: "warn", text: "지금 유주택이면 1순위 가점제 대상이 아닙니다. 가점 대신 추첨제·특별공급 요건을 확인할 구간입니다." });
      } else if (r.noHouse.zeroReason === "under30") {
        insights.push("만 30세 미만 미혼이라 무주택기간 점수는 0점입니다. 만 30세가 되는 " + isoAddYears(opts.birth, 30) + "부터 1년마다 2점씩 쌓입니다.");
      } else if (r.noHouse.score < 32) {
        insights.push("무주택기간 " + r.noHouse.score + "점(만 " + Math.floor(r.noHouse.months / 12) + "년 " + (r.noHouse.months % 12) + "개월)입니다. 1년마다 2점씩 올라 15년 이상이면 32점 만점입니다.");
      }
      if (r.dependent.score < 35) {
        insights.push("부양가족 " + r.dependent.count + "명으로 " + r.dependent.score + "점입니다. 등본에 3년 이상 함께 등재된 직계존속·미혼 자녀 1명마다 5점입니다.");
      }
      if (r.next) {
        var nextRemain = r.next.months > 0
          ? r.next.months + "개월" + (r.next.days > 0 ? " " + r.next.days + "일" : "")
          : r.next.days + "일";
        insights.push(r.next.kind === "noHouse"
          ? "무주택기간 다음 구간까지 " + nextRemain + "(" + r.next.date + ") 남았습니다."
          : "청약통장 다음 구간까지 " + nextRemain + "(" + r.next.date + ") 남았습니다. 해지하면 6개월 미만(1점)부터 다시 시작합니다.");
      }

      var exRows = [
        { birth: "1996-03-01", join: "2019-01-15", married: false, dep: 0, child: 0 },
        { birth: "1991-08-20", join: "2015-06-10", married: true, dep: 1, child: 1 },
        { birth: "1983-02-11", join: "2009-03-02", married: true, dep: 2, child: 2 }
      ].map(function (c) {
        var x = C.compute({
          base: opts.base,
          birth: c.birth,
          married: c.married,
          marriage: c.married ? "2021-05-01" : "",
          depSelf: c.dep,
          depSpouse: c.married ? 1 : 0,
          depChild: c.child,
          joinDate: c.join,
          spouseAccountMonths: c.married ? 60 : 0
        });
        if (!x || !x.ok) return ["—", "—", "—", "—", "—"];
        return [
          (c.married ? "기혼" : "미혼") + " · 통장 " + c.join.slice(0, 4) + "년 가입",
          x.noHouse.score + "점",
          x.dependent.score + "점",
          x.account.score + "점",
          x.total + "점"
        ];
      });

      return {
        why: [
          { label: "무주택기간", expr: r.noHouse.zeroReason === "under30" ? "만 30세 미만 미혼 → 0점" : r.noHouse.zeroReason === "owned" ? "유주택 → 0점" : "기산일부터 " + r.noHouse.months + "개월 → 1년마다 2점(최대 32점)", value: r.noHouse.score + "점" },
          { label: "부양가족", expr: "본인 제외 " + r.dependent.count + "명 → 1명마다 5점(최대 35점)", value: r.dependent.score + "점" },
          { label: "청약통장", expr: "가입 " + r.account.months + "개월" + (r.account.spouseScore > 0 ? " + 배우자 " + r.account.spouseScore + "점" : "") + " → 1년마다 1점(최대 17점)", value: r.account.score + "점" },
          { label: "합계", expr: "무주택 " + r.noHouse.score + " + 부양 " + r.dependent.score + " + 통장 " + r.account.score, value: r.total + "점 / 84점" }
        ],
        whyNote: "「주택공급에 관한 규칙」 제28조·별표1 배점표로 계산한 참고값입니다. 실제 가점은 공고일 기준 청약홈 순위확인서로 확정됩니다.",
        grade: grade,
        loss: "",
        charts: [
          {
            type: "stack",
            caption: "가점 구성 (84점 중)",
            segments: [
              { label: "무주택 " + r.noHouse.score, value: r.noHouse.score, tone: "blue" },
              { label: "부양가족 " + r.dependent.score, value: r.dependent.score, tone: "mint" },
              { label: "통장 " + r.account.score, value: r.account.score, tone: "amber" },
              { label: "남은 점수 " + (84 - r.total), value: Math.max(0, 84 - r.total), tone: "grey" }
            ],
            note: "항목별 상한은 무주택 32 · 부양가족 35 · 통장 17점입니다."
          },
          {
            type: "bars",
            caption: "항목별 점수와 상한",
            rows: [
              { label: "무주택기간", value: r.noHouse.score, text: r.noHouse.score + "/32", tone: "blue" },
              { label: "부양가족", value: r.dependent.score, text: r.dependent.score + "/35", tone: "mint" },
              { label: "청약통장", value: r.account.score, text: r.account.score + "/17", tone: "amber" }
            ],
            note: "각 항목에서 남은 점수를 확인하면 어디를 늘릴 수 있는지 보입니다."
          }
        ],
        ab: {
          rowHead: "구분",
          heads: ["A · 지금", "B · 2년 후"],
          switchLabel: "기준일만 2년 뒤로 옮긴 값입니다(나이·가입기간이 함께 늘어남).",
          rows: [
            { label: "무주택기간", a: r.noHouse.score + "점", b: later ? later.noHouse.score + "점" : "—", diff: later ? "+" + Math.max(0, later.noHouse.score - r.noHouse.score) : "—" },
            { label: "청약통장", a: r.account.score + "점", b: later ? later.account.score + "점" : "—", diff: later ? "+" + Math.max(0, later.account.score - r.account.score) : "—" },
            { label: "합계", a: r.total + "점", b: later ? later.total + "점" : "—", diff: later ? "+" + Math.max(0, later.total - r.total) : "—" },
            { label: "부양가족 1명 추가", a: r.total + "점", b: depPlus && depPlus.ok ? depPlus.total + "점" : "—", diff: depPlus && depPlus.ok ? "+" + (depPlus.total - r.total) : "—" }
          ],
          note: "2년이 지나면 무주택기간·통장 가입기간이 함께 늘어납니다."
        },
        insights: insights,
        examples: {
          caption: "프로필별 가점 (기준일 " + opts.base + ")",
          head: ["프로필", "무주택", "부양가족", "청약통장", "합계"],
          rows: exRows,
          note: "혼인·부양가족 입력에 따라 달라지는 값입니다. 실제 인정 여부는 등본 기준입니다."
        }
      };
    }
  };

  /* ========== 6) 중도상환수수료 ========== */
  TOOLS["prepayment-fee"] = {
    run: function () {
      var D = root.DotoriPrepay;
      if (!D) return null;
      var amount = num("pf-amount");
      if (!(amount > 0)) return null;
      var r = D.compute({
        start: el("pf-start") ? el("pf-start").value : "",
        maturity: el("pf-maturity") ? el("pf-maturity").value : "",
        repay: el("pf-repay") ? el("pf-repay").value : "",
        amount: amount,
        rate: el("pf-rate") ? el("pf-rate").value : 0,
        loanRate: el("pf-loan-rate") ? el("pf-loan-rate").value : 0
      });
      if (!r || !r.ok) return null;
      LAST.prepay = { amount: amount, rate: r.rate, loanRate: r.loanRate };

      var grade;
      if (r.fee <= 0) {
        grade = { grade: "면제", tone: "ok", label: "수수료 0원", note: r.exemptReason === "maturity" ? "만기 이후 상환이라 부과되지 않습니다." : "부과기간(3년)이 지나 수수료가 없습니다." };
      } else if (r.daysToExempt > 0 && r.daysToExempt <= 90) {
        grade = { grade: "면제 임박", tone: "info", label: "수수료 " + won(r.fee), note: "면제까지 " + r.daysToExempt + "일 남았습니다." };
      } else {
        grade = { grade: "부과", tone: "warn", label: "수수료 " + won(r.fee), note: "잔여 " + r.remainDays + "일 · 부과기간 " + r.denomDays + "일 기준" };
      }

      var insights = [];
      if (r.fee > 0) {
        insights.push("지금 갚으면 수수료 <b>" + won(r.fee) + "</b>이고, 면제일(" + r.limitDate + ")까지 " + r.daysToExempt + "일 남았습니다. 그 사이 하루당 약 " + won(r.fee / Math.max(1, r.daysToExempt)) + "씩 줄어듭니다.");
      }
      if (r.benefitNow !== null) {
        insights.push(
          r.benefitNow >= 0
            ? "대출금리 " + r.loanRate + "% 기준으로 면제일까지 기다리는 이자 " + won(r.waitInterest) + "가 지금 내는 수수료보다 큽니다. 지금 갚는 쪽의 차이가 " + won(r.benefitNow) + "입니다."
            : "대출금리 " + r.loanRate + "% 기준으로 기다리는 이자 " + won(r.waitInterest) + "가 수수료 " + won(r.fee) + "보다 적습니다. 면제일까지 기다리는 쪽의 차이가 " + won(-r.benefitNow) + "입니다."
        );
      }
      insights.push("금융소비자보호법 §20에 따라 계약 성립일부터 3년이 지난 뒤 상환에는 수수료를 부과할 수 없습니다. 은행별로 잔여 1개월 미만이면 면제하는 약정도 있습니다.");

      var schedulePoints = r.schedule.map(function (s) {
        return { y: s.fee };
      });

      var laterRepay = isoAddMonths(r.repay, 3);
      var later = D.compute({
        start: r.start,
        maturity: r.maturity,
        repay: laterRepay,
        amount: amount,
        rate: r.rate,
        loanRate: r.loanRate
      });

      var exBasis = { start: r.start, maturity: r.maturity, rate: r.rate, loanRate: r.loanRate };
      var exRows = [
        { amt: 100000000, months: 12 },
        { amt: 300000000, months: 24 },
        { amt: 300000000, months: 34 }
      ].map(function (c) {
        var repay = isoAddMonths(exBasis.start, c.months);
        var x = D.compute({
          start: exBasis.start,
          maturity: exBasis.maturity,
          repay: repay,
          amount: c.amt,
          rate: exBasis.rate,
          loanRate: exBasis.loanRate
        });
        return [
          manLabel3(c.amt) + " · " + c.months + "개월 차",
          x && x.ok ? x.remainDays + "일" : "—",
          x && x.ok ? won(x.fee) : "—",
          x && x.ok ? (x.fee > 0 ? "부과" : "면제") : "—"
        ];
      });

      return {
        why: [
          { label: "부과기간", expr: "계약일 " + r.start + "부터 3년" + (r.capped ? "(대출기간이 3년 초과라 3년 적용)" : ""), value: r.denomDays + "일" },
          { label: "잔여일수", expr: "부과기간 " + r.denomDays + "일 − 경과 " + r.elapsedDays + "일", value: r.remainDays + "일" },
          { label: "수수료", expr: "상환액 " + won(r.amount) + " × 요율 " + r.rate + "% × " + r.remainDays + " ÷ " + r.denomDays, value: won(r.fee) },
          { label: "면제일", expr: "계약일 + 3년", value: r.limitDate }
        ],
        whyNote: "원 미만은 버립니다. 은행 약정에 따라 요율·면제 기준이 다를 수 있습니다.",
        grade: grade,
        loss: "",
        charts: [
          {
            type: "line",
            caption: "상환 시점별 수수료 (체감)",
            note: "실행 직후가 가장 높고 부과기간이 끝나면 0원이 됩니다.",
            series: [{ name: "수수료", points: schedulePoints, tone: "blue" }],
            xTicks: r.schedule.map(function (s, i) {
              return { index: i, label: s.label };
            }),
            yFormat: function (v) {
              return V.wonShort(v);
            }
          },
          {
            type: "bars",
            caption: "지금 갚기 vs 기다리기",
            rows: [
              { label: "지금 수수료", value: r.fee, tone: "amber" },
              { label: "면제까지 이자", value: Math.max(0, r.waitInterest), tone: "sky" }
            ],
            note: "대출금리를 넣으면 기다리는 동안 내는 이자와 비교할 수 있습니다."
          }
        ],
        ab: {
          rowHead: "구분",
          heads: ["A · " + r.repay, "B · 3개월 후"],
          switchLabel: "상환일만 3개월 뒤로 옮긴 값입니다.",
          rows: [
            { label: "잔여일수", a: r.remainDays + "일", b: later && later.ok ? later.remainDays + "일" : "—", diff: later && later.ok ? "−" + Math.max(0, r.remainDays - later.remainDays) + "일" : "—" },
            { label: "수수료", a: won(r.fee), b: later && later.ok ? won(later.fee) : "—", diff: later && later.ok ? "−" + won(Math.max(0, r.fee - later.fee)) : "—" }
          ],
          note: "기다리는 동안 대출 이자가 붙으므로 위 차트와 함께 보세요."
        },
        insights: insights,
        examples: {
          caption: "상환 시점별 수수료 (요율 " + r.rate + "%)",
          head: ["조건", "잔여일수", "수수료", "부과"],
          rows: exRows,
          note: "같은 대출 기간·요율에서 상환 시점만 바꾼 값입니다."
        }
      };
    }
  };

  /* ========== 7) 부동산 중개보수 ========== */
  TOOLS["broker-fee"] = {
    run: function () {
      var D = root.DotoriBroker;
      if (!D) return null;
      var deal = seg("bf-deal") || "sale";
      var kind = seg("bf-kind") || "house";
      var price = num("bf-price") || 0;
      var deposit = num("bf-deposit") || 0;
      var monthly = num("bf-monthly") || 0;
      if (deal === "sale" ? !(price > 0) : !(deposit > 0)) return null;
      var vat = (seg("bf-vat") || "general") !== "simple";
      var customNode = el("bf-custom");
      var opts = {
        kind: kind,
        deal: deal,
        price: price,
        deposit: deposit,
        monthly: deal === "wolse" ? monthly : 0,
        customRate: customNode ? customNode.value : "",
        vat: vat
      };
      var r = D.calc(opts);
      if (!r || !(r.amount > 0)) return null;
      LAST.broker = { depositMan: Math.round((deal === "sale" ? price : deposit) / 10000), rentMan: Math.round(monthly / 10000) };

      var grade = {
        grade: r.appliedRatePct + "%",
        tone: r.overRate ? "warn" : "info",
        label: r.tableLabel + " 상한요율 " + r.tableRatePct + "%" + (r.cap ? " · 한도 " + won(r.cap) : ""),
        note: r.capped ? "한도액이 적용되어 상한보다 낮게 계산됐습니다." : "부가세 " + (vat ? "포함" : "제외") + " 기준으로 계산했습니다."
      };

      var insights = [];
      insights.push("거래금액 " + won(r.amount) + "에 상한요율 " + r.tableRatePct + "%를 적용하면 중개보수 상한은 <b>" + won(r.fee) + "</b>, 부가세 10%를 더하면 <b>" + won(r.total) + "</b>입니다(매도·매수 각각 한쪽 기준).");
      if (r.amountMethod === "monthly100" || r.amountMethod === "monthly70") {
        insights.push("월세는 보증금 + 월차임 × " + (r.amountMethod === "monthly70" ? "70" : "100") + "으로 환산합니다. 환산액 " + won(r.amount) + "이 요율 구간을 정합니다.");
      }
      if (r.overRate) {
        insights.push({ tone: "warn", text: "입력한 협의 요율 " + r.customRate + "%가 상한요율보다 높아 상한액으로 계산했습니다. 상한을 넘는 요율은 받을 수 없습니다." });
      }
      var near = 900000000;
      if (r.deal === "sale" && r.kind === "house" && Math.abs(r.amount - near) <= 10000000) {
        insights.push("9억원 경계에서는 상한요율이 0.4%에서 0.5%로 바뀝니다. 8억 9,000만원과 9억 1,000만원의 중개보수가 크게 벌어지는 구간입니다.");
      }
      if (r.customRate === null) {
        insights.push("상한요율은 ‘최대’입니다. 중개사와 협의해 낮출 수 있고, 협의 요율을 넣으면 그 값으로 다시 계산합니다.");
      }

      var tierRows = [];
      var table = kind === "house" ? (deal === "sale" ? D.TABLE.HOUSE_SALE : D.TABLE.HOUSE_RENT) : null;
      if (!table) {
        tierRows = [
          { label: "상한요율", value: r.tableRatePct, text: r.tableRatePct + "%", tone: "blue" },
          { label: "적용 요율", value: r.appliedRatePct, text: r.appliedRatePct + "%", tone: "mint" },
          { label: "부가세율", value: vat ? 10 : 0, text: vat ? "10%" : "0%", tone: "pale" }
        ];
      }
      if (table) {
        var prev = 0;
        table.forEach(function (t) {
          var label = (t.under === Infinity ? "15억 이상" : (prev === 0 ? "5천만 미만" : manLabel3(prev / 10000) + "~" + manLabel3(t.under / 10000)));
          tierRows.push({
            label: label,
            value: t.rate * 100,
            text: (t.rate * 100).toFixed(1) + "%",
            tone: r.amount >= prev && r.amount < t.under ? "blue" : "pale"
          });
          prev = t.under;
        });
      }

      /* A vs B 는 표제·설명대로 '주택 매매 9억 경계' 고정 비교다. 지금 입력이
         전세·월세·오피스텔이어도 그 요율을 끌어오지 않도록 거래·물건·협의요율을 고정한다 */
      var below = D.calc(Object.assign({}, opts, { kind: "house", deal: "sale", customRate: "", price: 890000000, deposit: 890000000 }));
      var above = D.calc(Object.assign({}, opts, { kind: "house", deal: "sale", customRate: "", price: 910000000, deposit: 910000000 }));

      var exRows = [
        { deal: "sale", kind: "house", price: 600000000, deposit: 0, monthly: 0, label: "매매 6억" },
        { deal: "sale", kind: "house", price: 900000000, deposit: 0, monthly: 0, label: "매매 9억" },
        { deal: "jeonse", kind: "house", price: 0, deposit: 300000000, monthly: 0, label: "전세 3억" },
        { deal: "wolse", kind: "house", price: 0, deposit: 100000000, monthly: 600000, label: "월세 1억/60만" }
      ].map(function (c) {
        var x = D.calc({ kind: c.kind, deal: c.deal, price: c.price, deposit: c.deposit, monthly: c.monthly, customRate: "", vat: true });
        return [c.label, won(x.amount), x.tableRatePct + "%", won(x.fee), won(x.total)];
      });

      return {
        why: [
          { label: "거래금액", expr: deal === "sale" ? "매매가" : r.amountMethod === "deposit" ? "보증금" : "보증금 + 월차임 × " + (r.amountMethod === "monthly70" ? "70" : "100"), value: won(r.amount) },
          { label: "상한요율", expr: r.tableLabel + " · " + r.tableRatePct + "%" + (r.cap ? " (한도 " + won(r.cap) + ")" : ""), value: won(r.limitFee) },
          { label: "적용 요율", expr: r.customRate !== null && !r.overRate ? "협의 요율 " + r.appliedRatePct + "%" : "상한요율 그대로", value: won(r.fee) },
          { label: "부가세", expr: vat ? "중개보수 × 10%" : "간이과세·면세", value: vat ? won(r.vat) : "0원" },
          { label: "총 지급액", expr: "중개보수 + 부가세", value: won(r.total) }
        ],
        whyNote: "공인중개사법 시행규칙 §20·별표1 요율표를 적용했습니다. 매도·매수(임대·임차) 각각 한쪽이 내는 금액입니다.",
        grade: grade,
        loss: "",
        charts: [
          {
            type: "bars",
            caption: r.tableLabel + " 구간별 상한요율 (%)",
            note: "지금 거래금액이 속한 구간을 진한 색으로 표시했습니다.",
            rows: tierRows
          },
          {
            type: "bars",
            caption: "중개보수 구성 (원)",
            rows: [
              { label: "상한액", value: r.limitFee, tone: "pale" },
              { label: "적용 중개보수", value: r.fee, tone: "blue" },
              { label: "부가세", value: r.vat, tone: "sky" },
              { label: "총 지급액", value: r.total, tone: "mint" }
            ],
            note: "협의 요율을 넣으면 ‘적용 중개보수’가 그 값으로 바뀝니다."
          }
        ],
        ab: {
          rowHead: "구분",
          heads: ["A · 8억 9,000만", "B · 9억 1,000만"],
          switchLabel: "주택 매매에서 9억원 경계를 사이에 둔 두 금액입니다.",
          rows: [
            { label: "상한요율", a: below.tableRatePct + "%", b: above.tableRatePct + "%", diff: "+" + (above.tableRatePct - below.tableRatePct).toFixed(1) + "%p" },
            { label: "중개보수", a: won(below.fee), b: won(above.fee), diff: "+" + won(above.fee - below.fee) },
            { label: "부가세 포함", a: won(below.total), b: won(above.total), diff: "+" + won(above.total - below.total) }
          ],
          note: "거래금액은 2,000만원 차이지만 요율 구간이 바뀌어 중개보수 차이가 더 커집니다."
        },
        insights: insights,
        examples: {
          caption: "거래 유형별 중개보수 상한 (부가세 포함)",
          head: ["거래", "거래금액", "상한요율", "중개보수", "부가세 포함"],
          rows: exRows,
          note: "주택·일반과세 기준입니다. 주거용 오피스텔·상가는 요율이 다릅니다."
        }
      };
    }
  };

  /* ========== 8) 이사·입주 일정 ========== */
  TOOLS["move-in"] = {
    run: function () {
      var D = root.DotoriMove;
      if (!D) return null;
      var moveNode = el("mv-date");
      if (!moveNode || !moveNode.value) return null;
      var deal = seg("mv-deal") || "rent";
      var deposit = num("mv-deposit") || 0;
      var rent = num("mv-rent") || 0;
      var r = D.calc({
        moveDate: moveNode.value,
        contractDate: el("mv-contract") ? el("mv-contract").value : "",
        deal: deal,
        deposit: deposit * 10000,
        rent: rent * 10000,
        region: seg("mv-region") === "other" ? "other" : "same",
        car: checked("mv-car"),
        internet: checked("mv-internet"),
        gas: checked("mv-gas")
      });
      if (!r) return null;
      LAST.movein = { depositMan: deposit, rentMan: rent };

      var boxes = $all("[data-mv-check]");
      var done = boxes.filter(function (b) { return b.checked; }).length;
      var rate = boxes.length ? Math.round((done / boxes.length) * 100) : 0;

      var grade = {
        grade: rate + "%",
        tone: r.juminPassed ? "warn" : rate >= 80 ? "ok" : "info",
        label: "입주 준비 " + done + "/" + boxes.length + " 완료",
        note: r.juminPassed ? "전입신고 기한이 지습니다." : "전입신고 기한 " + r.juminKorean + " (" + (r.juminLeft >= 0 ? "D-" + r.juminLeft : "지남") + ")"
      };

      var insights = [];
      insights.push("이사일 " + r.moveKorean + " 기준으로 전입신고 기한은 <b>" + r.juminKorean + "</b>입니다. " + (r.juminLeft > 0 ? r.juminLeft + "일 남았습니다." : r.juminLeft === 0 ? "오늘이 마지막 날입니다." : "기한이 지나 과태료 대상이 될 수 있습니다."));
      insights.push(r.reportRequired
        ? "보증금 " + manLabel3(deposit) + "·월세 " + rent + "만원으로 임대차 신고 대상입니다. 계약일 +30일인 " + r.reportKorean + "까지 신고해야 합니다(전입신고 때 계약서를 내면 갈음)."
        : "보증금 6천만원 이하·월세 30만원 이하라 임대차 신고 대상은 아니지만, 전입신고와 확정일자는 그대로 챙겨야 합니다.");
      var overdue = [];
      if (r.juminPassed) overdue.push({ title: "전입신고 법정 기한", left: r.juminLeft });
      if (r.reportPassed) overdue.push({ title: "주택 임대차 신고 기한", left: r.reportLeft });
      overdue.sort(function (a, b) {
        return a.left - b.left;
      });
      if (overdue.length) {
        insights.push("가장 급한 마감은 ‘" + overdue[0].title + "’(기한 지남 D+" + Math.abs(overdue[0].left) + ")입니다. 지금 바로 처리하세요.");
      } else if (r.next) {
        insights.push("가장 가까운 할 일은 ‘" + r.next.title + "’(" + (r.next.dday === 0 ? "오늘" : "D-" + r.next.dday) + ")입니다.");
      }

      var planPoints = r.plan.filter(function (p) {
        return p.offset <= 0;
      });

      var abMove = isoAddDays(r.moveIso, 7);
      var alt = D.calc({
        moveDate: abMove,
        contractDate: r.contractIso,
        deal: deal,
        deposit: deposit * 10000,
        rent: rent * 10000,
        region: seg("mv-region") === "other" ? "other" : "same",
        car: checked("mv-car"),
        internet: checked("mv-internet"),
        gas: checked("mv-gas")
      });

      var exRows = [30, 14, 0].map(function (offset) {
        var move = isoAddDays(r.todayIso, offset);
        var x = D.calc({
          moveDate: move,
          contractDate: isoAddDays(move, -30),
          deal: deal,
          deposit: deposit * 10000,
          rent: rent * 10000,
          region: "same",
          car: false,
          internet: true,
          gas: true
        });
        return [
          "이사 " + (offset === 0 ? "오늘" : "D-" + offset),
          x.juminIso,
          x.reportRequired ? x.reportIso : "대상 아님",
          x.next ? x.next.title : "—"
        ];
      });

      return {
        why: [
          { label: "이사일", expr: "입력값", value: r.moveIso },
          { label: "전입신고 기한", expr: "이사일 + 14일 (주민등록법 §16)", value: r.juminIso },
          { label: "확정일자", expr: "이사 당일 권장", value: r.fixedIso },
          { label: "임대차 신고", expr: "계약일 " + r.contractIso + " + 30일 (부동산거래신고법 §6의2)", value: r.reportRequired ? r.reportIso : "대상 아님" },
          { label: "우편물 전송", expr: "이사일 + 3개월", value: r.postEndIso }
        ],
        whyNote: "대항력은 인도와 전입신고를 마친 다음 날 0시부터 생깁니다. 신고 기한은 공휴일과 관계없이 달력일 기준입니다.",
        grade: grade,
        loss: "",
        charts: [
          {
            type: "donut",
            caption: "입주 준비 완료율",
            value: done,
            max: boxes.length || 1,
            center: rate + "%",
            sub: done + "/" + boxes.length + " 항목",
            tone: "blue",
            note: "체크 상태는 이 브라우저에만 저장됩니다."
          },
          {
            type: "bars",
            caption: "법정 기한까지 남은 날",
            rows: [
              { label: "전입신고", value: Math.max(0, r.juminLeft), text: r.juminLeft >= 0 ? r.juminLeft + "일" : "지남", tone: r.juminLeft < 0 ? "red" : "blue" },
              { label: "임대차 신고", value: r.reportRequired ? Math.max(0, D.diffDays(r.today, r.report)) : 0, text: r.reportRequired ? (r.reportPassed ? "지남" : D.diffDays(r.today, r.report) + "일") : "대상 아님", tone: "amber" },
              { label: "우편물 전송", value: Math.max(0, D.diffDays(r.today, r.postEnd)), text: D.diffDays(r.today, r.postEnd) + "일", tone: "mint" }
            ],
            note: "기한이 지난 항목은 0일로 표시됩니다."
          }
        ],
        ab: {
          rowHead: "구분",
          heads: ["A · " + r.moveIso, "B · 7일 뒤"],
          switchLabel: "이사일만 7일 뒤로 옮긴 값입니다(계약일은 그대로).",
          rows: [
            { label: "전입신고 기한", a: r.juminIso, b: alt ? alt.juminIso : "—", diff: "7일 늦춤" },
            { label: "남은 기한", a: r.juminLeft + "일", b: alt ? alt.juminLeft + "일" : "—", diff: "+7일" },
            { label: "임대차 신고", a: r.reportRequired ? r.reportIso : "대상 아님", b: alt ? (alt.reportRequired ? alt.reportIso : "대상 아님") : "—", diff: "동일" }
          ],
          note: "임대차 신고 기한은 계약일 기준이라 이사일을 옮겨도 바뀌지 않습니다."
        },
        insights: insights,
        examples: {
          caption: "이사일별 전입신고·임대차 신고 기한",
          head: ["이사일", "전입신고 기한", "임대차 신고", "다음 할 일"],
          rows: exRows,
          note: "계약일을 이사일 30일 전으로 두고 계산했습니다."
        }
      };
    }
  };

  /* ---------------- 도구 간 값 이어받기 (K9-3) ---------------- */

  var CHAIN = {
    "card-deduction": {
      gross: "cd-gross",
      salary: "cd-gross",
      links: function () {
        var g = num("cd-gross");
        if (!g) return [];
        return [
          { href: "../rent-tax/?salary=" + g, label: "월세 세액공제" },
          { href: "../sme-tax/?gross=" + g, label: "중소기업 감면" },
          { href: "../year-end-check/?gross=" + g, label: "연말정산 체크" }
        ];
      }
    },
    "rent-tax": {
      salary: "rent-salary",
      gross: "rent-salary",
      links: function () {
        var g = num("rent-salary");
        if (!g) return [];
        return [
          { href: "../year-end-check/?gross=" + g, label: "연말정산 체크" },
          { href: "../card-deduction/?gross=" + g, label: "카드 소득공제" }
        ];
      }
    },
    "sme-tax": {
      gross: "sme-salary",
      salary: "sme-salary",
      links: function () {
        var g = num("sme-salary");
        if (!g) return [];
        return [
          { href: "../year-end-check/?gross=" + g, label: "연말정산 체크" },
          { href: "../card-deduction/?gross=" + g, label: "카드 소득공제" }
        ];
      }
    },
    "year-end-check": {
      gross: "yc-gross",
      salary: "yc-gross",
      links: function () {
        var g = num("yc-gross");
        if (!g) return [];
        return [
          { href: "../card-deduction/?gross=" + g, label: "카드 소득공제" },
          { href: "../rent-tax/?salary=" + g, label: "월세 세액공제" },
          { href: "../sme-tax/?gross=" + g, label: "중소기업 감면" }
        ];
      }
    },
    /* 배치 2 — 직장·급여 */
    "salary": {
      gross: "salary-amount",
      salary: "salary-amount",
      links: function () {
        var x = LAST.salary;
        if (!x || !(x.annualMan > 0)) return [];
        var annual = Math.round(x.annualMan);
        var monthlyMan = Math.round(x.monthlyMan);
        return [
          { href: "../card-deduction/?gross=" + annual, label: "카드 소득공제" },
          { href: "../rent-tax/?salary=" + annual, label: "월세 세액공제" },
          { href: "../sme-tax/?gross=" + annual, label: "중소기업 감면" },
          { href: "../year-end-check/?gross=" + annual, label: "연말정산 체크" },
          { href: "../severance/?pay=" + monthlyMan, label: "퇴직금" }
        ];
      }
    },
    "min-wage": {
      links: function () {
        var x = LAST.minwage;
        if (!x) return [];
        var out = [];
        if (x.annualMan > 0) {
          out.push({ href: "../salary/?salary=" + Math.round(x.annualMan), label: "연봉 실수령" });
        }
        out.push({ href: "../overtime-pay/", label: "연장·야간수당" });
        return out;
      }
    },
    "overtime-pay": {
      links: function () {
        var x = LAST.overtime;
        if (!x || !(x.hourly > 0)) return [];
        var annual = Math.round((x.hourly * 209 * 12) / 10000);
        return [
          { href: "../salary/?salary=" + annual, label: "연봉 실수령" },
          { href: "../min-wage/", label: "최저임금·주휴" }
        ];
      }
    },
    "severance": {
      pay: "sev-base",
      links: function () {
        var x = LAST.severance;
        if (!x || !(x.baseMan > 0)) return [];
        var m = Math.round(x.baseMan);
        return [
          { href: "../salary/?salary=" + m * 12, label: "연봉 실수령" },
          { href: "../unemployment/?pay=" + m, label: "실업급여" }
        ];
      }
    },
    "unemployment": {
      pay: "un-monthly-pay",
      links: function () {
        var x = LAST.unemployment;
        if (!x || !(x.monthlyMan > 0)) return [];
        var m = Math.round(x.monthlyMan);
        return [
          { href: "../severance/?pay=" + m, label: "퇴직금" },
          { href: "../salary/?salary=" + m * 12, label: "연봉 실수령" }
        ];
      }
    },
    "annual-leave": {
      links: function () {
        var x = LAST.annual;
        if (!x || !(x.wageMan > 0)) return [];
        var m = Math.round(x.wageMan);
        return [
          { href: "../severance/?pay=" + m, label: "퇴직금 정산" },
          { href: "../salary/?salary=" + m * 12, label: "연봉 실수령" }
        ];
      }
    },
    /* 배치 3 — 주거·웨딩 */
    "housing": {
      deposit: "housing-jdeposit",
      rent: "housing-wrent",
      loan: "housing-jloan",
      rate: "housing-loan-rate",
      links: function () {
        var x = LAST.housing;
        if (!x) return [];
        var out = [];
        if (x.depositMan > 0) out.push({ href: "../lease-check/?deposit=" + Math.round(x.depositMan), label: "전세 안전 점검" });
        out.push({ href: "../move-in/?deposit=" + Math.round(x.depositMan) + "&rent=" + Math.round(x.rentMan), label: "이사 일정" });
        if (x.loanMan > 0) out.push({ href: "../loan/?loan=" + Math.round(x.loanMan) + "&rate=" + (num("housing-loan-rate") || 4), label: "대출 이자" });
        out.push({ href: "../broker-fee/", label: "중개보수(복비)" });
        return out;
      }
    },
    "loan": {
      loan: "loan-principal",
      rate: "loan-rate",
      years: "loan-years",
      links: function () {
        var x = LAST.loan;
        if (!x || !(x.principalMan > 0)) return [];
        var p = Math.round(x.principalMan);
        return [
          { href: "../loan/?mode=prepayment-fee&loan=" + p * 10000 + "&rate=" + x.rate, label: "중도상환수수료" },
          { href: "../housing/?loan=" + p + "&rate=" + x.rate, label: "전세 vs 월세" },
          { href: "../lease-check/", label: "전세 안전 점검" }
        ];
      }
    },
    "lease-check": {
      deposit: "lease-deposit",
      market: "lease-market",
      links: function () {
        var x = LAST.lease;
        if (!x || !(x.depositMan > 0)) return [];
        return [
          { href: "../housing/?deposit=" + Math.round(x.depositMan), label: "전세 vs 월세" },
          { href: "../move-in/?deposit=" + Math.round(x.depositMan), label: "이사 일정" },
          { href: "../loan/", label: "대출 이자" }
        ];
      }
    },
    "pyeong": {
      area: "py-sqm",
      links: function () {
        return [
          { href: "../housing/", label: "전세 vs 월세" },
          { href: "../cheongyak/", label: "청약 가점" },
          { href: "../broker-fee/", label: "중개보수(복비)" }
        ];
      }
    },
    "cheongyak": {
      links: function () {
        return [
          { href: "../housing/", label: "전세 vs 월세" },
          { href: "../move-in/", label: "이사 일정" },
          { href: "../loan/", label: "대출 이자" }
        ];
      }
    },
    "prepayment-fee": {
      links: function () {
        var x = LAST.prepay;
        if (!x || !(x.amount > 0)) return [];
        return [
          { href: "../loan/?loan=" + Math.round(x.amount / 10000) + "&rate=" + (x.loanRate || 4), label: "대출 이자" },
          { href: "../housing/", label: "전세 vs 월세" }
        ];
      }
    },
    "broker-fee": {
      links: function () {
        var x = LAST.broker;
        var out = [];
        if (x && x.rentMan > 0) out.push({ href: "../housing/?rent=" + Math.round(x.rentMan), label: "전세 vs 월세" });
        if (x && x.depositMan > 0) out.push({ href: "../move-in/?deposit=" + Math.round(x.depositMan), label: "이사 일정" });
        out.push({ href: "../lease-check/", label: "전세 안전 점검" });
        return out;
      }
    },
    "move-in": {
      deposit: "mv-deposit",
      rent: "mv-rent",
      links: function () {
        var x = LAST.movein;
        if (!x) return [];
        var out = [{ href: "../lease-check/?deposit=" + Math.round(x.depositMan), label: "전세 안전 점검" }];
        out.push({ href: "../housing/?deposit=" + Math.round(x.depositMan) + "&rent=" + Math.round(x.rentMan), label: "전세 vs 월세" });
        out.push({ href: "../broker-fee/", label: "중개보수(복비)" });
        return out;
      }
    }
  };

  var CHAIN_LABEL = {
    gross: "총급여",
    salary: "연봉",
    deposit: "보증금",
    rent: "월세",
    monthly: "월 실수령",
    kwh: "전기 사용량",
    pay: "월급",
    market: "시세",
    loan: "대출",
    rate: "금리",
    years: "기간(년)",
    area: "면적"
  };

  function applyChain() {
    var slug = (doc.body && doc.body.getAttribute("data-slug")) || "";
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
      return CHAIN_LABEL[a.param || ""] + " " + comma(Number(a.value)) + (a.param === "gross" || a.param === "salary" ? "만원" : "");
    });
    var box = doc.createElement("div");
    box.className = "chain-chip";
    box.innerHTML =
      '<span>링크로 가져온 값 · ' + esc(chips.join(" / ")) + "</span>" +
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
    var slug = (doc.body && doc.body.getAttribute("data-slug")) || "";
    var map = CHAIN[slug];
    var host = $("[data-boost-chain-links]");
    if (!host) return;
    if (!map || !map.links) {
      host.innerHTML = "";
      host.hidden = true;
      return;
    }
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
      links.map(function (l) {
        return '<a href="' + esc(l.href) + '">' + esc(l.label) + " →</a>";
      }).join("");
  }

  /* ---------------- 실행 ---------------- */

  var slug = (doc.body && doc.body.getAttribute("data-slug")) || "";
  var cfg = TOOLS[slug];
  if (!cfg) return;

  function clear() {
    ["[data-why]", "[data-boost-ab]", "[data-boost-grade]", "[data-boost-loss]", "[data-boost-insight]", "[data-boost-examples]"].forEach(function (sel) {
      var node = $(sel);
      if (node) node.innerHTML = "";
    });
    $all("[data-boost-chart]").forEach(function (n) {
      n.innerHTML = "";
    });
  }

  function paint() {
    if (!cfg) return;
    var empty = K && K.isEmpty && K.isEmpty();
    var res = null;
    if (!empty) {
      try {
        res = cfg.run();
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
      /* 펼쳐 둔 '산출 근거'는 다시 계산해도 접히지 않게 한다 */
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
    /* 180ms 디바운스면 결과 카드와 산출 근거·등급이 서로 다른 입력값으로 보인다.
       같은 프레임 안의 연속 이벤트만 합치고 다음 프레임에 바로 다시 그린다. */
    if (timer) return;
    var raf = root.requestAnimationFrame || function (fn) { return root.setTimeout(fn, 16); };
    timer = raf(function () {
      timer = null;
      paint();
    });
  }

  function init() {
    applyChain();
    paint();
    root.setTimeout(paint, 500);
    root.setTimeout(paint, 1300);
    doc.addEventListener("input", function (e) {
      if (e.target && e.target.closest && e.target.closest(".calc-col, .yc-summary, [data-check]")) schedule();
    }, true);
    doc.addEventListener("change", function () {
      schedule();
    }, true);
    doc.addEventListener("click", function (e) {
      var t = e.target;
      if (t && t.closest && t.closest("[data-segment], [data-persona], .chip, [data-preset], [data-check]")) schedule();
    });
  }

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(typeof window !== "undefined" ? window : this);
