#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ "$#" -eq 0 ]; then set -- --beam-chord-axis; fi
node integral/beam-fill-test.js
node integral/joint-rhythm-test.js
node integral/rhythm-test.js
node integral/rhythm-census.js "$@"
node integral/joint-rhythm-stage.js "$@"
node integral/joint-rhythm-audit.js "$@"
node integral/beam-contact-readings-audit.js "$@"
node integral/beam-fill-stage.js "$@"
node integral/joint-rhythm-audit.js "$@" --fill-conflicts
