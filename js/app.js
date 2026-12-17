/**
 * 메인 상태 머신 & UI 연결 계층 (v2)
 */
(function () {
  var state = window.Moshan.state;
  var cfg = window.Moshan.config;
  var audio = window.Moshan.engine.audio;
  var input = window.Moshan.engine.input;
  var talismanRenderer = window.Moshan.engine.talismanRenderer;
  var stageRenderer = window.Moshan.engine.stageRenderer;
  var mapRenderer = window.Moshan.engine.mapRenderer;

  var canvas = document.getElementById("game-canvas");
  var ctx = canvas.getContext("2d");

  var elHud = document.getElementById("hud");
  var elHudSong = document.getElementById("hud-song");
  var elHudDiff = document.getElementById("hud-diff");
  var elHudProgress = document.getElementById("hud-progress");
  var elHudTimer = document.getElementById("hud-timer");
  var elHudCombo = document.getElementById("hud-combo");
  var elJudgePop = document.getElementById("judge-pop");
  var elPhaseBanner = document.getElementById("phase-banner");
  var elTitle = document.getElementById("title-screen");
  var elResultBar = document.getElementById("result-bar");
  var elResultSummary = document.getElementById("result-summary");
  var elDiffDesc = document.getElementById("diff-desc");
  var elVillageReturn = document.getElementById("btn-village-return");

  // v6: 부적 배경 등급(1·2·3) — namespace에 없으므로 여기서 기본값을 만든다
  if (!state.bgTier) state.bgTier = 1;

  var currentSong = window.Moshan.data.songs[state.songId];
  var currentChart = currentSong.buildChart(state.difficulty);
  var strokeStates = {};
  var phaseTime = 0;
  var lastFrameMs = 0;
  var judgeTimer = 0;
  var stageJiangshiCount = 5;
  var stageAwakeCount = 4;

  var btnStart = document.getElementById("btn-start");
  var btnRetry = document.getElementById("btn-retry");
  var startLabel = btnStart.textContent;
  var retryLabel = btnRetry.textContent;
  var isLoadingAudio = false;
  var loadToken = 0;
  var PRELOAD_TIMEOUT_MS = 10000;

  function getSkin() {
    return cfg.BRUSH_SKINS[state.skinId] || cfg.BRUSH_SKINS.ink;
  }

  function resetStrokeStates(defaultStatus) {
    strokeStates = {};
    var recipe = window.Moshan.data.brushArt.getRecipe(state.songId);
    for (var i = 0; i < recipe.strokes.length; i++) {
      var id = recipe.strokes[i].id;
      strokeStates[id] = {
        status: defaultStatus || "pending",
        prog: defaultStatus ? 1 : 0,
        targetProg: defaultStatus ? 1 : 0
      };
    }
  }

  // 성공한 획 비율(0~1) — 부적 아트워크 진행도 공개에 쓴다
  function getArtProgress() {
    var total = 0;
    var hit = 0;
    for (var i = 0; i < currentChart.notes.length; i++) {
      var segs = currentChart.notes[i].segments;
      for (var s = 0; s < segs.length; s++) {
        total++;
        if (segs[s].hit) hit++;
      }
    }
    return total ? hit / total : 0;
  }

  function updateStrokeProgress(strokeId, status, targetProg) {
    var st = strokeStates[strokeId];
    if (!st) return;
    if (st.status === "perfect" && status === "miss") return;
    st.status = status;
    st.targetProg = Math.max(st.targetProg, targetProg);
  }

  function showJudge(label, cls) {
    elJudgePop.textContent = label;
    elJudgePop.className = "judge-pop " + cls;
    judgeTimer = 0.48;
  }

  function showBanner(msg) {
    if (!msg) {
      elPhaseBanner.classList.add("hidden");
      return;
    }
    elPhaseBanner.textContent = msg;
    elPhaseBanner.classList.remove("hidden");
  }

  function setPhase(nextPhase) {
    state.phase = nextPhase;
    phaseTime = 0;
    if (mapRenderer) mapRenderer.show(nextPhase === "village");

    if (nextPhase === "title") {
      audio.stopSong();
      rivalFromVillage = false;
      elTitle.classList.remove("hidden");
      elHud.classList.add("hidden");
      elResultBar.classList.add("hidden");
      elVillageReturn.classList.add("hidden");
      showBanner("");
    } else if (nextPhase === "playing") {
      elTitle.classList.add("hidden");
      elResultBar.classList.add("hidden");
      elHud.classList.remove("hidden");
      showBanner("가이드 방향으로 긋고 손을 떼면 판정! (●는 제자리 탁!)");
    } else if (nextPhase === "reveal") {
      elHud.classList.add("hidden");
      showBanner("줌아웃! 둥근 붓획이 합쳐져 부적 완성!");
      audio.playSealSlam();
      talismanRenderer.burst(cfg.LOGICAL_WIDTH * 0.5, cfg.LOGICAL_HEIGHT * 0.5, getSkin(), 28);
    } else if (nextPhase === "charge") {
      input.resetCharge();
      showBanner("손가락으로 2바퀴 돌려 기 모으기 → 위로 휙!");
    } else if (nextPhase === "launch") {
      showBanner("부적 발사!!");
      audio.playLaunchWhoosh();
    } else if (nextPhase === "stage") {
      elTitle.classList.add("hidden");
      elHud.classList.add("hidden");
      showBanner("");
      elResultSummary.innerHTML =
        "<strong>" + currentSong.title + " (" + state.difficulty.toUpperCase() + ")</strong> · " +
        "PERFECT " + state.perfectCount + " / GOOD " + state.goodCount + " / MISS " + state.missCount +
        "<br/>강시 <strong>" + stageJiangshiCount + "마리</strong> 부착 · 춤 합류 <strong>" + stageAwakeCount + "마리</strong>";
      elResultBar.classList.remove("hidden");
      elVillageReturn.classList.toggle("hidden", !rivalFromVillage);
    } else if (nextPhase === "village") {
      audio.stopSong();
      elTitle.classList.add("hidden");
      elHud.classList.add("hidden");
      elResultBar.classList.add("hidden");
      elVillageReturn.classList.add("hidden");
      showBanner("");
    } else if (nextPhase === "fail") {
      audio.stopSong();
      audio.playFailLaugh();
      elTitle.classList.add("hidden");
      elHud.classList.add("hidden");
      showBanner("");
      elResultSummary.innerHTML =
        "<strong>미수거!</strong> 야근 일지에 등록되었습니다. (연속 실패 " + state.failStreak + "회)";
      elResultBar.classList.remove("hidden");
      elVillageReturn.classList.toggle("hidden", !rivalFromVillage);
    }
  }

  function setAudioButtonLoading(loading) {
    btnStart.disabled = !!loading;
    btnRetry.disabled = !!loading;
    btnStart.textContent = loading ? "⏳ 음원 준비 중..." : startLabel;
    btnRetry.textContent = loading ? "⏳ 음원 준비 중..." : retryLabel;
  }

  // 시작 전에 나가기/처음으로를 누르면 대기 중인 로딩 결과를 버린다
  function cancelPendingLoad() {
    loadToken++;
    isLoadingAudio = false;
    setAudioButtonLoading(false);
  }

  async function startGame() {
    if (isLoadingAudio) return;
    var token = ++loadToken;

    currentSong = window.Moshan.data.songs[state.songId];
    currentChart = currentSong.buildChart(state.difficulty);
    resetStrokeStates("pending");
    input.resetStrokeState();
    state.combo = 0;
    state.maxCombo = 0;
    state.score = 0;
    state.perfectCount = 0;
    state.goodCount = 0;
    state.missCount = 0;
    state.overdrive = false;

    elHudSong.textContent = currentSong.title;
    elHudDiff.textContent = state.difficulty.toUpperCase();
    elHudCombo.textContent = "0";

    isLoadingAudio = true;
    setAudioButtonLoading(true);
    try {
      // 실음원이 있으면 디코딩·캐시 완료까지 기다린다. 없거나 실패하면 null(합성 비트 폴백).
      // 네트워크가 늦어도 화면이 잠기지 않도록 10초에서 끊고 합성 비트로 출발한다.
      await Promise.race([
        audio.preloadSong(currentSong),
        new Promise(function (resolve) {
          window.setTimeout(resolve, PRELOAD_TIMEOUT_MS);
        })
      ]);
    } catch (err) {
      // 어떤 경우에도 재생을 막지 않는다
    }
    if (token !== loadToken) return; // 로딩 중 나가기/처음으로

    isLoadingAudio = false;
    setAudioButtonLoading(false);
    refreshLocalAudioInfo(); // 실음원/폴백 상태를 타이틀에 바로 반영
    audio.startSong(currentSong, currentChart.durationSec);
    setPhase("playing");
  }

  function getActiveNote() {
    for (var i = 0; i < currentChart.notes.length; i++) {
      var n = currentChart.notes[i];
      if (!n.completed && !n.failed) return n;
    }
    return null;
  }

  function countTotalSegments() {
    var total = 0;
    for (var i = 0; i < currentChart.notes.length; i++) {
      total += currentChart.notes[i].segments.length;
    }
    return Math.max(1, total);
  }

  function failRemainingSegments(note) {
    for (var s = note.segIndex; s < note.segments.length; s++) {
      if (!note.segments[s].hit && !note.segments[s].missed) {
        note.segments[s].missed = true;
        note.segments[s].judge = "miss";
        state.missCount++;
      }
    }
    note.failed = true;
    state.combo = 0;
    elHudCombo.textContent = "0";
    showJudge("MISS", "miss");
    updateStrokeProgress(note.strokeId, "miss", 1);
    input.resetStrokeState();
  }

  function handleSegmentInput(dir, pt, isRelease) {
    var songTime = audio.getSongTime(state.syncOffsetMs);
    var active = getActiveNote();
    if (!active) return { matched: false, continueHold: false };

    var seg = active.segments[active.segIndex];
    if (!seg) return { matched: false, continueHold: false };

    var dt = Math.abs(seg.time - songTime);
    var skin = getSkin();

    if (dir === seg.dir && dt <= cfg.JUDGE_GOOD_SEC) {
      seg.hit = true;
      var isPerfect = dt <= cfg.JUDGE_PERFECT_SEC;
      seg.judge = isPerfect ? "perfect" : "good";
      if (isPerfect) {
        state.perfectCount++;
        state.score += 100;
        showJudge(active.segIndex > 0 ? "꺾기 PERFECT!" : "PERFECT!", "perfect");
      } else {
        state.goodCount++;
        state.score += 60;
        showJudge(isRelease ? "출봉 GOOD" : "GOOD", "good");
      }
      audio.playBrushSfx(skin, isPerfect, active.segIndex, dir === "dot");
      state.combo++;
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;
      elHudCombo.textContent = String(state.combo);
      talismanRenderer.burst(pt.x, pt.y, skin, isPerfect ? 16 : 9);

      var frac = (active.segIndex + 1) / active.segments.length;
      updateStrokeProgress(active.strokeId, seg.judge, frac);

      active.segIndex++;
      if (active.segIndex >= active.segments.length) {
        active.completed = true;
        return { matched: true, continueHold: false };
      }
      return { matched: true, continueHold: true };
    }

    // 빗나간 방향은 손을 뗀 순간(pointerup)에도 즉시 MISS로 끊습니다.
    // 박자 창(JUDGE_MISS_SEC) 밖에서 스친 릴리즈는 다음 획을 망치지 않도록 그냥 무시합니다.
    if ((dir === "wrong" || !isRelease) && dt <= cfg.JUDGE_MISS_SEC) {
      failRemainingSegments(active);
    }
    return { matched: false, continueHold: false };
  }

  function finishToStageOrFail() {
    var total = countTotalSegments();
    var acc = (state.perfectCount + state.goodCount * 0.65) / total;
    if (acc < 0.30 && state.perfectCount + state.goodCount < total * 0.35) {
      state.failStreak++;
      setPhase("fail");
      return;
    }
    state.failStreak = 0;
    stageJiangshiCount = acc >= 0.85 ? 5 : acc >= 0.65 ? 4 : acc >= 0.45 ? 3 : 2;
    stageAwakeCount = Math.max(1, Math.round(stageJiangshiCount * Math.min(1, acc + (state.overdrive ? 0.15 : 0))));
    setPhase("stage");
  }

  function tick(nowMs) {
    if (!lastFrameMs) lastFrameMs = nowMs;
    var dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;
    phaseTime += dt;

    if (judgeTimer > 0) {
      judgeTimer -= dt;
      if (judgeTimer <= 0) elJudgePop.classList.add("hidden");
    }

    for (var key in strokeStates) {
      if (Object.prototype.hasOwnProperty.call(strokeStates, key)) {
        var st = strokeStates[key];
        if (st.prog < st.targetProg) {
          st.prog = Math.min(st.targetProg, st.prog + dt * 6.5);
        }
      }
    }

    var skin = getSkin();

    if (state.phase === "playing") {
      var songTime = Math.max(0, audio.getSongTime(state.syncOffsetMs));

      var active = getActiveNote();
      while (active) {
        var curSeg = active.segments[active.segIndex];
        if (curSeg && songTime - curSeg.time > cfg.JUDGE_MISS_SEC) {
          failRemainingSegments(active);
          active = getActiveNote();
        } else {
          break;
        }
      }

      var ratio = Math.min(1, songTime / currentChart.playEndTime);
      elHudProgress.style.width = Math.round(ratio * 100) + "%";
      elHudTimer.textContent = songTime.toFixed(1) + " / " + currentChart.playEndTime.toFixed(1) + "s";

      if (songTime >= currentChart.playEndTime) {
        setPhase("reveal");
      } else {
        talismanRenderer.render(ctx, dt, {
          phase: "playing",
          phaseTime: phaseTime,
          songId: state.songId,
          songTime: songTime,
          activeNote: getActiveNote(),
          strokeStates: strokeStates,
          skin: skin,
          chargeRatio: 0,
          bgTier: state.bgTier,
          difficulty: state.difficulty,
          artProgress: getArtProgress()
        });
      }
    } else if (state.phase === "reveal") {
      if (phaseTime >= cfg.REVEAL_DURATION_SEC) {
        setPhase("charge");
        talismanRenderer.render(ctx, dt, {
          phase: "charge",
          phaseTime: 0,
          songId: state.songId,
          strokeStates: strokeStates,
          skin: skin,
          chargeRatio: 0,
          bgTier: state.bgTier,
          difficulty: state.difficulty,
          artProgress: 1
        });
      } else {
        talismanRenderer.render(ctx, dt, {
          phase: "reveal",
          phaseTime: phaseTime,
          songId: state.songId,
          strokeStates: strokeStates,
          skin: skin,
          chargeRatio: 0,
          bgTier: state.bgTier,
          difficulty: state.difficulty,
          artProgress: 1
        });
      }
    } else if (state.phase === "charge") {
      var cr = input.getChargeProgress();
      if (cr >= 1 && !state.overdrive) {
        state.overdrive = true;
        showBanner("⚡ 기 충전 완료! 위로 휙 밀어 발사하세요!");
      }
      if (phaseTime >= cfg.CHARGE_MAX_SEC && cr < 1) {
        setPhase("launch");
      } else {
        talismanRenderer.render(ctx, dt, {
          phase: "charge",
          phaseTime: phaseTime,
          songId: state.songId,
          strokeStates: strokeStates,
          skin: skin,
          chargeRatio: cr,
          bgTier: state.bgTier,
          difficulty: state.difficulty,
          artProgress: 1
        });
      }
    } else if (state.phase === "launch") {
      if (phaseTime >= cfg.LAUNCH_DURATION_SEC) {
        audio.stopSong();
        finishToStageOrFail();
      } else {
        talismanRenderer.render(ctx, dt, {
          phase: "launch",
          phaseTime: phaseTime,
          songId: state.songId,
          strokeStates: strokeStates,
          skin: skin,
          chargeRatio: 1,
          bgTier: state.bgTier,
          difficulty: state.difficulty,
          artProgress: 1
        });
      }
    } else if (state.phase === "stage") {
      stageRenderer.renderStage(ctx, {
        phaseTime: phaseTime,
        song: currentSong,
        songId: state.songId,
        skin: skin,
        jiangshiCount: stageJiangshiCount,
        awakeCount: stageAwakeCount,
        overdrive: state.overdrive
      });
    } else if (state.phase === "fail") {
      stageRenderer.renderFail(ctx, {
        phaseTime: phaseTime,
        failStreak: state.failStreak
      });
    } else if (state.phase === "village") {
      mapRenderer.render(ctx, dt);
    } else {
      talismanRenderer.render(ctx, dt, {
        phase: "reveal",
        phaseTime: 1.0,
        songId: state.songId,
        strokeStates: null,
        skin: skin,
        chargeRatio: 0,
        bgTier: state.bgTier,
        difficulty: state.difficulty,
        artProgress: 1
      });
    }

    window.requestAnimationFrame(tick);
  }

  function bindChipGroup(containerId, dataAttr, onChange) {
    var container = document.getElementById(containerId);
    var btns = container.querySelectorAll("button");
    btns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        btns.forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        onChange(btn.getAttribute(dataAttr));
      });
    });
  }

  bindChipGroup("song-buttons", "data-song", function (val) {
    state.songId = val;
    currentSong = window.Moshan.data.songs[val];
    currentChart = currentSong.buildChart(state.difficulty);
    refreshLocalAudioInfo();
  });

  bindChipGroup("diff-buttons", "data-diff", function (val) {
    state.difficulty = val;
    currentChart = currentSong.buildChart(val);
    elDiffDesc.textContent = cfg.DIFF_INFO[val].desc;
    talismanRenderer.preload(state.bgTier, val);
  });

  // v6: 부적 배경 등급 전환 (1: 고문서 한지 · 2: 태극 금황 · 3: 금박 용·연화)
  var btnTierCycle = document.getElementById("btn-tier-cycle");

  function applyTier(val) {
    var t = Number(val);
    if (!(t >= 1 && t <= 3)) t = 1;
    state.bgTier = t;
    if (btnTierCycle) btnTierCycle.textContent = "부적 " + t;
    setChipActive("tier-buttons", "data-tier", String(t));
    talismanRenderer.preload(t, state.difficulty);
  }

  bindChipGroup("tier-buttons", "data-tier", applyTier);

  if (btnTierCycle) {
    btnTierCycle.addEventListener("click", function () {
      applyTier((state.bgTier % 3) + 1);
    });
  }

  bindChipGroup("skin-buttons", "data-skin", function (val) {
    state.skinId = val;
  });

  var syncSlider = document.getElementById("sync-slider");
  var syncValue = document.getElementById("sync-value");
  syncSlider.addEventListener("input", function () {
    state.syncOffsetMs = Number(syncSlider.value);
    syncValue.textContent = (state.syncOffsetMs > 0 ? "+" : "") + state.syncOffsetMs + "ms";
  });

  var btnMute = document.getElementById("btn-mute");
  btnMute.addEventListener("click", function () {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    btnMute.textContent = state.muted ? "🔇 소리 꺼짐" : "🔊 소리 켜짐";
  });

  document.getElementById("btn-start").addEventListener("click", startGame);
  document.getElementById("btn-quit").addEventListener("click", function () {
    cancelPendingLoad();
    setPhase("title");
  });
  document.getElementById("btn-retry").addEventListener("click", startGame);
  document.getElementById("btn-home").addEventListener("click", function () {
    cancelPendingLoad();
    audio.stopSong();
    setPhase("title");
  });

  document.getElementById("btn-test-reveal").addEventListener("click", function () {
    currentSong = window.Moshan.data.songs[state.songId];
    currentChart = currentSong.buildChart(state.difficulty);
    resetStrokeStates("perfect");
    elTitle.classList.add("hidden");
    setPhase("reveal");
  });

  document.getElementById("btn-test-fail").addEventListener("click", function () {
    state.failStreak = (state.failStreak % 3) + 1;
    setPhase("fail");
  });

  document.getElementById("btn-test-stage").addEventListener("click", function () {
    currentSong = window.Moshan.data.songs[state.songId];
    state.perfectCount = 24;
    state.goodCount = 4;
    state.missCount = 0;
    state.overdrive = true;
    stageJiangshiCount = 5;
    stageAwakeCount = 4;
    setPhase("stage");
  });

  // ── 임시 로컬 음원 테스트 (실음원 채보를 바로 시험) ──
  var localAudioInput = document.getElementById("local-audio-input");
  var btnTestAudio = document.getElementById("btn-test-audio");
  var btnClearAudio = document.getElementById("btn-clear-audio");
  var localAudioName = document.getElementById("local-audio-name");

  function refreshLocalAudioInfo() {
    if (!localAudioName) return;
    var song = window.Moshan.data.songs[state.songId];
    var info = audio.getAudioSourceInfo(state.songId);
    var prefix = song.title + ": ";
    if (info.mode === "custom") {
      localAudioName.textContent = prefix + "🎵 " + info.name + " (" + info.durationSec.toFixed(1) + "s) 재생 준비됨";
    } else if (info.mode === "ai") {
      localAudioName.textContent = prefix + "AI 음원 준비됨 (" + info.durationSec.toFixed(1) + "s)";
    } else if (info.error) {
      localAudioName.textContent = prefix + "⚠ 음원 읽기 실패 (" + info.error + ") → 합성 비트로 재생";
    } else {
      localAudioName.textContent = prefix + "불러온 음원 없음 · 기본 합성 비트로 재생합니다";
    }
    if (btnClearAudio) btnClearAudio.disabled = info.mode !== "custom";
  }

  if (btnTestAudio && localAudioInput) {
    btnTestAudio.addEventListener("click", function () {
      localAudioInput.click();
    });

    localAudioInput.addEventListener("change", function () {
      var file = localAudioInput.files && localAudioInput.files[0];
      if (!file) return;
      var songId = state.songId;
      if (localAudioName) localAudioName.textContent = "⏳ " + file.name + " 디코딩 중...";
      audio.loadCustomAudioFile(songId, file).then(function (buffer) {
        localAudioInput.value = "";
        refreshLocalAudioInfo();
        if (!buffer) return;
        if (state.phase === "playing") {
          showBanner("음원을 바꿨습니다. 다시 그리기를 다시 시작하면 적용됩니다.");
        }
      });
    });
  }

  if (btnClearAudio) {
    btnClearAudio.addEventListener("click", function () {
      audio.clearCustomAudio(state.songId);
      refreshLocalAudioInfo();
    });
  }

  refreshLocalAudioInfo();

  // ── 3단계: 모산리 마을(방식 A) ↔ 라이벌 1대1 튜토리얼 연결 ──
  var villageReady = false;
  var rivalFromVillage = false;

  function setChipActive(containerId, dataAttr, value) {
    document.getElementById(containerId).querySelectorAll("button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute(dataAttr) === value);
    });
  }

  function openVillage() {
    if (!villageReady && mapRenderer && window.Moshan.data.maps.mosanVillage) {
      mapRenderer.init(window.Moshan.data.maps.mosanVillage, {
        onExit: function () { setPhase("title"); },
        onRivalAccept: startRivalBattle
      });
      villageReady = true;
    }
    rivalFromVillage = false;
    setPhase("village");
  }

  function startRivalBattle() {
    state.difficulty = "easy";
    setChipActive("diff-buttons", "data-diff", "easy");
    elDiffDesc.textContent = cfg.DIFF_INFO.easy.desc;
    rivalFromVillage = true;
    startGame();
  }

  document.getElementById("btn-village").addEventListener("click", openVillage);

  elVillageReturn.addEventListener("click", function () {
    var won = state.phase === "stage";
    rivalFromVillage = false;
    if (mapRenderer) mapRenderer.finishRival(won ? "win" : "lose");
    setPhase("village");
  });

  input.bind(canvas, {
    getExpectedSegment: function () {
      var active = getActiveNote();
      if (!active) return null;
      var seg = active.segments[active.segIndex];
      if (!seg) return null;
      return {
        dir: seg.dir,
        isLast: active.segIndex === active.segments.length - 1,
        isLong: active.gestureType === "long"
      };
    },
    onSegmentInput: handleSegmentInput,
    // v5: 판정은 pointerup 한 곳에서만 일어나므로, 손을 떼는 것 자체는 MISS가 아닙니다.
    // (다단 획은 1구간을 긋고 놓은 뒤 다음 구간을 이어 그리면 됩니다)
    onHoldRelease: function () {},
    onChargeProgress: function () {},
    onFlickLaunch: function (isOverdrive) {
      if (isOverdrive) state.overdrive = true;
      setPhase("launch");
    },
    onTapSkip: function () {}
  });

  window.requestAnimationFrame(tick);
})();
