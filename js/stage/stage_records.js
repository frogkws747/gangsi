/**
 * 음악 저장고 — 끝까지 한 번 플레이한 곡을 LP판처럼 모아 두는 기록 (localStorage)
 * - L.records.add(song, result): 완주하면 등록/갱신 (최고 등급·정확도·플레이 횟수·마지막 플레이)
 * - L.records.list(): 최근에 한 곡부터 정렬된 목록
 * - L.records.has(songId)
 */
(function () {
  var L = (window.GangsiLab = window.GangsiLab || {});
  var KEY = "gangsi_record_shelf_v1";
  var RANK_ORDER = { S: 5, A: 4, B: 3, C: 2, D: 1 };

  function load() {
    try {
      var data = JSON.parse(window.localStorage.getItem(KEY) || "{}");
      return data && typeof data === "object" ? data : {};
    } catch (err) {
      return {};
    }
  }

  function save(data) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(data));
    } catch (err) {}
  }

  L.records = {
    add: function (song, result) {
      if (!song || !song.id) return null;
      var data = load();
      var r = data[song.id] || { id: song.id, plays: 0, bestAcc: 0, bestRank: "D", fullCombo: false };
      r.title = song.title;
      r.artist = song.artist || "";
      r.bpm = song.bpm;
      r.lpColor = song.lpColor || "#ffd457";
      r.plays += 1;
      r.lastPlayed = Date.now();
      if (result) {
        if ((result.acc || 0) > r.bestAcc) r.bestAcc = result.acc;
        if ((RANK_ORDER[result.rank] || 0) > (RANK_ORDER[r.bestRank] || 0)) r.bestRank = result.rank;
        if (result.fullCombo) r.fullCombo = true;
      }
      data[song.id] = r;
      save(data);
      return r;
    },
    list: function () {
      var data = load();
      return Object.keys(data)
        .map(function (k) { return data[k]; })
        .sort(function (a, b) { return (b.lastPlayed || 0) - (a.lastPlayed || 0); });
    },
    has: function (songId) {
      return !!load()[songId];
    }
  };
})();
