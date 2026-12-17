/**
 * 게임 공통 설정, 8방향+점획 벡터, ±32° 부채꼴 판정 및 붓 스킨 정의 (v2)
 */
(function () {
  var INV_SQRT2 = Math.SQRT1_2;

  window.Moshan.config = {
    LOGICAL_WIDTH: 540,
    LOGICAL_HEIGHT: 960,

    JUDGE_PERFECT_SEC: 0.15,
    JUDGE_GOOD_SEC: 0.30,
    JUDGE_MISS_SEC: 0.38,

    FAN_HALF_ANGLE_DEG: 32,
    FAN_HALF_ANGLE_RAD: (32 * Math.PI) / 180,
    MIN_SWIPE_DIST: 34,
    MIN_BEND_DIST: 30,
    MIN_RELEASE_DIST: 18,

    REVEAL_DURATION_SEC: 1.0,
    CHARGE_TARGET_RADIANS: Math.PI * 3.6,
    CHARGE_MAX_SEC: 3.5,
    LAUNCH_DURATION_SEC: 0.68,
    FAIL_CUT_DURATION_SEC: 1.25,

    DIFF_INFO: {
      easy: {
        label: "1. EASY",
        desc: "1난이도: 점획(● 탁!) + 직선 단획(↑↓←→ 스윽!) — 입문 · 음악 수집"
      },
      normal: {
        label: "2. NORMAL",
        desc: "2난이도: 1난이도 + 장획(━━▶) · 이절획(ㄱ/ㄴ) · 단일 대각선(↗↘↙↖) 추가"
      },
      hard: {
        label: "3. HARD",
        desc: "3난이도: 1·2난이도 + 삼절획(ㄷ/ㄹ) · 대각 꺾기(V/ㅅ/Z, 90°↑) 추가"
      }
    },

    BRUSH_SKINS: {
      ink: {
        id: "ink",
        name: "먹붓",
        coreColor: "#1d1712",
        accentColor: "#3c3228",
        glowColor: "rgba(30, 22, 16, 0.25)",
        particleColor: "#261f18",
        paperTint: "#f3c84c",
        sealColor: "#c62b22",
        sfxPitch: 1.0
      },
      cinnabar: {
        id: "cinnabar",
        name: "주사",
        coreColor: "#8f1914",
        accentColor: "#e14a35",
        glowColor: "rgba(218, 52, 34, 0.42)",
        particleColor: "#ff724c",
        paperTint: "#f2c34b",
        sealColor: "#7a110d",
        sfxPitch: 0.88
      },
      thunder: {
        id: "thunder",
        name: "청뢰",
        coreColor: "#16213d",
        accentColor: "#4da3ff",
        glowColor: "rgba(95, 118, 255, 0.65)",
        particleColor: "#8e6bff",
        paperTint: "#efd267",
        sealColor: "#d13128",
        sfxPitch: 1.26
      },
      gold: {
        id: "gold",
        name: "금분",
        coreColor: "#1b140d",
        accentColor: "#ffd85e",
        glowColor: "rgba(255, 210, 72, 0.72)",
        particleColor: "#fff09c",
        paperTint: "#f0c146",
        sealColor: "#b8221e",
        sfxPitch: 1.12
      }
    },

    DIRS: {
      dot:       { dx: 0,          dy: 0,          angle: 0,                 arrow: "●", label: "탁! 점찍기" },
      up:        { dx: 0,          dy: -1,         angle: -Math.PI / 2,      arrow: "↑", label: "위로" },
      down:      { dx: 0,          dy: 1,          angle: Math.PI / 2,       arrow: "↓", label: "아래로" },
      left:      { dx: -1,         dy: 0,          angle: Math.PI,           arrow: "←", label: "왼쪽" },
      right:     { dx: 1,          dy: 0,          angle: 0,                 arrow: "→", label: "오른쪽" },
      upRight:   { dx: INV_SQRT2,  dy: -INV_SQRT2, angle: -Math.PI / 4,      arrow: "↗", label: "오른쪽 위" },
      downRight: { dx: INV_SQRT2,  dy: INV_SQRT2,  angle: Math.PI / 4,       arrow: "↘", label: "오른쪽 아래" },
      downLeft:  { dx: -INV_SQRT2, dy: INV_SQRT2,  angle: (3 * Math.PI) / 4, arrow: "↙", label: "왼쪽 아래" },
      upLeft:    { dx: -INV_SQRT2, dy: -INV_SQRT2, angle: -(3 * Math.PI) / 4,arrow: "↖", label: "왼쪽 위" }
    }
  };
})();
