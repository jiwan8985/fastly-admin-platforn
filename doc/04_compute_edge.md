# 04. Compute (WASM Serverless) 에지 가속 가동

이 문서는 Fastly의 고성능 WebAssembly 서버리스 컴퓨팅 서비스인 Compute(구 Compute@Edge)의 아키텍처, 패키지 구성 및 플랫폼 배포 연동 규격을 기술합니다.

---

## 1. Fastly Compute 기술 아키텍처

**Compute**는 Rust, JavaScript(Node.js), Go 등으로 작성된 코드를 WebAssembly(Wasm) 바이너리로 가속 컴파일한 뒤, 에지 노드에서 직접 실행하는 서버리스 런타임 환경입니다.

### 1.1 플랫폼 핵심 이점
* **콜드 스타트 없음 (Zero Cold Start)**: 컨테이너 가상화 방식(예: AWS Lambda)과 달리 경량 V8 Isolate 격리 엔진을 사용하여 시작 지연(Cold Start) 시간이 1밀리초 미만입니다.
* **높은 보안성**: 각 요청은 샌드박스화된 고유의 WebAssembly 인스턴스로 격리 실행되므로 메모리 침범 및 오염이 차단됩니다.
* **낮은 실행 지연**: 전세계 94개 이상의 글로벌 POP 에지 서버군에서 사용자와 가장 가까운 노드에서 즉시 엣지 로직이 실행됩니다.

---

## 2. WASM 패키지 파일 포맷 및 빌드 과정

Compute 서비스를 배포하기 위해서는 로컬 빌드 환경에서 패키지를 압축하여 단일 업로드 바이너리 파일로 패키징해야 합니다.

### 2.1 패키지 압축 아카이브 구조 (`.tar.gz`)
Fastly CLI가 코드를 컴파일하면 최종적으로 `pkg/` 디렉터리 내에 아래와 같이 구성된 `.tar.gz` 아카이브가 생성됩니다.

```text
fastly_wasm_package.tar.gz
├── fastly.toml       # 패키지 명세서 (매니페스트 파일)
└── main.wasm         # 컴파일 빌드 완료된 WebAssembly 실행 바이너리
```

* **`fastly.toml` 필수 스키마 예시**:
  ```toml
  name = "My-Compute-Router"
  description = "Edge Routing Logic with WASM"
  authors = ["Developer"]
  language = "rust"
  manifest_version = 3
  ```

---

## 3. WASM 배포 통신 흐름 및 백엔드 API 연동

플랫폼은 Wasm 바이너리를 업로드하기 위해 Fastly REST 규격을 Axum 게이트웨이를 통해 프록시 처리합니다.

```mermaid
sequenceDiagram
    autonumber
    actor Dev as 개발자 브라우저
    participant Gateway as Rust API Gateway (Port 3001)
    participant Fastly as Fastly API (api.fastly.com)
    
    Dev->>Gateway: PUT /api/compute/services/{id}/versions/{version}/wasm (JSON Base64 Payload)
    Note over Gateway: Base64 String Decode<br/>-> Binary octet-stream 변환
    Gateway->>Fastly: PUT /service/{id}/version/{version}/wasm_package (Header: application/octet-stream)
    Fastly-->>Gateway: HTTP 200 OK (WASM Package Metadata)
    Gateway-->>Dev: HTTP 200 OK (배포 및 버전 활성화 완료 응답)
```

### 3.1 바이너리 옥텟 스트림 업로드 API
백엔드 `FastlyClient`는 Next.js가 업로드한 Base64 인코딩 스트링을 Rust의 `base64` 엔진으로 복호화한 뒤, `application/octet-stream` 형식으로 변환하여 Fastly API로 안전하게 전송합니다.

* **백엔드 구현 메서드**:
  ```rust
  // D:\Projects\fastly-admin-platform\backend\src\client\fastly_client.rs
  pub async fn upload_wasm_package(
      &self, 
      token: &str, 
      service_id: &str, 
      version: u32, 
      package_bytes: Vec<u8>
  ) -> Result<Response, reqwest::Error> {
      let path = format!("/service/{}/version/{}/wasm_package", service_id, version);
      let url = format!("https://api.fastly.com{}", path);
      // HTTP PUT 호출 진행
  }
  ```

### 3.2 도메인 및 백엔드 맵 관리
Compute@Edge 바이너리 내에서 외부 오리진 HTTP API를 호출하거나 클라이언트 트래픽을 받기 위해서는 도메인과 백엔드 자원을 버전에 미리 바인딩해 두어야 합니다.
* 도메인 등록 API: `POST /api/compute/services/:id/versions/:version/domains`
* 백엔드 오리진 등록 API: `POST /api/compute/services/:id/versions/:version/backends`
