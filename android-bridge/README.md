# HUD 브릿지 (안드로이드)

카카오내비(`com.locnall.KimGiSa`) · 네이버 지도(`com.nhn.android.nmap`) ·
구글 맵(`com.google.android.apps.maps`) · 티맵(`com.skt.tmap.ku`)의
**진행 중 안내 알림**을 읽어서 `hud.wishwifi.com` 웹 HUD로 넘기는 앱입니다.

- 로컬 WebSocket: `ws://127.0.0.1:8765` (외부에 열지 않음)
- 내장 WebView: `https://hud.wishwifi.com/app.html` → `window.hudBridgePush(json)`
- 읽는 값: 방향 · 남은 거리 · 도로명 · 도착 시각 · 속도

## 빌드

```bash
# JDK 17, Android SDK 34
gradle assembleDebug
# app/build/outputs/apk/debug/app-debug.apk
```

GitHub에 푸시하면 `.github/workflows/build-apk.yml`이 APK를 만들어
`latest` 릴리스에 첨부합니다.

## 사용

1. 앱 설치 → **알림 접근 권한** 허용 (설정 → 알림 액세스 → HUD 브릿지)
2. **브릿지 시작** → 내장 WebView가 HUD 콘솔을 엽니다
3. 카카오내비/네이버 지도로 안내 시작
4. 배터리 최적화에서 이 앱을 **제한 없음**으로 (주행 중 끊김 방지)

## 주의

- 읽은 알림은 기기 밖으로 나가지 않습니다.
- 내비 앱이 알림 문구를 바꾸면 파싱이 흔들릴 수 있습니다. `NavParser.kt`의 정규식과
  키워드 목록만 고치면 됩니다.
