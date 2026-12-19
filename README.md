# Youngho-Cho

브라우저에서 바로 쓰는 웹앱 모음입니다. 루트의 `index.html`에서 두 앱을 고를 수 있습니다.

## 📱 안드로이드 휴대폰에서 쓰기 (PWA)

두 앱은 PWA라서 홈 화면에 설치하면 전용 아이콘으로, 주소창 없이 열리고 **오프라인에서도** 동작합니다.

1. 저장소를 공개로 전환: **Settings → General → Danger Zone → Change visibility → Public**
   (GitHub 무료 요금제는 공개 저장소에서만 Pages를 쓸 수 있습니다.)
2. **Settings → Pages**에서 Source를 **Deploy from a branch**, 브랜치 `main`, 폴더 `/ (root)`로 저장
3. 1~2분 후 휴대폰 Chrome에서 아래 주소를 엽니다.
   - 홈: `https://younghocho0302-oss.github.io/Youngho-Cho/`
   - 계산기: `https://younghocho0302-oss.github.io/Youngho-Cho/calculator/`
   - 대출 상환 계산기: `https://younghocho0302-oss.github.io/Youngho-Cho/loan/`
4. Chrome **⋮** 메뉴 → **홈 화면에 추가** 또는 **앱 설치**

> 앱 파일을 수정한 뒤에는 각 앱의 `sw.js`에 있는 `CACHE` 버전(예: `calculator-v1` → `calculator-v2`)을 올려야 휴대폰에 새 버전이 확실히 반영됩니다.

## 계산기 (`calculator/`)

브라우저에서 동작하는 사칙연산 계산기입니다. 설치 없이 `calculator/index.html`을 브라우저로 열면 됩니다.

- 사칙연산 우선순위 적용 (예: `12 + 3 × 2 = 18`)
- `%`, `±`, `⌫`(한 글자 지우기), `C`(초기화)
- 키보드 입력: 숫자, `+ - * /`, `Enter`/`=`, `Backspace`, `Esc`, `%`, `H`(기록)
- 0으로 나누기 오류 표시, 부동소수점 오차 정리 (`0.1 + 0.2 = 0.3`)
- **계산 기록** 🕘: 최근 50개를 브라우저에 저장, 누르면 그 결과로 이어서 계산 (`H` 키로 열고 닫기)
- **라이트/다크 테마** ☀️🌙: 처음엔 시스템 설정을 따르고, 바꾼 테마는 기억
- **결과 복사**: 결과 숫자를 클릭하면 클립보드에 복사

| 다크 · 계산 기록 | 라이트 |
| --- | --- |
| ![계산 기록](calculator/screenshot-history.png) | ![라이트 테마](calculator/screenshot-light.png) |

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 구조 |
| `style.css` | 디자인 |
| `calc.js` | 계산 로직 (`eval` 미사용) |
| `app.js` | 버튼·키보드 입력, 기록·테마·복사 처리 |
| `manifest.webmanifest`, `sw.js`, `icons/` | PWA 설치·오프라인 지원 |

## 대출 상환 계산기 (`loan/`)

대출 원금, 연 이자율, 상환 기간을 입력하면 월 납입금과 총 이자, 회차별 상환 스케줄을 계산합니다. `loan/index.html`을 브라우저로 열면 됩니다.

- **원리금 균등 상환**: 매달 같은 금액(원금+이자) 납부
- **만기 일시 상환**: 매달 이자만 내고 마지막 회차에 원금 상환
- 두 방식의 월 납입금·마지막 회차·총 이자 비교
- 회차별 스케줄 표와 CSV 다운로드 (엑셀에서 한글 깨짐 없음)
- 원금 입력 시 천 단위 쉼표와 한글 단위(예: `2억 5,000만원`) 표시
- 상환 기간은 년 또는 개월 단위로 입력 (최대 50년)

금액은 원 단위로 반올림하며, 마지막 회차에서 남은 잔액을 정확히 0으로 맞춥니다. 실제 금액은 금융기관의 계산 방식에 따라 다를 수 있습니다.

![대출 상환 계산기](loan/screenshot.png)
