use axum::{
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use crate::client::FastlyClient;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct CreateCdnReq {
    name: String,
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

#[derive(Deserialize)]
pub struct UploadVclInput {
    name: String,
    content: String,
    main: bool,
}

#[derive(Deserialize)]
pub struct UpdateVclInput {
    content: String,
    main: bool,
}

#[derive(Deserialize)]
pub struct CreateSnippetInput {
    name: String,
    #[serde(rename = "type")]
    type_str: String,
    content: String,
    priority: u32,
    dynamic: bool,
}

#[derive(Deserialize)]
pub struct CreateDynSnippetInput {
    name: String,
    #[serde(rename = "type")]
    type_str: String,
    content: String,
    priority: u32,
}

#[derive(Deserialize)]
pub struct UpdateDynSnippetInput {
    content: String,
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

pub async fn list_cdn_services(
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
                    // Filter only VCL CDN services
                    let filtered: Vec<serde_json::Value> = services
                        .into_iter()
                        .filter(|s| s.get("type").and_then(|t| t.as_str()) == Some("vcl"))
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

pub async fn create_cdn_service(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Json(payload): Json<CreateCdnReq>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.create_service(token, &payload.name, "vcl").await).await
}

pub async fn clone_cdn_version(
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

pub async fn activate_cdn_version(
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

pub async fn list_cdn_domains(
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

pub async fn add_cdn_domain(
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

pub async fn delete_cdn_domain(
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

pub async fn list_cdn_backends(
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

pub async fn add_cdn_backend(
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

pub async fn delete_cdn_backend(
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

// --- VCL Files ---
pub async fn list_vcl_files(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.list_vcls(token, &id, version).await).await
}

pub async fn upload_vcl_file(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
    Json(payload): Json<UploadVclInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.upload_vcl(token, &id, version, &payload.name, &payload.content, payload.main).await).await
}

pub async fn update_vcl_file(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version, name)): Path<(String, u32, String)>,
    Json(payload): Json<UpdateVclInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.update_vcl(token, &id, version, &name, &payload.content, payload.main).await).await
}

pub async fn delete_vcl_file(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version, name)): Path<(String, u32, String)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.delete_vcl(token, &id, version, &name).await).await
}

// --- VCL Snippets (Version-locked) ---
pub async fn list_vcl_snippets(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.list_snippets(token, &id, version).await).await
}

pub async fn create_vcl_snippet(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
    Json(payload): Json<CreateSnippetInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.create_snippet(token, &id, version, &payload.name, &payload.type_str, &payload.content, payload.priority, payload.dynamic).await).await
}

pub async fn delete_vcl_snippet(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version, name)): Path<(String, u32, String)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.delete_snippet(token, &id, version, &name).await).await
}

// --- Dynamic VCL Snippets ---
pub async fn list_dynamic_vcl_snippets(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.list_dynamic_snippets(token, &id).await).await
}

pub async fn create_dynamic_vcl_snippet(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(payload): Json<CreateDynSnippetInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.create_dynamic_snippet(token, &id, &payload.name, &payload.type_str, &payload.content, payload.priority).await).await
}

pub async fn update_dynamic_vcl_snippet(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, name)): Path<(String, String)>,
    Json(payload): Json<UpdateDynSnippetInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.update_dynamic_snippet(token, &id, &name, &payload.content).await).await
}

pub async fn delete_dynamic_vcl_snippet(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, name)): Path<(String, String)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.delete_dynamic_snippet(token, &id, &name).await).await
}
