#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

PID_FILE=".plume-dev.pid"
LOG_FILE=".plume-dev.log"
WEB_PORT=5173
SERVER_PORT=43210

CMD="${1:-start}"

usage() {
  cat <<EOF
Usage: ./start.sh [command]

Commands:
  start      Start Plume (default; no-op if already running)
  stop       Stop running Plume processes
  restart    Stop then start
  status     Show whether web/server are running
  help       Show this message
EOF
}

server_ok() {
  curl -fsS --max-time 2 "http://127.0.0.1:${SERVER_PORT}/api/health" >/dev/null 2>&1
}

web_ok() {
  curl -fsSI --max-time 2 "http://127.0.0.1:${WEB_PORT}/" >/dev/null 2>&1
}

pids_on_port() {
  local port="$1"
  if command -v lsof >/dev/null 2>&1; then
    lsof -ti tcp:"$port" -sTCP:LISTEN 2>/dev/null || true
  elif command -v ss >/dev/null 2>&1; then
    ss -lptn "sport = :$port" 2>/dev/null | awk -F'pid=' 'NR>1 {split($2,a,","); print a[1]}' | sort -u
  elif command -v fuser >/dev/null 2>&1; then
    fuser -n tcp "$port" 2>/dev/null | tr -s ' ' '\n' | grep -E '^[0-9]+$' || true
  fi
}

kill_tree() {
  local pid="$1"
  [ -z "$pid" ] && return 0
  kill -- "-$pid" 2>/dev/null || kill "$pid" 2>/dev/null || true
}

stop_plume() {
  local stopped=0

  if [ -f "$PID_FILE" ]; then
    local stored
    stored="$(cat "$PID_FILE" 2>/dev/null || true)"
    if [ -n "$stored" ] && kill -0 "$stored" 2>/dev/null; then
      echo "Stopping Plume (pid $stored from $PID_FILE)..."
      kill_tree "$stored"
      stopped=1
    fi
    rm -f "$PID_FILE"
  fi

  for port in "$SERVER_PORT" "$WEB_PORT"; do
    local pids
    pids="$(pids_on_port "$port")"
    if [ -n "$pids" ]; then
      echo "Stopping process(es) on port $port: $pids"
      for p in $pids; do kill "$p" 2>/dev/null || true; done
      stopped=1
    fi
  done

  if [ "$stopped" -eq 1 ]; then
    sleep 1
    for port in "$SERVER_PORT" "$WEB_PORT"; do
      local pids
      pids="$(pids_on_port "$port")"
      if [ -n "$pids" ]; then
        echo "Force-killing on port $port: $pids"
        for p in $pids; do kill -9 "$p" 2>/dev/null || true; done
      fi
    done
  fi

  if server_ok || web_ok; then
    echo "Warning: services still responding after stop attempt."
    return 1
  fi
  echo "Plume stopped."
}

show_status() {
  if web_ok; then echo "Web:    running on http://127.0.0.1:${WEB_PORT}/"; else echo "Web:    not running"; fi
  if server_ok; then echo "Server: running on http://127.0.0.1:${SERVER_PORT}/"; else echo "Server: not running"; fi
}

case "$CMD" in
  help|-h|--help)
    usage
    exit 0
    ;;
  status)
    show_status
    exit 0
    ;;
  stop)
    stop_plume
    exit 0
    ;;
  restart)
    stop_plume || true
    ;;
  start|"")
    ;;
  *)
    echo "Unknown command: $CMD"
    usage
    exit 1
    ;;
esac

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required. Install Node.js 22+ first."
  exit 1
fi

if ! command -v corepack >/dev/null 2>&1; then
  echo "Corepack is required. It is bundled with recent Node.js releases."
  exit 1
fi

echo "Enabling Corepack..."
corepack enable

if ! command -v pnpm >/dev/null 2>&1; then
  echo "Preparing pnpm with Corepack..."
  corepack prepare pnpm@9.15.4 --activate
fi

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  pnpm install
else
  echo "Dependencies found. Skipping install."
fi

if [ -z "${PLUME_PROXY_BASE:-}" ] && [ -n "${VC_PREFIX:-}" ]; then
  export PLUME_PROXY_BASE="${VC_PREFIX%/}/proxy/5173/"
fi

if [ -z "${PLUME_PROXY_BASE:-}" ] && [ -n "${VSCODE_PROXY_URI:-}" ]; then
  export PLUME_PROXY_BASE="$(node -e 'const template = process.env.VSCODE_PROXY_URI; if (!template) process.exit(0); const url = new URL(template.replace("{{port}}", "5173")); process.stdout.write(url.pathname.replace(/\/?$/, "/"));')"
fi

if server_ok && web_ok; then
  echo
  echo "Plume is already running."
  echo "Web:    http://127.0.0.1:${WEB_PORT}/"
  echo "Server: http://127.0.0.1:${SERVER_PORT}/"
  echo "Use './start.sh restart' to restart, './start.sh stop' to stop."
  exit 0
fi

echo
echo "Starting Plume..."
echo "Web:    http://127.0.0.1:${WEB_PORT}/"
echo "Server: http://127.0.0.1:${SERVER_PORT}/"
if [ -n "${PLUME_PROXY_BASE:-}" ]; then
  echo "Proxy:  ${PLUME_PROXY_BASE}"
fi
echo

echo $$ > "$PID_FILE"
trap 'rm -f "$PID_FILE"' EXIT

if server_ok; then
  echo "Backend is already running. Starting web only..."
  exec pnpm --filter @plume/web dev
fi

if web_ok; then
  echo "Web is already running. Starting backend only..."
  exec pnpm --filter @plume/server dev
fi

exec pnpm run dev:all
