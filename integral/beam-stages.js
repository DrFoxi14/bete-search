'use strict'
// A single sequence for materialisation, mutation tests and reference audits.
const stages=['beam-cycles','beam-carriers','beam-continuation','beam-terminal-mass','beam-rungs','beam-shared-span','beam-row-end','beam-nested','beam-inner','beam-extra-contacts','beam-open-chain','beam-opposite','beam-through-head','beam-dot-hooks','beam-route-cycle','beam-ladder','beam-chord-release','beam-flag-span','beam-flag-end','beam-bar-crossing','beam-row-gap','beam-ledger-pair','beam-splice','beam-row-fork','beam-bridge-splice','beam-closed-end','beam-shaft-pair','grid-mass','rest-double-hook','rest-fork-open','natural-arms','paired-faces','shared-faces','shaft-ring','row-theta','row-mass-pair','detached-ring','paired-dots','rim-carrier','rim-dot','rim-outside','rim-relay','rest-mass-fork','rest-row-hook','rest-inner-hook','rest-branch','rest-terminal','detached-fork','chord-row-forks','chord-flag-ledger','chord-splice','chord-incidence','chord-mass-chain','chord-rim','chord-rim-gap','chord-rim-return','grid-pair','grid-crossing','chord-signs','sign-branches']
const detectors={
	'beam-carriers':'carriers',
	'beam-continuation':'continuations',
	'beam-terminal-mass':'terminalMass',
	'beam-rungs':'rungs',
	'beam-shared-span':'spans',
	'beam-row-end':'rowEnds',
	'beam-nested':'nested',
	'beam-inner':'inner',
	'beam-extra-contacts':'incidence',
	'beam-open-chain':'openChains',
	'beam-opposite':'opposite',
	'beam-through-head':'paired',
	'beam-dot-hooks':'hooks',
	'beam-route-cycle':'circuits',
	'beam-ladder':'ladders',
	'beam-chord-release':'releases',
	'beam-flag-span':'flagSpans',
	'beam-flag-end':'flagEnds',
	'beam-bar-crossing':'barCrossings',
	'beam-row-gap':'rowGaps',
	'beam-ledger-pair':'ledgerPairs',
	'beam-splice':'splices',
	'beam-row-fork':'forks',
	'beam-bridge-splice':'rejoin',
	'beam-closed-end':'closedEnds',
	'beam-shaft-pair':'shaftPairs',
	'grid-mass':'massGrids',
	'rest-double-hook':'doubleHooks',
	'rest-fork-open':'openForks',
	'natural-arms':'naturals',
	'paired-faces':'pairedFaces',
	'shared-faces':'sharedFaces',
	'shaft-ring':'shaftRings',
	'row-theta':'rowThetas',
	'row-mass-pair':'massPairs',
	'detached-ring':'detachedRings',
	'paired-dots':'pairedDots',
	'rim-carrier':'carriers',
	'rim-dot':'rimDots',
	'rim-outside':'outsideRims',
	'rim-relay':'relays',
	'rest-mass-fork':'massForks',
	'rest-row-hook':'rowHooks',
	'rest-inner-hook':'innerHooks',
	'rest-branch':'branches',
	'rest-terminal':'terminals',
	'detached-fork':'forkRings',
	'chord-row-forks':'rowForks',
	'chord-flag-ledger':'flagLedgers',
	'chord-splice':'chordSplices',
	'chord-incidence':'contacts',
	'chord-mass-chain':'chains',
	'chord-rim':'rims',
	'chord-rim-gap':'gapRims',
	'chord-rim-return':'returns',
	'grid-pair':'pairs',
	'grid-crossing':'crossings',
	'chord-signs':'chordSigns',
	'sign-branches':'branches'
}
function select(fallback='beam-carriers'){
	const flags=stages.slice(1).filter(t=>process.argv.includes('--'+t))
	if(flags.length>1)throw Error('Multiple beam stages requested')
	const name=flags[0]||fallback,prior=stages[stages.indexOf(name)-1]
	if(!prior)throw Error('Unknown beam stage '+name)
	return {name,prior,stages:[prior,name],continuation:name!=='beam-carriers',
		detect:(...args)=>require('./'+name)[detectors[name]](...args),
		terminal:name==='beam-terminal-mass',rung:name==='beam-rungs',span:name==='beam-shared-span',rowEnd:name==='beam-row-end'}
}
module.exports={select}
