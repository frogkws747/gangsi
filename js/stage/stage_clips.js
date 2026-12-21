/**
 * 3페이즈 시험판 — 영상 클립 (stage v1)
 * - 클립 영상은 처음에 전부 만들어 미리 불러 둠 → 중간에 src 교체가 없어 끊김이 없음
 * - 구간 0.5초 전 투명 상태로 미리 재생 → 시작에 페이드 인 → 끝 0.45초 전 페이드 아웃
 * - 클립 소리(기럭 도사 외침)는 게임 시작 때 오디오 시계에 예약, 그동안 곡 볼륨을 줄임(덕킹)
 * - 영상이 늦거나 실패해도 게임은 멈추지 않음(글씨 배너만 표시)
 */
(function () {
  var L = window.GangsiLab;
  var S = L.stage;
  var song = S.SONG;
  var els = {};
  var audio = {};
  var flags = {};
  var label = null;

  function decodeBuffer(actx, data) {
    return new Promise(function (resolve, reject) {
      var p = actx.decodeAudioData(data.slice(0), function (b) { resolve(b); }, function (e) { reject(e || new Error("decode")); });
      if (p && p.then) p.then(resolve, reject);
    });
  }

  S.clips = {
    decodeBuffer: decodeBuffer,

    setup: function (layer, labelEl) {
      label = labelEl;
      Object.keys(song.clips).forEach(function (id) {
        var c = song.clips[id];
        var v = document.createElement("video");
        v.muted = true;
        v.setAttribute("muted", "");
        v.playsInline = true;
        v.setAttribute("playsinline", "");
        v.preload = "auto";
        if (c.fit === "contain") v.classList.add("contain");
        v.addEventListener("error", function () { if (v.src) c.failed = true; });
        layer.appendChild(v);
        els[id] = v;
        // 통째로 받아 blob 주소로 재생: 어떤 서버에서도 중간 지점 건너뛰기가 되고, 재생 중 네트워크 끊김이 없음
        fetch(c.src)
          .then(function (r) {
            if (!r.ok) throw new Error("HTTP " + r.status);
            return r.blob();
          })
          .then(function (b) {
            v.src = URL.createObjectURL(b);
            c.ready = true;
          })
          .catch(function () {
            v.src = c.src;
            c.ready = true;
          });
        if (c.audio) {
          var slot = (audio[id] = { data: null, buf: null });
          fetch(c.audio)
            .then(function (r) { return r.ok ? r.arrayBuffer() : null; })
            .then(function (b) { slot.data = b; })
            .catch(function () {});
        }
      });
    },

    // 시작 버튼을 누른 순간(사용자 터치 안)에 모든 클립을 한 번 재생했다 멈춰 폰 자동재생 잠금을 푼다
    prewarm: function () {
      Object.keys(els).forEach(function (id) {
        var v = els[id];
        if (!song.clips[id].ready) return; // 아직 받는 중이면 나중에 재생할 때 시도
        try {
          var p = v.play();
          if (p && p.then) p.then(function () { v.pause(); v.currentTime = 0; }, function () { song.clips[id].failed = true; });
        } catch (e) {
          song.clips[id].failed = true;
        }
      });
    },

    // 클립 소리 디코딩(실패해도 진행)
    decodeAudio: function (actx) {
      return Promise.all(Object.keys(audio).map(function (id) {
        var slot = audio[id];
        if (slot.buf || !slot.data) return Promise.resolve();
        return decodeBuffer(actx, slot.data).then(function (b) { slot.buf = b; }, function () {});
      }));
    },

    // 오디오 시계에 클립 소리 예약 + 덕킹. 예약한 소스 목록을 돌려줌(멈출 때 사용)
    schedule: function (actx, chart, songStart, musicGain) {
      var list = [];
      flags = {};
      chart.sections.forEach(function (s) {
        if (!s.clip) return;
        var at = songStart + s.t0;
        var slot = audio[s.clip];
        if (slot && slot.buf) {
          var src = actx.createBufferSource();
          src.buffer = slot.buf;
          src.connect(actx.destination);
          src.start(at, s.startAt, Math.max(0.1, s.t1 - s.t0));
          list.push(src);
        }
        if (s.duck > 0 && musicGain) {
          var g = musicGain.gain;
          var base = g.value;
          g.setValueAtTime(base, at - 0.05);
          g.linearRampToValueAtTime(base * s.duck, at + 0.3);
          g.setValueAtTime(base * s.duck, songStart + s.t1 - 0.5);
          g.linearRampToValueAtTime(base, songStart + s.t1);
        }
      });
      return list;
    },

    hideAll: function () {
      Object.keys(els).forEach(function (id) { els[id].classList.remove("show"); });
      if (label) label.classList.remove("show");
    },

    pauseAll: function () {
      Object.keys(els).forEach(function (id) {
        try { els[id].pause(); } catch (e) {}
      });
    },

    // 매 프레임: 곡 시간 t 에 맞춰 클립 미리 재생 / 페이드 인 / 페이드 아웃 / 정지
    update: function (t, chart) {
      chart.sections.forEach(function (s) {
        if (s.type !== "dance") return;
        var f = flags[s.index] || (flags[s.index] = {});
        var v = s.clip ? els[s.clip] : null;
        var meta = s.clip ? song.clips[s.clip] : null;
        if (!f.rolled && t >= s.t0 - 0.5 && t < s.t1) {
          f.rolled = true;
          if (v) {
            try {
              v.loop = !meta.once && s.t1 - s.t0 > (v.duration || 10) - s.startAt - 0.3; // once: 끝나면 마지막 장면에서 멈춤
              v.currentTime = s.startAt;
              var p = v.play();
              if (p && p.catch) p.catch(function () { meta.failed = true; });
            } catch (e) {
              meta.failed = true;
            }
          }
        }
        if (!f.shown && t >= s.t0 && t < s.t1 - 0.45) {
          f.shown = true;
          if (v && !meta.failed) v.classList.add("show");
          if (label) {
            label.textContent = (s.clip === "gireok" ? "📜 " : "🕺 ") + s.name;
            label.classList.add("show");
          }
        }
        if (f.shown && !f.hidden && t >= s.t1 - 0.45) {
          f.hidden = true;
          S.clips.hideAll();
        }
        if (!f.paused && t >= s.t1 + 0.1) {
          f.paused = true;
          if (v) {
            try { v.pause(); } catch (e) {}
          }
        }
      });
    },

    readyCount: function () {
      var n = 0;
      Object.keys(song.clips).forEach(function (id) { if (song.clips[id].ready) n++; });
      return n + "/" + Object.keys(song.clips).length;
    },

    shown: function () {
      var on = null;
      Object.keys(els).forEach(function (id) { if (els[id].classList.contains("show")) on = id; });
      return on;
    },

    time: function (id) {
      return els[id] ? els[id].currentTime : -1;
    }
  };
})();
