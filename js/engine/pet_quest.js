/**
 * 펫 얻기 퀘스트 (pet_quest) — 펫마다 같은 틀로 "말 걸기 → 심부름 → 다시 말 걸기 → 동료!" 를 만든다.
 *
 * 새 펫 추가 = 아래 PETS 에 한 덩어리 추가하면 끝.
 *   npc   : 아직 동료가 아닐 때 지도에 서 있는 자리 { map, col, row, facing }
 *   steps : 차례대로 깨는 단계. at 이 "npc" 면 그 펫에게 가서 말 걸기, { map, col, row } 면 그 칸 근처로 가기.
 *           say(대사 여러 줄), tracker(위쪽 퀘스트 안내), item(얻는 물건 이름), join(true 면 이 단계를 깨면 동료)
 *   wait  : 아직 심부름 중일 때 펫에게 다시 말 걸면 하는 말
 *   night : true 면 밤에만 지도에 나타나고 말을 걸 수 있다
 *   unknown : 동료가 되기 전(이름을 모를 때) 대화창에 보이는 이름
 *   purify: 마지막 단계에 두면 대화 끝에 그 곡(정화의 부적)을 플레이하러 간다. 완주하고 돌아오면 after 대사 → 동료.
 *           완주 못 하고 돌아오면 다시 말 걸 때 retry 대사 → 다시 도전. (play.html ?from=pet 이 완주를 기록)
 *   album : 동료가 되면 함께 얻는 앨범 { title, song } — rewards.give("pet_" + id) 로 그 곡이 열린다(stage_records.js)
 * 진행 상황은 localStorage "gangsi.petQuest" 에 저장. 주소 ?petreset=1 은 처음부터, ?pet=nabi 는 바로 얻기(시험용).
 * 미미는 처음부터 함께하는 펫이라 여기 없다(mimi_pet.js 가 owned() 목록 앞에 붙인다).
 * map_travel.js 뒤에 불러온다.
 */
