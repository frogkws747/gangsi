/**
 * 아기 강시 미미 — 첫 앨범을 깨면 받는 펫. 마을에서 김이단 일행 뒤를 콩콩 뛰며 따라온다.
 * - map_renderer 의 그리기 목록에 끼워 넣는다 (M.engine.mapPet.addItems).
 * - 그림은 kim_sprites.js 의 mimiSprites, 그리는 함수는 drawSpriteNpc (npc.sprite = "mimi").
 * - 멈춰 있으면: 잠깐 뒤 신나서 춤(dance) → 오래 서 있으면 꾸벅꾸벅 졸기(sleepy).
 * - 받았는지는 GangsiLab.rewards.has("mimi") (stage_records.js). 주소에 ?mimi=1 이면 시험용으로 바로 받음.
 */
(function () {
  var M = window.Moshan || (window.Moshan = {});
  M.engine = M.engine || {};

  var pet = null;       // 그리기용 물체 (drawSpriteNpc 가 읽는 모양)
  var hist = [];        // 따라갈 앞사람(강시 동료) 발자국
  var idle = 0, phase = 0, danceAt = 0;
  var unlocked = false, checkWait = 0;

  function isUnlocked() {
    var L = window.GangsiLab;
    if (!L || !L.rewards) return false;
    L.rewards.check(); // ?mimi=1 시험 / 앨범을 다른 탭에서 깼을 때
    return L.rewards.has("mimi");
  }

  // 지금 입은 옷 그림 이름 (S랭크 황금 옷이면 "mimi_gold")
  function skin() {
    var L = window.GangsiLab;
    return L && L.rewards && L.rewards.mimiSkin ? L.rewards.mimiSkin() : "mimi";
  }

  function facingOf(dx, dy, old) {
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return old;
    if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? "left" : "right";
    return dy < 0 ? "up" : "down";
  }

  M.engine.mapPet = {
    addItems: function (items, player, follower, dt) {
      checkWait -= dt;
      if (checkWait <= 0) {
        unlocked = isUnlocked();
        checkWait = 2;
        if (pet) pet.sprite = skin(); // 황금 옷으로 갈아입기
      }
      if (!unlocked || !player) return;
      var lead = follower || player;
      if (!pet) {
        pet = { id: "pet_mimi", name: "미미", sprite: skin(), col: 0, px: lead.px - 30, py: lead.py + 4,
          facing: "down", near: false, h: 70, pose: null, lift: 0, tilt: 0, squash: 1 };
        hist = [];
      }
      // 앞사람 위치를 0.35초 늦게 따라감 + 살짝 옆으로 비켜서
      hist.push({ x: lead.px, y: lead.py, t: 0 });
      for (var i = 0; i < hist.length; i++) hist[i].t += dt;
      while (hist.length > 2 && hist[1].t > 0.35) hist.shift();
      var tg = hist[0];
      var side = lead.facing === "left" ? 30 : lead.facing === "right" ? -30 : 26;
      var tx = tg.x + side, ty = tg.y + 6;
      var dx = tx - pet.px, dy = ty - pet.py, dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 420) { pet.px = tx; pet.py = ty; dist = 0; } // 너무 멀면 순간이동
      var moving = dist > 6;
      if (moving) {
        var sp = Math.min(dist, Math.max(120, dist * 4.5) * dt);
        pet.px += (dx / dist) * sp;
        pet.py += (dy / dist) * sp;
        pet.facing = facingOf(dx, dy, pet.facing);
        phase += dt * 11;
        idle = 0;
        danceAt = 2 + Math.random() * 2;
      } else {
        idle += dt;
        phase = 0;
      }

      // 자세: 걷기(콩콩 뜀) / 춤 / 졸기
      pet.zzz = false;
      if (moving) {
        pet.pose = null;
        pet.lift = Math.abs(Math.sin(phase)) * 11;          // 강시답게 두 발 모아 콩콩
        pet.squash = 1 - Math.max(0, Math.cos(phase * 2)) * 0.05;
        pet.tilt = Math.sin(phase) * 0.05;
      } else if (idle > danceAt && idle < danceAt + 2.4) {
        pet.pose = "dance";
        pet.lift = Math.abs(Math.sin(idle * 8)) * 5;
        pet.squash = 1;
        pet.tilt = Math.sin(idle * 8) * 0.08;
      } else if (idle > 9) {
        pet.pose = "sleepy";
        pet.lift = 0;
        pet.squash = 1 + Math.sin(idle * 1.6) * 0.012;    // 숨쉬기
        pet.tilt = Math.sin(idle * 0.8) * 0.04;            // 꾸벅꾸벅
        pet.zzz = true;
      } else {
        pet.pose = idle > 0.4 ? "front" : null;
        pet.lift = Math.abs(Math.sin(idle * 3)) * (idle < 1 ? 3 : 0.6);
        pet.squash = 1;
        pet.tilt = 0;
      }
      items.push({ kind: "npc", y: pet.py, obj: pet });
    },
    info: function () { return pet ? { px: Math.round(pet.px), py: Math.round(pet.py), pose: pet.pose, unlocked: unlocked } : { unlocked: unlocked }; }
  };
})();
