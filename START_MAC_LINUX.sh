#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  # Not on PATH for this shell - check common install locations before giving up.
  for candidate in \
    "$HOME/.nvm/current/bin/node" \
    /usr/local/bin/node \
    /opt/homebrew/bin/node \
    /usr/bin/node; do
    if [ -x "$candidate" ]; then
      export PATH="$(dirname "$candidate"):$PATH"
      break
    fi
  done
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 22.5+ is required. Install it from https://nodejs.org/ (or 'brew install node' on macOS),"
  echo "then close this terminal, open a new one, and run this script again."
  exit 1
fi

echo "Using Node.js: $(node --version) ($(command -v node))"

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
NODE_MINOR=$(node -p "process.versions.node.split('.')[1]")
if [ "$NODE_MAJOR" -lt 22 ] || { [ "$NODE_MAJOR" -eq 22 ] && [ "$NODE_MINOR" -lt 5 ]; }; then
  echo "Error: Node.js 22.5+ is required (the built-in accounts database needs Node's SQLite support)."
  echo "You have $(node --version). Please upgrade from https://nodejs.org/ and run this script again."
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "Error: npm was not found next to Node.js. Please reinstall Node.js from https://nodejs.org/"
  exit 1
fi

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
fi

if [ ! -d "node_modules/nodemailer" ]; then
  echo "Installing runtime dependencies (this can take a minute on first run)..."
  npm install
fi

if [ ! -f "client/dist/index.html" ]; then
  echo "Building frontend..."
  npm run build
fi

echo "Starting Frankfurt Airport server on http://127.0.0.1:3000 ..."
node server/index.js &
SERVER_PID=$!
trap "kill $SERVER_PID 2>/dev/null || true" EXIT

sleep 2

# Launch as a dedicated desktop app window (no browser tabs or URL bar)
if [ -x "./node_modules/.bin/electron" ]; then
  ./node_modules/.bin/electron electron/main.cjs
elif command -v google-chrome >/dev/null 2>&1; then
  google-chrome --app=http://127.0.0.1:3000 --window-size=1400,900
elif command -v chromium >/dev/null 2>&1; then
  chromium --app=http://127.0.0.1:3000 --window-size=1400,900
elif [ -d "/Applications/Google Chrome.app" ]; then
  open -n -a "Google Chrome" --args --app=http://127.0.0.1:3000
  wait $SERVER_PID
else
  echo "Server ready at http://127.0.0.1:3000 (Ctrl+C to quit)"
  wait $SERVER_PID
fi
