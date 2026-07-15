use reqwest::{header::{HeaderMap, HeaderValue}, Client, Response};
use serde::Serialize;

use std::sync::Arc;
use tokio::sync::Mutex;

#[derive(Clone, Serialize, serde::Deserialize)]
pub struct CachedQuery {
    pub prompt: String,
    pub response: String,
    pub cache_key: String,
}

#[derive(Clone)]
pub struct FastlyClient {
    client: Client,
    pub ai_cache: Arc<Mutex<Vec<CachedQuery>>>,
}

impl FastlyClient {
    pub fn new() -> Self {
        Self {
            client: Client::new(),
            ai_cache: Arc::new(Mutex::new(Vec::new())),
        }
    }

    async fn send_request<T: Serialize>(
        &self,
        method: reqwest::Method,
        path: &str,
        token: &str,
        body: Option<&T>,
    ) -> Result<Response, reqwest::Error> {
        let url = format!("https://api.fastly.com{}", path);
        let mut headers = HeaderMap::new();
        
        if let Ok(val) = HeaderValue::from_str(token) {
            headers.insert("Fastly-Key", val);
        }
        headers.insert("Accept", HeaderValue::from_static("application/json"));
        headers.insert("User-Agent", HeaderValue::from_static("fastly-admin-platform/0.1.0"));

        let mut req = self.client.request(method, &url).headers(headers);
        if let Some(b) = body {
            req = req.json(b);
        }
        
        req.send().await
    }

    // --- Authentication ---
    pub async fn get_current_customer(&self, token: &str) -> Result<Response, reqwest::Error> {
        self.send_request::<()>(reqwest::Method::GET, "/current_customer", token, None).await
    }

    // --- Services & Versions ---
    pub async fn get_services(&self, token: &str) -> Result<Response, reqwest::Error> {
        self.send_request::<()>(reqwest::Method::GET, "/service", token, None).await
    }

