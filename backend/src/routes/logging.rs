use axum::{
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use crate::client::FastlyClient;
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize)]
pub struct CreateS3LoggingInput {
    name: String,
    bucket_name: String,
    access_key: String,
    secret_key: String,
    period: Option<u32>,
}

#[derive(Deserialize, Serialize)]
pub struct CreateDatadogLoggingInput {
    name: String,
    region: String,
    token: String,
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

pub async fn add_s3_logging(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
    Json(payload): Json<CreateS3LoggingInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.create_s3_logging(token, &id, version, &payload).await).await
}

pub async fn add_datadog_logging(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
    Json(payload): Json<CreateDatadogLoggingInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.create_datadog_logging(token, &id, version, &payload).await).await
}
