/**
 * 곡 데이터 및 3단계 난이도 누적 채보 생성기 (v2)
 * - 모든 노트는 통합 segments 배열 사용: [{ segIndex, time, dir, hit, missed, judge }, ...]
 * - 앞쪽 추상 획으로 워밍업을 채우고 얼굴·후광 결정타 5획을 항상 곡 후반 클라이맥스에 배치해 반전감을 지킵니다.
 */
(function () {
  function classifyGesture(dirs) {
    if (dirs.length === 1) {
      if (dirs[0] === "dot") return "dot";
      if (dirs[0].length > 5) return "diagShort";
      return "short";
    }
    if (dirs.length === 2) {
      if (dirs[0] === dirs[1]) return "long";
      if (dirs[0].length > 5 || dirs[1].length > 5) return "diagBend";
      return "bend2";
    }
    return "bend3";
  }

  function buildChart(songId, bpm, diff) {
    var beatSec = 60 / bpm;
    var recipe = window.Moshan.data.brushArt.getRecipe(songId);
    var strokes = recipe.strokes;
    var notes = [];

    var cursorBeat = 2.0;
    var stepRestBeats = diff === "easy" ? 2.0 : diff === "normal" ? 1.5 : 1.0;
    var innerSegBeats = diff === "hard" ? 0.75 : 1.0;

    // 결정타 5획은 항상 끝부분에 두고 앞쪽 추상 획으로 약 25~27초 길이를 맞춤
    var headCount = Math.max(4, strokes.length - 5);
    var headStrokes = strokes.slice(0, headCount);
    var climaxStrokes = strokes.slice(headCount);
    var targetNotes = diff === "easy" ? 25 : diff === "normal" ? 24 : 27;
    var warmupNeeded = Math.max(0, targetNotes - strokes.length);
    var warmup = [];
    for (var w = 0; w < warmupNeeded; w++) {
      warmup.push(headStrokes[w % headStrokes.length]);
    }
    var sequence = warmup.concat(headStrokes, climaxStrokes);

    for (var i = 0; i < sequence.length; i++) {
      var sp = sequence[i];
      var dirs = sp[diff] || sp.easy;
      var gestureType = classifyGesture(dirs);

      var segOffsets = [0];
      var totalSpanBeats = 0;
      if (dirs.length === 1) {
        totalSpanBeats = stepRestBeats;
      } else if (dirs.length === 2) {
        segOffsets.push(innerSegBeats);
        totalSpanBeats = innerSegBeats + stepRestBeats;
      } else {
        var sStep = diff === "hard" ? 0.75 : 1.0;
        segOffsets.push(sStep);
        segOffsets.push(sStep * 2);
        totalSpanBeats = sStep * 2 + (diff === "hard" ? 1.25 : 1.5);
      }

      var segments = [];
      for (var s = 0; s < dirs.length; s++) {
        segments.push({
          segIndex: s,
          time: (cursorBeat + segOffsets[s]) * beatSec,
          dir: dirs[s],
          hit: false,
          missed: false,
          judge: null
        });
      }

      notes.push({
        id: i,
        strokeId: sp.id,
        cell: sp.cell,
        gestureType: gestureType,
        segments: segments,
        segIndex: 0,
        completed: false,
        failed: false
      });

      cursorBeat += totalSpanBeats;
    }

    var lastNote = notes[notes.length - 1];
    var lastSegTime = lastNote.segments[lastNote.segments.length - 1].time;
    return {
      bpm: bpm,
      beatSec: beatSec,
      notes: notes,
      playEndTime: lastSegTime + 1.8 * beatSec,
      durationSec: lastSegTime + 1.8 * beatSec + 1.0
    };
  }

  window.Moshan.data.songs = {
    pig: {
      id: "pig",
      title: "탐욕 돼지",
      hanja: "貪慾豚",
      subtitle: "전당포 앞 엽전 냄새 맡다 깨어난 강시",
      bpm: 118,
      baseFreq: 196,
      sealText: ["탐욕", "돼지"],
      topSeal: "敕令",
      buildChart: function (diff) {
        return buildChart("pig", 118, diff);
      }
    },
    thumb: {
      id: "thumb",
      title: "합격 따봉",
      hanja: "合格拇",
      subtitle: "야근 30년 차 선배가 남긴 전설의 따봉 기운",
      bpm: 124,
      baseFreq: 220,
      sealText: ["합격", "따봉"],
      topSeal: "大吉",
      buildChart: function (diff) {
        return buildChart("thumb", 124, diff);
      }
    }
  };

  window.Moshan.data.jiangshis = [
    { name: "야근 강시", grade: "일반", robe: "#3e4c7a", hat: "#202430", skin: "#9eb89c", line: "오늘도 칼퇴 실패..." },
    { name: "컵라면 강시", grade: "고급", robe: "#7a3b3b", hat: "#2d1d1d", skin: "#a7c4a0", line: "3분 다 됐는데!" },
    { name: "코인 강시", grade: "희귀", robe: "#2c6b58", hat: "#182c26", skin: "#97bfae", line: "떡상 가즈아!" },
    { name: "트로트 강시", grade: "영웅", robe: "#6d3a7d", hat: "#271730", skin: "#b0c7b4", line: "쿵짝 쿵짝~" },
    { name: "금박 강시", grade: "레전더리", robe: "#9e721a", hat: "#3b2809", skin: "#c2d4a5", line: "어이 김선배!" }
  ];
})();
