#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-scenes-test.js --junction --competing
node integral/pen-prefix-chain-stage.js
sh integral/score-incidence.sh --pen-prefix-chain
node integral/pen-common-audit.js --pen-prefix-chain
