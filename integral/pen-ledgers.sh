#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-ledgers-stage.js
node integral/rhythm-stage.js --pen-ledgers
node integral/rhythm-audit.js --pen-ledgers
node integral/pen-ledgers-audit.js
