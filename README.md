# BOF3 website

The parent repository pins this project at `web/site`. Use Linux and Docker Compose v2 or later. Run the following commands in the website checkout. No host Node.js or Rust installation is required.

## Local development

First build the parent’s public site data with `node web/pages.mjs build` from the parent root, or set `BOF3_DATA` to an absolute directory containing reviewed `status.json` and `api.json` from the same build. Mount only a dedicated export directory, never your home directory or original game media. The default is `../../out/pages/site`.

```sh
docker compose build
docker compose up -d --wait
docker compose logs -f frontend backend
```

Open `http://127.0.0.1:5173/`. The hostname matters: the backend checks both the request origin and host. The frontend forwards only `/ipc` to Rust on the private Docker network. The backend publishes no port. The frontend's host port binds to IPv4 loopback only. Do not forward it through a tunnel or editor sharing service.

For a standalone browser session, run `VITE_TRANSPORT=static docker compose up -d --wait frontend`. For Rust only, run `docker compose up -d --wait backend` and check `docker compose exec backend curl -fsS http://127.0.0.1:8787/health`. Run `docker compose up -d --wait` to restore both services.

Edit `src/` for Vue hot reload and `backend/src/` for incremental Rust builds. Rust restarts after a successful build; follow the logs if it fails. Dependencies are acquired during image builds, not server startup. Cargo uses offline mode and named registry and target volumes. Run `docker compose down` to stop and retain caches. After lockfile changes, reset **this project's caches** with `docker compose down -v`, then run `docker compose up --build -d --wait`. The reset discards cached builds, not mounted sources.

For production checks, run `docker build --target build -t bof3-web:build .`. It runs ESLint, Vue TypeScript checks and Vite. The parent supplies the public data files during publication.

## Desktop IPC

Build the Linux desktop runtime from this checkout. The image includes GTK, WebKitGTK and a virtual display. The `smoke` feature invokes the actual Tauri commands in the webview, checks both catalogs in Vue and exits. It does not need a host display, host IPC sockets or network access.

```sh
docker build -f desktop.Dockerfile --build-arg FEATURES=smoke -t bof3-desktop:smoke .
docker run --rm --init --network none --read-only --tmpfs /tmp:rw,nosuid,size=256m --cap-drop ALL --security-opt no-new-privileges -v "${BOF3_DATA:-$(realpath ../../out/pages/site)}:/data:ro" bof3-desktop:smoke
```

Without the smoke feature, the desktop process stays open. This container uses Xvfb for local validation, not an interactive remote desktop. The webview uses Tauri JS `invoke`, the browser development server uses same-origin POST `/ipc`, and the static build fetches relative JSON files. The Rust service accepts only version 1 `status` and `api` requests. The latter must carry the revision from `status`. Refresh both files together and recreate the containers after replacing mounted files.

## Container debugging

Attach your editor to the running backend and open `/app`. Map local `backend/src` to `/app/src`. Use `docker compose exec -T backend rust-analyzer` for a stdio language-server connection. For Vue, map local `src` to `/app/src` in the frontend and use `docker compose exec -T frontend ./node_modules/.bin/vue-language-server --stdio` with TypeScript from `/app/node_modules/typescript/lib`. Use the local browser's developer tools and Vite source maps for breakpoints in `.vue` files.

For a Rust breakpoint, first let the normal backend finish compiling the mounted sources. Switch only the backend to the debug override. It runs the built binary directly, without the file watcher. The debugger and process run as container root with only `SYS_PTRACE` added and no debugger port.

```sh
docker compose -f compose.yaml -f compose.debug.yaml up -d --wait backend
docker compose exec backend sh -c 'gdb -q -nx -p "$(pgrep -x bof3-ipc)"'
```

In GDB, enter `break bof3_ipc::query`, then `continue`. Reload the local page using the IPC transport. Inspect `print request.version` and `print request.channel`. Use `disable 1`, `continue`, then Ctrl+C, `detach` and `quit`. Restore the ordinary non-root service with `docker compose up -d --wait backend`. No local debugger or language-server endpoint belongs in the deployed bundle.
