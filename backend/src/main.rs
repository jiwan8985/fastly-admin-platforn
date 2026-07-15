mod client;
mod routes;

use axum::http::{HeaderName, Method};
use client::FastlyClient;
use routes::create_router;
use std::net::SocketAddr;
use tower_http::cors::{Any, CorsLayer};

#[tokio::main]
async fn main() {
    // Initialize Fastly Client
    let client = FastlyClient::new();

    // CORS setup
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(vec![Method::GET, Method::POST, Method::PUT, Method::DELETE, Method::OPTIONS])
        .allow_headers(vec![
            HeaderName::from_static("content-type"),
            HeaderName::from_static("fastly-key"),
        ]);

    // Create App Router
    let app = create_router(client).layer(cors);

    // Bind Address
    let addr = SocketAddr::from(([127, 0, 0, 1], 3001));
    println!("Listening on {}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
