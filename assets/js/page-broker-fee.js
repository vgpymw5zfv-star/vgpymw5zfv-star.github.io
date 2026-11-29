/* 부동산 중개보수(복비) 계산기 — 페이지 연결
   - 거래 종류(매매·전세·월세) · 물건 종류(주택·주거용 오피스텔·상가/토지)
   - 상한요율·한도액, 월세 거래금액 환산, 협의 요율, 부가세 10%
   코어: assets/js/broker-fee.js (window.DotoriBroker)
*/
(function () {
  "use strict";

  var B = window.DotoriBroker;
  var UI = window.DotoriUI;
  var C = window.DotoriCore;
  if (!B || !UI) return;

  function $id(id) {
    return document.getElementById(id);
  }

  function setText(el, value) {
    if (!el) return;
    var next = String(value);
    if (el.textContent !== next) el.textContent = next;
  }

  function won(n) {
    return C && C.won ? C.won(n) : Math.round(n).toLocaleString("ko-KR") + "원";
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-1000px";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error("copy failed"));
      } catch (err) {
        reject(err);
      }
    });
  }

  function flash(btn, text) {
    if (!btn) return;
    var label = btn.getAttribute("data-label") || btn.textContent;
    btn.setAttribute("data-label", label);
    btn.textContent = text;
    btn.classList.add("is-copied");
    window.clearTimeout(btn._timer);
    btn._timer = window.setTimeout(function () {
      btn.textContent = label;
      btn.classList.remove("is-copied");
    }, 1600);
  }

  function init() {
    var el = {
      deal: $id("bf-deal"),
      kind: $id("bf-kind"),
      price: $id("bf-price"),
      priceField: $id("bf-price-field"),
      deposit: $id("bf-deposit"),
      monthly: $id("bf-monthly"),
      rentFields: $id("bf-rent-fields"),
      custom: $id("bf-custom"),
      vat: $id("bf-vat"),
      fee: $id("bf-fee"),
      sub: $id("bf-sub"),
      amount: $id("bf-amount"),
      rate: $id("bf-rate"),
      cap: $id("bf-cap"),
      vatOut: $id("bf-vat-out"),
      total: $id("bf-total"),
      note: $id("bf-note"),
      warn: $id("bf-warn"),
      warnText: $id("bf-warn-text"),
      table: $id("bf-table"),
      text: $id("bf-text"),
      copy: $id("bf-copy"),
      status: $id("bf-status")
    };
    if (!el.price) return;

    var last = null;

    function dealValue() {
      var v = UI.segmentValue(el.deal);
      return v === "jeonse" || v === "wolse" ? v : "sale";
    }

    function kindValue() {
      var v = UI.segmentValue(el.kind);
      return v === "office" || v === "other" ? v : "house";
    }

    function paintFields() {
      var deal = dealValue();
      if (el.priceField) el.priceField.hidden = deal !== "sale";
      if (el.rentFields) el.rentFields.hidden = deal === "sale";
      if (el.monthly) {
        el.monthly.disabled = deal !== "wolse";
        var mField = el.monthly.closest(".field");
        if (mField) mField.style.opacity = deal === "wolse" ? "1" : "0.45";
      }
    }

    function options() {
      return {
        kind: kindValue(),
        deal: dealValue(),
        price: el.price ? el.price.value : 0,
        deposit: el.deposit ? el.deposit.value : 0,
        monthly: el.monthly ? el.monthly.value : 0,
        customRate: el.custom ? el.custom.value : "",
        vat: (UI.segmentValue(el.vat) || "general") !== "simple"
      };
    }

    function shortWon(n) {
      if (n >= 100000000) {
        var eok = n / 100000000;
        return (eok % 1 === 0 ? eok : eok.toFixed(1)) + "억";
      }
      if (n >= 10000) return n / 10000 + "만";
      return n.toLocaleString("ko-KR");
    }

    function paintTable(r) {
      if (!el.table) return;
      var t = B.TABLE;
      var rent = r.deal !== "sale";
      var rows;
      if (r.kind === "house") {
        var table = rent ? t.HOUSE_RENT : t.HOUSE_SALE;
        rows = table.map(function (row, i) {
          var prev = i === 0 ? 0 : table[i - 1].under;
          var label;
          if (row.under === Infinity) label = shortWon(prev) + " 원 이상";
          else if (prev === 0) label = shortWon(row.under) + " 원 미만";
          else label = shortWon(prev) + " ~ " + shortWon(row.under) + " 원 미만";
          return {
            head: label,
            on: Math.abs(row.rate - r.tableRate) < 1e-9,
            labels: ["상한요율", "한도액"],
            cells: [(row.rate * 100).toFixed(1) + "%", row.cap ? won(row.cap) : "없음"]
          };
        });
      } else if (r.kind === "office") {
        rows = [
          { head: "매매·교환", on: !rent, labels: ["상한요율", "한도액"], cells: ["0.5%", "없음"] },
          { head: "임대차(전세·월세)", on: rent, labels: ["상한요율", "한도액"], cells: ["0.4%", "없음"] }
        ];
      } else {
        rows = [
          {
            head: "주택 외 전부",
            on: true,
            labels: ["상한요율", "한도액"],
            cells: ["0.9% 이내 협의", "없음"]
          }
        ];
      }
      var body = el.table.querySelector("tbody");
      if (!body) return;
      body.innerHTML = rows
        .map(function (row) {
          return (
            "<tr" + (row.on ? ' class="is-best"' : "") + ">" +
            '<th scope="row">' + row.head + "</th>" +
            row.cells
              .map(function (c, i) {
                return '<td data-label="' + (row.labels[i] || "") + '">' + c + "</td>";
              })
              .join("") +
            "</tr>"
          );
        })
        .join("");
    }

    function paint() {
      paintFields();
      var r = B.calc(options());
      last = r;

      setText(el.fee, won(r.fee));
      setText(
        el.sub,
        r.kindLabel + " " + r.dealLabel + " · 거래금액 " + won(r.amount)
      );
      setText(el.amount, won(r.amount));
      setText(
        el.rate,
        r.appliedRatePct + "%" + (r.customRate !== null && !r.overRate ? " (협의)" : " (상한)")
      );
      setText(el.cap, r.cap ? won(r.cap) : "없음");
      setText(el.vatOut, r.vat > 0 ? won(r.vat) : "없음");
      setText(el.total, won(r.total));

      if (el.note) {
        var parts = [];
        if (r.amountMethod === "monthly100") {
          parts.push("월세는 보증금 + 월차임 × 100을 거래금액으로 봅니다(환산 " + won(r.amount) + ").");
        } else if (r.amountMethod === "monthly70") {
          parts.push(
            "월세×100으로 계산한 " + won(r.amountFirst) + "이 5천만 원 미만이라, 보증금 + 월차임 × 70으로 다시 계산했습니다."
          );
        }
        if (r.capped) parts.push("요율로 계산한 금액이 한도액 " + won(r.cap) + "을 넘어 한도액까지만 적용했습니다.");
        parts.push("상한요율은 시·도 조례와 중개사무소 게시 요율표에서 확인하고, 이 금액 안에서 협의해 정합니다.");
        el.note.textContent = parts.join(" ");
      }

      if (el.warn) {
        var showWarn = r.overRate;
        el.warn.hidden = !showWarn;
        if (showWarn && el.warnText) {
          setText(
            el.warnText,
            "입력한 요율 " + r.customRate + "%는 이 구간 상한요율 " + r.tableRatePct +
              "%보다 높습니다. 상한을 넘겨 받는 것은 공인중개사법 위반이므로 상한액 " + won(r.limitFee) + "으로 계산했습니다."
          );
        }
      }

      paintTable(r);
      if (el.text) el.text.value = B.summary(r);
    }

    UI.onInput([el.price, el.deposit, el.monthly, el.custom], paint);

    /* 금액 칸은 입력을 마쳤을 때 세 자리 쉼표로 정리 (계산은 숫자만 추려서) */
    [el.price, el.deposit, el.monthly].forEach(function (input) {
      if (!input) return;
      input.addEventListener("change", function () {
        var raw = String(input.value || "").replace(/[^0-9]/g, "");
        if (raw === "") {
          paint();
          return;
        }
        input.value = Number(raw).toLocaleString("ko-KR");
        paint();
      });
    });
    if (el.deal) UI.bindSegment(el.deal, paint);
    if (el.kind) UI.bindSegment(el.kind, paint);
    if (el.vat) UI.bindSegment(el.vat, paint);

    if (el.copy) {
      el.copy.setAttribute("data-label", el.copy.textContent);
      el.copy.addEventListener("click", function () {
        if (!last) return;
        copyText(B.summary(last)).then(
          function () {
            flash(el.copy, "복사 완료 ✓");
            if (el.status) el.status.textContent = "계산 요약을 클립보드에 복사했습니다.";
          },
          function () {
            flash(el.copy, "복사 실패");
            if (el.status) el.status.textContent = "복사하지 못했습니다. 화면의 숫자를 직접 옮겨 주세요.";
          }
        );
      });
    }

    paint();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
