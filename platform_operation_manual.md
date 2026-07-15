# Fastly Admin & AI Caching Control Platform 운영 및 개발 매뉴얼

이 문서는 Rust(Axum) 백엔드와 Next.js 프론트엔드로 통합 설계된 Fastly CDN 및 AI Accelerator 관리 플랫폼의 시스템 아키텍처, 기능별 통신 사양, 로컬 샌드박스 테스트 및 실운영 배포 방법을 설명합니다.

---

## 1. 시스템 아키텍처 및 무상태(Stateless) 흐름

본 플랫폼은 어떠한 사용자 정보나 Fastly API 키도 백엔드 데이터베이스에 보관하지 않는 **Stateless(무상태) Gateway 아키텍처**를 채택하고 있습니다.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as 관리자 브라우저 (Next.js)
    participant Gateway as API 게이트웨이 (Rust Axum)
    participant Fastly as Fastly Edge Cloud API
    
    Admin->>Gateway: API 요청 (Header: Fastly-Key = [API_TOKEN])
    Note over Gateway: 샌드박스 토큰 검증<br/>(demo_mode_token 여부 판단)
    
    alt 실계정 운영 모드 (Real Mode)
        Gateway->>Fastly: HTTP Request 위임 (Header: Fastly-Key)
        Fastly-->>Gateway: JSON Response
        Gateway-->>Admin: 응답 데이터 가공 및 반환
    else 데모/샌드박스 모드 (Sandbox Mode)
        Gateway-->>Admin: 로컬 모크 데이터 및 시뮬레이터 연동 결과 반환
    end
```

### 아키텍처적 이점
1. **최고 수준의 보안성**: 데이터베이스 탈취 시에도 고객사의 Fastly 토큰이 유출될 염려가 전혀 없습니다.
2. **낮은 운영 오버헤드**: 세션 저장소나 동기화 서버가 불필요하며, 트래픽 유입에 따라 API Gateway를 자유롭게 스케일아웃할 수 있습니다.

---

## 2. 제품군 제어 명세 및 구현 내용

플랫폼은 Fastly의 핵심 9대 클라우드 제품군을 완벽하게 통합 지원합니다.

### 2.1 CDN (VCL Delivery) & 버전 관리 자동화
* **배포 프로세스**: Fastly는 버전 잠금(Locked Version) 구조를 사용하므로 설정 변경 시 아래 흐름이 자동 오케스트레이션됩니다.
  1. 현재 활성 버전 번호(Active Version) 조회 (`GET /service/{id}/version`)
  2. 활성 버전을 복제하여 새 Draft 버전 생성 (`POST /service/{id}/version/{num}/clone`)
  3. 새 버전에 도메인/백엔드/VCL 설정 변경 적용
  4. 변경된 신규 버전을 글로벌 Edge 서버군에 전파 및 활성화 (`PUT /service/{id}/version/{num}/activate`)

### 2.2 VCL 제어 이원화 (Custom VCL vs Dynamic Snippet)
플랫폼은 VCL 설정 적용 방식을 성격에 따라 2가지 트랙으로 완벽히 제공합니다.

| 분류 | 적용 대상 | 버전업 유무 | 글로벌 Edge 도달 속도 | 특징 |
| :--- | :--- | :--- | :--- | :--- |
| **VCL File 배포** | 전체 라우팅 및 메인 구조 설정 | 필요 (Version Cloned) | 약 5~10초 | `sub vcl_recv` 등 전체 서브루틴을 커스텀 정의할 때 사용. |
| **Dynamic VCL Snippet** | IP 차단, CORS 헤더, 임시 리디렉션 | **불필요 (Live Injection)** | **150ms 이내** | 버전을 올리지 않고 동작 중인 가동 엣지에 실시간 VCL 조각을 즉각 주입. |

### 2.3 AI Accelerator (시맨틱 캐싱 가속기)
* **Pass-through 게이트웨이**: 기존 OpenAI, Gemini 호출 주소의 호스트 도메인을 `ai.fastly.app`으로 한 줄만 대체 지정함으로써 즉시 벡터 기반 시맨틱 캐싱 가속이 활성화됩니다.
* **시맨틱 임계치(x-semantic-threshold)**: `0.5` ~ `0.95` 범위 내에서 지정하며, 낮을수록 의미적 유사성 범위를 넓게 인정하여 캐시 Hit율이 증가합니다.

---

## 3. 실시간 AI Caching 유사도 시뮬레이터 (Rust)

플랫폼의 상품성을 위해 Rust 백엔드에 **Jaccard Word-Similarity 분석 기반**의 실시간 AI 캐시 시뮬레이터가 빌트인 탑재되어 있습니다.

### 작동 메커니즘
1. 사용자가 질문을 던지면 Rust 백엔드는 이전에 저장되었던 질의 목록과 비교 연산을 수행합니다.
2. 어휘 단위로 단어를 파싱한 뒤, 특수문자를 제거하고 소문자로 정규화하여 교집합과 합집합의 크기를 계산합니다.

$$\text{Jaccard Similarity} = \frac{|A \cap B|}{|A \cup B|}$$

3. 일치 유사도가 사용자가 지정한 임계값(`threshold`) 이상인 경우, 백엔드는 즉시 **`Edge Cache HIT`** 상태와 함께 캐시된 응답을 반환합니다 (지연 시간 12~22ms 시뮬레이션).
4. 일치하지 않는 경우 백엔드는 **`Edge Cache MISS`** 처리를 하고, 임시 질의 DB에 새 질의를 저장한 뒤 원본 응답을 모사하여 반환합니다 (지연 시간 650~800ms).

---

## 4. 로컬 개발 및 빌드 운영 가이드

모노레포 인프라 제어를 위해 `make.ps1` PowerShell CLI 스크립트가 내장되어 있습니다.

### 4.1 의존성 설치 및 환경 검사
```powershell
./make.ps1 install
```
* 프론트엔드의 `node_modules` 패키지를 설치하고, 백엔드의 Cargo 패키지 무결성을 `cargo check`로 검증합니다.

### 4.2 통합 로컬 개발 서버 실행
```powershell
./make.ps1 dev
```
* **포트 자동 해제**: 로컬 포트 3000(Next.js) 및 3001(Rust Axum)을 사용하는 프로세스가 이미 떠 있다면 자동으로 찾아 강제 정리(`Stop-Process`) 후 새로 시작합니다.
* 백엔드 서버와 Next.js 개발 서버가 각기 분리된 프로세스로 동시 가동됩니다.

### 4.3 상용 빌드 검사
```powershell
./make.ps1 build
```
* Rust 컴파일러의 배포용 최적화 빌드(`cargo build --release`) 및 Next.js 정적 렌더링 Turbopack 최적화 팩 컴파일(`next build`)을 수행합니다.
