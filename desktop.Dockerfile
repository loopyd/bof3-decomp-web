FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS ui
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.ts ./
COPY public/bof3-logo.webp public/
COPY src src/
ARG FEATURES=default
RUN VITE_DESKTOP_FEATURES=$FEATURES ./node_modules/.bin/vite build --mode desktop

FROM rust:1-bookworm@sha256:ee8a3230f0354f37138a93947f3e75893448215e160623e125340aa2da114b1d AS native
RUN apt-get -o Acquire::http::Pipeline-Depth=0 update && apt-get -o Acquire::http::Pipeline-Depth=0 -o Acquire::Retries=3 install -y --no-install-recommends libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev && rm -rf /var/lib/apt/lists/*
WORKDIR /app/src-tauri
COPY backend/Cargo.toml ../backend/
COPY backend/src ../backend/src/
COPY src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/build.rs src-tauri/tauri.conf.json ./
COPY src-tauri/src src/
COPY src-tauri/icons/icon.png icons/
COPY --from=ui /app/dist ../dist/
ARG FEATURES=default
RUN --mount=type=cache,target=/usr/local/cargo/registry --mount=type=cache,target=/app/src-tauri/target CARGO_PROFILE_DEV_DEBUG=0 cargo build --locked -j 6 --features "$FEATURES" && cp target/debug/bof3-desktop /usr/local/bin/

FROM debian:bookworm-slim
RUN apt-get -o Acquire::http::Pipeline-Depth=0 update && apt-get -o Acquire::http::Pipeline-Depth=0 -o Acquire::Retries=3 install -y --no-install-recommends libwebkit2gtk-4.1-0 libgtk-3-0 xvfb xauth dbus-x11 fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
COPY --from=native /usr/local/bin/bof3-desktop /usr/local/bin/
RUN useradd --uid 1000 --no-create-home --shell /usr/sbin/nologin desktop
USER desktop
ENV HOME=/tmp WEBKIT_DISABLE_DMABUF_RENDERER=1
CMD ["dbus-run-session", "--", "xvfb-run", "-a", "bof3-desktop"]
