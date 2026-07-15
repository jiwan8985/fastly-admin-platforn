use axum::{
    extract::State,
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use crate::client::FastlyClient;

pub async fn verify_token(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
) -> Response {
    let Some(token_val) = headers.get("Fastly-Key") else {
        return (StatusCode::BAD_REQUEST, "Missing Fastly-Key header").into_response();
    };

    let Ok(token) = token_val.to_str() else {
        return (StatusCode::BAD_REQUEST, "Invalid header value encoding").into_response();
    };

    if token == "demo_mode_token" || token.starts_with("demo_") {
        return (StatusCode::OK, Json(serde_json::json!({
            "name": "Demo Organization",
            "id": "demo_customer_id"
        }))).into_response();
    }

    match client.get_current_customer(token).await {
        Ok(resp) => {
            let status = StatusCode::from_u16(resp.status().as_u16()).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
            if resp.status().is_success() {
                if let Ok(json_body) = resp.json::<serde_json::Value>().await {
                    (status, Json(json_body)).into_response()
                } else {
                    (StatusCode::INTERNAL_SERVER_ERROR, "Failed to parse Fastly response").into_response()
                }
            } else {
                (status, "Fastly token verification failed").into_response()
            }
        }
        Err(err) => (StatusCode::INTERNAL_SERVER_ERROR, format!("HTTP request error: {}", err)).into_response(),
    }
}
