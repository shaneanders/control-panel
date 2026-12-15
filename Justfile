set dotenv-load := false

image := "control-panel"

# List recipes
default:
    @just --list

# Run locally, checking services.json (or the example) on CHECK_HOST, restarting on changes
dev host="localhost":
    #!/usr/bin/env bash
    set -euo pipefail
    file=services.json; [[ -f $file ]] || file=services.example.json
    SERVICES_FILE=$file CHECK_HOST={{host}} node --env-file-if-exists=.env --watch server/main.js

# Run the tests
test:
    node --test

# Build the container image for this machine
build:
    docker build -t {{image}} .
