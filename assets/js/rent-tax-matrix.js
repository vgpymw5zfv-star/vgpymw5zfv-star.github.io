/* ==========================================================================
   도토리랩 — 월세 세액공제 한눈에 보는 표
   총급여(행) × 월세(열) 조합의 1년 세액공제액(지방소득세 포함)을 계산해 채운다.
   DotoriRent.compute 를 그대로 쓰므로 위 계산기와 같은 값이 나온다.
   ========================================================================== */
(function () {
  "use strict";

  function init() {
    var body = document.getElementById("rent-matrix");
    if (!body || !window.DotoriRent || !window.DotoriCore) return;

    var salaries = [3000, 4000, 5500, 6500, 8000, 9000];
    var rents = [40, 60, 80];

    body.innerHTML = salaries
      .map(function (s) {
        var cells = rents
          .map(function (r) {
            var res = window.DotoriRent.compute({
              salaryMan: s,
              rentMan: r,
              months: 12,
              householder: true,
              housingOk: true,
              moveIn: true,
              contractOk: true,
              years: 5,
            });
            if (!res.creditEligible) return "<td>—</td>";
            var best = Math.max.apply(
              null,
              rents.map(function (rr) {
                var x = window.DotoriRent.compute({
                  salaryMan: s,
                  rentMan: rr,
                  months: 12,
                  householder: true,
                  housingOk: true,
                  moveIn: true,
                  contractOk: true,
                  years: 5,
                });
                return x.creditTotalWon;
              })
            );
            var mine = res.creditTotalWon;
            return (
              "<td" +
              (mine === best && mine > 0 ? ' class="is-best"' : "") +
              ">" +
              window.DotoriCore.won(mine) +
              "</td>"
            );
          })
          .join("");
        return "<tr><th scope=\"row\">" + window.DotoriCore.comma(s) + "만원</th>" + cells + "</tr>";
      })
      .join("");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
