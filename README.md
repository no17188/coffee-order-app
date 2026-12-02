# 커피 주문 앱 (Coffee Order App)

사용자가 커피 메뉴를 주문하고, 관리자가 재고와 주문 상태를 관리할 수 있는 풀스택 웹 애플리케이션입니다.

## 기술 스택
- **프런트엔드**: HTML, CSS, React, JavaScript (Vite)
- **백엔드**: Node.js, Express
- **데이터베이스**: PostgreSQL (`pg`)

## 주요 기능
1. **주문하기 화면**
   - 커피 메뉴 목록 조회 (가격, 남은 재고, 품절 상태 표시)
   - 장바구니 담기, 수량 증감/삭제, 주문자명(테이블) 입력 및 주문 생성
   - 최근 주문 현황 확인
2. **관리자 화면**
   - 주문 현황 대시보드 및 상태별 필터링
   - 주문 상태 변경 (`주문접수` → `제조중` → `제조완료` / `취소`) 및 주문 삭제 (취소/진행 중 주문 삭제 시 재고 자동 복구)
   - 커피 메뉴 CRUD (등록, 수정, 삭제) 및 재고 빠른 증감(`-1`, `+1`, `+5`)

---

## 로컬 실행 방법

### 1. PostgreSQL 준비
1. PostgreSQL을 설치하고 실행합니다.
2. `backend/.env.example`을 복사해 `backend/.env`를 만들고 DB 접속 정보를 입력합니다.

```env
PORT=4000
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/coffee_order_db
```

### 2. 백엔드 설치 및 실행
```bash
cd backend
npm install
npm run db:init
npm run dev
```

### 3. 프런트엔드 설치 및 실행
```bash
cd frontend
npm install
npm run dev
```

---

## GitHub + Render 배포 방법

### 1. GitHub 저장소에 업로드
```bash
cd coffee-order-app
git init
git add .
git commit -m "Initial commit: coffee order app"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```
> `.gitignore`에 `node_modules/`, `.env`, `dist/`가 포함되어 있어 로컬 비밀번호(`.env`)는 GitHub에 올라가지 않습니다.

### 2. Render로 배포 (2가지 중 선택)
#### 방법 A: `render.yaml` Blueprint 사용 (권장)
1. Render 대시보드에서 **New + → Blueprint** 선택 후 GitHub 저장소 연결
2. 루트에 포함된 `render.yaml`을 인식하여 PostgreSQL DB + 백엔드 Web Service + 프런트엔드 Static Site가 함께 생성됩니다.
3. 백엔드 서버가 시작될 때 `schema.sql` 테이블 생성 및 초기 메뉴 시드가 자동 실행됩니다.

#### 방법 B: 서비스 수동 생성
1. **PostgreSQL 생성**: Render에서 PostgreSQL 인스턴스 생성 후 `Internal Database URL` 복사
2. **Backend (Web Service)**:
   - Root Directory: `backend`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Environment Variables: `DATABASE_URL` = 위에서 복사한 DB URL, `DATABASE_SSL` = `true`, `AUTO_SEED` = `true`
3. **Frontend (Static Site)**:
   - Root Directory: `frontend`
   - Build Command: `npm install && npm run build`
   - Publish Directory: `dist`
   - Environment Variables: `VITE_API_BASE_URL` = 생성된 백엔드 서비스 URL (예: `https://coffee-order-backend.onrender.com`)
