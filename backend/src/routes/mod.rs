pub mod auth;
pub mod cdn;
pub mod compute;
pub mod image_optimizer;
pub mod ai_accelerator;
pub mod security;
pub mod edge_data;
pub mod logging;
pub mod purge;
pub mod stats;

use axum::{
    routing::{get, post, put, delete, patch},
    Router,
};
use crate::client::FastlyClient;

pub fn create_router(client: FastlyClient) -> Router {
    Router::new()
        // Auth
        .route("/api/auth/verify", get(auth::verify_token))
        
        // CDN (VCL Delivery) Product Routes
        .route("/api/cdn/services", get(cdn::list_cdn_services))
        .route("/api/cdn/services", post(cdn::create_cdn_service))
        .route("/api/cdn/services/:id/versions/:version/clone", post(cdn::clone_cdn_version))
        .route("/api/cdn/services/:id/versions/:version/activate", put(cdn::activate_cdn_version))
        .route("/api/cdn/services/:id/versions/:version/domains", get(cdn::list_cdn_domains))
        .route("/api/cdn/services/:id/versions/:version/domains", post(cdn::add_cdn_domain))
        .route("/api/cdn/services/:id/versions/:version/domains/:name", delete(cdn::delete_cdn_domain))
        .route("/api/cdn/services/:id/versions/:version/backends", get(cdn::list_cdn_backends))
        .route("/api/cdn/services/:id/versions/:version/backends", post(cdn::add_cdn_backend))
        .route("/api/cdn/services/:id/versions/:version/backends/:name", delete(cdn::delete_cdn_backend))
        
        // VCL Files
        .route("/api/cdn/services/:id/versions/:version/vcls", get(cdn::list_vcl_files))
        .route("/api/cdn/services/:id/versions/:version/vcls", post(cdn::upload_vcl_file))
        .route("/api/cdn/services/:id/versions/:version/vcls/:name", put(cdn::update_vcl_file))
        .route("/api/cdn/services/:id/versions/:version/vcls/:name", delete(cdn::delete_vcl_file))

        // VCL Snippets (Version-locked)
        .route("/api/cdn/services/:id/versions/:version/snippets", get(cdn::list_vcl_snippets))
        .route("/api/cdn/services/:id/versions/:version/snippets", post(cdn::create_vcl_snippet))
        .route("/api/cdn/services/:id/versions/:version/snippets/:name", delete(cdn::delete_vcl_snippet))

        // VCL Snippets (Dynamic)
        .route("/api/cdn/services/:id/dynamic-snippets", get(cdn::list_dynamic_vcl_snippets))
        .route("/api/cdn/services/:id/dynamic-snippets", post(cdn::create_dynamic_vcl_snippet))
        .route("/api/cdn/services/:id/dynamic-snippets/:name", put(cdn::update_dynamic_vcl_snippet))
        .route("/api/cdn/services/:id/dynamic-snippets/:name", delete(cdn::delete_dynamic_vcl_snippet))
        
        // Compute (WASM) Product Routes
        .route("/api/compute/services", get(compute::list_compute_services))
        .route("/api/compute/services", post(compute::create_compute_service))
        .route("/api/compute/services/:id/versions/:version/wasm", put(compute::upload_compute_wasm))
        .route("/api/compute/services/:id/versions/:version/clone", post(compute::clone_compute_version))
        .route("/api/compute/services/:id/versions/:version/activate", put(compute::activate_compute_version))
        .route("/api/compute/services/:id/versions/:version/domains", get(compute::list_compute_domains))
        .route("/api/compute/services/:id/versions/:version/domains", post(compute::add_compute_domain))
        .route("/api/compute/services/:id/versions/:version/domains/:name", delete(compute::delete_compute_domain))
        .route("/api/compute/services/:id/versions/:version/backends", get(compute::list_compute_backends))
        .route("/api/compute/services/:id/versions/:version/backends", post(compute::add_compute_backend))
        .route("/api/compute/services/:id/versions/:version/backends/:name", delete(compute::delete_compute_backend))
        
        // Image Optimizer (IO) Product Routes
        .route("/api/image-optimizer/services/:id/versions/:version", get(image_optimizer::get_io))
        .route("/api/image-optimizer/services/:id/versions/:version", post(image_optimizer::update_io))
        
        // AI Accelerator Product Routes
        .route("/api/ai-accelerator/status", get(ai_accelerator::check_ai_status))
        .route("/api/ai-accelerator/enable", put(ai_accelerator::enable_ai))
        .route("/api/ai-accelerator/disable", delete(ai_accelerator::disable_ai))
        .route("/api/ai-accelerator/playground/query", post(ai_accelerator::query_playground))
        
        // Security (Next-Gen WAF & Rate Limiting) Routes
        .route("/api/security/services/:id/versions/:version/waf", get(security::get_service_waf))
        .route("/api/security/services/:id/versions/:version/waf", post(security::enable_service_waf))
        .route("/api/security/services/:id/versions/:version/rate_limiter", post(security::create_rate_limiting_rule))
        
        // Edge Data (Dictionaries & ACLs) Routes
        .route("/api/edge-data/services/:id/versions/:version/dictionaries", get(edge_data::list_service_dictionaries))
        .route("/api/edge-data/services/:id/versions/:version/dictionaries", post(edge_data::create_service_dictionary))
        .route("/api/edge-data/services/:id/dictionaries/:dict_id/items", get(edge_data::list_service_dictionary_items))
        .route("/api/edge-data/services/:id/dictionaries/:dict_id/items", patch(edge_data::update_service_dictionary_items))
        .route("/api/edge-data/services/:id/versions/:version/acls", get(edge_data::list_service_acls))
        .route("/api/edge-data/services/:id/versions/:version/acls", post(edge_data::create_service_acl))
        .route("/api/edge-data/services/:id/acls/:acl_id/entries", get(edge_data::list_service_acl_entries))
        .route("/api/edge-data/services/:id/acls/:acl_id/entries", post(edge_data::add_service_acl_entry))
        .route("/api/edge-data/services/:id/acls/:acl_id/entries/:entry_id", delete(edge_data::delete_service_acl_entry))
        
        // Logging Destinations Routes
        .route("/api/logging/services/:id/versions/:version/s3", post(logging::add_s3_logging))
        .route("/api/logging/services/:id/versions/:version/datadog", post(logging::add_datadog_logging))
        
        // Purging Routes
        .route("/api/purge/services/:id/key/:key", post(purge::purge_service_key))
        .route("/api/purge/services/:id/all", post(purge::purge_service_all))
        
        // Observability Stats Routes
        .route("/api/stats/services/:id", get(stats::get_service_historical_stats))
        
        // State
        .with_state(client)
}
