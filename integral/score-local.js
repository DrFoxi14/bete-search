'use strict'
const {sequence}=require('./score-ordered')
const {side}=require('./score-voices')
const intersect=domains=>domains[0].filter(t=>domains.every(d=>d.includes(t)))
const times=s=>[...new Set(s.options.map(o=>o.ticks))].sort((a,b)=>BigInt(a)<BigInt(b)?-1:BigInt(a)>BigInt(b)?1:0)

// Consecutive physical boundaries on each staff. No inferred page edges,
// pickups, missing bars or bar membership from a neighbouring staff.
function emptyBranch(r,bars,interval){
	if(!interval?.reasons.includes('empty')||interval.events.length||
		interval.reasons.some(v=>!['empty','open-ownership'].includes(v)))return null
	const assumptions=new Map(),{staff,open}=interval
	for(const o of open){
		if(o.staff!==staff)return null
		if(o.reason==='bar-or-note'&&interval.bars.includes(o.ref)&&bars.some(b=>b.id===o.ref&&b.hypothesis)&&
			r.signals?.some(t=>t.source==='pen-bar-choice'&&t.staff===staff&&t.bar===o.ref)){
			assumptions.set('bar'+o.ref,{reason:'separator',bar:o.ref})
			continue
		}
		if(!['unplaced','chord-ownership'].includes(o.reason)||o.range!=null)return null
		const stem=r.stems?.find(t=>t.id===o.ref&&t.staff===staff)
		if(!stem||stem.heads.length||stem.beams.length||stem.beamCount||!r.frame?.d)return null
		const [x,y]=r.frame.d
		const ends=[stem.x1*x+stem.y1*y,stem.x2*x+stem.y2*y]
		const i=bars.findIndex((b,j)=>j>0&&ends.every(u=>bars[j-1].U<u&&u<b.U))
		if(i<1||bars[i-2]?.U===bars[i-1].U||bars[i+1]?.U===bars[i].U||interval.bars[0]===bars[i-1].id)return null
		assumptions.set('stem'+o.ref,{reason:'unplaced-stem-stays-in-its-interval',stem:o.ref,bars:[bars[i-1].id,bars[i].id]})
	}
	return [...assumptions.values()]
}
function local(r,m){
	const contours=(r.heads||[]).filter(h=>['pen-whole-contour','pen-row-contour','pen-space-contour','pen-mass-contour','pen-exterior-contour','pen-rim-stem','pen-pocket-rim'].includes(h.source)&&h.hypothesis&&!h.stems.length)
	if(!contours.length)return intervals(r,m)
	// Preserve the unresolved model. The ordered baseline is conditional on
	// none of these contours being events. Each head has ONE choice of owner.
	const unresolved=intervals(r,m)
	const claims=new Set()
	const domains=contours.map(h=>{
		const owners=h.staves.map(staff=>{
			const claim=m.open.find(t=>t.staff===staff&&t.reason==='head-ownership'&&t.ref===h.id)
			if(!claim||!claim.range||claim.range[0]!==claim.range[1])throw Error('Missing contour ownership')
			claims.add(claim)
			return {staff,u:claim.range[0]}
		})
		return {head:h.id,owners}
	})
	const baseline=intervals(r,{...m,open:m.open.filter(t=>!claims.has(t))})
	baseline.assumptions.push('unassigned-stemless-contours')
	const ticks=4n*BigInt(m.unit)
	// Factor alternatives by head. Insertions are relative to the same
	// baseline, never a Cartesian product of independent per-staff votes.
	for(const domain of domains){
		const choices=[{staff:null,reading:'unassigned'}]
		for(const {staff,u} of domain.owners){
			const bars=r.barlines.filter(t=>t.staves.includes(staff)).sort((a,b)=>a.U-b.U)
			const index=bars.findIndex(b=>b.U>=u)
			const choice={staff,reading:'undotted-whole',ticks:String(ticks),u,placements:[]}
			choices.push(choice)
			if(index<=0||bars[index].U===u)continue
			choice.bars=[bars[index-1].id,bars[index].id]
			const side=baseline.sides.find(s=>s.staff===staff&&s.bars.every((v,i)=>choice.bars[i]===v))
			if(!side){
				const empty=baseline.blocked.find(s=>s.staff===staff&&s.bars.every((v,i)=>choice.bars[i]===v))
				const assumptions=emptyBranch(r,bars,empty)
				if(assumptions){
					if(assumptions.length)choice.assumptions=assumptions
					choice.placements.push({option:null,index:0,onset:'0',total:String(ticks)})
				}
				continue
			}
			if(side.events.some(i=>m.vars[i].lo<=u&&u<=m.vars[i].hi))continue
			for(const {option,events} of side.readings){
				const before=events.filter(e=>m.vars[e.id].hi<u)
				const onset=before.reduce((n,e)=>n+BigInt(e.ticks),0n)
				choice.placements.push({option,index:before.length,onset:String(onset),total:String(BigInt(side.options[option].ticks)+ticks)})
			}
		}
		domain.choices=choices
		delete domain.owners
	}
	const adjacency=compareContours(baseline,domains)
	baseline.contours={conditional:true,reconstructed:false,domains,unresolved,adjacency}
	return baseline
}
// Compare a single insertion with every baseline reading on either side.
// Other contours remain unassigned. A clash refutes this branch only.
function compareContours(baseline,domains){
	const trials=[]
	for(const {head,choices} of domains)for(const choice of choices){
		if(!choice.bars||!choice.placements.length)continue
		const [a,b]=choice.bars
		const neighbors=baseline.sides.filter(s=>s.staff===choice.staff&&(s.bars[1]===a||s.bars[0]===b))
		const totals=[...new Set(choice.placements.map(p=>p.total))]
		const support=totals.map(total=>({
			total,options:choice.placements.filter(p=>p.total===total).map(p=>p.option),
			witnesses:neighbors.map(s=>({bars:s.bars,options:s.options.flatMap((o,i)=>o.ticks===total?[i]:[])}))
		}))
		const status=!neighbors.length?'no-neighbor':support.some(t=>t.witnesses.every(w=>w.options.length))?'compatible':'conflict'
		trials.push({head,staff:choice.staff,bars:choice.bars,status,support,...(choice.assumptions?{assumptions:choice.assumptions}:{})})
	}
	return {assumptions:['other-contours-unassigned','local-monophony','complete-adjacent-measures','constant-duration'],trials}
}
function intervals(r,m){
	const sides=[],blocked=[],links=[]
	for(const {id:staff} of r.staves){
		const bars=r.barlines.filter(t=>t.staves.includes(staff)).sort((a,b)=>a.U-b.U||a.id-b.id)
		const uncertain=bars.some(b=>!Number.isFinite(b.U))
		let previous
		for(let i=1;i<bars.length;i++){
			const a=bars[i-1],b=bars[i],pair=[a.id,b.id],reasons=[]
			if(uncertain||a.U>=b.U||bars[i-2]?.U===a.U||bars[i+1]?.U===b.U)reasons.push('unordered-bars')
			const open=m.open.filter(t=>(t.staff===staff||t.staff==null)&&(!t.range||t.range[1]>=a.U&&t.range[0]<=b.U))
			if(open.length)reasons.push('open-ownership')
			const events=m.vars.flatMap((t,j)=>t.kind!=='beam'&&t.staff===staff&&!(t.hi<a.U||t.lo>b.U)?[j]:[])
				.sort((x,y)=>m.vars[x].lo-m.vars[y].lo||x-y)
			if(!events.length)reasons.push('empty')
			if(events.some(j=>!(m.vars[j].lo>a.U&&m.vars[j].hi<b.U)))reasons.push('boundary-contact')
			if(events.some((j,k)=>k&&m.vars[j].lo<=m.vars[events[k-1]].hi))reasons.push('overlap')
			// Only join independent intervals. A spanning beam requires
			// a shared assignment, not a second copy of its variable.
			if(m.independent.some(c=>c.ids.some(j=>events.includes(j))&&c.ids.some(j=>m.vars[j].kind!=='beam'&&!events.includes(j))))reasons.push('external-contact')
			const s=reasons.length?null:side(m,staff,events,true)
			if(s&&!s.options.length)reasons.push('no-complete-reading')
			if(reasons.length){
				blocked.push({staff,bars:pair,reasons,events,open})
				previous=undefined
				continue
			}
			const readings=s.options.map((o,option)=>({option,events:sequence(m,s,o)}))
			if(readings.some(t=>!t.events))throw Error('Missing local order')
			const index=sides.length
			if(previous!==undefined)links.push([previous,index])
			previous=index
			sides.push({...s,bars:pair,readings,shared:a.staves.some(i=>i!==staff&&b.staves.includes(i))})
		}
	}
	const sync=synchronize(sides,links)
	// A duration excess can also be simultaneous ink. Keep a separate
	// witness per feasible partition size and assignment, never infer a
	// particular voice identity from equality of durations.
	const trials=[]
	for(const {ids,requests} of sync.uniform)for(const {id,target} of requests){
		const s=sides[id]
		if(!s.options.some(t=>BigInt(t.ticks)>BigInt(target)))continue
		const alt=side(m,s.staff,s.events),witnesses=[]
		for(const t of alt.options){
			if(t.voices.length<2||t.ticks!==target||t.voices.flat().length!==s.events.length)continue
			const option=s.options.findIndex(q=>q.picks.every((k,j)=>k===t.picks[j]))
			if(option<0)throw Error('Missing local assignment')
			const voices=t.voices.map(voice=>sequence(m,s,{...t,voices:[voice]}))
			witnesses.push({option,voices})
		}
		if(witnesses.length)trials.push({id,target,ids,witnesses})
	}
	return {unit:m.unit,conditional:true,reconstructed:false,assumptions:['local-monophony','complete-listed-inventory','no-tuplets','fixed-chords',...(m.assumptions?.includes('shared-row-as-intersection')?['shared-row-as-intersection']:[]),...(m.assumptions?.includes('outer-mark-as-non-event')?['outer-mark-as-non-event']:[]),...(m.assumptions?.includes('shared-ports-as-flat')?['shared-ports-as-flat']:[]),...(m.assumptions?.includes('row-loop-as-accidental')?['row-loop-as-accidental']:[]),...(m.assumptions?.includes('peer-beam-fill')?['peer-beam-fill']:[]),...(m.assumptions?.includes('exterior-signs-as-non-events')?['exterior-signs-as-non-events']:[])],
		sides,blocked,links,...sync,polyphony:{assumptions:['replace-local-monophony','complete-voices','active-beam-in-one-voice','constant-duration-across-adjacent-complete-bars'],trials}}
}
function synchronize(sides,links){
	const intervals=new Map(),components=sides.map((_,i)=>new Set([i]))
	function join(a,b){
		const group=components[a]
		for(const j of components[b]){
			group.add(j)
			components[j]=group
		}
	}
	const owners=new Set()
	for(const [i,s] of sides.entries()){
		for(const id of s.ids){
			if(owners.has(id))throw Error('Shared incidence outside local interval')
			owners.add(id)
		}
		const key=s.bars.join()
		if(!intervals.has(key))intervals.set(key,[])
		intervals.get(key).push(i)
	}
	const domains=sides.map(times)
	const parallel=[...intervals.values()].map(ids=>{
		for(const j of ids)join(ids[0],j)
		return {ids,ticks:intersect(ids.map(i=>domains[i]))}
	})
	for(const [a,b] of links)join(a,b)
	const uniform=[...new Set(components)].map(group=>{
		const ids=[...group].sort((a,b)=>a-b)
		const ticks=intersect(ids.map(i=>domains[i]))
		const requests=[]
		if(!ticks.length)for(const id of ids){
			const others=ids.filter(i=>i!==id)
			for(const target of intersect(others.map(i=>domains[i])))requests.push({id,target,
				deltas:domains[id].map(t=>String(BigInt(target)-BigInt(t)))})
		}
		return {ids,ticks,requests}
	})
	return {parallel,uniform,uniformAssumption:'constant-duration-across-adjacent-complete-bars'}
}
module.exports={local,synchronize}
