# hud.wishwifi.com — AI 글래스 HUD 내비게이션

Even Realities **G1** AI 글래스에 턴바이턴 안내를 띄우는 **무료 정적 웹 앱**과,
카카오내비 · 네이버 지도 · 구글 맵 · 티맵의 진행 중 알림을 읽어 전달하는 **안드로이드 브릿지 앱**입니다.

- 웹: https://hud.wishwifi.com (현재 https://wishwifi-hud.netlify.app)
- APK: [v1.0.0 릴리스](https://github.com/wishwifi/hud-wishwifi/releases/tag/v1.0.0) · 사이트 `/downloads/hud-wishwifi-bridge.apk`
- 비용: 서버·API 키·토큰 0원 (정적 파일 + 브라우저 실행)
- 지도: OpenStreetMap / Photon / OSRM

## 구성

```
web/                     정적 사이트 (Netlify 배포 대상)
  index.html             소개·SEO 랜딩
  app.html               HUD 콘솔 (길찾기 / 안경 / 브릿지 / 미러)
  guide.html             설치 가이드
  privacy.html           개인정보처리방침
  assets/
    g1.js                Even G1 Web Bluetooth 클라이언트 (NUS 0x4E/0x0A/0x25)
    route.js             Photon 검색 + OSRM 경로 + 위치 투영/턴 계산
    app.js               UI·시뮬레이터·미러 HUD·브릿지 수신
    hud.css              스타일
  ads.txt, robots.txt, sitemap.xml, _headers, manifest.webmanifest

android-bridge/          Kotlin 안드로이드 앱
  app/src/main/java/com/wishwifi/hudbridge/
    MainActivity.kt            음성 목적지 입력·내비 선택·권한·상태·WebView
    NavLauncher.kt             음성/입력 목적지 → 내비 앱 4종 실행 (Play 스토어 폴백)
    BridgeService.kt           포그라운드 서비스 + 로컬 WebSocket
    LocalWebSocketServer.kt    127.0.0.1:8765
    NavNotificationListener.kt 알림 접근 (4개 내비 앱만)
    NavParser.kt               문구 → 방향·거리·도로명·도착·속도
    NavUpdate.kt / BridgeBus.kt

play-store/              Play 스토어 등록 자료 (아이콘·특징 그래픽·스토어 문안·데이터 보안 가이드)
ci/build-apk.yml         GitHub Actions 워크플로 원본 (아래 설명 참고)
test/                    프로토콜·경로·UI 테스트 (Node)
```

## 웹

빌드 과정이 없습니다. 폴더를 그대로 정적 호스팅에 올리면 끝입니다.

```bash
cd web
python3 -m http.server 8080
# http://localhost:8080/app.html
```

Web Bluetooth는 HTTPS(또는 localhost)에서만 동작합니다.

## 브릿지 앱 (v1.1.0)

- `downloads/hud-wishwifi-bridge-v1.1.0.aab` — Play 업로드용 서명 AAB (versionCode 2, versionName 1.1.0)
- `downloads/hud-wishwifi-bridge-v1.1.0.apk` — 같은 키로 서명한 테스트 설치용 APK
- `web/downloads/hud-wishwifi-bridge.apk` — v1.0.0 릴리스 빌드 2.5MB (디버그 키 서명)
- **새 기능**: ‘말로 목적지 입력’(ko-KR 음성 인식) → 선택한 내비 앱(카카오내비·네이버 지도·구글 맵·티맵) 자동 실행, 앱 미설치 시 Play 스토어 폴백
- 업로드 키: `android-bridge/keystore/upload-keystore.jks` (git 제외, 비밀번호는 같은 폴더 README.txt)
- 빌드 환경: JDK 17 (Temurin 17.0.21), Gradle 8.7, Android SDK platform 34 / build-tools 34.0.0

```bash
cd android-bridge

```bash
cd android-bridge
gradle assembleDebug        # JDK 17, Android SDK 34
# app/build/outputs/apk/debug/app-debug.apk
```

Android Studio에서 열어 실행해도 됩니다. 릴리스 빌드는 디버그 키로 서명되어
별도 키 없이 설치할 수 있습니다.

### APK 자동 빌드 (선택)

`ci/build-apk.yml`이 Actions 워크플로 원본입니다. 자동 빌드를 쓰려면
`.github/workflows/build-apk.yml`로 복사해 커밋하고 저장소의 Actions를 켜면 됩니다.
(저장소에 푸시하는 도구에 Workflows 권한이 없으면 워크플로 파일 생성이 거부되므로,
GitHub 웹 편집기로 추가하는 편이 확실합니다.)

### 통신 형식

브릿지는 아래 JSON을 로컬 WebSocket 또는 WebView의 `window.hudBridgePush()`로 보냅니다.

```json
{
  "type": "nav",
  "app": "kakaonavi",
  "direction": "left",
  "distance": 300,
  "road": "테헤란로",
  "eta": "오후 3:20",
  "speed": 42,
  "raw": "300m 후 좌회전"
}
```

`direction`: `straight · slightLeft · left · sharpLeft · slightRight · right · sharpRight · uTurnLeft · uTurnRight · merge · arrive`

## G1 프로토콜 메모

참고: [kylemontague/even-g1-web](https://github.com/kylemontague/even-g1-web),
[LabbeSimon/G1_Extended](https://github.com/LabbeSimon/G1_Extended),
[even-realities/evendemoapp](https://github.com/even-realities/evendemoapp)

| 항목 | 값 |
| --- | --- |
| 서비스 | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` (NUS) |
| TX(폰→안경) | `6e400002-…` |
| RX(안경→폰) | `6e400003-…` |
| 초기화 | `0x4D 0x01` (알림 구독 직후) |
| 하트비트 | `25 06 00 <seq> 04 <seq>` (8초 주기, 32초 무응답 시 끊김) |
| 텍스트 카드 | `4E <seq> <chunks> <idx> <mode> 00 00 <page> <pages> <UTF-8>` (청크 180B) |
| 내비 프레임 | `0A <len lo> <len hi> <seq> <sub> …` |
| 내비 시작 | sub `00`, 동기화 sub `04`, 종료 sub `05`, 도착 sub `06` |
| 여정 상태 | sub `01`: 방향 · x · y · 시간 · 거리 · 도로명 · 회전거리 · 속도 (NUL 구분) |
| 방향 바이트 | 직진 02, 우 03, 좌 04, 우측 05, 좌측 06, 급우 07, 급좌 08, 유턴 09/0A, 합류 0B |

G2는 다른 Even 서비스(`00002760-08c2-11e1-9073-0e8ac72eXXXX`)와 protobuf 프레임을 쓰므로
이 저장소의 직결 모듈은 G1만 대상으로 합니다. G2는 미러 HUD·브릿지로 사용하세요.

## 테스트

```bash
node test/hud_test.js     # 패킷 바이트, 경로 투영/턴 계산, 실서비스 호출
node test/ui_test.js      # jsdom으로 HUD 콘솔 초기화·데모·미러 동작
```

## 배포

`web/` 폴더를 Netlify에 그대로 올립니다.

```bash
cd web && zip -r ../hud-deploy.zip . -x '*.DS_Store'
curl -H "Authorization: Bearer $NETLIFY_TOKEN" -H "Content-Type: application/zip" \
     --data-binary @../hud-deploy.zip \
     https://api.netlify.com/api/v1/sites/<SITE_ID>/deploys
```

DNS: 호스팅케이알에서 `hud CNAME <site>.netlify.app` 추가.
