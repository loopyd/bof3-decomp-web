use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::Path;

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Channel {
    Status,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Query {
    pub version: u8,
    pub channel: Channel,
}

#[derive(Serialize)]
pub struct Reply {
    version: u8,
    channel: Channel,
    data: Value,
}

pub fn query(directory: &Path, request: Query) -> Result<Reply, &'static str> {
    if request.version != 1 {
        return Err("unsupported_version");
    }
    let (name, schema) = match request.channel {
        Channel::Status => ("status.json", "bof3.decomp-status/v3"),
    };
    let path = directory.join(name);
    let metadata = path.symlink_metadata().map_err(|_| "unavailable")?;
    if !metadata.is_file() || metadata.len() > 32 * 1024 * 1024 {
        return Err("invalid_input");
    }
    let bytes = std::fs::read(path).map_err(|_| "unavailable")?;
    let data: Value = serde_json::from_slice(&bytes).map_err(|_| "invalid_input")?;
    if data["schema"] != schema || data["targets"].as_array().is_none_or(Vec::is_empty) {
        return Err("invalid_input");
    }
    Ok(Reply {
        version: request.version,
        channel: request.channel,
        data,
    })
}
