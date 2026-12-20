/**
 * 부적 대전 — 규칙 (battle v2, 줄다리기)
 * - 이단(대장) 앞에 내 강시·원귀 부대, 반대편엔 원귀 대장과 원귀 부대. 가운데 최전선을 서로 밀어붙인다
 * - 획 하나 = 공격 1번: 슬롯 릴 3칸이 판정에 따라 멈추고 → 나온 동료가 부대에 합류/강화 → 부대 전체가 공격
 * - 페이즈마다 고른 곡의 속성(불·얼음·화상·수면)이 그 페이즈 모든 공격에 붙는다
 * - 메인곡 시너지: 파티에 그 곡이 메인곡인 동료가 있으면 → 공격 속성은 공격력 +%, 군중제어는 확률·지속 ↑
 * - 끝: 대장 체력 0 → 즉시 승부, 3페이즈가 끝나면 남은 체력으로 판정
 * - 온라인 대비: 판정은 각자 폰에서, 전투는 "결과(등급·릴) → 계산"만. 같은 결과면 누가 계산해도 같은 전투
 */
(function () {
  var L = window.GangsiLab;
  var S = L.stage;

  // ---------- 데이터 ----------
  var ELEMENTS = {
    fire: { name: "강한 불", icon: "🔥", color: "#ff7a2a", mult: 1.35, desc: "피해 크게" },
    ice: { name: "강한 얼음", icon: "❄️", color: "#7fe0ff", mult: 1.1, desc: "적 느려짐 (힘 -30%)" },
    burn: { name: "불 + 화상", icon: "♨️", color: "#ff4f6a", mult: 1.0, desc: "3초 동안 화상 피해" },
    sleep: { name: "수면 (군중제어)", icon: "💤", color: "#c9a7ff", mult: 0.75, desc: "적 공격을 잠재움" }
  };
  // 곡 카드: 장르 → 속성. 진짜 곡이 생기면 여기에 추가 (test = 지금은 Gravity Anchor 로 대신 연주)
  var TRACKS = [
    { id: "ga_rock", title: "Gravity Anchor", genre: "락", el: "fire" },
    { id: "t_metal", title: "시험용 헤비메탈", genre: "헤비메탈", el: "ice", test: true },
    { id: "t_ballad", title: "시험용 락발라드", genre: "락발라드", el: "burn", test: true },
    { id: "t_lullaby", title: "시험용 자장가", genre: "자장가", el: "sleep", test: true }
  ];
  // 동료(릴 그림). atk = 1단계 공격력, theme = 그 동료의 메인곡
  var UNITS = {
    mimi: { name: "미미", atk: 3, theme: "t_lullaby", kind: "sprite", spr: "mimi", icon: "./assets/chars/mimi_portrait.webp?v=1", heal: 2 },
    go: { name: "고달배", atk: 5, theme: "ga_rock", kind: "sprite", spr: "go_dalbae", icon: "./assets/chars/go_dalbae_portrait.webp?v=1" },
    wisp: { name: "도깨비불", atk: 4, theme: "t_metal", kind: "ghost", color: "#5fb8ff" },
    water: { name: "물귀신", atk: 4, theme: "t_ballad", kind: "ghost", color: "#5fe0b0" },
    e_wander: { name: "떠돌이 원귀", atk: 5, theme: "t_metal", kind: "ghost", color: "#e6dcff" },
    e_red: { name: "붉은 원귀", atk: 5, theme: "ga_rock", kind: "ghost", color: "#ff6a6a" },
    e_shadow: { name: "그림자 원귀", atk: 5, theme: "t_lullaby", kind: "ghost", color: "#9a7ac8" }
  };
  var GRADE = { PERFECT: 1.3, GREAT: 1.0, GOOD: 0.7, MISS: 0 };
  var MAX_UNITS = 6, MAX_LVL = 5, HP = 300, K_DMG = 0.045;
  var AI_ODDS = [["PERFECT", 0.3], ["GREAT", 0.4], ["GOOD", 0.18], ["MISS", 0.12]];

  // 같은 씨앗이면 같은 결과 (온라인에서 양쪽 계산을 맞추기 위함)
  function rng(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var B = (S.battle = { ELEMENTS: ELEMENTS, TRACKS: TRACKS, UNITS: UNITS, HP: HP });

  // 지금 페이즈 곡 · 속성 · 메인곡 동료 수
  B.phaseTrack = function (s) { return B.track(s.picks[B.phase - 1]); };
  B.phaseEl = function (s) { return ELEMENTS[B.phaseTrack(s).el]; };
  B.fans = function (s) {
    var id = B.phaseTrack(s).id;
    return s.pool.filter(function (u) { return UNITS[u].theme === id; });
  };

  B.track = function (id) {
    for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i];
    return TRACKS[0];
  };

  function side(name, pool, picks, commander) {
    return {
      name: name, commander: commander, hp: HP, pool: pool, picks: picks,
      units: [], reels: [pool[0], pool[1], pool[2 % pool.length]],
      slowUntil: 0, burnUntil: 0, sleep: 0, spin: 0, act: 0, hurt: 0, stats: { dmg: 0, hits: 0, triples: 0, cc: 0 }
    };
  }

  B.setup = function (opt) {
    B.me = side("나", opt.myPool, opt.myPicks, "김이단");
    B.ai = side("상대", opt.aiPool, opt.aiPicks, "원귀 대장");
    B.me.foe = B.ai;
    B.ai.foe = B.me;
    B.front = 0.5; // 0 = 내 진영, 1 = 상대 진영
    B.rand = rng(opt.seed || 7);
    B.events = []; // 화면 연출용 (그리기 쪽이 꺼내 씀)
    B.result = null;
    B.endT = 0;
    B.t = 0;
    B.phase = 1;
    B.byHp = false;
  };

  // 릴 멈추기: 판정이 좋을수록 같은 그림이 잘 맞는다
  function rollReels(s, grade) {
    var r = B.rand, p = s.pool;
    function any() { return p[Math.floor(r() * p.length)]; }
    if (grade === "MISS") return null;
    var a = any();
    if (grade === "PERFECT") return r() < 0.25 ? [a, a, a] : [a, a, any()];
    if (grade === "GREAT") return r() < 0.08 ? [a, a, a] : r() < 0.6 ? [a, a, any()] : [a, any(), any()];
    return [a, any(), any()];
  }

  function addUnit(s, id, lv) {
    for (var i = 0; i < s.units.length; i++) {
      if (s.units[i].id === id) {
        s.units[i].lvl = Math.min(MAX_LVL, s.units[i].lvl + lv);
        s.units[i].pop = 0.4;
        return;
      }
    }
    if (s.units.length < MAX_UNITS) s.units.push({ id: id, lvl: Math.min(MAX_LVL, lv), pop: 0.4 });
    else s.units[s.units.length - 1].lvl = Math.min(MAX_LVL, s.units[s.units.length - 1].lvl + 1); // 칸이 꽉 차면 맨 뒤 동료 강화
  }

  function power(s) {
    var p = 6;
    s.units.forEach(function (u) { p += UNITS[u.id].atk * u.lvl; });
    return p;
  }

  function knock(s, lv) {
    if (!s.units.length) return;
    var u = s.units[0]; // 맨 앞 동료가 맞음
    u.lvl -= lv;
    u.hurt = 0.35;
    if (u.lvl <= 0) s.units.shift();
  }

  function hitCommander(s, d, by, kind) {
    if (B.result || d <= 0) return;
    s.hp = Math.max(0, s.hp - d);
    s.hurt = 0.35;
    by.stats.dmg += d;
    B.events.push({ type: "dmg", side: s, amount: d, kind: kind });
    if (s.hp <= 0) B.result = s === B.me ? "lose" : "win";
  }

  /**
   * 공격 1번 (획 1개). s = 공격하는 쪽, grade = 판정
   * 온라인이면 서버가 이 함수를 그대로 돌리면 된다
   */
  B.attack = function (s, grade) {
    if (B.result) return;
    var foe = s.foe;
    var el = B.phaseEl(s);
    var fans = B.fans(s).length; // 메인곡 시너지
    var reels = rollReels(s, grade);
    s.spin = 0.35;
    if (!reels) {
      // MISS: 릴이 헛돌고, 맨 앞 동료가 밀려남
      s.reels = [null, null, null];
      knock(s, 1);
      B.front += s === B.me ? -0.03 : 0.03;
      B.events.push({ type: "miss", side: s });
      return;
    }
    s.reels = reels;
    var triple = reels[0] === reels[1] && reels[1] === reels[2];
    // 나온 동료마다 +1 (같은 그림이 여러 칸이어도 1번), 3개 다 맞으면 +2
    reels.filter(function (id, i) { return reels.indexOf(id) === i; }).forEach(function (id) { addUnit(s, id, triple ? 2 : 1); });
    if (triple) s.stats.triples++;
    if (s.sleep > 0) {
      // 잠든 부대: 이번 공격은 쿨쿨
      s.sleep--;
      B.events.push({ type: "slept", side: s });
      return;
    }
    var slowK = B.t < s.slowUntil ? 0.7 : 1;
    var cc = el === ELEMENTS.ice || el === ELEMENTS.sleep;
    var synergy = 1 + (cc ? 0 : 0.2 * fans); // 공격 속성 + 메인곡 = 공격력 +20%/명
    var dmg = Math.round(power(s) * GRADE[grade] * el.mult * synergy * slowK * (triple ? 1.3 : 1) * K_DMG);
    // 최전선이 상대 진영 깊숙하면 공성 보너스
    var depth = s === B.me ? B.front : 1 - B.front;
    if (depth > 0.75) dmg = Math.round(dmg * 1.3);
    s.act = 0.3;
    s.stats.hits++;
    hitCommander(foe, dmg, s, "hit");
    if (grade !== "GOOD") knock(foe, triple ? 2 : 1);
    B.front += (s === B.me ? 1 : -1) * Math.min(0.05, power(s) * 0.0012 * GRADE[grade]);
    // 속성 효과
    // 군중제어 + 메인곡 = 얼음 지속 +1.5초/명, 잠재우기 확률 +12%/명
    if (el === ELEMENTS.ice) { foe.slowUntil = B.t + 3 + 1.5 * fans; s.stats.cc++; }
    if (el === ELEMENTS.burn) foe.burnUntil = B.t + 3 + fans; // 메인곡이면 화상이 더 오래
    if (el === ELEMENTS.sleep && foe.sleep === 0 && B.rand() < 0.22 + 0.12 * fans) { foe.sleep = 1; s.stats.cc++; B.events.push({ type: "sleep", side: foe }); }
    // 미미: 3개 맞으면 대장 회복
    if (triple && UNITS[reels[0]].heal) s.hp = Math.min(HP, s.hp + UNITS[reels[0]].heal * 5);
    B.events.push({ type: "attack", side: s, el: B.phaseTrack(s).el, triple: triple, dmg: dmg, fans: fans });
  };

  // 매 프레임: 화상 · 최전선 흐름 · 끝까지 밀면 대장에게 큰 피해
  B.tick = function (t, dt) {
    B.t = t;
    [B.me, B.ai].forEach(function (s) {
      ["spin", "act", "hurt"].forEach(function (k) { s[k] = Math.max(0, s[k] - dt); });
      s.units.forEach(function (u) { u.pop = Math.max(0, (u.pop || 0) - dt); u.hurt = Math.max(0, (u.hurt || 0) - dt); });
      if (t < s.burnUntil && !B.result) {
        s.burnAcc = (s.burnAcc || 0) + 0.9 * dt;
        if (s.burnAcc >= 1) { var d = Math.floor(s.burnAcc); s.burnAcc -= d; hitCommander(s, d, s.foe, "burn"); }
      }
    });
    if (B.result) { B.endT += dt; return; }
    var pm = power(B.me) * (t < B.me.slowUntil ? 0.5 : 1);
    var pa = power(B.ai) * (t < B.ai.slowUntil ? 0.5 : 1);
    B.front += (pm - pa) * 0.0001 * dt;
    if (B.front >= 1) { B.front = 0.5; hitCommander(B.ai, 15, B.me, "siege"); B.events.push({ type: "breach", side: B.me }); }
    if (B.front <= 0) { B.front = 0.5; hitCommander(B.me, 15, B.ai, "siege"); B.events.push({ type: "breach", side: B.ai }); }
  };

  // 상대(AI): 내 채보와 같은 박자에 정해진 확률로 판정을 낸다
  B.aiGrade = function () {
    var x = B.rand(), acc = 0;
    for (var i = 0; i < AI_ODDS.length; i++) { acc += AI_ODDS[i][1]; if (x < acc) return AI_ODDS[i][0]; }
    return "GOOD";
  };

  // 3페이즈가 끝났을 때: 남은 체력 → 같으면 최전선
  B.judgeEnd = function () {
    if (B.result) return B.result;
    if (B.me.hp !== B.ai.hp) B.result = B.me.hp > B.ai.hp ? "win" : "lose";
    else B.result = B.front > 0.5 ? "win" : B.front < 0.5 ? "lose" : "draw";
    B.byHp = true;
    return B.result;
  };

  B.power = power;
})();
