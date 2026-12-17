'use strict'
const {sums}=require('./score-feedback')
const {solve}=require('./score-equations')
const positive=xs=>[...xs].filter(t=>t>0n).map(String)
const intersect=(a,b)=>a.filter(t=>b.includes(t))
// Test a time target on the entire incidence closure. In particular a
// beam spanning two bar intervals must receive the same choice in both.
function support(model,bars,target){
	const used=new Set(bars.flatMap(b=>b.events))
	const parts=model.independent.filter(c=>c.ids.some(i=>used.has(i)))
	const ids=parts.flatMap(c=>c.ids),index=new Map(ids.map((i,k)=>[i,k]))
	const rows=parts.flatMap(c=>c.rows.map(j=>model.rows[j]))
		.map(r=>({target:BigInt(r.target),terms:r.terms.map(t=>({id:index.get(t.id),values:t.values.map(BigInt)}))}))
	for(const [k,b] of bars.entries())rows.push({target:BigInt(Array.isArray(target)?target[k]:target),terms:b.events.map(i=>({
		id:index.get(i),values:model.vars[i].choices.map(t=>BigInt(t.ticks))
	}))})
	const components=solve(ids.map(i=>model.vars[i].choices.length),rows)
	if(components.some(c=>!c.witnesses.length))return
	return components.flatMap(c=>c.ids.map((i,k)=>({id:ids[i],choices:c.support[k],pick:c.witnesses[0][k]})))
}
function inventory(r,m){
	const tracks=[]
	for(const {id:staff} of r.staves){
		const bars=r.barlines.filter(t=>t.staves.includes(staff)).sort((a,b)=>a.U-b.U||a.id-b.id)
		const intervals=[]
		tracks.push({staff,intervals})
		if(bars.some(b=>!Number.isFinite(b.U))){tracks.at(-1).unordered=true;continue}
		for(let i=1;i<bars.length;i++){
			const a=bars[i-1],b=bars[i]
			const events=m.vars.flatMap((v,k)=>v.kind!=='beam'&&v.staff===staff&&v.lo<=b.U&&v.hi>=a.U?[k]:[])
				.sort((x,y)=>m.vars[x].lo-m.vars[y].lo||x-y)
			const open=m.open.filter(t=>(t.staff==null||t.staff===staff)&&(!t.range||t.range[0]<=b.U&&t.range[1]>=a.U))
			const reasons=[]
			if(a.U===b.U||bars[i-2]?.U===a.U||bars[i+1]?.U===b.U)reasons.push('unordered')
			if(events.some(j=>m.vars[j].lo<=a.U||m.vars[j].hi>=b.U))reasons.push('boundary')
			if(!events.length)reasons.push('empty')
			const values=reasons.length?null:sums(m,events)
			const totals=values?positive(values.keys()):[]
			if(!reasons.length&&!totals.length)reasons.push('no-positive-sum')
			const overlap=events.some((j,k)=>k&&m.vars[j].lo<=m.vars[events[k-1]].hi)
			intervals.push({bars:[a.id,b.id],events,open,reasons,totals,overlap,zero:values?.has(0n)||reasons.includes('empty')})
		}
	}
	return tracks
}
// A failed window invalidates every extension. Keep inclusion-minimal
// failures and maximal feasible windows, without privileging a partition.
function windows(m,intervals){
	const good=[],bad=[]
	for(let start=0;start<intervals.length;start++){
		let totals=intervals[start].totals,last
		for(let end=start;end<intervals.length&&intervals[end].totals.length;end++){
			const bars=intervals.slice(start,end+1)
			const alternatives=[]
			for(const t of intersect(totals,intervals[end].totals)){
				const choices=support(m,bars,t)
				if(choices)alternatives.push({ticks:t,choices})
			}
			if(!alternatives.length){
				bad.push({start,end})
				break
			}
			totals=alternatives.map(t=>t.ticks)
			last={start,end,alternatives}
		}
		if(last&&last.end>start&&!good.some(t=>t.end>=last.end))good.push(last)
	}
	return {windows:good,conflicts:bad.filter((t,i)=>!bad.slice(i+1).some(q=>q.end<=t.end))}
}
// Test both flanks jointly. A mismatch is a review request only when
// the two neighbours can agree but no joint reading includes the middle.
function requests(m,intervals,only){
	const out=[]
	for(let k=1;k+1<intervals.length;k++){
		if(only!==undefined&&k!==only)continue
		const b=intervals[k]
		if(b.reasons.some(v=>!['empty','no-positive-sum'].includes(v)))continue
		let left=intervals[k-1].totals
		for(let start=k-1;start>=0&&left.length;start--){
			left=intersect(left,intervals[start].totals)
			let targets=left
			for(let end=k+1;end<intervals.length;end++){
				if(out.some(t=>t.index===k&&t.start>=start&&t.end<=end))break
				targets=intersect(targets,intervals[end].totals)
				if(!targets.length)break
				const bars=intervals.slice(start,end+1)
				const alternatives=[]
				for(const t of targets)for(const actual of b.zero?[...b.totals,'0']:b.totals){
					const choices=support(m,bars,bars.map((_,j)=>j+start===k?actual:t))
					if(choices)alternatives.push({target:t,actual,delta:String(BigInt(t)-BigInt(actual)),choices})
				}
				if(!alternatives.length)break
				if(alternatives.some(a=>a.delta==='0'))continue
				const deltas=alternatives.map(t=>BigInt(t.delta))
				const reason=deltas.every(d=>d>0n)?'short':deltas.every(d=>d<0n)?'long':'mixed'
				out.push({index:k,start,end,reason,alternatives,open:bars.some(t=>t.open.length||t.overlap)})
				break
			}
		}
	}
	return out
}
// Counterfactuals only. These replacements may require changing the
// drawing or incidence graph and are never added to the retained choices.
function inspect(r,m,track,request){
	const {bars,events}=track.intervals[request.index]
	const ink=(r.unexplained||[]).filter(t=>t.measures?.some(q=>q.staff===track.staff&&
		q.bars[0]===bars[0]&&q.bars[1]===bars[1])).map(t=>({kind:t.kind,id:t.id,edges:t.edges||[]}))
	const checks=[]
	for(const [alternative,a] of request.alternatives.entries()){
		for(const {id,choices} of a.choices){
			if(!events.includes(id))continue
			const v=m.vars[id]
			for(const pick of choices){
				const ticks=BigInt(v.choices[pick].ticks)
				const required=ticks+BigInt(a.delta)
				if(ticks>0n&&required>=0n)checks.push({alternative,id,pick,kind:v.kind,ref:v.ref,
					from:String(ticks),required:String(required)})
			}
		}
	}
	return {bars,ink,checks}
}
function analyze(r,m){
	const tracks=inventory(r,m)
	for(const track of tracks){
		Object.assign(track,windows(m,track.intervals),{requests:requests(m,track.intervals)})
		for(const q of track.requests)q.inspect=inspect(r,m,track,q)
	}
	return {conditional:true,reconstructed:false,unit:String(m.unit),tracks,
		assumptions:['listed-events-only','single-voice','equal-complete-bars-within-window','no-tuplets','fixed-ownership']}
}
function fromPage(output,im){
	const {input}=require('./score-writing-profile').prepared(output,im)
	const model=require('./score-system').resolve(input,true,true)
	const result=analyze(input.relations,model)
	result.variables=model.vars.map(({kind,ref,staff,choices})=>({kind,ref,staff:staff??null,
		ticks:choices.map(t=>t.ticks==null?null:String(t.ticks))}))
	return result
}
module.exports={inventory,support,windows,requests,analyze,fromPage}
