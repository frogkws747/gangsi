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

## 3. 2단계 추가: 실제 AI 음원 로더 · beatTimes 채보 (v2.1)

### 3-1. 곡 데이터 스키마 (`js/data/songs.js`)
각 곡 객체는 아래 선택 필드를 가집니다. 셋 다 없어도 기존과 똑같이 동작합니다.

| 필드 | 타입 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `audioUrl` | string | `""` | 실음원 경로(`.mp3`/`.ogg`/`.wav`). 상대 경로·절대 URL 모두 가능. 비어 있으면 합성 비트로 재생 |
| `audioStartOffsetSec` | number | `0` | 실음원에서 차트 0초로 쓸 지점(앞부분 인트로 건너뛰기) |
| `beatTimes` | number[] | `[]` | 실음원 채보용 박자 타임스탬프(초). 비어 있으면 고정 BPM 생성 |

```js
pig: {
  id: "pig", bpm: 118, baseFreq: 196,
  audioUrl: "",              // 예: "./audio/pig.mp3"
  audioStartOffsetSec: 0,    // 예: 1.85
  beatTimes: [],             // 예: [2.0, 2.51, 3.02, ...]
  buildChart: function (diff) { return buildChart("pig", 118, diff); }
}
```

- `beatTimes`는 **노트(획) 시작 시각** 배열입니다. 노트 수보다 짧으면 마지막 두 값의 간격으로 뒤를 이어 붙이고, 1개뿐이면 `60/bpm` 간격을 씁니다. 음수·NaN·오름차순이 아닌 값은 무시합니다.
- 꺾임획의 2·3번째 세그먼트는 노트 간격 안쪽에 비례 배치(`2획=0.42`, `3획=0.34 / 0.68`)해 박이 촘촘해도 앞뒤 획과 겹치지 않습니다.
- `beatTimes`가 비어 있으면 기존 고정 BPM 채보(25~28초, 3단계 누적 획 규칙)가 **한 글자도 바뀌지 않고** 그대로 쓰입니다.

### 3-2. 오디오 엔진 계약 (`js/engine/audio.js`)
`Moshan.engine.audio`의 기존 시그니처(`unlock`, `setMuted`, `isMuted`, `startSong`, `stopSong`, `getSongTime`, `playBrushSfx`, `playSealSlam`, `playLaunchWhoosh`, `playFailLaugh`)는 **그대로 유지**합니다. 2단계에서 추가된 것:

- `preloadSong(song)` → `Promise<AudioBuffer|null>`
  - `song.audioUrl`을 `fetch` → `decodeAudioData`로 디코딩해 `song.id`별로 캐시. 같은 곡 중복 호출은 진행 중 Promise를 재사용.
  - URL이 없거나 fetch/decode 실패 시 **reject하지 않고 `null`** 로 resolve → 호출측은 합성 비트로 진행.
- `loadCustomAudioFile(songId, fileOrArrayBuffer)` → `Promise<AudioBuffer|null>`
  - 임시 로컬 음원을 디코딩해 해당 곡 캐시에 등록(`beatTimes` 채보를 그 음원에 맞춰 시험할 때 사용).
- `clearCustomAudio(songId)` — 임시 음원 캐시 삭제(등록 전 `audioUrl`/합성 비트로 복귀).
- `getAudioSourceInfo(songId)` → `{ mode: "custom"|"ai"|"synth", name, durationSec, error }`
- `isPlayingBuffer()` → 실음원 재생 중 여부

재생 규칙:
- **HTML `<audio>` 요소는 쓰지 않습니다.** `AudioBufferSourceNode.start(when, offset)`만 사용.
- 판정 시계는 `AudioContext.currentTime` 하나만 봅니다: `getSongTime(syncOffsetMs) = ctx.currentTime - trackStartCtxTime - syncOffsetMs/1000`.
- 실음원이 준비돼 있으면 `startSong`이 합성 비트 스케줄러 대신 실음원을 `trackStartCtxTime`에 맞춰 시작하고, 없으면 기존 합성 비트 스케줄러가 돕니다.
- `stopSong()`은 스케줄러 정지 + 재생 중 `AudioBufferSourceNode.stop()/disconnect()`(try/catch)로 재도전·나가기 시 음원 겹침을 막습니다.

### 3-3. 앱 계층 규칙 (`js/app.js`)
- `startGame()`은 `async`. `audio.preloadSong(currentSong)` 완료 후 `audio.startSong(...)` → `setPhase("playing")`.
- 프리로드는 **10초 타임아웃**(`PRELOAD_TIMEOUT_MS`)으로 끊습니다. 네트워크가 늦어도 화면이 잠기지 않고, 그대로 합성 비트로 출발합니다.
- 로딩 중에는 `#btn-start` / `#btn-retry`를 `disabled`로 잠그고 문구를 `⏳ 음원 준비 중...`로 바꿉니다. 완료·취소(나가기/처음으로)·에러 모두 원래 문구로 복구합니다.
- 타이틀 `.quick-test`의 `#btn-test-audio` → `#local-audio-input`(파일 선택) → `loadCustomAudioFile`. `#btn-clear-audio`는 임시 음원 삭제. 상태는 `#local-audio-name`에 표시.

### 3-4. 캐시 갱신
- `index.html`의 로컬 CSS/JS 경로는 전부 `?v=1` 쿼리를 답니다. 파일을 고칠 때 이 숫자를 함께 올려야 GitHub Pages·모바일 브라우저 캐시가 갱신됩니다.
