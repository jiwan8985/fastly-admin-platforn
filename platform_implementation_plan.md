# Fastly 서비스 관리 플랫폼 구현 계획 및 아키텍처 (Rust & Next.js)

본 문서는 **[fastly_api_services_list.md](file:///C:/Users/11298/.gemini/antigravity-cli/brain/deb3d8cc-a2c9-49f1-a906-2e6cb538217c/fastly_api_services_list.md)** 가이드를 바탕으로, 백엔드는 **Rust**, 프론트엔드는 **Next.js**를 사용하여 Fastly CDN 및 AI Accelerator(AI 캐싱)를 웹에서 직접 제어할 수 있는 관리 플랫폼을 구축하기 위한 아키텍처 설계, 프로젝트 구조 및 단계별 구현 계획입니다.

---

## 1. 플랫폼 아키텍처 및 통신 구조 (Architecture)

본 플랫폼은 Stateless(무상태) 방식을 채택합니다. 플랫폼 자체 DB에 복잡한 계정 정보와 Fastly API 키를 저장하는 대신, 프론트엔드 세션에 `Fastly-Key`를 유지하고 백엔드 API Gateway(Rust)가 요청을 받아 Fastly API로 안전하게 프록시(Proxy) 전달하는 가볍고 안전한 구조입니다.

```mermaid
graph TD
    subgraph Client [Frontend : Next.js 14+]
        UI[Premium Dark UI]
        TokenStore[Browser Session : Fastly-Key]
    end

    subgraph Server [Backend Gateway : Rust Axum]
        API[Rust Router : Axum]
        HTTPClient[Reqwest Client]
        AuthHandler[Token Validation Middleware]
    end

    subgraph FastlyEndpoint [Fastly Cloud API]
        FastlyAPI[https://api.fastly.com]
        AIAcc[https://ai.fastly.app]
    end

    %% 통신 흐름
    UI -- 1. 요청 & Fastly-Key 헤더 전달 --> API
    API -- 2. 토큰 검증 및 가공 --> AuthHandler
    AuthHandler -- 3. 비동기 HTTP 요청 생성 --> HTTPClient
    HTTPClient -- 4. Fastly API 호출 --> FastlyAPI
    FastlyAPI -- 5. JSON 응답 --> HTTPClient
    HTTPClient -- 6. 응답 포맷팅 --> UI
    
    %% AI 트래픽 직접 호출 흐름
    UI -. 7. AI 캐싱 적용 요청 (개발자 앱) .-> AIAcc
```

---

## 2. 기술 스택 (Tech Stack)

### 2.1 Backend (Rust)
*   **Web Framework**: `axum` (Tokio 기반의 경량 비동기 웹 프레임워크)
*   **Async Runtime**: `tokio`
*   **HTTP Client**: `reqwest` (비동기 HTTP 요청 처리)
*   **Serialization**: `serde` / `serde_json` (JSON 파싱 및 검증)
*   **CORS & Utilities**: `tower-http` (CORS 미들웨어 처리)

### 2.2 Frontend (Next.js)
*   **Framework**: `Next.js 14+` (App Router 기반)
*   **Language**: `TypeScript`
*   **Styling**: `Tailwind CSS` & `Vanilla CSS`
*   **UI Components**: `shadcn/ui` (Radix Primitives 기반의 모던 컴포넌트)
*   **Animation**: `framer-motion` (고급 트랜지션 및 인터랙션 마이크로 애니메이션)
*   **Chart**: `Recharts` 또는 `Chart.js` (실시간 RPS, 캐시 히트 통계 대시보드 시각화)

---

## 3. 프로젝트 폴더 구조 (Project Directory Structure)

모노레포(Monorepo) 형식의 깔끔한 통합 워크스페이스 형태로 구성합니다.

```text
fastly-admin-platform/
├── README.md
├── Cargo.toml                  # Rust Workspace 설정
├── backend/                    # Rust Backend Web API
│   ├── Cargo.toml
│   └── src/
│       ├── main.rs             # 서버 구동 엔트리포인트
│       ├── config.rs           # 환경 설정 및 미들웨어
│       ├── client/             # Fastly API 통신 클라이언트 모듈
│       │   ├── mod.rs
│       │   └── fastly_client.rs
│       ├── routes/             # API 라우터 및 컨트롤러
│       │   ├── mod.rs
│       │   ├── auth.rs         # 토큰 인증 미들웨어 및 검증
│       │   ├── service.rs      # CDN 서비스 및 버전 제어
│       │   ├── ai.rs           # AI Accelerator 제어
│       │   └── caching.rs      # 캐시 Purge 및 Dictionary
│       └── models/             # DTO 및 API 요청/응답 구조체
│           ├── mod.rs
│           └── fastly_dto.rs
│
└── frontend/                   # Next.js Frontend App
    ├── package.json
    ├── tailwind.config.ts
    ├── tsconfig.json
    └── src/
        ├── app/
        │   ├── layout.tsx
        │   ├── page.tsx        # 메인 로그인 화면 (Fastly-Key 입력창)
        │   └── dashboard/      # 대시보드 레이아웃 및 서브 페이지
        │       ├── page.tsx    # 전체 서비스 요약 현황
        │       ├── services/   # CDN 서비스 목록 및 편집기
        │       │   └── page.tsx
        │       ├── ai-caching/ # AI Accelerator 관리 및 테스트 플레이그라운드
        │       │   └── page.tsx
        │       └── purge/      # 캐시 무효화 (Purge) 패널
        │           └── page.tsx
        ├── components/
        │   ├── ui/             # shadcn 컴포넌트 (버튼, 카드, 테이블 등)
        │   └── custom/         # 플랫폼 전용 커스텀 UI 컴포넌트
        │       ├── Sidebar.tsx
        │       ├── VclEditor.tsx # 코드 미러 기반 VCL 에디터
        │       └── StatChart.tsx # 실시간 통계 차트
        └── lib/
            └── api.ts          # Rust Backend 통신 클라이언트
```

---

## 4. 단계별 구현 계획 (Implementation Phases)

### Phase 1: 기본 기반 설계 및 간소화 인증 구현 (1주차)
*   **Rust (Backend)**:
    *   Axum 프로젝트 기본 구조 생성.
    *   `GET /current_customer` API 호출을 프록싱하여 입력된 `Fastly-Key`의 유효성을 검증하는 라우트 추가.
*   **Next.js (Frontend)**:
    *   글래스모피즘(Glassmorphism) 스타일이 적용된 다크 모드 로그인 인터페이스 설계.
    *   사용자에게 `Fastly-Key`를 입력받아 로컬 세션에 임시 저장하고 백엔드로 인증 요청을 전달하는 흐름 개발.

### Phase 2: CDN 서비스 관리 및 버전 프로비저닝 (2주차)
*   **Rust (Backend)**:
    *   Fastly 서비스 목록 조회 API (`GET /service`) 및 신규 CDN 서비스 생성 API (`POST /service`) 개발.
    *   버전 클론/수정/액티베이션 라우팅 구현.
*   **Next.js (Frontend)**:
    *   생성된 CDN 서비스의 목록을 시각적으로 카드 형태로 나열.
    *   "신규 CDN 서비스 생성" 버튼 클릭 시 오리진 주소(Backend)와 도메인(Domain)을 입력받아 즉시 Fastly에 생성 및 배포가 완료되는 위저드 UI 구현.

### Phase 3: AI Caching (AI Accelerator) 제어 및 테스트 플레이그라운드 (3주차)
*   **Rust (Backend)**:
    *   AI Accelerator 활성화 여부를 전환하는 `PUT` / `DELETE` `/enabled-products/v1/ai_accelerator` 엔드포인트 구현.
*   **Next.js (Frontend)**:
    *   스위치(Switch) 버튼을 통해 AI Caching 서비스를 실시간 활성화/비활성화 처리.
    *   **AI 플레이그라운드 인터페이스 제공**:
        *   사용자가 프론트엔드에서 직접 LLM 프롬프트를 날리고 응답 속도를 측정하는 기능 제공.
        *   헤더 옵션(`x-semantic-threshold`, `x-semantic-cache-key`) 조절 슬라이더를 배치하여 사용자가 즉석에서 시맨틱 캐싱의 민감도와 캐시 격리 키 세분화를 변경하며 반응 속도(9x 속도 향상 체감)를 직접 테스트할 수 있도록 디자인.

### Phase 4: 실시간 VCL/Snippet 에디터 및 캐시 Purging 개발 (4주차)
*   **Rust (Backend)**:
    *   VCL 파일 업로드 API 및 Dynamic VCL Snippet 추가/수정 API 구현.
    *   URL, Key 및 전체 캐시를 날리는 Purge API 연동.
*   **Next.js (Frontend)**:
    *   VCL 코드를 직접 수정하고 업로드할 수 있는 모던 에디터 화면(Syntax Highlighting 적용) 연동.
    *   캐시 지우기(Purge) 폼을 구성하여 실시간 150ms 무효화 성능 확인.

---

## 5. 디자인 에스테틱 가이드라인 (Design Aesthetic Guidelines)

플랫폼 웹 UI는 사용자가 접근 시 고급스러운 최신 SaaS 느낌을 강하게 받을 수 있도록 아래의 프리미엄 에스테틱 원칙을 적용하여 컴포넌트를 코딩합니다.

1.  **Deep Obsidian 테마 (Dark Mode)**:
    *   배경은 칠흑색(e.g., `#09090b`) 또는 짙은 네이비 그레이 계열을 주축으로 사용하며, 대비를 주기 위해 테두리선(Border)은 은은한 실버 그레이(e.g., `#27272a`)를 활용합니다.
2.  **Aurora Mesh Gradients (은은한 그라데이션)**:
    *   배경 및 중요 버튼 영역에 Fastly와 AI를 상징하는 붉은색/자주색 그라데이션과 인공지능을 연상시키는 신비로운 보라색/블루 계열의 그라데이션을 혼합하여 미세하게 움직이는 배경 효과를 제공합니다.
3.  **Glassmorphic Panel (유리 효과)**:
    *   대시보드의 모든 위젯 카드는 뒷 배경이 흐려지는 `backdrop-blur-md` 효과와 반투명 백그라운드(`bg-black/40`)를 적용하여 입체감을 높입니다.
4.  **Micro-animations (동적 반응)**:
    *   버튼 호버(Hover) 시 살짝 커지는 바운스 효과, 카드 진입 시의 `Fade-In-Up` 효과, AI Caching 동작 시 로딩 게이지가 부드럽게 흐르는 듯한 모션 그래픽을 Framer Motion으로 세밀하게 세팅합니다.

---
> [!IMPORTANT]
> Rust 백엔드는 초고속 비동기 런타임인 Tokio와 Axum을 이용해 오버헤드 없이 Fastly API Gateway 역할을 무상태로 안전하게 수행하며, Next.js 프론트는 최신 웹 디자인 트렌드를 적용해 Fastly의 CDN 및 AI 캐싱 기능을 직접 시각화 및 제어합니다.
