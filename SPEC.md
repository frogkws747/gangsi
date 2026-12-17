# 모산파 간시장 — 부적 리듬 검증판 모듈 명세서 (SPEC.md · v2)

이 문서는 **여러 AI(Gemini / ChatGPT / Claude 등)와 한 파일씩 나눠 협업**할 때 서로 코드나 기획을 깨뜨리지 않도록 지켜야 하는 단일 기준서입니다.

## 1. v2 확정 핵심 규격
- **각진 입력 → 둥근 각 붓획 보정(실시간 채우기):**
  - 플레이어는 확대된 4칸(`2×2`) 위에서 각진 가이드(`●`, `→`, `━━▶`, `ㄱ`/`ㄴ`, `ㄷ`/`ㄹ`, `↗↘↙↖`, `V`/`ㅅ`/`Z`)만 박자에 맞춰 긋습니다.
  - 성공할 때마다 `brush_art.js`의 해당 획이 **둥근 각(Quadratic Corner Rounding) 수묵·갈필 붓획**으로 확대 화면에 실시간 채워집니다.
  - MISS가 난 획은 구멍이 뚫리지 않게 먹물이 모자란 연한 갈필(`alpha 0.24`)로 남겨 완성 부적 형태를 지킵니다.
- **3단계 난이도 누적 해금:**
  1. **1난이도 (EASY):** `점획(● 탁!)` + `직선 단획(↑↓←→ 스윽!)`
  2. **2난이도 (NORMAL):** 1난이도 + `장획(━━▶)` + `이절획(ㄱ/ㄴ)` + `단일 대각선(↗↘↙↖)` 추가
  3. **3난이도 (HARD):** 1·2난이도 + `삼절획(ㄷ/ㄹ)` + `대각 꺾기(V/ㅅ/Z)` 추가
- **±32° 부채꼴(꼭지점→넓은 끝) 판정 & 안전 규칙:**
  - 터치 시작점(또는 꺾임 롤링 앵커)을 꼭지점으로 목표 방향 기준 **`±32°` 부채꼴** 안에 들면 성공합니다.
  - 연속 꺾기에서 부채꼴 겹침을 막기 위해 **45° 얕은 연속 꺾기는 금지**하며, 반드시 **90° 이상 꺾임**만 허용합니다.
  - 장획/꺾임획의 마지막 매듭은 **끝점 통과 또는 박자 근처 출봉(손 떼기)** 중 먼저 맞는 쪽으로 인정합니다.
- **기술 전제:** `file://` 더블클릭 실행과 GitHub Pages 모두 호환되도록 **ES 모듈 대신 순서 보장 클래식 `<script defer>` + `window.Moshan` 전역 네임스페이스**를 유지합니다.

## 2. 모듈 간 계약 (절대 임의 변경 금지)
- `Moshan.data.brushArt.getRecipe(songId)` → `{ topCharm, sealLines, washes, strokes }`
- `Moshan.data.brushArt.drawLiveStrokes(ctx, songId, w, h, skin, strokeStates)`
- `Moshan.data.brushArt.drawTalismanArt(ctx, songId, w, h, skin, progress, strokeStates)`
- `Moshan.data.songs[id].buildChart(difficulty)` → `{ bpm, beatSec, notes, playEndTime, durationSec }`
- `Moshan.engine.input.bind(canvas, { getExpectedSegment, onSegmentInput, onHoldRelease, onChargeProgress, onFlickLaunch, onTapSkip })`
- `Moshan.engine.talismanRenderer.render(ctx, dt, view)`, `burst(x, y, skin, count)`
- `Moshan.engine.stageRenderer.renderStage(ctx, view)`, `renderFail(ctx, view)`
