'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {review,reconcile,requests,exteriorReview}=require('./score-contour-review')
const {parse,maskAt}=require('../tools/muscima/mung')
const fs=require('node:fs')
const read=name=>JSON.parse(fs.readFileSync('data/int-results/'+name+'.json'))
const counts={pages:0,empty:0,deficit:0,answers:0,placed:0}
for(const page of pages){
	const input=read('integral-pen-row-contour/'+page)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const m=read('score-pen-row-contour/'+page+'.fill')
	const {responses}=review(input,im,m)
	const before=read('score-pen-row-contour/'+page+'.systemBars')
	assert.deepEqual(responses.map(({proofs,...q})=>q),requests(before,m.unit))
	exteriorReview(read('integral-pen-mass-contour/'+page),im,responses)
	const final=read('integral-pen-row-contact/'+page),r=final.relations
	const system=read('score-pen-row-contact/'+page+'.systemBars')
	const result=reconcile(responses,r,system)
	if(r.signals.some(t=>t.source==='pen-header-column'||t.source==='pen-clef-column')){
		const {snapshot,compare}=require('./score-header-review')
		const snap=k=>snapshot(read('score-'+k+'/'+page+'.fill'),read('score-'+k+'/'+page+'.systemBars').model)
		result.header=compare(snap('pen-detached-conflict'),snap('pen-clef-column'),r.signals)
	}
	if(r.signals.some(t=>t.source==='pen-prefix-profile')){
		const {snapshot,compare}=require('./score-header-review')
		const snap=k=>snapshot(read('score-'+k+'/'+page+'.fill'),read('score-'+k+'/'+page+'.systemBars').model)
		result.prefix=compare(snap('pen-clef-column'),snap('pen-prefix-profile'),r.signals,['pen-prefix-profile'])
	}
	result.ornamentVoices=require('./score-ornament-voices').ornamentVoices(read('score-pen-row-contact/'+page+'.fill'),system.model)
	result.triplets=require('./score-triplets').triplets(r,im,read('score-pen-row-contact/'+page+'.fill'),system.model,final.res.lines)
	result.separated=require('./score-separated').separated(final,read('score-pen-row-contact/'+page+'.fill'),system,result.triplets.marks)
	result.ownerJoin=require('./score-owner-join').ownership(final,im,read('score-pen-row-contact/'+page+'.fill'),result.separated?.model||system.model)
	result.emptyRest=require('./score-empty-rest').review(final,im,system,result)
	result.singleEvent=require('./score-single-event').singleEvent(r,read('score-pen-row-contact/'+page+'.fill'),result.separated?.model||system.model,result.emptyRest.intervals)
	result.rowForks=require('./score-row-forks').review(final,im,read('score-pen-row-contact/'+page+'.fill'),result.separated?.model||system.model,result)
	result.position=require('./score-position').review(final,im,read('score-pen-row-contact/'+page+'.fill'),result.separated?.model||system.model,result)
	result.ledgerPorts=require('./score-ledger-ports').review(final,im)
	result.ledgerCore=require('./score-ledger-core').review(final,im,result.ledgerPorts)
	result.ledgerArm=require('./score-ledger-arm').review(final,im,result)
	result.ledgerChain=require('./score-ledger-chain').review(final,im,result)
	result.ledgerOrder=require('./score-ledger-order').review(final,im,result)
	result.dividedChord=require('./score-divided-chord').review(final,im,result,read('score-pen-row-contact/'+page+'.fill'))
	result.chordRings=require('./score-chord-rings').review(final,im,read('score-pen-row-contact/'+page+'.fill'))
	result.dotDisplacement=require('./score-dot-displacement').review(final,im)
	result.staffChain=require('./score-staff-chain').review(final,im)
	result.gapStaff=require('./score-gap-staff').review(final,im)
	result.rowEntry=require('./score-gap-staff').rowEntry(final,im)
	result.wholeOwner=require('./score-whole-owner').review(require('./score-review-graph').withRowEntry(final,result,im),result.emptyRest)
	result.beamOwner=require('./score-gap-staff').beamOwner(require('./score-review-graph').withWholeOwner(final,result,im),im)
	result.gapContact=require('./score-gap-staff').gapContact(require('./score-review-graph').withBeamOwner(final,result,im),im)
	result.gapLedger=require('./score-gap-ledger').review(require('./score-review-graph').withGapContact(final,result,im),im)
	result.gapChord=require('./score-gap-chord').review(require('./score-review-graph').withGapLedger(final,result,im),im,result.gapLedger)
	result.gapStack=require('./score-gap-stack').review(require('./score-review-graph').withGapChord(final,result,im),im,result.gapLedger)
	result.staffBridge=require('./score-staff-bridge').review(require('./score-review-graph').withGapStack(final,result,im),im)
	result.isolatedOwner=require('./score-isolated-owner').review(require('./score-review-graph').withStaffBridge(final,result,im),im)
	result.crossedFill=require('./score-crossed-fill').review(require('./score-review-graph').withIsolatedOwner(final,result,im),im)
	result.foldedMark=require('./score-folded-mark').review(require('./score-review-graph').withCrossedFill(final,result,im),im)
	result.gapDot=require('./score-gap-dot').review(require('./score-review-graph').withFoldedMark(final,result,im),im)
	result.boundaryBeam=require('./score-boundary-beam').review(require('./score-review-graph').withGapDot(final,result,im))
	result.tipPair=require('./score-tip-pair').review(require('./score-review-graph').withBoundaryBeam(final,result,im),im)
	result.boundaryHook=require('./score-boundary-hook').review(require('./score-review-graph').withTipPair(final,result,im),im)
	result.systemTrace=require('./score-system-trace').review(require('./score-review-graph').withBoundaryHook(final,result,im),im)
	result.frameFace=require('./score-frame-face').review(require('./score-review-graph').withSystemTrace(final,result,im),im)
	result.repeatedLoop=require('./score-repeated-loop').review(require('./score-review-graph').withFrameFace(final,result,im),im)
	result.forkSharp=require('./score-fork-sharp').review(require('./score-review-graph').withRepeatedLoop(final,result,im),im)
	result.paperOwner=require('./score-paper-owner').review(require('./score-review-graph').withForkSharp(final,result,im),im)
	result.opposedTails=require('./score-opposed-tails').review(require('./score-review-graph').withPaperOwner(final,result,im),im)
	result.paperCircuits=require("./ink-paper-circuits").encode(final.res.graph,im)
	result.flagSync=require('./score-flag-sync').flagSync(r,read('score-pen-row-contact/'+page+'.fill'),system.model)
	result.staffOwnership=require('./score-staff-ownership').ownership(r,read('score-pen-row-contact/'+page+'.fill'),system.model)
	result.voiceForks=require('./score-voice-forks').forks(read('score-pen-row-contact/'+page+'.fill'),system.model)
	result.crossing=require('./score-crossing-review').crossingReview(final,im,read('score-pen-row-contact/'+page+'.fill'))
	counts.pages++
	for(const q of result.requests){
		counts[q.reason==='empty'?'empty':'deficit']++
		for(const a of q.answers){
			const h=r.heads.find(t=>t.id===a.head)
			const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
			const matched=nodes.filter(n=>n.cls==='noteheadWhole'&&maskAt(n,Math.round(h.x),Math.round(h.y)))
			assert.equal(matched.length,1)
			assert.equal(h.duration,null)
			assert(q.bars.length===2&&h.staves.includes(q.staff))
			const metrics=require('../tools/muscima/evaluate').evalPage(page,'data/int-results/integral-pen-row-contact',{ledgerIds:[]})
			assert(metrics.clefTruth.some(t=>t.staff===q.staff&&t.strict&&matched[0].out.includes(t.gt)))
			counts.answers++
			if(a.placements.length)counts.placed++
		}
	}
	fs.writeFileSync('data/int-results/score-pen-row-contact/'+page+'.review.json',JSON.stringify(result))
}
assert.equal(counts.pages,15)
console.log(counts)
