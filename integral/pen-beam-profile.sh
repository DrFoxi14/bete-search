#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-beam-profile-stage.js
sh integral/score-incidence.sh --pen-beam-profile
node integral/score-shared-voices-stage.js --pen-beam-profile
node integral/pen-ladder-audit.js --pen-beam-profile
node integral/score-time-audit.js --pen-beam-profile
node integral/pen-single-audit.js --pen-beam-profile
node integral/pen-eighth-audit.js --pen-beam-profile
node integral/pen-beam-profile-audit.js --pen-beam-profile
node integral/score-time-support-audit.js --pen-beam-profile
node integral/pen-note-context-test.js
node integral/score-note-context-stage.js --pen-beam-profile
node integral/score-note-context-audit.js --pen-beam-profile
