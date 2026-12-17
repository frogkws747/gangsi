/**
 * 터치 / 마우스 입력 제스처 감지기 (v2)
 * - 부채꼴 판정: 시작 꼭지점(또는 꺾임 롤링 앵커) 기준 목표 방향 ±32° 부채꼴 안에 들면 성공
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

  function matchesTargetFan(dx, dy, targetDirKey) {
    var cfg = window.Moshan.config;
    var dirSpec = cfg.DIRS[targetDirKey];
    if (!dirSpec || targetDirKey === "dot") return false;
    var ang = Math.atan2(dy, dx);
    return utils.angleDiffRad(ang, dirSpec.angle) <= cfg.FAN_HALF_ANGLE_RAD;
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
            if (holdingMultiNote && lastMatchedDir && lastMatchedDir !== expected.dir) {
              var stepDx = pt.x - lastX;
              var stepDy = pt.y - lastY;
              if (Math.hypot(stepDx, stepDy) > 2 && matchesTargetFan(stepDx, stepDy, lastMatchedDir)) {
                pivotX = pt.x;
                pivotY = pt.y;
              }
            }

            var dx = pt.x - pivotX;
            var dy = pt.y - pivotY;
            var dist = Math.hypot(dx, dy);
            var minD = holdingMultiNote ? cfg.MIN_BEND_DIST : cfg.MIN_SWIPE_DIST;

            if (dist >= minD) {
              var inFan = matchesTargetFan(dx, dy, expected.dir);
              if (inFan) {
                var res = callbacks.onSegmentInput(expected.dir, pt, false);
                if (res && res.matched) {
                  lastMatchedDir = expected.dir;
                  pivotX = pt.x;
                  pivotY = pt.y;
                  holdingMultiNote = !!res.continueHold;
                  lockedUntilUp = !res.continueHold;
                }
              } else if (!holdingMultiNote && dist >= minD + 16) {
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
            (expected.isLong || (dist >= cfg.MIN_RELEASE_DIST && matchesTargetFan(dx, dy, expected.dir)));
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
