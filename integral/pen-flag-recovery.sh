#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for variant in --competing --stress --wide; do
	node integral/pen-scenes-test.js --junction --terminal "$variant"
done
node integral/score-row-rest-domain-test.js
node integral/pen-bar-link-test.js
node integral/pen-bar-chain-test.js
node integral/pen-gap-turn-test.js
node integral/pen-cross-sign-test.js
node integral/pen-fork-turn-test.js
node integral/pen-row-bend-test.js
node integral/pen-loose-fork-test.js
node integral/pen-beam-cell-test.js
node integral/pen-opposed-tip-test.js
node integral/pen-flag-window-test.js
node integral/pen-paired-leaves-test.js
node integral/pen-flag-return-mass-test.js
node integral/pen-flat-neighbor-test.js
node integral/pen-shaft-end-test.js
node integral/pen-row-circuit-test.js
node integral/pen-interstaff-mark-test.js
node integral/pen-radial-mark-test.js
node integral/pen-row-stack-test.js
node integral/pen-row-bridge-rest-test.js
node integral/pen-bar-overlap-test.js
node integral/pen-flag-joint-test.js
node integral/pen-flag-return-tip-test.js
node integral/pen-flag-stitch-test.js
node integral/pen-flag-shared-end-test.js
node integral/pen-flag-bundle-test.js
node integral/pen-flag-crossing-test.js
node integral/pen-head-junction-test.js
node integral/pen-flag-open-arm-test.js
node integral/pen-flag-ownership-test.js
node integral/pen-bar-components-test.js
node integral/pen-beam-fringe-test.js
node integral/pen-rest-junction-test.js
node integral/pen-exterior-sign-test.js
node integral/score-beam-witness-test.js
node integral/pen-beam-splice-test.js
node integral/pen-beam-row-gap-test.js
node integral/pen-flag-polarity-test.js
node integral/pen-flag-row-return-test.js
node integral/pen-row-voices-test.js
node integral/pen-row-echo-test.js
node integral/pen-row-loop-test.js
node integral/pen-rest-twins-test.js
node integral/pen-flat-ports-test.js
node integral/pen-rest-split-tip-test.js
node integral/pen-row-incidence-test.js
node integral/pen-dot-exterior-test.js
node integral/pen-chord-loops-test.js
node integral/pen-chord-arms-test.js
node integral/pen-beam-interior-test.js
node integral/pen-beam-return-test.js
node integral/pen-row-pivot-test.js
node integral/pen-ledger-pivot-test.js
node integral/pen-shared-axis-test.js
node integral/pen-whole-contour-test.js
node integral/pen-space-contour-test.js
node integral/pen-mass-contour-test.js
node integral/pen-exterior-contour-test.js
node integral/pen-rim-stem-test.js
node integral/pen-pocket-rim-test.js
node integral/pen-return-chord-test.js
node integral/pen-ledger-chord-test.js
node integral/pen-row-chord-dots-test.js
node integral/pen-branch-repeat-test.js
node integral/pen-detached-profile-test.js
node integral/pen-clef-column-test.js
node integral/pen-prefix-profile-test.js
node integral/pen-rim-owner-test.js
node integral/pen-rim-patch-test.js
node integral/score-level-projection-test.js
node integral/pen-ledger-branch-test.js
node integral/pen-rest-assembly-test.js
node integral/pen-return-rail-test.js
node integral/pen-shaft-turn-test.js
node integral/pen-row-contact-test.js
node integral/score-flag-trial-test.js
node integral/score-local-test.js
for stage in pen-flag-return-tip pen-flag-stitch pen-flag-shared-end pen-flag-bundle pen-flag-crossing pen-head-junction pen-flag-open-arm pen-flag-ownership pen-bar-components pen-bar-ports pen-bar-row-ends pen-beam-fringe pen-rest-junction pen-exterior-sign pen-beam-witness pen-group-fill pen-beam-splice pen-beam-row-gap pen-exterior-cycles pen-flag-polarity pen-flag-row-return pen-row-voices pen-row-echo pen-row-loop pen-rest-twins pen-flat-ports pen-rest-split-tip pen-row-incidence pen-dot-exterior pen-chord-loops pen-chord-arms pen-beam-interior pen-beam-return pen-row-pivot pen-ledger-pivot pen-shared-axis pen-axis-hook pen-whole-contour pen-row-contour pen-space-contour pen-mass-contour pen-exterior-contour pen-rim-stem pen-pocket-rim pen-return-chord pen-ledger-chord pen-row-chord-dots pen-branch-repeat pen-detached-profile pen-detached-conflict pen-header-column pen-clef-column pen-prefix-profile pen-rim-owner pen-rim-patch pen-level-projection pen-ledger-branch pen-rest-assembly pen-return-rail pen-shaft-turn pen-row-contact; do
	node integral/pen-flag-recovery-stage.js "$stage"
	sh integral/score-incidence.sh "--$stage"
	node integral/score-shared-voices-stage.js "--$stage"
	node integral/score-time-audit.js "--$stage"
	node integral/score-ordered-stage.js "--$stage"
	if [ "$stage" = pen-bar-components ] || [ "$stage" = pen-bar-ports ] || [ "$stage" = pen-bar-row-ends ]; then
		node integral/pen-bar-components-audit.js "$stage"
		node integral/score-local-stage.js "--$stage"
		node integral/score-local-audit.js "--$stage"
	elif [ "$stage" = pen-beam-fringe ] || [ "$stage" = pen-rest-junction ] || [ "$stage" = pen-exterior-sign ] || [ "$stage" = pen-beam-witness ] || [ "$stage" = pen-group-fill ] || [ "$stage" = pen-beam-splice ] || [ "$stage" = pen-beam-row-gap ] || [ "$stage" = pen-exterior-cycles ] || [ "$stage" = pen-flag-polarity ] || [ "$stage" = pen-flag-row-return ] || [ "$stage" = pen-row-voices ] || [ "$stage" = pen-row-echo ] || [ "$stage" = pen-row-loop ] || [ "$stage" = pen-rest-twins ] || [ "$stage" = pen-flat-ports ] || [ "$stage" = pen-rest-split-tip ] || [ "$stage" = pen-row-incidence ] || [ "$stage" = pen-dot-exterior ] || [ "$stage" = pen-chord-loops ] || [ "$stage" = pen-chord-arms ] || [ "$stage" = pen-beam-interior ] || [ "$stage" = pen-beam-return ] || [ "$stage" = pen-row-pivot ] || [ "$stage" = pen-ledger-pivot ] || [ "$stage" = pen-shared-axis ] || [ "$stage" = pen-axis-hook ] || [ "$stage" = pen-whole-contour ] || [ "$stage" = pen-row-contour ] || [ "$stage" = pen-space-contour ] || [ "$stage" = pen-mass-contour ] || [ "$stage" = pen-exterior-contour ] || [ "$stage" = pen-rim-stem ] || [ "$stage" = pen-pocket-rim ] || [ "$stage" = pen-return-chord ] || [ "$stage" = pen-ledger-chord ] || [ "$stage" = pen-row-chord-dots ] || [ "$stage" = pen-branch-repeat ] || [ "$stage" = pen-detached-profile ] || [ "$stage" = pen-detached-conflict ] || [ "$stage" = pen-header-column ] || [ "$stage" = pen-clef-column ] || [ "$stage" = pen-prefix-profile ] || [ "$stage" = pen-rim-owner ] || [ "$stage" = pen-rim-patch ] || [ "$stage" = pen-level-projection ] || [ "$stage" = pen-ledger-branch ] || [ "$stage" = pen-rest-assembly ] || [ "$stage" = pen-return-rail ] || [ "$stage" = pen-shaft-turn ] || [ "$stage" = pen-row-contact ]; then
		node integral/score-local-stage.js "--$stage"
		node integral/score-local-audit.js "--$stage"
		if [ "$stage" = pen-beam-fringe ]; then node integral/pen-beam-fringe-audit.js; fi
		node integral/score-separator-audit.js "--$stage"
		node integral/score-system-bars-stage.js "--$stage"
		node integral/score-separator-audit.js "--$stage" --system-bars
		node integral/score-local-audit.js "--$stage" --system-bars
		node integral/score-system-bars-audit.js "--$stage"
		if [ "$stage" = pen-rest-junction ]; then node integral/pen-rest-junction-audit.js; fi
		if [ "$stage" = pen-exterior-sign ]; then node integral/pen-exterior-sign-audit.js; fi
		if [ "$stage" = pen-beam-witness ]; then node integral/score-beam-witness-audit.js; fi
		if [ "$stage" = pen-group-fill ]; then node integral/score-group-fill-audit.js; fi
		if [ "$stage" = pen-beam-splice ]; then node integral/pen-beam-splice-audit.js; fi
		if [ "$stage" = pen-beam-row-gap ]; then node integral/pen-beam-fringe-audit.js --row-gap; fi
		if [ "$stage" = pen-exterior-cycles ]; then node integral/pen-exterior-sign-audit.js --cycles; fi
		if [ "$stage" = pen-flag-polarity ]; then node integral/pen-flag-polarity-audit.js; fi
		if [ "$stage" = pen-flag-row-return ]; then node integral/pen-flag-polarity-audit.js --row-return; fi
		if [ "$stage" = pen-row-voices ]; then node integral/pen-row-voices-audit.js; fi
		if [ "$stage" = pen-row-echo ]; then node integral/pen-row-voices-audit.js --echo; fi
		if [ "$stage" = pen-row-loop ]; then node integral/pen-row-voices-audit.js --loop; fi
		if [ "$stage" = pen-rest-twins ]; then node integral/pen-row-voices-audit.js --twins; fi
		if [ "$stage" = pen-flat-ports ] || [ "$stage" = pen-rest-split-tip ] || [ "$stage" = pen-row-incidence ] || [ "$stage" = pen-dot-exterior ] || [ "$stage" = pen-chord-loops ] || [ "$stage" = pen-chord-arms ] || [ "$stage" = pen-beam-interior ] || [ "$stage" = pen-beam-return ] || [ "$stage" = pen-row-pivot ] || [ "$stage" = pen-ledger-pivot ] || [ "$stage" = pen-shared-axis ] || [ "$stage" = pen-axis-hook ] || [ "$stage" = pen-whole-contour ] || [ "$stage" = pen-row-contour ] || [ "$stage" = pen-space-contour ] || [ "$stage" = pen-mass-contour ] || [ "$stage" = pen-exterior-contour ] || [ "$stage" = pen-rim-stem ] || [ "$stage" = pen-pocket-rim ] || [ "$stage" = pen-return-chord ] || [ "$stage" = pen-ledger-chord ] || [ "$stage" = pen-row-chord-dots ] || [ "$stage" = pen-branch-repeat ] || [ "$stage" = pen-detached-profile ] || [ "$stage" = pen-detached-conflict ] || [ "$stage" = pen-header-column ] || [ "$stage" = pen-clef-column ] || [ "$stage" = pen-prefix-profile ] || [ "$stage" = pen-rim-owner ] || [ "$stage" = pen-rim-patch ] || [ "$stage" = pen-level-projection ] || [ "$stage" = pen-ledger-branch ] || [ "$stage" = pen-rest-assembly ] || [ "$stage" = pen-return-rail ] || [ "$stage" = pen-shaft-turn ] || [ "$stage" = pen-row-contact ]; then
			case "$stage" in
				pen-flat-ports) node integral/pen-row-voices-audit.js --ports ;;
				pen-rest-split-tip) node integral/pen-row-voices-audit.js --split-tip ;;
			esac
			node integral/score-local-audit.js "--$stage" --system-bars --flag-trial
			node integral/score-flag-trial-audit.js "--$stage"
			if [ "$stage" = pen-row-incidence ] || [ "$stage" = pen-dot-exterior ] || [ "$stage" = pen-chord-loops ] || [ "$stage" = pen-chord-arms ] || [ "$stage" = pen-beam-interior ] || [ "$stage" = pen-beam-return ] || [ "$stage" = pen-row-pivot ] || [ "$stage" = pen-ledger-pivot ] || [ "$stage" = pen-shared-axis ] || [ "$stage" = pen-axis-hook ] || [ "$stage" = pen-whole-contour ] || [ "$stage" = pen-row-contour ] || [ "$stage" = pen-space-contour ] || [ "$stage" = pen-mass-contour ] || [ "$stage" = pen-exterior-contour ] || [ "$stage" = pen-rim-stem ] || [ "$stage" = pen-pocket-rim ] || [ "$stage" = pen-return-chord ] || [ "$stage" = pen-ledger-chord ] || [ "$stage" = pen-row-chord-dots ] || [ "$stage" = pen-branch-repeat ] || [ "$stage" = pen-detached-profile ] || [ "$stage" = pen-detached-conflict ] || [ "$stage" = pen-header-column ] || [ "$stage" = pen-clef-column ] || [ "$stage" = pen-prefix-profile ] || [ "$stage" = pen-rim-owner ] || [ "$stage" = pen-rim-patch ] || [ "$stage" = pen-level-projection ] || [ "$stage" = pen-ledger-branch ] || [ "$stage" = pen-rest-assembly ] || [ "$stage" = pen-return-rail ] || [ "$stage" = pen-shaft-turn ] || [ "$stage" = pen-row-contact ]; then
				if [ "$stage" = pen-row-incidence ]; then
					node integral/pen-row-incidence-audit.js
				elif [ "$stage" = pen-row-contact ]; then
					node integral/pen-row-contact-audit.js
				elif [ "$stage" = pen-shaft-turn ]; then
					node integral/pen-shaft-turn-audit.js
				elif [ "$stage" = pen-return-rail ]; then
					node integral/pen-return-rail-audit.js
				elif [ "$stage" = pen-rest-assembly ]; then
					node integral/pen-rest-assembly-audit.js
				elif [ "$stage" = pen-ledger-branch ]; then
					node integral/pen-ledger-branch-audit.js
				elif [ "$stage" = pen-level-projection ]; then
					node integral/score-level-projection-audit.js
				elif [ "$stage" = pen-rim-patch ]; then
					node integral/pen-rim-owner-audit.js --patch
				elif [ "$stage" = pen-rim-owner ]; then
					node integral/pen-rim-owner-audit.js
				elif [ "$stage" = pen-prefix-profile ]; then
					node integral/pen-prefix-profile-audit.js
				elif [ "$stage" = pen-clef-column ]; then
					node integral/pen-clef-column-audit.js
				elif [ "$stage" = pen-header-column ]; then
					node integral/pen-header-column-audit.js
				elif [ "$stage" = pen-detached-conflict ]; then
					node integral/pen-detached-conflict-audit.js
				elif [ "$stage" = pen-branch-repeat ] || [ "$stage" = pen-detached-profile ]; then
					node integral/pen-chord-extension-audit.js "$stage"
				elif [ "$stage" = pen-row-chord-dots ]; then
					node integral/pen-row-chord-dots-audit.js
				elif [ "$stage" = pen-return-chord ] || [ "$stage" = pen-ledger-chord ]; then
					node integral/pen-return-chord-audit.js "$stage"
				elif [ "$stage" = pen-rim-stem ] || [ "$stage" = pen-pocket-rim ]; then
					node integral/pen-rim-change-audit.js "$stage"
				elif [ "$stage" = pen-whole-contour ] || [ "$stage" = pen-row-contour ] || [ "$stage" = pen-space-contour ] || [ "$stage" = pen-mass-contour ] || [ "$stage" = pen-exterior-contour ] || [ "$stage" = pen-rim-stem ] || [ "$stage" = pen-pocket-rim ] || [ "$stage" = pen-return-chord ] || [ "$stage" = pen-ledger-chord ] || [ "$stage" = pen-row-chord-dots ] || [ "$stage" = pen-branch-repeat ] || [ "$stage" = pen-detached-profile ] || [ "$stage" = pen-detached-conflict ] || [ "$stage" = pen-header-column ] || [ "$stage" = pen-clef-column ] || [ "$stage" = pen-prefix-profile ] || [ "$stage" = pen-rim-owner ] || [ "$stage" = pen-rim-patch ] || [ "$stage" = pen-level-projection ] || [ "$stage" = pen-ledger-branch ] || [ "$stage" = pen-rest-assembly ] || [ "$stage" = pen-return-rail ] || [ "$stage" = pen-shaft-turn ] || [ "$stage" = pen-row-contact ]; then
					node integral/pen-whole-contour-audit.js "$stage"
				elif [ "$stage" = pen-shared-axis ] || [ "$stage" = pen-axis-hook ]; then
					node integral/pen-shared-axis-audit.js "$stage"
				elif [ "$stage" = pen-beam-interior ] || [ "$stage" = pen-beam-return ] || [ "$stage" = pen-row-pivot ] || [ "$stage" = pen-ledger-pivot ]; then
					node integral/pen-beam-orientation-audit.js "$stage"
				elif [ "$stage" = pen-chord-loops ] || [ "$stage" = pen-chord-arms ]; then
					node integral/pen-chord-extension-audit.js "$stage"
				else
					node integral/pen-dot-exterior-audit.js
					node integral/score-duplicate-marks-audit.js
				fi
				node integral/score-event-gaps-audit.js "--$stage"
			fi
		fi
	elif [ "$stage" = pen-flag-ownership ]; then
		node integral/pen-flag-ownership-audit.js
	elif [ "$stage" = pen-flag-bundle ]; then
		node integral/pen-flag-split-audit.js
	elif [ "$stage" = pen-flag-crossing ]; then
		node integral/pen-flag-crossing-audit.js
	elif [ "$stage" = pen-head-junction ]; then
		node integral/pen-head-junction-audit.js
	else
		node integral/pen-flag-joint-audit.js "--$stage"
	fi
	node integral/score-flag-domain-audit.js "--$stage"
	node integral/pen-unverified-audit.js "--$stage"
	node integral/score-joint-reading-test.js
	node integral/score-uniform-test.js
	node integral/score-coexist-test.js
	node integral/score-flag-choice-test.js
	node integral/score-coexist-stage.js "--$stage" --single-tracks --uniform
	node integral/score-ink-reference-test.js
	node integral/score-coexist-audit.js "--$stage" --compare-ink
	node integral/score-partial-test.js
	node integral/score-partial-stage.js "--$stage"
	node integral/score-partial-audit.js "--$stage"
	node integral/pen-note-context-test.js
	node integral/score-note-context-stage.js "--$stage"
	node integral/score-note-context-audit.js "--$stage"
	node integral/score-gap-voices-test.js
	node integral/score-gap-voices-stage.js "--$stage"
	node integral/score-gap-voices-audit.js "--$stage"
