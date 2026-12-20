/**
 * 3페이즈 시험판 — 곡 구간표 · 채보 생성 (stage v1)
 * - 시간은 "초"가 아니라 "마디"로 적습니다. 마디 n 의 시작 = firstBeatSec + n × 4 × (60 / bpm)
 * - play 구간: 패턴(획 · 박자 수 · 쉬는 박)을 반복해 노트를 깔고, dance 구간: 노트 없이 강시 춤 영상
 * - Gravity Anchor 분석값: 120 BPM, 첫 박 0.11초, 28~32초·88~96초·114~120초에 소리가 빠지는 브레이크
 */
(function () {
  var L = window.GangsiLab;
  var S = (L.stage = L.stage || {});

  S.SONG = {
    id: "gravity_anchor",
    title: "Gravity Anchor",
    artist: "이단 강시 사무소 OST",
    owner: "mimi", // 음악 저장고 LP 라벨 얼굴 (첫 곡 = 미미의 곡)
    ownerName: "미미",
    cover: "./assets/stage/neon_bagua.jpg", // 곡 고르기 카드 배경
    preview: 62, // 곡 고르기 미리듣기 시작(초)
    lpColor: "#4a6cf0", // 음악 저장고 LP판 라벨 색
    url: "./assets/stage/gravity_anchor.mp3",
    // AI 로 나눈 음원: 드럼+보컬(항상) / 베이스+멜로디(내 연주 = 키음). 못 받으면 url 원곡으로
    stems: { backing: "./assets/stage/ga_backing.mp3", lead: "./assets/stage/ga_lead.mp3" },
    // 곡마다 바뀌는 플레이 배경(영상 mp4 / 그림 jpg). 몇 마디마다 네온처럼 꺼졌다 켜지며 번갈아 나옴
    backgrounds: ["./assets/stage/neon_dance.mp4", "./assets/stage/neon_bagua.jpg"],
    // 영상 클립(소리 없음). fit: cover = 화면 꽉 / contain = 가로 영상을 잘리지 않게
    clips: {
      solo: { src: "./assets/stage/jiangshi_solo.mp4", fit: "cover" },
      dance: { src: "./assets/stage/jiangshi_dance.mp4", fit: "cover" },
      gireok: { src: "./assets/stage/gireok_finale.mp4", fit: "contain", audio: "./assets/stage/gireok_finale.mp3" }
    },
    bpm: 120,
    firstBeatSec: 0.11,
    beatsPerBar: 4,
    endSec: 171,
    sections: [
      { type: "play", phase: 1, name: "초기", fromBar: 0, toBar: 14, pattern: "p1", leadBeats: 4 },
      { type: "dance", name: "강시가… 박자를 탄다?!", fromBar: 14, toBar: 16, clip: "solo", startAt: 1.5 },
      { type: "play", phase: 2, name: "중기", fromBar: 16, toBar: 44, pattern: "p2", leadBeats: 2 },
      { type: "dance", name: "강시 댄스 타임!", fromBar: 44, toBar: 48, clip: "dance", startAt: 0 },
      { type: "play", phase: 2, name: "중기 후반", fromBar: 48, toBar: 57, pattern: "p2b", leadBeats: 2 },
      { type: "dance", name: "강시 들썩들썩!", fromBar: 57, toBar: 60, clip: "solo", startAt: 4 },
      { type: "play", phase: 3, name: "절정", fromBar: 60, toBar: 80, pattern: "p3", leadBeats: 2 },
      // 마지막 클라이맥스: 김기럭 도사의 일도양단 (영상 소리는 따로 떼어 오디오 시계로 재생, 그동안 곡은 줄임)
      { type: "dance", name: "일도양단!!", fromBar: 80, toBar: 85, clip: "gireok", startAt: 0, duck: 0.3 }
    ]
  };

  // 다단히트 러시: 짧은 단획 n개가 반 박 긋고 반 박 쉬며 판 여기저기에서 연달아 (from = 몇 번째 자리부터)
  S.RUSH = function (n, from) {
    var out = [];
    for (var i = 0; i < n; i++) out.push([L.DASHES[(i + (from || 0)) % L.DASHES.length], 0.5, 0.5]);
    return out;
  };

  // [획 id, 획 박자 수, 다음 획까지 쉬는 박]
  S.PATTERNS = {
    p1: [["hline", 2, 2], ["vline", 2, 2], ["curve", 2, 2], ["giyeok", 2, 2]],
    p2: [["giyeok", 2, 2], ["vshape", 2, 2], ["digeut", 2, 2], ["zigzag", 2, 2], ["curve", 2, 2], ["rieul", 3, 1]],
    p2b: [["stairs", 3, 1], ["circle", 3, 1], ["vshape", 1, 1], ["hline", 1, 1]].concat(S.RUSH(6)),
    p3: S.RUSH(8).concat([["zigzag", 2, 2], ["vshape", 1, 1], ["hline", 1, 1], ["digeut", 2, 2]], S.RUSH(6, 4), [["rieul", 3, 1], ["giyeok", 1, 1]])
  };

  S.beatSec = function (song) {
    return 60 / song.bpm;
  };

  S.beatTime = function (song, beat) {
    return song.firstBeatSec + beat * S.beatSec(song);
  };

  S.barBeat = function (song, bar) {
    return bar * song.beatsPerBar;
  };

  // 구간·노트 목록 만들기
  S.buildChart = function (song) {
    var sections = [];
    var notes = [];
    for (var i = 0; i < song.sections.length; i++) {
      var sec = song.sections[i];
      var b0 = S.barBeat(song, sec.fromBar);
      var b1 = S.barBeat(song, sec.toBar);
      var info = {
        index: i,
        type: sec.type,
        phase: sec.phase || 0,
        name: sec.name,
        startBeat: b0,
        endBeat: b1,
        t0: S.beatTime(song, b0),
        t1: Math.min(song.endSec, S.beatTime(song, b1)),
        noteCount: 0,
        clip: sec.clip || null,
        startAt: sec.startAt || 0,
        duck: sec.duck || 0
      };
      sections.push(info);
      if (sec.type !== "play") continue;

      var pat = S.PATTERNS[sec.pattern] || S.PATTERNS.p1;
      var cursor = b0 + (sec.leadBeats || 0);
      var k = 0;
      while (true) {
        var step = pat[k % pat.length];
        var st = L.STROKES[step[0]];
        var beats = step[1];
        if (!st || cursor + beats > b1) break;
        notes.push({
          id: notes.length,
          strokeId: step[0],
          section: i,
          phase: sec.phase,
          startBeat: cursor,
          endBeat: cursor + beats,
          beats: beats,
          t0: S.beatTime(song, cursor),
          t1: S.beatTime(song, cursor + beats),
          state: "pending",
          result: null
        });
        info.noteCount++;
        cursor += beats + step[2];
        k++;
      }
    }
    return { sections: sections, notes: notes, endSec: song.endSec };
  };

  // ---------- 곡 목록 (곡을 더하면 여기에 S.SONGS.새곡id = {...} 로 등록) ----------
  S.SONGS = S.SONGS || {};
  S.SONGS[S.SONG.id] = S.SONG;
  S.SONG_ORDER = [S.SONG.id]; // 스토리 진행 순서(처음 할 곡부터)

  // play.html?song=곡id 로 들어오면 그 곡을 고른다
  try {
    var q = new URLSearchParams(window.location.search).get("song");
    if (q && S.SONGS[q]) S.SONG = S.SONGS[q];
  } catch (err) {}
})();
