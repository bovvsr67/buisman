# BUSINESSMAN v2
- `server/index.js` : 방 서버 (HTTP + WebSocket). 방 생성/목록/비밀번호/전투 판정/체력·스태미나 회복/에피소드 동기화를 서버가 처리합니다.
  방은 24시간 이상 활동이 없고 접속자가 0명이면 자동 삭제됩니다. (`DATA_DIR/rooms.json`에 저장)
- `public/` : 클라이언트. 서버가 함께 서비스합니다.
## 실행
`npm install && npm start`  → http://localhost:8080
## 배포 (권장: 한 곳에 통째로)
Render / Railway / Fly.io 같은 Node 호스팅에 이 폴더를 올리고 시작 명령을 `npm start`로 지정하세요. (`render.yaml` 포함)
## Netlify에 프론트만 올릴 때
Netlify는 WebSocket 서버를 돌릴 수 없으므로 게임 서버는 위 호스팅에 따로 올리고, `public/config.js`의 `BM_SERVER`에 그 주소(https)를 적은 뒤 `public`을 Netlify에 올립니다.
무료 호스팅은 디스크가 초기화될 수 있어 서버 재시작 시 방 목록이 사라질 수 있습니다(`DATA_DIR`에 영구 디스크를 연결하면 유지).
