#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node integral/pen-page-profile-test.js
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/pen-page-profile-stage.js
sh integral/score-incidence.sh --pen-page-profile
node integral/score-shared-voices-stage.js --pen-page-profile
node integral/pen-ladder-audit.js --pen-page-profile
node integral/score-time-audit.js --pen-page-profile
node integral/pen-single-audit.js --pen-page-profile
node integral/pen-eighth-audit.js --pen-page-profile
node integral/pen-rest-row-audit.js --pen-page-profile
node integral/score-time-support-audit.js --pen-page-profile
