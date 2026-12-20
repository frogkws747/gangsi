/**
 * 부적 대전 — 화면 연결 (battle v2)
 * - stage_main.js 의 리듬게임을 그대로 쓰고, S.arena 로 강시 춤 화면 대신 줄다리기 전장을 끼운다
 * - 시작 화면: 내 파티(메인곡 표시) + 1·2·3페이즈 곡 고르기 (기억됨)
 * - 상대(AI)는 같은 채보 박자에 확률로 판정을 내며 공격
 * stage_main.js 보다 먼저 불러온다
 */
(function () {
  var L = window.GangsiLab;
  var S = L.stage;
  var B = S.battle;
  function $(id) { return document.getElementById(id); }

  S.layout.fieldShare = 0.6; // 가로 화면: 전장 60% · 부적판 40%
  // 배틀에서는 네온 배경 영상 · 댄스 클립을 쓰지 않는다 (전장이 대신)
  S.SONG.backgrounds = [];
  S.neon.update = function () {};
  S.neon.draw = function () {};

  var MY_POOL = ["mimi", "go", "wisp", "water"];
  var AI_POOL = ["e_wander", "e_red", "e_shadow"];
  var AI_PICKS = ["t_metal", "t_ballad", "ga_rock"];
  var KEY = "gangsi_battle_picks_v1";
  var picks = ["ga_rock", "t_lullaby", "ga_rock"];
  try {
    var saved = JSON.parse(window.localStorage.getItem(KEY) || "null");
    if (saved && saved.length === 3) picks = saved;
  } catch (e) {}

  // ---------- 시작 화면: 파티 · 페이즈 곡 고르기 ----------
  function fanNames(trackId) {
    return MY_POOL.filter(function (u) { return B.UNITS[u].theme === trackId; }).map(function (u) { return B.UNITS[u].name; });
  }

  function renderPicker() {
    $("party-list").innerHTML = MY_POOL.map(function (u) {
      var tr = B.track(B.UNITS[u].theme);
      return "<span class=\"party-chip\">" + B.UNITS[u].name + " <small>🎵" + tr.genre + "</small></span>";
    }).join("");
    var html = "";
    [0, 1, 2].forEach(function (ph) {
      html += '<div class="pick-row"><b>' + (ph + 1) + "페이즈</b>";
      B.TRACKS.forEach(function (tr) {
        var el = B.ELEMENTS[tr.el];
        var fans = fanNames(tr.id);
        html += '<button class="pick-chip' + (picks[ph] === tr.id ? " on" : "") + '" data-ph="' + ph + '" data-id="' + tr.id + '">' +
          el.icon + " " + tr.genre + (fans.length ? ' <span class="fan">🎵' + fans.join("·") + "</span>" : "") + "</button>";
      });
      var cur = B.track(picks[ph]);
      var ce = B.ELEMENTS[cur.el];
      var cf = fanNames(cur.id);
      html += '<span class="pick-info">' + ce.name + " · " + ce.desc +
        (cf.length ? (cur.el === "ice" || cur.el === "sleep" ? " · 🎵군중제어↑" : " · 🎵공격력 +" + cf.length * 20 + "%") : "") +
        (cur.test ? " <i>(시험: Gravity Anchor로 연주)</i>" : "") + "</span></div>";
    });
    $("phase-pick").innerHTML = html;
  }
  $("phase-pick").addEventListener("click", function (e) {
    var b = e.target.closest(".pick-chip");
    if (!b) return;
    picks[+b.dataset.ph] = b.dataset.id;
    try { window.localStorage.setItem(KEY, JSON.stringify(picks)); } catch (err) {}
    renderPicker();
  });
  renderPicker();

  // ---------- 리듬게임 ↔ 전투 연결 ----------
  var aiTimes = [], aiIdx = 0, lastPhase = 0, seed = 1;

  function phaseOf(sec, chart) {
    if (!sec) return lastPhase || 1;
    if (sec.type === "play") return sec.phase;
    var nx = chart.sections[sec.index + 1];
    return nx && nx.phase ? nx.phase : 3;
  }

  var chartRef = null;
  S.arena = {
    reset: function (chart) {
      chartRef = chart;
      seed = (Date.now() & 0xffff) + 1;
      B.setup({ myPool: MY_POOL, myPicks: picks.slice(), aiPool: AI_POOL, aiPicks: AI_PICKS, seed: seed });
      // 상대도 같은 채보 박자에 공격 (조금씩 어긋나게)
      aiTimes = chart.notes.map(function (n, i) { return n.t1 + 0.12 + ((i * 37) % 10) / 50; });
      aiIdx = 0;
      lastPhase = 0;
    },
    hit: function (g) { B.attack(B.me, g); },
    miss: function () { B.attack(B.me, "MISS"); },
    update: function (t, dt, sec) {
      var ph = phaseOf(sec, chartRef);
      if (ph !== lastPhase) {
        lastPhase = ph;
        B.phase = ph;
        var tr = B.phaseTrack(B.me);
        var el = B.ELEMENTS[tr.el];
        var fans = B.fans(B.me).length;
        if (B.banner) B.banner(ph + "페이즈 · " + el.icon + " " + tr.genre + (fans ? " 🎵메인곡!" : ""), el.color);
      }
      while (aiIdx < aiTimes.length && t >= aiTimes[aiIdx]) {
        B.attack(B.ai, B.aiGrade());
        aiIdx++;
      }
      B.tick(t, dt);
    },
    over: function () { return !!B.result && B.endT > 1.4; },
    draw: function (ctx, t, r, bounce) { B.draw(ctx, t, r, bounce); }
  };

  S.onFinish = function () {
    var c = S.debug.getCounts();
    var played = c.PERFECT + c.GREAT + c.GOOD + c.MISS;
    var acc = played ? Math.round(((c.PERFECT + c.GREAT * 0.85 + c.GOOD * 0.65) / played) * 1000) / 10 : 0;
    var res = B.judgeEnd();
    var win = res === "win";
    $("result-title").textContent = win ? "⚔️ 승리!" : res === "draw" ? "🤝 무승부" : "패배…";
    var how = B.byHp ? "3페이즈 종료 · 남은 체력 판정" : win ? "원귀 대장 격파!" : "이단이 쓰러짐";
    var rows = [
      ["결과", how],
      ["남은 체력", "나 " + B.me.hp + " : " + B.ai.hp + " 상대"],
      ["준 피해", B.me.stats.dmg],
      ["🎰 릴 3개 맞춤", B.me.stats.triples + "번"],
      ["군중제어 성공", B.me.stats.cc + "번"],
      ["정확도", acc + "% (" + played + "획)"],
      ["페이즈 곡", picks.map(function (id) { return B.ELEMENTS[B.track(id).el].icon + B.track(id).genre; }).join(" → ")]
    ];
    var html = '<div class="res-big">' + (win ? "WIN" : res === "draw" ? "DRAW" : "LOSE") + "</div>";
    rows.forEach(function (r) {
      html += '<div class="res-row"><span>' + r[0] + "</span><b>" + r[1] + "</b></div>";
    });
    $("result-body").innerHTML = html;
  };

  S.battleDebug = { picks: function () { return picks; } };
})();
