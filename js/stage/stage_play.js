/**
 * 본게임 플레이 화면(play.html) 연결
 * - 곡 제목을 시작 화면 · HUD 에 표시
 * - 완주하면 음악 저장고(L.records)에 LP판으로 등록
 * - 마을 라이벌전(?from=village)이면 결과 화면에 "마을로 돌아가기" → 승패를 메뉴로 전달
 */
(function () {
  var L = window.GangsiLab;
  var S = L.stage;
  var song = S.SONG;
  var params = new URLSearchParams(window.location.search);
  var fromVillage = params.get("from") === "village";
  var RIVAL_KEY = "gangsi_rival_return";
  var lastWin = false;

  function $(id) { return document.getElementById(id); }

  var minutes = Math.max(1, Math.round(song.endSec / 60));
  if ($("song-title")) $("song-title").textContent = "♪ " + song.title;
  if ($("song-meta")) {
    var rec = L.records && L.records.list().filter(function (r) { return r.id === song.id; })[0];
    $("song-meta").textContent = song.bpm + " BPM · 약 " + minutes + "분" +
      (rec ? " · 최고 " + rec.bestRank + " (" + rec.bestAcc + "%) · " + rec.plays + "회" : " · 첫 플레이!");
  }
  if ($("hud-song")) $("hud-song").textContent = "♪ " + song.title + (S.DIFF_NAME ? " · " + S.DIFF_NAME[S.DIFF] : "");
  document.title = song.title + " — 이단 강시 사무소";

  if (fromVillage && $("song-meta")) {
    $("song-meta").textContent += " · ⚔️ 백도사와 한 판!";
  }

  S.onFinish = function (res) {
    var r = L.records ? L.records.add(song, res) : null;
    var body = $("result-body");
    if (r && body) {
      var note = document.createElement("p");
      note.className = "how";
      note.textContent = r.plays === 1
        ? "💿 음악 저장고에 LP판이 꽂혔어요! 메뉴에서 언제든 다시 할 수 있어요."
        : "💿 음악 저장고 기록 갱신 · 최고 " + r.bestRank + " (" + r.bestAcc + "%) · " + r.plays + "회째";
      body.appendChild(note);
    }
    var fresh = L.rewards ? L.rewards.check() : [];
    fresh.forEach(function (id) {
      var info = L.REWARD_INFO && L.REWARD_INFO[id];
      if (!info || !body) return;
      var box = document.createElement("div");
      box.className = "reward-pop";
      box.innerHTML = '<img src="' + info.img + '" alt="">' +
        "<p><b>" + (info.title || "🎁 보상!") + " 보상: " + info.name + "</b><br>" + info.desc + "</p>";
      body.appendChild(box);
    });
    lastWin = (res.acc || 0) >= 45; // C 등급 이상이면 라이벌전 승리
    if (fromVillage && $("btn-village-back")) {
      $("btn-village-back").classList.remove("hidden");
      $("result-title").textContent = lastWin ? "라이벌 격파!" : "라이벌에게 졌다…";
    }
  };

  if ($("btn-village-back")) {
    $("btn-village-back").addEventListener("click", function () {
      try { window.localStorage.setItem(RIVAL_KEY, lastWin ? "win" : "lose"); } catch (err) {}
      window.location.href = "./index.html?village=1";
    });
  }
})();
