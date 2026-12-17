'use strict'
const stages=['pen-bar-overlap','pen-flag-joint','pen-flag-return-tip','pen-flag-stitch','pen-flag-shared-end','pen-flag-bundle','pen-flag-crossing','pen-head-junction','pen-flag-open-arm','pen-flag-ownership','pen-bar-components','pen-bar-ports','pen-bar-row-ends','pen-beam-fringe','pen-rest-junction','pen-exterior-sign','pen-beam-witness','pen-group-fill','pen-beam-splice','pen-beam-row-gap','pen-exterior-cycles','pen-flag-polarity','pen-flag-row-return','pen-row-voices','pen-row-echo','pen-row-loop','pen-rest-twins','pen-flat-ports','pen-rest-split-tip','pen-row-incidence','pen-dot-exterior','pen-chord-loops','pen-chord-arms','pen-beam-interior','pen-beam-return','pen-row-pivot','pen-ledger-pivot','pen-shared-axis','pen-axis-hook','pen-whole-contour','pen-row-contour','pen-space-contour','pen-mass-contour','pen-exterior-contour','pen-rim-stem','pen-pocket-rim','pen-return-chord','pen-ledger-chord','pen-row-chord-dots','pen-branch-repeat','pen-detached-profile','pen-detached-conflict','pen-header-column','pen-clef-column','pen-prefix-profile','pen-rim-owner','pen-rim-patch','pen-level-projection','pen-ledger-branch','pen-rest-assembly','pen-return-rail','pen-shaft-turn','pen-row-contact']
function pair(stage){
	const i=stages.indexOf(stage)
	if(i<=0)throw Error('Unknown flag recovery stage')
	return [stages[i-1],stage]
}
function comparison(args){
	if(!args.length)return pair('pen-flag-joint')
	if(args.length!==1||!args[0].startsWith('--'))throw Error('Expected one flag recovery stage')
	return pair(args[0].slice(2))
}
module.exports={pair,comparison}
