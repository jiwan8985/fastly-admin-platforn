use axum::{
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use crate::client::FastlyClient;
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize)]
pub struct CreateDictionaryInput {
    name: String,
}

#[derive(Deserialize, Serialize)]
pub struct UpdateItemsInput {
    items: Vec<serde_json::Value>,
}

#[derive(Deserialize, Serialize)]
pub struct CreateAclInput {
    name: String,
}

#[derive(Deserialize, Serialize)]
pub struct AddAclEntryInput {
    ip: String,
    subnet: Option<u8>,
    negated: bool,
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

// --- Dictionaries ---
pub async fn list_service_dictionaries(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.list_dictionaries(token, &id, version).await).await
}

pub async fn create_service_dictionary(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
    Json(payload): Json<CreateDictionaryInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.create_dictionary(token, &id, version, &payload.name).await).await
}

pub async fn list_service_dictionary_items(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, dict_id)): Path<(String, String)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.list_dictionary_items(token, &id, &dict_id).await).await
}

pub async fn update_service_dictionary_items(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, dict_id)): Path<(String, String)>,
    Json(payload): Json<UpdateItemsInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.update_dictionary_items(token, &id, &dict_id, &payload).await).await
}

// --- ACLs ---
pub async fn list_service_acls(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.list_acls(token, &id, version).await).await
}

pub async fn create_service_acl(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, version)): Path<(String, u32)>,
    Json(payload): Json<CreateAclInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.create_acl(token, &id, version, &payload.name).await).await
}

pub async fn list_service_acl_entries(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, acl_id)): Path<(String, String)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.list_acl_entries(token, &id, &acl_id).await).await
}

pub async fn add_service_acl_entry(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, acl_id)): Path<(String, String)>,
    Json(payload): Json<AddAclEntryInput>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.add_acl_entry(token, &id, &acl_id, &payload.ip, payload.subnet, payload.negated).await).await
}

pub async fn delete_service_acl_entry(
    State(client): State<FastlyClient>,
    headers: HeaderMap,
    Path((id, acl_id, entry_id)): Path<(String, String, String)>,
) -> Response {
    let token = match get_token(&headers) {
        Ok(t) => t,
        Err(e) => return e.into_response(),
    };
    handle_fastly_response(client.delete_acl_entry(token, &id, &acl_id, &entry_id).await).await
}
