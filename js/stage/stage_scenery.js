/**
 * 풍경 배경 (stage_scenery) — 곡에 scenery 가 있으면 네온 배경(S.neon) 대신 이걸 쓴다
 * - 가로 그림(16:9) 여러 장을 곡 시간표대로 천천히 겹쳐 바꿈 (예: 봄 → 여름 → 노을 → 가을 → 겨울 → 밤)
 * - 박자마다 살짝 숨쉬듯 확대 · 성공하면 따뜻하게 번쩍 · 실패하면 살짝 붉게
 * - 그림마다 날리는 것: 벚꽃잎 / 햇빛 먼지 / 민들레 씨 / 낙엽 / 눈 / 반딧불 + 별똥별(밤)
 * - 잔잔한 곡이라 판정 반응도 잔잔하게: 성공하면 계절 바람이 한 줄기 불어 그 계절 것이 확 날림
 * - 댄스(쉬는) 구간엔 곡 주인 강시 그림(scenery.dancer)이 둥실둥실
 * stage_neon.js 다음, stage_main.js 전에 불러온다. 곡 정보: song.scenery = { fade, scenes:[{src, from, fx, focus}], dancer }
 */
(function () {
  var L = window.GangsiLab;
  var S = L.stage;
  var song = S.SONG;
  if (!song || !song.scenery) return;

  var SC = song.scenery;
  var FADE = SC.fade || 2.5; // 그림이 바뀌는 데 걸리는 초
  var scenes = SC.scenes.map(function (s) {
    var o = { src: s.src, from: s.from, fx: s.fx || "dust", focus: s.focus == null ? 0.4 : s.focus, img: new Image(), ready: false };
    o.img.onload = function () { o.ready = true; };
    return o;
  });
  var dancer = { img: new Image(), ready: false };
  dancer.img.onload = function () { dancer.ready = true; };
  var parts = [];
  var imp = { flash: 0, red: 0 };
  var lastT = 0;
  var gust = 0; // 성공 바람 (0~1)
  var stars = []; // 별똥별
  var chartRef = null;

  // 날림 효과 모양: 색 · 크기 · 떨어지는 속도(화면 높이 비율/초) · 흔들림
  var FX = {
    petal: { colors: ["#ffc4d8", "#ffd9e6", "#ff9ec4"], size: [3, 6], fall: 0.07, sway: 0.05, n: 34 },
    dust: { colors: ["#fff6c8", "#ffffff"], size: [1, 2.4], fall: -0.01, sway: 0.02, n: 28, glow: true },
    seed: { colors: ["#fffaf0", "#ffe9c0"], size: [2, 3.5], fall: -0.02, sway: 0.06, n: 18, glow: true },
    leaf: { colors: ["#e8892c", "#c9541e", "#f2b13a"], size: [3, 6], fall: 0.08, sway: 0.07, n: 30 },
    snow: { colors: ["#ffffff", "#eef6ff"], size: [1.5, 4], fall: 0.05, sway: 0.03, n: 60 },
    firefly: { colors: ["#fff38a", "#d8ff8a"], size: [1.5, 3], fall: 0, sway: 0.04, n: 26, glow: true, blink: true }
  };

  function sceneIndexAt(t) {
    var k = 0;
    for (var i = 0; i < scenes.length; i++) if (t >= scenes[i].from) k = i;
    return k;
  }
  function sectionAt(t) {
    if (!chartRef) return null;
    for (var i = 0; i < chartRef.sections.length; i++) {
      var s = chartRef.sections[i];
      if (t >= s.t0 && t < s.t1) return s;
    }
    return null;
  }

  // 16:9 그림을 칸에 꽉 채우기 (넘치는 쪽은 focus 위치를 중심으로 자름)
  function cover(ctx, sc, x0, w, h, zoom, alpha) {
    var im = sc.img;
    var k = Math.max(w / im.width, h / im.height) * zoom;
    var dw = im.width * k, dh = im.height * k;
    var dx = Math.min(x0, Math.max(x0 + w - dw, x0 + w / 2 - dw * sc.focus));
    var dy = Math.min(0, Math.max(h - dh, h * 0.5 - dh * 0.5));
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, dx, dy, dw, dh);
  }

  function shoot() {
    stars.push({ x: 0.35 + Math.random() * 0.7, y: Math.random() * 0.3, life: 0, max: 0.9 + Math.random() * 0.5, len: 0.12 + Math.random() * 0.1 });
  }

  function spawn(kind, w, h, anywhere) {
    var f = FX[kind];
    return {
      kind: kind,
      x: Math.random(),
      y: anywhere ? Math.random() : f.fall >= 0 ? -0.05 : 1.05,
      s: f.size[0] + Math.random() * (f.size[1] - f.size[0]),
      c: f.colors[Math.floor(Math.random() * f.colors.length)],
      v: f.fall * (0.6 + Math.random() * 0.8),
      ph: Math.random() * 6.28,
      spin: Math.random() * 6.28
    };
  }

  S.neon = {
    load: function () {
      scenes.forEach(function (s) { s.img.src = s.src; });
      if (SC.dancer) dancer.img.src = SC.dancer;
    },
    build: function (chart) { chartRef = chart; parts = []; },
    prewarm: function () { imp.flash = imp.red = 0; },
    pauseAll: function () {},
    reset: function () { parts = []; },
    kick: function (power) {
      imp.flash = Math.min(1, imp.flash + 0.18 * power);
      gust = Math.min(1, gust + 0.5 * power);
      var kind = scenes[sceneIndexAt(lastT)].fx;
      var extra = Math.round(6 * power);
      for (var i = 0; i < extra; i++) { var p = spawn(kind, 1, 1, true); p.x = Math.random() * 0.4; p.boost = 1; parts.push(p); }
      if (kind === "firefly" && Math.random() < 0.7) shoot();
    },
    burst: function () { imp.flash = 0.8; gust = 1; if (scenes[sceneIndexAt(lastT)].fx === "firefly") { shoot(); shoot(); } },
    missHit: function () { imp.red = 1; },
    update: function (t) {
      var dt = Math.max(0, Math.min(0.1, t - lastT));
      lastT = t;
      imp.flash *= Math.exp(-dt * 5);
      imp.red *= Math.exp(-dt * 4);
      gust *= Math.exp(-dt * 1.6);
      // 밤: 가끔 저절로 별똥별
      if (FX[scenes[sceneIndexAt(t)].fx] === FX.firefly && Math.random() < dt * 0.35) shoot();
      stars = stars.filter(function (s) { s.life += dt; return s.life < s.max; });
      var kind = scenes[sceneIndexAt(t)].fx;
      var f = FX[kind];
      // 그림이 바뀌면 날리는 것도 서서히 바뀜: 다른 종류는 화면 밖으로 빠지면 사라짐
      var mine = 0;
      parts.forEach(function (p) { if (p.kind === kind) mine++; });
      if (!parts.length) for (var i = 0; i < f.n; i++) parts.push(spawn(kind, 1, 1, true));
      else if (mine < f.n && Math.random() < 0.5) parts.push(spawn(kind, 1, 1, f.fall === 0));
      parts = parts.filter(function (p) {
        var g = FX[p.kind];
        p.y += p.v * dt;
        p.x += Math.sin(t * 0.8 + p.ph) * g.sway * dt + gust * 0.25 * dt * (p.boost ? 1.6 : 1);
        if (gust > 0.05) p.spin += dt * 6 * gust;
        p.spin += dt * 2;
        if (g.fall === 0) { p.y += Math.sin(t * 0.6 + p.ph) * 0.01 * dt; p.x += Math.cos(t * 0.5 + p.ph) * 0.01 * dt; }
        var out = p.y > 1.08 || p.y < -0.08 || p.x < -0.1 || p.x > 1.1;
        return !out && (p.kind === kind || Math.random() > 0.004);
      });
    },

    draw: function (ctx, t, w, h, bounce, x0) {
      x0 = x0 || 0;
      var i = sceneIndexAt(t);
      var cur = scenes[i];
      var prev = i > 0 ? scenes[i - 1] : null;
      var mix = prev ? Math.min(1, (t - cur.from) / FADE) : 1;
      // 박자 숨쉬기 + 아주 천천히 다가가는 카메라
      var zoom = 1.02 + 0.012 * bounce + ((t - cur.from) % 60) * 0.0004;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, w, h);
      ctx.clip();
      if (prev && mix < 1 && prev.ready) cover(ctx, prev, x0, w, h, zoom, 1);
      if (cur.ready) cover(ctx, cur, x0, w, h, zoom, prev && prev.ready ? mix : 1);
      ctx.globalAlpha = 1;
      ctx.restore();
      // 가로 화면: 부적판 쪽에도 같은 그림의 들판 부분을 어둡게 깔아 화면이 이어지게
      var VW = ctx.canvas.clientWidth || window.innerWidth;
      if (VW - w > 40) {
        var ox = x0 > 0 ? 0 : x0 + w, ow = VW - w;
        ctx.save();
        ctx.beginPath();
        ctx.rect(ox, 0, ow, h);
        ctx.clip();
        var side = function (sc, a) { if (sc && sc.ready) cover(ctx, { img: sc.img, focus: 0.78 }, ox, ow, h, zoom, a); };
        if (prev && mix < 1) side(prev, 1);
        side(cur, prev && prev.ready ? mix : 1);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(18,13,22,0.5)";
        ctx.fillRect(ox, 0, ow, h);
        ctx.restore();
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, w, h);
      ctx.clip();

      // 날리는 것들
      parts.forEach(function (p) {
        var g = FX[p.kind];
        var px = x0 + p.x * w, py = p.y * h;
        var a = g.blink ? 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.2 + p.ph)) : 0.9;
        ctx.globalAlpha = a;
        ctx.fillStyle = p.c;
        if (g.glow) { ctx.shadowColor = p.c; ctx.shadowBlur = p.s * 4; }
        if (p.kind === "petal" || p.kind === "leaf") {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(p.spin);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, p.s, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      });
      ctx.globalAlpha = 1;
      // 별똥별: 오른쪽 위에서 왼쪽 아래로 긴 꼬리
      stars.forEach(function (s) {
        var k = s.life / s.max;
        var hx = x0 + (s.x - k * 0.35) * w, hy = (s.y + k * 0.22) * h;
        var tx = hx + s.len * w, ty = hy - s.len * h * 0.62;
        var gr = ctx.createLinearGradient(hx, hy, tx, ty);
        var a = Math.sin(k * Math.PI);
        gr.addColorStop(0, "rgba(255,255,235," + a.toFixed(3) + ")");
        gr.addColorStop(1, "rgba(160,200,255,0)");
        ctx.strokeStyle = gr;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,240," + a.toFixed(3) + ")";
        ctx.shadowColor = "#fff8d0";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(hx, hy, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // 쉬는(댄스) 구간: 곡 주인 강시가 박자에 둥실
      var sec = sectionAt(t);
      if (sec && sec.type === "dance" && dancer.ready) {
        var k = Math.min(1, (t - sec.t0) / 0.6, (sec.t1 - t) / 0.6);
        if (k > 0) {
          // 그림 속 나무 아래 나비와 겹치지 않게 오른쪽 풀밭에서 (조금 작게)
          var dh = Math.min(h * 0.3, w * 0.42), dw = dh * (dancer.img.width / dancer.img.height);
          var hop = bounce * h * 0.025, cx = x0 + w * 0.76, fy = h * 0.84;
          ctx.globalAlpha = k;
          ctx.fillStyle = "rgba(0,0,0,0.25)";
          ctx.beginPath();
          ctx.ellipse(cx, fy, dw * 0.35, dh * 0.05, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(dancer.img, cx - dw / 2, fy - dh - hop, dw, dh);
          ctx.globalAlpha = 1;
        }
      }

      // 판정 반응: 성공 = 따뜻한 빛 / 실패 = 붉은 기운
      if (imp.flash > 0.02) {
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = "rgba(255,226,170," + (0.16 * imp.flash).toFixed(3) + ")";
        ctx.fillRect(x0, 0, w, h);
        ctx.globalCompositeOperation = "source-over";
      }
      if (imp.red > 0.02) {
        ctx.fillStyle = "rgba(120,0,20," + (0.28 * imp.red).toFixed(3) + ")";
        ctx.fillRect(x0, 0, w, h);
      }
      // 글씨·부적판이 잘 보이게 위아래를 살짝 어둡게
      var g2 = ctx.createLinearGradient(0, 0, 0, h);
      g2.addColorStop(0, "rgba(18,13,22,0.45)");
      g2.addColorStop(0.18, "rgba(18,13,22,0)");
      g2.addColorStop(0.8, "rgba(18,13,22,0)");
      g2.addColorStop(1, "rgba(18,13,22,0.5)");
      ctx.fillStyle = g2;
      ctx.fillRect(x0, 0, w, h);
      ctx.restore();
    }
  };
})();
