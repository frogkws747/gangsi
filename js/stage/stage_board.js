/**
 * 먹판 (stage_board) — 획을 긋는 리듬판을 노란 부적 대신 "먹판"으로 그린다
 * - 가로 화면: 그리는 쪽 반 화면을 먹판으로 꽉 채움 / 세로 화면: 그리는 칸만 먹판 액자
 *   (먹판 그림은 네 귀퉁이 장식은 그대로, 가운데만 늘리는 9칸 나누기로 그림 → 어떤 크기에도 맞음)
 * - 안내선(붉은 네모 · 금빛 십자 · 점선 대각선 · 가운데 원)은 획 좌표에 맞춰 코드로 그림
 * - 어두운 판이라 붓 획은 주사(붉은 주황), 안내선은 금빛으로 (stage_main.js 가 S.board.ink · guide 를 씀)
 * - 다단히트: 짧은 단획을 연달아 맞히면 판 아래에 "N HIT!" (많이 맞힐수록 금빛 → 붉게)
 * stage_main.js 바로 전에 불러온다.
 */
(function () {
  var L = window.GangsiLab;
  var S = L.stage;

  var board = { img: new Image(), ready: false };
  board.img.onload = function () { board.ready = true; };
  board.img.src = "./assets/stage/ink_board.webp?v=1";

  var PX0 = 60, PY0 = 270, PW = 420, PH = 400, CX = 270, CY = 470; // 획 긋는 칸 (부적판 좌표)

  // 다단히트: 단획(dash_*)을 연달아 맞히면 "N HIT!" 가 쌓임 (S.neon.kick · missHit 를 엿들음)
  var rush = { n: 0, t: -9, hooked: false };
  function now() { return performance.now() / 1000; }
  function hook() {
    if (rush.hooked || !S.neon || !S.debug) return;
    rush.hooked = true;
    var kick = S.neon.kick, miss = S.neon.missHit;
    S.neon.kick = function () {
      var ch = S.debug.getChart(), last = null;
      if (ch) for (var i = ch.notes.length - 1; i >= 0; i--) if (ch.notes[i].state === "hit") { last = ch.notes[i]; break; }
      if (last && last.strokeId.indexOf("dash") === 0) { rush.n = last.id === rush.id + 1 || rush.n === 0 ? rush.n + 1 : 1; rush.id = last.id; rush.t = now(); }
      else rush.n = 0;
      return kick.apply(this, arguments);
    };
    S.neon.missHit = function () { rush.n = 0; return miss.apply(this, arguments); };
  }
  function drawRush(ctx) {
    var e = now() - rush.t;
    if (rush.n < 2 || e > 1.1) return;
    var pop = 1 + 0.35 * Math.max(0, 1 - e / 0.18), a = Math.min(1, (1.1 - e) / 0.3);
    var hot = Math.min(1, rush.n / 8);
    ctx.save();
    ctx.translate(CX, PY0 + PH + 13);
    ctx.scale(pop, pop);
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 26px sans-serif";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(20,8,6,0.85)";
    ctx.strokeText(rush.n + " HIT!", 0, 0);
    ctx.fillStyle = "rgb(255," + Math.round(214 - 120 * hot) + "," + Math.round(90 - 50 * hot) + ")";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12 + 14 * hot;
    ctx.fillText(rush.n + " HIT!", 0, 0);
    ctx.restore();
  }

  // 9칸 나누기: 귀퉁이(c)는 크기 그대로, 변과 가운데는 늘림
  function nine(ctx, im, x, y, w, h, c) {
    var iw = im.width, ih = im.height, sc = Math.round(iw * 0.2);
    c = Math.min(c, w / 2, h / 2);
    var sx = [0, sc, iw - sc, iw], sy = [0, sc, ih - sc, ih];
    var dx = [x, x + c, x + w - c, x + w], dy = [y, y + c, y + h - c, y + h];
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < 3; j++) {
        var dw = dx[i + 1] - dx[i], dh = dy[j + 1] - dy[j];
        if (dw > 0.5 && dh > 0.5) ctx.drawImage(im, sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j], dx[i], dy[j], dw + 0.6, dh + 0.6);
      }
    }
  }

  function guides(ctx) {
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(200,70,55,0.6)";
    ctx.strokeRect(PX0 + 6, PY0 + 6, PW - 12, PH - 12);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "rgba(214,176,104,0.4)";
    ctx.beginPath();
    ctx.moveTo(CX, PY0 + 6); ctx.lineTo(CX, PY0 + PH - 6);
    ctx.moveTo(PX0 + 6, CY); ctx.lineTo(PX0 + PW - 6, CY);
    ctx.stroke();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = "rgba(200,70,55,0.35)";
    ctx.beginPath();
    ctx.moveTo(PX0 + 6, PY0 + 6); ctx.lineTo(PX0 + PW - 6, PY0 + PH - 6);
    ctx.moveTo(PX0 + PW - 6, PY0 + 6); ctx.lineTo(PX0 + 6, PY0 + PH - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    [[72, "rgba(214,176,104,0.45)"], [64, "rgba(214,176,104,0.35)"], [50, "rgba(200,70,55,0.45)"], [44, "rgba(200,70,55,0.35)"]].forEach(function (r) {
      ctx.strokeStyle = r[1];
      ctx.beginPath();
      ctx.arc(CX, CY, r[0], 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
  }

  S.board = {
    ink: "#ff6a3c",                  // 붓 획 색 (주사)
    guide: "rgba(240,214,160,",      // 안내선 색 (뒤에 투명도 + ")")
    // 부적판 좌표계에서 그림. o = { lay, offX, offY, scale, dy, w, h }. 그림이 아직 없으면 false → 원래 부적판
    draw: function (ctx, bounce, phase, o) {
      hook();
      if (!board.ready) return false;
      ctx.save();
      if (o.lay.land) { // 그리는 쪽 반 화면 전체
        var hx = o.lay.dance.x === 0 ? o.lay.dance.w : 0, hw = o.w - o.lay.dance.w;
        var bx = (hx - o.offX) / o.scale, by = -o.offY / o.scale - o.dy, bw = hw / o.scale, bh = o.h / o.scale;
        ctx.fillStyle = "#111013";
        ctx.fillRect(bx, by, bw, bh);
        nine(ctx, board.img, bx, by, bw, bh, Math.min(bw, bh) * 0.17);
      } else { // 세로: 획 칸을 감싸는 먹판 액자 (박자에 살짝 숨쉼)
        var k = 1 + 0.01 * bounce;
        ctx.translate(CX, CY);
        ctx.scale(k, k);
        ctx.translate(-CX, -CY);
        nine(ctx, board.img, PX0 - 34, PY0 - 32, PW + 68, PH + 64, 84);
      }
      guides(ctx);
      ctx.restore();
      if (S.hitfx) try { S.hitfx.under(ctx, bounce); } catch (err) { ctx.restore(); } // 금빛 획 · 러시 미리보기 · 박자 맥박 (stage_hitfx.js)
      drawRush(ctx);
      return true;
    }
  };
})();
