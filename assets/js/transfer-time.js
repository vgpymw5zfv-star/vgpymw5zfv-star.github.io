/* ==========================================================================
   도토리랩 — 파일 전송 시간 계산 코어
   - 파일 크기 × 8 ÷ 회선 속도(bit/s) ÷ 실제 속도 비율
   - 용량 기준(1GB=1,024MB / 1,000MB)과 속도 단위(Mbps·Gbps·MB/s) 구분
   - DOM 의존 없음 → Node 테스트에서 require() 로 그대로 쓸 수 있다.
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) root.DotoriTransfer = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* 파일 크기 단위(바이트). bin = 컴퓨터 표시(1,024배), dec = 규격 표기(1,000배) */
  var SIZE_UNITS = {
    kb: { bin: 1024, dec: 1000 },
    mb: { bin: 1048576, dec: 1000000 },
    gb: { bin: 1073741824, dec: 1000000000 },
    tb: { bin: 1099511627776, dec: 1000000000000 }
  };

  /* 회선 속도 단위(초당 비트). 소문자 b는 비트, 대문자 B(바이트)는 8배 */
  var SPEED_UNITS = {
    kbps: 1e3,
    mbps: 1e6,
    gbps: 1e9,
    mbs: 8e6,
    gbs: 8e9
  };

  function toNumber(value) {
    if (typeof value === "number") return isFinite(value) ? value : null;
    if (typeof value !== "string") return null;
    var cleaned = value.replace(/[,\s]/g, "");
    if (cleaned === "" || cleaned === "-" || cleaned === ".") return null;
    var n = Number(cleaned);
    return isFinite(n) ? n : null;
  }

  function sizeBytes(size, unit, binary) {
    var u = SIZE_UNITS[unit] || SIZE_UNITS.mb;
    return size * (binary ? u.bin : u.dec);
  }

  function speedBits(speed, unit) {
    return speed * (SPEED_UNITS[unit] || SPEED_UNITS.mbps);
  }

  /**
   * @param {Object} o { size, sizeUnit, binary, speed, speedUnit, efficiency, targetMin }
   * @returns {Object|null} 값이 비었거나 0 이하면 null (화면은 '—')
   */
  function compute(o) {
    o = o || {};
    var size = toNumber(o.size);
    var speed = toNumber(o.speed);
    if (size === null || speed === null) return null;
    if (size <= 0 || speed <= 0) return null;

    var eff = toNumber(o.efficiency);
    if (eff === null) eff = 90;
    eff = Math.min(Math.max(eff, 10), 100) / 100;

    var targetMin = toNumber(o.targetMin);
    var bytes = sizeBytes(size, o.sizeUnit, !!o.binary);
    var rate = speedBits(speed, o.speedUnit);
    var idealSec = (bytes * 8) / rate;
    var realSec = idealSec / eff;
    var effBps = rate * eff;

    return {
      bytes: bytes,
      bits: bytes * 8,
      rate: rate,
      effRate: effBps,
      effMBs: effBps / 8 / 1e6,
      maxMBs: rate / 8 / 1e6,
      effMbps: effBps / 1e6,
      idealSec: idealSec,
      realSec: realSec,
      overheadSec: realSec - idealSec,
      perMinuteBytes: (effBps / 8) * 60,
      targetMin: targetMin && targetMin > 0 ? targetMin : null,
      targetMbps:
        targetMin && targetMin > 0 ? (bytes * 8) / (targetMin * 60) / 1e6 : null,
      efficiency: eff
    };
  }

  /** 1,234,567 */
  function comma(n) {
    if (typeof n !== "number" || !isFinite(n)) return "—";
    return Math.round(n).toLocaleString("ko-KR");
  }

  /** 초 → "1분 29초" / "2시간 28분" / "1초 미만" / "—" */
  function duration(sec) {
    if (typeof sec !== "number" || !isFinite(sec) || sec < 0) return "—";
    if (sec === 0) return "0초";
    if (sec < 1) return "1초 미만";
    var s = Math.round(sec);
    if (s < 60) return s + "초";
    if (s < 3600) {
      var m1 = Math.floor(s / 60);
      var r1 = s % 60;
      return r1 ? m1 + "분 " + r1 + "초" : m1 + "분";
    }
    if (s < 86400) {
      var h = Math.floor(s / 3600);
      var m2 = Math.round((s % 3600) / 60);
      if (m2 === 60) {
        h += 1;
        m2 = 0;
      }
      return m2 ? h + "시간 " + m2 + "분" : h + "시간";
    }
    var d = Math.floor(s / 86400);
    var h2 = Math.round((s % 86400) / 3600);
    if (h2 === 24) {
      d += 1;
      h2 = 0;
    }
    return h2 ? d + "일 " + h2 + "시간" : d + "일";
  }

  /** 바이트 → "11.3 MB" */
  function sizeLabel(bytes) {
    if (typeof bytes !== "number" || !isFinite(bytes) || bytes <= 0) return "—";
    var units = [
      ["TB", 1e12],
      ["GB", 1e9],
      ["MB", 1e6],
      ["KB", 1e3]
    ];
    for (var i = 0; i < units.length; i += 1) {
      if (bytes >= units[i][1]) {
        var v = bytes / units[i][1];
        return (v >= 100 ? Math.round(v) : v.toFixed(v >= 10 ? 0 : 1)) + " " + units[i][0];
      }
    }
    return comma(bytes) + " B";
  }

  /** MB/s 값 → "11.3 MB/s" */
  function speedLabel(mbs) {
    if (typeof mbs !== "number" || !isFinite(mbs) || mbs <= 0) return "—";
    if (mbs >= 1000) return (mbs / 1000).toFixed(2) + " GB/s";
    if (mbs >= 10) return Math.round(mbs * 10) / 10 + " MB/s";
    return mbs.toFixed(1) + " MB/s";
  }

  return {
    SIZE_UNITS: SIZE_UNITS,
    SPEED_UNITS: SPEED_UNITS,
    toNumber: toNumber,
    sizeBytes: sizeBytes,
    speedBits: speedBits,
    compute: compute,
    duration: duration,
    sizeLabel: sizeLabel,
    speedLabel: speedLabel,
    comma: comma
  };
});
