# 05. 에지 보안 (WAF / Rate Limit) 및 실시간 에지 데이터

이 문서는 Fastly Next-Gen WAF 보안 필터 활성화, 속도 제한(Rate Limiting) 규칙 주입, 그리고 버전 재생성 없이 실시간 값을 변경하는 에지 데이터 구조(Edge Dictionary & IP ACL)에 대해 다룹니다.

---

## 1. 에지 보안 (WAF & Rate Limiting)

### 1.1 Next-Gen WAF (웹 방화벽)
OWASP Top 10에 해당하는 웹 해킹 시도(SQL Injection, Cross-Site Scripting, Directory Traversal 등)를 원본 오리진 서버에 도달하기 전 에지단에서 차단하는 고성능 웹 방화벽입니다.
* WAF 설정 조회 API: `GET /api/security/services/:id/versions/:version/waf`
* WAF 강제 활성화 API: `POST /api/security/services/:id/versions/:version/waf`

### 1.2 Rate Limiting (속도 제한 규칙)
특정 클라이언트 IP나 요청 패턴이 단위 시간 내에 비정상적으로 많이 들어올 경우 자동으로 차단(HTTP 429)하거나 위협 등급을 부여하여 오리진 부하를 분산시키고 디도스(DDoS) 공격을 방어합니다.
* **규칙 정의 파라미터**:
  * `name`: 속도 제한 규칙 이름 (예: `brute_force_block`)
  * `rps_limit`: 초당 최대 허용 요청 건수 (RPS Limit)
  * `window_size`: 판단할 시간 윈도우 크기 (Seconds 단위, 예: 10초)
  * `action`: 제한 임계치 초과 시 조치 (`block`: HTTP 429 즉각 차단, `log`: 로그 기록 후 통과)

---

## 2. 에지 데이터 구조 (Edge Data)

일반적인 VCL 설정을 변경할 때에는 버전 재생성(Draft)과 활성화(Activate)가 필요하여 5~10초의 배포 지연이 발생하지만, **Edge Dictionary**와 **IP ACL**은 가동 중인 서비스의 라이브 서버 상태를 그대로 둔 채 **API 호출로 150ms 이내에 즉시 변경값이 엣지에 적용**됩니다.

```
       [버전 재생성 배포 (Version Bumping)]      [실시간 API 배포 (Live Injection)]
         VCL 파일 변경, 도메인 매핑 등              IP 차단 목록, 리다이렉트 사전 변경
             (전파 대기 시간 5~10초)                     (전파 대기 시간 <150ms)
                     |                                         |
                     v                                         v
       +----------------------------+            +----------------------------+
       |   Locked Active Version    |            |     Live Edge POP Nodes    |
       +----------------------------+            +----------------------------+
```

### 2.1 Edge Dictionaries (실시간 키-값 사전)
VCL 및 스니펫 내에서 해시 테이블 형태로 조회가 가능한 실시간 키-값 맵입니다.

* **딕셔너리 정보 구조**:
  * 최초 생성 시에는 Draft 버전에 스키마(명세 그룹)를 생성해야 합니다 (`POST /service/{id}/version/{v}/dictionary`).
  * 생성 완료 이후에는 버전에 구애받지 않고 **실시간 아이템 제어 API**를 통해 150ms 이내에 딕셔너리 내부 아이템을 업데이트합니다.
  * 아이템 배치/수정 API: `PATCH /api/edge-data/services/:id/dictionaries/:dict_id/items`
  * DTO 파라미터 구조:
    ```json
    {
      "items": [
        { "op": "upsert", "item_key": "/old-path", "item_value": "/new-path" }
      ]
    }
    ```

### 2.2 Access Control Lists (ACLs - IP 접근 제어)
블랙리스트 차단 IP 주소나 화이트리스트 사무실 IP 대역을 에지에서 식별하기 위한 구조입니다.

* **실시간 IP 항목 제어**:
  * 최초 생성 시 Draft 버전에 ACL 그룹을 선언합니다 (`POST /service/{id}/version/{v}/acl`).
  * 이후 ACL 그룹 ID를 타겟으로 IP 대역을 동적으로 추가 및 삭제합니다.
  * IP 항목 추가 API: `POST /api/edge-data/services/:id/acls/:acl_id/entries` (Body: `{ "ip": "198.51.100.42", "subnet": 32, "negated": false }`)
  * IP 항목 삭제 API: `DELETE /api/edge-data/services/:id/acls/:acl_id/entries/:entry_id`
  * `negated`: `true`로 지정 시 해당 IP CIDR 대역은 차단 대상에서 예외 처리(화이트리스트) 됨을 뜻합니다.
