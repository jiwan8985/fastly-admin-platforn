# 01. 시스템 아키텍처 및 보안 모델

이 문서는 Fastly 통합 어드민 & AI Caching Control Platform의 시스템 아키텍처, 데이터 흐름, 그리고 보안 설계에 대해 상세히 다룹니다.

---

## 1. Stateless (무상태) Gateway 모델

본 플랫폼은 데이터베이스나 영구 저장소에 민감한 API 키나 자격 증명을 저장하지 않는 **Stateless 프록시 아키텍처**를 사용합니다.

### 1.1 필요성 및 보안 배경
글로벌 CDN 및 WAF 제어 권한을 가진 Fastly API 토큰(`Fastly-Key`)은 노출 시 심각한 보안 사고를 초래할 수 있습니다. 플랫폼 내부에 토큰을 저장하는 방식은 강력한 암호화 모듈과 키 관리 체계(KMS)를 요구하므로, 플랫폼 자체의 복잡도와 위험을 대폭 증가시킵니다.
따라서, 본 플랫폼은 모든 크리덴셜 관리를 브라우저 세션에 위임하고, 백엔드는 순수한 요청 가공 및 위임 Gateway 역할만 수행합니다.

### 1.2 전체 컴포넌트 구조
```
+-------------------------------------------------------------+
|                     Client (Next.js 14)                     |
|  - 브라우저 로컬 세션 (Fastly-Key 보유)                     |
|  - UI/UX 렌더링 및 모니터링 대시보드                        |
|  - AI Caching 가속 테스트 플레이그라운드                    |
+-------------------------------------------------------------+
                               |
                   HTTP Request + Fastly-Key
                               v
+-------------------------------------------------------------+
|                   Gateway Server (Rust Axum)                |
|  - CORS 미들웨어 및 토큰 검증 처리                          |
|  - REST API 프록시 처리 (Reqwest Client)                     |
|  - AI Accelerator 시맨틱 캐싱 가속 로컬 에뮬레이터           |
+-------------------------------------------------------------+
                               |
                       Proxy Call (HTTPS)
                               v
+-------------------------------------------------------------+
|                    Fastly Edge Cloud API                    |
|  - api.fastly.com (CDN, WASM, Security, Purge 제어)         |
|  - ai.fastly.app (실제 AI Accelerator 통과 트래픽)          |
+-------------------------------------------------------------+
```

---

## 2. 세션 인증 흐름 (Authentication Flow)

토큰의 유효성 검증은 Fastly의 실제 커스터머 조회 API를 통해 이루어집니다.

```mermaid
sequenceDiagram
    autonumber
    actor User as 사용자 브라우저 (Next.js)
    participant Gateway as Rust API Gateway (Port 3001)
    participant Fastly as Fastly API (api.fastly.com)

    User->>Gateway: GET /api/auth/verify (Header: Fastly-Key)
    alt 데모 토큰인 경우 (demo_mode_token)
        Gateway-->>User: HTTP 200 OK (Mock Customer JSON 반환)
    else 실제 토큰인 경우
        Gateway->>Fastly: GET /current_customer (Header: Fastly-Key)
        alt 토큰이 유효한 경우
            Fastly-->>Gateway: HTTP 200 OK (Customer 정보 JSON)
            Gateway-->>User: HTTP 200 OK (Customer 정보 JSON)
        else 토큰이 만료/비활성 상태인 경우
            Fastly-->>Gateway: HTTP 401 Unauthorized
            Gateway-->>User: HTTP 401 Unauthorized
        end
    end
```

---

## 3. 데이터 흐름 및 라우팅 모델

### 3.1 일반 CDN/WASM 제어 흐름
모든 요청은 `/api` 프리픽스를 통해 Rust Axum 웹 서버로 인입됩니다. 
Gateway는 클라이언트로부터 들어온 REST 요청 경로를 분석하여, Fastly REST API 엔드포인트로 정확히 1:1 매핑 후 Reqwest 비동기 클라이언트로 호출을 위임합니다.

* **요청 포맷팅**: 클라이언트 요청 본문(JSON DTO) -> Rust Serde 역직렬화 및 유효성 검증 -> Fastly REST 사양에 부합하도록 재구성 및 직렬화.
* **응답 포맷팅**: Fastly Cloud가 응답한 HTTP 상태 코드 및 응답 JSON 바디를 가로채어 클라이언트에 포맷팅된 데이터로 중계.

### 3.2 AI Accelerator 시뮬레이션 및 실운영 흐름
* **데모 및 가상 환경**:
  Gateway 내부에 적재된 메모리 구조체 `ai_cache`를 통해 Jaccard 어휘 유사도를 비교 분석하여 로컬 환경에서 시맨틱 캐싱 가속 여부를 판별합니다.
* **실운영 (Production) 환경**:
  클라이언트 애플리케이션 코드가 오리진 LLM 주소를 가리키는 대신 `https://ai.fastly.app/v1`을 향하게 하고, 요청 헤더에 `Fastly-Key`와 시맨틱 가속 규칙을 포함하여 직접 Fastly POP 서버군으로 패스스루 통신을 수행합니다.

---

## 4. 네트워크 보안 및 통신 규격

* **HTTPS 강제**: 모든 외부 및 내부 프록시 통신은 SSL/TLS(TLS 1.3 권장) 암호화 연결을 통해서만 통신을 중계합니다.
* **CORS 설정**: 개발 단계에서는 `localhost:3000`과의 도메인 간 리소스 공유를 위해 Axum 서버 단에서 CORS 정책(`tower-http::cors`)이 아래와 같이 작동합니다:
  * 허용 오리진: 전체 허용 (개발 목적)
  * 허용 헤더: `Content-Type`, `Fastly-Key` (인증 토큰 누출 차단)
  * 허용 메서드: `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`
