# 📒 내 메모장 (My Notepad)

에버노트 스타일의 개인 메모장. **노트북(폴더) → 메모** 구조, 전체 검색, 리치 텍스트 편집,
자동 저장을 지원합니다.

- **백엔드**: Node.js + Express + PostgreSQL (`pg`)
- **프론트엔드**: React (Vite)
- **배포**: Render Blueprint (`render.yaml`) — 웹 서비스 + PostgreSQL 모두 **무료 플랜**

## 기능

- 노트북 생성 / 삭제
- 메모 작성 / 수정 / 삭제 (제목 + 리치 텍스트 본문)
- 굵게 / 기울임 / 밑줄 / 글머리표·번호 목록 서식
- 제목·본문 전체 검색
- 입력 후 자동 저장 (debounce)

## 로컬 실행

1. 의존성 설치
   ```bash
   npm install
   npm install --prefix client
   ```
2. PostgreSQL을 준비하고 `.env` 작성 (`.env.example` 참고)
   ```
   DATABASE_URL=postgresql://user:password@localhost:5432/notepad
   PORT=3000
   ```
3. 두 개의 터미널에서 실행
   ```bash
   npm run dev                 # 백엔드 (localhost:3000)
   npm run dev --prefix client # 프론트엔드 (localhost:5173, /api 프록시)
   ```
   브라우저에서 http://localhost:5173 접속.

> 테이블은 서버 첫 기동 시 자동 생성되며 기본 노트북이 하나 시드됩니다.

## 배포 (Render Blueprint, 무료)

1. 이 저장소를 GitHub에 푸시.
2. Render 대시보드 → **New +** → **Blueprint** → 이 저장소 선택.
3. `render.yaml`에 따라 무료 웹 서비스와 무료 PostgreSQL이 생성되고,
   `DATABASE_URL`이 자동 주입됩니다. 별도 설정 불필요.

프로덕션에서는 Express가 빌드된 React 정적 파일(`client/dist`)과 API를 함께 서빙합니다.

> ⚠️ Render 무료 플랜 참고: 무료 PostgreSQL 인스턴스는 생성 후 약 30일 뒤 만료되며,
> 무료 웹 서비스는 비활성 시 슬립 상태가 되어 첫 요청이 느릴 수 있습니다.
