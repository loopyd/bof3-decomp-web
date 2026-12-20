FROM rust:1-bookworm@sha256:ee8a3230f0354f37138a93947f3e75893448215e160623e125340aa2da114b1d
RUN apt-get update && apt-get install -y --no-install-recommends gdb inotify-tools && rm -rf /var/lib/apt/lists/* && rustup component add rust-src rust-analyzer rustfmt
WORKDIR /app
ENV CARGO_HOME=/cache/cargo CARGO_TARGET_DIR=/cache/target HOME=/tmp
RUN mkdir -p /cache/cargo /cache/target && chown -R 1000:1000 /cache
COPY Cargo.toml Cargo.lock ./
COPY src ./src
USER 1000:1000
RUN cargo build --locked
ENV CARGO_NET_OFFLINE=true
COPY dev.sh ./
CMD ["sh", "dev.sh"]
