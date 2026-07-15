use axum::{
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use crate::client::FastlyClient;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct CreateComputeReq {
    name: String,
}

#[derive(Deserialize)]
pub struct WasmUploadInput {
    package_base64: String,
}

#[derive(Deserialize)]
pub struct DomainInput {
    name: String,
}

#[derive(Deserialize)]
pub struct BackendInput {
    name: String,
    address: String,
    port: u16,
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

pub async fn list_compute_services(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    
    match client.get_services(token).await {
        Ok(resp) => {
            if resp.status().is_success() {
                if let Ok(services) = resp.json::<Vec<serde_json::Value>>().await {
                    // Filter only Compute WASM services
                    let filtered: Vec<serde_json::Value> = services
                        .into_iter()
                        .filter(|s| s.get("type").and_then(|t| t.as_str()) == Some("wasm"))
                        .collect();
                    (StatusCode::OK, Json(filtered)).into_response()
                } else {
                    (StatusCode::INTERNAL_SERVER_ERROR, "Invalid JSON from Fastly").into_response()
                }
            } else {
                let err_text = resp.text().await.unwrap_or_else(|_| "Unknown error".to_string());
                (StatusCode::BAD_GATEWAY, err_text).into_response()
            }
        }
        Err(err) => (StatusCode::INTERNAL_SERVER_ERROR, format!("Gateway error: {}", err)).into_response(),
    }
}

pub async fn create_compute_service(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Json(payload): Json<CreateComputeReq>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.create_service(token, &payload.name, "wasm").await).await
}

pub async fn upload_compute_wasm(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
    Json(payload): Json<WasmUploadInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    let bytes = match base64::Engine::decode(&base64::engine::general_purpose::STANDARD, &payload.package_base64) {
        Ok(b) => b,
        Err(_) => return (StatusCode::BAD_REQUEST, "Invalid base64 payload").into_response(),
    };
    handle_fastly_response(client.upload_wasm_package(token, &id, version, bytes).await).await
}

pub async fn clone_compute_version(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.clone_version(token, &id, version).await).await
}

pub async fn activate_compute_version(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.activate_version(token, &id, version).await).await
}

pub async fn list_compute_domains(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.list_domains(token, &id, version).await).await
}

pub async fn add_compute_domain(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
    Json(payload): Json<DomainInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.add_domain(token, &id, version, &payload.name).await).await
}

pub async fn delete_compute_domain(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version, name)): Path<(String, u32, String)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.delete_domain(token, &id, version, &name).await).await
}

pub async fn list_compute_backends(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.list_backends(token, &id, version).await).await
}

pub async fn add_compute_backend(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
    Json(payload): Json<BackendInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.add_backend(token, &id, version, &payload.name, &payload.address, payload.port).await).await
}

pub async fn delete_compute_backend(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version, name)): Path<(String, u32, String)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.delete_backend(token, &id, version, &name).await).await
}