    pub async fn create_service(&self, token: &str, name: &str, service_type: &str) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct CreateServiceReq<'a> {
            name: &'a str,
            #[serde(rename = "type")]
            service_type: &'a str,
        }
        let body = CreateServiceReq { name, service_type };
        self.send_request(reqwest::Method::POST, "/service", token, Some(&body)).await
    }

    pub async fn clone_version(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/clone", service_id, version);
        self.send_request::<()>(reqwest::Method::POST, &path, token, None).await
    }

    pub async fn activate_version(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/activate", service_id, version);
        self.send_request::<()>(reqwest::Method::PUT, &path, token, None).await
    }

    // --- Compute (WASM) Upload ---
    pub async fn upload_wasm_package(&self, token: &str, service_id: &str, version: u32, package_bytes: Vec<u8>) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/wasm_package", service_id, version);
        let url = format!("https://api.fastly.com{}", path);
        let mut headers = HeaderMap::new();
        
        if let Ok(val) = HeaderValue::from_str(token) {
            headers.insert("Fastly-Key", val);
        }
        headers.insert("Content-Type", HeaderValue::from_static("application/octet-stream"));
        headers.insert("Accept", HeaderValue::from_static("application/json"));
        headers.insert("User-Agent", HeaderValue::from_static("fastly-admin-platform/0.1.0"));

        self.client.put(&url).headers(headers).body(package_bytes).send().await
    }

    // --- Domains ---
    pub async fn list_domains(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/domain", service_id, version);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn add_domain(&self, token: &str, service_id: &str, version: u32, name: &str) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct DomainBody<'a> {
            name: &'a str,
        }
        let path = format!("/service/{}/version/{}/domain", service_id, version);
        let body = DomainBody { name };
        self.send_request(reqwest::Method::POST, &path, token, Some(&body)).await
    }

    pub async fn delete_domain(&self, token: &str, service_id: &str, version: u32, name: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/domain/{}", service_id, version, name);
        self.send_request::<()>(reqwest::Method::DELETE, &path, token, None).await
    }

    // --- Backends (Origins) ---
    pub async fn list_backends(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/backend", service_id, version);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn add_backend(&self, token: &str, service_id: &str, version: u32, name: &str, address: &str, port: u16) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct BackendBody<'a> {
            name: &'a str,
            address: &'a str,
            port: u16,
        }
        let path = format!("/service/{}/version/{}/backend", service_id, version);
        let body = BackendBody { name, address, port };
        self.send_request(reqwest::Method::POST, &path, token, Some(&body)).await
    }

    pub async fn delete_backend(&self, token: &str, service_id: &str, version: u32, name: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/backend/{}", service_id, version, name);
        self.send_request::<()>(reqwest::Method::DELETE, &path, token, None).await
    }

    // --- AI Accelerator ---
    pub async fn enable_ai_accelerator(&self, token: &str) -> Result<Response, reqwest::Error> {
        self.send_request::<()>(reqwest::Method::PUT, "/enabled-products/v1/ai_accelerator", token, None).await
    }

    pub async fn disable_ai_accelerator(&self, token: &str) -> Result<Response, reqwest::Error> {
        self.send_request::<()>(reqwest::Method::DELETE, "/enabled-products/v1/ai_accelerator", token, None).await
    }

    pub async fn get_ai_accelerator_status(&self, token: &str) -> Result<Response, reqwest::Error> {
        self.send_request::<()>(reqwest::Method::GET, "/enabled-products/v1/ai_accelerator", token, None).await
    }

    // --- Image Optimizer (IO) ---
    pub async fn get_io_settings(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/io_settings", service_id, version);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn update_io_settings<T: Serialize>(&self, token: &str, service_id: &str, version: u32, settings: &T) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/io_settings", service_id, version);
        self.send_request(reqwest::Method::POST, &path, token, Some(settings)).await
    }

    // --- Next-Gen WAF & Rate Limiting ---
    pub async fn enable_waf(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/waf", service_id, version);
        self.send_request::<()>(reqwest::Method::POST, &path, token, None).await
    }

    pub async fn get_waf_settings(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/waf", service_id, version);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn create_rate_limiter<T: Serialize>(&self, token: &str, service_id: &str, version: u32, payload: &T) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/rate_limiter", service_id, version);
        self.send_request(reqwest::Method::POST, &path, token, Some(payload)).await
    }

    // --- Purge ---
    pub async fn purge_key(&self, token: &str, service_id: &str, key: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/purge/{}", service_id, key);
        self.send_request::<()>(reqwest::Method::POST, &path, token, None).await
    }

    pub async fn purge_all(&self, token: &str, service_id: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/purge_all", service_id);
        self.send_request::<()>(reqwest::Method::POST, &path, token, None).await
    }

    // --- Edge Dictionaries ---
    pub async fn list_dictionaries(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/dictionary", service_id, version);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn create_dictionary(&self, token: &str, service_id: &str, version: u32, name: &str) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct DictBody<'a> {
            name: &'a str,
        }
        let path = format!("/service/{}/version/{}/dictionary", service_id, version);
        let body = DictBody { name };
        self.send_request(reqwest::Method::POST, &path, token, Some(&body)).await
    }

    pub async fn list_dictionary_items(&self, token: &str, service_id: &str, dictionary_id: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/dictionary/{}/items", service_id, dictionary_id);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn update_dictionary_items<T: Serialize>(&self, token: &str, service_id: &str, dictionary_id: &str, payload: &T) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/dictionary/{}/items", service_id, dictionary_id);
        self.send_request(reqwest::Method::PATCH, &path, token, Some(payload)).await
    }

    // --- IP Access Control Lists (ACLs) ---
    pub async fn list_acls(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/acl", service_id, version);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn create_acl(&self, token: &str, service_id: &str, version: u32, name: &str) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct AclBody<'a> {
            name: &'a str,
        }
        let path = format!("/service/{}/version/{}/acl", service_id, version);
        let body = AclBody { name };
        self.send_request(reqwest::Method::POST, &path, token, Some(&body)).await
    }

    pub async fn list_acl_entries(&self, token: &str, service_id: &str, acl_id: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/acl/{}/entries", service_id, acl_id);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn add_acl_entry(&self, token: &str, service_id: &str, acl_id: &str, ip: &str, subnet: Option<u8>, negated: bool) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct AclEntryBody<'a> {
            ip: &'a str,
            subnet: Option<u8>,
            negated: &'a str, // "0" or "1" for Fastly API
        }
        let negated_str = if negated { "1" } else { "0" };
        let path = format!("/service/{}/acl/{}/entry", service_id, acl_id);
        let body = AclEntryBody { ip, subnet, negated: negated_str };
        self.send_request(reqwest::Method::POST, &path, token, Some(&body)).await
    }

    pub async fn delete_acl_entry(&self, token: &str, service_id: &str, acl_id: &str, entry_id: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/acl/{}/entry/{}", service_id, acl_id, entry_id);
        self.send_request::<()>(reqwest::Method::DELETE, &path, token, None).await
    }

    // --- VCL Files ---
    pub async fn list_vcls(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/vcl", service_id, version);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn upload_vcl(&self, token: &str, service_id: &str, version: u32, name: &str, content: &str, main: bool) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct VclBody<'a> {
            name: &'a str,
            content: &'a str,
            main: bool,
        }
        let path = format!("/service/{}/version/{}/vcl", service_id, version);
        let body = VclBody { name, content, main };
        self.send_request(reqwest::Method::POST, &path, token, Some(&body)).await
    }

    pub async fn update_vcl(&self, token: &str, service_id: &str, version: u32, name: &str, content: &str, main: bool) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct UpdateVclBody<'a> {
            content: &'a str,
            main: bool,
        }
        let path = format!("/service/{}/version/{}/vcl/{}", service_id, version, name);
        let body = UpdateVclBody { content, main };
        self.send_request(reqwest::Method::PUT, &path, token, Some(&body)).await
    }

    pub async fn delete_vcl(&self, token: &str, service_id: &str, version: u32, name: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/vcl/{}", service_id, version, name);
        self.send_request::<()>(reqwest::Method::DELETE, &path, token, None).await
    }

    // --- VCL Snippets (Version-locked) ---
    pub async fn list_snippets(&self, token: &str, service_id: &str, version: u32) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/snippet", service_id, version);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn create_snippet(&self, token: &str, service_id: &str, version: u32, name: &str, type_str: &str, content: &str, priority: u32, dynamic: bool) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct SnippetBody<'a> {
            name: &'a str,
            #[serde(rename = "type")]
            type_str: &'a str,
            content: &'a str,
            priority: u32,
            dynamic: &'a str, // "0" or "1"
        }
        let dynamic_str = if dynamic { "1" } else { "0" };
        let path = format!("/service/{}/version/{}/snippet", service_id, version);
        let body = SnippetBody { name, type_str, content, priority, dynamic: dynamic_str };
        self.send_request(reqwest::Method::POST, &path, token, Some(&body)).await
    }

    pub async fn delete_snippet(&self, token: &str, service_id: &str, version: u32, name: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/snippet/{}", service_id, version, name);
        self.send_request::<()>(reqwest::Method::DELETE, &path, token, None).await
    }

    // --- Dynamic VCL Snippets ---
    pub async fn list_dynamic_snippets(&self, token: &str, service_id: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/snippet", service_id);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }

    pub async fn create_dynamic_snippet(&self, token: &str, service_id: &str, name: &str, type_str: &str, content: &str, priority: u32) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct DynSnippetBody<'a> {
            name: &'a str,
            #[serde(rename = "type")]
            type_str: &'a str,
            content: &'a str,
            priority: u32,
            dynamic: &'a str,
        }
        let path = format!("/service/{}/snippet", service_id);
        let body = DynSnippetBody { name, type_str, content, priority, dynamic: "1" };
        self.send_request(reqwest::Method::POST, &path, token, Some(&body)).await
    }

    pub async fn update_dynamic_snippet(&self, token: &str, service_id: &str, name: &str, content: &str) -> Result<Response, reqwest::Error> {
        #[derive(Serialize)]
        struct UpdateDynSnippetBody<'a> {
            content: &'a str,
        }
        let path = format!("/service/{}/snippet/{}", service_id, name);
        let body = UpdateDynSnippetBody { content };
        self.send_request(reqwest::Method::PUT, &path, token, Some(&body)).await
    }

    pub async fn delete_dynamic_snippet(&self, token: &str, service_id: &str, name: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/snippet/{}", service_id, name);
        self.send_request::<()>(reqwest::Method::DELETE, &path, token, None).await
    }

    // --- Log Streaming ---
    pub async fn create_s3_logging<T: Serialize>(&self, token: &str, service_id: &str, version: u32, payload: &T) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/logging/s3", service_id, version);
        self.send_request(reqwest::Method::POST, &path, token, Some(payload)).await
    }

    pub async fn create_datadog_logging<T: Serialize>(&self, token: &str, service_id: &str, version: u32, payload: &T) -> Result<Response, reqwest::Error> {
        let path = format!("/service/{}/version/{}/logging/datadog", service_id, version);
        self.send_request(reqwest::Method::POST, &path, token, Some(payload)).await
    }

    // --- Stats ---
    pub async fn get_historical_stats(&self, token: &str, service_id: &str) -> Result<Response, reqwest::Error> {
        let path = format!("/stats/service/{}", service_id);
        self.send_request::<()>(reqwest::Method::GET, &path, token, None).await
    }
}
