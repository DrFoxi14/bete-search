#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/rhythm-test.js
node integral/rhythm-stage.js
node integral/rhythm-audit.js
