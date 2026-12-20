#!/bin/sh
set -eu
pid=''
stop() {
  if [ -n "$pid" ]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" || true
    pid=''
  fi
}
trap 'stop; exit' INT TERM
while :; do
  if cargo build --locked --offline; then
    "$CARGO_TARGET_DIR/debug/bof3-ipc" &
    pid=$!
  fi
  inotifywait -q -r --include '(\.rs|Cargo\.toml|Cargo\.lock)$' -e close_write,delete,moved_to,moved_from src Cargo.toml Cargo.lock
  stop
done
