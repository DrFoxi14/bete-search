#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/score-voices-test.js
node integral/score-voices-stage.js
node integral/score-voices-audit.js
