/**
 * 손맛 실험실 — 공용 네임스페이스 · 설정값 · 연습 획 데이터 · 기하 도우미 (lab v1)
 * - 본 게임(window.Moshan)과 섞이지 않도록 window.GangsiLab 전역 하나만 씁니다.
 * - 판 좌표계는 540 x 960(= 1080x1920 의 절반) 논리 좌표입니다.
 */
(function () {
  var L = (window.GangsiLab = window.GangsiLab || {});

  L.VERSION = "lab-1";
  L.BOARD_W = 540;
  L.BOARD_H = 960;
  var STORAGE_KEY = "gangsi_lab_settings_v1";

  // 슬라이더 기본값 (설정 복사 JSON 의 원본)
  L.DEFAULTS = {
    bpm: 100,
    perfectMs: 60,
    greatMs: 120,
    goodMs: 180,
    offsetMs: 0,
    gateRadius: 34,
    cornerMult: 1.7,
    hitstopMs: 60,
    shakePx: 6,
    particles: 18,
    vibrate: true,
    // 획마다 박자 수(손을 누른 박에서 몇 박 뒤에 떼야 하는지)
    strokeBeats: { hline: 1, vline: 1, curve: 1, giyeok: 1, digeut: 2 }
  };

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function loadSettings() {
    var s = clone(L.DEFAULTS);
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        for (var k in s) {
          if (k === "strokeBeats") continue;
          if (saved && saved[k] !== undefined && typeof saved[k] === typeof s[k]) s[k] = saved[k];
        }
        if (saved && saved.strokeBeats) {
          for (var id in s.strokeBeats) {
            var b = Number(saved.strokeBeats[id]);
            if (b === 1 || b === 2) s.strokeBeats[id] = b;
          }
        }
      }
    } catch (e) {
      // 저장소를 못 쓰는 브라우저(시크릿 탭 등)는 기본값으로 진행
    }
    return s;
  }

  L.settings = loadSettings();

  L.saveSettings = function () {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(L.settings));
    } catch (e) {}
  };

  L.resetSettings = function () {
    L.settings = clone(L.DEFAULTS);
    L.saveSettings();
  };

  // 본 게임에 옮길 때 쓰는 JSON 모양
  L.exportSettings = function () {
    var s = L.settings;
    return {
      source: "gangsi lab.html",
      version: L.VERSION,
      bpm: s.bpm,
      judgeWindowMs: { perfect: s.perfectMs, great: s.greatMs, good: s.goodMs },
      latencyOffsetMs: s.offsetMs,
      gate: { radius: s.gateRadius, cornerMult: s.cornerMult },
      feel: { hitstopMs: s.hitstopMs, shakePx: s.shakePx, particles: s.particles, vibrate: s.vibrate },
      strokeBeats: clone(s.strokeBeats)
    };
  };

  // ---------- 기하 도우미 ----------
  L.dist = function (ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  };

  // 점 p 와 선분 ab 사이 최단 거리
  L.distPointSeg = function (px, py, ax, ay, bx, by) {
    var dx = bx - ax;
    var dy = by - ay;
    var len2 = dx * dx + dy * dy;
    var t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  };

  L.pathLength = function (pts) {
    var len = 0;
    for (var i = 1; i < pts.length; i++) len += L.dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    return len;
  };

  // 경로를 길이 기준으로 n 개 점으로 고르게 다시 뽑기 (보정 연출·방향 검사용)
  L.resample = function (pts, n) {
    if (!pts.length) return [];
    if (pts.length === 1) {
      var one = [];
      for (var k = 0; k < n; k++) one.push({ x: pts[0].x, y: pts[0].y });
      return one;
    }
    var total = L.pathLength(pts);
    var out = [{ x: pts[0].x, y: pts[0].y }];
    if (total <= 0) {
      for (var z = 1; z < n; z++) out.push({ x: pts[0].x, y: pts[0].y });
      return out;
    }
    var step = total / (n - 1);
    var acc = 0;
    var i = 1;
    var prev = { x: pts[0].x, y: pts[0].y };
    while (out.length < n - 1 && i < pts.length) {
      var cur = pts[i];
      var d = L.dist(prev.x, prev.y, cur.x, cur.y);
      if (acc + d >= step && d > 0) {
        var t = (step - acc) / d;
        var np = { x: prev.x + (cur.x - prev.x) * t, y: prev.y + (cur.y - prev.y) * t };
        out.push(np);
        prev = np;
        acc = 0;
      } else {
        acc += d;
        prev = cur;
        i++;
      }
    }
    var last = pts[pts.length - 1];
    while (out.length < n) out.push({ x: last.x, y: last.y });
    return out;
  };

  // ---------- 연습 획 데이터 ----------
  // dirs: 큰 방향 순서(R/L/U/D, 대각선은 검사에서 무시)
  // gates: 순서대로 지나야 하는 관문. kind = start | corner | mid | end
  function polyStroke(id, label, short, dirs, pts) {
    var path = pts.map(function (p) { return { x: p[0], y: p[1] }; });
    var gates = path.map(function (p, i) {
      var kind = i === 0 ? "start" : i === path.length - 1 ? "end" : "corner";
      return { x: p.x, y: p.y, kind: kind };
    });
    return { id: id, label: label, short: short, dirs: dirs, path: path, gates: gates };
  }

  function curveStroke(id, label, short, dirs, p0, c, p2) {
    var path = [];
    for (var i = 0; i <= 32; i++) {
      var t = i / 32;
      var u = 1 - t;
      path.push({
        x: u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0],
        y: u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1]
      });
    }
    var mid = path[16];
    var gates = [
      { x: p0[0], y: p0[1], kind: "start" },
      { x: mid.x, y: mid.y, kind: "mid" },
      { x: p2[0], y: p2[1], kind: "end" }
    ];
    return { id: id, label: label, short: short, dirs: dirs, path: path, gates: gates };
  }

  L.STROKES = {
    hline: polyStroke("hline", "가로 직선", "가로 ━", ["R"], [[120, 470], [420, 470]]),
    vline: polyStroke("vline", "세로 직선", "세로 ┃", ["D"], [[270, 320], [270, 620]]),
    curve: curveStroke("curve", "곡선", "곡선 ◡", ["R"], [120, 400], [270, 580], [420, 400]),
    giyeok: polyStroke("giyeok", "ㄱ 꺾기", "ㄱ", ["R", "D"], [[130, 340], [410, 340], [410, 600]]),
    digeut: polyStroke("digeut", "ㄷ 꺾기", "ㄷ", ["L", "D", "R"], [[410, 340], [130, 340], [130, 600], [410, 600]])
  };
  L.STROKE_ORDER = ["hline", "vline", "curve", "giyeok", "digeut"];

  L.DIR_ARROW = { R: "→", L: "←", U: "↑", D: "↓" };

  L.gateRadius = function (gate) {
    var s = L.settings;
    if (gate.kind === "corner") return s.gateRadius * s.cornerMult;
    if (gate.kind === "mid") return s.gateRadius * 1.2;
    return s.gateRadius;
  };

  L.clamp = function (v, a, b) {
    return Math.max(a, Math.min(b, v));
  };
})();
