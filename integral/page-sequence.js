'use strict'
// A name after "=" selects a shared implementation for a family of operations.
const sequence=`
shared continuity pairs loops=loop detached=loop
junctions=loop groups=group anchors=group term cross
staff-cycle=cross incidence partition carrier chord-path
branches shaft=branches circuit=partition rejoin staff-loop=partition
mass hook pair=hook span terminal=branches
levels=span mass-cut attachment ownership fork=ownership
return accidental key pocket row-return
row-bridge through-row bar-chords open-pair beam-interior
beam-turn beam-lanes beam-border beam-strip beam-bay
beam-return=beam-bay ledger-pair=beam-strip flag-bundle flag-cross=flag-bundle beam-junction
grid-cycle=ownership rest-hook=ownership rest-turn=ownership beam-fork beam-lens
ledger-stack=beam-fork ledger-shift beam-cycles beam-carriers beam-continuation
beam-terminal-mass=beam-continuation beam-rungs=beam-continuation beam-shared-span=beam-continuation beam-row-end=beam-continuation beam-nested=beam-continuation
beam-inner beam-extra-contacts beam-open-chain beam-opposite beam-through-head
beam-dot-hooks beam-route-cycle beam-ladder beam-chord-release beam-flag-span
beam-flag-end=beam-flag-span beam-bar-crossing beam-row-gap beam-ledger-pair beam-splice
beam-row-fork beam-bridge-splice=beam-splice beam-closed-end beam-shaft-pair grid-mass
rest-double-hook rest-fork-open=rest-double-hook natural-arms=rest-double-hook paired-faces shared-faces
shaft-ring row-theta row-mass-pair=row-theta detached-ring=row-theta paired-dots=row-theta
rim-carrier=row-theta rim-dot rim-outside=row-theta rim-relay=row-theta rest-mass-fork=rest-double-hook
rest-row-hook=rest-double-hook rest-inner-hook=rest-double-hook rest-branch=rest-double-hook rest-terminal=rest-double-hook detached-fork=row-theta
chord-row-forks=row-theta chord-flag-ledger chord-splice chord-incidence chord-mass-chain
chord-rim chord-rim-gap chord-rim-return=chord-rim grid-pair grid-crossing=grid-pair
chord-signs sign-branches lobe-ports gap-owner terminal-shaft
twin-rim opposed-ledger ledger-bridge flat-prefix flat-pair=flat-prefix
sharp-pair=flat-prefix sharp-ports=flat-prefix recovered-dots ledger-dots=recovered-dots row-dots=recovered-dots
adjacent-dots=recovered-dots dot-owners node-dots ledger-tips repeat-pairs
exterior-beams exterior-arms row-beam-hooks gap-fork gap-mass=gap-fork
gap-row=gap-fork gap-interval=gap-fork gap-chord flag-row-cycle flag-conflicts
paired-chord-arms outer-chord-dots peer-dots ledger-cross span-dots
row-tip flank-dots port-hooks port-ownership circuit-hooks=port-hooks
return-hooks=port-hooks paired-cycle-hooks=port-hooks rim-hooks=port-hooks shaft-end-hooks=port-hooks row-fork-hooks=port-hooks
split-tip-hooks=port-hooks open-fork-hooks=port-hooks terminal-arm-hooks=port-hooks row-loop-hooks=port-hooks loop-chord-arm=paired-chord-arms
flag-loop-pair flag-open-pair=flag-loop-pair beam-end-conflict=flag-loop-pair beam-end-chords bridge-head-cycle
row-spur-hooks=port-hooks mass-shaft-path=mass-shaft system-boundaries row-boundaries=system-boundaries inner-boundaries=system-boundaries
shaft-chord-branches=shaft-chord shaft-fork-return=shaft-chord shaft-cycle-chords=shaft-chord clef-spines shaft-continuation
detached-ledger boundary-loops shaft-boundaries=system-boundaries fork-boundaries=system-boundaries beam-window
beam-corner row-chord-leaves beam-head-forks flag-shaft-gap flag-shaft-circuit=flag-shaft-gap
beam-union beam-endpoints beam-open-cell row-sprout row-lobe
beam-mass-span beam-through-tip beam-chord-ports beam-face-owner beam-chord-axis
beam-tip-links beam-row-trace ledger-flag-boundary row-crossing-bars opposed-rows
ledger-obligation ledger-fragments=ledger-obligation
`.trim().split(/\s+/).map(item=>{
	const [name,source=name]=item.split('=')
	return {name,source}
})
module.exports={sequence}
