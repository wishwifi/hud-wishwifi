# HUD 브릿지 — Google Play 등록 자료

- 작성일: 2026-12-13
- 패키지: `com.wishwifi.hudbridge`
- 버전: `1.1.0` (versionCode 2)
- AAB: `downloads/hud-wishwifi-bridge-v1.1.0.aab`
- APK(테스트 설치용): `downloads/hud-wishwifi-bridge-v1.1.0.apk`
- 업로드 서명 키: `android-bridge/keystore/upload-keystore.jks` (alias `hudbridge`, SHA-256 `A3:CA:E6:BC:D2:16:04:D4:47:DF:E7:A6:9F:EB:86:BA:39:0F:63:54:0F:91:D6:C7:AA:D3:D8:32:E7:53:A1:DE`)

---

## 1. 스토어 기본 정보

| 항목 | 값 |
| --- | --- |
| 앱 이름 (30자 이내) | HUD 브릿지 — 글래스 내비 |
| 카테고리 | 내비게이션 (Navigation) |
| 태그 | 내비게이션, 운전, AI 글래스, HUD, 음성 인식 |
| 가격 | 무료, 인앱 결제 없음 |
| 광고 포함 | 아니요 |
| 계정 필요 | 아니요 (로그인 없음) |
| 개인정보처리방침 URL | https://hud.wishwifi.com/privacy.html |
| 개발자 이메일 | official.needpress@gmail.com |
| 웹사이트 | https://hud.wishwifi.com |
| 지원 이메일 | official.needpress@gmail.com |

> 개인정보처리방침 백업 URL(현재 실제로 열리는 주소): https://wishwifi-hud.netlify.app/privacy.html
> 2026-12-13 확인: `hud.wishwifi.com` 도메인은 HTTP 500을 반환하고, 같은 내용의 Netlify 주소는 정상 응답합니다. 심사 전에 도메인 연결을 복구하거나 위 백업 URL로 바꿔 등록하세요.

### 앱 이름
```
HUD 브릿지 — 글래스 내비
```

### 간단한 설명 (80자 이내, 공백 포함)
```
목적지를 말하면 카카오내비·네이버·구글·티맵으로 안내하고, 안내 알림을 AI 글래스 HUD에 띄웁니다.
```

### 자세한 설명 (4000자 이내, 공백 포함)
```
내비 안내를 AI 글래스 화면에 그대로 띄웁니다.

HUD 브릿지는 Even Realities G1 같은 AI 글래스와 휴대폰 내비 앱을 이어 주는 다리입니다. 카카오내비·네이버 지도·구글 맵·티맵의 진행 중 안내 알림에서 방향·남은 거리·도로명·도착 시각·속도를 읽어 hud.wishwifi.com HUD 화면으로 넘깁니다. 읽은 값은 휴대폰 안(127.0.0.1 로컬 연결)에서만 오가며 서버에 저장하지 않습니다.

■ 이런 분께
· 주행 중 휴대폰 화면을 보지 않고 안경으로 안내를 확인하고 싶은 분
· AI 글래스(G1)와 내비 앱을 함께 쓰는 분
· 시야에서 눈을 떼지 않고 다음 회전을 미리 알고 싶은 분

■ 주요 기능
1) 말로 목적지 입력
마이크 버튼을 누르고 "강남역"처럼 목적지를 말하면 한국어(ko-KR) 음성 인식이 목적지를 채웁니다. "강남역으로 가줘" 같은 문장에서 목적지 이름만 골라 냅니다.

2) 내비 앱 선택과 자동 실행
카카오내비, 네이버 지도, 구글 맵, 티맵 중 기본 앱을 고르면 선택한 앱의 링크로 목적지 검색·길안내를 바로 엽니다. 앱이 설치되어 있지 않으면 Play 스토어 설치 화면으로 안내합니다.

3) 안내 알림 → HUD
알림 접근 권한을 켜면 위 4개 내비 앱의 진행 중 알림만 읽습니다. 다른 앱의 알림은 읽지 않습니다. 방향·거리·도로명·도착 시각·속도를 뽑아 로컬 주소(127.0.0.1:8765)와 내장 HUD 화면으로 전달합니다.

4) 포그라운드 브릿지
주행 중 알림 전달이 끊기지 않도록 포그라운드 서비스로 동작하며, 알림 창에 상시 표시됩니다.

5) 무료·계정 없음
회원가입, 로그인, 광고, 인앱 결제가 없습니다.

■ 사용 방법
1. 앱을 열고 기본 내비 앱을 고릅니다.
2. '알림 접근 권한'을 눌러 설정에서 HUD 브릿지를 켭니다.
3. '브릿지 시작'을 누릅니다.
4. 목적지를 말하거나 입력하고 '길안내 시작'을 누릅니다.
5. hud.wishwifi.com HUD 콘솔을 열면 안내가 안경·미러 화면에 표시됩니다.

■ 권한 안내
· 알림 접근: 내비 앱 4종의 주행 안내 알림만 읽어 HUD로 전달합니다.
· 마이크: 음성으로 목적지를 입력할 때만 사용하며 녹음 파일을 저장하지 않습니다.
· 알림 표시: 브릿지가 켜져 있음을 알리는 상시 알림에 사용합니다.
· 인터넷: 내장 HUD 화면을 불러오는 데만 사용합니다.

■ 개인정보
읽은 알림과 목적지는 휴대폰 안에서만 처리되며 서버에 저장하지 않습니다. 자세한 내용은 개인정보처리방침(https://hud.wishwifi.com/privacy.html)을 참고하세요.

■ 참고
· 카카오내비는 공식 URL 링크를 제공하지 않아 앱이 열리고 목적지가 클립보드에 복사됩니다. 검색창에 붙여넣어 주세요(버전에 따라 자동 입력될 수 있습니다).
· 내비 앱이 안내 문구를 바꾸면 방향·거리 인식이 흔들릴 수 있으며 업데이트로 계속 보완합니다.
· 주행 중 끊기지 않게 배터리 최적화에서 이 앱을 '제한 없음'으로 설정해 주세요.
```

