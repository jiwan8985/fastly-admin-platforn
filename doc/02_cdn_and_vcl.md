# 02. CDN 서비스 제어 및 VCL 배포 엔진

이 문서는 Fastly CDN(VCL Delivery) 서비스의 라이프사이클 관리, 도메인/백엔드 오리진 바인딩, 그리고 VCL(Varnish Configuration Language) 코드 배포 엔진에 대해 다룹니다.

---

## 1. Fastly 버전 제어 모델 (Configuration Versioning)

Fastly는 서비스 구성의 무결성을 유지하기 위해 **버전 관리 시스템(Versioned Configuration Model)**을 적용하고 있습니다.

### 1.1 동작 규칙
* **잠금 상태 (Locked)**: 한 번 활성화(Activate)된 버전은 절대로 수정할 수 없습니다. 이는 운영 중인 글로벌 에지의 구성을 안전하게 보호합니다.
* **Draft 상태**: 활성화되지 않은 새 버전은 Draft 상태가 되며 자유롭게 도메인, 백엔드 오리진, VCL 코드를 추가하거나 지울 수 있습니다.
* **배포 승인 흐름**:
  1. 현재 활성화 상태인 버전을 조회합니다 (`GET /service/{id}/version`).
  2. 조회한 버전을 기반으로 복제(Clone) 요청을 보내어 새로운 Draft 버전을 생성합니다 (`POST /service/{id}/version/{active_version}/clone`).
  3. 신규 생성된 Draft 버전에 설정(도메인 바인딩, 오리진 백엔드 변경, VCL 덮어쓰기)을 수행합니다.
  4. 정적 유효성 검사(Validation)를 요청합니다 (`GET /service/{id}/version/{new_version}/validate`).
  5. 검사가 통과되면 해당 버전을 활성화하여 글로벌 POP로 즉시 배포합니다 (`PUT /service/{id}/version/{new_version}/activate`).

---

## 2. 도메인 및 오리진 백엔드 바인딩 API

* **도메인 추가/삭제**:
  * 생성 API: `POST /api/cdn/services/:id/versions/:version/domains` (Body: `{ "name": "domain_name" }`)
  * 삭제 API: `DELETE /api/cdn/services/:id/versions/:version/domains/:name`
* **백엔드 오리진 매핑**:
  * 오리진은 Fastly 에지가 캐시 미스 시 원본 데이터를 가져오는 최종 서버의 정보입니다.
  * 생성 API: `POST /api/cdn/services/:id/versions/:version/backends` (Body: `{ "name": "backend_name", "address": "origin.ip.or.domain", "port": 80 }`)
  * 삭제 API: `DELETE /api/cdn/services/:id/versions/:version/backends/:name`

---

## 3. VCL 배포 엔진 아키텍처

플랫폼은 Varnish 구성 언어(VCL)를 에지에 반영하기 위해 두 가지 고유한 인터페이스를 탑재하고 있습니다.

```
                  +-----------------------------------+
                  |        VCL 배포 방식 의사결정      |
                  +-----------------------------------+
                                    |
                  +-----------------+-----------------+
                  |                                   |
        [VCL 전체 구조 편집]                [실시간 로직 주입/수정]
                  |                                   |
                  v                                   v
       +---------------------+             +---------------------+
       |   Custom VCL File   |             | Dynamic VCL Snippet |
       +---------------------+             +---------------------+
       | - 서비스 버전 복제  |             | - 서비스 버전 고정  |
       | - 전체 파일 업로드  |             | - 에지 단독 Live    |
       | - 엣지 컴파일 검사  |             | - 즉시 주입 반영    |
       | - 신규 버전 활성화  |             | - 무중단 배포       |
       +---------------------+             +---------------------+
       | * 전파 시간: 5~10초 |             | * 전파 시간: <150ms |
       +---------------------+             +---------------------+
```

### 3.1 Custom VCL File 관리
서비스의 메인 실행 진입점(Entrypoint)이 되는 VCL 파일을 통째로 배포합니다.
* **업로드 경로**: `POST /service/{service_id}/version/{version_num}/vcl`
* **필수 매개변수**:
  * `name`: VCL 식별명 (통상 `main`)
  * `content`: 전체 VCL 코드 블록 (예: `sub vcl_recv { ... }`)
  * `main`: `true` 지정 시 해당 서비스의 진입 VCL로 선언됨.

### 3.2 Dynamic VCL Snippet (동적 스니펫)
전체 버전을 복제 및 배포하지 않고, 실행 중인 서비스 에지에 즉각적인 라우팅 로직(CORS 헤더 주입, 특정 악성 봇 차단 등)을 주입할 때 필수적으로 사용됩니다.
* **동적 스니펫 생성 경로**: `POST /service/{service_id}/snippet`
* **필수 매개변수**:
  * `name`: 스니펫 식별 고유 ID (예: `allow_cors`)
  * `type`: 인젝션할 Varnish 서브루틴 지점 (`recv`, `fetch`, `deliver`, `error`, `init`)
  * `content`: 서브루틴 내부에 주입할 인라인 VCL 로직 본문 (Wrapper 함수 제외)
  * `priority`: 실행 우선순위 (낮을수록 서브루틴 내에서 먼저 실행됨)
  * `dynamic`: `1` (Dynamic 모드 활성화 선언)
* **장점**: 에지에 도달하는 속도가 150ms 미만이며 버전 충돌 없이 무중단 실시간 배포가 가능합니다.
