#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-twin-face-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-twin-face-stage.js
sh integral/score-incidence.sh --pen-twin-face
node integral/score-shared-voices-stage.js --pen-twin-face
node integral/pen-ladder-audit.js --pen-twin-face
node integral/pen-mass-fill-audit.js --pen-twin-face
node integral/score-time-audit.js --pen-twin-face
node integral/pen-single-audit.js --pen-twin-face
