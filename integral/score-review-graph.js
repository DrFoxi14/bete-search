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
function withDisplacements(input,review){
	return require('./score-dot-displacement').project(withRings(input,review),review.dotDisplacement)
}
function withStaffChain(input,review,im){
	const graph=require('./score-staff-chain').project(withDisplacements(input,review),review.staffChain)
	return im?require('./score-staff-chain-ink').render(graph,review.staffChain,im):graph
}
function withGapStaff(input,review,im){
	return require('./score-gap-staff').project(withStaffChain(input,review,im),review.gapStaff)
}
function withRowEntry(input,review,im){
	return require('./score-gap-staff').project(withGapStaff(input,review,im),review.rowEntry,'entry')
}
function withWholeOwner(input,review,im){
	return require('./score-whole-owner').project(withRowEntry(input,review,im),review.wholeOwner)
}
function withBeamOwner(input,review,im){
	return require('./score-gap-staff').project(withWholeOwner(input,review,im),review.beamOwner,'beam')
}
function withGapContact(input,review,im){
	return require('./score-gap-staff').project(withBeamOwner(input,review,im),review.gapContact)
}
function withGapLedger(input,review,im){
	return require('./score-gap-ledger').project(withGapContact(input,review,im),review.gapLedger)
}
function withGapChord(input,review,im){
	return require('./score-gap-chord').project(withGapLedger(input,review,im),review.gapChord,im)
}
function withGapStack(input,review,im){
	return require('./score-gap-stack').project(withGapChord(input,review,im),review.gapStack)
}
function withStaffBridge(input,review,im){
	return require('./score-staff-bridge').project(withGapStack(input,review,im),review.staffBridge)
}
function withIsolatedOwner(input,review,im){
	return require('./score-isolated-owner').project(withStaffBridge(input,review,im),review.isolatedOwner)
}
function withCrossedFill(input,review,im){
	return require('./score-crossed-fill').project(withIsolatedOwner(input,review,im),review.crossedFill)
}
function withFoldedMark(input,review,im){
	return require('./score-folded-mark').project(withCrossedFill(input,review,im),review.foldedMark)
}
function withGapDot(input,review,im){
	return require('./score-gap-dot').project(withFoldedMark(input,review,im),review.gapDot)
}
function withBoundaryBeam(input,review,im){
	return require('./score-boundary-beam').project(withGapDot(input,review,im),review.boundaryBeam)
}
function withTipPair(input,review,im){
	return require('./score-tip-pair').project(withBoundaryBeam(input,review,im),review.tipPair)
}
function withBoundaryHook(input,review,im){
	return require('./score-boundary-hook').project(withTipPair(input,review,im),review.boundaryHook)
}
function withSystemTrace(input,review,im){
	return require('./score-system-trace').project(withBoundaryHook(input,review,im),review.systemTrace)
}
function withFrameFace(input,review,im){
	return require('./score-frame-face').project(withSystemTrace(input,review,im),review.frameFace)
}
function withRepeatedLoop(input,review,im){
	return require('./score-repeated-loop').project(withFrameFace(input,review,im),review.repeatedLoop)
}
function withForkSharp(input,review,im){
	return require('./score-fork-sharp').project(withRepeatedLoop(input,review,im),review.forkSharp)
}
function withPaperOwner(input,review,im){
	return require('./score-paper-owner').project(withForkSharp(input,review,im),review.paperOwner)
}
function withOpposedTails(input,review,im){
	return require('./score-opposed-tails').project(withPaperOwner(input,review,im),review.opposedTails)
}
function withCellProfile(input,review,im){
	return require('./score-cell-profile').project(withOpposedTails(input,review,im),review.cellProfile)
}
function withSplitCells(input,review,im){
	return require('./score-cell-profile').project(withCellProfile(input,review,im),review.splitCells,'split-cells')
}
function withSharpGrid(input,review,im){
	return require('./score-sharp-grid').project(withSplitCells(input,review,im),review.sharpGrid)
}
function withGridProfile(input,review,im){
	return require('./score-cell-profile').project(withSharpGrid(input,review,im),review.gridProfile,'grid-profile')
}
function withSignPorts(input,review,im){
	return require('./score-sign-ports').project(withGridProfile(input,review,im),review.signPorts)
}
function withSignLanes(input,review,im){
	return require('./score-sign-lanes').project(withSignPorts(input,review,im),review.signLanes)
}
function withLoopArms(input,review,im){
	return require('./score-loop-arms').project(withSignLanes(input,review,im),review.loopArms)
}
function withDoubleSharp(input,review,im){
	return require('./score-double-sharp').project(withLoopArms(input,review,im),review.doubleSharp)
}
function withChordInk(input,review,im){
	return require('./score-chord-ink').project(withDoubleSharp(input,review,im),review.chordInk)
}
function withPairedTails(input,review,im){
	return require('./score-paired-tails').project(withChordInk(input,review,im),review.pairedTails)
}
function withSignOrder(input,review,im){
	return require('./score-sign-order').project(withPairedTails(input,review,im),review.signOrder)
}
function project(input,review,im){
	return require('./score-island-signs').project(withSignOrder(input,review,im),review.islandSigns)
}
module.exports={project,withSignOrder,withPairedTails,withChordInk,withDoubleSharp,withLoopArms,withSignLanes,withSignPorts,withGridProfile,withSharpGrid,withSplitCells,withCellProfile,withOpposedTails,withPaperOwner,withForkSharp,withRepeatedLoop,withFrameFace,withSystemTrace,withBoundaryHook,withTipPair,withBoundaryBeam,withGapDot,withFoldedMark,withCrossedFill,withIsolatedOwner,withStaffBridge,withGapStack,withGapChord,withGapLedger,withGapContact,withBeamOwner,withWholeOwner,withRowEntry,withGapStaff,beforeRings,withRings,withDisplacements,withStaffChain}
