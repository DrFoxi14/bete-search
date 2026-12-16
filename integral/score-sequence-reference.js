'use strict'
// Evaluation only. Check complete monophonic readings without supplying
// reference marks, durations, staff assignments or ordering to the solver.
const {pixels}=require('./gap-mass')
const {maskAt}=require('../tools/muscima/mung')
function compare({relations:r,res:{graph:g}},trace,{nodes,byId},m,v,ordered,{chords=false,revision=null,inspect=null}={}){
	const H=new Map(trace.heads),S=new Map(trace.stems)
	const U=n=>(n.left+n.w/2)*r.frame.d[0]+(n.top+n.h/2)*r.frame.d[1]
	const marks=n=>n.out.map(id=>byId.get(id))
	const refs=nodes.filter(n=>/^(notehead|rest)/.test(n.cls))
	const rests=new Map()
	for(const t of r.symbols.filter(t=>t.kind.startsWith('pauză')&&t.edges?.length)){
		const hits=refs.filter(n=>n.cls.startsWith('rest')&&t.edges.every(i=>g.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
		if(hits.length===1)rests.set(t.id,hits[0])
	}
	if(chords)for(const t of r.symbols.filter(t=>t.kind.startsWith('pauză')&&!t.edges?.length&&t.masses?.length===1)){
		const m=g.masses[t.masses[0]],ink=pixels(m)
		const hits=refs.filter(n=>ink.some(([x,y])=>maskAt(n,x,y)))
		if(hits.length!==1||!hits[0].cls.startsWith('rest')||!m.lobes.length)continue
		if(m.lobes.every(p=>maskAt(hits[0],Math.round(p.x),Math.round(p.y))))rests.set(t.id,hits[0])
	}
	const events=m.vars.map(t=>t.kind==='rest'?[rests.get(t.ref)]:(t.heads||[]).map(id=>byId.get(H.get(id))))
	function groupFor(e){
		const q=m.vars[e.id].choices[e.pick]
		return q.heads?q.heads.map(id=>byId.get(H.get(id))):events[e.id]
	}
	function fits(e){
		const t=m.vars[e.id],q=t.choices[e.pick],group=groupFor(e)
		if(!group.length||!chords&&group.length!==1||q.reading==='unassigned')return false
		if(q.revise?.length&&(revision?.id!==e.id||revision.pick!==e.pick))return false
		if(group.some(n=>!n)||new Set(group).size!==group.length)return false
		if(group.length>1){
			const stem=byId.get(S.get(t.ref))
			if(!stem||stem.in.filter(i=>byId.get(i).cls.startsWith('notehead')).length!==group.length)return false
		}
		return group.every(n=>fitsMark(t,q,n))
	}
	function fitsMark(t,q,n){
		const ms=marks(n)
		const dots=ms.filter(k=>k.cls==='augmentationDot').length
		if(q.d!==dots)return false
		if(t.kind==='rest'&&q.reading!=null&&q.reading!=='rest')return false
		if(t.kind==='rest')return n.cls===({1:'restQuarter',2:'restHalf'})[q.restUnits]||
			!q.restUnits&&n.cls===['restQuarter','rest8th','rest16th'][q.count]
		if(!['noteheadFull','noteheadHalf'].includes(n.cls)||q.hollow!==(n.cls==='noteheadHalf')||!n.out.includes(S.get(t.ref)))return false
		const flags=ms.filter(k=>k.cls.startsWith('flag'))
		const levels=flags.map(k=>['flag8th','flag16th','flag32nd','flag64th'].findIndex(prefix=>k.cls.startsWith(prefix))+1)
		return levels.every(Boolean)&&q.flag===Math.max(0,...levels)&&q.count===ms.filter(k=>k.cls==='beam').length
	}
	if(inspect)inspect({groupFor,fits})
	const result=[]
	for(const [i,s] of ordered.sides.entries()){
		const [lo,hi]=s.bars.map(id=>r.barlines.find(t=>t.id===id).U)
		const matches=[]
		for(const {option,events:seq} of s.readings){
			if(!seq?.length||!seq.every(fits))continue
			const groups=seq.map(groupFor),actual=groups.flat()
			const owners=marks(actual[0]).filter(n=>n.cls==='staff'&&actual.every(q=>q.out.includes(n.id)))
			if(owners.length!==1)continue
			const expected=refs.filter(n=>n.out.includes(owners[0].id)&&lo<U(n)&&U(n)<hi).sort((a,b)=>U(a)-U(b))
			if(expected.length!==actual.length||new Set(actual).size!==actual.length||expected.some(n=>!actual.includes(n)))continue
			if(groups.some((g,j)=>j&&Math.max(...groups[j-1].map(U))>=Math.min(...g.map(U))))continue
			matches.push({option,staff:owners[0].id,ids:chords?groups.map(g=>g.map(n=>n.id)):actual.map(n=>n.id),ticks:v.sides[i].options[option].ticks})
		}
		result.push({side:i,bars:s.bars,staff:s.staff,matches})
	}
	return result
}
module.exports={compare}
