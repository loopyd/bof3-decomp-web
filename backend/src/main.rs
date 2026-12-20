use bof3_ipc::{Query, query};
use std::path::Path;
use tiny_http::{Header, Method, Request, Response, Server};

fn header<'a>(request: &'a Request, key: &'static str) -> Option<&'a str> {
    request
        .headers()
        .iter()
        .find(|h| h.field.equiv(key))
        .map(|h| h.value.as_str())
}

fn handle(request: &mut Request) -> Result<Vec<u8>, (u16, &'static str)> {
    if request.method() == &Method::Get && request.url() == "/health" {
        return Ok(b"{\"ready\":true}".to_vec());
    }
    if request.method() != &Method::Post || request.url() != "/ipc" {
        return Err((404, "not_found"));
    }
    if header(request, "Origin") != Some("http://127.0.0.1:5173")
        || header(request, "Host") != Some("127.0.0.1:5173")
    {
        return Err((403, "forbidden"));
    }
    if header(request, "Content-Type") != Some("application/json")
        || !matches!(request.body_length(), Some(1..=4096))
    {
        return Err((400, "invalid_request"));
    }
    let query_request: Query =
        serde_json::from_reader(request.as_reader()).map_err(|_| (400, "invalid_request"))?;
    let reply = query(Path::new("/data"), query_request).map_err(|e| (422, e))?;
    serde_json::to_vec(&reply).map_err(|_| (500, "response_error"))
}

fn main() {
    let server = Server::http("0.0.0.0:8787").expect("IPC listener");
    eprintln!("Local IPC ready");
    for mut request in server.incoming_requests() {
        let (status, body) = match handle(&mut request) {
            Ok(data) => (200, data),
            Err((status, message)) => (status, format!("{{\"error\":\"{message}\"}}").into_bytes()),
        };
        let response = Response::from_data(body)
            .with_status_code(status)
            .with_header(Header::from_bytes("Content-Type", "application/json").unwrap())
            .with_header(Header::from_bytes("Cache-Control", "no-store").unwrap());
        if let Err(error) = request.respond(response) {
            eprintln!("IPC response failed: {error}");
        }
    }
}
