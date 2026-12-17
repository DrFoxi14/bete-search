'use strict'
// Explicit evaluation view. Do not copy timing choices into the score.
function beforeRings(input,review){
	let graph=input
	for(const [stage,key] of [
		['ports','ledgerPorts'],['core','ledgerCore'],['arm','ledgerArm'],
		['chain','ledgerChain'],['order','ledgerOrder']
	])graph=require('./score-ledger-'+stage).project(graph,review[key])
	graph=require('./score-divided-chord').project(graph,review.dividedChord)
	for(const q of review.rowForks.proposals)graph=require('./score-row-forks').project(graph,q)
	return graph
}
function withRings(input,review){
	return require('./score-chord-rings').project(beforeRings(input,review),review.chordRings)
}
function project(input,review){
	return require('./score-dot-displacement').project(withRings(input,review),review.dotDisplacement)
}
module.exports={project,beforeRings,withRings}
