# Fastly Admin & AI Caching Control Platform

글로벌 CDN 및 Edge AI Caching 가속화 기술을 손쉽게 제어할 수 있는 **Fastly 통합 어드민 & AI Accelerator 관리 플랫폼**입니다.
본 플랫폼은 Terraform 등의 복잡한 IaC 관리 체계 없이, Fastly REST API와 SDK를 기반으로 직접 글로벌 인프라 자원을 오케스트레이션합니다.

---

## 🚀 주요 제공 기능 (Product Features)

플랫폼은 Fastly의 핵심 제품 라인업을 완전하게 시각화 및 제어합니다.

### 1. Fastly CDN (VCL Delivery)
* **도메인 & 백엔드 오리진 관리**: 실시간 인바운드 도메인 바인딩 및 오리진 IP/포트 맵을 동적으로 추가 및 소거합니다.
* **버전 관리 자동화**: 설정을 변경할 때 기존 활성 버전을 자동으로 클론(Clone)하여 변경 내역을 반영하고 유효성 검사 후 활성화(Activate)합니다.
* **Custom VCL 배포**: 메인 VCL 파일을 작성해 글로벌 Edge로 배포할 수 있는 브라우저 에디터를 제공합니다.

### 2. Fastly AI Accelerator (AI Caching)
* **LLM 시맨틱 캐싱 (Semantic Caching)**: OpenAI, Google Gemini, Anthropic 등으로 전달되는 LLM 프롬프트를 벡터(Vector)화하여 의미론적으로 비교 분석하고, 의미가 유사한 질문은 Edge 단에서 즉각 응답합니다.
* **LLM 지연 단축 및 비용 절감**: LLM 응답 대기 시간을 최대 9배 단축하며 원본 LLM 토큰 호출 비용을 획기적으로 낮춥니다.
* **가속도 테스터 플레이그라운드**: 프론트엔드 환경에서 직접 프롬프트를 입력하며 시맨틱 임계값(Threshold)에 따른 엣지 캐시 Hit 성능을 실시간 모션으로 검증합니다.

### 3. Compute (WASM Serverless)
* **WebAssembly 배포**: Rust, JavaScript, Go 등으로 컴파일된 고성능 WASM 패키지(`.tar.gz`)를 Edge 서버에 즉시 푸시하고 구동합니다.
* **서버리스 제어**: 콜드 스타트가 없는 초고속 분산 서버리스 비즈니스 로직을 제어합니다.

### 4. Next-Gen WAF & Rate Limiting (Edge Security)
* **WAF 필터링 가동**: SQL Injection, XSS 및 OWASP Top 10 웹 해킹 공격 차단을 실시간으로 활성화합니다.
* **RPS 속도 제한 규칙**: 특정 IP의 단시간 요청 임계치 초과 시 즉각 차단(429 Too Many Requests) 혹은 로깅(Log Only) 처리하는 DDoS 방어 규칙을 수립합니다.

### 5. Edge Data (Dictionaries & ACL IP Blocking)
* **Edge Dictionaries**: 서비스 배포 버전의 변경(Bumping) 없이, 실시간으로 키-값(Key-Value) 메타데이터를 Edge에 쓰기 및 수정하여 즉각 VCL에 적용합니다.
* **Access Control Lists (ACL)**: Edge 단에서 차단 혹은 화이트리스트 처리할 IP CIDR 대역을 버전 무관하게 실시간 주입합니다.

### 6. Real-time Log Streaming
* **S3 & Datadog 연동**: Edge 서버를 거쳐가는 액세스 로그를 Amazon S3 아카이브 및 Datadog 스트림 분석 인프라로 자동 라우팅합니다.

### 7. Instant Purging & Observability
* **150ms 캐시 무효화**: Surrogate-Key, 단일 URL 및 서비스 전체 초기화(Purge All)를 전세계 Edge POP에 150ms 이내 적용합니다.
* **실시간 모니터링**: 글로벌 트래픽의 실시간 요청(RPS), Edge 캐시 히트율(CHR), 원본 대역폭 및 비용 절감 시뮬레이션을 차트로 모니터링합니다.

