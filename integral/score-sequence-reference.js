'use strict'
// Evaluation only. Check complete monophonic readings without supplying
// reference marks, durations, staff assignments or ordering to the solver.
const {maskAt}=require('../tools/muscima/mung')
function compare({relations:r,res:{graph:g}},trace,{nodes,byId},m,v,ordered){
	const H=new Map(trace.heads),S=new Map(trace.stems)
	const U=n=>(n.left+n.w/2)*r.frame.d[0]+(n.top+n.h/2)*r.frame.d[1]
	const marks=n=>n.out.map(id=>byId.get(id))
	const refs=nodes.filter(n=>/^(notehead|rest)/.test(n.cls))
	const rests=new Map()
	for(const t of r.symbols.filter(t=>t.kind.startsWith('pauză')&&t.edges?.length)){
		const hits=refs.filter(n=>n.cls.startsWith('rest')&&t.edges.every(i=>g.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
		if(hits.length===1)rests.set(t.id,hits[0])
	}
	const events=m.vars.map(t=>t.kind==='rest'?rests.get(t.ref):t.heads?.length===1?byId.get(H.get(t.heads[0])):undefined)
	function fits(e){
		const t=m.vars[e.id],q=t.choices[e.pick],n=events[e.id]
		if(!n||q.reading==='unassigned'||q.revise?.length)return false
		const ms=marks(n)
		const dots=ms.filter(k=>k.cls==='augmentationDot').length
		if(q.d!==dots)return false
		if(t.kind==='rest')return n.cls===({1:'restQuarter',2:'restHalf'})[q.restUnits]||
			!q.restUnits&&n.cls===['restQuarter','rest8th','rest16th'][q.count]
		if(!['noteheadFull','noteheadHalf'].includes(n.cls)||q.hollow!==(n.cls==='noteheadHalf')||!n.out.includes(S.get(t.ref)))return false
		const flags=ms.filter(k=>k.cls.startsWith('flag'))
		const levels=flags.map(k=>['flag8th','flag16th','flag32nd','flag64th'].findIndex(prefix=>k.cls.startsWith(prefix))+1)
		return levels.every(Boolean)&&q.flag===Math.max(0,...levels)&&q.count===ms.filter(k=>k.cls==='beam').length
	}
	const result=[]
	for(const [i,s] of ordered.sides.entries()){
		const [lo,hi]=s.bars.map(id=>r.barlines.find(t=>t.id===id).U)
		const matches=[]
		for(const {option,events:seq} of s.readings){
			if(!seq?.length||!seq.every(fits))continue
			const actual=seq.map(e=>events[e.id])
			const owners=marks(actual[0]).filter(n=>n.cls==='staff'&&actual.every(q=>q.out.includes(n.id)))
			if(owners.length!==1)continue
			const expected=refs.filter(n=>n.out.includes(owners[0].id)&&lo<U(n)&&U(n)<hi).sort((a,b)=>U(a)-U(b))
			if(expected.length!==actual.length||expected.some((n,k)=>n!==actual[k]||k&&U(expected[k-1])>=U(n)))continue
			matches.push({option,staff:owners[0].id,ids:actual.map(n=>n.id),ticks:v.sides[i].options[option].ticks})
		}
		result.push({side:i,bars:s.bars,staff:s.staff,matches})
	}
	return result
}
module.exports={compare}
