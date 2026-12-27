# 동해교회 찬양대

찬양대원이 이번 주 찬양을 확인하고 악보를 보며 연습하는 웹앱입니다. React, Vite, Tailwind, Firebase(로그인·Firestore)로 만들었습니다.

- `npm install`, `npm run dev` 로 실행합니다. Firebase 값은 `.env.example`을 `.env.local`로 복사해 채웁니다.
- `npm test` 날짜 계산 시험, `npm run lint` 타입 검사, `npm run build` 빌드
- `main`에 올리면 GitHub Pages로 자동 배포됩니다.
- **`firestore.rules`는 자동으로 배포되지 않습니다.** 고치면 Firebase 콘솔 → Firestore → 규칙에 직접 붙여 넣어야 합니다. 같은 Firebase를 다른 앱도 쓰므로 `hub_configs` 규칙은 지우지 마세요.