---

## 2. 민감 권한 심사 소명 문구

Play Console → 앱 콘텐츠 → **민감한 권한 및 API** / **포그라운드 서비스** 선언에 그대로 사용하세요.

### 2-1. 알림 접근 (NotificationListenerService)

**한국어**
```
HUD 브릿지는 운전 중 휴대폰 화면을 보지 않고 AI 글래스 화면으로 내비 안내를 확인하도록 돕는 앱입니다. 핵심 기능은 카카오내비(com.locnall.KimGiSa), 네이버 지도(com.nhn.android.nmap), 구글 맵(com.google.android.apps.maps), 티맵(com.skt.tmap.ku) 네 앱의 '진행 중' 주행 안내 알림에서 방향·남은 거리·도로명·도착 시각·속도만 읽어, 사용자가 켠 HUD 화면(127.0.0.1:8765 로컬 연결)에 표시하는 것입니다. 그 외 앱의 알림은 패키지 단계에서 걸러 읽지 않으며, 읽은 값은 기기 밖으로 전송하거나 저장하지 않습니다. 알림 접근 권한은 사용자가 앱 화면의 '알림 접근 권한' 버튼으로 직접 켜야 동작합니다.
```

**English**
```
HUD Bridge helps drivers see turn-by-turn navigation on AI glasses without looking at the phone. Its core function is to read only the ongoing navigation notifications of four apps — Kakao Navi (com.locnall.KimGiSa), Naver Map (com.nhn.android.nmap), Google Maps (com.google.android.apps.maps) and Tmap (com.skt.tmap.ku) — to extract direction, remaining distance, road name, ETA and speed, and display them on the user-enabled HUD page over a local connection (127.0.0.1:8765). Notifications from any other app are filtered out at the package level and never read. Extracted values never leave the device and are not stored. The permission works only after the user enables it from the app's "알림 접근 권한" button.
```

### 2-2. 포그라운드 서비스 (dataSync)

**한국어**
```
주행 중 내비 안내 알림을 HUD로 끊김 없이 전달하기 위해 포그라운드 서비스(dataSync)를 사용합니다. 서비스는 127.0.0.1:8765 로컬 WebSocket만 열고, 사용자가 '중지'를 누르거나 앱을 종료하면 함께 종료됩니다. 상시 알림으로 동작 중임을 표시합니다.
```

**English**
```
A foreground service (dataSync) keeps navigation notifications flowing to the HUD while driving. The service only opens a local WebSocket on 127.0.0.1:8765 and stops when the user taps "Stop" or closes the app. An ongoing notification shows that it is running.
```

### 2-3. 마이크 (RECORD_AUDIO)

**한국어**
```
'말로 목적지 입력' 버튼을 눌렀을 때만 마이크를 사용합니다. 목적지 한 마디를 기기의 음성 인식 서비스(Android SpeechRecognizer, ko-KR)로 보내 글자로 바꾸고, 그 목적지를 사용자가 고른 내비 앱에 넘깁니다. 녹음 파일을 저장하거나 개발자 서버로 전송하지 않습니다.
```

