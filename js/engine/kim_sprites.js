/**
 * 주인공 김이단 그림(캐릭터 시트에서 잘라낸 것) — 순수 Canvas 2D
 * 마을(map_renderer)과 예전 부적 모드(stage_renderer)가 쓴다.
 * 그림이 아직 안 불러와졌으면 draw() 가 false 를 돌려주고, 부르는 쪽이 예전 네모 그림을 그린다.
 *   front 앞 · back 뒤 · left 왼쪽 · right 오른쪽 · cast 부적 던지기 · portrait 얼굴 · full 전신
 * 알바생 고달배도 같은 방식으로 불러 마을 NPC 로 그린다 (M.engine.goSprites, M.engine.drawSpriteNpc).
 *   고달배: front back left right snap(폰 찍기) panic(당황해서 뛰기) portrait full
 *   미미(첫 앨범 보상 펫, mimi_pet.js 가 움직임): front back left right dance sleepy portrait full
 */
(function () {
  var M = window.Moshan || (window.Moshan = {});
  M.engine = M.engine || {};
  var V = "?v=1";
  // 마을의 바라보는 방향 → 그림
  var BY_FACING = { down: "front", up: "back", left: "left", right: "right" };

  function makeSet(prefix, names) {
    var img = {};
    for (var i = 0; i < names.length; i++) {
      (function (n) {
        var im = new Image();
        im.onload = function () { img[n] = im; };
        im.src = "./assets/chars/" + prefix + n + ".webp" + V;
      })(names[i]);
    }
    return {
    has: function (name) { return !!img[name]; },
    image: function (name) { return img[name] || null; },
    byFacing: function (facing) { return BY_FACING[facing] || "front"; },
    // (x, footY) = 발 밑 가운데. height = 그릴 키(논리 픽셀).
    draw: function (ctx, name, x, footY, height, opt) {
      var im = img[name];
      if (!im) return false;
      opt = opt || {};
      var h = height;
      var w = (im.width / im.height) * h;
      var sy = opt.squash || 1; // 걸을 때 살짝 눌렸다 펴짐
      ctx.save();
      ctx.translate(Math.round(x), Math.round(footY));
      if (opt.tilt) ctx.rotate(opt.tilt);
      ctx.scale(2 - sy, sy);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(im, -w / 2, -h, w, h);
      ctx.restore();
      return true;
    }
    };
  }

  M.engine.kimSprites = makeSet("kim_idan_", ["front", "back", "left", "right", "cast", "portrait", "full"]);
  M.engine.goSprites = makeSet("go_dalbae_", ["front", "back", "left", "right", "snap", "panic", "portrait", "full"]);

  // 그림으로 그리는 마을 NPC (npc.sprite === "go" 면 고달배).
  // 가까이 오면 폰을 들고 찰칵(snap), 평소엔 바라보는 방향 그림으로 숨쉬듯 살짝 들썩인다.
  M.engine.mimiSprites = makeSet("mimi_", ["front", "back", "left", "right", "dance", "sleepy", "portrait", "full"]);
  var SETS = { go: "goSprites", mimi: "mimiSprites" };
  M.engine.drawSpriteNpc = function (ctx, sx, sy, npc) {
    var set = M.engine[SETS[npc.sprite]];
    if (!set) return false;
    var t = performance.now() / 1000;
    var name = npc.pose && set.has(npc.pose) ? npc.pose : npc.near && set.has("snap") ? "snap" : set.byFacing(npc.facing);
    var bob = npc.lift != null ? npc.lift : npc.near ? Math.abs(Math.sin(t * 9)) * 2 : Math.sin(t * 2.1 + npc.col) * 0.8;
    var ok = set.draw(ctx, name, sx, sy + 4 - bob, npc.h || (npc.near ? 100 : 98),
      { squash: npc.squash || 1 + Math.sin(t * 2.1) * 0.006, tilt: npc.tilt || 0 });
    if (ok && npc.near) { // 찰칵 플래시
      var f = (t * 1.3) % 1;
      if (f < 0.12) {
        ctx.save();
        ctx.globalAlpha = (0.12 - f) / 0.12 * 0.8;
        ctx.fillStyle = "#fff8d0";
        ctx.beginPath(); ctx.arc(sx - 24, sy - 62, 10 + f * 120, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    if (ok && npc.zzz) { // 졸 때 z 가 둥실
      ctx.save();
      ctx.font = "bold 13px sans-serif";
      ctx.fillStyle = "#e8f0ff";
      for (var z = 0; z < 2; z++) {
        var k = (t * 0.6 + z * 0.5) % 1;
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.9;
        ctx.fillText("z", sx + 14 + k * 12, sy - (npc.h || 98) - 2 - k * 20);
      }
      ctx.restore();
    }
    return ok;
  };
})();
