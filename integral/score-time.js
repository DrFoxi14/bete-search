'use strict'
// Difference constraints on a common integer clock. An unconstrained
// gap is strictly positive, not necessarily a whole tick. Scale by n+1
// so a path through n ordered boundaries can fit inside one tick.
function clock(order,intervals){
	const bars=[...new Set([...order,...intervals.map(t=>t.bars)].flat())]
	if(!bars.length)return {scale:"1",time:[]}
	const scale=BigInt(bars.length+1),time=new Map(bars.map(i=>[i,0n]))
	const edges=order.map(([a,b])=>[a,b,1n])
	for(const {bars:[a,b],ticks} of intervals){
		const d=scale*BigInt(ticks)
		edges.push([a,b,d],[b,a,-d])
	}
	for(let i=0;i<bars.length;i++){
		let changed=false
		for(const [a,b,d] of edges)if(time.get(b)<time.get(a)+d){
			time.set(b,time.get(a)+d)
			changed=true
		}
		if(!changed)return {scale:String(scale),time:bars.map(j=>[j,String(time.get(j))])}
	}
	return null
}
// For a fixed vector of durations, choices can be merged only if they
// agree on every variable still visible to a later side. Cache that
// boundary, counting all options and retaining their individual support.
function assignments(sides,indices,times){
	const last=new Map()
	indices.forEach((j,k)=>sides[j].ids.forEach(id=>last.set(id,k)))
	const memo=indices.map(()=>new Map()),support=indices.map(()=>new Set())
	const options=indices.map((j,k)=>sides[j].options.flatMap((o,i)=>o.ticks===times[k]?[i]:[]))
	function visit(k,used){
		if(k===indices.length)return {count:1n,witness:[]}
		const key=JSON.stringify([...used].sort(([a],[b])=>a-b))
		if(memo[k].has(key))return memo[k].get(key)
		const side=sides[indices[k]],result={count:0n}
		const pending=new Map([...used].filter(([id])=>last.get(id)>k))
		for(const i of options[k]){
			const {picks}=side.options[i]
			if(side.ids.some((id,j)=>used.has(id)&&used.get(id)!==picks[j]))continue
			const next=new Map(pending)
			side.ids.forEach((id,j)=>{if(last.get(id)>k)next.set(id,picks[j])})
			const suffix=visit(k+1,next)
			if(!suffix.count)continue
			result.count+=suffix.count
			support[k].add(i)
			if(!result.witness)result.witness=[i,...suffix.witness]
		}
		memo[k].set(key,result)
		return result
	}
	const {count,witness}=visit(0,new Map())
	if(!count)return null
	return {count:String(count),witness,support:support.map(s=>[...s].sort((a,b)=>a-b))}
}
function solveIntervals({systems,sides},ids,links,firstOnly=false){
	const indices=ids.flatMap(i=>systems[i].sides),solutions=[]
	// A trial may pin or remove options after common totals were computed.
	// Intersect the actual domains before taking their Cartesian product.
	const domains=ids.map(i=>{
		const s=systems[i],times=new Set(s.common.map(t=>t.ticks))
		for(const j of s.sides){
			const available=new Set(sides[j].options.map(t=>t.ticks))
			for(const t of times)if(!available.has(t))times.delete(t)
			if(!times.size)break
		}
		return times
	})
	if(domains.some(times=>!times.size))return []
	function visit(k,intervals){
		const proof=clock(links,intervals)
		if(!proof)return
		if(k===ids.length){
			const times=intervals.flatMap((t,j)=>systems[ids[j]].sides.map(()=>t.ticks))
			const result=assignments(sides,indices,times)
			if(!result)return
			let start=0
			const resolved=intervals.map((t,j)=>{
				const i=start
				start+=systems[ids[j]].sides.length
				return {...t,witness:result.witness.slice(i,start),support:result.support.slice(i,start)}
			})
			solutions.push({intervals:resolved,proof,optionTuples:result.count})
			return
		}
		const s=systems[ids[k]]
		for(const ticks of domains[k]){
			visit(k+1,[...intervals,{bars:s.bars,ticks}])
			if(firstOnly&&solutions.length)return
		}
	}
	visit(0,[])
	return solutions
}
function timeline(result,relations){
	const {systems,sides}=result
	const order=[]
	for(const staff of relations.staves){
		const bars=relations.barlines.filter(t=>t.staves.includes(staff.id)&&Number.isFinite(t.U)).sort((a,b)=>a.U-b.U)
		for(let i=1;i<bars.length;i++)if(bars[i-1].U<bars[i].U)order.push([bars[i-1].id,bars[i].id])
	}
	const unresolved=[],active=[]
	for(const [i,s] of systems.entries())(s.common.length?active:unresolved).push(i)
	const all=new Set(active),chains=[]
	for(const id of all){
		const group=new Set([id]),bars=new Set(systems[id].bars),variables=new Set()
		for(const i of group){
			all.delete(i)
			for(const j of systems[i].sides)for(const v of sides[j].ids)variables.add(v)
			for(const b of systems[i].bars)bars.add(b)
			for(const b of bars)for(const [x,y] of order){
				if(x===b)bars.add(y)
				if(y===b)bars.add(x)
			}
			for(const j of all)if(systems[j].bars.some(b=>bars.has(b))||systems[j].sides.some(k=>sides[k].ids.some(v=>variables.has(v))))group.add(j)
		}
		const ids=[...group],links=order.filter(([a])=>bars.has(a))
		const solutions=solveIntervals(result,ids,links)
		const chain={ids,links,solutions}
		if(!solutions.length){
			// Inclusion-minimal under the fixed order of the physical bars.
			let core=ids.slice()
			for(const i of ids){
				const trial=core.filter(j=>j!==i)
				if(!solveIntervals(result,trial,links,true).length)core=trial
			}
			chain.conflict=core
		}
		chains.push(chain)
	}
	return {unresolved,chains,scope:'locally-compatible-intervals',reconstructed:false}
}
module.exports={clock,timeline,solveIntervals}
