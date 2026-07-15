use axum::{
    extract::State,
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use crate::client::FastlyClient;

fn get_token(headers: &HeaderMap) -> Result<&str, (StatusCode, &'static str)> {
    let Some(token_val) = headers.get("Fastly-Key") else {
        return Err((StatusCode::BAD_REQUEST, "Missing Fastly-Key header"));
    };
    let Ok(token) = token_val.to_str() else {
        return Err((StatusCode::BAD_REQUEST, "Invalid header value encoding"));
    };
    Ok(token)
}

async fn handle_fastly_response(resp_result: Result<reqwest::Response, reqwest::Error>) -> Response {
    match resp_result {
        Ok(resp) => {
            let status = StatusCode::from_u16(resp.status().as_u16()).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
            if resp.status().is_success() {
                if let Ok(json_body) = resp.json::<serde_json::Value>().await {
                    (status, Json(json_body)).into_response()
                } else {
                    (status, "Operation succeeded").into_response()
                }
            } else {
                let err_text = resp.text().await.unwrap_or_else(|_| "Unknown error from Fastly".to_string());
                (status, err_text).into_response()
            }
        }
        Err(err) => (StatusCode::INTERNAL_SERVER_ERROR, format!("HTTP gateway error: {}", err)).into_response(),
    }
}

pub async fn check_ai_status(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    if token == "demo_mode_token" || token.starts_with("demo_") {
        return (StatusCode::OK, Json(serde_json::json!({
            "product": {
                "id": "ai_accelerator",
                "status": "active"
            }
        }))).into_response();
    }
    handle_fastly_response(client.get_ai_accelerator_status(token).await).await
}

pub async fn enable_ai(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    if token == "demo_mode_token" || token.starts_with("demo_") {
        return (StatusCode::OK, Json(serde_json::json!({
            "product": {
                "id": "ai_accelerator",
                "status": "active"
            }
        }))).into_response();
    }
    handle_fastly_response(client.enable_ai_accelerator(token).await).await
}

pub async fn disable_ai(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    if token == "demo_mode_token" || token.starts_with("demo_") {
        return (StatusCode::OK, Json(serde_json::json!({
            "product": {
                "id": "ai_accelerator",
                "status": "inactive"
            }
        }))).into_response();
    }
    handle_fastly_response(client.disable_ai_accelerator(token).await).await
}

#[derive(serde::Deserialize)]
pub struct PlaygroundQueryInput {
    prompt: String,
    provider: String,
    model: String,
    threshold: f32,
    cache_key: String,
}

#[derive(serde::Serialize)]
pub struct PlaygroundQueryResponse {
    hit: bool,
    similarity: f32,
    matched_prompt: Option<String>,
    response: String,
    latency: u64,
}

fn calculate_jaccard_similarity(s1: &str, s2: &str) -> f32 {
    let w1: std::collections::HashSet<String> = s1.to_lowercase()
        .split_whitespace()
        .map(|w| w.trim_matches(|c: char| !c.is_alphanumeric()).to_string())
        .filter(|w| !w.is_empty())
        .collect();
    let w2: std::collections::HashSet<String> = s2.to_lowercase()
        .split_whitespace()
        .map(|w| w.trim_matches(|c: char| !c.is_alphanumeric()).to_string())
        .filter(|w| !w.is_empty())
        .collect();
    
    if w1.is_empty() && w2.is_empty() {
        return 1.0;
    }
    
    let intersection = w1.intersection(&w2).count() as f32;
    let union = w1.union(&w2).count() as f32;
    intersection / union
}

pub async fn query_playground(
    State(client): State<FastlyClient>,
    Json(payload): Json<PlaygroundQueryInput>,
) -> Response {
    let mut cache = client.ai_cache.lock().await;
    let clean_prompt = payload.prompt.trim();

    // Search for semantically similar prompt in the cache
    let mut best_similarity = 0.0;
    let mut best_match: Option<crate::client::CachedQuery> = None;

    for item in cache.iter() {
        if item.cache_key == payload.cache_key {
            let sim = calculate_jaccard_similarity(clean_prompt, &item.prompt);
            if sim > best_similarity {
                best_similarity = sim;
                best_match = Some(item.clone());
            }
        }
    }

    if best_similarity >= payload.threshold && best_match.is_some() {
        // HIT
        let matched = best_match.unwrap();
        let elapsed = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_micros();
        let latency = (elapsed % 10 + 12) as u64; // 12-22ms
        
        let cleaned_cached_resp = matched.response.replace("[Edge Cache MISS]\n\n", "");
        let hit_response = format!(
            "[Edge Cache HIT] (유사도 부합: \"{}\" - 일치율: {:.1}%)\n\n{}",
            matched.prompt,
            best_similarity * 100.0,
            cleaned_cached_resp
        );

        (StatusCode::OK, Json(PlaygroundQueryResponse {
            hit: true,
            similarity: best_similarity,
            matched_prompt: Some(matched.prompt),
            response: hit_response,
            latency,
        })).into_response()
    } else {
        // MISS
        let elapsed = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_micros();
        let latency = (elapsed % 150 + 650) as u64; // 650-800ms
        let base_response = format!(
            "[Edge Cache MISS]\n\nFastly AI Accelerator 모의 응답: 백엔드 LLM 오리진 모델({}: {})을 직접 호출하여 처리되었습니다. 이 원본 생성 응답은 {}ms의 지연 시간과 토큰 비용이 부과되었습니다. 차후 유사한 의미의 질문이 발생할 시 Edge 단에서 즉각 반환됩니다.",
            payload.provider.to_uppercase(),
            payload.model,
            latency
        );

        // Store in cache
        let new_cached = crate::client::CachedQuery {
            prompt: clean_prompt.to_string(),
            response: base_response.clone(),
            cache_key: payload.cache_key.clone(),
        };
        cache.push(new_cached);

        (StatusCode::OK, Json(PlaygroundQueryResponse {
            hit: false,
            similarity: best_similarity,
            matched_prompt: None,
            response: base_response,
            latency,
        })).into_response()
    }
}
