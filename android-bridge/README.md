# HUD 브릿지 (안드로이드)

카카오내비(`com.locnall.KimGiSa`) · 네이버 지도(`com.nhn.android.nmap`) ·
구글 맵(`com.google.android.apps.maps`) · 티맵(`com.skt.tmap.ku`)의
**진행 중 안내 알림**을 읽어서 `hud.wishwifi.com` 웹 HUD로 넘기는 앱입니다.

v1.1.0부터 **말로 목적지를 말하면 선택한 내비 앱을 바로 실행**하는 기능이 추가되었습니다.

- 로컬 WebSocket: `ws://127.0.0.1:8765` (외부에 열지 않음)
- 내장 WebView: `https://hud.wishwifi.com/app.html` → `window.hudBridgePush(json)`
- 읽는 값: 방향 · 남은 거리 · 도로명 · 도착 시각 · 속도
- 음성 입력: `SpeechRecognizer` 한국어(`ko-KR`), `RECORD_AUDIO` 런타임 권한

## 음성 목적지 → 내비 실행

| 내비 앱 | 실행 링크 | 비고 |
| --- | --- | --- |
| 카카오내비 | `kakaonavi://navigate?name=…` → `kakaonavi://search?query=…` → `kakaonavi://` | 공식 URL 스킴이 없어 목적지가 자동 입력되지 않으면 클립보드에 복사 |
| 네이버 지도 | `nmap://search?query=…&appname=com.wishwifi.hudbridge` | 공식 |
| 구글 맵 | `google.navigation:q=…` (웹 지도 폴백) | 공식 |
| 티맵 | `tmap://search?name=…` (경로 링크 폴백) | 비공식 관행 |

앱이 없으면 `market://` → `https://play.google.com/store/apps/details?id=…` 순으로 설치 화면을 엽니다.
`AndroidManifest.xml`의 `<queries>`에 네 앱 패키지와 음성 인식 서비스를 선언해 두었습니다.
목적지 문자열은 사용자 기기 안에서만 쓰이며 어디에도 저장하지 않습니다.

## 권한

- `RECORD_AUDIO` — ‘말로 목적지 입력’을 눌렀을 때만 사용
- `BIND_NOTIFICATION_LISTENER_SERVICE` — 내비 4종의 진행 중 알림만 읽음
- `FOREGROUND_SERVICE`(+`_DATA_SYNC`) — 주행 중 브릿지 유지
- `POST_NOTIFICATIONS` — 브릿지 동작 중 상시 알림

## 빌드

```bash
export JAVA_HOME=/workspace/scratch/toolchain/jdk-17.0.21.1+2
export ANDROID_HOME=/workspace/scratch/toolchain/sdk/android
/workspace/scratch/toolchain/gradle-8.7/bin/gradle assembleDebug
# app/build/outputs/apk/debug/app-debug.apk

/workspace/scratch/toolchain/gradle-8.7/bin/gradle assembleRelease bundleRelease
# app/build/outputs/apk/release/app-release.apk
# app/build/outputs/bundle/release/app-release.aab
```

### 릴리스 서명

`keystore/upload-keystore.jks` 와 `keystore/keystore.properties` 가 있으면 Gradle이 자동으로
업로드 키로 서명합니다. 두 파일과 `keystore/` 폴더는 `.gitignore` 로 제외되어 있습니다.
키가 없으면(CI 등) 디버그 키로 서명해 설치 가능한 APK만 만듭니다.

- alias: `hudbridge`
- 자세한 비밀번호·지문: `keystore/README.txt` (저장소에 커밋 금지)

GitHub에 푸시하면 `.github/workflows/build-apk.yml`이 APK를 만들어
`latest` 릴리스에 첨부합니다.

## 사용

1. 앱 설치 → 기본 내비 앱 선택
2. **알림 접근 권한** 허용 (설정 → 알림 액세스 → HUD 브릿지)
3. **브릿지 시작** → 내장 WebView가 HUD 콘솔을 엽니다
4. 마이크 버튼을 눌러 목적지를 말하거나 직접 입력 → **길안내 시작**
5. 배터리 최적화에서 이 앱을 **제한 없음**으로 (주행 중 끊김 방지)

## 주의

- 읽은 알림은 기기 밖으로 나가지 않습니다.
- 내비 앱이 알림 문구를 바꾸면 파싱이 흔들릴 수 있습니다. `NavParser.kt`의 정규식과
  키워드 목록만 고치면 됩니다.
- 카카오내비는 공식 URL 스킴을 제공하지 않습니다. 앱 실행 + 목적지 클립보드 복사로 대응합니다.
