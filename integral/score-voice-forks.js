'use strict'
// An ordered event advances either the earlier clock or, at a meeting,
// both clocks together. A common event is recorded once. Lane numbers
// are interchangeable, so fix only the first split's orientation.
function schedules(durations,blocks){
	const ticks=durations.map(BigInt),lanes=[],out=[]
	if(ticks.length!==blocks.length||ticks.some(t=>t<=0n))throw Error('Invalid voice inventory')
	const assigned=new Map()
	function walk(i,a,b,split){
		if(i===ticks.length){
			if(a===b)out.push({ticks:String(a),lanes:lanes.join('')})
			return
		}
		const t=ticks[i],block=blocks[i]
		if(a===b){
			lanes.push('s')
			walk(i+1,a+t,b+t,split)
			lanes.pop()
		}
		const options=a<b?[0]:a>b?[1]:split?[0,1]:[0]
		for(const lane of options){
			const prior=assigned.get(block)
			if(prior!==undefined&&prior!==lane)continue
			assigned.set(block,lane)
			lanes.push(lane)
			walk(i+1,lane===0?a+t:a,lane===1?b+t:b,true)
			lanes.pop()
			if(prior===undefined)assigned.delete(block)
		}
	}
	walk(0,0n,0n,false)
	return out
}
// Reuse each complete local incidence solution. Beam membership is
// conditional on its actual choice, including optional and omitted ends.
function blocksFor(s,option,rows){
	const parent=new Map(),pick=new Map(s.ids.map((id,j)=>[id,option.picks[j]]))
	function root(i){
		while(parent.has(i))i=parent.get(i)
		return i
	}
	for(const row of rows){
		const [stem,...beams]=row.terms
		if(!pick.has(stem.id))continue
		for(const t of beams){
			if(!pick.has(t.id))throw Error('Incomplete incidence component')
			if(BigInt(t.values[pick.get(t.id)])===0n)continue
			const a=root(stem.id),b=root(t.id)
			if(a!==b)parent.set(a,b)
		}
	}
	return s.events.map(root)
}
const sort=(a,b)=>BigInt(a)<BigInt(b)?-1:BigInt(a)>BigInt(b)?1:0
function forks(m,model){
	const rows=m.rows.filter(t=>t.kind==='incidence')
	const sides=model.sides.map(s=>{
		const byTime=new Map()
		for(const reading of s.readings){
			const option=s.options[reading.option]
			if(reading.events.length!==s.events.length||reading.events.some((e,i)=>e.id!==s.events[i]))throw Error('Incomplete voice order')
			const blocks=blocksFor(s,option,rows)
			for(const {ticks,lanes} of schedules(reading.events.map(e=>e.ticks),blocks)){
				if(!byTime.has(ticks))byTime.set(ticks,[])
				byTime.get(ticks).push([reading.option,lanes])
			}
		}
		return [...byTime.keys()].sort(sort).map(ticks=>({ticks,choices:byTime.get(ticks)}))
	})
	const groups=model.uniform.map(({ids,ticks})=>{
		const common=sides[ids[0]].map(t=>t.ticks).filter(t=>ids.every(i=>sides[i].some(d=>d.ticks===t)))
		const reviews=[]
		for(const id of ids){
			const side=model.sides[id]
			const signatures=new Set(side.readings.filter(r=>ticks.includes(side.options[r.option].ticks)).map(r=>r.events.map(e=>e.pick).join()))
			if(signatures.size!==1)continue
			const alternatives=sides[id].filter(t=>common.includes(t.ticks)).flatMap(t=>t.choices.filter(([option,lanes])=>
				lanes.includes('0')||!signatures.has(side.readings[option].events.map(e=>e.pick).join())))
			if(alternatives.length)reviews.push({id,alternatives:alternatives.length})
		}
		return {ids,common,reviews}
	})
	return {conditional:true,reconstructed:false,assumptions:['complete-listed-events','ordered-onsets','one-or-two-voices','active-beam-component-in-one-lane','equal-clocks-at-rejoin','constant-duration-in-group'],sides,groups}
}
module.exports={schedules,blocksFor,forks}
