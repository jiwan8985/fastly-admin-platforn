# 03. AI Accelerator & 시맨틱 캐싱 에뮬레이터

이 문서는 Fastly AI Accelerator(AI Caching) 연동 규격, 헤더 정보 제어, 그리고 플랫폼 내 탑재된 Rust 백엔드 시맨틱 유사도 캐시 에뮬레이터 엔진에 대해 자세히 설명합니다.

---

## 1. Fastly AI Accelerator 개념 및 연동 규격

**Fastly AI Accelerator**는 백엔드 LLM(대규모 언어 모델)으로 전달되는 질의를 에지 노드에서 실시간 분석하여 **의미론적으로 일치하는 유사 질문**에 대해 오리진 LLM 모델을 호출하지 않고 캐시된 응답을 제공하는 서비스입니다.

### 1.1 연동 아키텍처 (One Line of Code Change)
사용자는 기존 백엔드 LLM API 호출 코드에서 베이스 API 주소 호스트를 **Fastly AI Accelerator 엔드포인트**인 `ai.fastly.app`으로 한 줄만 대체 지정함으로써 연동을 마칩니다.

* **OpenAI SDK 기존 호출 주소**: `https://api.openai.com/v1`
* **AI Accelerator 가속 주소**: `https://ai.fastly.app/api.openai.com/v1`

### 1.2 LLM 트래픽 전달 흐름
```
[클라이언트 앱] 
      | (1) OpenAI / Gemini API 요청 전송 (ai.fastly.app 경유)
      v
[Fastly Edge (AI Accelerator)]
      |
      |-- (2) 임계치 유사성 비교 (Semantic Vector Distance)
      |
      |---> [HIT] 에지 캐시 데이터 즉시 반환 (10~20ms)
      |
      +---> [MISS] ----------------------------------+
                                                     v
                                            [LLM 오리진 서버]
                                            - OpenAI / Gemini API
                                            - 결과 생성 후 반환 (700~1000ms)
```

---

## 2. 모니터링 및 캐싱 제어 HTTP 헤더

에뮬레이터 및 실운영 환경에서 AI 가속 동작을 제어하기 위해 전용 HTTP 헤더 규격을 주입합니다.

| 헤더 필드 명 (HTTP Header) | 설명 | 권장 설정값 / 예시 |
| :--- | :--- | :--- |
| **`Fastly-Key`** | AI Accelerator 서비스 인증을 위한 Fastly 토큰 (필수) | `fastly_token_...` |
| **`x-semantic-threshold`** | 질문 간 시맨틱 유사도 임계치 설정. 낮을수록 캐시 Hit율이 상승하나 답변 오차가 생길 수 있음 | `0.75` (기본값) |
| **`x-semantic-cache-key`** | 테넌트/사용자 단위로 캐시 공간을 물리 격리하기 위한 물리 키값 | `user-session-99` |
| **`x-fastly-ai-ttl`** | 생성된 캐시 데이터의 엣지 보존 시간 (Seconds 단위) | `86400` (24시간) |
| **`x-fastly-ai-provider`** | 캐싱할 대상 LLM 공급 플랫폼 명시 | `openai`, `gemini`, `anthropic` |
| **`x-fastly-ai-model`** | 타겟 LLM 원본 모델명 명시 | `gpt-4o`, `gemini-1.5-pro` |

---

## 3. Rust 로컬 시맨틱 캐싱 에뮬레이터 엔진

개발 환경 및 데모 샌드박스의 완벽함을 위해, 플랫폼 백엔드(Rust)에는 **자카드 유사도 분석 기반의 공유 메모리 캐시 엔진**이 탑재되어 있습니다.

### 3.1 자카드 어휘 유사도 알고리즘 (Jaccard Word-Similarity)
입력된 임의의 문장 $S_1$과 캐시 데이터베이스에 보관된 문장 $S_2$ 간의 어휘 분포 겹침 비율을 수식으로 계산합니다.

$$\text{Jaccard Similarity}(S_1, S_2) = \frac{|W(S_1) \cap W(S_2)|}{|W(S_1) \cup W(S_2)|}$$

* $W(S)$는 문장 $S$를 공백으로 나누고 알파벳/숫자만을 추출한 뒤, 소문자로 정규화한 고유 어휘 집합(HashSet)입니다.
* 일치율이 클라이언트가 전달한 `threshold` 값(예: `0.75`) 이상일 경우 캐시가 **HIT**된 것으로 간주합니다.

### 3.2 백엔드 스레드 안전 공유 메모리 구조
Rust Axum 비동기 스레드 풀 환경에서 다중 요청이 동일한 캐시 리포지토리에 안전하게 읽고 쓸 수 있도록 `Arc`와 `Mutex` 기반의 글로벌 컨텍스트 메모리를 운영합니다.

```rust
// D:\Projects\fastly-admin-platform\backend\src\client\fastly_client.rs 에서 선언
use std::sync::Arc;
use tokio::sync::Mutex;

#[derive(Clone, Serialize, Deserialize)]
pub struct CachedQuery {
    pub prompt: String,      // 원본 질문 텍스트
    pub response: String,    // LLM 생성 원본 응답 본문
    pub cache_key: String,   // 격리 테넌트 키
}

#[derive(Clone)]
pub struct FastlyClient {
    client: reqwest::Client,
    pub ai_cache: Arc<Mutex<Vec<CachedQuery>>>, // 공유 메모리 캐시 스토리지
}
```

### 3.3 에뮬레이션 지연 시간 (Latency Simulation)
* **HIT 판정 시**: 백엔드는 12~22ms 사이의 무작위 극소 지연을 주고 즉시 보관된 응답 결과를 반환합니다.
* **MISS 판정 시**: 백엔드는 650~800ms 사이의 인공 지연을 발생시켜 LLM의 문장 추론 및 네트워크 왕복 지연을 모사하고, 응답 데이터 생성 후 `ai_cache` 벡터 풀에 적재합니다.
