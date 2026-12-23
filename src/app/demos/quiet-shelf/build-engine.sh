#!/bin/sh
# Tests the Go engine and builds it for the browser.
set -e
cd "$(dirname "$0")/engine"
go vet . && go test .
out=../../../../../public/demos/quiet-shelf
GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o "$out/engine.wasm" ./wasm
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" "$out/go.js"