**English**
```
The microphone is used only after the user taps "말로 목적지 입력" (Speak destination). A single destination utterance is passed to the device's speech recognition service (Android SpeechRecognizer, ko-KR) and converted to text, which is then handed to the user-selected navigation app. No audio recording is stored or sent to the developer's servers.
```

---

## 3. 데이터 보안(Data Safety) 설문 답변 가이드

| 질문 | 답 |
| --- | --- |
| 앱이 사용자 데이터를 수집하거나 공유하나요? | **아니요** |
| 데이터 유형(위치, 개인정보, 금융, 메시지, 사진/동영상, 오디오, 파일, 연락처, 캘린더, 앱 활동, 웹 검색, 앱 정보/성능, 기기 ID) | 해당 없음 — 어떤 유형도 수집·공유하지 않음 |
| 데이터가 전송 중 암호화되나요? | 해당 없음(수집하지 않음) |
| 사용자가 데이터 삭제를 요청할 수 있나요? | 해당 없음(보관하지 않음) |
| 가족 정책 대상인가요? | 아니요 |
| 독립적으로 검증된 보안 관행이 있나요? | 아니요 |

**심사자 참고 메모**
- 알림 문구와 목적지는 기기 안에서만 처리되고(로컬 WebSocket/WebView), 보관·전송되지 않습니다.
- 음성 입력은 Android 기본 음성 인식 서비스가 처리합니다. 기기·설정에 따라 이 시스템 서비스가 음성을 Google 서버로 보낼 수 있으나, 앱은 오디오를 저장·전송하지 않습니다. Data Safety에서는 앱 자체의 수집이 없으므로 '수집 안 함'으로 답하고, 심사 메모에 이 사실을 적어 두세요.
- 계정·광고·분석 SDK가 없습니다.

---

## 4. 콘텐츠 등급 설문 참고 답변

| 질문 | 답 |
| --- | --- |
| 폭력·성적 콘텐츠·욕설·약물·도박 | 없음 |
| 사용자 간 상호작용/위치 공유 | 없음 |
| 개인정보 공유 | 없음 |
| 광고 포함 | 없음 |
| 디지털 구매 | 없음 |
| 예상 등급 | 전체 이용가 |

---

## 5. 스토어 등록 이미지

| 파일 | 규격 | 상태 |
| --- | --- | --- |
| `play-store/icon-512.png` | 512×512 PNG, 알파 없음 | 완료 |
| `play-store/feature-graphic-1024x500.png` | 1024×500 PNG | 완료 |
| 휴대폰 스크린샷 | 최소 2장, 16:9~9:16, 320~3840px | **필요** — 실제 기기에서 앱 화면(음성 버튼·내비 선택·HUD)을 캡처해 올리세요 |
| 7인치/10인치 태블릿 스크린샷 | 선택 | 해당 없음 |

---

## 6. 출시 전 체크리스트

1. **대상 API 레벨** — 이번 빌드는 `compileSdk 34 / targetSdk 34`입니다. Google Play는 2025년 8월 31일부터 신규 앱에 API 35 이상을, 2026년 8월 31일부터 API 36 이상을 요구합니다. 2026년 12월 현재 **신규 앱 업로드에는 targetSdk 36 빌드가 필요할 수 있으므로**, 업로드 전에 Play Console의 요구 사항을 확인하고 필요하면 SDK 36 플랫폼 설치 + AGP 업그레이드 후 다시 빌드하세요.
2. **Play 앱 서명** — Play Console → 출시 → 설정 → 앱 서명에서 업로드 키(`upload-keystore.jks`)를 등록합니다. 키와 비밀번호는 `android-bridge/keystore/README.txt`에 있으며 저장소에는 커밋되지 않습니다. **이 파일을 잃어버리면 업로드 키 재설정이 필요합니다.**
3. **내부 테스트 트랙** — AAB를 내부 테스트에 올려 실제 기기에서 음성 인식·내비 실행·알림 전달을 확인합니다.
4. **데이터 보안 양식 제출**, **민감 권한 선언**(위 2절 문구), **개인정보처리방침 URL 접속 확인**.
5. **스크린샷 촬영** — 최소 2장.
6. **비공개 테스트 요건** — 신규 개인 개발자 계정은 공개 출시 전 12명 이상의 테스터로 14일 비공개 테스트가 필요할 수 있습니다(계정 유형에 따라 다름).