---

## 🛠 아키텍처 및 기술 스택 (Architecture & Tech Stack)

본 플랫폼은 **Stateless (무상태)** 보안 모델을 준수합니다. 로컬 DB에 API 키나 계정 정보를 저장하지 않고, 브라우저 세션에 보관된 `Fastly-Key`를 API Gateway 역할을 하는 Rust 백엔드 프록시를 통해 안전하게 전달합니다.

* **Backend (Rust)**:
  * **Axum** / **Tokio**: 비동기 고성능 웹 API 서버
  * **Reqwest**: Fastly REST API 프록시 처리 비동기 HTTP 클라이언트
  * **Serde**: 정밀한 DTO 모델 역직렬화 및 검증
* **Frontend (Next.js)**:
  * **Next.js 14 (App Router)** & **TypeScript**
  * **Vanilla CSS / Custom Obsidian Theme**: 럭셔리 다크모드 메쉬 그라데이션 UI 디자인
  * **Lucide React & Framer Motion**: 세밀한 애니메이션 및 그래픽 트랜지션
  * **TypeScript / Fetch API**: 비동기 Edge 컨트롤러 연동

---

## 📂 프로젝트 구조 (Directory Structure)

```text
fastly-admin-platform/
├── README.md                   # 본 문서
├── platform_implementation_plan.md  # 아키텍처 및 구현 로드맵
├── fastly_api_services_list.md # 지원 API 엔드포인트 명세
├── make.ps1                    # 개발 및 빌드 자동화 스크립트
├── backend/                    # Rust backend API
│   ├── Cargo.toml
│   └── src/
│       ├── main.rs
│       ├── client/             # Fastly API 클라이언트 (VCL, WASM, AI Accelerator 등)
│       └── routes/             # Axum 라우팅 엔진 및 컨트롤러
└── frontend/                   # Next.js frontend app
    ├── package.json
    ├── tailwind.config.ts
    └── src/
        ├── app/                # 로그인 및 9대 제품군 대시보드 페이지
        ├── components/custom/  # VclEditor, WasmDeployer, ImageOptimizerSettings 등
        └── lib/api.ts          # 백엔드 API Gateway 호출 인터페이스
```

---

## ⚙️ 실행 방법 (Getting Started)

### 의존성 설치 및 실행 자동화
본 프로젝트는 PowerShell 자동화 스크립 `make.ps1`을 제공합니다.

1. **의존성 모듈 설치**:
   ```powershell
   ./make.ps1 install
   ```
   * 프론트엔드 `npm install` 및 백엔드 `cargo check`를 수행하여 모든 개발 바이너리 무결성을 확인합니다.

2. **개발용 로컬 서버 구동 (Backend + Frontend 동시 실행)**:
   ```powershell
   ./make.ps1 dev
   ```
   * 백엔드는 `http://localhost:3001`에서 구동됩니다.
   * 프론트엔드 `http://localhost:3000`에서 구동됩니다.
   * *포트 점유 시 자동으로 구동 프로세스를 정리 및 재가동합니다.*

3. **프로덕션 빌드 컴파일**:
   ```powershell
   ./make.ps1 build
   ```
   * Rust 릴리즈 바이너리 최적화 빌드 및 Next.js 정적 렌더링 최적화 팩 컴파일을 진행합니다.

---

## ⚡ 데모 모드 (Demo Mode)

실제 Fastly 계정 및 API 토큰(`Fastly-Key`)이 없는 개발자나 평가관들을 위해 **데모 체험 모드**를 완벽하게 제공합니다.
로그인 화면에서 **데모 체험 모드로 즉시 로그인**을 클릭하면, CDN 가상 생성, WASM 배포 시뮬레이션, 실시간 AI 시맨틱 캐싱 가속화 및 공격 차단 로그 모니터링을 화면상에서 비용 없이 즉석으로 체감할 수 있습니다.
