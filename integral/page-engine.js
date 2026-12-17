'use strict'
const contourReview=require('./score-contour-review')
const {index}=require('./cross-index')
const {resolve,models}=require('./score-system')
const {explain}=require('./score-history')
const {pageChains}=require('./score-page-chains')
const {trial,continuation}=require('./score-gap-voices')
const {partial}=require('./score-partial')
const stages=`
transfer ledgers staff incidence bridge open anchor reversal chord turn span crossing overhang
shared-tip flag-run island chord-corner fragment lenses common return-cell prefix prefix-chain
rest-ports rest-walk flag-return flag-fork tip-carrier shaft-path open-cell mass-pivot beam-ring
shared-voices double-track inner-arm beam-rungs flag-tail flag-eye flag-incidence bar-choice
space-ring ledger-ring mass-ring mass-fill rim-shaft twin-face ring-dot flag-pocket row-dot
flag-chain flag-cell flag-shared-row flag-row-loop bar-reach rest-row page-profile beam-profile
flag-review row-events beam-end flag-pair group-review quarter-fork port-path flag-triangle
flag-return-row row-arc gap-return group-arm beam-seat row-turn rest-fork row-span row-hook
row-ownership row-pair row-fork row-curl curl-levels row-rest-domain bar-link shaft-end row-circuit
interstaff-mark radial-mark row-stack row-bridge-rest bar-chain gap-turn cross-sign fork-turn
row-bend loose-fork beam-cell opposed-tip flag-window paired-leaves flag-return-mass flat-neighbor bar-overlap flag-joint flag-return-tip flag-stitch flag-shared-end flag-bundle flag-crossing head-junction flag-open-arm flag-ownership bar-components bar-ports bar-row-ends beam-fringe rest-junction exterior-sign beam-witness group-fill beam-splice beam-row-gap exterior-cycles flag-polarity flag-row-return row-voices row-echo row-loop rest-twins flat-ports rest-split-tip row-incidence dot-exterior chord-loops chord-arms beam-interior beam-return row-pivot ledger-pivot shared-axis axis-hook whole-contour row-contour space-contour mass-contour exterior-contour rim-stem pocket-rim return-chord ledger-chord row-chord-dots branch-repeat detached-profile detached-conflict header-column clef-column prefix-profile rim-owner rim-patch level-projection ledger-branch rest-assembly return-rail shaft-turn row-contact
`.trim().split(/\s+/)
const duplicate=stages.find((k,i)=>stages.indexOf(k)!==i)
if(duplicate)throw Error('Duplicate page stage pen-'+duplicate)
const checkpoints=new Set('anchor chord lenses common return-cell prefix prefix-chain flag-incidence mass-fill row-events beam-end group-review shared-voices open-cell flat-neighbor bar-overlap flag-joint rest-junction beam-row-gap row-echo rest-twins flat-ports rest-split-tip chord-arms beam-interior beam-return row-pivot ledger-pivot exterior-contour rim-stem detached-profile detached-conflict header-column clef-column'.split(' '))
const pen=k=>require('./pen-'+k)
const wire=x=>JSON.parse(JSON.stringify(x,(_,v)=>typeof v==='bigint'?String(v):v))
function voices(m,r){
	const v=require('./score-voices').analyze(m)
	v.timeline=require('./score-time').timeline(v,r)
	return wire(v)
}
function advance(k,input,im,motifs,review){
	const r=input.relations
	const run=(list,apply)=>{
		for(const p of list)apply(p)
		return list.length
	}
	if(k==='shaft-path'||k==='port-path'){
		for(const p of pen('shaft-path').paths(input,im,k==='port-path'))r.stems.find(t=>t.id===p.stem).inkPath=p
		return false
	}
	const mod=['beam-witness','group-fill','level-projection'].includes(k)?require('./score-'+k):pen(k)
	switch(k){
	case 'transfer':{
		const n=r.signals.length
		run(mod.proposals(input,motifs.continuity,im),p=>mod.apply(r,p))
		const flags=pen('transfer-flags')
		run(flags.candidates(input,motifs.continuity,im),p=>flags.attach(r,p))
		return r.signals.length!==n
	}
	case 'ledgers':{
		const ctx=index(input)
		return mod.transfer(ctx,im,motifs.continuity).length+pen('enclosed').defer(ctx).length
	}
	case 'staff':return run(mod.candidates(index(input),im),p=>mod.project(r,p))
	case 'incidence':return run(mod.options(r),p=>mod.project(r,p))
	case 'bridge':{
		const ctx=index(input)
		return run(mod.carriers(ctx,im),p=>mod.project(ctx,p))
	}
	case 'open':return run(mod.candidates(index(input)),p=>mod.defer(r,p))
	case 'anchor':{
		const proofs=mod.anchors(input,motifs.route,im),group=pen('anchor-group')
		run(proofs,p=>mod.apply(r,p))
		for(const p of proofs){
			const g=group.groups(input,p,im)
			if(g)group.projectGroup(r,g)
		}
		return proofs.length
	}
	case 'reversal':case 'chord':return run(mod.candidates(input,motifs.route,im),p=>mod.apply(r,p))
	case 'turn':{
		const n=run(mod.candidates(input,im),p=>mod.apply(r,p))
		run(pen('hook').candidates(input,im),p=>mod.apply(r,p,'pauză-optime'))
		return n
	}
	case 'span':return run(mod.spans(input,motifs.junction,im),p=>mod.apply(r,p,input.res))
	case 'crossing':return run(mod.candidates(input,motifs.junction,im),p=>mod.apply(r,p,input.res))
	case 'shared-tip':return run(mod.candidates(input,im),p=>mod.apply(r,p,input.res))
	case 'overhang':{
		const gaps=mod.gaps(input,im)
		if(gaps.length)r.openBeamContacts=gaps
		return gaps.length
	}
	case 'row-rest-domain':case 'row-bridge-rest':{
		const m=wire(resolve(input,true,true)),domain=require('./score-row-rest-domain')
		const report=domain.requests(m,voices(m,r),mod.candidates(input,im))
		const owner=k==='row-rest-domain'?domain:mod
		return run(report.filter(t=>t.proposed),p=>owner.apply(input,p))
	}
	}
	const project=(module,ps)=>run(ps,p=>module.apply(input,p))
	const proofs=review?review.proofs:k==='page-profile'?mod.candidates(input,im,wire(resolve(input,true,true))):mod.candidates(input,im)
	if(k==='rest-walk'){
		const headers=pen('staff-opening')
		return project(headers,headers.openings(input))+project(mod,proofs)
	}
	if(k==='beam-profile'||k==='beam-end'){
		const other=pen(k==='beam-profile'?'row-branch':'rest-three-rows')
		const next=other.candidates(input,im)
		return project(mod,proofs)+project(other,next)
	}
	const n=project(mod,proofs)
	if(k==='fragment'||k==='quarter-fork'){
		const other=pen(k==='fragment'?'row-exit':'row-void')
		return n+project(other,other.candidates(input,im))
	}
	return n
}
function processPage(graph,im,onStage){
	const input=structuredClone(graph),motifs={},history=new Map()
	for(const k of ['continuity','route','junction']){
		const found=pen(k).detect(input.res,input.relations.staves,im)
		motifs[k]=wire({...found,readings:pen('motifs').readings(found)})
	}
	const previous=k=>history.get(k)
	let responses=[],beforeHeader,beforePrefix
	for(const k of stages){
		if(k==='header-column')beforeHeader=structuredClone(input.relations)
		const review=k==='space-contour'?contourReview.review(input,im,wire(resolve(input,true,true))):
			k==='exterior-contour'?contourReview.exteriorReview(input,im,responses):null
		if(review?.responses)responses=review.responses
		if(advance(k,input,im,motifs,review)){
			if(input.brain){
				input.priorBrain=input.brain
				delete input.brain
			}
			input.relations=wire(input.relations)
		}
		if(checkpoints.has(k)){
			const strict=wire(resolve(input,false,false)),fill=wire(resolve(input,true,true))
			const {result}=explain(input.relations,strict,fill,previous,k!=='anchor',!['anchor','chord'].includes(k))
			history.set('pen-'+k,wire(result))
			if(k==='clef-column'){
				const system=require('./score-system-bars').systemBars(input,im,fill)
				beforePrefix=require('./score-header-review').snapshot(fill,system.model)
			}
		}
		onStage?.(k,input)
	}
	const r=input.relations,score={}
	for(const model of models)score[model.suffix.slice(1)||'strict']=wire(resolve(input,model.allowUnlinked,model.reviewFill))
	const m=score.fill,v=voices(m,r),o=wire(require('./score-ordered').ordered(m,v))
	const {result,retired}=explain(r,score.strict,m,previous)
	const chains=wire(pageChains(r,m,v,o))
	const omitted=require('./score-bar-branch').across(r)
	const results=chains.chains.flatMap((c,k)=>c.pending.map(id=>partial(m,v,o,v.timeline.chains[k],c,id,omitted)))
	const gap=v.systems.map((_,id)=>trial(r,m,v,id)).filter(Boolean)
	for(const q of gap)q.continuation=continuation(v,chains.chains,q)
	const systemBars=require('./score-system-bars').systemBars(input,im,m)
	const review=contourReview.reconcile(responses,r,systemBars)
	if(r.signals.some(t=>t.source==='pen-header-column'||t.source==='pen-clef-column')){
		const {snapshot,compare}=require('./score-header-review')
		const prior={...input,relations:beforeHeader}
		const fill=wire(resolve(prior,true,true))
		const system=require('./score-system-bars').systemBars(prior,im,fill)
		review.header=compare(snapshot(fill,system.model),beforePrefix,r.signals)
	}
	if(r.signals.some(t=>t.source==='pen-prefix-profile')){
		const {snapshot,compare}=require('./score-header-review')
		review.prefix=compare(beforePrefix,snapshot(m,systemBars.model),r.signals,['pen-prefix-profile'])
	}
	review.ornamentVoices=require('./score-ornament-voices').ornamentVoices(m,systemBars.model)
	review.triplets=require('./score-triplets').triplets(r,im,m,systemBars.model,input.res.lines)
	review.separated=require('./score-separated').separated(input,m,systemBars,review.triplets.marks)
	review.ownerJoin=require('./score-owner-join').ownership(input,im,m,review.separated?.model||systemBars.model)
	review.emptyRest=require('./score-empty-rest').review(input,im,systemBars,review)
	review.singleEvent=require('./score-single-event').singleEvent(r,m,review.separated?.model||systemBars.model,review.emptyRest.intervals)
	review.rowForks=require('./score-row-forks').review(input,im,m,review.separated?.model||systemBars.model,review)
	review.position=require('./score-position').review(input,im,m,review.separated?.model||systemBars.model,review)
	review.ledgerPorts=require('./score-ledger-ports').review(input,im)
	review.ledgerCore=require('./score-ledger-core').review(input,im,review.ledgerPorts)
	review.ledgerArm=require('./score-ledger-arm').review(input,im,review)
	review.ledgerChain=require('./score-ledger-chain').review(input,im,review)
	review.ledgerOrder=require('./score-ledger-order').review(input,im,review)
	review.dividedChord=require('./score-divided-chord').review(input,im,review,m)
	review.chordRings=require('./score-chord-rings').review(input,im,m)
	review.dotDisplacement=require('./score-dot-displacement').review(input,im)
	review.staffChain=require('./score-staff-chain').review(input,im)
	review.gapStaff=require('./score-gap-staff').review(input,im)
	review.rowEntry=require('./score-gap-staff').rowEntry(input,im)
	review.wholeOwner=require('./score-whole-owner').review(require('./score-review-graph').withRowEntry(input,review,im),review.emptyRest)
	review.beamOwner=require('./score-gap-staff').beamOwner(require('./score-review-graph').withWholeOwner(input,review,im),im)
	review.gapContact=require('./score-gap-staff').gapContact(require('./score-review-graph').withBeamOwner(input,review,im),im)
	review.gapLedger=require('./score-gap-ledger').review(require('./score-review-graph').withGapContact(input,review,im),im)
	review.gapChord=require('./score-gap-chord').review(require('./score-review-graph').withGapLedger(input,review,im),im,review.gapLedger)
	review.gapStack=require('./score-gap-stack').review(require('./score-review-graph').withGapChord(input,review,im),im,review.gapLedger)
	review.staffBridge=require('./score-staff-bridge').review(require('./score-review-graph').withGapStack(input,review,im),im)
	review.isolatedOwner=require('./score-isolated-owner').review(require('./score-review-graph').withStaffBridge(input,review,im),im)
	review.crossedFill=require('./score-crossed-fill').review(require('./score-review-graph').withIsolatedOwner(input,review,im),im)
	review.foldedMark=require('./score-folded-mark').review(require('./score-review-graph').withCrossedFill(input,review,im),im)
	review.gapDot=require('./score-gap-dot').review(require('./score-review-graph').withFoldedMark(input,review,im),im)
	review.boundaryBeam=require('./score-boundary-beam').review(require('./score-review-graph').withGapDot(input,review,im))
	review.tipPair=require('./score-tip-pair').review(require('./score-review-graph').withBoundaryBeam(input,review,im),im)
	review.boundaryHook=require('./score-boundary-hook').review(require('./score-review-graph').withTipPair(input,review,im),im)
	review.systemTrace=require('./score-system-trace').review(require('./score-review-graph').withBoundaryHook(input,review,im),im)
	review.frameFace=require('./score-frame-face').review(require('./score-review-graph').withSystemTrace(input,review,im),im)
	review.repeatedLoop=require('./score-repeated-loop').review(require('./score-review-graph').withFrameFace(input,review,im),im)
	review.forkSharp=require('./score-fork-sharp').review(require('./score-review-graph').withRepeatedLoop(input,review,im),im)
	review.paperOwner=require('./score-paper-owner').review(require('./score-review-graph').withForkSharp(input,review,im),im)
	review.opposedTails=require('./score-opposed-tails').review(require('./score-review-graph').withPaperOwner(input,review,im),im)
	review.paperCircuits=require("./ink-paper-circuits").encode(input.res.graph,im)
	review.writingProfile=require('./page-writing-profile').profile(require('./score-review-graph').withOpposedTails(input,review,im),im)
	review.cellProfile=require('./page-cell-profile').profile(require('./score-review-graph').withOpposedTails(input,review,im),review.paperCircuits,im)
	review.splitCells=require('./page-split-cells').review(require('./score-review-graph').withCellProfile(input,review,im),review.paperCircuits,im,review.cellProfile)
	review.sharpGrid=require('./score-sharp-grid').review(require('./score-review-graph').withSplitCells(input,review,im),im)
	review.gridProfile=require('./score-grid-profile').review(require('./score-review-graph').withSharpGrid(input,review,im),im)
	review.signPorts=require('./score-sign-ports').review(require('./score-review-graph').withGridProfile(input,review,im),im)
	review.signLanes=require('./score-sign-lanes').review(require('./score-review-graph').withSignPorts(input,review,im),im)
	review.loopArms=require('./score-loop-arms').review(require('./score-review-graph').withSignLanes(input,review,im),review.paperCircuits,im)
	review.doubleSharp=require('./score-double-sharp').review(require('./score-review-graph').withLoopArms(input,review,im),im)
	review.chordInk=require('./score-chord-ink').review(require('./score-review-graph').withDoubleSharp(input,review,im),review.paperCircuits,im)
	review.pairedTails=require('./score-paired-tails').review(require('./score-review-graph').withChordInk(input,review,im),im)
	review.signOrder=require('./score-sign-order').review(require('./score-review-graph').withPairedTails(input,review,im),im)
	review.islandSigns=require('./score-island-signs').review(require('./score-review-graph').withSignOrder(input,review,im),im)
	const beforeChords=require('./score-review-graph').project(input,review,im)
	const chordSearch=require('./chord-row-continuation')
	review.chordContinuations=chordSearch.review(beforeChords,im)
	const afterChords=chordSearch.project(beforeChords,review.chordContinuations,im)
	review.contactSharps=require('./chord-contact-sharp').review(afterChords,im)
	review.contactPosition=require('./contact-position').review(afterChords,im)
	review.chordOrder=require('./score-chord-order').review(afterChords.relations,review.contactPosition)
	const paperRow=require('./paper-row').review(afterChords,im,review.contactPosition)
	const coreRow=require('./core-row').review(afterChords,im,review.contactPosition,paperRow)
	const spaceCut=require('./space-cut').review(afterChords,im,review.contactPosition,paperRow,coreRow)
	const whiteBand=require('./white-band').review(afterChords,im,review.contactPosition,paperRow,coreRow,spaceCut)
	const outerRow=require('./outer-row').review(afterChords,im,review.contactPosition,[paperRow,coreRow,spaceCut,whiteBand])
	const staffSteps=require('./score-staff-steps').review(afterChords.relations,review.contactPosition,
		[paperRow,coreRow,spaceCut,whiteBand,outerRow],m,review.separated?.model||systemBars.model)
	review.ledgerSpans=require('./chord-ledger-span').review(afterChords,im)
	review.beamInterior=require('./score-beam-interior').review(beforeChords,im)
	review.barWindows=require('./score-bar-windows').fromPage({graph:input,review:review},im)
	review.flagSync=require('./score-flag-sync').flagSync(r,m,systemBars.model)
	review.staffOwnership=require('./score-staff-ownership').ownership(r,m,systemBars.model)
	review.voiceForks=require('./score-voice-forks').forks(m,systemBars.model)
	review.crossing=require("./score-crossing-review").crossingReview(input,im,m)
	return {conditional:true,reconstructed:false,graph:input,review,paperRow,coreRow,spaceCut,whiteBand,outerRow,staffSteps,score:wire({...score,systemBars,local:require('./score-local').local(r,m),voices:v,ordered:o,evidence:result,retired,
		shared:r.signals.filter(t=>t.source==='pen-shared-voices').map(t=>require('./score-shared-voices').solve(m,t.proof)),
		coexist:chains,'gap-voices':gap,'note-context':require('./score-note-context').review(input,wire(result),m,v),
		partial:{results,unit:m.unit,conditional:true,reconstructed:false,
			assumptions:[...v.assumptions,'local-monophony','all-listed-events','all-levels-on-individually-supported-sides']}})}
}
module.exports={processPage,stages:Object.freeze(stages)}
