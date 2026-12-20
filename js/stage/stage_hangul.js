/**
 * 한글 자음 그리기 (stage_hangul) — ㄱ~ㅎ 14자를 단획(곧은 한 획) 또는 꺾는 획(2획 합침: ㄱ·ㄴ 모양)으로
 * - 쓰는 순서대로 이어 그으면 글자 하나 완성 → "ㄱ 완성!" (stage_hitfx.js 그림 완성 연출)
 * - 글자 칸: 왼 130 · 오른 410 · 위 320 · 아래 620 (가운데 270, 470)
 * - L.FIGURES 에 "h_ㄱ" 같은 이름으로 더하고, L.FIGURE_GROUPS 의 한글 묶음에 넣음 (그림 반 · 한글 반)
 * lab_core.js 다음, stage_beats.js 가 채보를 만들기 전(게임 시작 전)에만 불러오면 됨
 */
(function () {
  var L = window.GangsiLab;
  var X0 = 130, X1 = 410, Y0 = 320, Y1 = 620, MX = 270, MY = 470;
  var DIAG = { DL: Math.atan2(1, -1), DR: Math.atan2(1, 1) };
  var TOL = (30 * Math.PI) / 180;

  // 한 글자의 획: [모양, 점들, 방향들]. 점 2개 = 곧은 단획, 점 3개 = 꺾는 획, "o" = 동그라미
  var CHARS = {
    "ㄱ": [[[X0, Y0], [X1, Y0], [X1, Y1]]],
    "ㄴ": [[[X0, Y0], [X0, Y1], [X1, Y1]]],
    "ㄷ": [[[X0, Y0], [X1, Y0]], [[X0, Y0], [X0, Y1], [X1, Y1]]],
    "ㄹ": [[[X0, Y0], [X1, Y0], [X1, MY]], [[X0, MY], [X1, MY]], [[X0, MY], [X0, Y1], [X1, Y1]]],
    "ㅁ": [[[X0, Y0], [X0, Y1]], [[X0, Y0], [X1, Y0], [X1, Y1]], [[X0, Y1], [X1, Y1]]],
    "ㅂ": [[[X0, Y0], [X0, Y1]], [[X1, Y0], [X1, Y1]], [[X0, MY], [X1, MY]], [[X0, Y1], [X1, Y1]]],
    "ㅅ": [[[MX, Y0], [X0, Y1]], [[221, 425], [X1, Y1]]],
    "ㅇ": ["o", MX, MY, 130],
    "ㅈ": [[[X0, Y0], [370, Y0], [X0, Y1]], [[274, 440], [X1, Y1]]],
    "ㅊ": [[[MX, 285], [MX, 350]], [[X0, 385], [370, 385], [X0, Y1]], [[274, 480], [X1, Y1]]],
    "ㅋ": [[[X0, Y0], [X1, Y0], [X1, Y1]], [[X0, MY], [X1, MY]]],
    "ㅌ": [[[X0, Y0], [X1, Y0]], [[X0, MY], [X1, MY]], [[X0, Y0], [X0, Y1], [X1, Y1]]],
    "ㅍ": [[[X0, Y0], [X1, Y0]], [[200, Y0], [200, Y1]], [[340, Y0], [340, Y1]], [[X0, Y1], [X1, Y1]]],
    "ㅎ": [[[MX, 285], [MX, 345]], [[X0, 375], [X1, 375]], ["o", MX, 520, 90]]
  };

  function dirOf(a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.abs(dx) < 1) return dy > 0 ? "D" : "U";
    if (Math.abs(dy) < 1) return dx > 0 ? "R" : "L";
    return dy > 0 ? (dx > 0 ? "DR" : "DL") : dx > 0 ? "UR" : "UL";
  }
  var ANG = { R: 0, D: Math.PI / 2, L: Math.PI, U: -Math.PI / 2 };

  function make(ch, k, spec, shape) {
    var id = "dash_h" + ch.charCodeAt(0) + "_" + k, label = "한글 " + ch, st;
    if (spec[0] === "o") st = L.circleStroke(spec[1], spec[2], spec[3], id, label);
    else if (spec.length === 2) st = L.figStroke(id, label, shape, spec[0], spec[1]);
    else {
      var d1 = dirOf(spec[0], spec[1]), d2 = dirOf(spec[1], spec[2]);
      var ax = [d1, d2].map(function (d, i) {
        var p = spec[i], q = spec[i + 1];
        return { d: d, a: ANG[d] !== undefined ? ANG[d] : Math.atan2(q[1] - p[1], q[0] - p[0]) };
      });
      st = L.polyStroke(id, label, label, [d1, d2], spec, { axes: ax, axisTol: TOL });
    }
    st.shape = shape;
    L.STROKES[id] = st;
    return st;
  }
  function len(st) {
    var s = 0;
    for (var i = 1; i < st.path.length; i++) s += Math.hypot(st.path[i].x - st.path[i - 1].x, st.path[i].y - st.path[i - 1].y);
    return s;
  }

  var group = [];
  Object.keys(CHARS).forEach(function (ch) {
    var specs = CHARS[ch];
    if (specs[0] === "o") specs = [specs];
    var shape = "h_" + ch, strokes = specs.map(function (sp, k) { return make(ch, k, sp, shape); });
    // 박: 짧은 획 0.5 · 보통 1 · 꺾는 획 1.5 · 동그라미 2. 쉼: 다음 시작점이 멀면 1박, 가까우면 반 박
    var steps = strokes.map(function (st, k) {
      var l = len(st), beats = st.path.length > 20 ? 2 : st.path.length === 3 && st.gates[1].kind === "corner" ? 1.5 : l < 120 ? 0.5 : 1;
      var nx = strokes[k + 1], end = st.path[st.path.length - 1];
      var gap = !nx ? 1 : Math.hypot(nx.path[0].x - end.x, nx.path[0].y - end.y) > 150 ? 1 : 0.5;
      return [st.id, beats, gap];
    });
    L.FIGURES[shape] = function () { return steps.slice(); };
    L.FIGURE_NAME[shape] = ch + " 완성!";
    group.push(shape);
  });
  // 그림(별·십자가·만자·X·Z) 묶음과 한글 묶음을 반반으로 고름
  L.FIGURE_GROUPS = [Object.keys(L.FIGURES).filter(function (k) { return k.indexOf("h_") !== 0; }), group];
})();
