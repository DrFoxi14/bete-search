#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
case "${1:---pen-incidence}" in
	--pen-incidence|--pen-bridge|--pen-open|--pen-anchor|--pen-reversal|--pen-chord|--pen-turn|--pen-span|--pen-crossing|--pen-overhang|--pen-shared-tip|--pen-flag-run|--pen-island|--pen-chord-corner|--pen-fragment|--pen-lenses|--pen-common|--pen-return-cell|--pen-prefix|--pen-prefix-chain|--pen-rest-ports|--pen-rest-walk|--pen-flag-return|--pen-flag-fork|--pen-tip-carrier|--pen-open-cell|--pen-mass-pivot|--pen-beam-ring|--pen-shared-voices|--pen-double-track|--pen-inner-arm|--pen-beam-rungs|--pen-flag-tail|--pen-flag-eye|--pen-flag-incidence|--pen-bar-choice|--pen-space-ring|--pen-ledger-ring|--pen-mass-ring|--pen-mass-fill|--pen-rim-shaft|--pen-twin-face|--pen-ring-dot|--pen-flag-pocket|--pen-row-dot|--pen-flag-chain|--pen-flag-cell|--pen-flag-shared-row|--pen-flag-row-loop|--pen-bar-reach|--pen-rest-row|--pen-page-profile|--pen-beam-profile|--pen-flag-review|--pen-row-events|--pen-beam-end|--pen-flag-pair|--pen-group-review|--pen-quarter-fork|--pen-flag-triangle|--pen-flag-return-row|--pen-row-arc|--pen-gap-return|--pen-group-arm|--pen-beam-seat|--pen-row-turn|--pen-rest-fork|--pen-row-span|--pen-row-hook|--pen-row-ownership|--pen-row-pair|--pen-row-fork|--pen-row-curl|--pen-curl-levels|--pen-row-rest-domain|--pen-bar-link|--pen-shaft-end|--pen-row-circuit|--pen-interstaff-mark|--pen-radial-mark|--pen-row-stack|--pen-row-bridge-rest|--pen-bar-chain|--pen-gap-turn|--pen-cross-sign|--pen-fork-turn|--pen-row-bend|--pen-loose-fork|--pen-beam-cell|--pen-opposed-tip|--pen-flag-window|--pen-paired-leaves|--pen-flag-return-mass|--pen-flat-neighbor|--pen-level-projection|--pen-rim-patch|--pen-rim-owner|--pen-prefix-profile|--pen-clef-column|--pen-header-column|--pen-detached-conflict|--pen-detached-profile|--pen-branch-repeat|--pen-row-chord-dots|--pen-ledger-chord|--pen-return-chord|--pen-pocket-rim|--pen-rim-stem|--pen-exterior-contour|--pen-mass-contour|--pen-space-contour|--pen-row-contour|--pen-whole-contour|--pen-axis-hook|--pen-shared-axis|--pen-ledger-pivot|--pen-row-pivot|--pen-beam-return|--pen-beam-interior|--pen-chord-arms|--pen-chord-loops|--pen-dot-exterior|--pen-row-incidence|--pen-rest-split-tip|--pen-flat-ports|--pen-rest-twins|--pen-row-loop|--pen-row-echo|--pen-row-voices|--pen-flag-row-return|--pen-flag-polarity|--pen-exterior-cycles|--pen-beam-row-gap|--pen-beam-splice|--pen-group-fill|--pen-beam-witness|--pen-exterior-sign|--pen-rest-junction|--pen-beam-fringe|--pen-bar-row-ends|--pen-bar-ports|--pen-bar-components|--pen-flag-ownership|--pen-flag-open-arm|--pen-head-junction|--pen-flag-crossing|--pen-flag-bundle|--pen-flag-shared-end|--pen-flag-stitch|--pen-flag-return-tip|--pen-flag-joint|--pen-bar-overlap) stage="${1:---pen-incidence}" ;;
	*) exit 2 ;;
esac
node integral/score-equations-test.js
node integral/score-voices-test.js
node integral/score-system-stage.js "$stage"
node integral/score-system-audit.js "$stage"
node integral/score-fill-audit.js "$stage"
node integral/score-voices-stage.js "$stage"
node integral/score-voices-audit.js "$stage"
node integral/score-evidence-stage.js "$stage"
node integral/score-evidence-audit.js "$stage"
