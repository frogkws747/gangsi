/**
 * 플레이 화면 배치 (stage layout v1)
 * - 세로 화면: 위 = 춤추는 강시, 아래 = 부적판 (원래 모습)
 * - 가로 화면: 반은 춤추는 강시, 반은 부적판. 기본은 오른손 = 그리는 쪽이 오른쪽
 * - 왼손잡이: ⇄ 버튼 하나로 좌우를 바꾸고, 다음에 와도 그대로 기억 (localStorage)
 * - 부적판 좌표(획·판정)는 그대로 두고, 그릴 때·터치 받을 때의 위치·크기만 바꾼다
 */
(function () {
  var L = window.GangsiLab;
  var S = L.stage;
  var KEY = "gangsi_hand_v1";
  var hand = "right";
  try {
    if (window.localStorage.getItem(KEY) === "left") hand = "left";
  } catch (e) {}

  // 노치·둥근 모서리만큼 비워 둘 폭 (CSS env 값을 한 번 재서 씀)
  var probe = document.createElement("div");
  probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;top:0;left:0;" +
    "padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right);";
  document.body.appendChild(probe);
  function insets() {
    var cs = window.getComputedStyle(probe);
    return { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0 };
  }

  var listeners = [];
  function applyBodyClass(land) {
    var b = document.body.classList;
    b.toggle("land", land);
    b.toggle("draw-left", land && hand === "left");
    var lbl = hand === "left" ? "✋ 왼손: 부적판 왼쪽" : "✋ 오른손: 부적판 오른쪽";
    var btn = document.getElementById("btn-hand");
    if (btn) btn.textContent = lbl + "  ↔ 바꾸기";
  }

  S.layout = {
    hand: function () { return hand; },

    toggleHand: function () {
      hand = hand === "left" ? "right" : "left";
      try { window.localStorage.setItem(KEY, hand); } catch (e) {}
      listeners.forEach(function (fn) { fn(hand); });
    },

    onChange: function (fn) { listeners.push(fn); },

    /**
     * 화면 크기 → 배치.
     * paperDY: 부적판 좌표를 화면 쪽으로 옮기는 양, dance: 강시 영상 자리(화면 px)
     * popY(세로용 y, 가로용 부적판 y): 판정 글씨 자리
     */
    compute: function (viewW, viewH) {
      var land = viewW > viewH * 1.15;
      applyBodyClass(land);
      if (!land) {
        var sc = Math.min(viewW / L.BOARD_W, viewH / L.BOARD_H);
        return {
          land: false, scale: sc, paperDY: 250,
          offX: (viewW - L.BOARD_W * sc) / 2, offY: (viewH - L.BOARD_H * sc) / 2,
          dance: { x: 0, w: viewW },
          popY: function (portraitY) { return portraitY; }
        };
      }
      var ins = insets();
      // 강시(무대) 쪽 몫: 기본 반반, 배틀은 전장 60% (S.layout.fieldShare)
      var fw = Math.round(viewW * (S.layout.fieldShare || 0.5));
      var hw = viewW - fw;
      document.body.style.setProperty("--hand", (hw / viewW * 100).toFixed(2) + "%");
      document.body.style.setProperty("--field", (fw / viewW * 100).toFixed(2) + "%");
      var left = hand === "left";
      // 그리는 쪽 칸 (노치 쪽 여백은 빼고)
      var dx0 = left ? ins.l : fw;
      var dw = hw - (left ? ins.l : ins.r);
      // 보여 줄 부적판 범위: 가로 0~540, 세로 170~700 (안내 글씨 + 부적)
      var TOP = 170, H = 530;
      var s = Math.min(dw / L.BOARD_W, viewH / H);
      var paperDY = -TOP;
      return {
        land: true, scale: s, paperDY: paperDY,
        offX: dx0 + (dw - L.BOARD_W * s) / 2, offY: (viewH - H * s) / 2,
        dance: { x: left ? hw : 0, w: fw },
        popY: function (portraitY, landY) { return landY + paperDY; }
      };
    }
  };

  // 시작 화면의 손 바꾸기 버튼
  var btn = document.getElementById("btn-hand");
  if (btn) btn.addEventListener("click", function () { S.layout.toggleHand(); });

  // 가로로 꽉 차게: 시작 버튼을 누를 때 안드로이드에서는 전체 화면 + 가로 고정을 시도 (아이폰은 무시됨)
  S.layout.goLandscape = function () {
    var el = document.documentElement;
    if (!el.requestFullscreen || document.fullscreenElement) return;
    if (window.innerWidth > window.innerHeight) return; // 이미 가로면 건드리지 않음
    try {
      el.requestFullscreen().then(function () {
        if (screen.orientation && screen.orientation.lock) return screen.orientation.lock("landscape");
      }).catch(function () {});
    } catch (e) {}
  };
})();
