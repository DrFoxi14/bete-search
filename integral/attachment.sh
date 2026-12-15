#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/attachment-test.js
node integral/attachment-stage.js
node integral/attachment-audit.js
node integral/rhythm-test.js
node integral/rhythm-stage.js --attachment
node integral/rhythm-audit.js --attachment
