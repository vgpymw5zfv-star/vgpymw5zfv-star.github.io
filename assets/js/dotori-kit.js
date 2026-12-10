/* ==========================================================================
   도토리랩 — K0 입력 방어 · 경계값 · 빈 상태
   모든 계산기 페이지가 함께 쓰는 공통 모듈.

   원칙 (설계서 K0):
   1) 빈 값 ≠ 0 — hasValue() 로 구분하고, 필수 입력이 비면 결과를 숨긴다.
   2) 계산 불가 → 결과 숨김 — 결과 카드의 파생 값(금액·요약·공유)을 초기화.
   3) 경계 경고는 자르지 않고 알린다 — clamp 메시지를 만든다.
   4) 산출 근거 — why(steps) 로 '공식 → 대입 → 결과'를 접어서 보여준다.

   DOM 의존은 이 파일 안에서만. 계산 코어(dotori-core.js)는 그대로 둔다.
   ========================================================================== */
(function (root) {
  "use strict";
  var doc = root.document;

  /* ---------------- 엄격한 숫자 파싱 ---------------- */

  /** 입력 요소의 원문 → {empty, value}. 빈 값은 null 로 남겨 0과 구분한다. */
  function read(el) {
    if (!el) return { empty: true, value: null, raw: "" };
    var raw = String(el.value === undefined ? "" : el.value).replace(/[,\s원만억]/g, "");
    if (raw === "" || raw === "-" || raw === ".") return { empty: true, value: null, raw: "" };
    var n = Number(raw);
    if (!isFinite(n) || isNaN(n)) return { empty: true, value: null, raw: raw };
    return { empty: false, value: n, raw: raw };
  }

  function hasValue(el) {
    return !read(el).empty;
  }

  function valueOf(el) {
    return read(el).value;
  }

  /**
   * 파싱 + 범위 보정 + 경고 문구
   * @returns {{value:number|null, ok:boolean, clamped:boolean, message:string}}
   */
  function num(el, opts) {
    var o = opts || {};
    var r = read(el);
    if (r.empty) {
      return {
        value: o.allowEmptyZero ? 0 : null,
        ok: !!o.allowEmptyZero,
        clamped: false,
        message: ""
      };
    }
    var v = r.value;
    var clamped = false;
    var message = "";
    var max = typeof o.max === "number" ? o.max : null;
    var min = typeof o.min === "number" ? o.min : null;
    if (max !== null && v > max) {
      v = max;
      clamped = true;
      message = (o.maxLabel || formatNum(max) + (o.unit || "")) + "까지만 반영했습니다";
    }
    if (min !== null && v < min) {
      v = min;
      clamped = true;
      message = formatNum(min) + (o.unit || "") + " 미만은 " + formatNum(min) + (o.unit || "") + "으로 계산했습니다";
    }
    return { value: v, ok: true, clamped: clamped, message: message };
  }

  /** NaN·Infinity 차단 */
  function finite(x, fallback) {
    if (typeof x === "number" && isFinite(x)) return x;
    if (typeof fallback === "number") return fallback;
    return null;
  }

  /** 필수 입력 검사 → {ok, missing:[라벨…]} */
  function guard(fields) {
    var missing = [];
    (fields || []).forEach(function (f) {
      if (!hasValue(f.el)) missing.push(f.label || f.id || "");
    });
    return { ok: missing.length === 0, missing: missing };
  }

  function formatNum(n) {
    if (typeof n !== "number" || !isFinite(n)) return "0";
    return n.toLocaleString("ko-KR");
  }

  /* ---------------- 산출 근거 패널 ---------------- */

  /**
   * why([{label:"1일 평균임금", expr:"(900만 + 150만) ÷ 91일", value:"115,384원"}…])
   * → <details class="why"> 공식·대입·결과
   */
  function why(steps, opts) {
    var o = opts || {};
    if (!steps || !steps.length) return "";
    var rows = steps
      .map(function (s) {
        return (
          '<tr><th scope="row">' +
          esc(s.label || "") +
          "</th><td>" +
          (s.expr ? '<span class="why__expr">' + esc(s.expr) + "</span>" : "") +
          (s.value ? '<span class="why__value">' + esc(s.value) + "</span>" : "") +
          "</td></tr>"
        );
      })
      .join("");
    return (
      '<details class="why"' +
      (o.open ? " open" : "") +
      "><summary>산출 근거 보기</summary><table aria-label=\"계산 산출 근거\"><tbody>" +
      rows +
      "</tbody></table>" +
      (o.note ? '<p class="why__note">' + esc(o.note) + "</p>" : "") +
      "</details>"
    );
  }

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------------- 빈 상태 ---------------- */

  function isVisible(el) {
    if (!el) return false;
    if (el.hidden) return false;
    if (el.closest && el.closest("[hidden]")) return false;
    return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  function resultCard() {
    return doc.querySelector(".result-card");
  }

  function setEmpty(on, msg) {
    var body = doc.body;
    if (!body) return;
    var card = resultCard();
    var msgEl = doc.querySelector("[data-result-empty]");
    body.classList.toggle("calc-empty", !!on);
    if (card) card.classList.toggle("is-empty", !!on);
    if (msgEl) {
      var canDemo = demoSnapshot.some(function (it) {
        return it.value !== null && String(it.value).trim() !== "";
      });
      if (
        msg &&
        (msgEl.getAttribute("data-msg") !== msg ||
          (canDemo && !msgEl.querySelector("[data-k0-demo]")))
      ) {
        msgEl.setAttribute("data-msg", msg);
        msgEl.innerHTML =
          '<span class="result-empty__text">' +
          esc(msg) +
          "</span>" +
          (canDemo
            ? '<button type="button" class="result-empty__demo" data-k0-demo>예시 값으로 보기</button>'
            : "");
      }
      msgEl.hidden = false;
    }
    if (on) clearOutputs();
    var share = doc.querySelectorAll("[data-share-action]");
    for (var i = 0; i < share.length; i += 1) {
      share[i].setAttribute("aria-disabled", "true");
    }
    if (!on) {
      for (var j = 0; j < share.length; j += 1) share[j].removeAttribute("aria-disabled");
      var warn = doc.querySelector(".result-empty");
      if (warn) warn.hidden = true;
    }
  }

  /** 결과 카드에 남은 이전 계산 값 제거(가짜 숫자 잔상 금지) */
  function clearOutputs() {
    var card = resultCard();
    if (!card) return;
    var vals = card.querySelectorAll(".result-value");
    for (var i = 0; i < vals.length; i += 1) {
      var spans = vals[i].querySelectorAll("span");
      if (spans.length) {
        for (var j = 0; j < spans.length; j += 1) {
          /* 진행 중인 숫자 애니메이션을 무효화한다 — 늦게 도착한 값이 '—'를 덮지 않게 */
          spans[j]._countToken = (spans[j]._countToken || 0) + 1;
          spans[j].removeAttribute("data-count-value");
          spans[j].textContent = "—";
        }
      } else {
        vals[i].textContent = "—";
      }
    }
    var dds = card.querySelectorAll(".result-row dd");
    for (var j = 0; j < dds.length; j += 1) {
      var dd = dds[j];
      /* 값 노드(span[id])가 있으면 구조를 남긴다 — textContent 로 지우면 페이지 JS 가
         값을 채울 자리까지 사라져, 다시 계산해도 '—' 에서 돌아오지 못한다. */
      var slots = dd.querySelectorAll("[id]");
      if (slots.length) {
        for (var s = 0; s < slots.length; s += 1) {
          if (slots[s].tagName === "SMALL" || slots[s].className.indexOf("muted-sm") >= 0) slots[s].textContent = "";
          else slots[s].textContent = "—";
        }
        Array.prototype.forEach.call(dd.querySelectorAll("small, .muted-sm"), function (n) {
          if (!n.id) n.textContent = "";
        });
      } else {
        dd.textContent = "—";
      }
    }
    var pill = card.querySelector(".pill");
    if (pill) pill.textContent = "—";
    var sub = card.querySelector(".result-sub");
    if (sub) sub.textContent = "—";
  }

  /* ---------------- 예시 값 복원 ----------------
     첫 화면의 예시(데모 프리필)를 기억해 두었다가, 사용자가 값을 지웠을 때
     빈 상태 안내에서 한 번에 되돌릴 수 있게 한다. */
  var demoSnapshot = [];

  function captureDemo() {
    if (demoSnapshot.length) return;
    var nodes = doc.querySelectorAll(".calc-col input, .calc-col select");
    for (var i = 0; i < nodes.length; i += 1) {
      var el = nodes[i];
      if (!el.id || el.type === "file") continue;
      demoSnapshot.push({
        el: el,
        value: el.type === "checkbox" ? null : el.value,
        checked: el.type === "checkbox" ? el.checked : null
      });
    }
  }

  function restoreDemo() {
    demoSnapshot.forEach(function (item) {
      var el = item.el;
      if (!el) return;
      if (el.type === "checkbox") {
        el.checked = item.checked;
      } else if (item.value !== null) {
        el.value = item.value;
      }
      el.dispatchEvent(new root.Event("input", { bubbles: true }));
      el.dispatchEvent(new root.Event("change", { bubbles: true }));
    });
    refresh();
  }

  function isEmpty() {
    return doc.body ? doc.body.classList.contains("calc-empty") : false;
  }

  /* ---------------- 필수 입력 정의 (도구별) ----------------
     fields: [[id, 라벨], …] — 모두 0보다 커야 계산한다.
     fn:     모드에 따라 달라지는 도구의 자체 판정 함수.
     ------------------------------------------------------ */
  var SPEC = {
    severance: {
      fn: function () {
        var base = doc.getElementById("sev-base");
        if (!(valueOf(base) > 0)) return { ok: false, msg: "월 기본급을 입력하면 퇴직금이 계산됩니다" };
        var mode = doc.querySelector('[data-segment="sev-mode"]');
        var dates = mode && mode.querySelector('button[aria-pressed="true"]');
        var start = doc.getElementById("sev-start");
        var end = doc.getElementById("sev-end");
        if (dates && dates.getAttribute("data-value") === "dates" && start && end && start.value && end.value) {
          if (end.value < start.value) {
            return { ok: false, msg: "퇴사일이 입사일보다 빠릅니다. 날짜를 확인해 주세요" };
          }
        }
        return { ok: true };
      }
    },
    "unemployment": {
      fields: [["un-monthly-pay", "퇴사 전 1개월 임금"]],
      msg: "퇴사 전 1개월 임금을 입력하면 실업급여가 계산됩니다"
    },
    "annual-leave": {
      fn: function () {
        var hire = doc.getElementById("al-hire");
        var base = doc.getElementById("al-base");
        var wage = doc.getElementById("al-wage");
        if (!hire || !hire.value) return { ok: false, msg: "입사일을 입력하면 연차 일수가 계산됩니다" };
        if (base && base.value && base.value < hire.value) {
          return { ok: false, msg: "기준일이 입사일보다 빠릅니다. 날짜를 확인해 주세요" };
        }
        if (!(valueOf(wage) > 0)) return { ok: false, msg: "월 통상임금을 입력하면 미사용 연차수당이 계산됩니다" };
        return { ok: true };
      }
    },
    housing: {
      fn: function () {
        var j = valueOf(doc.getElementById("housing-jdeposit"));
        var w = valueOf(doc.getElementById("housing-wdeposit"));
        var r = valueOf(doc.getElementById("housing-wrent"));
        if (!(j > 0)) return { ok: false, msg: "전세 보증금을 입력하면 월세와 비교합니다" };
        if (!((w || 0) > 0 || (r || 0) > 0)) return { ok: false, msg: "월세 보증금이나 월세를 입력하면 두 조건을 비교합니다" };
        return { ok: true };
      }
    },
    "move-in": {
      fn: function () {
        var d = doc.getElementById("mv-date");
        if (!d || !d.value) return { ok: false, msg: "이사일을 입력하면 전입신고·확정일자 기한이 계산됩니다" };
        var c = doc.getElementById("mv-contract");
        if (c && c.value && c.value > d.value) {
          return { ok: false, msg: "계약일이 이사일보다 늦습니다. 날짜를 확인해 주세요" };
        }
        return { ok: true };
      }
    },
    electricity: {
      fn: function () {
        var v =
          (isVisible(doc.getElementById("elec-usage")) && valueOf(doc.getElementById("elec-usage"))) ||
          (isVisible(doc.getElementById("elec-area-m2")) && valueOf(doc.getElementById("elec-area-m2"))) ||
          (isVisible(doc.getElementById("elec-bill")) && valueOf(doc.getElementById("elec-bill"))) ||
          (isVisible(doc.getElementById("elec-watts")) && valueOf(doc.getElementById("elec-watts")));
        if (v > 0) return { ok: true };
        return { ok: false, msg: "사용량(kWh)을 입력하면 전기요금이 계산됩니다" };
      }
    },
    heating: {
      fn: function () {
        var v =
          (isVisible(doc.getElementById("heat-mj")) && valueOf(doc.getElementById("heat-mj"))) ||
          (isVisible(doc.getElementById("heat-m3")) && valueOf(doc.getElementById("heat-m3"))) ||
          (isVisible(doc.getElementById("heat-kwh")) && valueOf(doc.getElementById("heat-kwh"))) ||
          (isVisible(doc.getElementById("heat-area-m2")) && valueOf(doc.getElementById("heat-area-m2"))) ||
          (isVisible(doc.getElementById("heat-mcal")) && valueOf(doc.getElementById("heat-mcal")));
        if (v > 0) return { ok: true };
        return { ok: false, msg: "사용량(MJ·㎥·kWh)이나 평수를 입력하면 난방비가 계산됩니다" };
      }
    },
    salary: {
      fn: function () {
        var flow = doc.querySelector('[data-segment="salary-flow"]');
        var btn = flow && flow.querySelector('button[aria-pressed="true"]');
        var amount = doc.getElementById("salary-amount");
        var v = valueOf(amount);
        if (btn && btn.getAttribute("data-value") === "reverse") {
          if (!(v > 0)) return { ok: false, msg: "목표 월 실수령액을 입력하면 필요한 연봉을 계산합니다" };
          return { ok: true };
        }
        if (!(v > 0)) return { ok: false, msg: "연봉을 입력하면 월 실수령액이 계산됩니다" };
        return { ok: true };
      }
    },
    "min-wage": {
      fields: [["mw-rate", "시급"]],
      msg: "시급을 입력하면 월급과 주휴수당이 계산됩니다"
    },
    "overtime-pay": {
      fn: function () {
        var sal = isVisible(doc.getElementById("ot-salary")) && valueOf(doc.getElementById("ot-salary"));
        var hor = isVisible(doc.getElementById("ot-hourly")) && valueOf(doc.getElementById("ot-hourly"));
        if (sal > 0 || hor > 0) return { ok: true };
        return { ok: false, msg: "월급이나 시급을 입력하면 가산수당이 계산됩니다" };
      }
    },
    "card-deduction": {
      fields: [["cd-gross", "총급여"]],
      msg: "총급여를 입력하면 카드 소득공제액이 계산됩니다"
    },
    "sme-tax": {
      fields: [["sme-salary", "총급여"]],
      msg: "총급여를 입력하면 감면액이 계산됩니다"
    },
    "freelance-tax": {
      fields: [["ft-amount", "세전 수입"]],
      msg: "세전 수입을 입력하면 원천징수 후 실수령액이 계산됩니다"
    },
    "rent-tax": {
      fields: [["rent-rent", "월세"]],
      msg: "월세를 입력하면 세액공제와 소득공제를 비교합니다"
    },
    "deposit-interest": {
      fields: [["di-amount", "예금 원금"]],
      msg: "원금을 입력하면 세후 이자가 계산됩니다"
    },
    pension: {
      fn: function () {
        var b = valueOf(doc.getElementById("pn-b"));
        var birth = doc.getElementById("pn-birth");
        if (!(b > 0)) return { ok: false, msg: "월 소득(소득월액)을 입력하면 예상 연금액이 계산됩니다" };
        if (birth && !birth.value) return { ok: false, msg: "출생연도를 입력하면 수령 개시 나이가 계산됩니다" };
        return { ok: true };
      }
    },
    loan: {
      fields: [["loan-principal", "대출 원금"]],
      msg: "대출 원금을 입력하면 이자와 월 상환액이 계산됩니다"
    },
    "lease-check": {
      fn: function () {
        var dEl = doc.getElementById("lease-deposit");
        var mEl = doc.getElementById("lease-market");
        var oEl = doc.getElementById("lease-official");
        var d = valueOf(dEl);
        var m = valueOf(mEl);
        var o = valueOf(oEl);
        if ((d || 0) <= 0) return { ok: false, msg: "전세 보증금을 입력하면 위험도를 계산합니다" };
        var usingOfficial = oEl && !oEl.closest("[hidden]") && isVisible(oEl);
        if (usingOfficial) {
          if ((o || 0) <= 0) return { ok: false, msg: "공시가격을 입력해야 전세가율을 계산합니다" };
          return { ok: true };
        }
        if ((m || 0) <= 0) return { ok: false, msg: "주택 시세를 입력해야 전세가율을 계산합니다" };
        return { ok: true };
      }
    },
    pyeong: {
      fn: function () {
        var a = valueOf(doc.getElementById("py-sqm"));
        var b = valueOf(doc.getElementById("py-pyeong"));
        if (a > 0 || b > 0) return { ok: true };
        return { ok: false, msg: "면적(㎡)이나 평수를 입력하면 변환됩니다" };
      }
    },
    cheongyak: {
      fn: function () {
        var birth = doc.getElementById("ck-birth");
        var b = birth ? birth.value : "";
        var join = doc.getElementById("ck-join");
        if (!b) return { ok: false, msg: "생년월일을 입력하면 청약 가점이 계산됩니다" };
        if (join && !join.value) return { ok: false, msg: "청약통장 가입일을 입력하면 가점이 계산됩니다" };
        return { ok: true };
      }
    },
    "prepayment-fee": {
      fields: [["pf-amount", "중도상환금액"]],
      msg: "중도상환금액을 입력하면 수수료가 계산됩니다"
    },
    "broker-fee": {
      fields: [["bf-price", "거래금액"]],
      msg: "거래금액을 입력하면 중개보수가 계산됩니다"
    },
    "subscription-audit": {
      fn: function () {
        var rows = doc.querySelectorAll('#sa-list [data-row="1"] [data-k="amount"]');
        var any = false;
        for (var i = 0; i < rows.length; i += 1) {
          if (valueOf(rows[i]) > 0) any = true;
        }
        if (any) return { ok: true };
        return { ok: false, msg: "항목 금액을 넣으면 월·연 고정비가 계산됩니다" };
      }
    },
    "dutch-pay": {
      fn: function () {
        var names = doc.querySelectorAll("#dp-people input");
        if (names.length < 2) return { ok: false, msg: "참석자를 두 명 이상 넣으면 정산이 시작됩니다" };
        var rounds = doc.querySelectorAll("#dp-rounds input");
        var any = false;
        for (var i = 0; i < rounds.length; i += 1) {
          if (valueOf(rounds[i]) > 0) any = true;
        }
        if (any) return { ok: true };
        return { ok: false, msg: "차수별 결제액을 넣으면 1인 부담과 송금 목록이 계산됩니다" };
      }
    },
    "dday": {
      fn: function () {
        var b = doc.getElementById("dd-base");
        var t = doc.getElementById("dd-target");
        if (!b || !b.value) return { ok: false, msg: "기준일을 넣으면 D-day가 계산됩니다" };
        if (!t || !t.value) return { ok: false, msg: "목표일을 넣으면 남은 날과 근무일이 계산됩니다" };
        return { ok: true };
      }
    },
    "career": {
      fn: function () {
        var base = doc.getElementById("cr-base");
        if (!base || !base.value) return { ok: false, msg: "기준일을 넣으면 총 경력이 계산됩니다" };
        var hires = doc.querySelectorAll('#cr-list [data-row="1"] [data-k="hire"]');
        var any = false;
        for (var i = 0; i < hires.length; i += 1) {
          if (hires[i].value) any = true;
        }
        if (any) return { ok: true };
        return { ok: false, msg: "회사별 입사일을 넣으면 경력이 계산됩니다" };
      }
    },
    "unit-price": {
      fn: function () {
        var price = valueOf(doc.getElementById("up1-price"));
        var amount = valueOf(doc.getElementById("up1-amount"));
        if (price > 0 && amount > 0) return { ok: true };
        return { ok: false, msg: "가격과 용량을 입력하면 단위가격을 계산합니다" };
      }
    },
    transit: {
      fields: [["transit-rounds", "월 왕복 횟수"]],
      msg: "월 이용 횟수를 입력하면 K-패스·기후동행카드를 비교합니다"
    },
    "car-cost": {
      fn: function () {
        var ccEl = doc.getElementById("car-cc");
        var kmEl = doc.getElementById("car-km");
        var cc = valueOf(ccEl);
        var km = valueOf(kmEl);
        if (cc === null) {
          return { ok: false, msg: "배기량을 입력해 주세요. 전기·수소차는 0을 입력하면 자동차세가 0원으로 계산됩니다" };
        }
        if (km === null) return { ok: false, msg: "월 주행거리를 입력하면 연료비까지 계산됩니다" };
        return { ok: true };
      }
    },
    "amount-korean": {
      fields: [["ak-amount", "금액"]],
      msg: "금액을 입력하면 한글 표기로 바꿔 줍니다"
    },
    "text-counter": {
      fn: function () {
        var ta = doc.getElementById("tc-input") || doc.querySelector("[data-tc-input]");
        var t = ta ? String(ta.value || "") : "";
        if (t.trim() !== "") return { ok: true };
        return { ok: false, msg: "글을 붙여넣으면 글자수와 바이트가 계산됩니다" };
      }
    }
  };

  function check(slug) {
    var spec = SPEC[slug];
    if (!spec) return { ok: true };
    if (spec.fn) return spec.fn();
    var fields = (spec.fields || []).map(function (f) {
      return { el: doc.getElementById(f[0]), label: f[1], id: f[0] };
    });
    var negative = fields.some(function (f) {
      return f.el && f.el.getAttribute("data-k0-negative") === "1";
    });
    if (negative) return { ok: false, msg: "0원보다 큰 금액을 입력하면 계산됩니다" };
    var res = guard(fields);
    if (res.ok) {
      // 값이 있어도 0이면 계산 불가 (0원은 결과가 아니라 미입력)
      var zero = fields.some(function (f) {
        var v = valueOf(f.el);
        return v === null || v <= 0;
      });
      if (zero) return { ok: false, msg: spec.msg };
      return { ok: true };
    }
    return { ok: false, msg: spec.msg };
  }

  /** 빈 상태 판정·적용 (입력 이벤트 뒤 늦게 실행해 계산기 렌더를 덮는다) */
  function refresh(slug) {
    var s = slug || (doc.body && doc.body.getAttribute("data-slug")) || "";
    var spec = SPEC[s];
    if (!spec) return true;
    /* 통합 페이지에서 다른 탭을 보고 있으면, 본문 탭의 필수 입력 판정을 적용하지 않는다
       (예: 글자수 페이지의 '금액 한글' 탭 — 글자수 입력칸이 비어 있어도 결과가 나온다) */
    var mode = doc.body ? doc.body.getAttribute("data-page-mode") : "";
    if (mode && mode !== "__main") {
      setEmpty(false);
      return true;
    }
    var res = check(s);
    setEmpty(!res.ok, res.msg);
    return res.ok;
  }

  function initGuard() {
    var slug = doc.body && doc.body.getAttribute("data-slug");
    if (!slug || !SPEC[slug]) return;
    var timer = null;
    function schedule() {
      // 계산기 자체 렌더(보통 60~100ms 디바운스) 뒤에 덮어쓴다
      if (timer) root.clearTimeout(timer);
      timer = root.setTimeout(function () {
        refresh(slug);
      }, 150);
    }
    doc.addEventListener(
      "input",
      function (e) {
        if (e.target && e.target.closest && e.target.closest(".calc-col")) {
          var t = e.target;
          if (t.tagName === "INPUT" && t.type !== "checkbox" && t.type !== "radio") {
            // 페이지 스크립트가 '-'를 지우기 전에 음수 여부를 기억한다
            if (/^\s*-/.test(String(t.value || ""))) {
              t.setAttribute("data-k0-negative", "1");
            } else {
              t.removeAttribute("data-k0-negative");
            }
          }
          // 값이 유효해졌는지는 계산기 렌더가 끝난 뒤에 판정한다(깜빡임 방지)
          schedule();
          clampScan();
        }
      },
      true
    );
    doc.addEventListener(
      "change",
      function (e) {
        if (e.target && e.target.closest && e.target.closest(".calc-col")) schedule();
      },
      true
    );
    doc.addEventListener("click", function (e) {
      var t = e.target;
      if (t && t.closest && t.closest("[data-k0-demo]")) {
        e.preventDefault();
        restoreDemo();
        return;
      }
      /* 계산기 안의 버튼(예시 넣기·행 추가 등)이 값을 채우는 경우도 다시 판정한다 */
      if (t && t.closest && t.closest("[data-segment], .chip, [data-preset], .calc-col button, .calc-col [data-check]")) schedule();
    });
    // 첫 렌더(페이지 JS)까지 기다렸다가 한 번 더 확인
    root.setTimeout(function () {
      captureDemo();
      refresh(slug);
    }, 260);
    root.setTimeout(function () {
      refresh(slug);
    }, 900);
    /* 통합 페이지 탭 전환 — 돌아오면 본문 탭 기준으로 다시 판정한다 */
    doc.addEventListener("dotori:mode", function () {
      schedule();
    });
    refresh(slug);
    clampScan();
  }

  /* ---------------- 경계값 경고 문구 ---------------- */

  /* ---------------- 경계값 인라인 안내 ----------------
     계산기는 값을 상·하한으로 자르지만, 조용히 자르면 사용자는 자기 입력이
     그대로 반영된 줄 안다. input 의 min·max 를 읽어 필드 아래에 알린다. */
  function clampScan() {
    var nodes = doc.querySelectorAll('.calc-col input[type="number"]');
    for (var i = 0; i < nodes.length; i += 1) {
      var el = nodes[i];
      var host = el.closest ? el.closest(".field, label") : null;
      if (!host) continue;
      var note = host.querySelector(".field-clamp");
      var raw = String(el.value || "").replace(/,/g, "").trim();
      var msg = "";
      if (el.getAttribute("data-k0-negative") === "1") {
        msg = "음수는 계산에 반영되지 않습니다";
      } else if (raw !== "" && raw !== "-") {
        var v = Number(raw);
        var max = Number(el.getAttribute("max"));
        var min = Number(el.getAttribute("min"));
        if (isFinite(v)) {
          if (el.getAttribute("max") !== null && isFinite(max) && v > max) {
            msg = "최대 " + formatNum(max) + "까지만 반영됩니다";
          } else if (el.getAttribute("min") !== null && isFinite(min) && v < min) {
            msg = "최소 " + formatNum(min) + "부터 반영됩니다";
          }
        }
      }
      if (msg) {
        if (!note) {
          note = doc.createElement("span");
          note.className = "field-clamp";
          host.appendChild(note);
        }
        if (note.textContent !== msg) note.textContent = msg;
      } else if (note) {
        note.parentNode.removeChild(note);
      }
    }
  }

  /** 결과 카드 아래 인라인 경고(el: 컨테이너) */
  function warnInline(container, messages) {
    if (!container) return;
    var list = (messages || []).filter(Boolean);
    container.innerHTML = list
      .map(function (m) {
        return '<p class="k0-clamp"><span aria-hidden="true">!</span> ' + esc(m) + "</p>";
      })
      .join("");
  }

  root.DotoriKit = {
    read: read,
    hasValue: hasValue,
    valueOf: valueOf,
    num: num,
    finite: finite,
    guard: guard,
    why: why,
    esc: esc,
    setEmpty: setEmpty,
    clearOutputs: clearOutputs,
    isEmpty: isEmpty,
    refresh: refresh,
    restoreDemo: restoreDemo,
    warnInline: warnInline,
    clampScan: clampScan,
    SPEC: SPEC,
    formatNum: formatNum
  };

  if (doc) {
    if (doc.readyState === "loading") {
      doc.addEventListener("DOMContentLoaded", initGuard);
    } else {
      initGuard();
    }
  }
})(typeof window !== "undefined" ? window : this);
