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
      html += '<td data-label="차이" class="' + (row.diff ? "is-diff" : "") + '">' + esc(row.diff || "—") + "</td></tr>";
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
            xTicks: salaryTicks.map(function (s, i) {
              return { index: i, label: comma(s) + "만" };
            }),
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
      var diff1 = t90 - t70;
      var diff5 = diff1 * r.years;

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
            { label: "1년 합계 (지방세 포함)", a: won(t90), b: won(t70), diff: "+" + won(diff1) },
            { label: r.years + "년 합계", a: won(t90 * r.years), b: won(t70 * r.years), diff: "+" + won(diff5) }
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
      var gross = mode === "net" ? D.solveNet(amount, type) : amount;
      if (!(gross > 0)) return null;
      var r = D.calc(gross, type);
      var alt = D.calc(gross, type === "other" ? "business" : "other");
      var ratePct = r.gross > 0 ? (r.withheld / r.gross) * 100 : 0;

      var grade =
        type === "business"
          ? { grade: "A", tone: "ok", label: "사업소득 3.3%", note: "5월 종합소득세에서 경비율을 적용해 정산합니다." }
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
            ? { label: "소득세 3%", expr: won(r.gross) + " × 3% (10원 미만 절사)", value: won(r.incomeTax) }
            : { label: "필요경비 60%", expr: won(r.gross) + " × 60%", value: won(r.expense) },
          type === "business"
            ? { label: "지방소득세 0.3%", expr: won(r.incomeTax) + " × 10%", value: won(r.localTax) }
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
            caption: "같은 지급액, 3.3% vs 8.8%",
            note: "소득 구분을 바꿨을 때의 원천징수액과 실수령액입니다.",
            rows: [
              { label: "3.3% 원천징수", value: D.calc(gross, "business").withheld, tone: "amber" },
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
          ? { grade: "A", tone: "ok", label: "소득대체율 " + pct1(rep) + "%", note: "은퇴 전 소득의 절반 이상을 연금으로 받는 계산입니다." }
          : rep >= 30
          ? { grade: "B", tone: "info", label: "소득대체율 " + pct1(rep) + "%", note: "가입기간을 늘리면 대체율이 올라갑니다." }
          : { grade: "C", tone: "warn", label: "소득대체율 " + pct1(rep) + "%", note: "가입기간이 짧거나 소득월액이 큽니다. 추가 납입을 검토하세요." };

      var insights = [];
      if (!r.eligible) {
        insights.push({ tone: "warn", text: "가입기간이 10년(120개월) 미만이라 노령연금 대신 반환일시금 대상입니다." });
      } else {
        insights.push(
          "수급 개시 " + r.startAgeActual + "세, 예상 월 수령액 <b>" + won(r.adjustedMonthly) + "</b>입니다."
        );
        insights.push(
          "소득대체율은 <b>" + pct1(rep) + "%</b> — 은퇴 전 월 소득 " + won(b) + " 기준입니다."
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
          { label: "예상 월 수령액", expr: "기본연금액 × 지급률 × 조정 + 부양가족", value: won(r.adjustedMonthly) }
        ],
        whyNote:
          "2026년 A값 3,193,511원과 소득대체율 43%(비례상수 1.29) 기준입니다. 실제 수령액은 가입 이력과 소득 변동에 따라 달라집니다.",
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
          head: ["가입기간", "지급률", "월 수령액(정상)", "소득대체율"],
          rows: [10, 15, 20, 30, 40].map(function (y) {
            var x = D.calc({ birthYear: 1990, months: y * 12, b: 3000000, a: D.A_2026, spouse: false, family: 0, mode: "normal" });
            return [y + "년", pct1(x.paymentRate * 100) + "%", wonMan(x.normalMonthly), pct1(x.replacement) + "%"];
          }),
          note: "20년을 넘기면 초과 1년당 5%가 더해지고, 가입기간 지급률은 100%로 유지됩니다."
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
        a1: Math.min(pension, 900) * 10000 * creditRate * 1.1,
        a2: (C.deductionSaving ? C.deductionSaving(120, gross).total : 0) * 10000,
        a3: Math.min(rent * 12, 1000) * 10000 * rentRate * 1.1,
        a4: 100000 * 1.1,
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
          { label: "연금계좌", expr: "min(납입 " + comma(pension) + "만원, 900만원) × " + pct1(creditRate * 100) + "% × 1.1", value: won(amounts.a1) },
          { label: "월세 세액공제", expr: "min(월세 " + comma(rent) + "만 × 12, 1,000만원) × " + Math.round(rentRate * 100) + "% × 1.1", value: won(amounts.a3) },
          { label: "의료비", expr: "(의료비 " + comma(medical) + "만 − 총급여 3% " + pct1(gross * 0.03) + "만) × 15% × 1.1", value: won(amounts.a8) },
          { label: "기부금·고향사랑", expr: "기부 " + comma(donation) + "만 × 15% + 고향사랑 10만원 전액", value: won(amounts.a9 + amounts.a4) },
          { label: "예상 환급액 합계", expr: "체크한 금액 항목의 합", value: won(earned) }
        ],
        whyNote:
          "세액공제는 소득세에서 직접 빼 주고 지방소득세도 10% 함께 줄어 1.1을 곱했습니다. 실제 환급액은 다른 공제·감면과 결정세액에 따라 달라집니다.",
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
            var p1 = Math.round(Math.min(900, 900) * 10000 * cr * 1.1);
            var p3 = Math.round(Math.min(720, 1000) * 10000 * rr * 1.1);
            var p8 = Math.round(Math.max(0, 50 - g * 0.03) * 10000 * 0.15 * 1.1);
            var p9 = Math.round(10 * 10000 * 0.15 * 1.1 + 100000 * 1.1);
            return [comma(g) + "만원", wonMan(p1), wonMan(p3), wonMan(p8 + p9)];
          }),
          note: "청약저축 소득공제(최대 120만원)는 한계세율에 따라 달라 별도 표시하지 않았습니다."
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
    }
  };

  var CHAIN_LABEL = {
    gross: "총급여",
    salary: "연봉",
    deposit: "보증금",
    rent: "월세",
    monthly: "월 실수령",
    kwh: "전기 사용량",
    pay: "월급"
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
    if (timer) root.clearTimeout(timer);
    timer = root.setTimeout(paint, 180);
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
