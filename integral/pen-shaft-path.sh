#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-shaft-path-test.js
node integral/pen-shaft-path-stage.js
node integral/pen-ladder-audit.js --pen-tip-carrier
node integral/pen-ladder-audit.js --pen-shaft-path
node integral/pen-shaft-path-audit.js
