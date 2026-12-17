/**
 * 노란 부적 화면 & 실시간 둥근 붓획 + 다단 매듭/부채꼴 가이드 렌더러 (v2)
 */
(function () {
  var utils = window.Moshan.utils;
  var particles = [];
  var camCol = 0;
  var camRow = 0;

  function spawnParticles(x, y, skin, count, spread) {
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = (0.4 + Math.random() * 1.1) * spread;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        decay: 1.8 + Math.random() * 1.6,
        size: 3 + Math.random() * 5,
        color: i % 2 === 0 ? skin.accentColor : skin.particleColor
      });
    }
  }

  function drawHanjiPaper(ctx, x, y, w, h, skin) {
    ctx.save();
    ctx.fillStyle = skin.paperTint || "#f3c84c";
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = "rgba(130, 88, 12, 0.055)";
    for (var yy = y + 6; yy < y + h; yy += 11) {
      ctx.fillRect(x, yy, w, 2);
    }
    ctx.strokeStyle = "#b92820";
    ctx.lineWidth = Math.max(4, w * 0.018);
    ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
    ctx.strokeStyle = "rgba(185, 40, 32, 0.42)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 18, y + 18, w - 36, h - 36);
    ctx.restore();
  }

  function buildGuideNodes(note, cx, cy) {
    var cfg = window.Moshan.config;
    var segs = note.segments;
    if (segs.length === 1 && segs[0].dir === "dot") {
      return [{ x: cx, y: cy }];
    }

    var len = segs.length === 1 ? 150 : segs.length === 2 ? 128 : 104;
    var pts = [{ x: 0, y: 0 }];
    for (var i = 0; i < segs.length; i++) {
      var d = cfg.DIRS[segs[i].dir];
      var prev = pts[pts.length - 1];
      pts.push({ x: prev.x + d.dx * len, y: prev.y + d.dy * len });
    }

    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (var k = 0; k < pts.length; k++) {
      if (pts[k].x < minX) minX = pts[k].x;
      if (pts[k].x > maxX) maxX = pts[k].x;
      if (pts[k].y < minY) minY = pts[k].y;
      if (pts[k].y > maxY) maxY = pts[k].y;
    }
    var ox = cx - (minX + maxX) * 0.5;
    var oy = cy - (minY + maxY) * 0.5;
    for (var m = 0; m < pts.length; m++) {
      pts[m].x += ox;
      pts[m].y += oy;
    }
    return pts;
  }

  function drawGuide(ctx, w, h, activeNote, songTime, skin) {
    if (!activeNote) return;
    var curSeg = activeNote.segments[activeNote.segIndex];
    if (!curSeg) return;
    var dt = curSeg.time - songTime;
    if (dt > 1.35 || dt < -0.42) return;

    var cfg = window.Moshan.config;
    var cx = w * 0.5;
    var cy = h * 0.53;
    var nodes = buildGuideNodes(activeNote, cx, cy);
    var isPerfectWindow = Math.abs(dt) <= cfg.JUDGE_PERFECT_SEC;
    var pulse = utils.clamp(1 - Math.abs(dt) / 1.1, 0.30, 1);

    ctx.save();

    if (curSeg.dir === "dot") {
      var ringR = Math.max(38, 42 + Math.max(0, dt) * 105);
      ctx.strokeStyle = isPerfectWindow ? "#ffe46b" : skin.sealColor;
      ctx.lineWidth = isPerfectWindow ? 9 : 5;
      ctx.globalAlpha = 0.88 * pulse;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isPerfectWindow ? "#ffe46b" : "#1e160d";
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffe999";
      ctx.font = "900 26px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("탁!", cx, cy + 1);
      ctx.restore();
      return;
    }

    var activeStart = nodes[activeNote.segIndex];
    var dirSpec = cfg.DIRS[curSeg.dir];
    ctx.save();
    ctx.fillStyle = isPerfectWindow ? "rgba(255, 228, 107, 0.28)" : "rgba(197, 42, 36, 0.14)";
    ctx.beginPath();
    ctx.moveTo(activeStart.x, activeStart.y);
    ctx.arc(
      activeStart.x,
      activeStart.y,
      148,
      dirSpec.angle - cfg.FAN_HALF_ANGLE_RAD,
      dirSpec.angle + cfg.FAN_HALF_ANGLE_RAD
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (var s = 0; s < activeNote.segments.length; s++) {
      var pA = nodes[s];
      var pB = nodes[s + 1];
      var seg = activeNote.segments[s];
      ctx.strokeStyle = seg.hit
        ? skin.accentColor
        : s === activeNote.segIndex
          ? "rgba(30, 22, 16, 0.52)"
          : "rgba(30, 22, 16, 0.22)";
      ctx.lineWidth = seg.hit ? 22 : s === activeNote.segIndex ? 20 : 14;
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
    }

    for (var m = 0; m < activeNote.segments.length; m++) {
      var segObj = activeNote.segments[m];
      var knot = nodes[m + 1];
      var isCurrent = m === activeNote.segIndex;

      if (isCurrent) {
        var r = Math.max(28, 30 + Math.max(0, dt) * 88);
        ctx.strokeStyle = isPerfectWindow ? "#ffe46b" : skin.sealColor;
        ctx.lineWidth = isPerfectWindow ? 8 : 4.5;
        ctx.globalAlpha = 0.9 * pulse;
        ctx.beginPath();
        ctx.arc(knot.x, knot.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = segObj.hit ? "#45c466" : isCurrent ? (isPerfectWindow ? "#ffe46b" : "#c52a24") : "#362b22";
      ctx.beginPath();
      ctx.arc(knot.x, knot.y, isCurrent ? 22 : 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fff8df";
      ctx.font = "900 " + (isCurrent ? 18 : 13) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(m + 1), knot.x, knot.y + 1);
    }

    ctx.fillStyle = "#1e160d";
    ctx.beginPath();
    ctx.arc(nodes[0].x, nodes[0].y, 11, 0, Math.PI * 2);
    ctx.fill();

    var totalSegs = activeNote.segments.length;
    var stepHint = totalSegs === 1
      ? dirSpec.arrow + " " + dirSpec.label + " 스윽!"
      : (activeNote.segIndex === 0
        ? "① " + dirSpec.arrow + " 긋고 유지!"
        : "② " + dirSpec.arrow + (activeNote.segIndex === totalSegs - 1 ? " 꺾어 빼기!" : " 연속 꺾기!"));
    ctx.fillStyle = "#7e1913";
    ctx.font = "900 20px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(stepHint, cx, cy + 205);

    ctx.restore();
  }

  function updateAndDrawParticles(ctx, dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTrail(ctx, trail, skin) {
    if (!trail || trail.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (var i = 1; i < trail.length; i++) {
      var t = i / trail.length;
      ctx.strokeStyle = skin.id === "thunder" ? skin.accentColor : skin.coreColor;
      ctx.globalAlpha = t * 0.65;
      ctx.lineWidth = 4 + t * 14;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();

      if (skin.id === "thunder" && i % 3 === 0) {
        ctx.strokeStyle = "#d9c2ff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(trail[i].x, trail[i].y);
        ctx.lineTo(trail[i].x + (Math.random() - 0.5) * 32, trail[i].y + (Math.random() - 0.5) * 32);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  window.Moshan.engine.talismanRenderer = {
    burst: function (x, y, skin, count) {
      spawnParticles(x, y, skin, count || 18, 220);
    },
    render: function (ctx, dt, view) {
      var W = window.Moshan.config.LOGICAL_WIDTH;
      var H = window.Moshan.config.LOGICAL_HEIGHT;
      var skin = view.skin;
      var phase = view.phase;

      ctx.fillStyle = "#16101c";
      ctx.fillRect(0, 0, W, H);

      if (phase === "playing") {
        drawHanjiPaper(ctx, 0, 0, W, H, skin);

        var targetCell = view.activeNote ? view.activeNote.cell : 0;
        var tCol = targetCell % 2;
        var tRow = Math.floor(targetCell / 2);
        var lerpK = Math.min(1, dt * 10);
        camCol = utils.lerp(camCol, tCol, lerpK);
        camRow = utils.lerp(camRow, tRow, lerpK);

        var zoomW = W * 1.56;
        var zoomH = H * 1.56;
        var offX = -camCol * (zoomW - W);
        var offY = -camRow * (zoomH - H);
        ctx.save();
        ctx.translate(offX, offY);
        window.Moshan.data.brushArt.drawLiveStrokes(ctx, view.songId, zoomW, zoomH, skin, view.strokeStates);
        ctx.restore();

        ctx.save();
        var ix = W - 64;
        var iy = 92;
        for (var ci = 0; ci < 4; ci++) {
          ctx.fillStyle = ci === targetCell ? "#c52a24" : "rgba(30,22,16,0.22)";
          ctx.fillRect(ix + (ci % 2) * 20, iy + Math.floor(ci / 2) * 24, 16, 20);
        }
        ctx.restore();

        drawGuide(ctx, W, H, view.activeNote, view.songTime, skin);
        drawTrail(ctx, window.Moshan.engine.input.getTrail(), skin);
      } else if (phase === "reveal" || phase === "charge" || phase === "launch") {
        var rProg = phase === "reveal" ? utils.clamp(view.phaseTime / 1.0, 0, 1) : 1;
        var zoomScale = phase === "reveal" ? utils.lerp(1.56, 0.84, utils.easeOutCubic(rProg)) : 0.84;
        var launchOffsetY = 0;
        var launchScale = 1;
        var rot = 0;

        if (phase === "charge") {
          rot = view.chargeRatio * Math.PI * 4 + Math.sin(view.phaseTime * 22) * 0.03;
          zoomScale = 0.84 + view.chargeRatio * 0.05;
        } else if (phase === "launch") {
          var lt = utils.clamp(view.phaseTime / window.Moshan.config.LAUNCH_DURATION_SEC, 0, 1);
          launchOffsetY = -utils.easeInOutCubic(lt) * H * 1.1;
          launchScale = utils.lerp(1, 0.25, lt);
          rot = lt * Math.PI * 5;
        }

        ctx.save();
        ctx.translate(W * 0.5, H * 0.5 + launchOffsetY);
        ctx.rotate(rot);
        ctx.scale(zoomScale * launchScale, zoomScale * launchScale);

        var pw = W * 0.92;
        var ph = H * 0.86;
        ctx.shadowColor = skin.glowColor;
        ctx.shadowBlur = phase === "charge" ? 28 + view.chargeRatio * 34 : 18;
        drawHanjiPaper(ctx, -pw / 2, -ph / 2, pw, ph, skin);
        ctx.shadowBlur = 0;

        ctx.save();
        ctx.translate(-pw / 2, -ph / 2);
        window.Moshan.data.brushArt.drawTalismanArt(
          ctx,
          view.songId,
          pw,
          ph,
          skin,
          phase === "reveal" ? rProg : 1,
          view.strokeStates || null
        );
        ctx.restore();
        ctx.restore();

        if (phase === "charge") {
          ctx.save();
          ctx.translate(W * 0.5, H * 0.5);
          ctx.strokeStyle = view.chargeRatio >= 1 ? "#ffe46b" : skin.accentColor;
          ctx.lineWidth = view.chargeRatio >= 1 ? 14 : 9;
          ctx.beginPath();
          ctx.arc(0, 0, 195, -Math.PI / 2, -Math.PI / 2 + view.chargeRatio * Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          drawTrail(ctx, window.Moshan.engine.input.getTrail(), skin);
        }
      }

      updateAndDrawParticles(ctx, dt);
    }
  };
})();
