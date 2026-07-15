# Fastly API 기반 서비스 구축 및 운영 가능 기능 목록 (Terraform 미사용)

이 문서는 Fastly를 Terraform 등의 IaC 도구를 사용하지 않고, 오직 **Fastly REST API 및 공식 Client SDK**를 활용하여 자체 플랫폼(콘솔) 내에서 서비스 구축(Provisioning), VCL 제어, AI Caching 활성화, 그리고 운영 및 관리를 직접 제어하기 위해 필요한 지원 상품 목록, 인증 방식, 그리고 API 엔드포인트를 정리한 가이드라인입니다.

본 문서는 제공된 **[AI_Accelerator_-__Datasheet.pdf](file:///D:/Projects/AI_Accelerator_-__Datasheet.pdf)** 명세서와 Fastly 공식 API 규격을 기반으로 작성되었습니다.

---

## 1. Fastly 지원 상품 목록 (Supported Products)
자체 플랫폼에서 버튼 클릭 한 번으로 활성화 및 구축을 지원할 수 있는 Fastly의 주요 상품 목록입니다.

| 상품명 (Product) | 설명 | API 제어 여부 및 방식 |
| :--- | :--- | :--- |
| **Fastly CDN (VCL Delivery)** | 일반적인 웹 페이지, 정적/동적 리소스, 이미지, 비디오 스트리밍을 전세계 Edge 서버에 캐싱하고 전달하는 Fastly의 핵심 CDN 서비스입니다. | VCL 서비스 생성 API 및 도메인/백엔드 매핑 API를 통해 100% 코드로 제어할 수 있습니다. |
| **Fastly AI Accelerator (AI Caching)** | **[AI_Accelerator_-__Datasheet.pdf](file:///D:/Projects/AI_Accelerator_-__Datasheet.pdf)**에 명시된 LLM API 요청에 대한 **시맨틱 캐싱(Semantic Caching)** 서비스입니다. 질문을 벡터(Vector)화하여 의미적 개념으로 매핑하므로, 질문 형식이 달라도 의미가 같다면 캐시된 응답을 제공합니다. 이를 통해 지연 시간을 최대 9배 단축하고 LLM 호출 토큰 비용을 최소화합니다. | 계정 단위 활성화 API 및 전용 라우팅 도메인(`ai.fastly.app`) 호출을 통해 연동합니다. |
| **Compute (Compute@Edge)** | Rust, JavaScript(Node.js), Go 등으로 작성한 코드를 WebAssembly(Wasm)로 컴파일하여 Fastly Edge에서 서버리스로 구동하는 고성능 컴퓨팅 환경입니다. | WASM 서비스 생성 API 및 빌드 패키지(`.tar.gz`) 업로드 API를 통해 플랫폼에서 자동 배포가 가능합니다. |
| **Fastly Image Optimizer (IO)** | 원본 이미지를 오리진 서버에서 가공할 필요 없이, Edge 단에서 실시간 리사이징, 포맷 변환(WebP/AVIF 자동 변환), 품질 조정 등을 처리합니다. | 서비스 버전 내 IO 설정 API 활성화를 통해 제어합니다. |
| **Next-Gen WAF & Rate Limiting** | 웹 애플리케이션 취약점 공격 방어(WAF) 및 비정상 트래픽/DDoS 방어를 위한 속도 제한(Rate Limiting) 보안 상품입니다. | WAF 활성화 API 및 속도 제한 규칙 API를 통해 차단 정책을 실시간 주입합니다. |

---

## 2. 간소화된 무료 인증 방식 (Free & Simple Authentication)
초기 플랫폼 개발 단계에서는 복잡한 OAuth2 인증 서버나 SSO를 구축할 필요가 없으며, Fastly에서 제공하는 무료 등급 계정과 개인 API 토큰을 사용하여 안전하고 단순하게 인증을 처리할 수 있습니다.

### 2.1 Fastly 무료 개발자 계정 (Developer Account)
*   **비용 부담 없음**: Fastly 가입 시 별도의 신용카드 등록 없이 **매월 $50 상당의 무료 사용 크레딧**을 제공하는 개발자용 프리티어(Developer Tier) 계정을 활용할 수 있습니다. 
*   **초기 테스트 최적화**: API 연동 테스트 및 소규모 서비스 프로비저닝을 비용 부담 없이 무료로 수행할 수 있습니다.

### 2.2 API Token 기반 간소화 인증 흐름
1.  **토큰 발급**: 사용자가 Fastly 콘솔(`https://manage.fastly.com`)에 로그인 후 **[User Settings] > [API Tokens]** 메뉴에서 개인 API 토큰(API Token)을 발급받습니다.
2.  **플랫폼 입력**: 개발 중인 관리 플랫폼 화면에 **Fastly API Token 입력란**을 하나 만들고 사용자가 발급받은 토큰을 입력하게 합니다.
3.  **헤더 주입**: 플랫폼 백엔드에서 Fastly API를 호출할 때 헤더에 아래와 같이 토큰을 전달합니다:
    ```http
    Fastly-Key: [사용자가 입력한 API 토큰]
    Accept: application/json
    ```
4.  **토큰 유효성 검증 (인증 체크 API)**:
    *   **호출 엔드포인트**: `GET https://api.fastly.com/current_customer`
    *   **응답 결과**: 성공 시 HTTP 200과 함께 사용자 계정 정보가 반환되며, 실패 시 HTTP 401 Unauthorized가 반환되어 인증 상태를 즉각 판단할 수 있습니다.

---

## 3. AI Accelerator (AI Caching) 제어 및 연동 API
AI Accelerator는 사용자의 기존 백엔드 LLM 요청 코드를 한 줄만 수정(One Line of Code Change)하여 동작하는 통과형(Pass-through) API 아키텍처를 채택하고 있습니다.

### 3.1 호환 LLM 플랫폼
*   **OpenAI** (ChatGPT 포함)
*   **Google Gemini**
*   **Azure OpenAI**
*   기타 OpenAI 규격 호환 API를 제공하는 모든 LLM 제품

### 3.2 AI Accelerator 활성화 및 상태 조회 API (Beta)
자체 플랫폼 내에 **"AI Caching (AI Accelerator) 활성화"** 토글 스위치나 버튼을 두고 아래 API를 매핑하여 제어할 수 있습니다.

*   **상품 활성화 (Enable)**:
    ```http
    PUT https://api.fastly.com/enabled-products/v1/ai_accelerator
    Fastly-Key: {API_TOKEN}
    ```
*   **상품 비활성화 (Disable)**:
    ```http
    DELETE https://api.fastly.com/enabled-products/v1/ai_accelerator
    Fastly-Key: {API_TOKEN}
    ```
*   **활성화 상태 조회 (Get Status)**:
    ```http
    GET https://api.fastly.com/enabled-products/v1/ai_accelerator
    Fastly-Key: {API_TOKEN}
    ```

### 3.3 AI Caching 트래픽 라우팅 연동 방식 (Change One Line of Code)
AI Caching이 활성화되면 플랫폼은 사용자의 백엔드 AI 애플리케이션 코드가 기존 LLM API 엔드포인트 대신 **Fastly AI Accelerator 엔드포인트**를 바라보도록 설정 정보를 가이드하거나 자동 변환합니다.

*   **OpenAI 연동 예시**:
    *   기존 API 주소: `https://api.openai.com/v1`
    *   변경할 API 주소: `https://ai.fastly.app/api.openai.com/v1`
*   **Gemini 연동 예시**:
    *   변경할 API 주소: `https://ai.fastly.app/generativelanguage.googleapis.com`

### 3.4 캐싱 제어 및 모니터링 HTTP 헤더
플랫폼 또는 AI 서비스 요청단에서 다음 헤더를 추가하여 **실시간 캐시 정책을 세밀하게 제어**할 수 있습니다.

| HTTP 요청 헤더명 | 설명 | 예시 / 기본값 |
| :--- | :--- | :--- |
| **`Fastly-Key`** | AI Accelerator 캐싱 인증을 위한 Fastly API 토큰 주입 (필수) | `{API_TOKEN}` |
| **`x-semantic-threshold`** | 질문 간의 시맨틱 유사도 임계값을 설정합니다. 임계값이 낮을수록 유사한 질문에 대해 캐시 히트(Hit) 확률이 높아지나 정확도가 낮아질 수 있습니다. | `0.75` (기본값) |
| **`x-semantic-cache-key`** | 사용자별, 또는 세션별로 캐시 공간을 물리적으로 격리(Multi-tenant Segmentation)하기 위한 고유 키값입니다. | `user-session-abc` (기본값: `_default_`) |
| **`x-settings-overrides`** | 시맨틱 캐싱 활성화 여부를 세부 요청 단위로 강제 제어합니다. | `{"semantic_cache_enabled": true}` |
| **`Cache-Control`** | Fastly Edge 단에서의 일반적인 캐시 수명(TTL)을 정의합니다. (max-age 값 준수) | `max-age=3600` |

> [!NOTE]
> AI Accelerator는 LLM 제공자가 반환하는 응답뿐만 아니라, **오류(Error) 및 전송률 제한(Rate Limits)**도 투명하게 Pass-through하여 클라이언트에게 그대로 전달하므로 기존 예외 처리 코드를 그대로 유지할 수 있습니다.

---

## 4. 전체 아키텍처 및 연동 흐름
자체 관리 플랫폼에서 Fastly 서비스를 구축하고 제어하기 위한 API 통신의 기본적인 흐름입니다. Fastly는 **버전 관리 시스템(Versioned Configuration Model)**을 채택하고 있으므로, 활성화된 버전은 수정할 수 없으며 수정 시 버전을 클론(Clone)하여 수정 후 활성화(Activate)하는 방식으로 동작해야 합니다.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as 관리자 (자체 플랫폼)
    participant Platform as 자체 개발 플랫폼 (Backend)
    participant Fastly as Fastly API (api.fastly.com)
    
    Admin->>Platform: API Token 입력 및 인증 요청
    Platform->>Fastly: GET /current_customer (토큰 유효성 검증)
    Fastly-->>Platform: HTTP 200 OK (인증 성공)
    
    Admin->>Platform: 신규 서비스 생성 버튼 클릭
    Platform->>Fastly: POST /service (신규 서비스 생성)
    Fastly-->>Platform: Service ID 반환 (e.g. 5xY...)
    
    Admin->>Platform: 도메인/백엔드/VCL 설정 편집 및 활성화
    Platform->>Fastly: POST /service/{service_id}/version/{v_id}/clone (버전 복제)
    Platform->>Fastly: POST /service/{service_id}/version/{v_id}/domain (도메인 추가)
    Platform->>Fastly: POST /service/{service_id}/version/{v_id}/backend (백엔드 오리진 추가)
    Platform->>Fastly: PUT /service/{service_id}/version/{v_id}/activate (버전 활성화)
    Fastly-->>Admin: Fastly CDN 실시간 배포 완료 및 콘솔 연동 완료
```

---

## 5. API 기반 구축 및 운영 가능 서비스 목록 (VCL Delivery 서비스)
기본적인 CDN 배포 및 라우팅 설정에 관한 리스트입니다. Fastly 콘솔에서 설정할 수 있는 모든 Delivery 항목은 아래 API를 통해 생성 및 수정할 수 있습니다.

| 기능 분류 | 세부 리소스명 | 주요 API 엔드포인트 | 설명 / 비고 |
| :--- | :--- | :--- | :--- |
| **서비스 관리** | 서비스 생성/조회/삭제 | `POST /service`<br>`GET /service/{service_id}`<br>`DELETE /service/{service_id}` | Fastly CDN 서비스를 생성하고 서비스 ID를 발급받는 기초 단계 엔드포인트입니다. |
| **버전 제어** | 버전 생성/복제/활성화 | `POST /service/{service_id}/version`<br>`POST /service/{service_id}/version/{version_num}/clone`<br>`PUT /service/{service_id}/version/{version_num}/activate` | 설정을 변경하려면 활성화되지 않은 버전을 수정하거나, 기존 버전을 복제(Clone)하여 수정한 뒤 활성화(Activate)해야 합니다. |
| **도메인 설정** | 도메인 추가/삭제 | `POST /service/{service_id}/version/{version_num}/domain`<br>`DELETE /service/{service_id}/version/{version_num}/domain/{name}` | Fastly CDN으로 라우팅할 인바운드 도메인 주소(예: `cdn.domain.com`)를 매핑합니다. |
| **백엔드 (오리진)** | 백엔드 호스트 등록 및 편집 | `POST /service/{service_id}/version/{version_num}/backend`<br>`PUT /service/{service_id}/version/{version_num}/backend/{name}` | CDN이 데이터를 캐싱해올 오리진 서버의 IP 또는 FQDN 주소, 포트, SSL 연결 방식, 오리진 실드(Origin Shield)를 설정합니다. |
| **헬스체크** | 오리진 모니터링 설정 | `POST /service/{service_id}/version/{version_num}/healthcheck` | 오리진 서버의 생존 여부를 모니터링하기 위해 주기적으로 보낼 HTTP 요청 경로와 예상 응답 코드를 정의합니다. |
| **요청/캐시 설정** | TTL 및 캐싱 룰 제어 | `POST /service/{service_id}/version/{version_num}/request_settings`<br>`POST /service/{service_id}/version/{version_num}/cache_settings` | 브라우저 캐시 정책, Fastly Edge의 TTL 값, Stale-while-revalidate 응답 설정 등을 정의합니다. |
| **헤더 수정** | Request/Response 헤더 변환 | `POST /service/{service_id}/version/{version_num}/header` | 클라이언트가 보낸 요청 또는 백엔드가 응답한 헤더를 추가, 삭제, 교체하는 룰을 정의합니다. (예: CORS 헤더 주입) |
| **합성 응답** | Response Object 생성 | `POST /service/{service_id}/version/{version_num}/response_object` | 오리진으로 요청을 보내지 않고 Edge 단에서 즉시 클라이언트에게 합성(Synthetic) 응답을 내려줍니다. (예: 301 리다이렉트 처리, 403 Forbidden 응답 생성) |
| **압축 설정** | Gzip & Brotli 설정 | `POST /service/{service_id}/version/{version_num}/gzip` | 클라이언트가 압축을 허용하는 경우 자동으로 응답 콘텐츠를 압축(Gzip/Brotli)하도록 설정합니다. |

---

## 6. VCL (Varnish Configuration Language) 제어 기능
Fastly의 가장 핵심적인 기능인 VCL 코드를 API를 통해 동적 및 정적으로 반영할 수 있습니다. 플랫폼 내 에디터창을 띄워 VCL 코드를 입력받은 뒤 아래 API로 전달합니다.

### 6.1 Custom VCL 파일 관리
서비스 전체 흐름을 주도하는 메인 VCL 파일을 API를 통해 직접 업로드합니다.
*   **생성/업로드 API**: `POST /service/{service_id}/version/{version_num}/vcl`
*   **수정 API**: `PUT /service/{service_id}/version/{version_num}/vcl/{name}`
*   **주요 파라미터**:
    *   `name`: VCL 파일의 식별명 (기본값은 보통 `main`)
    *   `content`: VCL 코드 텍스트 전체
    *   `main`: `true`로 설정 시 서비스 실행의 진입점이 됨

### 6.2 VCL Snippets (코드 조각) 관리
전체 VCL 파일을 덮어쓰지 않고, 특정 Varnish 서브루틴(e.g., `vcl_recv`, `vcl_fetch`, `vcl_deliver`)에 원하는 코드 블록만 선택적으로 주입합니다.
*   **버전 종속적 Snippet API**: `POST /service/{service_id}/version/{version_num}/snippet`
    *   버전이 바뀔 때 함께 잠기고(Locked) 변경됩니다.
*   **동적 Snippet (Dynamic VCL Snippet) API**: `POST /service/{service_id}/snippet`
    *   **매우 중요**: 이 API를 사용하면 서비스 버전을 재생성하거나 재배포(Activate)하지 않고도, **실시간으로 VCL 로직을 Edge 서버에 배포**할 수 있어 관리 플랫폼 개발 시 필수적으로 고려해야 하는 엔드포인트입니다.
    *   **파라미터**:
        *   `type`: 주입할 VCL 위치 (`recv`, `fetch`, `deliver`, `error`, `init` 등)
        *   `content`: 실행할 VCL 코드 내용
        *   `dynamic`: `1` (Dynamic Snippet 활성화 지정)

---

## 7. 실시간 Edge 데이터 구조 및 보안 제어
플랫폼에서 사용자가 특정 IP를 차단하거나, URL 매핑 사전을 실시간으로 변경하고자 할 때 VCL 코드를 바꾸지 않고 API로 내부 데이터 구조만 바꿀 수 있는 핵심 기능입니다.

### 7.1 Edge Dictionaries (실시간 키-값 사전)
VCL 내부에서 즉시 참조할 수 있는 Key-Value 테이블입니다. 서비스의 배포 버전 변경 없이 실시간으로 값을 추가/수정/삭제할 수 있습니다.
*   **사전 구조 생성 API**: `POST /service/{service_id}/version/{version_num}/dictionary` (버전 단위 생성)
*   **실시간 아이템 제어 API (버전 무관)**:
    *   **아이템 일괄 수정**: `PATCH /service/{service_id}/dictionary/{dictionary_id}/items`
    *   **단일 아이템 생성**: `POST /service/{service_id}/dictionary/{dictionary_id}/item`
    *   **단일 아이템 수정**: `PUT /service/{service_id}/dictionary/{dictionary_id}/item/{item_key}`
    *   **단일 아이템 삭제**: `DELETE /service/{service_id}/dictionary/{dictionary_id}/item/{item_key}`

### 7.2 Access Control Lists (ACLs - IP 접근 제어)
차단하거나 허용할 IP 대역 목록을 VCL에서 참조할 수 있도록 API로 실시간 제어합니다.
*   **ACL 그룹 생성 API**: `POST /service/{service_id}/version/{version_num}/acl`
*   **실시간 IP 항목 제어 API**:
    *   **항목 추가**: `POST /service/{service_id}/acl/{acl_id}/entry`
    *   **항목 수정**: `PUT /service/{service_id}/acl/{acl_id}/entry/{entry_id}`
    *   **항목 삭제**: `DELETE /service/{service_id}/acl/{acl_id}/entry/{entry_id}`

---

## 8. 트래픽 제어 및 성능 최적화

### 8.1 캐시 퍼지 (Instant Purging)
Fastly 콘솔로 갈 필요 없이 플랫폼 버튼 하나로 지정된 URL 또는 캐시 키를 전세계 Fastly Edge에서 150ms 이내에 즉시 삭제(Purge)할 수 있습니다.
*   **단일 URL 캐시 삭제**: `POST /purge/{url_path}`
*   **Surrogate-Key 기반 캐시 삭제**: `POST /service/{service_id}/purge/{surrogate_key}`
*   **전체 캐시 삭제 (Purge All)**: `POST /service/{service_id}/purge_all`

### 8.2 이미지 최적화 (Fastly Image Optimizer - IO)
*   이미지의 리사이징, 포맷 변환(WebP/AVIF 자동 변환), 압축률 설정을 API로 설정할 수 있습니다.
*   **API**: `POST /service/{service_id}/version/{version_num}/io_settings`

### 8.3 로드 밸런싱 (Directors)
여러 백엔드 오리진 간의 트래픽 배분 방식을 설정합니다. (Round Robin, Random, Hash 기반 등)
*   **API**: `POST /service/{service_id}/version/{version_num}/director`

---

## 9. 실시간 모니터링 & 로깅 설정
자체 관리 플랫폼 대시보드에 Fastly 실시간 트래픽 그래프를 그리고, 특정 로깅 시스템으로의 연결을 자동으로 구축해주는 파이프라인 기능입니다.

### 9.1 실시간 로그 스트리밍 대상지 연결 (Real-time Log Streaming)
Fastly 콘솔에서 지원하는 거의 대부분의 로깅 엔드포인트 연동 기능을 플랫폼 내 API 호출 하나로 설정할 수 있습니다.
*   **S3 연동**: `POST /service/{service_id}/version/{version_num}/logging/s3`
*   **BigQuery 연동**: `POST /service/{service_id}/version/{version_num}/logging/bigquery`
*   **GCS (Google Cloud Storage) 연동**: `POST /service/{service_id}/version/{version_num}/logging/gcs`
*   **Datadog 연동**: `POST /service/{service_id}/version/{version_num}/logging/datadog`
*   **Splunk 연동**: `POST /service/{service_id}/version/{version_num}/logging/splunk`
*   **Kafka 연동**: `POST /service/{service_id}/version/{version_num}/logging/kafka`
*   **Syslog 연동**: `POST /service/{service_id}/version/{version_num}/logging/syslog`

### 9.2 통계 및 실시간 트래픽 대시보드 (Observability)
*   **실시간 트래픽 데이터 조회**: `GET /v1/channel/{service_id}/ts/{timestamp}`
    *   서버 센트 이벤트(SSE) 또는 웹소켓 형태의 데이터를 받아 자체 플랫폼 대시보드에 Canvas/Chart.js 등으로 실시간 RPS, 에러율, 대역폭 차트를 그릴 수 있게 해줍니다.
*   **과거 통계 (Historical Stats) 조회**: `GET /stats/service/{service_id}`
    *   날짜 범위를 입력받아 과거의 캐시 히트율(Hit Rate), 트래픽량, HTTP 상태 코드 비율을 JSON 데이터로 조회하여 플랫폼 내부 리포트 화면을 생성합니다.

---

## 10. 플랫폼 구현 시 핵심 권장사항 (개발자 체크리스트)

1.  **Fastly-Key 인증 구현**:
    *   사용자가 Fastly 콘솔에서 생성한 API Token을 입력받아 플랫폼의 DB/Secret Vault에 안전하게 저장합니다.
    *   모든 API 요청 헤더에 `Fastly-Key: {API_TOKEN}`과 `Accept: application/json`을 주입하여 백엔드 프록시 API를 구성해야 합니다.
2.  **버전 자동화 오케스트레이션**:
    *   사용자가 플랫폼에서 "저장 및 배포" 버튼을 누르면 내부적으로 다음과 같은 로직이 동작해야 합니다:
        1. 현재 활성화된(Active) 최신 버전 조회 (`GET /service/{service_id}/version`)
        2. 활성화된 버전을 복제(Clone)하여 새 Draft 버전 생성 (`POST /service/.../clone`)
        3. 새 Draft 버전에 변경 정보(도메인 추가, VCL 교체 등)를 반영
        4. 새 Draft 버전의 정적 검증(Validate) 수행 (`GET /service/{service_id}/version/{new_version_num}/validate`)
        5. 정적 검증 완료 시 해당 버전을 활성화 (`PUT /service/.../activate`)
3.  **Dynamic VCL Snippet / Dictionary 적극 활용**:
    *   단순히 IP 화이트리스트를 추가하거나 임시 리다이렉트 룰을 추가할 때 매번 버전을 클론 및 활성화하면 지연 시간(보통 5~10초)이 발생하고 서비스 버전 번호가 과도하게 증가합니다.
    *   따라서 실시간성 제어가 필요한 차단 목록, 설정값 등은 **Dynamic VCL Snippet**이나 **Edge Dictionary** API를 사용하도록 자체 콘솔 UI를 구성하시는 것을 강력히 권장합니다.

---
> [!IMPORTANT]
> Fastly의 REST API는 매우 상세하고 풍부하게 설계되어 있어, Terraform 없이도 Node.js의 `axios`, Go의 `net/http`, Python의 `requests` 라이브러리만을 활용해 상기 명시된 모든 콘솔 작업을 100% 코드로 자동화 및 제어할 수 있습니다. 

> [!TIP]
> 추가적인 세부 파라미터 규격이나 응답 스키마는 Fastly 공식 개발자 포털의 [Fastly API Reference](https://developer.fastly.com/reference/api/)를 참조하여 API 요청 객체를 직렬화(Serialization)하여 연동하십시오.
