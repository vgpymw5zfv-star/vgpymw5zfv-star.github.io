/* ==========================================================================
   도토리랩 — K3 인라인 SVG 차트 (공통)
   - 막대 · 누적 막대 · 도넛 · 라인(손익분기) 네 가지
   - viewBox 폭을 컨테이너 실측 폭에 맞춰 1:1로 그린다 → 360px 화면에서도 글자가 줄지 않는다
   - role="img" + aria-label, 같은 데이터의 sr-only 표를 함께 둔다
   - prefers-reduced-motion 이면 전환을 끈다
   ========================================================================== */
(function (root) {
  "use strict";

  var doc = root.document;
  var NS = "http://www.w3.org/2000/svg";

  var TONE = {
    blue: "#3182f6",
    sky: "#a8c8f7",
    pale: "#d3e3f9",
    mint: "#00a86b",
    amber: "#f59f00",
    red: "#f04452",
    grey: "#c9d1da"
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function comma(n) {
    var v = typeof n === "number" && isFinite(n) ? n : 0;
    return Math.round(v).toLocaleString("ko-KR");
  }

  function won(n) {
    return comma(n) + "원";
  }

  function wonShort(n) {
    if (!isFinite(n)) return "—";
    var abs = Math.abs(n);
    if (abs >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, "") + "억";
    if (abs >= 10000) return Math.round(n / 10000).toLocaleString("ko-KR") + "만";
    return comma(n);
  }

  /* 라벨이 막대 영역을 침범하지 않도록 글자 수로 줄인다 (한글 기준 1자 ≈ 11px) */
  function fitText(text, maxPx, fontPx) {
    var per = (fontPx || 11.5) * 0.98;
    var max = Math.max(2, Math.floor(maxPx / per));
    var t = String(text == null ? "" : text);
    if (t.length <= max) return t;
    return t.slice(0, max - 1) + "…";
  }

  function widthOf(host, min, max) {
    var w = host && host.clientWidth ? host.clientWidth : 0;
    if (!w) w = 600;
    return Math.max(min || 280, Math.min(max || 1100, Math.round(w)));
  }

  function svgOpen(w, h, label) {
    return (
      '<svg viewBox="0 0 ' +
      w +
      " " +
      h +
      '" width="100%" height="' +
      h +
      '" role="img" aria-label="' +
      esc(label) +
      '" preserveAspectRatio="xMidYMid meet">'
    );
  }

  function srTable(caption, head, rows) {
    var h =
      '<table class="sr-only"><caption>' +
      esc(caption) +
      "</caption><thead><tr>" +
      head.map(function (x) {
        return "<th>" + esc(x) + "</th>";
      }).join("") +
      "</tr></thead><tbody>";
    rows.forEach(function (r) {
      h += "<tr>" + r.map(function (c) {
        return "<td>" + esc(c) + "</td>";
      }).join("") + "</tr>";
    });
    return h + "</tbody></table>";
  }

  function caption(text) {
    return text ? '<figcaption class="viz__caption">' + esc(text) + "</figcaption>" : "";
  }

  /* ---------------- 가로 막대 ---------------- */

  function renderBars(host, spec) {
    var w = widthOf(host);
    var rows = (spec.rows || []).slice(0, 8);
    if (!rows.length) return "";
    var labelW = Math.min(spec.labelWidth || 104, Math.round(w * 0.3));
    var barX = labelW + 8;
    var valueW = 66;
    var barMax = Math.max(40, w - barX - valueW - 6);
    var rowH = spec.rowHeight || 30;
    var top = 10;
    var h = top * 2 + rows.length * rowH;

    var max = spec.max;
    if (!(max > 0)) {
      max = 0;
      rows.forEach(function (r) {
        max = Math.max(max, Math.abs(r.value || 0));
      });
    }
    if (!(max > 0)) max = 1;

    var out = svgOpen(w, h, spec.caption || "막대 차트");
    rows.forEach(function (r, i) {
      var y = top + i * rowH;
      var bh = Math.min(18, rowH - 12);
      var bw = Math.max(r.value > 0 ? 3 : 0, (Math.min(Math.abs(r.value || 0), max) / max) * barMax);
      var color = TONE[r.tone] || TONE.blue;
      out +=
        '<text x="0" y="' + (y + bh / 2 + 4) + '" font-size="11.5" fill="#4e5968" ' +
        'font-weight="600">' + esc(fitText(r.label, labelW, 11.5)) + "</text>";
      out +=
        '<rect x="' + barX + '" y="' + y + '" width="' + barMax + '" height="' + bh +
        '" rx="' + bh / 2 + '" fill="#f2f4f6"/>';
      if (bw > 0) {
        out +=
          '<rect x="' + barX + '" y="' + y + '" width="' + bw.toFixed(1) + '" height="' + bh +
          '" rx="' + bh / 2 + '" fill="' + color + '"/>';
      }
      out +=
        '<text x="' + (w - 2) + '" y="' + (y + bh / 2 + 4) + '" font-size="11.5" fill="#191f28" ' +
        'font-weight="700" text-anchor="end">' + esc(r.text || wonShort(r.value)) + "</text>";
    });
    out += "</svg>";
    out += srTable(spec.caption || "막대 차트", ["항목", "값"], rows.map(function (r) {
      return [r.label, r.text || wonShort(r.value)];
    }));
    return out + caption(spec.note);
  }

  /* ---------------- 누적 막대 (구성) ---------------- */

  function renderStack(host, spec) {
    var w = widthOf(host, 280, 660);
    var segs = (spec.segments || []).filter(function (s) {
      return s.value > 0;
    });
    if (!segs.length) return "";
    var h = 78;
    var barY = 12;
    var barH = 26;
    var total = segs.reduce(function (a, s) {
      return a + s.value;
    }, 0);
    var out = svgOpen(w, h, spec.caption || "구성 비율 차트");
    var x = 0;
    segs.forEach(function (s, i) {
      var sw = (s.value / total) * w;
      if (i === segs.length - 1) sw = w - x;
      var color = TONE[s.tone] || TONE.blue;
      out +=
        '<rect x="' + x.toFixed(1) + '" y="' + barY + '" width="' + Math.max(1, sw.toFixed(1)) +
        '" height="' + barH + '" rx="' + (i === 0 || i === segs.length - 1 ? 6 : 0) + '" fill="' + color + '"/>';
      x += sw;
    });
    // 범례 (2줄까지)
    var lx = 0;
    var ly = barY + barH + 22;
    segs.forEach(function (s) {
      var label = s.label + " " + Math.round((s.value / total) * 100) + "%";
      var est = label.length * 8.2 + 22;
      if (lx + est > w) {
        lx = 0;
        ly += 20;
      }
      out += '<rect x="' + lx + '" y="' + (ly - 8) + '" width="8" height="8" rx="2" fill="' +
        (TONE[s.tone] || TONE.blue) + '"/>';
      out += '<text x="' + (lx + 12) + '" y="' + ly + '" font-size="11" fill="#4e5968">' +
        esc(label) + "</text>";
      lx += est;
    });
    out += "</svg>";
    out += srTable(spec.caption || "구성 비율", ["항목", "값"], segs.map(function (s) {
      return [s.label, s.text || wonShort(s.value)];
    }));
    return out + caption(spec.note);
  }

  /* ---------------- 도넛 ---------------- */

  function renderDonut(host, spec) {
    var w = widthOf(host, 200, 220);
    var size = Math.min(150, w * 0.72);
    var h = size + 22;
    var cx = w / 2;
    var cy = size / 2 + 8;
    var r = size / 2 - 10;
    var sw = 15;
    var ratio = spec.max > 0 ? Math.max(0, Math.min(1, spec.value / spec.max)) : 0;
    var c = 2 * Math.PI * r;
    var out = svgOpen(w, h, spec.caption || "진행률 차트");
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#f2f4f6" stroke-width="' + sw + '"/>';
    if (ratio > 0) {
      out +=
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' +
        (TONE[spec.tone] || TONE.blue) + '" stroke-width="' + sw + '" stroke-linecap="round" ' +
        'stroke-dasharray="' + (c * ratio).toFixed(1) + ' ' + c.toFixed(1) + '" ' +
        'transform="rotate(-90 ' + cx + " " + cy + ')"/>';
    }
    out += '<text x="' + cx + '" y="' + (cy - 2) + '" font-size="23" font-weight="800" fill="#191f28" ' +
      'text-anchor="middle">' + esc(spec.center || Math.round(ratio * 100) + "%") + "</text>";
    if (spec.sub) {
      out += '<text x="' + cx + '" y="' + (cy + 18) + '" font-size="11.5" fill="#8b95a1" ' +
        'text-anchor="middle">' + esc(spec.sub) + "</text>";
    }
    out += "</svg>";
    out += srTable(spec.caption || "진행률", ["값"], [[esc(spec.center || Math.round(ratio * 100) + "%")]]);
    return out + caption(spec.note);
  }

  /* ---------------- 라인 (손익분기) ---------------- */

  function renderLine(host, spec) {
    var w = widthOf(host, 280, 660);
    var h = spec.height || 210;
    var padT = 18;
    var padB = 46;
    var series = (spec.series || []).filter(function (s) {
      return s.points && s.points.length;
    });
    if (!series.length) return "";
    var n = series[0].points.length;
    var maxY = spec.yMax;
    if (!(maxY > 0)) {
      maxY = 0;
      series.forEach(function (s) {
        s.points.forEach(function (p) {
          if (p.y > maxY) maxY = p.y;
        });
      });
    }
    if (!(maxY > 0)) maxY = 1;
    maxY = maxY * 1.08;
    var minY = 0;
    if (spec.yMin === "auto") {
      var mn = Infinity;
      series.forEach(function (s) {
        s.points.forEach(function (p) {
          mn = Math.min(mn, p.y);
        });
      });
      minY = mn < 0 ? mn * 1.1 : 0;
    }
    var spanY = maxY - minY || 1;
    /* y축 눈금 글자가 왼쪽으로 잘리지 않게 글자 폭에 맞춰 여백을 잡는다 */
    var yFmt = function (v) {
      return spec.yFormat ? spec.yFormat(v) : wonShort(v);
    };
    var yLabelMax = 0;
    for (var gi = 0; gi <= 2; gi += 1) {
      yLabelMax = Math.max(yLabelMax, String(yFmt(minY + (spanY * gi) / 2)).length);
    }
    var padL = Math.max(40, Math.round(yLabelMax * 6.2) + 12);
    /* 마지막 점 값은 점 오른쪽 여백에 적으므로 그만큼 오른쪽 여백을 확보한다 */
    var lastLabel = "";
    var lastSeries = series[series.length - 1];
    if (lastSeries && lastSeries.points.length) {
      lastLabel = String(yFmt(lastSeries.points[lastSeries.points.length - 1].y));
    }
    var labelW = 0;
    for (var li = 0; li < lastLabel.length; li += 1) {
      var ch = lastLabel.charAt(li);
      labelW += /[\uAC00-\uD7A3]/.test(ch) ? 11 : ch === "," ? 3.4 : ch === "-" || ch === "\u2212" ? 4.6 : 6.2;
    }
    var padR = Math.max(12, Math.ceil(labelW) + 14);
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;

    function px(i) {
      return padL + (n <= 1 ? plotW / 2 : (plotW * i) / (n - 1));
    }
    function py(v) {
      return padT + plotH - ((v - minY) / spanY) * plotH;
    }

    var out = svgOpen(w, h, spec.caption || "라인 차트");
    // 가로 눈금 3개
    for (var g = 0; g <= 2; g += 1) {
      var gv = minY + (spanY * g) / 2;
      var gy = py(gv);
      out += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (w - padR) + '" y2="' +
        gy.toFixed(1) + '" stroke="#f1f3f5" stroke-width="1"/>';
      out += '<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" font-size="10" fill="#8b95a1" ' +
        'text-anchor="end">' + esc(yFmt(gv)) + "</text>";
    }
    // 0선
    if (minY < 0) {
      out += '<line x1="' + padL + '" y1="' + py(0).toFixed(1) + '" x2="' + (w - padR) + '" y2="' +
        py(0).toFixed(1) + '" stroke="#c9d1da" stroke-width="1" stroke-dasharray="4 3"/>';
    }
    // 세로 안내선 (손익분기)
    if (spec.marker && typeof spec.marker.index === "number") {
      var mx = px(spec.marker.index);
      out += '<line x1="' + mx.toFixed(1) + '" y1="' + padT + '" x2="' + mx.toFixed(1) + '" y2="' +
        (padT + plotH) + '" stroke="#f59f00" stroke-width="1.4" stroke-dasharray="4 3"/>';
    }
    series.forEach(function (s) {
      var d = "";
      s.points.forEach(function (p, i) {
        d += (i === 0 ? "M" : "L") + px(i).toFixed(1) + " " + py(p.y).toFixed(1) + " ";
      });
      out += '<path d="' + d.trim() + '" fill="none" stroke="' + (TONE[s.tone] || TONE.blue) +
        '" stroke-width="' + (s.weight || 2.2) + '" stroke-linejoin="round" stroke-linecap="round"' +
        (s.dash ? ' stroke-dasharray="5 4"' : "") + "/>";
      s.points.forEach(function (p, i) {
        if (s.dots === false) return;
        out += '<circle cx="' + px(i).toFixed(1) + '" cy="' + py(p.y).toFixed(1) + '" r="' +
          (s.dotSize || 2.8) + '" fill="#fff" stroke="' + (TONE[s.tone] || TONE.blue) + '" stroke-width="1.8"/>';
      });
    });
    // x 눈금
    var ticks = spec.xTicks || [];
    ticks.forEach(function (t) {
      var idx = typeof t.index === "number" ? t.index : 0;
      var anchor = idx === 0 ? "start" : idx === n - 1 ? "end" : "middle";
      out += '<text x="' + px(idx).toFixed(1) + '" y="' + (padT + plotH + 16) + '" font-size="10" ' +
        'fill="#8b95a1" text-anchor="' + anchor + '">' + esc(t.label) + "</text>";
    });
    // 점 위 값 (첫·마지막·마커) — 가까운 점끼리 겹치지 않게 고른다
    if (spec.labels !== false) {
      var show = {};
      if (n > 0) show[n - 1] = true;
      var mi = spec.marker && typeof spec.marker.index === "number" ? spec.marker.index : -1;
      if (mi >= 0 && mi < n) show[mi] = true;
      if (n > 2) show[0] = true;
      /* 서로 2칸 이내면 겹치므로 마커·마지막을 남기고 첫점 라벨을 뺀다 */
      if (mi >= 0 && mi <= 1) delete show[0];
      if (mi >= 0 && mi >= n - 2 && mi !== n - 1) delete show[mi];
      var drawnY = {}; /* 같은 x에서 이미 적은 라벨의 y — 두 계열 값이 겹쳐 읽히지 않게 */
      series.forEach(function (s) {
        Object.keys(show).forEach(function (k) {
          var i = Number(k);
          if (i < 0) return;
          var p = s.points[i];
          if (!p) return;
          var pyv = py(p.y);
          if (drawnY[i] && Math.abs(drawnY[i] - pyv) < 12) return;
          drawnY[i] = pyv;
          var lx = px(i);
          var ly = pyv - 8;
          var anchor = "middle";
          if (i === n - 1) {
            /* 마지막 점은 선과 겹치지 않게 점 오른쪽 빈 여백에 적는다 */
            anchor = "start";
            lx = px(i) + 7;
            ly = pyv + 4;
          } else if (i === 0) {
            anchor = "start";
            /* 위쪽 끝에 붙은 첫 점 라벨은 y축 눈금과 부딪히므로 생략 */
            if (pyv - 8 < padT + 4) return;
          }
          out += '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" font-size="10.5" ' +
            'font-weight="700" fill="' + (TONE[s.tone] || TONE.blue) + '" text-anchor="' + anchor + '">' +
            esc(spec.yFormat ? spec.yFormat(p.y) : wonShort(p.y)) + "</text>";
        });
      });
    }
    // 범례
    var lx = padL;
    series.forEach(function (s) {
      out += '<rect x="' + lx + '" y="' + (h - 10) + '" width="9" height="3" rx="1.5" fill="' +
        (TONE[s.tone] || TONE.blue) + '"/>';
      out += '<text x="' + (lx + 13) + '" y="' + (h - 6) + '" font-size="10" fill="#4e5968">' +
        esc(s.name || "") + "</text>";
      lx += (s.name || "").length * 7 + 34;
    });
    out += "</svg>";
    out += srTable(spec.caption || "라인 차트", ["구간"].concat(series.map(function (s) {
      return s.name || "값";
    })), (spec.xTicks || []).map(function (t, i) {
      return [t.label].concat(series.map(function (s) {
        var p = s.points[t.index];
        return p ? (spec.yFormat ? spec.yFormat(p.y) : wonShort(p.y)) : "";
      }));
    }));
    return out + caption(spec.note);
  }

  /* ---------------- 렌더 진입점 ---------------- */

  var RENDER = { bars: renderBars, stack: renderStack, donut: renderDonut, line: renderLine };

  function draw(host, spec) {
    if (!host || !spec) return;
    var fn = RENDER[spec.type] || renderBars;
    var html = "";
    try {
      html = fn(host, spec) || "";
    } catch (e) {
      html = "";
    }
    host.classList.toggle("is-donut", spec.type === "donut");
    host.classList.toggle("is-line", spec.type === "line");
    if (html !== host.innerHTML) host.innerHTML = html;
    host.setAttribute("data-viz-type", spec.type || "bars");
  }

  /** hosts: [{el, spec}] — 리사이즈 시 다시 그린다 (폭이 바뀌면 글자 크기가 달라지므로) */
  var mounted = [];
  var timer = null;

  function mount(list) {
    mounted = list;
    list.forEach(function (it) {
      draw(it.el, it.spec);
    });
    var pending = false;
    list.forEach(function (it) {
      if (!it.el.__vizWrapped) {
        it.el.__vizWrapped = true;
      }
    });
  }

  function relayout() {
    if (!mounted.length) return;
    mounted.forEach(function (it) {
      if (!it.el || !it.el.isConnected) return;
      var w = it.el.clientWidth || 0;
      if (it.lastW === w) return;
      it.lastW = w;
      draw(it.el, it.spec);
    });
  }

  root.addEventListener("resize", function () {
    if (timer) root.clearTimeout(timer);
    timer = root.setTimeout(relayout, 180);
  });

  root.DotoriViz = {
    draw: draw,
    mount: mount,
    relayout: relayout,
    won: won,
    wonShort: wonShort,
    comma: comma,
    TONE: TONE
  };
})(typeof window !== "undefined" ? window : this);
