'use strict'
const {solve,conflict}=require('./score-equations')
const rowRest=t=>t.source==='pen-return-rail'||t.source==='pen-row-rest-domain'||t.source==='pen-row-bridge-rest'
const restCounts=new Map([['pauză-doime',0],['pauză-pătrime',0],['pauză-optime',1],['pauză-șaisprezecime',2]])
const dotKinds=new Set(['punct-ambiguu','punct-pe-contur-ambiguu','punct-pe-ramură-ambiguu'])
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function compile({relations:r,res},allowUnlinked=false,reviewFill=false){
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const vars=[],rows=[],open=[],spans=[]
	const push=t=>{vars.push(t);return vars.length-1}
	const heads=new Map(r.heads.map(h=>[h.id,h]))
	const beams=new Map(),notes=new Map()
	const block=(staff,reason,ref,points=[])=>{
		const range=points.length&&points.every(Number.isFinite)?[Math.min(...points),Math.max(...points)]:null
		open.push({staff,reason,ref,range})
	}
	for(const t of r.signals)if(t.source==='pen-repeated-loop'){
		const [head]=t.prior.heads
		block(head.staff,'loop-or-head',t.prior.stems[0].id,[U(head)])
	}
	for(const t of r.signals)if(t.source==='pen-frame-face'){
		const [head]=t.prior.heads
		block(head.staff,'frame-or-head',t.prior.stems[0].id,[U(head)])
	}
	for(const t of r.signals)if(t.source==='pen-crossed-fill'){
		const [stem]=t.prior.stems
		for(const staff of t.staves)block(staff,'crossed-fill',stem.id,t.prior.heads.map(U))
	}
	for(const t of r.signals)if(t.source==='pen-isolated-owner'){
		const [head]=t.prior.heads
		for(const staff of t.staves)block(staff,'isolated-owner',head.id,[U(head)])
	}
	for(const t of r.signals)if(['pen-common','pen-return-cell','pen-prefix','pen-prefix-chain'].includes(t.source)){
		const points=(t.prior.heads||[t.prior.head]).map(U)
		for(const staff of t.staves)block(staff,'unresolved-mark',t.symbol,points)
	}
	for(const t of r.signals.filter(t=>t.source==='pen-bar-choice')){
		const b=r.barlines.find(b=>b.id===t.bar)
		block(t.staff,'bar-or-note',t.bar,[b.U,...t.prior.heads.map(U)])
	}
	for(const t of r.signals.filter(t=>t.source==='pen-bar-overlap')){
		const points=[...t.prior.heads.map(U),...r.barlines.filter(b=>t.bars.includes(b.id)).map(b=>b.U)]
		for(const id of t.staves)block(id,'bar-or-note',t.proof.stem,points)
	}
	for(const t of r.signals.filter(t=>t.source==='pen-flag-joint'||t.source==='pen-flag-return-tip')){
		const group=[t.proof.stem,...t.proof.peers].map(id=>r.stems.find(s=>s.id===id))
		const points=[...t.prior.heads,...group.flatMap(s=>s.heads.map(i=>heads.get(i)))].map(U)
		block(t.proof.staff,'note-or-flag',t.proof.other,points)
	}
	const splices=new Map()
	if(allowUnlinked)for(const t of r.signals.filter(t=>t.source==='pen-beam-splice')){
		const id=t.proof.stem
		if(splices.has(id)||!t.family.includes(t.proof.beam)||r.beams.some(b=>b.stems.includes(id)))throw Error('Invalid alternative contact')
		splices.set(id,t.family)
	}
	const gaps=new Map()
	for(const b of r.beams){
		const choices=[{take:0},...(b.multiplicity||[1]).map(take=>({take}))]
		if(b.optionalContact!==undefined){
			if(b.stems.length!==2||!b.stems.includes(b.optionalContact)||b.multiplicity||b.optionalRung!==undefined)
				throw Error('Invalid shared row contact')
			choices.push({take:1,omitStem:b.optionalContact})
		}
		if(b.optionalRung!==undefined){
			if(!b.stems.includes(b.optionalRung)||b.multiplicity)throw Error('Invalid intermediate contact')
			choices.push({take:1,omitStem:b.optionalRung})
		}
		if(allowUnlinked)for(const p of r.openBeamContacts||[])if(p.beam===b.id){
			for(const {stem} of p.contacts){
				if(gaps.has(stem)||r.beams.some(t=>t.stems.includes(stem)))throw Error('Conflicting optional beam contact')
				gaps.set(stem,b.id)
				for(const opt of choices.slice(1))choices.push({take:1,acrossPaper:[...(opt.acrossPaper||[]),stem]})
			}
		}
		for(const [id,family] of splices)if(family.includes(b.id)){
			for(const opt of choices.slice(1))choices.push({...opt,splice:[...(opt.splice||[]),id]})
		}
		beams.set(b.id,push({kind:'beam',ref:b.id,choices}))
	}
	// The flag and group readings compete for one observed carrier.
	// Only the open model admits contacts across paper.
	const runs=new Map()
	if(allowUnlinked)for(const p of r.openFlagRuns||[]){
		const beam=r.beams.find(b=>b.id===p.beam)
		if(!beam||beam.stems.length!==1||beam.stems[0]!==p.anchor||!p.stems.includes(p.anchor)||p.stems.length<2)throw Error('Missing flag anchor')
		for(const id of p.stems){
			const s=r.stems.find(t=>t.id===id)
			const linked=id===p.anchor?[p.beam]:[]
			if(!s||s.beams.join()!==linked.join()||s.beamCount||gaps.has(id)||runs.has(id))throw Error('Conflicting flag run')
			runs.set(id,p)
		}
	}
	// A detached path has no physical incidences. Append its variable
	// after all events so the closed graph keeps the same event IDs.
	const islands=new Map()
	if(allowUnlinked)for(const [i,p] of (r.detachedRuns||[]).entries()){
		if(p.stems.filter(id=>!p.optional.includes(id)).length<2||
			p.optional.some(id=>!p.stems.includes(id))||new Set(p.optional).size!==p.optional.length)throw Error('Invalid detached run')
		for(const id of p.stems){
			const s=r.stems.find(t=>t.id===id)
			if(!s||s.beams.length||s.beamCount||gaps.has(id)||runs.has(id)||islands.has(id))throw Error('Conflicting detached run')
			islands.set(id,i)
		}
	}
	const event=(kind,ref,staff,points,choices,extra={})=>{
		if(!points.length||!points.every(Number.isFinite))block(staff,'unplaced',ref)
		return push({kind,ref,staff,lo:Math.min(...points),hi:Math.max(...points),choices,duration:null,...extra})
	}
	for(const h of r.heads){
		if(['pen-whole-contour','pen-row-contour','pen-space-contour','pen-mass-contour','pen-exterior-contour','pen-rim-stem','pen-pocket-rim'].includes(h.source)){
			for(const staff of h.staves)block(staff,'head-ownership',h.id,[U(h)])
		}else if(h.stems.length!==1||!r.stems.some(s=>s.id===h.stems[0]&&s.heads.includes(h.id)))block(h.staff,'head-ownership',h.id,[U(h)])
	}
	for(const s of r.stems){
		const hs=s.heads.map(i=>heads.get(i)),points=hs.filter(Boolean).map(U)
		if(!hs.length||hs.some(h=>!h||h.staff!==s.staff||!h.stems.includes(s.id)))block(s.staff,'chord-ownership',s.id,points)
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i)))
		for(const t of signals.filter(t=>t.kind==='conflict-linie-suplimentară')){
			for(const id of t.staves)block(id,'ledger-contact',s.id,points)
		}
		for(const t of signals.filter(t=>t.kind==='lectură-incidență')){
			for(const id of t.staves)block(id,'staff-choice',s.id,points)
		}
		for(const t of signals.filter(t=>t.source==='pen-shared-axis')){
			block(s.staff,'open-anchor',s.id,[...points,...t.prior.heads.map(U)])
		}
		for(const t of signals.filter(t=>t.source==='pen-ledger-pivot')){
			for(const staff of t.staves)block(staff,'open-anchor',s.id,[...points,U(t.prior.head)])
		}
		for(const t of signals.filter(t=>t.source==='pen-reversal')){
			for(const staff of t.staves)block(staff,'open-anchor',s.id)
		}
		for(const t of signals.filter(t=>t.source==='pen-head-junction'))block(s.staff,'open-anchor',s.id,[...points,U(t.prior.head)])
		if(signals.some(t=>t.source==='pen-space-ring'))block(s.staff,'detached-ring',s.id,points)
		if(signals.some(t=>t.source==='pen-chord'))block(s.staff,'open-chord',s.id,points)
		if(signals.some(t=>t.source==='pen-anchor'))block(s.staff,'open-anchor',s.id)
		if(signals.some(t=>t.source==='pen-double-track'||t.source==='pen-mass-pivot'||t.source==='pen-bridge'||t.source==='pen-open-cell'||t.source==='pen-open'))block(s.staff,'open-bridge',s.id,points)
		const flags=signals.filter(t=>t.kind==='steag-ambiguu')
		const dots=signals.filter(t=>dotKinds.has(t.kind))
		if([...flags,...dots].some(t=>t.stems?.length!==1||t.stems[0]!==s.id))block(s.staff,'shared-mark',s.id,points)
		const alternatives=s.alternatives||[]
		if(signals.some(t=>t.source==='pen-boundary-beam'))block(s.staff,'beam-or-boundary',s.id,points)
		const counts=sorted([s.beamCount,...(splices.has(s.id)||gaps.has(s.id)||runs.has(s.id)||islands.has(s.id)?[1]:[]),...alternatives.filter(a=>a.source!=='steag').map(a=>a.beamCount)].filter(n=>Number.isSafeInteger(n)&&n>=0))
		const options=[...counts.map(n=>[n,0]),...sorted(flags.flatMap(t=>[t.flags,t.priorLevel]).filter(n=>Number.isSafeInteger(n)&&n>0)).map(n=>[0,n])]
		const choices=[]
		const fill=h=>h?.hollow==null||h.alternatives?.some(a=>a.fill!=null)
		const marks=sorted([0,...dots.map(t=>t.dots).filter(n=>Number.isSafeInteger(n)&&n>0)])
		// In an ordinary chord all attached heads share the duration.
		// Keep contrary ink observations on the branch that would revise them.
		const alternativesForFill=[]
		for(const [count,flag] of options)for(const d of marks){
			for(const hollow of count||flag?[false]:[false,true]){
				const revise=hs.filter(h=>!fill(h)&&h.hollow!==hollow).map(h=>h.id)
				const value={count,flag,d,hollow}
				if(!revise.length)choices.push(value)
				else alternativesForFill.push({...value,revise})
			}
		}
		// An interior paper pocket can be a void in a filled head. Only
		// the branch taking the witnessed flag may revise this observation.
		for(const t of signals.filter(t=>t.source==='pen-flag-pocket'&&t.proof.stem===s.id)){
			if(hs.length!==1||hs[0].id!==t.proof.head||!hs[0].hollow||!flags.some(f=>f.flags===t.proof.flags))
				throw Error('Invalid conditional flag incidence')
			choices.push(...alternativesForFill.filter(o=>o.flag===t.proof.flags))
		}
		if(reviewFill&&!choices.length&&hs.length&&hs.every(h=>h&&h.stems.length===1&&h.stems[0]===s.id)){
			const owners=new Set(hs.map(h=>h.staff))
			const shared=owners.size>1&&owners.has(s.staff)&&[...owners].every(id=>r.staves.some(t=>t.id===id))
				&&hs.some(h=>!fill(h)&&h.hollow===true)&&hs.some(h=>!fill(h)&&h.hollow===false)
			if(shared){
				// Conditional common duration only. Neither staff may use it to close a bar.
				for(const staff of owners)if(staff!==s.staff)block(staff,'chord-ownership',s.id,points)
				for(const option of alternativesForFill)choices.push({...option,conditionalStaves:sorted([...owners])})
			}else if(owners.size===1&&owners.has(s.staff))choices.push(...alternativesForFill)
		}
		if(signals.some(t=>t.source==='pen-ledger-ring'||t.source==='pen-row-events'||['pen-flag-pair','pen-gap-return','pen-row-turn','pen-row-span','pen-row-curl'].includes(t.source)&&t.kind==='ancoră-ambiguă')){
			if(s.beams.length||s.beamCount||gaps.has(s.id)||runs.has(s.id)||islands.has(s.id))throw Error('Conflicting ledger event')
			choices.push({reading:'unassigned',count:0,flag:0,d:0,hollow:false})
		}
		for(const t of signals.filter(t=>t.source==='pen-row-fork')){
			if(hs.length!==1||s.beams.length||s.beamCount||flags.length||dots.length||gaps.has(s.id)||runs.has(s.id)||islands.has(s.id))
				throw Error('Conflicting fork incidence')
			choices.push({reading:'unassigned',interstaff:t.proof.kind==='loop',count:0,flag:0,d:0,hollow:false})
		}
		if(signals.some(t=>t.source==='pen-staff-opening'&&t.stems.includes(s.id))){
			if(s.beams.length||s.beamCount||runs.has(s.id)||islands.has(s.id)||gaps.has(s.id))throw Error('Opening conflicts with beam')
			choices.push({reading:'unassigned',header:true,count:0,flag:0,d:0,hollow:false})
		}
		// The mass is a chord member only when it is not the inner flag.
		for(const t of flags.filter(t=>t.source==='pen-flag-return-row')){
			if(flags.length!==1||hs.length!==1||hs[0].id!==t.proof.head||t.prior.inner.id!==t.proof.inner)
				throw Error('Invalid competing chord')
			points.push(U(t.prior.inner))
			for(const c of choices)if(!c.flag)c.heads=t.prior.stem.heads
			for(const c of choices.filter(q=>q.flag===1))choices.push({...c,flag:2,innerMass:t.proof.mass})
		}
		const id=event('stem',s.id,s.staff,points,choices,{heads:s.heads})
		const conflicts=flags.filter(t=>t.ownership).map(t=>t.ownership)
		if(conflicts.length){
			if(choices.some(t=>t.flag&&t.count))throw Error('Shared ink counted twice')
			vars[id].flagOwnership=conflicts
		}
		notes.set(s.id,id)
		const bars=r.beams.filter(b=>b.stems.includes(s.id)).map(b=>b.id)
		if(sorted(s.beams).join()!==sorted(bars).join())block(s.staff,'beam-contact',s.id,points)
		// A listed count can depend on a contact absent from this graph.
		// In the counterfactual model expose that debt on the choice itself.
		const capacity=r.beams.filter(b=>bars.includes(b.id)).reduce((n,b)=>n+Math.max(...(b.multiplicity||[1])),0)
		for(const t of choices)t.unlinked=allowUnlinked?Math.max(0,t.count-capacity):0
		const family=splices.get(s.id)
		const optional=gaps.get(s.id)
		const run=runs.get(s.id)
		if(run){
			for(const t of choices)if(t.count)t.flagRun=run.anchor
			if(s.id!==run.anchor)bars.push(run.beam)
		}
		const island=islands.get(s.id)
		if(island!==undefined)for(const t of choices)if(t.count)t.detachedRun=island
		const terms=[{id,values:choices.map(t=>BigInt(!family&&optional===undefined&&!run&&island===undefined?t.count-t.unlinked:t.count))}]
		if(family){
			if(optional!==undefined||run||island!==undefined||bars.length)throw Error('Competing alternative contact')
			for(const t of choices)if(t.count)t.spliceFamily=family
			bars.push(...family)
		}
		if(optional!==undefined){
			for(const t of choices)if(t.count)t.acrossPaper=optional
			bars.push(optional)
		}
		for(const i of bars){
			const beam=beams.get(i)
			const values=vars[beam].choices.map(t=>family?(t.splice?.includes(s.id)?-1n:0n):t.omitStem===s.id?0n:i===optional?(t.acrossPaper?.includes(s.id)?-1n:0n):-BigInt(t.take))
			terms.push({id:beam,values})
		}
		rows.push({kind:'incidence',stem:s.id,target:0n,terms})
		for(const t of signals.filter(t=>t.source==='pen-beam-end')){
			if(bars.length!==2||!bars.includes(t.child)||!bars.includes(t.proof.parent))throw Error('Missing beam parent')
			const child=beams.get(t.child)
			rows.push({kind:'incidence',stem:s.id,target:0n,terms:[
				{id,values:choices.map(q=>q.count===2?1n:0n)},
				{id:child,values:vars[child].choices.map(q=>-BigInt(q.take))}
			]})
		}
		// In a one-stem secondary branch the main beam is required.
		// The second incidence prevents the branch replacing its parent.
		for(const t of signals.filter(t=>t.source==='pen-beam-rungs')){
			const beam=beams.get(t.proof.beam)
			if(bars.length!==2||!bars.includes(t.proof.parent)||!bars.includes(t.proof.beam))throw Error('Missing intermediate contact')
			rows.push({kind:'incidence',stem:s.id,target:0n,terms:[
				{id,values:choices.map(q=>BigInt(q.count-1))},
				{id:beam,values:vars[beam].choices.map(q=>q.omitStem===s.id?0n:-BigInt(q.take))}
			]})
		}
		for(const t of signals.filter(t=>t.source==='pen-inner-arm'||['pen-row-pair','pen-group-review','pen-group-arm','pen-beam-seat'].includes(t.source)&&t.proof.kind==='branch')){
			const child=r.beams.filter(b=>b.parent===t.proof.parent&&b.stems.includes(s.id))
			if(child.length!==1||bars.length!==2||!bars.includes(t.proof.parent)||!bars.includes(child[0].id)||
				choices.some(q=>q.count<1||q.count>2||q.flag||q.unlinked))throw Error('Invalid secondary beam domain')
			const arm=beams.get(child[0].id)
			rows.push({kind:'incidence',stem:s.id,target:0n,terms:[
				{id,values:choices.map(q=>BigInt(q.count-1))},
				{id:arm,values:vars[arm].choices.map(q=>-BigInt(q.take))}
			]})
		}
	}
	for(const b of r.beams)if(b.stems.some(i=>!notes.has(i)))open.push({reason:'missing-stem',ref:b.id})
	const edges=new Map(res.graph.edges.map(e=>[e.id,e]))
	for(const t of r.symbols)if(restCounts.has(t.kind)||rowRest(t)){
		const points=t.edges.flatMap(i=>edges.get(i).points.map(([x,y])=>U({x,y})))
		const choices=[{count:restCounts.get(t.kind),flag:0,d:0,hollow:false}]
		if(rowRest(t)){
			choices.length=0
			for(const restUnits of [2,4])choices.push({reading:'rest',count:0,flag:0,d:0,hollow:false,restUnits})
			choices.push({reading:'unassigned',count:0,flag:0,d:0,hollow:false})
		}
		if(t.kind==='pauză-doime'||rowRest(t)){
			if(t.kind==='pauză-doime')choices[0].restUnits=2
			for(const id of t.masses||[]){
				const m=res.graph.masses[id]
				for(const [y,x,z] of m.runs)points.push(U({x,y}),U({x:z,y}))
			}
		}
		if(t.source==='page-writing-profile'||t.source==='pen-rest-assembly'||t.source==='pen-rest-split-tip'||t.source==='pen-flat-ports'||t.source==='pen-rest-twins'||t.source==='pen-row-echo'||t.source==='pen-row-voices'||t.source==='pen-rest-junction'||t.source==='pen-gap-turn'||t.source==='pen-row-arc'||t.source==='pen-row-span'||t.source==='pen-rest-fork'||t.source==='pen-rest-walk'||t.source==='pen-rest-row'||t.source==='pen-page-profile'||t.source==='pen-row-events'||t.source==='pen-rest-three-rows'||t.source==='pen-group-review'||t.source==='pen-quarter-fork'&&!t.competingNote){
			choices[0].reading='rest'
			choices.push({reading:'unassigned',count:0,flag:0,d:0,hollow:false})
		}
		if(t.source==='pen-turn'||t.source==='pen-folded-mark'||t.source==='pen-rest-ports'||t.source==='pen-quarter-fork'&&t.competingNote){
			const saved=r.signals.find(q=>q.source===t.source&&q.symbol===t.id)?.prior
			const prior=(t.source==='pen-rest-ports'||t.source==='pen-folded-mark')&&saved?{head:saved.heads[0],stem:saved.stems[0],signals:saved.signals}:saved
			// Compile the competing isolated note in its original context.
			// Both readings occupy one event, even when their ticks agree.
			if(prior&&prior.head.staff===t.staff&&prior.stem.staff===t.staff&&
				!prior.stem.beams.length&&!prior.stem.beamCount){
				const local={frame:r.frame,heads:[prior.head],stems:[prior.stem],signals:prior.signals||(prior.flag?[prior.flag]:[]),
					beams:[],symbols:[],staves:[],barlines:[]}
				const note=compile({relations:local,res},allowUnlinked,reviewFill)
				const alternatives=note.vars[0].choices.filter(q=>!q.count)
				if(!note.open.length&&alternatives.length){
					points.push(U(prior.head))
					choices[0].reading='rest'
					for(const q of alternatives)choices.push({...q,reading:'note',stem:prior.stem.id,head:prior.head.id})
				}
			}
			if(choices.length===1)block(t.staff,'open-rest',t.id,points)
		}
		event('rest',t.id,t.staff,points,choices)
	}
	if(allowUnlinked)for(const [i,p] of (r.detachedRuns||[]).entries()){
		const core=p.stems.filter(k=>!p.optional.includes(k))
		const choices=[{take:0,acrossPaper:[]},{take:1,acrossPaper:core}]
		for(const k of p.optional)for(const t of choices.slice(1))choices.push({take:1,acrossPaper:[...t.acrossPaper,k]})
		const id=push({kind:'beam',ref:'detached/'+i,conditional:true,choices})
		for(const stem of p.stems){
			const row=rows.find(t=>t.kind==='incidence'&&t.stem===stem)
			row.terms.push({id,values:choices.map(t=>t.acrossPaper.includes(stem)?-1n:0n)})
		}
	}
	const scale=Math.max(0,...vars.flatMap(t=>t.kind==='beam'?[]:t.choices.map(c=>c.count+c.flag+c.d)))
	const unit=1n<<BigInt(scale)
	for(const t of vars)if(t.kind!=='beam')for(const c of t.choices){
		c.ticks=c.reading==='unassigned'?0n:c.restUnits?BigInt(c.restUnits)*unit:((2n<<BigInt(c.d))-1n)<<BigInt(scale-c.d-c.count-c.flag+Number(c.hollow))
	}
	// A shared physical bar is one time boundary even when the staves
	// have different internal subdivisions. Never infer a time signature.
	for(const a of r.staves)for(const b of r.staves.filter(s=>s.id>a.id)){
		const bars=r.barlines.filter(t=>t.staves.includes(a.id)&&t.staves.includes(b.id)&&Number.isFinite(t.U)).sort((x,y)=>x.U-y.U||x.id-y.id)
		for(let k=1;k<bars.length;k++){
			const l=bars[k-1],h=bars[k],staves=[a.id,b.id],terms=[],reasons=[]
			if(l.U===h.U)reasons.push('coincident-bars')
			for(const staff of staves){
				if(open.some(t=>(t.staff===staff||t.staff==null)&&(!t.range||t.range[1]>=l.U&&t.range[0]<=h.U)))reasons.push('open-ownership')
				const before=terms.length
				for(const [id,t] of vars.entries()){
					if(t.kind==='beam'||t.staff!==staff||t.hi<l.U||t.lo>h.U)continue
					if(t.lo<=l.U||t.hi>=h.U){reasons.push('boundary-contact');continue}
					terms.push({id,values:t.choices.map(c=>staff===a.id?c.ticks:-c.ticks)})
				}
				if(!terms.slice(before).some(term=>vars[term.id].choices.every(c=>c.reading!=='unassigned')))reasons.push('empty-side')
			}
			const span={staves,bars:[l.id,h.id],reasons:[...new Set(reasons)],events:terms.map(t=>t.id)}
			spans.push(span)
			if(!reasons.length)rows.push({kind:'synchrony',span:spans.length-1,target:0n,terms})
		}
	}
	return {allowUnlinked,reviewFill,unit,vars,rows,open,spans,assumptions:['listed-symbols-and-contacts',...(r.signals.some(t=>t.source==='pen-beam-witness'||t.source==='pen-group-fill')?['peer-beam-fill']:[]),...(r.signals.some(t=>t.source==='pen-exterior-sign'||t.source==='pen-exterior-cycles')?['exterior-signs-as-non-events']:[]),...(r.signals.some(t=>t.source==='pen-row-loop'&&t.proof.form==='natural')?['row-loop-as-accidental']:[]),...(r.signals.some(t=>t.source==='pen-flat-ports'&&t.proof.form==='flat')?['shared-ports-as-flat']:[]),...(r.signals.some(t=>t.source==='pen-rest-split-tip'&&t.proof.form==='mark')?['outer-mark-as-non-event']:[]),...(r.signals.some(t=>t.source==='pen-row-incidence')?['shared-row-as-intersection']:[]),'one-voice-per-staff','no-tuplets','complete-flags-dots-and-rests','fixed-chords','common-bar-times',...(r.signals.some(t=>t.source==='pen-beam-end-history')?['alternative-beam-end']:[]),...(r.signals.some(t=>t.source==='pen-flag-pair')?['alternative-flag-pair']:[]),...(r.signals.some(t=>t.source==='pen-group-review')?['alternative-group-review']:[])]}
}
function resolve(input,allowUnlinked=false,reviewFill=false){
	const model=compile(input,allowUnlinked,reviewFill)
	const sizes=model.vars.map(v=>v.choices.length)
	const components=solve(sizes,model.rows)
	for(const c of components)if(!c.witnesses.length)c.conflict=conflict(sizes,model.rows,c)
	// Equal elapsed time does not imply equal sums of durations in
	// polyphony. Keep witnesses independent of the single-voice premise.
	if(reviewFill){
		const incidence=model.rows.flatMap((row,i)=>row.kind==='incidence'?[i]:[])
		const independent=solve(sizes,incidence.map(i=>model.rows[i]))
		for(const part of independent){
			part.rows=part.rows.map(i=>incidence[i])
			for(const [k,id] of part.ids.entries()){
				const v=model.vars[id],full=components.find(c=>c.ids.includes(id))
				const projected=full.support[full.ids.indexOf(id)]
				v.retained=part.support[k]
				v.excludedOnlyBySynchrony=v.retained.filter(a=>!projected.includes(a))
			}
		}
		model.independent=independent
	}
	return {...model,components,status:'conditional',reconstructed:false}
}
const models=[
	{suffix:'',allowUnlinked:false,reviewFill:false},
	{suffix:'.open',allowUnlinked:true,reviewFill:false},
	{suffix:'.fill',allowUnlinked:true,reviewFill:true}
]
module.exports={compile,resolve,models}