done
node integral/pen-flag-bundle-audit.js
node integral/pen-flag-bundle-audit.js --pen-flag-bundle
node integral/pen-flag-inventory.js
node integral/score-contour-review-test.js
node integral/score-contour-review-audit.js
node integral/score-staff-ownership-test.js
node integral/score-staff-ownership-audit.js
node integral/score-flag-sync-audit.js
node integral/score-ornament-voices-audit.js
node integral/ink-through-test.js
node integral/score-triplets-test.js
node integral/score-triplets-audit.js
node integral/score-separated-test.js
node integral/score-local-audit.js --pen-row-contact --system-bars --separated
node integral/score-separated-audit.js
node integral/score-owner-join-test.js
node integral/score-owner-ink-test.js
node integral/score-owner-join-audit.js
node integral/ink-row-route-test.js
node integral/score-single-event-test.js
node integral/score-empty-rest-audit.js
node integral/score-empty-boundary-audit.js
node integral/pen-row-forks-test.js
node integral/score-row-forks-audit.js
node integral/score-bar-cells-audit.js
node integral/score-position-test.js
node integral/score-position-audit.js
node integral/score-ledger-position-audit.js
node integral/score-ledger-ports-test.js
node integral/score-ledger-ports-audit.js
node integral/score-ledger-ink-test.js
node integral/score-ledger-core-test.js
node integral/score-ledger-core-audit.js
node integral/score-ledger-core-ink-test.js
node integral/score-ledger-arm-audit.js
node integral/score-ledger-chain-audit.js
node integral/score-ledger-links-audit.js
node integral/score-ledger-order-test.js
node integral/score-ledger-order-audit.js
node integral/score-divided-chord-test.js
node integral/score-divided-chord-audit.js
node integral/score-chord-rings-test.js
node integral/score-chord-rings-audit.js
node integral/score-missing-heads-audit.js
node integral/score-dot-displacement-test.js
node integral/pen-group-displacement-test.js
node integral/score-dot-displacement-audit.js
node integral/score-missing-heads-audit.js --displaced
node integral/pen-staff-chain-test.js
node integral/score-staff-chain-audit.js
node integral/pen-gap-staff-test.js
node integral/score-gap-staff-audit.js
node integral/pen-row-entry-test.js
node integral/score-gap-staff-audit.js --row-entry
node integral/score-whole-owner-test.js
node integral/score-whole-owner-audit.js
node integral/pen-beam-owner-test.js
node integral/score-gap-staff-audit.js --beam-owner
node integral/pen-gap-contact-test.js
node integral/score-gap-staff-audit.js --gap-contact
node integral/pen-gap-ledger-test.js
node integral/score-gap-ledger-audit.js
node integral/pen-gap-chord-test.js
node integral/score-gap-chord-audit.js
node integral/pen-gap-stack-test.js
node integral/score-gap-stack-audit.js
node integral/pen-staff-bridge-test.js
node integral/score-staff-bridge-audit.js
node integral/score-ownership-inventory.js
node integral/pen-isolated-owner-test.js
node integral/score-isolated-owner-audit.js
node integral/pen-crossed-fill-test.js
node integral/score-crossed-fill-audit.js
node integral/pen-folded-mark-test.js
node integral/score-folded-mark-audit.js
node integral/pen-gap-dot-test.js
node integral/score-gap-dot-audit.js
node integral/score-boundary-beam-test.js
node integral/score-boundary-beam-audit.js
node integral/pen-tip-pair-test.js
node integral/score-tip-pair-audit.js
node integral/pen-boundary-hook-test.js
node integral/score-boundary-hook-audit.js
node integral/pen-system-trace-test.js
node integral/score-system-trace-audit.js
node integral/pen-frame-face-test.js
node integral/score-frame-face-audit.js
node integral/pen-repeated-loop-test.js
node integral/score-repeated-loop-audit.js
node integral/pen-fork-sharp-test.js
node integral/score-fork-sharp-audit.js
node integral/pen-paper-owner-test.js
node integral/score-paper-owner-audit.js
node integral/pen-opposed-tails-test.js
node integral/score-opposed-tails-audit.js
node integral/page-cell-profile-test.js
node integral/score-cell-profile-audit.js
node integral/page-split-cells-test.js
node integral/score-split-cells-audit.js
node integral/score-sharp-grid-test.js
node integral/score-sharp-grid-audit.js
node integral/score-grid-profile-test.js
node integral/score-sharp-grid-audit.js --profile
node integral/score-sign-ports-test.js
node integral/score-sign-ports-audit.js
node integral/score-sign-lanes-test.js
node integral/score-sign-lanes-audit.js
node integral/score-loop-arms-test.js
node integral/score-loop-arms-audit.js
node integral/score-double-sharp-test.js
node integral/score-double-sharp-audit.js
node integral/score-chord-ink-test.js
node integral/score-direct-ports-test.js
node integral/score-chord-ink-audit.js
node integral/score-paired-tails-test.js
node integral/score-tail-cycle-test.js
node integral/score-sign-ports-audit.js --paired-tails
node integral/score-sign-order-test.js
node integral/score-sign-order-audit.js
node integral/score-island-signs-test.js
node integral/score-island-signs-audit.js
node integral/score-beam-interior-test.js
node integral/score-beam-interior-audit.js
node integral/page-accidentals-audit.js --review
node integral/score-sign-order-omission-audit.js
node integral/score-paired-tails-omission-audit.js
node integral/score-direct-ports-audit.js
node integral/score-sign-cardinality-audit.js
node integral/score-sign-comparison-audit.js
node integral/score-sign-contact-audit.js
node integral/score-grid-omission-audit.js
node integral/score-grid-omission-audit.js --loop-arms
node integral/score-grid-omission-audit.js --chord-ink
node integral/ink-paper-circuits-test.js
node integral/ink-paper-circuits-audit.js
node integral/paper-chord-search-audit.js
node integral/page-cell-gaps-audit.js
node integral/page-writing-profile-test.js
node integral/page-writing-profile-audit.js
node integral/score-writing-profile-audit.js
node integral/score-shared-duration-test.js
node integral/score-duration-inventory.js
node integral/score-bar-windows-test.js
node integral/score-bar-windows-audit.js
node integral/score-bar-omission-audit.js
node integral/page-bar-feedback-audit.js
node integral/score-triplets-audit.js --separated
node integral/score-header-review-audit.js
node integral/score-header-review-audit.js --prefix
node integral/score-voice-forks-test.js
node integral/score-voice-forks-audit.js
node integral/score-crossing-review-test.js
node integral/score-crossing-review-audit.js
node integral/score-parallel-beam-audit.js --pen-row-contact
node integral/page-retention-audit.js pen-shaft-turn pen-row-contact
node integral/page-confusions-audit.js
node integral/page-accidentals-audit.js
node integral/page-group-coverage.js
node integral/page-group-coverage.js --review
node integral/page-contact-audit.js
