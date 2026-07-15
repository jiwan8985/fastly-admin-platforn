# 06. 실시간 로그 스트리밍 및 캐시 퍼지 (Instant Purge)

이 문서는 Fastly 에지에서 발생하는 액세스 로그를 외부 분석 플랫폼으로 전송하는 실시간 로그 스트리밍 연동 방식 및 전세계 캐시 데이터를 150ms 이내에 즉각 파기하는 퍼지(Purge) 기능의 통신 규격을 정리합니다.

---

## 1. 실시간 로그 스트리밍 (Real-time Log Streaming)

Fastly는 에지를 통과하는 모든 HTTP 요청/응답 트래픽 메타데이터를 정규화하여 타사 스토리지 및 모니터링 시스템으로 1초 이내에 실시간 분산 전송합니다.

### 1.1 Amazon S3 아카이브 연동
오디트(Audit) 검사 및 컴플라이언스 보존을 위해 파일 형태로 S3 버킷에 분 단위로 보존합니다.
* **설정 등록 API**: `POST /api/logging/services/:id/versions/:version/s3`
* **필수 매개변수**:
  * `name`: S3 연동 파이프라인 이름 (예: `s3_audit_log`)
  * `bucket_name`: 저장할 대상 AWS S3 버킷명
  * `access_key`: AWS IAM Access Key ID
  * `secret_key`: AWS IAM Secret Access Key
  * `period`: 아카이브 파일 갱신 주기 (Seconds 단위, 보통 `3600`)

### 1.2 Datadog 실시간 모니터링 연동
보안 관제 및 요청 에러 트래킹을 위해 JSON 포맷의 로그를 실시간으로 Datadog Endpoint로 보냅니다.
* **설정 등록 API**: `POST /api/logging/services/:id/versions/:version/datadog`
* **필수 매개변수**:
  * `name`: Datadog 커넥터 이름 (예: `dd_live_monitor`)
  * `region`: Datadog 서비스 리전 (`US` 또는 `EU`)
  * `token`: Datadog API Client Token

---

## 2. 에지 캐시 무효화 (Instant Purging)

원본 서버의 컨텐츠가 업데이트되었을 때 전세계 Fastly POP 에지 노드에 저장되어 있는 캐시를 **150ms 이내**로 파기하여 신선한 데이터를 강제 패치하게 유도하는 핵심 기능입니다.

```
       [Purge All (전체 삭제)]          [Surrogate-Key (태그 기준)]          [URL Purge (단일 주소)]
        서비스의 모든 캐시 소거          해당 태그를 공유하는 캐시 소거          특정 컨텐츠 주소 단일 소거
       (오리진 트래픽 일시 폭증 주의)      (예: 포스트 ID, 카테고리 태그)       (예: 로고 이미지 수정 시)
```

### 2.1 Surrogate-Key 기반 캐시 무효화 (대규모 무효화 추천)
VCL 응답에 주입된 Surrogate-Key(대체 키 헤더) 태그 정보를 비교하여 동일한 태그를 갖는 수백만 개의 캐시 리소스를 한 번의 API 호출로 즉시 소거합니다.
* **배포 경로**: `POST /api/purge/services/:id/key/:key`
* **동작 방식**: 
  예를 들어, 상품 수정 시 헤더에 `Surrogate-Key: product_500`을 주입하여 에지에 저장해두었다면, `POST /api/purge/services/abc/key/product_500` 호출 한 번으로 관련 이미지, 상세 정보 HTML, 관련 API 응답 캐시가 한꺼번에 무효화됩니다.

### 2.2 단일 URL 캐시 무효화
특정 정적 파일이나 단일 페이지의 캐시를 개별 파기합니다.
* **배포 경로**: `https://api.fastly.com/purge/{url_path}`
* **인증**: 요청 헤더에 `Fastly-Key`를 실어 직접 Fastly Purge URL로 발송합니다.

### 2.3 전체 캐시 무효화 (Purge All)
해당 서비스가 글로벌 에지에 보관 중인 모든 캐시 컨텐츠를 물리 소거합니다.
* **배포 경로**: `POST /api/purge/services/:id/all`
* **주의사항**: 전체 캐시가 지워진 직후에는 오리진 서버로 모든 요청이 통과(Pass-through)되므로 오리진에 트래픽 폭증 부하가 발생할 수 있습니다.
