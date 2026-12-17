/**
 * 터치 / 마우스 입력 제스처 감지기 (v4)
 * - 3구간 방향 판정: 시작 꼭지점(또는 꺾임 롤링 앵커) 기준
 *   ① 정방향(허용 반각 이내) → 최소 거리만 넘으면 즉시 성공
 *   ② 반대 방향(≥120°) → 20px 만 밀어도 즉시 wrong + 잠금 (단일 획·꺾기 획 동일)
 *   ③ 옆방향(반각 초과 ~ 120° 미만) → 손목 흔들림 배려, 56px 넘게 확실히 빗나가야만 wrong
 * - 단일 획 ±45° / 연속 꺾기 획 ±38° (두 부채꼴이 겹치지 않게)
 * - 마지막 획은 끝점 통과 OR 박자 근처 출봉(손 떼기) 겸용 판정
 */
(function () {
  var utils = window.Moshan.utils;
  var activePointers = {};
  var primaryId = null;
  var startX = 0;
  var startY = 0;
  var pivotX = 0;
  var pivotY = 0;
  var lastX = 0;
  var lastY = 0;
  var lastMatchedDir = null;
  var holdingMultiNote = false;
  var lockedUntilUp = false;
  var prevAngle = null;
  var chargeAccum = 0;
  var chargeReady = false;
  var trail = [];

  var callbacks = {
    getExpectedSegment: function () { return null; },
    onSegmentInput: function () { return { matched: false, continueHold: false }; },
    onHoldRelease: function () {},
    onChargeProgress: function () {},
    onFlickLaunch: function () {},
    onTapSkip: function () {}
  };

  function getMode() {
    return window.Moshan.state.phase;
  }

  function clientToLogical(canvas, clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var sx = window.Moshan.config.LOGICAL_WIDTH / Math.max(1, rect.width);
    var sy = window.Moshan.config.LOGICAL_HEIGHT / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * sx,
      y: (clientY - rect.top) * sy
    };
  }

  function fanHalfRad(isBend) {
    var cfg = window.Moshan.config;
    return isBend ? cfg.FAN_BEND_HALF_RAD : cfg.FAN_SINGLE_HALF_RAD;
  }

  function matchesTargetFan(dx, dy, targetDirKey, halfRad) {
    var cfg = window.Moshan.config;
    var dirSpec = cfg.DIRS[targetDirKey];
    if (!dirSpec || targetDirKey === "dot") return false;
    var ang = Math.atan2(dy, dx);
    var limit = halfRad != null ? halfRad : cfg.FAN_SINGLE_HALF_RAD;
    return utils.angleDiffRad(ang, dirSpec.angle) <= limit;
  }

  window.Moshan.engine.input = {
    getTrail: function () {
      return trail;
    },
    isHoldingMulti: function () {
      return holdingMultiNote;
    },
    getChargeProgress: function () {
      return utils.clamp(
        Math.abs(chargeAccum) / window.Moshan.config.CHARGE_TARGET_RADIANS,
        0,
        1
      );
    },
    resetCharge: function () {
      chargeAccum = 0;
      chargeReady = false;
      prevAngle = null;
      trail = [];
    },
    resetStrokeState: function () {
      holdingMultiNote = false;
      lockedUntilUp = false;
      lastMatchedDir = null;
    },
    bind: function (canvas, cbs) {
      callbacks = Object.assign({}, callbacks, cbs || {});

      canvas.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        window.Moshan.engine.audio.unlock();
        var pt = clientToLogical(canvas, e.clientX, e.clientY);
        activePointers[e.pointerId] = pt;

        if (primaryId !== null && primaryId !== e.pointerId) {
          return;
        }
        primaryId = e.pointerId;
        startX = pivotX = lastX = pt.x;
        startY = pivotY = lastY = pt.y;
        lockedUntilUp = false;
        holdingMultiNote = false;
        lastMatchedDir = null;
        trail = [{ x: pt.x, y: pt.y, alpha: 1 }];

        var mode = getMode();
        if (mode === "playing") {
          var expected = callbacks.getExpectedSegment();
          if (expected && expected.dir === "dot") {
            var res = callbacks.onSegmentInput("dot", pt, false);
            if (res && res.matched) {
              lockedUntilUp = !res.continueHold;
              holdingMultiNote = !!res.continueHold;
            }
          }
        } else if (mode === "charge") {
          var cx = window.Moshan.config.LOGICAL_WIDTH * 0.5;
          var cy = window.Moshan.config.LOGICAL_HEIGHT * 0.52;
          prevAngle = Math.atan2(pt.y - cy, pt.x - cx);
        } else if (mode === "fail" || mode === "stage") {
          callbacks.onTapSkip();
        }
      });

      canvas.addEventListener("pointermove", function (e) {
        if (primaryId !== e.pointerId) return;
        e.preventDefault();
        var pt = clientToLogical(canvas, e.clientX, e.clientY);
        var mode = getMode();
        var cfg = window.Moshan.config;

        trail.push({ x: pt.x, y: pt.y, alpha: 1 });
        if (trail.length > 28) trail.shift();

        if (mode === "playing" && !lockedUntilUp) {
          var expected = callbacks.getExpectedSegment();
          if (expected && expected.dir !== "dot") {
            // 다단 꺾기 획(2·3구간)은 첫 구간부터 좁은 부채꼴을 씁니다
            var isBend = holdingMultiNote || !expected.isLast;
            var halfRad = fanHalfRad(isBend);
            if (holdingMultiNote && lastMatchedDir && lastMatchedDir !== expected.dir) {
              var stepDx = pt.x - lastX;
              var stepDy = pt.y - lastY;
              if (Math.hypot(stepDx, stepDy) > 2 && matchesTargetFan(stepDx, stepDy, lastMatchedDir, halfRad)) {
                pivotX = pt.x;
                pivotY = pt.y;
              }
            }

            var dx = pt.x - pivotX;
            var dy = pt.y - pivotY;
            var dist = Math.hypot(dx, dy);
            var minD = holdingMultiNote ? cfg.MIN_BEND_DIST : cfg.MIN_SWIPE_DIST;
            var dirSpec = cfg.DIRS[expected.dir];
            var ang = dirSpec ? Math.atan2(dy, dx) : 0;
            var diff = dirSpec ? utils.angleDiffRad(ang, dirSpec.angle) : 0;

            if (dirSpec && diff >= cfg.OPPOSITE_ANGLE_RAD && dist >= cfg.MIN_OPPOSITE_DIST) {
              // ② 정반대 방향: 조금만 밀어도 엄격하게 끊고 손을 뗄 때까지 잠금(단일·꺾기 공통)
              callbacks.onSegmentInput("wrong", pt, false);
              lockedUntilUp = true;
            } else if (dist >= minD) {
              if (dirSpec && diff <= halfRad) {
                // ① 정방향
                var res = callbacks.onSegmentInput(expected.dir, pt, false);
                if (res && res.matched) {
                  lastMatchedDir = expected.dir;
                  pivotX = pt.x;
                  pivotY = pt.y;
                  holdingMultiNote = !!res.continueHold;
                  lockedUntilUp = !res.continueHold;
                }
              } else if (dist >= cfg.SIDE_WRONG_DIST) {
                // ③ 옆방향: 흔들림은 봐주고 확실히 빗나갔을 때만 miss
                callbacks.onSegmentInput("wrong", pt, false);
                lockedUntilUp = true;
              }
            }
          }
        } else if (mode === "charge") {
          var cx = cfg.LOGICAL_WIDTH * 0.5;
          var cy = cfg.LOGICAL_HEIGHT * 0.52;
          var ang = Math.atan2(pt.y - cy, pt.x - cx);
          if (prevAngle !== null) {
            var delta = ang - prevAngle;
            if (delta > Math.PI) delta -= Math.PI * 2;
            if (delta < -Math.PI) delta += Math.PI * 2;
            chargeAccum += delta;
          }
          prevAngle = ang;
          var ratio = utils.clamp(Math.abs(chargeAccum) / cfg.CHARGE_TARGET_RADIANS, 0, 1);
          callbacks.onChargeProgress(ratio);
          if (ratio >= 1 && !chargeReady) {
            chargeReady = true;
            startX = pt.x;
            startY = pt.y;
          }

          var fdx = pt.x - startX;
          var fdy = pt.y - startY;
          if (chargeReady && fdy < -95 && Math.abs(fdy) > Math.abs(fdx) * 1.4 && pt.y < lastY) {
            callbacks.onFlickLaunch(true);
            chargeReady = false;
          }
        }

        lastX = pt.x;
        lastY = pt.y;
      });

      function onUp(e) {
        delete activePointers[e.pointerId];
        if (primaryId !== e.pointerId) return;
        var mode = getMode();
        var cfg = window.Moshan.config;

        if (mode === "playing" && holdingMultiNote) {
          var expected = callbacks.getExpectedSegment();
          var dx = lastX - pivotX;
          var dy = lastY - pivotY;
          var dist = Math.hypot(dx, dy);
          var allowReleaseHit = expected &&
            expected.isLast &&
            (expected.isLong || (dist >= cfg.MIN_RELEASE_DIST && matchesTargetFan(dx, dy, expected.dir, fanHalfRad(holdingMultiNote || !expected.isLast))));
          if (allowReleaseHit) {
            var res = callbacks.onSegmentInput(expected.dir, { x: lastX, y: lastY }, true);
            if (!res || !res.matched) {
              callbacks.onHoldRelease();
            }
          } else {
            callbacks.onHoldRelease();
          }
        } else if (mode === "charge" && chargeReady && lastY - startY < -55) {
          callbacks.onFlickLaunch(true);
          chargeReady = false;
        }

        primaryId = null;
        prevAngle = null;
        holdingMultiNote = false;
        lockedUntilUp = false;
        lastMatchedDir = null;
      }

      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", onUp);
    }
  };
})();
