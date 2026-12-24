# BUSINESSMAN v3
## 페이지
`/` 시작 · `/room` 방 목록/검색/생성/프로필 · `/play?id=방ID` 게임 · `/join?id=방ID[&code=초대코드]` → `/play`로 이동 · `/tutorial` 싱글 튜토리얼 · `/dashboard` 내 전적/최근 방 · `/admin` 관리자 · `/mobile` 모바일 안내(모바일 접속 시 자동 이동)
## 관리자
**Render 환경변수(권장):** `ADMIN_USER`(기본 admin), `ADMIN_PASSWORD`를 설정하면 그 값이 관리자 계정이 되며, 첫 로그인 비밀번호 변경 절차는 생략되고 비밀번호는 환경변수로만 바꿀 수 있습니다(8자 이상 권장). Render 대시보드 → Environment에서 입력하세요.
환경변수가 없으면 기본 계정 `admin` / `admin` → 첫 로그인 때 비밀번호 변경이 강제되고, 계정은 `DATA_DIR/admin.json`(scrypt 해시)에 저장됩니다.
서버 상태, 동시접속자, 방/접속자 목록(삭제·강퇴), 실시간 서버 로그(방·사용자·행동)를 볼 수 있습니다. 로그는 `DATA_DIR/server.log`에도 기록됩니다.
## 초대 전용 방
방 생성 시 "초대 전용"을 켜면 목록에는 보이지만 초대 코드/저장된 멤버 토큰이 있어야 입장할 수 있습니다. 방장은 인원 수·유효기간을 정해 코드를 만들 수 있고, 인원이 다 차거나 기간이 지나면 코드는 무력화됩니다.
## 실행
`npm install && npm start` → http://localhost:8080
Render/Railway/Fly.io 등 Node 호스팅에 폴더째 올리고 시작 명령을 `npm start`로 지정하세요(`render.yaml` 포함). 방/관리자 정보는 `DATA_DIR`(기본 `server/data`)에 저장되므로 영구 디스크를 연결하면 재시작해도 유지됩니다.
Netlify에는 프론트만 올릴 수 있습니다(`public/config.js`의 `BM_SERVER`에 서버 주소 입력, `/admin`은 게임 서버 주소로 접속). `_redirects`가 클린 URL을 처리합니다.
