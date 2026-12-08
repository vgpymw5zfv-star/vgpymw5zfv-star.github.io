/* 파일 전송·다운로드 시간 계산기 — 페이지 연결
   - 파일 크기(MB·GB·TB) × 8 ÷ 회선 속도 ÷ 실제 속도 비율
   - Mbps ↔ MB/s, 용량 기준(1,024 / 1,000), 목표 시간 역산
   - 회선 속도별 표, 요약 복사
   코어: assets/js/transfer-time.js (window.DotoriTransfer)
*/
(function () {
  "use strict";

  var T = window.DotoriTransfer;
  var UI = window.DotoriUI;
  if (!T || !UI) return;

  var SPEEDS = [
    ["100 Mbps", 100],
    ["500 Mbps", 500],
    ["1 Gbps", 1000],
    ["2.5 Gbps", 2500],
    ["5 Gbps", 5000]
  ];

  function $id(id) {
    return document.getElementById(id);
  }

  function setText(el, value) {
    if (!el) return;
    var next = String(value);
    if (el.textContent !== next) el.textContent = next;
  }

  function init() {
    var el = {
      size: $id("tt-size"),
      sizeUnit: $id("tt-size-unit"),
      basis: $id("tt-basis"),
      speed: $id("tt-speed"),
      speedUnit: $id("tt-speed-unit"),
      eff: $id("tt-eff"),
      target: $id("tt-target"),
      up: $id("tt-up"),
      upRow: $id("tt-up-row"),
      upOut: $id("tt-up-out"),
      time: $id("tt-time"),
      sub: $id("tt-sub"),
      effMbs: $id("tt-eff-mbs"),
      maxMbs: $id("tt-max-mbs"),
      ideal: $id("tt-ideal"),
      over: $id("tt-over"),
      permin: $id("tt-permin"),
      targetOut: $id("tt-target-out"),
      bytes: $id("tt-bytes"),
      note: $id("tt-note"),
      table: $id("tt-speeds")
    };
    if (!el.size) return;

    function basisValue() {
      return UI.segmentValue(el.basis) === "dec" ? false : true;
    }

    function options() {
      return {
        size: el.size.value,
        sizeUnit: el.sizeUnit ? el.sizeUnit.value : "gb",
        binary: basisValue(),
        speed: el.speed ? el.speed.value : 100,
        speedUnit: el.speedUnit ? el.speedUnit.value : "mbps",
        efficiency: el.eff ? el.eff.value : 90,
        targetMin: el.target ? el.target.value : 10
      };
    }

    function sizeUnitLabel() {
      var u = (el.sizeUnit ? el.sizeUnit.value : "gb").toUpperCase();
      return u === "KB" ? "KB" : u;
    }

    function speedUnitLabel() {
      var v = el.speedUnit ? el.speedUnit.value : "mbps";
      if (v === "mbs") return "MB/s";
      if (v === "gbs") return "GB/s";
      if (v === "gbps") return "Gbps";
      if (v === "kbps") return "Kbps";
      return "Mbps";
    }

    function paintTable(base) {
      if (!el.table) return;
      var body = el.table.querySelector("tbody");
      if (!body) return;

      if (!base) {
        body.innerHTML = SPEEDS.map(function (s) {
          return (
            "<tr><th scope=\"row\">" + s[0] + "</th>" +
            '<td data-label="실효 속도">—</td>' +
            '<td data-label="전송 시간">—</td></tr>'
          );
        }).join("");
        return;
      }

      body.innerHTML = SPEEDS.map(function (s) {
        var r = T.compute({
          size: base.sizeValue,
          sizeUnit: base.sizeUnit,
          binary: base.binary,
          speed: s[1],
          speedUnit: "mbps",
          efficiency: base.eff,
          targetMin: base.targetMin
        });
        var rowOn = s[1] === base.speedMbps ? ' class="is-best"' : "";
        return (
          "<tr" + rowOn + "><th scope=\"row\">" + s[0] + "</th>" +
          '<td data-label="실효 속도">' + (r ? T.speedLabel(r.effMBs) : "—") + "</td>" +
          '<td data-label="전송 시간">' + (r ? T.duration(r.realSec) : "—") + "</td></tr>"
        );
      }).join("");
    }

    function update() {
      var o = options();
      var r = T.compute(o);

      /* 표에 쓰려면 숫자로 읽은 크기·속도·효율이 필요하다 */
      var sizeValue = T.toNumber(o.size);
      var speedMbps = null;
      if (o.speedUnit === "gbps") speedMbps = T.toNumber(o.speed) * 1000;
      else if (o.speedUnit === "mbs") speedMbps = T.toNumber(o.speed) * 8;
      else if (o.speedUnit === "gbs") speedMbps = T.toNumber(o.speed) * 8000;
      else if (o.speedUnit === "kbps") speedMbps = T.toNumber(o.speed) / 1000;
      else speedMbps = T.toNumber(o.speed);

      paintTable(
        r && sizeValue > 0 && speedMbps > 0
          ? {
              sizeValue: sizeValue,
              sizeUnit: o.sizeUnit,
              binary: o.binary,
              eff: Math.min(Math.max(T.toNumber(o.efficiency) || 90, 10), 100),
              targetMin: r.targetMin,
              speedMbps: Math.round(speedMbps)
            }
          : null
      );

      if (!r) {
        setText(el.time, "—");
        setText(el.sub, "파일 크기와 회선 속도를 넣으면 시간이 나옵니다");
        [el.effMbs, el.maxMbs, el.ideal, el.over, el.permin, el.targetOut, el.bytes].forEach(function (node) {
          setText(node, "—");
        });
        setText(el.note, "파일 크기와 회선 속도가 0보다 커야 계산합니다.");
        return;
      }

      var basisText = o.binary ? "1GB=1,024MB 기준" : "1GB=1,000MB 기준";
      setText(el.time, T.duration(r.realSec));
      setText(
        el.sub,
        (el.speed ? el.speed.value : "") + " " + speedUnitLabel() + " · 실제 " + Math.round(r.efficiency * 100) + "% · " + basisText
      );
      setText(el.effMbs, T.speedLabel(r.effMBs) + " (" + T.comma(r.effMbps) + " Mbps)");
      setText(el.maxMbs, T.speedLabel(r.maxMBs));
      setText(el.ideal, T.duration(r.idealSec));
      setText(
        el.over,
        r.overheadSec >= 0.5
          ? "+" + T.duration(r.overheadSec) + " (" + Math.round((1 - r.efficiency) * 100) + "% 손실)"
          : "거의 없음"
      );
      setText(el.permin, T.sizeLabel(r.perMinuteBytes));
      setText(el.targetOut, r.targetMbps ? T.comma(r.targetMbps) + " Mbps" : "—");
      setText(el.bytes, T.sizeLabel(r.bytes) + " (" + T.comma(r.bytes) + " B)");
      setText(
        el.note,
        "파일 " + (el.size ? el.size.value : "") + " " + sizeUnitLabel() + "(" + T.comma(r.bytes) + "B) × 8비트 ÷ (" +
          (el.speed ? el.speed.value : "") + " " + speedUnitLabel() + " × " +
          Math.round(r.efficiency * 100) + "%) = " + Math.round(r.realSec * 10) / 10 + "초"
      );
    }

    /* 업로드 속도를 따로 넣으면 '올려보낼 때' 시간을 한 줄 더 보여 준다 */
    function paintUpload() {
      if (!el.upRow || !el.upOut) return;
      var up = T.toNumber(el.up ? el.up.value : null);
      if (!up || up <= 0) {
        el.upRow.hidden = true;
        return;
      }
      var o = options();
      var r = T.compute({
        size: o.size,
        sizeUnit: o.sizeUnit,
        binary: o.binary,
        speed: up,
        speedUnit: "mbps",
        efficiency: o.efficiency,
        targetMin: o.targetMin
      });
      el.upRow.hidden = !r;
      if (r) setText(el.upOut, T.duration(r.realSec) + " · " + T.speedLabel(r.effMBs) + " 실효");
    }

    var baseUpdate = update;
    update = function () {
      baseUpdate();
      paintUpload();
    };

    UI.onInput([el.size, el.sizeUnit, el.speed, el.speedUnit, el.eff, el.target, el.up], update, 40);
    if (el.basis) el.basis.addEventListener("click", update);
    update();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
