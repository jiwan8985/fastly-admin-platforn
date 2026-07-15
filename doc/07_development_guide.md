# 07. 개발 및 운영자 가이드 (Developer CLI)

이 문서는 로컬 개발 환경의 초기 설정, 모노레포 빌드 자동화 스크립트(`make.ps1`), 샌드박스 테스팅을 위한 가이드라인입니다.

---

## 1. 사전 준비 환경 (Prerequisites)

* **Backend (Rust)**:
  * Rust 런타임 및 Cargo 패키지 매니저 (Edition 2021)
* **Frontend (Next.js)**:
  * Node.js 18 이상 및 NPM 패키지 매니저
* **운영체제 권장**: Windows 10/11 (PowerShell 7 이상 권장) 또는 macOS/Linux

---

## 2. 개발 및 운영 스크립트 (`make.ps1`) 사용법

프로젝트 루트에 위치한 `make.ps1` 스크립트를 통해 백엔드(Rust)와 프론트엔드(Next.js)를 동시에 손쉽게 제어할 수 있습니다.

### 2.1 의존성 모듈 설치 (Install)
```powershell
./make.ps1 install
```
* **작동 내용**:
  1. `frontend/` 경로로 진입하여 `npm install` 명령을 실행해 프론트엔드 종속 라이브러리를 구축합니다.
  2. `backend/` 경로로 진입하여 `cargo check` 명령을 수행해 Rust 컴파일러 및 크레이트 종속성 무결성을 진단합니다.

### 2.2 로컬 개발 통합 서버 실행 (Dev)
```powershell
./make.ps1 dev
```
* **작동 내용**:
  1. 포트 충돌 방지: 로컬 포트 `3000`(Next.js) 및 `3001`(Rust Axum)에 다른 프로세스가 구동 중인지 탐색합니다.
  2. 포트 점유 감지 시: 해당 Owning Process ID(PID)를 자동으로 색출하여 강제 종료(`Stop-Process -Force`)하고 소켓 소유권을 해제합니다.
  3. 백엔드 실행: 별도 PowerShell 프로세스를 띄워 `backend/`에서 `cargo run`을 수행해 Axum API Gateway를 띄웁니다.
  4. 프론트엔드 실행: `frontend/`에서 `npm run dev`를 실행해 Next.js Turbopack 핫 리로드 인스턴스를 구동합니다.

### 2.3 배포용 빌드 컴파일 (Build)
```powershell
./make.ps1 build
```
* **작동 내용**:
  1. `backend/` 내에서 최적화 릴리즈 바이너리 컴파일을 수행합니다 (`cargo build --release`).
  2. `frontend/` 내에서 Next.js 정적 파일 번들 최적화 빌드를 진행합니다 (`npm run build`).

---

## 3. 오프라인 데모 및 샌드박스 설정 가이드

실제 Fastly 인프라 요금을 부과하지 않고 플랫폼 전반의 사용자 경험(UX) 및 데이터 처리 흐름을 확인하려면 **데모/샌드박스 모드**를 활용하십시오.

### 3.1 샌드박스 상태 실행 방법
1. 브라우저에서 `http://localhost:3000`에 접속합니다.
2. API Key 입력창 하단의 **⚡ 데모 체험 모드로 즉시 로그인** 버튼을 클릭합니다.
3. 세션 토큰이 `demo_mode_token`으로 세팅되어 브라우저 내 모든 제품 기능 탭이 모크 데이터 모드로 전환됩니다.
4. 동시에 백엔드 API Gateway(Port 3001)에 들어오는 인증(`verify`), 활성화 상태(`status`), AI 가속 요청(`query`) 트래픽 역시 에지 샌드박스 인터셉터가 가로채어 백엔드 자체 메모리 캐시 풀을 대상으로 동작하므로 안전한 테스트가 가능합니다.
