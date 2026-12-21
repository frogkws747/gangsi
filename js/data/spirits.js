/**
 * 원귀·악귀 도감 (배틀 상대 → 이기면 정화 → 동료(배틀 파티) + 펫(마을에서 따라다님))
 * - 배틀마다 아직 정화 못 한 원귀가 순서대로 1마리씩 나온다 (battle_spirits.js)
 * - song: 그 원귀의 음원이 나오면 곡 id 를 적는다 → 그 곡으로 싸우면 익스퍼트 난이도
 *   (곡이 없을 때는 쉬운 난이도: 처음 배우는 사람도 이길 수 있게)
 * - 그림: assets/chars/ev_<id>_{full,portrait,front,back,left,right,action,action2}.webp
 *   action = 기술 1, action2 = 기술 2
 * - 진행: localStorage "gangsi_spirits_v1" = { won: [정화한 순서대로 id] }
 * 마을(index.html)과 배틀(battle.html) 둘 다 불러 쓴다. window.GangsiSpirits
 */
(function () {
  var LIST = [
    { id: "gaksital", name: "각시탈 인형귀", color: "#ff5a5a", feel: "burn", skills: ["실 묶기", "인형 저주"] },
    { id: "dalgyal", name: "달걀귀신", color: "#b48cff", feel: "sleep", skills: ["거울 저주", "공허 파동"] },
    { id: "mukkae", name: "배달 먹깨비", color: "#ff8a2a", feel: "fire", skills: ["몽둥이 내리치기", "불꽃 한입"] },
    { id: "yageun", name: "야근 처녀귀신", color: "#6fe6ff", feel: "ice", skills: ["원혼의 비명", "머리채 휘두르기"] },
    { id: "mulgwi", name: "장마 물귀신", color: "#4fd2ff", feel: "ice", skills: ["물보라", "우산 찌르기"] },
    { id: "geuseun", name: "골목 그슨대", color: "#7dff4a", feel: "burn", skills: ["그림자 할퀴기", "어둠 솟구침"] },
    { id: "jangsan", name: "장산범", color: "#ff7a8a", feel: "sleep", skills: ["야수 할퀴기", "흉내 포효"] },
    { id: "gumiho", name: "네온 구미호", color: "#ff6ad5", feel: "fire", skills: ["여우불", "꼬리 치기"] },
    { id: "heukmu", name: "흑무당", color: "#c05aff", feel: "burn", skills: ["저주 굿", "부정 파동"] },
    { id: "dueoksini", name: "폭주 두억시니", color: "#ff3a6a", feel: "fire", skills: ["해골 부수기", "광란의 포효"] },
    { id: "bulgasal", name: "불가살이", color: "#ffa23a", feel: "fire", skills: ["쇠 부수기", "쇳물 포효"] },
    { id: "heuksaja", name: "흑사자", color: "#e0303a", feel: "ice", skills: ["쇠사슬 결박", "그림자 베기"] }
  ];
  var KEY = "gangsi_spirits_v1";
  var V = "?v=1";

  function load() {
    try {
      var s = JSON.parse(window.localStorage.getItem(KEY) || "null");
      if (s && s.won && s.won.length != null) return s;
    } catch (e) {}
    return { won: [] };
  }
  function byId(id) {
    for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
    return null;
  }

  window.GangsiSpirits = {
    LIST: LIST,
    byId: byId,
    img: function (id, pose) { return "./assets/chars/ev_" + id + "_" + pose + ".webp" + V; },
    won: function () { return load().won.filter(byId); },
    isWon: function (id) { return load().won.indexOf(id) >= 0; },
    // 정화(이김) 기록 → 동료 + 펫
    purify: function (id) {
      if (!byId(id)) return;
      var s = load();
      if (s.won.indexOf(id) < 0) s.won.push(id);
      try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    },
    // 다음 상대: 아직 정화 못 한 원귀를 순서대로. 다 정화했으면 돌아가며 다시
    next: function () {
      var w = load().won;
      for (var i = 0; i < LIST.length; i++) if (w.indexOf(LIST[i].id) < 0) return LIST[i];
      return LIST[Math.floor(Math.random() * LIST.length)];
    },
    expert: function (sp) { return !!(sp && sp.song); }
  };
})();
