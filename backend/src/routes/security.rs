use axum::{
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use crate::client::FastlyClient;
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize)]
pub struct CreateRateLimiterInput {
    name: String,
    uri_dictionary_name: Option<String>,
    http_methods: Option<Vec<String>>,
    rps_limit: u32,
    window_size: u32,
}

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

pub async fn enable_service_waf(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.enable_waf(token, &id, version).await).await
}

pub async fn get_service_waf(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.get_waf_settings(token, &id, version).await).await
}

pub async fn create_rate_limiting_rule(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
    Json(payload): Json<CreateRateLimiterInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.create_rate_limiter(token, &id, version, &payload).await).await
}
