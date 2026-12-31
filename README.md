# 동해교회 찬양대

찬양대원이 이번 주 찬양을 확인하고 악보를 보며 연습하는 웹앱입니다. React, Vite, Tailwind, Firebase(로그인·Firestore)로 만들었습니다.

- `npm install`, `npm run dev` 로 실행합니다. Firebase 값은 `.env.example`을 `.env.local`로 복사해 채웁니다.
- `npm test` 날짜 계산 시험, `npm run lint` 타입 검사, `npm run build` 빌드
- `main`에 올리면 GitHub Pages로 자동 배포됩니다.
- **`firestore.rules`는 자동으로 배포되지 않습니다.** 고치면 Firebase 콘솔 → Firestore → 규칙에 직접 붙여 넣어야 합니다. 같은 Firebase를 다른 앱도 쓰므로 `hub_configs` 규칙은 지우지 마세요.

## 관현악 편곡 자료 (2027년 1월부터)

- '월별 찬송가'와 '시작찬송'의 곡마다 **관현악 듣기**와 **관현악 악보**(총보 또는 내 악기 파트) 단추가 나옵니다. 자료가 올라간 곡에만 보입니다.
- 자료는 공개 저장소가 아니라 Firestore `orch_meta`(곡 목록)와 `orch_files`(파일 조각, 900KB씩)에 있고, 승인 회원만 읽습니다.
- 올리기: 대장·지휘자가 '월별 찬송가' 화면의 **관현악 올리기**를 눌러 맥의 `찬송가편곡/2027-01` 같은 달 폴더를 통째로 고릅니다. 이름 규칙은 `1_완성음원/214장_관현악.m4a`, `2_악보/214장_관현악/00_총보.pdf`이며 은혜찬송가는 `은혜136장_관현악`, 장 번호가 없는 찬양곡은 `내삶의주인_관현악`처럼 제목으로 적습니다(제목이 같은 주일 찬송가에만 붙습니다).
- `firestore.rules`에 `orch_meta`, `orch_files` 규칙을 넣었습니다. Firebase 콘솔에 붙여 넣어야 적용됩니다.
