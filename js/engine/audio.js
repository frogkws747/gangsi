/**
 * Web Audio API 타이밍·합성 엔진 (v2)
 */
(function () {
  var ctx = null;
  var noiseBuffer = null;
  var muted = false;
  var trackStartCtxTime = 0;
  var beatTimerId = null;
  var currentBpm = 120;
  var currentBaseFreq = 196;
  var nextBeatIndex = 0;
  var activeSongEnd = 30;

  function ensureContext() {
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      var sampleRate = ctx.sampleRate;
      var len = Math.floor(sampleRate * 0.4);
      noiseBuffer = ctx.createBuffer(1, len, sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function scheduleBeatHit(time, beatIdx, bpm, baseFreq) {
    if (!ctx || muted) return;
    var step = beatIdx % 8;

    if (step === 0 || step === 3 || step === 4 || step === 6) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(step === 0 ? 150 : 120, time);
      osc.frequency.exponentialRampToValueAtTime(44, time + 0.14);
      gain.gain.setValueAtTime(step === 0 ? 0.34 : 0.24, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.2);
    }

    if (step === 2 || step === 6 || (step === 7 && beatIdx > 16)) {
      var nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuffer;
      var filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = step === 6 ? 2600 : 1850;
      filter.Q.value = 3.2;
      var nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.11, time);
      nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
      nSrc.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      nSrc.start(time);
      nSrc.stop(time + 0.09);
    }

    var scale = [1, 1.125, 1.333, 1.5, 1.667, 2];
    var notePattern = [0, 2, 3, 2, 4, 3, 1, 5];
    var freq = baseFreq * scale[notePattern[step]];
    var pOsc = ctx.createOscillator();
    var pGain = ctx.createGain();
    pOsc.type = "triangle";
    pOsc.frequency.setValueAtTime(freq, time);
    pGain.gain.setValueAtTime(0.085, time);
    pGain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    pOsc.connect(pGain);
    pGain.connect(ctx.destination);
    pOsc.start(time);
    pOsc.stop(time + 0.24);
  }

  function startScheduler() {
    stopScheduler();
    var beatSec = 60 / currentBpm;
    beatTimerId = window.setInterval(function () {
      if (!ctx) return;
      var now = ctx.currentTime;
      var lookAhead = 0.22;
      while (trackStartCtxTime + nextBeatIndex * beatSec < now + lookAhead) {
        var t = trackStartCtxTime + nextBeatIndex * beatSec;
        if (t - trackStartCtxTime <= activeSongEnd + 4) {
          scheduleBeatHit(t, nextBeatIndex, currentBpm, currentBaseFreq);
        }
        nextBeatIndex++;
      }
    }, 35);
  }

  function stopScheduler() {
    if (beatTimerId !== null) {
      window.clearInterval(beatTimerId);
      beatTimerId = null;
    }
  }

  window.Moshan.engine.audio = {
    unlock: function () {
      ensureContext();
    },
    setMuted: function (m) {
      muted = !!m;
    },
    isMuted: function () {
      return muted;
    },
    startSong: function (song, durationSec) {
      ensureContext();
      if (!ctx) return;
      currentBpm = song.bpm;
      currentBaseFreq = song.baseFreq || 196;
      activeSongEnd = durationSec || 30;
      nextBeatIndex = 0;
      trackStartCtxTime = ctx.currentTime + 0.08;
      startScheduler();
    },
    stopSong: function () {
      stopScheduler();
    },
    getSongTime: function (syncOffsetMs) {
      if (!ctx) return 0;
      return ctx.currentTime - trackStartCtxTime - (syncOffsetMs || 0) / 1000;
    },
    playBrushSfx: function (skin, isPerfect, segIndex, isDot) {
      if (!ctx || muted) return;
      var now = ctx.currentTime;
      var pitchBoost = 1 + (segIndex || 0) * 0.14;

      if (isDot) {
        var dOsc = ctx.createOscillator();
        var dGain = ctx.createGain();
        dOsc.type = "triangle";
        dOsc.frequency.setValueAtTime(240 * (skin.sfxPitch || 1), now);
        dOsc.frequency.exponentialRampToValueAtTime(68, now + 0.11);
        dGain.gain.setValueAtTime(0.32, now);
        dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        dOsc.connect(dGain);
        dGain.connect(ctx.destination);
        dOsc.start(now);
        dOsc.stop(now + 0.14);
        return;
      }

      var src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      var filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = (isPerfect ? 1400 : 950) * (skin.sfxPitch || 1) * pitchBoost;
      filter.Q.value = 1.6;
      var g = ctx.createGain();
      g.gain.setValueAtTime(isPerfect ? 0.22 : 0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.13);

      if (skin.id === "thunder" || isPerfect || (segIndex && segIndex > 0)) {
        var osc = ctx.createOscillator();
        var og = ctx.createGain();
        osc.type = skin.id === "thunder" ? "sawtooth" : "sine";
        osc.frequency.setValueAtTime((skin.id === "thunder" ? 540 : 380) * pitchBoost, now);
        osc.frequency.exponentialRampToValueAtTime((skin.id === "thunder" ? 210 : 520) * pitchBoost, now + 0.09);
        og.gain.setValueAtTime(0.085, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(og);
        og.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
      }
    },
    playSealSlam: function () {
      if (!ctx || muted) return;
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.28);
      gain.gain.setValueAtTime(0.42, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    },
    playLaunchWhoosh: function () {
      if (!ctx || muted) return;
      var now = ctx.currentTime;
      var src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      var filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(350, now);
      filter.frequency.exponentialRampToValueAtTime(3400, now + 0.24);
      var gain = ctx.createGain();
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.32);
    },
    playFailLaugh: function () {
      if (!ctx || muted) return;
      var now = ctx.currentTime;
      var notes = [520, 440, 490, 330];
      for (var i = 0; i < notes.length; i++) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = "square";
        o.frequency.setValueAtTime(notes[i], now + i * 0.085);
        g.gain.setValueAtTime(0.075, now + i * 0.085);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.075);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + i * 0.085);
        o.stop(now + i * 0.085 + 0.08);
      }
    }
  };
})();