(function () {
  var M = window.Moshan;
  var R = M && M.engine && M.engine.mapRenderer;
  if (!R) return;
  var TILE = 85;

  // 대사 한 줄은 글자 그대로(펫이 말함) 또는 { who: "idan", text } (다른 사람이 말함 — 얼굴·이름이 바뀜)
  var SPEAKERS = { idan: { name: "김이단", face: "./assets/chars/kim_idan_portrait.webp?v=1" } };
  var I = "\u0001"; // 줄 앞에 붙이면 이단이 말함(물건을 주웠을 때 같은 혼잣말)
  var PETS = [
    {
      // 「막내를 기다리는 강시」 — 등산객들이 본 "고양이 안은 강시"가 바로 나비. 이름도 살던 곳도 잊었다.
      id: "nabi", name: "나비", unknown: "고양이 안은 강시", sprite: "nabi", h: 88,
      album: { title: "나비의 앨범", song: "nabi_sunday" }, // 동료가 되면 함께 얻는 앨범(곡 고르기에 열림)
      face: "./assets/chars/nabi_portrait.webp?v=1",
      npc: { map: "mountainTop", col: 2, row: 13, facing: "right" },
      night: true, // 강시라 밤에만 나타난다(시간 바꾸기: map_time.js)
      steps: [
        {
          at: "npc",
          say: [
            "…! 도, 도사님이세요? 해치지 마세요… 저 아무한테도 나쁜 짓 안 했어요.",
            "저는… 제 이름도, 어디 살았는지도 기억이 안 나요. 머릿속에 <b>방울 소리</b>만 딸랑딸랑 남아 있어요.",
            "그런데 매일 밤 이 아이가 산을 올라와서 제 품에 안겨요. 꼭 저를 아는 것처럼요.",
            "근데 오늘은… 이 아이 목에 늘 달려 있던 <b>방울 이름표</b>가 없어요. 올라오는 길, <b>중턱 신목</b> 근처에서 잃어버렸나 봐요.",
            "찾아 주실 수 있어요? 그 방울 소리를 들으면… 뭔가 기억날 것 같아요."
          ],
          tracker: "고양이의 방울 이름표 찾기 · 밤산 중턱 왼쪽 위 신목으로"
        },
        {
          at: { map: "mountainMid", col: 2, row: 7 },
          item: "방울 이름표",
          say: [
            I + "신목 뿌리 틈에서 작은 방울이 딸랑… 고양이 목걸이에 달린 <b>방울 이름표</b>를 주웠다.",
            I + "이름표 뒷면에 삐뚤빼뚤한 아이 글씨. <b>\"모산리 나비네 막내\"</b>",
            I + "…주인을 잃은 고양이가, 매일 산책하듯 이 산을 올라 누군가를 찾아가고 있었던 걸까."
          ],
          tracker: "방울 이름표를 고양이 안은 강시에게 · 밤산 정상(밤)"
        },
        {
          at: "npc",
          // 마지막: 정화의 부적 — 나비의 노래에 맞춰 부적을 끝까지 그리면(곡 완주) 미련이 풀리고 동료 + 앨범
          purify: { song: "nabi_sunday", button: "✨ 정화의 부적 그리기" },
          say: [
            "(딸랑—) …이 소리. 이 소리예요.",
            "\"나비네 막내\"… 나비. 제 이름이… <b>나비</b>였어요.",
            "막내야… 너였구나. 내가 없어진 뒤로도 그동안 혼자 날 찾아 산을 올라왔구나…",
            "스님이 그러셨어요. 정이 남은 강시는 떠날 곳도 없이 산을 떠돈다고. …도사님, 저 이제 어떻게 해요?",
            I + "\"퇴치는 안 해. 대신 이거— <b>정화의 부적</b>. 미련은 풀어 주고, 마음엔 평온만 남겨 주는 부적이야.\"",
            I + "\"이 부적은 붓을 끝까지 놓지 않고 그려야 효험이 있어. 네 노래에 맞춰 그려 줄게. 막내도 옆에서 잘 들어.\"",
            "제 노래요…? (딸랑—) …응, 기억나요. 막내 재울 때 부르던 노래. …불러 볼게요."
          ],
          retry: [
            "도사님… 아직 가슴 한쪽이 무거워요. 노래가 끝까지 닿지 않았나 봐요.",
            I + "\"걱정 마. 부적은 몇 번이고 다시 그리면 돼. 이번엔 끝까지 간다.\""
          ],
          // 곡을 끝까지 그리고 마을로 돌아오면
          after: [
            "…신기해요. 가슴이 하나도 안 무거워요. 미련 대신 따뜻한 것만 남았어요.",
            I + "\"이제 산에 묶여 있을 이유는 없지. 같이 가자, 나비. 막내도.\"",
            "…같이요? 정말요? …네! 오늘부터 도사님 일행이에요. 미미야, 잘 부탁해! 막내도 인사해~ 야옹!"
          ]
        }
      ],
      wait: "막내의 방울 이름표… 중턱 신목 근처에 있을 거예요. 부탁해요, 도사님."
    }
  ];

  // ---------- 저장 ----------
  var KEY = "gangsi.petQuest";
  var st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { st = {}; }
  try {
    if (/[?&]petreset=1/.test(location.search)) {
      st = {};
      // 동료 앨범 보상도 되돌리기(곡이 다시 잠김)
      var rw = JSON.parse(localStorage.getItem("gangsi_rewards_v1") || "{}") || {};
      PETS.forEach(function (p) { delete rw["pet_" + p.id]; });
      localStorage.setItem("gangsi_rewards_v1", JSON.stringify(rw));
      localStorage.removeItem("gangsi_pet_purify");
    }
    var q = /[?&]pet=(\w+)/.exec(location.search);
    if (q) PETS.forEach(function (p) { if (p.id === q[1]) st[p.id] = p.steps.length; });
  } catch (e) {}
  // 동료가 된 펫의 앨범 보상 주기(예전에 깬 저장도 챙김)
  function giveAlbum(p) {
    var Rw = window.GangsiLab && window.GangsiLab.rewards;
    if (!p.album || !Rw || !Rw.give) return false;
    var fresh = Rw.give("pet_" + p.id);
    if (fresh && M.engine.refreshMenu) try { M.engine.refreshMenu(); } catch (e) {}
    return fresh;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function stepOf(p) { return st[p.id] || 0; }
  function owned(p) { return stepOf(p) >= p.steps.length; }
  function isNight() { var T = M.engine.mapTime; return T ? T.isNight() : true; }
  function here(p, info) { return !owned(p) && info.mapId === p.npc.map && (!p.night || isNight()); } // 지금 지도에 서 있나

  // ---------- 화면(대화창 · 퀘스트 안내 · 동료 축하) ----------
  var ui = document.getElementById("village-ui");
  function mk(tag, cls, parent) { var e = document.createElement(tag); e.className = cls; (parent || ui).appendChild(e); return e; }
  var box = null, face, nameEl, textEl, nextBtn, tracker, joinEl;
  function buildUi() {
    if (box || !ui) return;
    box = mk("div", "v-dialog pq-dialog hidden");
    face = mk("img", "v-dialog-face pq-face", box);
    nameEl = mk("p", "v-dialog-name pq-name", box);
    textEl = mk("p", "v-dialog-text", box);
    nextBtn = mk("button", "btn-primary pq-next", box);
    nextBtn.type = "button";
    nextBtn.addEventListener("click", nextLine);
    tracker = mk("div", "pq-tracker hidden");
    joinEl = mk("div", "pq-join hidden");
  }
  var talk = null; // { pet, lines, i, done }
  function openTalk(p, lines, done, lastLabel) {
    buildUi();
    if (!box) return;
    talk = { pet: p, lines: lines, i: 0, done: done, last: lastLabel };
    showLine();
    box.classList.remove("hidden");
    document.body.classList.add("pq-open"); // 대화 중엔 아래쪽 다른 버튼 숨기기
  }
  function showLine() {
    var ln = talk.lines[talk.i], p = talk.pet, who = null, text = ln;
    if (typeof ln === "string" && ln.charAt(0) === I) { who = "idan"; text = ln.slice(1); }
    else if (ln && typeof ln === "object") { who = ln.who; text = ln.text; }
    var sp = who && SPEAKERS[who];
    face.src = sp ? sp.face : p.face;
    nameEl.textContent = sp ? sp.name : owned(p) ? p.name + " · 동료" : (p.unknown || p.name) + " · 펫 퀘스트"; // 이름을 되찾기 전엔 '이름 모를' 이름으로
    textEl.innerHTML = text;
    nextBtn.textContent = talk.i < talk.lines.length - 1 ? "다음 ▶" : (talk.last || "알겠어!");
  }
  function nextLine() {
    if (!talk) return;
    if (talk.i < talk.lines.length - 1) { talk.i++; showLine(); return; }
    var done = talk.done;
    talk = null;
    box.classList.add("hidden");
    document.body.classList.remove("pq-open");
    if (done) done();
  }
  function setTracker() {
    buildUi();
    if (!tracker) return;
    var text = "";
    for (var i = 0; i < PETS.length && !text; i++) {
      var p = PETS[i], s = stepOf(p);
      if (s > 0 && s < p.steps.length) text = (p.steps[s - 1].tracker || "");
      var pd = pending();
      if (pd && pd.pet === p.id && !owned(p)) text = "정화의 부적 다시 그리기 · 밤에 " + (p.unknown || p.name) + "에게";
    }
    tracker.innerHTML = text ? "📜 " + text : "";
    tracker.classList.toggle("hidden", !text);
  }
  var joinTimer = 0;
  function showJoin(p) {
    buildUi();
    if (!joinEl) return;
    var song = p.album && window.GangsiLab && window.GangsiLab.stage && window.GangsiLab.stage.SONGS[p.album.song];
    joinEl.innerHTML = '<img src="' + p.face + '" alt="" /><b>새 동료!</b><span>' + p.name + "(이)가 일행이 되었다</span>" +
      (p.album ? '<em class="pq-album">💿 앨범 획득 · ' + p.album.title + (song ? "<small>「" + song.title + "」 곡이 열렸어요</small>" : "") + "</em>" : "");
    joinEl.classList.remove("hidden");
    joinTimer = p.album ? 4.6 : 3.2;
    var sfx = window.GangsiLab && window.GangsiLab.sfx;
    try { if (sfx && sfx.tick) { sfx.tick(0); setTimeout(function () { sfx.tick(4); }, 120); setTimeout(function () { sfx.tick(8); }, 240); } } catch (e) {}
  }

  // ---------- 단계 진행 ----------
  // ---------- 정화의 부적(곡 플레이) ----------
  var PKEY = "gangsi_pet_purify"; // { pet, song, at, cleared } — play.html(stage_play.js)이 완주하면 cleared = true
  function pending() { try { return JSON.parse(localStorage.getItem(PKEY) || "null"); } catch (e) { return null; } }
  function startPurify(p, step) {
    try { localStorage.setItem(PKEY, JSON.stringify({ pet: p.id, song: step.purify.song, at: Date.now() })); } catch (e) {}
    var diff = "";
    try { diff = localStorage.getItem("gangsi.diff") || ""; } catch (e) {}
    location.href = "./play.html?song=" + encodeURIComponent(step.purify.song) + "&from=pet&pet=" + p.id + (diff ? "&diff=" + diff : "");
  }
  // 곡을 끝까지 그리고 마을로 돌아왔으면: after 대사 → 동료 + 앨범
  function finishPurify() {
    var pd = pending();
    if (!pd || !pd.cleared) return;
    try { localStorage.removeItem(PKEY); } catch (e) {}
    for (var i = 0; i < PETS.length; i++) {
      var p = PETS[i];
      if (p.id !== pd.pet || owned(p)) continue;
      var step = p.steps[p.steps.length - 1];
      st[p.id] = p.steps.length;
      save();
      setTracker();
      openTalk(p, step.after || [], function () { giveAlbum(p); showJoin(p); });
      return;
    }
  }

  function advance(p) {
    var s = stepOf(p), step = p.steps[s];
    if (step.purify) {
      var pd = pending();
      var again = pd && pd.pet === p.id && step.retry;
      openTalk(p, again ? step.retry : step.say, function () { startPurify(p, step); }, step.purify.button);
      return;
    }
    openTalk(p, step.say, function () {
      st[p.id] = s + 1;
      save();
      setTracker();
      if (step.join) { giveAlbum(p); showJoin(p); }
    });
  }
  function near(info, map, col, row) {
    return info.mapId === map && Math.abs(info.col - col) <= 1 && Math.abs(info.row - row) <= 1;
  }
  var lastKey = "";
  function check(info) {
    var key = info.mapId + ":" + info.col + "," + info.row + (isNight() ? "n" : "d");
    if (key === lastKey || info.moving || talk) return;
    lastKey = key;
    for (var i = 0; i < PETS.length; i++) {
      var p = PETS[i], s = stepOf(p);
      if (owned(p)) continue;
      var at = p.steps[s].at;
      var atNpc = here(p, info) && near(info, p.npc.map, p.npc.col, p.npc.row);
      if (at === "npc" && atNpc) { advance(p); return; }
      if (at !== "npc" && near(info, at.map, at.col, at.row)) { advance(p); return; }
      if (atNpc && s > 0) { openTalk(p, [p.wait], null); return; }
    }
  }

  // ---------- 지도 위: 아직 동료가 아닌 펫 세우기 + 머리 위 표시 ----------
  var npcObj = {};
  function npcOf(p) {
    if (!npcObj[p.id]) {
      npcObj[p.id] = { id: "pet_npc_" + p.id, name: p.name, sprite: p.sprite, col: p.npc.col, row: p.npc.row,
        px: p.npc.col * TILE + TILE / 2, py: p.npc.row * TILE + TILE * 0.62, facing: p.npc.facing || "down", near: false, h: p.h };
    }
    return npcObj[p.id];
  }
  var Pet = M.engine.mapPet;
  if (Pet) {
    var baseAdd = Pet.addItems;
    Pet.addItems = function (items, player, follower, dt) {
      var info = R.getInfo();
      for (var i = 0; i < PETS.length; i++) {
        var p = PETS[i];
        if (!here(p, info)) continue;
        var o = npcOf(p);
        o.near = Math.abs(info.col - o.col) <= 1 && Math.abs(info.row - o.row) <= 1;
        items.push({ kind: "npc", y: o.py, obj: o });
      }
      baseAdd(items, player, follower, dt);
    };
  }

  function bubble(ctx, x, y, mark, t) {
    y -= Math.abs(Math.sin(t * 4)) * 6;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = mark === "!" ? "#ffd23f" : "#9fd8ff";
    ctx.strokeStyle = "#2a1b06";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -18, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2a1b06";
    ctx.font = "900 20px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(mark, 0, -11);
    ctx.restore();
  }
  function sparkle(ctx, x, y, t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (var k = 0; k < 5; k++) {
      var a = Math.max(0, Math.sin(t * 3 + k * 1.3));
      ctx.fillStyle = "rgba(255,230,140," + (a * 0.9).toFixed(2) + ")";
      var sx = x + Math.cos(k * 2.1 + t) * 22, sy = y - 30 + Math.sin(k * 1.7 + t * 1.3) * 18;
      ctx.fillRect(sx - 1, sy - 5, 2, 10);
      ctx.fillRect(sx - 5, sy - 1, 10, 2);
    }
    ctx.restore();
  }

  var time = 0, tracked = false;
  var baseRender = R.render;
  R.render = function (ctx, dt) {
    baseRender(ctx, dt);
    time += dt || 0.016;
    if (!tracked) { tracked = true; setTracker(); PETS.forEach(function (p) { if (owned(p)) giveAlbum(p); }); finishPurify(); }
    if (joinTimer > 0 && (joinTimer -= dt) <= 0 && joinEl) joinEl.classList.add("hidden");
    var TR = M.engine.mapTravel;
    if (TR && TR.busy()) return;
    var info = R.getInfo();
    try {
      check(info);
      for (var i = 0; i < PETS.length; i++) {
        var p = PETS[i], s = stepOf(p);
        if (owned(p)) continue;
        var at = p.steps[s].at;
        if (here(p, info)) {
          var o = npcOf(p);
          bubble(ctx, o.px - info.camX, o.py - info.camY - p.h - 8, at === "npc" ? (s === 0 ? "!" : "?") : "…", time);
        }
        if (at !== "npc" && info.mapId === at.map) sparkle(ctx, at.col * TILE + TILE / 2 - info.camX, at.row * TILE + TILE * 0.62 - info.camY, time);
      }
    } catch (e) {}
  };

  M.engine.petQuest = {
    pets: PETS,
    // 동료가 된 퀘스트 펫 목록(얻은 차례) → mimi_pet 이 줄줄이 따라오게 그린다
    owned: function () { return PETS.filter(owned).map(function (p) { return { id: p.id, sprite: p.sprite, name: p.name, h: p.h }; }); },
    stepOf: function (id) { for (var i = 0; i < PETS.length; i++) if (PETS[i].id === id) return stepOf(PETS[i]); return -1; },
    talking: function () { return !!talk; },
    reset: function () { st = {}; save(); setTracker(); lastKey = ""; }
  };
})();
