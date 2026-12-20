/**
 * 곡 3 — 강시 화랑의 곡 「도심의 사이렌」 (빠르고 센 곡)
 * - 분석값: 141 BPM, 첫 박 0.125초, 1마디 = 1.70초, 소리는 120초까지
 * - 흐름: 인트로(0~4마디) → 1부(4~24) → 짧은 쉼(24~26) → 2부(26~43) → 브리지(43~52) → 끊어치기(52~56) → 절정(56~68) → 끝(68~)
 * - 배경(stage_scenery.js): 타이틀 → 만화 3컷이 한 장씩 들어와 쌓였다가 컷마다 확대 → 수묵+경광등 → 포스터 훑기 → 만화 다시 → 마지막 타이틀
 * - 판정 반응: 먹물 튀김 + 부적 종이 (hit: "ink"), 그림은 번쩍 컷 전환(fade 0)
 * stage_chart.js 다음에 불러온다 (play.html?song=hwarang_siren 로 고름)
 */
(function () {
  var L = window.GangsiLab;
  var S = L.stage;
  var bar = function (n) { return 0.125 + n * 4 * (60 / 141); };
  var P = "./assets/stage/hwarang_";
  var COMIC = [
    { src: P + "panel1.webp?v=1", pan: [0.08, 0.6] },  // 옥상 위 그림자 → 아래 추격전
    { src: P + "panel2.webp?v=1", pan: [0.2, 0.86] },  // 잔상을 남기며 뛰어내림
    { src: P + "panel3.webp?v=1", pan: [0.3, 0.86] }   // 사건 해결, 돌아서는 화랑
  ];

  S.SONGS.hwarang_siren = {
    id: "hwarang_siren",
    title: "도심의 사이렌",
    artist: "강시 화랑의 곡 · 이단 강시 사무소 OST",
    owner: "hwarang",
    ownerName: "화랑",
    cover: "./assets/stage/hwarang_title.webp?v=1",
    preview: 44,
    lpColor: "#e0352b",
    url: "./assets/stage/hwarang_city_siren.mp3",
    backgrounds: [],
    clips: {},
    scenery: {
      fade: 0,
      hit: "ink",
      dancer: "./assets/chars/hwarang_action.webp?v=1",
      scenes: [
        { src: P + "title.webp?v=1", from: 0, fx: "paper", focus: 0.5, focusY: 0.48 },
        { comic: COMIC, from: bar(4), step: bar(2) - bar(0), panDur: bar(4) - bar(0), fx: "speed", siren: true },
        { src: P + "ink.webp?v=1", from: bar(24), fx: "paper", focus: 0.5, siren: true },
        { src: P + "poster.webp?v=1", from: bar(26), fx: "paper", focus: 0.5, panY: [0.05, 0.95] },
        { comic: COMIC, from: bar(43), step: bar(1) - bar(0), panDur: bar(2) - bar(0), fx: "speed", siren: true },
        { src: P + "ink.webp?v=1", from: bar(52), fx: "paper", focus: 0.5, siren: true },
        { src: P + "panel2.webp?v=1", from: bar(56), fx: "speed", pan: [0.15, 0.9], siren: true },
        { src: P + "panel3.webp?v=1", from: bar(62), fx: "paper", pan: [0.3, 0.86], siren: true },
        { src: P + "title.webp?v=1", from: bar(68), fx: "paper", focus: 0.5, focusY: 0.48 }
      ]
    },
    bpm: 141,
    firstBeatSec: 0.125,
    beatsPerBar: 4,
    endSec: 120.5,
    sections: [
      { type: "dance", name: "도심의 사이렌", fromBar: 0, toBar: 4 },
      { type: "play", phase: 1, name: "옥상 위의 그림자", fromBar: 4, toBar: 24, pattern: "h1", leadBeats: 4 },
      { type: "dance", name: "경광등이 번쩍!", fromBar: 24, toBar: 26 },
      { type: "play", phase: 2, name: "잔상 질주", fromBar: 26, toBar: 43, pattern: "h2", leadBeats: 2 },
      { type: "play", phase: 2, name: "먹물 폭풍", fromBar: 43, toBar: 52, pattern: "h2b", leadBeats: 2 },
      { type: "dance", name: "화랑 출동!", fromBar: 52, toBar: 56 },
      { type: "play", phase: 3, name: "일도양단 추격", fromBar: 56, toBar: 68, pattern: "h3", leadBeats: 2 },
      { type: "dance", name: "사건 해결", fromBar: 68, toBar: 71 }
    ]
  };

  // 빠른 곡(1박 0.43초): 2박 획 위주, 절정에서만 1박 획. [획 id, 획 박자 수, 쉬는 박]
  S.PATTERNS.h1 = [["hline", 2, 2], ["vline", 2, 2], ["giyeok", 2, 2], ["vshape", 2, 2]];
  S.PATTERNS.h2 = [["zigzag", 2, 2], ["digeut", 2, 2], ["vshape", 1, 1], ["hline", 1, 1], ["rieul", 3, 1], ["curve", 2, 2]];
  S.PATTERNS.h2b = [["stairs", 3, 1], ["vital", 2, 2], ["vshape", 1, 1], ["vline", 1, 1], ["circle", 3, 1]];
  S.PATTERNS.h3 = [["vital", 2, 2], ["zigzag", 2, 2], ["vshape", 1, 1], ["hline", 1, 1], ["digeut", 2, 2], ["rieul", 3, 1], ["giyeok", 1, 1], ["vline", 1, 1]];

  S.SONG_ORDER.push("hwarang_siren");

  try {
    var q = new URLSearchParams(window.location.search).get("song");
    if (q && S.SONGS[q]) S.SONG = S.SONGS[q];
  } catch (err) {}
})();
