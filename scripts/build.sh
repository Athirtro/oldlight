#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "==> Rust fmt check"
cargo fmt --manifest-path core/Cargo.toml -- --check

echo "==> Rust clippy"
cargo clippy --manifest-path core/Cargo.toml -- -D warnings

echo "==> Rust tests"
cargo test --manifest-path core/Cargo.toml

echo "==> WASM build (wasm32 target)"
rustup target add wasm32-unknown-unknown >/dev/null 2>&1 || true
cargo build --manifest-path core/Cargo.toml --target wasm32-unknown-unknown --release

# Optional: generate wasm-pack bundle if available
if command -v wasm-pack >/dev/null 2>&1; then
  echo "==> wasm-pack build"
  wasm-pack build core --target web --out-dir ../web/src/wasm/pkg
else
  echo "==> wasm-pack not found; skipping bundle generation (core wasm32 build OK)"
fi

echo "==> Web build"
cd web
npm ci
npm run build

echo "==> Done"
